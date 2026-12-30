"""总指挥。python go.py <项目>
反复运行它就行：能自动做的（抠图、打包、抽图、验收、出正式版、出封面）它自己做，做不了的就写明下一步。
照着做完再运行一次，直到它说“全部过关”。检查不用停下来问用户，只有要用户生图时才停。"""
import json,os,re,subprocess,sys
from common import SKILL,load,node,src_hash
from records import V,batch_issues,batches,blind_issues,rj,shot_issues
if len(sys.argv)<2:sys.exit(__doc__)
proj,F=load(sys.argv[1]);chk=proj/'检查';chk.mkdir(exist_ok=True);SC=SKILL/'scripts';ME=f'python "{SC/"go.py"}" "{proj}"'
if F.get('rules',0)<2 and list(proj.glob('双击渲染_*.html')):sys.exit('这是老片，没有施工单，不走自动过关。要重做画面，就在 film.json 写 "rules": 2，再补施工单')
def sh(*a,quiet=False):
    r=subprocess.run([str(x) for x in a],capture_output=True,text=True,encoding='utf8',errors='replace');t=(r.stdout+r.stderr).strip()
    if t and not(quiet and not r.returncode):print(t)
    return r.returncode,t
py=lambda n,*a,**k:sh(sys.executable,SC/n,proj,*a,**k);js=lambda n,*a,**k:sh(node(),SC/n,proj,*a,**k)
def progress(line):
    f=proj/'进度.md';t=f.read_text('utf8') if f.exists() else f"# 《{F['name']}》进度\n";b=f'<!-- 自动 -->\n**现在到哪了（go.py 写的）**：{line}\n\n接手的人运行：`{ME}`\n<!-- /自动 -->'
    t=re.sub(r'<!-- 自动 -->.*?<!-- /自动 -->',lambda _:b,t,flags=re.S) if '<!-- 自动 -->' in t else t.rstrip()+'\n\n'+b+'\n';f.write_text(t,'utf8')
def stop(who,title,*lines):
    progress(title);print(f'\n【{who}】{title}')
    for l in lines:print('  '+l)
    if who=='你来做':print(f'  做完再运行：{ME}\n  别停下来问用户，接着做。')
    sys.exit(0)
# 1 分镜和施工单
if any('把这里换成' in s.get('sub','') for s in F['shots']):stop('你来做','写分镜和施工单','按 SKILL.md 第 1–4 步写好 分镜.md、film.json、生图提示词.md')
names=list(F.get('images',{}));raw=proj/'images'/'原图';ext=('.png','.jpg','.jpeg','.webp')
lack=[k for k in names if not any((raw/(k+e)).exists() for e in ext)]
if not lack:
    if [k for k in names if not (proj/'images'/f'{k}.png').exists()]:
        if py('cutout.py')[0]:stop('你来做','有图抠不好','按上面的提示处理。要重出图，就给用户一条改好的提示词')
        stop('你来做','图抠好了，逐张打开看','对照 生图提示词.md 里的“合格标准”；不合格的，给用户改好的提示词',f'合格就切零件：python "{SC/"parts.py"}" "{proj}" …（用法见 references/11），整幅背景一定要拆开','再把每镜 plan.parts 改成真的零件名')
rc,_=py('check.py')
if rc:stop('你来做','分镜检查没过，把上面的错误改到清零','只改 film.json、生图提示词.md；分镜.md 同步改')
if lack:stop('要用户做',f'生图，还缺 {len(lack)} 张：'+'、'.join(lack),'把 生图提示词.md 里这几条完整贴给用户，每条一个代码块；第一张是定调图',f'图按文件名放进 {raw}','这里要停下来等用户放图。别的检查都不用等')
# 2 逐批写、逐批交卷
R=lambda:rj(chk/'交卷.json',{});G=lambda:rj(chk/'签名.json',{})
def draft():
    h=chk/'渲染_草稿.html'
    if not h.exists() or f"SRC='{src_hash(proj)}'" not in h.read_text('utf8'):
        rc,_=py('build.py','--draft',quiet=True)
        if rc:stop('你来做','草稿打包失败，按上面的报错改')
BS=batches(F);why=lambda t:[x for x in t[:12]]
def hand_in(ids,head):
    """抽图、查记录。有事就停下来说清楚，没事就返回"""
    draft();rc,t=js('review.mjs','--shots',','.join(map(str,ids)))
    if rc:
        m=re.search(r'还没写代码的镜头：([\d、]+)',t)
        if m:stop('你来做',f'{head}：写第 {m[1]} 镜的代码','先看 film.json 里这几镜的 plan，一镜写一个 SHOTS[镜号]，零件、光、变化一样不少','写法：references/07_引擎手册.md、references/11_质感配方.md；好坏对照：examples/好坏对照/')
        stop('你来做',f'{head}：画面出错，按上面的报错改 film.js')
    todo,no=shot_issues(R(),ids)
    if no:stop('你来做',f'{head}：第 '+'、'.join(map(str,no))+' 镜自己说了“对不上”，去改 film.js','改的是画面，不是把“说好的”改简单')
    if todo:stop('你来做',f'{head}：看图，填 检查/交卷.json','打开上面列出的 交卷_*.jpg，一镜一行，三张是同一镜的前、中、后','“看到的”只写图里真有的；和“说好的”差一样东西，“对得上”就写 否，然后去改画面',*why(todo))
for n,b in enumerate(BS):
    head='关键三镜' if not n else f'第 {n} 批（共 {len(BS)-1} 批）';r,sg=R(),G();t,no=shot_issues(r,b)
    if t or no or batch_issues(r,sg,b):
        hand_in(b,head);r,sg=R(),G();k='、'.join(map(str,b));r.setdefault('批次',{}).setdefault(k,{'最弱的一镜':None,'弱在哪':''});(chk/'交卷.json').write_text(json.dumps(r,ensure_ascii=False,indent=1),'utf8')
        w=batch_issues(r,sg,b)
        if w:stop('你来做',f'{head}：返工最弱的一镜',f'在 检查/交卷.json 的 批次→"{k}" 里填镜号和弱在哪，照 references/08_看图改图.md 改 film.js',*(['关键三镜要和 examples/好坏对照/、examples/范例_没有调查没有发言权/关键画面/ 放一起比，明显更平更空就重画'] if not n else []),*w)
        print(f'{head}：过了')
# 3 全片验收
def qa():
    draft();v=rj(chk/'验收.json',{})
    if v.get('src')!=src_hash(proj) or not v.get('ok'):
        rc,_=js('qa.mjs');v=rj(chk/'验收.json',{})
        if v.get('错误'):stop('你来做','全片验收没过，把上面的错误改到清零','说“太平”的，回去换场景、拆零件、换光，别只调颜色')
        if v.get('重新交卷'):
            hand_in(v['重新交卷'],'改过的镜头');js('qa.mjs')
            if not rj(chk/'验收.json',{}).get('ok'):stop('你来做','验收还是没过，看上面的提示')
qa()
# 4 盲看
bl=blind_issues(chk,G())
if bl==['还没盲看']:
    if js('review.mjs','--blind')[0]:stop('你来做','盲看图没抽出来，看上面的报错')
    bl=['盲看还没猜完']
if bl==['盲看还没猜完']:stop('你来做','盲看：没字幕、打乱顺序，猜每一行在讲什么','打开 检查/盲看_*.jpg，把猜的写进 检查/盲看.json 的“猜”','能开子代理或新对话，就让它来猜，只给它图和 盲看.json，不给它看分镜','只能自己来，也要先看图后翻文件')
if bl==['盲看还没对答案']:
    f=chk/'盲看.json';B=rj(f,{});A=rj(chk/'盲看答案.json',{});sub={s['id']:(s.get('sub') or '（没字幕）')+'｜'+s['look'] for s in F['shots']};P=B.setdefault('对答案',{})
    for k in sorted(A):P.setdefault(k,{'镜':A[k]['镜'],'本来要讲':sub[A[k]['镜']],'猜的是':B['猜'][k],'判':''})
    f.write_text(json.dumps(B,ensure_ascii=False,indent=1),'utf8');stop('你来做','对答案，在 检查/盲看.json 的“对答案”里逐条写 懂 或 不懂','猜的和本来要讲的，七成对上才算 懂。拿不准就写 不懂')
if bl:stop('你来做','把没看懂的镜头重画',*bl,'加认得出的东西、让动作真的发生，别靠字幕解释')
# 5 正式版、封面、记录
out=proj/f"双击渲染_{F['name']}.html";mk=chk/'已打包.txt'
if not out.exists() or not mk.exists() or mk.read_text('utf8')!=src_hash(proj):
    print('正在出正式版，要一两分钟……',flush=True)
    if py('build.py')[0]:stop('你来做','正式版没出来，看上面的报错')
    mk.write_text(src_hash(proj),'utf8')
cov=[proj/'封面_3比4.jpg',proj/'封面_4比3.jpg'];cj=proj/'cover.js'
if not cj.exists():stop('你来做','写 cover.js，两种比例各自摆','写法见 references/09_交付.md 的“封面”')
if any(not c.exists() or c.stat().st_mtime<cj.stat().st_mtime for c in cov):
    if js('cover.mjs')[0]:stop('你来做','封面没出来，看上面的报错')
    stop('你来做','两张封面出好了，打开看一眼','缩到手机那么小还认得出、字没压脸，就继续；不行就改 cover.js')
rec=proj.parent/'风格记录.md'
if not rec.exists() or F['name'] not in rec.read_text('utf8'):stop('你来做',f'在 {rec} 加一行，写上片名《{F["name"]}》')
progress('全部过关');print(f"""
【全部过关】交给用户：
  {out}
  {cov[0]}
  {cov[1]}
照实告诉用户：逐镜看过图、验收通过；没有连着播放，没听过声音，没在用户电脑上渲染。""")
