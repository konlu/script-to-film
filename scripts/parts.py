"""从已经抠好的图里切零件，一张图当好几张用。结果存进 images/，代号自动记进 film.json 的 extra。
python parts.py <项目> lights                                 柔光 soft、地上的光带 beam（黑影、窗光、门缝光都靠它们）
python parts.py <项目> hole 图 新代号                          同形状的纯白剪影，做“人不在了”的空白
python parts.py <项目> points 图 [行数64]                      把主体变成点阵，存 检查/点阵_图.json，每点 [x,y,亮度] 都是 0–1，用来让字或颗粒拼成它
python parts.py <项目> grid 图 行 列 前缀                      一张图上的多件东西切成 前缀1、前缀2……（从左到右、从上到下）
python parts.py <项目> persp 图 新代号 宽 高 x,y x,y x,y x,y    把背景里斜着的一块墙、门、地板拉正成贴图；四点按 左上 右上 右下 左下，用原图像素
python parts.py <项目> poly 图 新代号 x,y x,y x,y …              沿多边形把背景里的一样东西（树、门、灌木、楼）单独切出来，用原图像素；最后加 dark 就只留深色线条、去掉浅色纸底，加 light 反过来
python parts.py <项目> tile 图 新代号 左,上 右,下 [份数4]          把一小块干净的墙、地、布左右镜像拼长，当大面积贴图"""
import json,sys
import numpy as np
from PIL import Image
from common import load
if len(sys.argv)<3:sys.exit(__doc__)
proj,F=load(sys.argv[1]);cmd,a=sys.argv[2],sys.argv[3:];I=proj/'images';I.mkdir(exist_ok=True);new=[]
def get(k):
    f=I/f'{k}.png'
    if not f.exists():sys.exit(f'没有 {f}，先运行 cutout.py')
    return Image.open(f)
def put(im,k):
    if k in F.get('images',{}):sys.exit(f'{k} 是生图的代号，换个名字，免得盖掉')
    im.save(I/f'{k}.png');new.append(k);print('存好',k,im.size)
def runs(v,n):  # 找出连续有东西的段，多了就合并隔得最近的
    r=[];s=None
    for i,x in enumerate(list(v)+[0]):
        if x and s is None:s=i
        if not x and s is not None:r.append([s,i]);s=None
    while len(r)>n:k=min(range(len(r)-1),key=lambda k:r[k+1][0]-r[k][1]);r[k][1]=r[k+1][1];r.pop(k+1)
    return r
try:
    if cmd=='lights':
        y,x=np.mgrid[0:512,0:512]/511.;W=np.full((512,512,3),255.);mk=lambda m:Image.fromarray(np.dstack([W,m*255]).astype('u1'),'RGBA')
        put(mk(np.clip(1-np.hypot(x-.5,y-.5)*2,0,1)**1.6),'soft');m=np.clip(np.minimum(x,1-x)/(.05+.22*y),0,1);put(mk(m*m*(3-2*m)*(1-y)**1.1),'beam')
    elif cmd=='hole':
        q=np.asarray(get(a[0]).convert('RGBA')).copy();q[...,:3]=255;put(Image.fromarray(q),a[1])
    elif cmd=='points':
        q=np.asarray(get(a[0]).convert('RGBA')).astype(float);H,W=q.shape[:2];n=int(a[1]) if len(a)>1 else 64;c=H/n;L=q[...,:3]@[.3,.59,.11];P=[]
        for r in range(n):
            for j in range(int(W/c)):
                x,y=(j+.5)*c,(r+.5)*c;b=np.s_[int(y-c/2):int(y+c/2),int(x-c/2):int(x+c/2)]
                if q[b][...,3].mean()>150:P.append([round(x/W,3),round(y/H,3),round(L[b].mean()/255,2)])
        f=proj/'检查'/f'点阵_{a[0]}.json';f.parent.mkdir(exist_ok=True);f.write_text(json.dumps(P,separators=(',',':')),'utf8');print(f'{len(P)} 个点 → {f}，粘进 film.js 用')
    elif cmd=='grid':
        g=get(a[0]).convert('RGBA');R,C=int(a[1]),int(a[2]);m=np.asarray(g)[...,3]>40;rows=runs(m.any(1),R)
        if len(rows)!=R:sys.exit(f'只分得出 {len(rows)} 行，不是 {R} 行：上下的东西挨得太近，让用户重出，写明“每件之间留出一大块空”')
        cells=[]
        for y0,y1 in rows:
            cs=runs(m[y0:y1].any(0),C)
            if len(cs)!=C:sys.exit(f'有一行只分得出 {len(cs)} 件，不是 {C} 件：东西挨得太近')
            cells+=[(x0,y0,x1,y1) for x0,x1 in cs]
        for i,b in enumerate(cells,1):
            c=g.crop(b);c=c.crop(c.getchannel('A').point(lambda v:255*(v>20)).getbbox());p=Image.new('RGBA',(c.width+12,c.height+12));p.paste(c,(6,6));put(p,f'{a[3]}{i}')
    elif cmd=='persp':
        w,h=int(a[2]),int(a[3]);q=[tuple(map(float,p.split(','))) for p in a[4:8]];A=[];B=[]
        for (X,Y),(x,y) in zip([(0,0),(w,0),(w,h),(0,h)],q):A+=[[X,Y,1,0,0,0,-x*X,-x*Y],[0,0,0,X,Y,1,-y*X,-y*Y]];B+=[x,y]
        put(get(a[0]).convert('RGB').transform((w,h),Image.PERSPECTIVE,np.linalg.solve(np.array(A),np.array(B)),Image.BICUBIC),a[1])
    elif cmd=='poly':
        from PIL import ImageDraw,ImageFilter
        key=a[-1] if a[-1] in('dark','light') else '';q=[tuple(map(float,p.split(','))) for p in (a[2:-1] if key else a[2:])]
        if len(q)<3:sys.exit('至少要 3 个点')
        g=get(a[0]).convert('RGBA');m=Image.new('L',g.size,0);ImageDraw.Draw(m).polygon(q,fill=255);al=np.asarray(m.filter(ImageFilter.GaussianBlur(1.2)))/255.*(np.asarray(g)[...,3]/255.);c=np.asarray(g)[...,:3].astype(float)
        if key:
            l=c@[.3,.59,.11];l=l if key=='dark' else 255-l;k=np.clip((222-l)/50,0,1);al=al*k*k*(3-2*k);bg=np.array([245.,238,222]) if key=='dark' else np.array([12.,12,12]);c=np.clip((c-bg*(1-al[...,None]))/np.maximum(al[...,None],.15),0,255)
        o=Image.fromarray(np.dstack([c,al*255]).astype('u1'),'RGBA');b=o.getchannel('A').point(lambda v:255*(v>20)).getbbox()
        if not b:sys.exit('这一块切出来是空的，检查坐标')
        put(o.crop(b),a[1])
    elif cmd=='tile':
        x0,y0=map(int,a[2].split(','));x1,y1=map(int,a[3].split(','));n=int(a[4]) if len(a)>4 else 4;c=get(a[0]).convert('RGB').crop((x0,y0,x1,y1));o=Image.new('RGB',(c.width*n,c.height))
        for i in range(n):o.paste(c.transpose(Image.FLIP_LEFT_RIGHT) if i%2 else c,(i*c.width,0))
        put(o,a[1])
    else:sys.exit(__doc__)
except (IndexError,ValueError) as e:sys.exit(f'参数不对：{e}\n{__doc__}')
if new:
    F['extra']=F.get('extra',[])+[k for k in new if k not in F.get('extra',[])];(proj/'film.json').write_text(json.dumps(F,ensure_ascii=False,indent=1),'utf8')
