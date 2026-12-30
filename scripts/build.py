"""打包成一个能双击渲染的网页。
python build.py <项目> --draft   草稿：缺图用占位图，不做参考画面，输出 检查/渲染_草稿.html（抽帧、验收都用它）
python build.py <项目>           正式：先过分镜检查，缺图直接报错，生成每镜参考画面，输出 双击渲染_片名.html"""
import base64,io,json,os,re,subprocess,sys,zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from common import SKILL,ffmpeg,load,node,src_hash
from PIL import Image,ImageDraw,ImageFilter
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
proj,film=load(sys.argv[1]);draft='--draft' in sys.argv;E=SKILL/'engine';chk=proj/'检查';chk.mkdir(exist_ok=True)
if subprocess.run([sys.executable,str(SKILL/'scripts'/'check.py'),str(proj)]+(['--quiet'] if draft else [])).returncode and not draft:sys.exit('分镜检查没过，先改 film.json')
if not draft:
    if film.get('rules',0)>=2:
        from records import problems
        try:v=json.loads((chk/'验收.json').read_text('utf8'))
        except Exception:v={}
        bad=problems(proj,film)
        if v.get('src')!=src_hash(proj) or not v.get('ok'):bad.append('现在这一版还没通过验收')
        if bad:sys.exit('还不能出正式版（运行 go.py，照它说的做）：\n  '+'\n  '.join(bad[:12]))
    else:print('注意：这是没走自动过关的老片，只做打包')
code=(proj/'film.js').read_text('utf8')
# 图片
def placeholder(k):
    im=Image.new('RGBA',(768,1024),(0,0,0,0));m=Image.new('L',im.size,0);ImageDraw.Draw(m).ellipse((90,60,678,964),fill=255);g=Image.radial_gradient('L').resize(im.size).point(lambda v:210-int(v*.6));im=Image.merge('RGBA',(g,g.point(lambda v:int(v*.86)),g.point(lambda v:int(v*.68)),m.filter(ImageFilter.GaussianBlur(3))));return im
used=set(re.findall(r"""(?:sprite|quad)\(\s*['"]([\w-]+)['"]""",code))|set(film.get('images',{}))|set(film.get('extra',[]));used-=set(film.get('unused',[]));imgs={};miss=[]
CC=Path(os.environ['IMGCACHE']) if os.environ.get('IMGCACHE') else None
def enc(k):
    f=next((proj/'images'/f'{k}{e}' for e in('.png','.webp','.jpg') if (proj/'images'/f'{k}{e}').exists()),None);lim=film.get('images',{}).get(k,{}).get('max',2048);c=None
    if f and CC:
        st=f.stat();c=CC/f'{k}_{st.st_size}_{st.st_mtime_ns}_{lim}.webp'
        if c.exists():return k,f,c.read_bytes()
    im=Image.open(f).convert('RGBA') if f else placeholder(k)
    if max(im.size)>lim:im.thumbnail((lim,lim),Image.LANCZOS)
    b=io.BytesIO();im.save(b,'WEBP',lossless=True,quality=60,exact=True);b=b.getvalue()
    if c:c.write_bytes(b)
    return k,f,b
with ThreadPoolExecutor(4) as ex:
    for k,f,b in ex.map(enc,sorted(used)):
        if not f:miss.append(k)
        imgs[k]='data:image/webp;base64,'+base64.b64encode(b).decode()
if miss:
    print('缺图（草稿里用占位图）：'+'、'.join(miss))
    if not draft:sys.exit('图没齐，不能出正式版')
# 字形：只打包用到的字
FONT={'main':SKILL/'fonts'/'NotoSerifSC-Bold.ttf','brush':SKILL/'fonts'/'MaShanZheng-Regular.ttf'};FONT.update({k:(proj/v if (proj/v).exists() else SKILL/'fonts'/v) for k,v in film.get('fonts',{}).items()})
src=code+json.dumps(film,ensure_ascii=False);chars={c for c in src if ord(c)>0x2000 or c.isalnum()}|set(' ·,.!?:;%+-=/()"\'“”，。：？！…、《》　×→℃&#@$¥')
gly={}
for k,f in FONT.items():
    if not f.exists():sys.exit(f'没有字体 {f}，先运行 python get_fonts.py')
    ft=TTFont(f,lazy=True);cm=ft.getBestCmap();gs=ft.getGlyphSet();z=1000/ft['head'].unitsPerEm;o={}
    for c in sorted(chars):
        if ord(c) in cm:p=SVGPathPen(gs,ntos=lambda v:str(round(v)));gs[cm[ord(c)]].draw(TransformPen(p,(z,0,0,-z,0,0)));o[c]=[round(ft['hmtx'][cm[ord(c)]][0]*z),p.getCommands()]
    gly[k]=o
    lack=[c for c in chars if c not in o and ord(c)>0x2e80]
    if lack and k=='main':print(f'字体 {k} 没有这些字：'+''.join(lack))
# 声音
aac='';a=film.get('audio')
if a:
    f=proj/a
    if not f.exists():sys.exit(f'没有音频 {f}')
    t=chk/'a.aac';subprocess.run([ffmpeg(),'-y','-v','error','-i',str(f),'-af',f"apad,afade=t=out:st={max(0,film['duration']-.8)}:d=0.8"+(',loudnorm=I=-14:TP=-1.5:LRA=14' if film.get('loudnorm',True) else ''),'-t',str(film['duration']),'-ar','44100','-ac','2','-c:a','aac','-b:a','192k','-f','adts',str(t)],check=True);aac=base64.b64encode(t.read_bytes()).decode()
R=lambda f:(E/f).read_text('utf8')
def page(refs,out):
    data=f"const FILM={json.dumps(film,ensure_ascii=False)},GLY={json.dumps(gly,ensure_ascii=False)},IMGS={json.dumps(imgs)},NAME={json.dumps(film['name'],ensure_ascii=False)},SRC='{src_hash(proj)}',AAC='{aac}',REFS='{refs}';"
    js=[data,R('core.js'),code,R('export.js')]
    if any('</script' in x.lower() for x in js):sys.exit('代码里不能出现 </script')
    out.write_text(R('page.html').replace('__NAME__',film['name']).replace('__JS__','\n'.join('<script>'+x+'</script>' for x in js)),'utf8');print(out,f'{out.stat().st_size/1048576:.1f} MB')
d=chk/'渲染_草稿.html';page('',d)
if draft:sys.exit()
n=len(film['shots']);J=min(4,n);cut=[round(i*n/J) for i in range(J+1)]
def one(i):
    f=chk/f'ref{i}.bin'
    if subprocess.run([node(),str(SKILL/'scripts'/'refs.mjs'),str(d),str(cut[i]),str(cut[i+1]),str(f)]).returncode:sys.exit('参考画面没生成')
    b=f.read_bytes();f.unlink();return b
with ThreadPoolExecutor(min(J,int(os.environ.get('JOBS') or J))) as ex:refs=b''.join(ex.map(one,range(J)))
assert len(refs)==n*(320*180+240*135)*3,'参考画面大小不对'
page(base64.b64encode(zlib.compress(refs,9)).decode(),proj/f"双击渲染_{film['name']}.html")
