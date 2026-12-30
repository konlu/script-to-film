"""下载免费可商用字体（SIL OFL）到 skill 的 fonts/。用法: python get_fonts.py"""
import time,urllib.request
from common import SKILL
B='https://raw.githubusercontent.com/google/fonts/main/ofl/';D=SKILL/'fonts';D.mkdir(exist_ok=True)
def get(u,f):
    if f.exists():print('已有',f.name);return
    print('下载',f.name);t=f.with_suffix('.part')
    for i in range(5):
        try:urllib.request.urlretrieve(B+u,t);t.replace(f);return
        except OSError as e:print('  失败，稍后重试：',e);time.sleep(3*(i+1))
    raise SystemExit('下载失败，请检查网络后再运行一次')
get('mashanzheng/MaShanZheng-Regular.ttf',D/'MaShanZheng-Regular.ttf');get('mashanzheng/OFL.txt',D/'OFL-MaShanZheng.txt');get('notoserifsc/OFL.txt',D/'OFL-NotoSerifSC.txt')
o=D/'NotoSerifSC-Bold.ttf'
if not o.exists():
    v=D/'NotoSerifSC-var.ttf';get('notoserifsc/NotoSerifSC%5Bwght%5D.ttf',v)
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    print('从可变字体取出粗体，约一两分钟');f=TTFont(v);instantiateVariableFont(f,{'wght':700},inplace=True);f.save(o);v.unlink()
print('完成')
