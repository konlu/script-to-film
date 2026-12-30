"""抠图。python cutout.py <项目>   把 images/原图/ 里的图抠掉纯色背景，存成 images/代号.png
只处理 film.json 里 images 登记过的代号。登记项 cut：'auto' 自动取四角颜色 / 'none' 不抠（整幅背景、纸张）。自带透明背景的直接用"""
import sys
import numpy as np
from PIL import Image,ImageFilter
from common import load
proj,F=load(sys.argv[1]);R=proj/'images'/'原图';bad=0
for k,v in F.get('images',{}).items():
    f=next((x for x in R.glob(k+'.*') if x.suffix.lower() in('.png','.jpg','.jpeg','.webp')),None)
    if not f:print(f'缺图  {k}  请放到 {R/(k+".png")}');bad+=1;continue
    im=Image.open(f);a0=im.convert('RGBA')
    if v.get('cut','auto')=='none':a0.convert('RGB').save(proj/'images'/f'{k}.png');print('原样  ',k,im.size);continue
    A=np.asarray(a0).astype(float)
    if A[...,3].min()<10:out=a0;note='自带透明'
    else:
        c=A[...,:3];h,w=c.shape[:2];m=max(4,min(h,w)//60);cor=[c[:m,:m],c[:m,-m:],c[-m:,:m],c[-m:,-m:]] ;med=np.array([x.reshape(-1,3).mean(0) for x in cor]);bg=np.median(med,0)
        if np.abs(med-bg).max()>40:print(f'注意  {k} 四个角颜色不一致，背景不够纯，抠完要看边缘')
        dom=int(np.argmax(bg));o=[i for i in range(3) if i!=dom];key=bg[dom]-bg[o].max()
        if key>60:  # 绿幕/蓝幕：按色差抠，并去掉溢色
            df=c[...,dom]-c[...,o].max(-1);al=1-np.clip((df-key*.12)/(key*.55),0,1);sp=np.minimum(c[...,dom],c[...,o].max(-1));c=c.copy();c[...,dom]=np.where(df>0,sp,c[...,dom]);note='绿幕' if dom==1 else '蓝幕' if dom==2 else '红底'
        else:  # 灰、白、黑底：只去掉和画面边缘连通的背景，主体内部同色不受影响
            d=np.sqrt(((c-bg)**2).sum(-1));q=Image.fromarray(((d<34)*255).astype('u1'));from PIL import ImageDraw
            q=q.convert('L')
            for p in[(0,0),(w-1,0),(0,h-1),(w-1,h-1),(w//2,0),(0,h//2),(w-1,h//2)]:
                if q.getpixel(p)==255:ImageDraw.floodfill(q,p,128)
            al=np.asarray(q.point(lambda v:0 if v==128 else 255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2)))/255.;note='纯色底'
        a=Image.fromarray((al*255).astype('u1'));out=Image.fromarray(np.dstack([np.clip(c,0,255),np.asarray(a)]).astype('u1'),'RGBA')
    bb=out.getchannel('A').point(lambda v:255 if v>20 else 0).getbbox()
    if not bb:print('失败  ',k,'整张都被抠掉了，背景色和主体太接近');bad+=1;continue
    cov=np.asarray(out.getchannel('A')).mean()/255;p=6;bb=(max(0,bb[0]-p),max(0,bb[1]-p),min(out.width,bb[2]+p),min(out.height,bb[3]+p))
    edge=[n for n,x in zip(('左','上','右','下'),(bb[0]==0,bb[1]==0,bb[2]==out.width,bb[3]==out.height)) if x]
    out.crop(bb).save(proj/'images'/f'{k}.png');print('抠好  ',k,note,out.size,'→',(bb[2]-bb[0],bb[3]-bb[1]),f'主体占 {cov:.0%}',('主体碰到'+''.join(edge)+'边，可能被裁' if edge else ''),('清晰度偏低，建议重出 1500 像素以上' if max(bb[2]-bb[0],bb[3]-bb[1])<900 else ''))
sys.exit(bool(bad))
