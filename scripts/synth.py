"""配乐和音效零件库（全部代码合成，没有版权问题）。每部片子写一个 score.py：
    import sys;sys.path.insert(0,r'<skill>/scripts');from synth import *
    init(时长秒数)
    put(1.2, drum(50), .9)            # 时刻、声音、音量；可加 pan=-1..1 左右，send=0..1 混响
    putp(0, pad([38,45,53], 4, v=.2)) # 铺底和弦，数字是音高（60 是中央 C）
    amb(60,500,[(0,0),(2,.04),(20,0)])# 环境底噪：低频、高频、音量曲线
    save('配乐.wav', mute=[(12.0,12.6)]) # mute：这几段压到几乎无声，高潮前用
声音：drum 大鼓 tom 小鼓 pluck 拨弦 bell 铃 piano 钢琴 pad 弦乐铺底 whoosh 呼啸 match 划火柴 oar 划水 drop 水滴 splash 水花 knock 木头 ham 铁锤 paper 翻纸 crackle 开裂 saw 锯 stampfx 盖章 riser 蓄力 heart 心跳"""
import wave
import numpy as np
SR=44100;TL=3;rng=np.random.default_rng(5);D=N=0;dry=wet=None
def init(dur,seed=5):
    global D,N,dry,wet,rng
    D=dur;N=int(dur*SR);dry=np.zeros((N+TL*SR,2));wet=np.zeros((N+TL*SR,2));rng=np.random.default_rng(seed)
def tt(d):return np.arange(int(d*SR))/SR
def put(t,x,v=1,pan=0,send=.3):
    i=int(t*SR)
    if i<0 or i>=N:return
    x=x[:len(dry)-i];l=np.cos((pan+1)*np.pi/4)*1.414;r=np.sin((pan+1)*np.pi/4)*1.414;y=np.stack([x*l,x*r],1)*v;dry[i:i+len(x)]+=y;wet[i:i+len(x)]+=y*send
def bp(x,lo,hi):
    F=np.fft.rfft(x);f=np.fft.rfftfreq(len(x),1/SR);return np.fft.irfft(F/(1+(f/hi)**4)*(1-1/(1+(f/max(lo,1))**4)),len(x))
def nz(d,lo,hi):x=bp(rng.standard_normal(int(d*SR)),lo,hi);return x/(np.abs(x).max()+1e-9)
def env(d,a,r):t=tt(d);return np.minimum(1,t/a)*np.minimum(1,np.maximum(0,(d-t))/r)
def drum(f=58,d=1.4,hit=.25):t=tt(d);x=np.sin(2*np.pi*(f*t+f*.9*.05*(1-np.exp(-t/.05))))*np.exp(-t*4.2);x[:len(tt(.09))]+=nz(.09,80,1800)*np.exp(-tt(.09)*50)*hit;return x
def tom(f=110):t=tt(.5);return np.sin(2*np.pi*(f*t+f*.4*.04*(1-np.exp(-t/.04))))*np.exp(-t*9)
def pluck(f,d=2.4,b=1):
    t=tt(d);x=np.zeros_like(t)
    for k in range(1,11):
        if f*k<12000:x+=np.sin(2*np.pi*f*k*(1+.00035*k*k)*t+k)*np.exp(-t*(1.3+.55*k))*b**k/k**1.15*(1 if k%5 else .3)
    return x*np.minimum(1,t/.002)*.5
def bell(f,d=2.2):t=tt(d);return sum(a*np.sin(2*np.pi*f*r*t)*np.exp(-t*k) for a,r,k in((1,1,2.6),(.5,2.76,5),(.25,5.4,9)))*.5
def piano(f,d=3):t=tt(d);return sum(np.sin(2*np.pi*f*k*(1+.0004*k*k)*t)*np.exp(-t*(.9+.45*k))/k**1.5 for k in range(1,8))*np.minimum(1,t/.004)*.5
m=lambda n:440*2**((n-69)/12)
def pad(ns,d,a=.8,r=1.2,cut=900,v=1):
    t=tt(d+r);L=np.zeros_like(t);R=np.zeros_like(t)
    for n in ns:
        for j in range(3):
            f=m(n)*(1+(j-1)*.0035);ph=rng.random()*6.28;w=sum(np.sin(2*np.pi*f*k*t+ph*k+.25*np.sin(2*np.pi*4.6*t+j))/k*(1/(1+(f*k/cut)**2)) for k in range(1,9));
            if j!=2:L+=w
            if j!=0:R+=w
    e=np.minimum(1,t/a)*np.clip((d+r-t)/r,0,1);return np.stack([L,R],1)*e[:,None]*v/len(ns)
def putp(t,x,send=.5):i=int(t*SR);x=x[:len(dry)-i];dry[i:i+len(x)]+=x;wet[i:i+len(x)]+=x*send
def whoosh(d=.6,lo=200,hi=3000):t=tt(d);return nz(d,lo,hi)*np.sin(np.pi*t/d)**2
def match():d=.7;t=tt(d);x=nz(d,2500,9000)*(np.exp(-((t-.10)/.05)**2)+.45*np.exp(-np.maximum(0,t-.12)*7)*(t>.12));return x+.5*nz(d,150,700)*np.exp(-np.maximum(0,t-.14)*6)*(t>.14)
def oar():d=.8;t=tt(d);return nz(d,300,1800)*np.sin(np.pi*np.minimum(1,t/d))**2*.8+.3*np.sin(2*np.pi*(190-60*t)*t)*np.exp(-t*14)
def drop():t=tt(.7);return np.sin(2*np.pi*(620*t+420*t*t*3))*np.exp(-t*13)
def splash():d=.5;return nz(d,500,4500)*np.exp(-tt(d)*11)
def knock(f=420):t=tt(.18);return (np.sin(2*np.pi*f*t)+.5*np.sin(2*np.pi*f*2.3*t))*np.exp(-t*38)
def ham():t=tt(.35);return sum(np.sin(2*np.pi*f*t)*np.exp(-t*k) for f,k in((240,30),(1450,20),(2310,26)))*.4+np.pad(nz(.03,500,6000),(0,len(t)-len(nz(.03,500,6000))))*.4
def curve(pts):x=np.arange(N+TL*SR)/SR;return np.interp(x,[p[0] for p in pts],[p[1] for p in pts])

def paper():d=.55;return nz(d,900,6500)*env(d,.15,.3)*(1+.6*np.sin(2*np.pi*17*tt(d)))
def crackle(d=1.0,k=26):
    x=np.zeros(int(d*SR))
    for _ in range(k):
        i=int(rng.random()**1.4*(len(x)-2000));q=nz(.03,600,7000)*np.exp(-tt(.03)*rng.uniform(120,320));x[i:i+len(q)]+=q*rng.uniform(.3,1)
    return x
def saw(d=.5):t=tt(d);return nz(d,700,5200)*(.35+.65*(np.sin(2*np.pi*38*t)>0))*np.sin(np.pi*t/d)**.6
def stampfx():x=drum(70,.7,.6);q=nz(.08,300,3000)*np.exp(-tt(.08)*60);x[:len(q)]+=q*.6;return x
def riser(d=1.5):t=tt(d);return nz(d,120,1400)*(t/d)**2.5*.6+.35*np.sin(2*np.pi*(45*t+30*t*t/d))*(t/d)**2
def heart():x=np.zeros(int(.7*SR));t=tt(.3);b=np.sin(2*np.pi*46*t)*np.exp(-t*15);x[:len(b)]+=b;i=int(.24*SR);x[i:i+len(b)]+=b*.7;return x
def amb(lo,hi,pts,wob=6.3):
    L=len(dry);x=np.arange(L)/SR;s=np.stack([bp(rng.standard_normal(L),lo,hi) for _ in(0,1)],1);s/=s.std();s*=(.75+.25*np.sin(2*np.pi*x/wob))[:,None]*curve(pts)[:,None];dry[:]+=s
def save(path,mute=(),fade=.9,room=.42):
    L=int(2.6*SR);ir=np.stack([bp(rng.standard_normal(L),120,5500) for _ in(0,1)],1)*np.exp(-np.arange(L)/SR*2.6)[:,None];ir/=np.sqrt((ir**2).sum(0));M=len(wet)+L
    y=(dry+np.fft.irfft(np.fft.rfft(wet,M,axis=0)*np.fft.rfft(ir,M,axis=0),M,axis=0)[:len(wet)]*room)[:N];x=np.arange(N)/SR;g=np.interp(x,[0,max(0,D-fade),D],[1,1,0])
    for a,b in mute:g*=np.interp(x,[a-.08,a,b-.03,b],[1,.12,.12,1])
    y*=g[:,None];y*=1.15/max(1e-6,np.percentile(np.abs(y),99.9));y=np.tanh(y)*.89
    with wave.open(str(path),'wb') as w:w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((y*32767).astype('<i2').tobytes())
    print(path,f'{D:.1f} 秒')
