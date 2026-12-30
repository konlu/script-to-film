"""分镜检查。python check.py <项目>  |  python check.py --estimate 文案.txt（按文案估时长）"""
import json,re,sys
from common import load
VIS=lambda s:len(re.sub(r'[\s，。！？：；、“”‘’《》…,.!?:;"\'（）()·—-]','',s))
need=lambda s:max(1.2,VIS(s)/5+.35)   # 每秒约 5 个字，再留一点反应时间
if sys.argv[1]=='--estimate':
    L=[x.strip() for x in re.split(r'[\n。！？!?]+',open(sys.argv[2],encoding='utf8').read()) if x.strip()];r=sum(need(x) for x in L);v=max(2.0*len(L),r)
    print(f'{len(L)} 句，{sum(map(VIS,L))} 字\n只够读完：{r:.0f} 秒\n建议时长：{v*1.15:.0f}–{v*1.35:.0f} 秒（加上留白、转场和高潮的无字画面）\n建议镜头数：{round(v*1.25/2.6)}–{round(v*1.25/2.0)} 个')
    long=[x for x in L if VIS(x)>16]
    if long:print('这些句子一屏放不下，要拆短：\n  '+'\n  '.join(long))
    sys.exit()
proj,F=load(sys.argv[1]);E=[];W=[];S=F.get('shots',[])
for k in('name','duration','shots'):
    if k not in F:sys.exit('film.json 缺 '+k)
bpm=F.get('bpm');beats=None
aj=proj/'检查'/'audio.json'
if F.get('user_audio'):
    if not aj.exists():E.append('用户给了音频，但没有运行 beat.py')
    else:
        A=json.loads(aj.read_text('utf8'));B=A['beats'];half=[(x+y)/2 for x,y in zip(B,B[1:])] if A.get('bpm',0)>=110 else [];beats=sorted(set(B+half+A.get('onsets',[])+A.get('phrases',[])))   # 快歌允许切在半拍上
        if abs(A['duration']-F['duration'])>.6:W.append(f"成片 {F['duration']} 秒，音频 {A['duration']:.1f} 秒，确认是有意截取")
t=0;img=0;ids=set();still=0;run=0;off=[]
for i,s in enumerate(S):
    n=f"第 {s.get('id')} 镜"
    for k in('id','t','d','look','move','why'):
        if k not in s or s[k] in('',None):E.append(f'{n} 缺 {k}')
    if s.get('id') in ids:E.append(n+' 编号重复')
    ids.add(s.get('id'))
    if abs(s['t']-t)>.002:E.append(f"{n} 开始时间 {s['t']} 和上一镜结束 {t:.3f} 接不上")
    t=s['t']+s['d'];fr=s['d']*30
    if abs(fr-round(fr))>.01:E.append(f"{n} 时长 {s['d']} 不是整帧（1/30 秒的倍数）")
    b=s.get('sub','')
    if b:
        if s['d']+.01<need(b):E.append(f"{n} 字幕「{b}」要 {need(b):.1f} 秒才读得完，只给了 {s['d']} 秒")
        if VIS(b)>18:E.append(f'{n} 字幕 {VIS(b)} 个字，太长，拆成两镜')
        elif VIS(b)>14:W.append(f'{n} 字幕 {VIS(b)} 个字，偏长')
        if s.get('hl') and s['hl'] not in b:E.append(f"{n} 重点词「{s['hl']}」不在字幕里")
    if s['d']>6:W.append(f"{n} 长 {s['d']} 秒，中间必须有第二个变化")
    if s.get('make') not in('code','image','mix'):E.append(n+' make 要写 code（代码）/ image（生图）/ mix（两者都有）')
    if s.get('make') in('image','mix'):
        img+=1
        if not s.get('imgs'):E.append(n+' 用了生图，但没写 imgs（图片代号）')
        for k in s.get('imgs',[]):
            if k not in F.get('images',{}):E.append(f'{n} 的图片 {k} 没登记在 images 里')
    run=run+1 if s.get('hold') else 0;still+=bool(s.get('hold'))
    if run>2:W.append(f'{n} 已经连续 {run} 镜没有新画面')
    if i and not s.get('soft'):
        x=s['t']
        if beats:d=min(abs(x-b) for b in beats)
        elif bpm:g=60/bpm/2;d=abs((x-F.get('beat0',0)+g/2)%g-g/2)
        else:d=0
        if d>.051:off.append(f"第 {s['id']} 镜 {x:.2f}s（差 {d:.2f}）")
if S and abs(t-F['duration'])>.01:E.append(f"镜头总长 {t:.2f}，和 duration {F['duration']} 对不上")
if off:(E if len(off)>len(S)*.2 else W).append('切点没踩在拍子上：'+'、'.join(off))
pk=[s['t']+s['d']*.5 for s in S if s.get('peak')]
if not pk:E.append('没有一个镜头标 peak（高潮）')
else:
    g=[0]+pk+[F['duration']];m=max(b-a for a,b in zip(g,g[1:]))
    if m>13:W.append(f'有 {m:.0f} 秒没有小高潮，建议每 8–10 秒一个')
if not any(s.get('wow') for s in S):E.append('没有一个镜头标 wow（让人想重看的那一下）')
if S and S[0]['d']>3.2:W.append('第一镜超过 3 秒，开头要更快给出冲突')
if S and len(S)>8 and not .05<=still/len(S)<=.4:W.append(f'“停住”的镜头占 {still/len(S):.0%}，建议在 10%–30%')
P=proj/'生图提示词.md';tx=P.read_text('utf8') if P.exists() else ''
for k,v in F.get('images',{}).items():
    m=re.search(rf'^##[^\n]*\b{re.escape(k)}\b[^\n]*\n(.*?)(?=^## |\Z)',tx,re.S|re.M)
    if not m:E.append(f'图片 {k} 在 生图提示词.md 里没有对应小节');continue
    c=re.search(r'```[^\n]*\n(.*?)```',m[1],re.S)
    if not c or len(c[1])<350:E.append(f'图片 {k} 的提示词只有 {len(c[1]) if c else 0} 字，不够细（至少 350 字）')
    else:
        lack=[w for w in('主体','构图','光线','材质','色彩','背景','不要','比例') if w not in c[1]]
        if lack:E.append(f'图片 {k} 的提示词没写：'+'、'.join(lack))
# 施工单：每镜写代码之前先想清楚的七样东西（rules 2 起必填）
if not F.get('rules'):
    if not list(proj.glob('双击渲染_*.html')):E.append('film.json 最上面缺 "rules": 2（新片都要写，施工单和自动过关靠它）')
else:
    import math
    KEY={'place':'在哪','front':'前面放什么','mid':'中间主体','back':'后面是什么','light':'光从哪来、什么颜色','change':'从开头到结尾变了什么','parts':'用哪几个零件'}
    CAM=re.compile(r'^(镜头|画面|人物|背景|整体)?(慢慢|缓缓|轻轻|轻微|持续|匀速|快速)*(地)?(推近|推进|拉近|拉远|放大|缩小|平移|横移|左移|右移|上移|下移|摇移|推|拉|摇|移)(一点|少许|镜头)*$')
    names=set(F.get('images',{}))|set(F.get('extra',[]));have=F.get('images') and all(any((proj/'images'/(k+e)).exists() for e in('.png','.webp','.jpg')) for k in F['images'])
    PL=[];seen={}
    for s in S:
        n=f"第 {s.get('id')} 镜";p=s.get('plan')
        if not isinstance(p,dict):E.append(n+' 没有施工单 plan');continue
        lack=[f'{k}（{v}）' for k,v in KEY.items() if not p.get(k)]
        if lack:E.append(f'{n} 施工单缺：'+'、'.join(lack));continue
        c=str(p['change']).strip()
        if VIS(c)<8 or all(CAM.match(x) for x in re.split(r'[，,；;、。]',c) if x.strip()):E.append(f'{n} change 写的是「{c}」：光动镜头不算变化，要写画面里的东西变成了什么样')
        if c in seen:E.append(f'{n} 的 change 和第 {seen[c]} 镜一字不差')
        seen.setdefault(c,s['id'])
        if not isinstance(p['parts'],list):E.append(n+' parts 要写成列表，例如 ["tree","代码:落叶"]')
        elif have:
            un=[x for x in p['parts'] if x not in names and not str(x).startswith('代码')]
            if un:E.append(f'{n} 施工单里的零件不存在：'+'、'.join(map(str,un))+'。用 parts.py 切出来，或写成 "代码:名字"')
        PL.append((s['id'],str(p['place']).strip()+'｜'+str(p['light']).strip()))
        same=[f'{x} 和 {y}' for i,x in enumerate(('front','mid','back','change')) for y in ('front','mid','back','change')[i+1:] if str(p[x]).strip()==str(p[y]).strip()]
        if same:E.append(f'{n} 施工单抄来抄去：'+'、'.join(same)+' 写的是同一句。前面、中间、后面、变化是四样不同的东西')
        if str(s.get('look','')).strip()==c:E.append(f'{n} look 和 change 一字不差：look 写“画面里有什么”，change 写“开头到结尾变成了什么”')
        sb=re.sub(r'[“”"。，！？\s]','',s.get('sub') or '');wy=re.sub(r'[“”"。，！？\s]','',str(s.get('why') or ''))
        if len(sb)>=4 and sb in wy:E.append(f'{n} why 只是把字幕抄了一遍：写清楚为什么用这个画面，观众会有什么感觉')
    if len(PL)==len(S) and len(S)>=10:
        one=[s['id'] for s in S if len([x for x in s['plan']['parts'] if not str(x).startswith('代码')])<=1 and s.get('make') in('image','mix')]
        if len(one)>len(S)*.4:E.append(f"{len(one)} 镜只用了一张整图铺满，超过四成，人和背景会粘在一起。把图拆成前后几层再搭（references/13_立体分层.md）：第 "+'、'.join(map(str,one[:12]))+' 镜…')
        hd={}
        for s in S:hd.setdefault(str(s.get('why') or '')[:3],[]).append(s['id'])
        k=max(hd,key=lambda x:len(hd[x]))
        if len(hd[k])>len(S)*.3 and k:E.append(f'{len(hd[k])} 镜的 why 都用「{k}」开头，是套话，逐镜重写')
        cnt={}
        for _,k in PL:cnt[k]=cnt.get(k,0)+1
        need_n=math.ceil(len(S)/6);top=max(cnt,key=cnt.get)
        if len(cnt)<need_n:E.append(f'全片只有 {len(cnt)} 种“地点加光”，至少要 {need_n} 种：换地方、换季节、换时间、换冷暖')
        if cnt[top]>len(S)*.4:E.append(f'「{top}」用了 {cnt[top]} 镜，超过四成，画面会平')
        r=1
        for (_,x),(i,y) in zip(PL,PL[1:]):
            r=r+1 if x==y else 1
            if r==5:E.append(f'到第 {i} 镜，已经连续 5 镜同一个地方、同一种光')
        fr=[s['id'] for s in S if re.match(r'^(无|没有|空)',str(s['plan']['front']))]
        if len(fr)>len(S)*.4:E.append(f'{len(fr)} 镜没有前景，超过四成。前景放个虚的、暗的、被切掉一部分的东西')
    if len(S)>=10:
        T=F.get('thread') or {};pos=[i for i,s in enumerate(S) if s.get('id') in (T.get('shots') or [])]
        if not T.get('what') or not T.get('change') or len(pos)<3:E.append('缺贯穿全片的东西：在 film.json 写 "thread": {"what":"是什么","shots":[至少 3 个镜号],"change":"最后变成什么样"}')
        elif pos[0]>len(S)/3 or pos[-1]<len(S)*.8:E.append('贯穿全片的东西要在前三分之一出现，结尾再出现一次，而且变了样')
    if have:
        gone=[k for k in F.get('extra',[]) if k not in F.get('unused',[]) and not any((proj/'images'/(k+e)).exists() for e in('.png','.webp','.jpg'))]
        if gone:W.append('extra 里登记了但没有文件：'+'、'.join(gone))
        if len(F['images'])>=3 and len(F.get('extra',[]))-len(gone)<len(F['images']):E.append(f"零件没拆够：{len(F['images'])} 张生图只切出 {len(F.get('extra',[]))-len(gone)} 个零件，至少要一样多。整幅背景拆成树、墙、门、地面，每样能单独动、单独打光")
q='--quiet' in sys.argv
if not q or E:
    for x in E:print('错误  '+x)
    if not q:
        for x in W:print('提醒  '+x)
print(f"分镜 {len(S)} 镜，{F['duration']} 秒，生图 {img} 镜共 {len(F.get('images',{}))} 张：{'通过' if not E else str(len(E))+' 个错误'}，{len(W)} 个提醒");sys.exit(bool(E))
