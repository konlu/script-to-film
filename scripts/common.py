"""公用：路径、ffmpeg、读写"""
import json,os,shutil,subprocess,sys
from pathlib import Path
SKILL=Path(__file__).resolve().parent.parent
for _s in (sys.stdout,sys.stderr):
    try:_s.reconfigure(encoding='utf-8')
    except Exception:pass
def ffmpeg():
    p=os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if p:return p
    try:
        import imageio_ffmpeg;return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:sys.exit('找不到 ffmpeg。装法：python -m pip install imageio-ffmpeg，或自行安装后加进 PATH，或设环境变量 FFMPEG')
def node():
    p=os.environ.get('NODE') or shutil.which('node')
    return p or sys.exit('找不到 node，请装 Node.js 22 或更新版本')
def load(proj):
    p=Path(proj).resolve();f=p/'film.json'
    if not f.exists():sys.exit(f'没有 {f}')
    try:return p,json.loads(f.read_text('utf8'))
    except json.JSONDecodeError as e:sys.exit(f'film.json 格式错误：{e}')
def run(*a,**k):return subprocess.run([str(x) for x in a],**k)
def src_hash(proj):
    """film.js、film.json、images 里的图、引擎有没有变过。和 film.mjs 里的 srcHash 算法一样，改一处要改两处"""
    import hashlib
    h=hashlib.sha256()
    for n in('film.js','film.json'):h.update((proj/n).read_bytes() if (proj/n).exists() else b'');h.update(b'\0')
    I=proj/'images'
    for f in sorted((x for x in I.iterdir() if x.is_file() and x.suffix in('.png','.webp','.jpg')),key=lambda x:x.name) if I.exists() else []:h.update(f'{f.name}:{f.stat().st_size}\n'.encode('utf8'))
    for n in('core.js','export.js','page.html'):h.update((SKILL/'engine'/n).read_bytes()) # 引擎修过也要重新验收、打包
    return h.hexdigest()[:16]
