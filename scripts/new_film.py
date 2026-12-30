"""建新片工程。python new_film.py <项目文件夹> <片名>"""
import json,shutil,sys
from pathlib import Path
from common import SKILL
p=Path(sys.argv[1]).resolve();name=sys.argv[2]
if (p/'film.json').exists():sys.exit('这个项目已经建过了：'+str(p))
for d in('images/原图','检查','关键画面'):(p/d).mkdir(parents=True,exist_ok=True)
for f in(SKILL/'templates').iterdir():
    t=p/f.name
    if not t.exists():t.write_text(f.read_text('utf8').replace('__NAME__',name).replace('__SKILL__',SKILL.as_posix()),'utf8')
print('建好了：',p);print('下一步：填 分镜.md 和 film.json，再写 生图提示词.md')
