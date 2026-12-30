"""把一张整图拆成前后几层，每层带远近和凹凸，镜头能真的往里走，灯能在上面扫。用法见 references/13_立体分层.md
python layers.py <项目> 图名 [图名…]     拆 检查/拆层.json 里写好的图，并更新 film.js 的层表和 film.json 的 extra
python layers.py <项目> --看 图名         只出远近图 检查/远近_图名.jpg，亮=近。先看它再定阈值
需要：pip install numpy opencv-python onnxruntime。第一次会下两个模型（共约 300MB）到 ~/.cache/script-to-film"""
import json,os,re,sys,urllib.request
from pathlib import Path
import numpy as np,cv2
import onnxruntime as ort
if len(sys.argv)<3:sys.exit(__doc__)
proj=Path(sys.argv[1]).resolve();OUT=proj/'images';chk=proj/'检查';chk.mkdir(exist_ok=True);W=1600
CACHE=Path(os.environ.get('FILM_MODELS') or Path.home()/'.cache'/'script-to-film')
URL={'depth':'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/main/onnx/model.onnx','lama':'https://huggingface.co/Carve/LaMa-ONNX/resolve/main/lama_fp32.onnx'}
def model(k):
    f=CACHE/f'{k}.onnx'
    if not f.exists():
        CACHE.mkdir(parents=True,exist_ok=True);print('下载模型',k,flush=True);t=f.with_suffix('.part');urllib.request.urlretrieve(URL[k],t);t.replace(f)
    return str(f)
def rd(p):
    if not Path(p).exists():p=Path(p).parent/'原图'/Path(p).name
    if not p.exists():sys.exit(f'没有图 {p}')
    return cv2.imdecode(np.fromfile(str(p),'u1'),1)
def wr(p,x):cv2.imencode(Path(p).suffix,x)[1].tofile(str(p))
def depth(n,im):
    s=ort.InferenceSession(model('depth'),o);a=cv2.resize(im,(1246,700),interpolation=cv2.INTER_CUBIC)[:,:,::-1]/255.;a=((a-[.485,.456,.406])/[.229,.224,.225]).astype('f')
    d=s.run(None,{s.get_inputs()[0].name:a.transpose(2,0,1)[None]})[0].squeeze();return ((d-d.min())/(d.max()-d.min())).astype('f')
o=ort.SessionOptions();o.intra_op_num_threads=6;o.enable_cpu_mem_arena=False;LM=None
def lama(im,m):
    global LM
    if LM is None:LM=ort.InferenceSession(model('lama'),o)
    h,w=im.shape[:2];a=cv2.resize(im,(512,512),interpolation=cv2.INTER_AREA).astype('f')/255;b=(cv2.resize(m.astype('f'),(512,512))>.02).astype('f')
    r=LM.run(None,{LM.get_inputs()[0].name:a.transpose(2,0,1)[None],LM.get_inputs()[1].name:b[None,None]})[0][0].transpose(1,2,0)
    if r.max()<=2:r=r*255
    r=cv2.resize(r,(w,h),interpolation=cv2.INTER_CUBIC);k=cv2.GaussianBlur(m.astype('f'),(0,0),2)[...,None];k=np.maximum(k,m[...,None]);return (im*(1-k)+r*k).clip(0,255)
def fill(x,m): # 金字塔填洞：m=1 有效
    x=x.astype('f');c=x.ndim;m=m.astype('f');mm=m[...,None] if c==3 else m
    st=[(x*mm,m)]
    while min(st[-1][1].shape)>4:a,b=st[-1];st.append((cv2.resize(a,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),cv2.resize(b,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)))
    y=None
    for a,b in reversed(st):
        q=a/np.maximum(b[...,None] if c==3 else b,1e-4);bb=np.clip(b*1.0,0,1);bb=bb[...,None] if c==3 else bb
        if y is None:y=q
        else:y=cv2.resize(y,(a.shape[1],a.shape[0]));y=q*bb+y*(1-bb)
    return y*(1-mm)+x*mm
def gf(I,p,r=5,e=1e-3):
    b=lambda v:cv2.blur(v,(2*r+1,)*2);mi,mp=b(I),b(p);a=(b(I*p)-mi*mp)/(b(I*I)-mi*mi+e);c=mp-a*mi;return b(a)*I+b(c)
def save(n,col,al,dep,crop,meta):
    h,w=dep.shape;lum=cv2.cvtColor(col.astype('f'),cv2.COLOR_BGR2GRAY)/255
    d=cv2.GaussianBlur(dep,(0,0),2.2);hp=cv2.GaussianBlur(lum,(0,0),1.2)-cv2.GaussianBlur(lum,(0,0),9)
    H=d*900+hp*16 # 大形靠深度，细纹靠明暗
    gx=cv2.Sobel(H,cv2.CV_32F,1,0,scale=1/8);gy=cv2.Sobel(H,cv2.CV_32F,0,1,scale=1/8);l=np.sqrt(gx*gx+gy*gy+1);nx,ny=-gx/l,-gy/l
    x0,y0,x1,y1=crop
    c=np.dstack([col,al*255]).clip(0,255).round().astype('u1')[y0:y1,x0:x1];wr(OUT/f'{n}.png',c)
    q=np.dstack([ny*127+128,nx*127+128,d*255]).clip(0,255)[y0:y1,x0:x1];q=cv2.resize(q,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);wr(OUT/f'{n}_d.png',q.round().astype('u1'))
    meta[n]=[round(v,5) for v in((x0-w/2)/h,(h/2-y0)/h,(x1-w/2)/h,(h/2-y1)/h)] # 左、上、右、下（以图高为 1）
def do(n):
    im=im0=rd(proj/'images'/f'{n}.png')
    h=round(W*im.shape[0]/im.shape[1]);im=cv2.resize(im,(W,h),interpolation=cv2.INTER_AREA if im.shape[1]>W else cv2.INTER_CUBIC).astype('f')
    c=6;im=cv2.resize(im[c:-c,c:-c],(W,h),interpolation=cv2.INTER_CUBIC);D=cv2.resize(depth(n,im0),(W,h),interpolation=cv2.INTER_LINEAR);D=cv2.resize(D[c:-c,c:-c],(W,h)).clip(0,1)
    g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY)/255;s=W/640;meta={};near=np.zeros((h,W),'f');cur=im.copy();cd=D.copy()
    for nm,L in SPEC[n]:
        reg=np.ones((h,W),'f') if not L['p'] else np.zeros((h,W),'f')
        for p in L['p']:cv2.fillPoly(reg,[np.array(p,'f').__mul__(s).round().astype('i4')],1.)
        if L.get('soft'):reg=cv2.GaussianBlur(reg,(0,0),L['soft'])
        if L.get('key'): # 细铁架：暗的就是它
            bg=cv2.morphologyEx(cur.astype('u1'),cv2.MORPH_CLOSE,np.ones((61,61),'u1')).astype('f');bl=cv2.cvtColor(cv2.GaussianBlur(bg,(0,0),14),cv2.COLOR_BGR2GRAY)/255
            a=((.80-g/np.maximum(bl,.05))/.16).clip(0,1);sol=np.zeros((h,W),'f');cv2.fillPoly(sol,[(np.array([(345,275),(490,275),(490,292),(330,292)],'f')*s).astype('i4')],1.);a=np.maximum(a,cv2.GaussianBlur(sol,(0,0),2))*reg;hole=cv2.dilate(reg,np.ones((9,9)))
        else:
            t=L['t'];a=((cd-t)/.03+.5).clip(0,1) if t else np.ones((h,W),'f')
            a=a*reg
            if t:
                a=cv2.erode(a,np.ones((3,3)));e=gf(g,a,3,2e-4).clip(0,1);band=cv2.dilate(a,np.ones((9,9)))-cv2.erode(a,np.ones((9,9)));a=np.where(band>.5,e,a);a=((a-.36)/.5).clip(0,1)
            if L.get('add'):
                r2=np.zeros((h,W),'f');cv2.fillPoly(r2,[(np.array(L['add'][1],'f')*s).astype('i4')],1.);q=((cd-L['add'][0])/.02+.5).clip(0,1)*r2;
                if L['add'][0]<0:
                    ys,xs=np.where(r2>.5);y0,y1,x0,x1=max(0,ys.min()-30),ys.max()+30,xs.min()-30,xs.max()+30;gm=np.where(r2[y0:y1,x0:x1]>.5,cv2.GC_PR_BGD,cv2.GC_BGD).astype('u1');lum=cv2.GaussianBlur(g,(0,0),2)[y0:y1,x0:x1];gm[(gm==cv2.GC_PR_BGD)&(lum>.30)]=cv2.GC_PR_FGD;gm[(gm==cv2.GC_PR_FGD)&(lum>.50)]=cv2.GC_FGD;gm[(a[y0:y1,x0:x1]>.9)]=cv2.GC_FGD;cv2.grabCut(cur[y0:y1,x0:x1].clip(0,255).astype('u1'),gm,None,np.zeros((1,65)),np.zeros((1,65)),6,cv2.GC_INIT_WITH_MASK);k=np.isin(gm,(1,3)).astype('u1');k=cv2.morphologyEx(k,cv2.MORPH_CLOSE,np.ones((7,7)));q=np.zeros((h,W),'f');q[y0:y1,x0:x1]=k*r2[y0:y1,x0:x1]
                a=np.maximum(a,cv2.GaussianBlur(q,(0,0),1))
            if L.get('ex'):
                r2=np.zeros((h,W),'f');cv2.fillPoly(r2,[(np.array(L['ex'],'f')*s).astype('i4')],1.);a=a*(1-cv2.GaussianBlur(r2,(0,0),1))
            if L.get('gk'):yy=(np.arange(h)[:,None]>L['gk']*s);a=np.where(yy,a*((.26-cv2.GaussianBlur(g,(0,0),1.5))/.10).clip(0,1),a)
            if L.get('patch'):
                r2=np.zeros((h,W),'f');cv2.fillPoly(r2,[(np.array(L['patch'],'f')*s).astype('i4')],1.);bad=((r2>.5)&(a<.9)).astype('f');bad=cv2.dilate(bad,np.ones((25,25)))*np.maximum(r2,a>.5);bad=(bad>.5).astype('f');keep=(cv2.erode(a,np.ones((9,9)))>.9).astype('f')*(1-bad);tmp=fill(cur,keep);cur0=lama(np.where((np.maximum(keep,bad)>.5)[...,None],cur,tmp),bad);cur=np.where(bad[...,None]>.5,cur0,cur);a=np.maximum(a,cv2.GaussianBlur(r2,(0,0),1.2));cd=np.where(bad>.5,np.maximum(cd,.55),cd)
            if L.get('dj'):a=a*cv2.GaussianBlur((np.arange(h)[:,None]<236*s).astype('f')*np.ones((1,W),'f'),(0,0),5)
            num,lab,st,_=cv2.connectedComponentsWithStats((a>.4).astype('u1'))
            for i in range(1,num):
                if st[i,4]<1500:a[cv2.dilate((lab==i).astype('u1'),np.ones((9,9)))>0]=0
            hole=cv2.dilate((a>.05).astype('f'),np.ones((13,13)))
            if L.get('hx'):
                r2=np.zeros((h,W),'f');cv2.fillPoly(r2,[(np.array(L['hx'],'f')*s).astype('i4')],1.);hole=np.maximum(hole,r2)
        sol=(cv2.erode(a,np.ones((5,5)))>.9).astype('f') if not (L.get('key') or L.get('soft')) else (a>.5).astype('f')
        col=fill(cur,sol) if not L.get('key') else np.minimum(cur,cv2.blur(cur,(3,3)))
        ker=np.ones((9,9));ds=fill(cd,(cv2.erode((a>.6).astype('f'),ker)>.5).astype('f')) if not L.get('key') else np.full((h,W),.2,'f')
        ys,xs=np.where(a>.01);cr=(max(0,xs.min()-4),max(0,ys.min()-4),min(W,xs.max()+5),min(h,ys.max()+5))
        save(f'{n}_{nm}',col,a,ds,cr,meta)
        cur=lama(cur,(hole>.5).astype('f'));cd=fill(cd,1-(cv2.dilate(hole,np.ones((9,9)))>.5).astype('f'))
    save(f'{n}_z',cur,np.ones((h,W),'f'),cd,(0,0,W,h),meta)
    return meta
if sys.argv[2]=='--看':
    for n in sys.argv[3:]:
        im=rd(proj/'images'/f'{n}.png');d=cv2.resize(depth(n,im),(1280,720));v=cv2.cvtColor((d*255).astype('u1'),cv2.COLOR_GRAY2BGR)
        for t in range(1,10):
            c=cv2.findContours((d>t/10).astype('u1'),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE)[0];cv2.drawContours(v,c,-1,(60,60+20*t,255-20*t),1)
            cv2.putText(v,f'{t/10}',(8,24*t),0,.6,(60,60+20*t,255-20*t),2)
        for x in range(0,1280,160):cv2.putText(v,str(x//2),(x,714),0,.45,(255,255,0),1)
        for y in range(80,720,80):cv2.putText(v,str(y//2),(1240,y),0,.45,(255,255,0),1)
        wr(chk/f'远近_{n}.jpg',v);print(chk/f'远近_{n}.jpg')
    sys.exit()
sp=chk/'拆层.json'
if not sp.exists():sys.exit(f'先写 {sp}，格式见 references/13_立体分层.md')
SPEC={k:[(a,{'t':0,'p':[],**b}) for a,b in v] for k,v in json.loads(sp.read_text('utf8')).items()}
bf=chk/'层位置.json';BOX=json.loads(bf.read_text('utf8')) if bf.exists() else {}
for n in sys.argv[2:]:
    if n not in SPEC:sys.exit(f'拆层.json 里没有 {n}')
    m=do(n);BOX={k:v for k,v in BOX.items() if k.rsplit('_',1)[0]!=n};BOX.update(m);bf.write_text(json.dumps(BOX,ensure_ascii=False),'utf8');print(n,'→',' '.join(m),flush=True)
LAYS={}
for k in BOX:a,b=k.rsplit('_',1);LAYS.setdefault(a,[]).append(b)
new='/*层表*/const BOX='+json.dumps(BOX,separators=(',',':'))+',LAYS='+json.dumps(LAYS,separators=(',',':'))+';/*层表完*/'
fj=proj/'film.js';s=fj.read_text('utf8') if fj.exists() else ''
s=re.sub(r'/\*层表\*/.*?/\*层表完\*/',lambda _:new,s,flags=re.S) if '/*层表*/' in s else new+'\n'+s
if 'const LAYV=' not in s:s=s.replace(new,new+'\n'+(Path(__file__).resolve().parent.parent/'examples'/'立体分层'/'立体层.js').read_text('utf8'))
fj.write_text(s,'utf8')
jf=proj/'film.json'
if jf.exists():
    F=json.loads(jf.read_text('utf-8-sig'));ex=[x for x in F.get('extra',[]) if x not in BOX and not(x.endswith('_d') and x[:-2] in BOX)];F['extra']=ex+[q for k in BOX for q in(k,k+'_d')];jf.write_text(json.dumps(F,ensure_ascii=False,indent=1),'utf8')
print('层表写进了 film.js，extra 写进了 film.json')
