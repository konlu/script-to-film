"""检查交卷记录和盲看记录是不是真填了、真改了。build.py 和 go.py 用"""
import difflib,json,re
V=lambda s:re.sub(r'[\s，。！？：；、“”‘’（）(),.!?:;-]','',str(s or ''))
def rj(f,d):
    try:return json.loads(f.read_text('utf8'))
    except FileNotFoundError:return d
    except json.JSONDecodeError as e:raise SystemExit(f'{f} 格式错误：{e}')
def _lab(a):
    f=lambda x:x**(1/3) if x>.008856 else 7.787*x+16/116;l=lambda v:((v/255+.055)/1.055)**2.4 if v/255>.04045 else v/255/12.92;o=[]
    for i in range(0,len(a),3):
        r,g,b=map(l,a[i:i+3]);X,Y,Z=f((.4124*r+.3576*g+.1805*b)/.9505),f(.2126*r+.7152*g+.0722*b),f((.0193*r+.1192*g+.9505*b)/1.089);o.append((116*Y-16,500*(X-Y),200*(Y-Z)))
    return o
def changed(s,t):  # 和 film.mjs 里的 changed 同一个标准
    for a,b in zip(s,t):
        d=[sum((x-y)**2 for x,y in zip(p,q))**.5 for p,q in zip(_lab(a),_lab(b))]
        if sum(d)/len(d)>1 or max(d)>6:return True
    return False
def batches(F):
    S=[s['id'] for s in F['shots']];k=[S[0]]+[s['id'] for s in F['shots'] if s.get('wow')][:1]+[S[-1]];k=sorted(set(k),key=S.index);r=[i for i in S if i not in k]
    return [k]+[r[i:i+5] for i in range(0,len(r),5)]
def shot_issues(R,ids):
    """返回 (没填好的, 自己说对不上的)"""
    M=R.get('镜头',{});todo=[];no=[];texts={V(M[k]['看到的']):k for k in reversed(list(M)) if V(M[k].get('看到的'))}
    for i in ids:
        r=M.get(str(i));n=f'第 {i} 镜'
        if not r:todo.append(n+' 还没交卷');continue
        a,c,ok=V(r.get('看到的')),V(r.get('三张之间变了什么')),str(r.get('对得上') or '').strip()
        if ok=='否':no.append(i);continue
        if len(a)<15:todo.append(n+'“看到的”太短，至少 15 个字，写图里真有的东西')
        elif difflib.SequenceMatcher(None,a,V(r['说好的'])).ratio()>.8:todo.append(n+'“看到的”是照抄“说好的”。看着图重写')
        elif texts.get(a)!=str(i):todo.append(f'{n}“看到的”和第 {texts[a]} 镜一模一样')
        if len(c)<6:todo.append(n+'“三张之间变了什么”没写清楚')
        if ok!='是':todo.append(n+'“对得上”要写 是 或 否')
    return todo,no
def batch_issues(R,SG,ids):
    """每批至少返工一镜：挑最弱的，真的改过画面才算"""
    b=R.get('批次',{}).get('、'.join(map(str,ids)),{});w=b.get('最弱的一镜')
    if w not in ids:return ['这一批里哪一镜最弱，还没挑（填镜号）']
    if len(V(b.get('弱在哪')))<6:return ['最弱的一镜弱在哪，没写清楚']
    g=SG.get(str(w))
    if not g or not changed(g['first'],g['last']):return [f'第 {w} 镜是你自己挑的最弱一镜，画面还没改']
    return []
def blind_issues(chk,SG):
    B=rj(chk/'盲看.json',None);A=rj(chk/'盲看答案.json',None)
    if not B or not A:return ['还没盲看']
    if [k for k in A if len(V(B.get('猜',{}).get(k)))<6]:return ['盲看还没猜完']
    P=B.get('对答案') or {}
    if [k for k in A if str(P.get(k,{}).get('判') or '').strip() not in('懂','不懂')]:return ['盲看还没对答案']
    bad=[k for k in A if P[k]['判'].strip()=='不懂'];r=[]
    left=[A[k]['镜'] for k in bad if not changed(A[k]['sig'],SG.get(str(A[k]['镜']),{}).get('last',A[k]['sig']))]
    if left:r.append('盲看没看懂、还没改的：第 '+'、'.join(map(str,left))+' 镜')
    return r
def problems(proj,F):
    chk=proj/'检查';R=rj(chk/'交卷.json',{});SG=rj(chk/'签名.json',{});o=[]
    for b in batches(F):
        t,no=shot_issues(R,b);o+=t+[f'第 {i} 镜自己写了“对不上”，还没改' for i in no]
        if not t and not no:o+=batch_issues(R,SG,b)
    return o or blind_issues(chk,SG)
