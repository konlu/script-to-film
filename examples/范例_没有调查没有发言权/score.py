# 音乐.wav + 三处音效（拍桌子、嘟嘟嘟、手机铃）→ 成片音轨.wav。 运行：python score.py <skill>/scripts
import sys,json;sys.path.insert(0,sys.argv[1]);from synth import *
import wave
w=wave.open('音乐.wav');sr,ch=w.getframerate(),w.getnchannels();assert w.getsampwidth()==2
m=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,ch).astype(float)/32768
at={s['id']:s['t'] for s in json.load(open('film.json',encoding='utf8'))['shots']}
fx=np.zeros(len(m));du=np.ones(len(m));x=np.arange(len(m))/sr
def add(t,s,v):
    s=np.interp(np.arange(0,len(s)/SR,1/sr),np.arange(len(s))/SR,s);i=int(t*sr);s=s[:len(fx)-i];fx[i:i+len(s)]+=s*v
def duck(a,b,g):  # 音效响的时候音乐让一让
    global du;k=np.clip(np.minimum((x-a)/.08,(b-x)/.25),0,1);du=np.minimum(du,1-(1-g)*k)
t=at[6]+3*.46875;s=drum(46,1.6,.9);q=nz(.12,200,4200)*np.exp(-tt(.12)*45);s[:len(q)]+=q*1.1;add(t,s,.85);add(t+.02,knock(230),.5);duck(t-.02,t+.5,.55)
for q in(.15,1.09,2.03):d=.62;add(at[39]+q,np.sin(2*np.pi*450*tt(d))*env(d,.02,.04),.17)
duck(at[39]+.1,at[39]+2.95,.42)
def ring(t0,end):  # 原创的四音木琴铃，不是任何手机自带铃声
    for i in range(20):
        t=t0+i*.117
        if t>=end:break
        add(t,bell([1318.5,1568,1975.5,1568,2093,1975.5,1568,1318.5][i%8],min(.5,end-t)),.30)
ring(at[42]+.02,at[42]+1.0);ring(at[43],at[43]+.42);duck(at[42],at[43]+.45,.6)
y=m*du[:,None]+fx[:,None]
a=np.abs(y).max(1);n=int(.004*sr);pk=np.array([a[i:i+n].max() for i in range(0,len(a),n)]);g=np.minimum(1,.93/np.maximum(pk,1e-6));g=np.minimum.reduce([np.roll(g,k) for k in(-2,-1,0,1,2)]);g=np.interp(np.arange(len(a)),np.arange(len(g))*n+n/2,g);y=np.clip(y*g[:,None],-.95,.95)
o=wave.open('成片音轨.wav','wb');o.setnchannels(ch);o.setsampwidth(2);o.setframerate(sr);o.writeframes((y*32767).astype('<i2').tobytes());o.close();print(len(y)/sr,'秒 峰值',np.abs(y).max())
