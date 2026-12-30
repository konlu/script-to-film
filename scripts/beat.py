"""听音频，找卡点。python beat.py <项目> <音频文件> [--voice]
音乐：给出速度、每一拍、重音、安静处、高潮。--voice 人声：给出每句话的起止。结果写进 检查/audio.json 和 检查/音频卡点.jpg"""
import json,shutil,subprocess,sys
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from common import ffmpeg
proj=Path(sys.argv[1]).resolve();src=Path(sys.argv[2]).resolve();voice='--voice' in sys.argv;out=proj/'检查';out.mkdir(exist_ok=True)
SR=22050;HOP=220
r=subprocess.run([ffmpeg(),'-v','error','-i',str(src),'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True)
if r.returncode:sys.exit('读不了这个音频：'+r.stderr.decode('utf8','ignore')[-300:])
y=np.frombuffer(r.stdout,'<f4').astype(float);D=len(y)/SR;fps=SR/HOP
if D<1:sys.exit('音频太短')
n=1024;K=(len(y)-n)//HOP;win=np.hanning(n);M=np.empty((K,n//2+1),'f4')
for i in range(0,K,2000):idx=np.arange(i,min(K,i+2000))[:,None]*HOP+np.arange(n);M[i:i+2000]=np.abs(np.fft.rfft(y[idx]*win,axis=1))
off=n/2/SR;T=lambda i:float(i/fps+off);f=np.fft.rfftfreq(n,1/SR);LM=np.log1p(M*20)
flux=np.r_[0,np.maximum(0,np.diff(LM,axis=0)).mean(1)];low=np.r_[0,np.maximum(0,np.diff(LM[:,f<160],axis=0)).mean(1)]
k=np.hanning(9);k/=k.sum();sm=lambda x:np.convolve(x,k,'same');loc=np.convolve(flux,np.ones(int(fps))/int(fps),'same');on=sm(np.maximum(0,flux-loc))
pk=[i for i in range(2,K-2) if on[i]==on[i-2:i+3].max() and on[i]>on.mean()+.8*on.std()];ons=[]
for i in pk:
    if not ons or i-ons[-1]>fps*.12:ons.append(i)
    elif on[i]>on[ons[-1]]:ons[-1]=i
rms=np.sqrt(np.convolve(y**2,np.ones(HOP*4)/(HOP*4),'same')[::HOP][:K]+1e-12);db=20*np.log10(rms+1e-6);ref=np.percentile(db,95)
A={'file':src.name,'duration':round(D,3),'voice':voice}
if voice:
    q=db<ref-24;seg=[];i=0
    while i<K:
        if not q[i]:
            j=i;g=0
            while j<K and g<fps*.22:g=g+1 if q[j] else 0;j+=1
            e=j-g
            if e-i>fps*.18:seg.append([round(T(i)-off,2),round(T(e)-off,2)])
            i=j
        else:i+=1
    A.update(segments=seg,phrases=[s[0] for s in seg],beats=[],onsets=[]);print(f'人声 {D:.1f} 秒，切出 {len(seg)} 句：');[print(f'  {i+1:>2}  {a:6.2f} – {b:6.2f}  （{b-a:.2f} 秒）') for i,(a,b) in enumerate(seg)]
else:
    z=on-on.mean();ac=np.correlate(z,z,'full')[K-1:] if K<30000 else np.fft.irfft(np.abs(np.fft.rfft(z,2*K))**2)[:K]
    best=(-1,0)
    for bpm in np.arange(60,180,.25):
        p=60*fps/bpm;s=sum(np.interp(p*m,np.arange(K),ac)/m**.5 for m in(1,2,4) if p*m<K)*np.exp(-.5*(np.log2(bpm/110)/.9)**2)
        if s>best[0]:best=(s,bpm)
    fine=(-1,0,0);x=np.arange(K)
    for bpm in np.arange(best[1]-1.5,best[1]+1.5,.02):
        p=60*fps/bpm
        for ph in np.arange(0,p,max(1,p/48)):
            s=np.interp(np.arange(ph,K,p),x,on).mean()
            if s>fine[0]:fine=(s,bpm,ph)
    _,bpm,ph=fine;p=60*fps/bpm;b=np.arange(ph,K,p);bar=max(range(4),key=lambda j:np.interp(b[j::4],x,low).mean()+.5*np.interp(b[j::4],x,on).mean());conf=float(np.interp(b,x,on).mean()/(on.mean()+1e-9))
    beats=[round(T(i),3) for i in b];st=np.array([on[i] for i in ons]);thr=np.percentile(st,75) if len(st) else 0
    w=int(fps*2);e=np.convolve(rms,np.ones(w)/w,'same');jump=[(e[min(K-1,i+w)]-e[max(0,i-w)],i) for i in range(w,K-w,int(fps/4))];jump.sort(reverse=True);peaks=[]
    for v,i in jump:
        if v>0 and all(abs(i-j)>fps*6 for j in peaks) and len(peaks)<max(3,int(D/20)):
            c=[o for o in ons if abs(o-i)<fps*1.2];peaks.append(max(c,key=lambda o:on[o]) if c else i)
    quiet=[];i=0
    while i<K:
        j=i
        while j<K and db[j]<ref-22:j+=1
        if j-i>fps*.35:quiet.append([round(T(i)-off,2),round(T(j)-off,2)])
        i=j+1
    A.update(bpm=round(float(bpm),2),beat0=beats[0],confidence=round(conf,2),beats=beats,bars=[round(T(i),3) for i in b[bar::4]],onsets=[round(T(i),3) for i in ons],strong=[round(T(i),3) for i in ons if on[i]>=thr],peaks=sorted(round(T(i),3) for i in peaks),quiet=quiet)
    print(f"{D:.1f} 秒，每分钟 {A['bpm']} 拍，一拍 {60/bpm:.3f} 秒，第一拍在 {beats[0]} 秒，把握 {'高' if conf>2 else '中' if conf>1.4 else '低，请看图核对，或以重音为准'}")
    print('小节线：',A['bars'][:12],'…');print('高潮候选（最震撼的镜头放这里）：',A['peaks']);print('安静处（适合停住、留白）：',quiet[:12])
(out/'audio.json').write_text(json.dumps(A,ensure_ascii=False),'utf8')
if src.parent!=proj:shutil.copy(src,proj/src.name)
w=1600;rows=int(np.ceil(D/20));im=Image.new('RGB',(w,rows*150),'#14161c');d=ImageDraw.Draw(im);mx=rms.max()
for r in range(rows):
    X=lambda t:(t-r*20)/20*w;Y=r*150+75;inr=lambda t:r*20<=t<r*20+20
    for px in range(w):
        i=int((r*20+px/w*20)*fps)
        if i<K:h=rms[i]/mx*55;d.line((px,Y-h,px,Y+h),fill='#5d6678')
    for t in A.get('beats',[]):
        if inr(t):d.line((X(t),Y+50,X(t),Y+62),fill='#8a93a6')
    for t in A.get('bars',[]):
        if inr(t):d.line((X(t),Y-62,X(t),Y+62),fill='#3f7fb5')
    for t in A.get('peaks',[]):
        if inr(t):d.line((X(t),Y-70,X(t),Y+66),fill='#ff6a3c',width=3)
    for a,b in A.get('segments',[]):
        if inr(a):d.rectangle((X(a),Y+56,min(w,X(b)),Y+64),fill='#f0b64f')
    for s in range(20):d.text((X(r*20+s)+2,Y+63),str(r*20+s),fill='#aab')
im.save(out/'音频卡点.jpg',quality=88);print('图：',out/'音频卡点.jpg')
