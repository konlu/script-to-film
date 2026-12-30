"""环境检查。用法: python doctor.py   每项都是 OK 才能开工"""
import importlib,re,subprocess,sys
from common import SKILL,ffmpeg,node
bad=0
def say(ok,name,fix=''):
    global bad;bad+=not ok;print(('OK   ' if ok else '缺   ')+name+('' if ok else '  →  '+fix))
say(sys.version_info>=(3,9),f'Python {sys.version.split()[0]}','装 Python 3.9 以上')
for m,p in(('numpy','numpy'),('PIL','pillow'),('fontTools','fonttools')):
    try:importlib.import_module(m);say(True,p)
    except ImportError:say(False,p,f'python -m pip install {p}')
try:v=subprocess.run([node(),'-v'],capture_output=True,text=True).stdout.strip();say(int(re.findall(r'\d+',v)[0])>=22,'Node '+v,'装 Node.js 22 以上')
except SystemExit as e:say(False,'Node',str(e))
try:say(True,'ffmpeg '+ffmpeg())
except SystemExit as e:say(False,'ffmpeg',str(e))
for f in('NotoSerifSC-Bold.ttf','MaShanZheng-Regular.ttf'):say((SKILL/'fonts'/f).exists(),'字体 '+f,'python get_fonts.py')
r=subprocess.run([node(),str(SKILL/'scripts'/'browser.mjs')],capture_output=True,text=True,encoding='utf8');say(r.returncode==0,'浏览器 '+r.stdout.strip(),(r.stdout+r.stderr).strip()[-300:] or '装最新版 Chrome 或 Edge')
print('\n环境齐了' if not bad else f'\n还缺 {bad} 项，按箭头后面的办法补');sys.exit(bool(bad))
