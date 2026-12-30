// 交卷和盲看（一般由 go.py 调用）
// node review.mjs <项目> --shots 1,8,31     抽这几镜（无字幕，每镜 3 张）拼成 检查/交卷_*.jpg，在 检查/交卷.json 里建好要填的空
// node review.mjs <项目> --blind            全片打乱顺序、去掉字幕和镜号，拼成 检查/盲看_*.jpg
import{open}from'./browser.mjs';import{AT,PAGE,changed,draft,fresh,readJ,srcHash,flat,flatText,flatErrors}from'./film.mjs';import fs from'fs';import path from'path';
const a=process.argv.slice(2),pj=path.resolve(a[0]),chk=path.join(pj,'检查'),F=JSON.parse(fs.readFileSync(path.join(pj,'film.json'),'utf8')),html=draft(pj),blind=a.includes('--blind'),out=n=>path.join(chk,n);
let list;if(blind){let s=parseInt(srcHash(pj).slice(0,8),16)>>>0;const r=()=>(s=Math.imul(s^s>>>15,1|s)+0x6d2b79f5>>>0)/4294967296;list=[...F.shots];for(let i=list.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[list[i],list[j]]=[list[j],list[i]]}}
else{const ids=new Set();a[a.indexOf('--shots')+1].split(',').forEach(r=>{const[x,y]=r.split('-').map(Number);for(let i=x;i<=(y||x);i++)ids.add(i)});list=F.shots.filter(s=>ids.has(s.id))}
const code=i=>'图'+String(i+1).padStart(2,'0'),J=Math.min(+(process.env.JOBS||3),Math.ceil(list.length/3)),P=[],res=[];let bad=0;
const write=(n,o)=>fs.writeFileSync(out(n),JSON.stringify(o,null,1));
try{await Promise.all([...Array(J)].map(async(_,w)=>{const p=await open(html,'sc=.5');P.push(p);if(!w)await fresh(p,pj);await p.ev(PAGE+';window.NOTEXT=1');
 for(let i=w;i<list.length;i+=J){const s=list[i];if(!await p.ev(`!!SHOTS[${s.id}]`)){res[i]={miss:1};continue}
  try{const v=await p.ev(`(()=>{const o={sig:[],img:[]};for(const k of ${JSON.stringify(AT)}){const T=${s.t}+${s.d}*k;seek(T);o.sig.push(GRID(grab()));const c=document.createElement('canvas');c.width=480;c.height=270;const g=c.getContext('2d');g.drawImage(document.getElementById('c'),0,0,480,270);const L=${JSON.stringify(blind?code(i):'')}||'第 ${s.id} 镜  '+T.toFixed(2)+' 秒';g.font='bold 17px sans-serif';g.fillStyle='#000b';g.fillRect(4,4,g.measureText(L).width+14,24);g.fillStyle='#fff';g.fillText(L,11,22);o.img.push(c.toDataURL('image/jpeg',.92))}return o})()`);res[i]=v}catch(e){res[i]={err:e.message.split('\n')[0]}}}}));
 const miss=list.filter((_,i)=>res[i].miss).map(s=>s.id),err=list.map((s,i)=>res[i].err&&`第 ${s.id} 镜画不出来：${res[i].err}`).filter(Boolean);
 if(miss.length)console.log('还没写代码的镜头：'+miss.join('、'));err.forEach(e=>console.log('错误  '+e));if(miss.length||err.length){bad=2}else{
 const per=6,files=[];for(const f of fs.readdirSync(chk))if(blind&&/^盲看_\d+\.jpg$/.test(f))fs.rmSync(out(f));
 for(let g=0;g*per<list.length;g++){const T=res.slice(g*per,g*per+per).flatMap(r=>r.img),d=await P[0].ev(`(async()=>{const T=${JSON.stringify(T)},c=document.createElement('canvas');c.width=1446;c.height=T.length/3*272;const g=c.getContext('2d');g.fillStyle='#f0f';g.fillRect(0,0,c.width,c.height);for(let i=0;i<T.length;i++)g.drawImage(await createImageBitmap(await(await fetch(T[i])).blob()),i%3*482+1,Math.floor(i/3)*272+1);return c.toDataURL('image/jpeg',.9)})()`),n=blind?`盲看_${g+1}.jpg`:`交卷_${list[g*per].id}${list.length>1?'等':''}.jpg`;fs.writeFileSync(out(n),Buffer.from(d.split(',')[1],'base64'));files.push(out(n))}
 const SG=readJ(out('签名.json'),{});
 if(blind){write('盲看答案.json',Object.fromEntries(list.map((s,i)=>[code(i),{镜:s.id,sig:res[i].sig}])));write('盲看.json',{怎么填:'只看 盲看_*.jpg，不许先翻分镜、字幕、film.json 和 盲看答案.json。每张写一句：这一行画面在讲什么事',猜:Object.fromEntries(list.map((_,i)=>[code(i),'']))})}
 else{const R=readJ(out('交卷.json'),{镜头:{},批次:{}});list.forEach((s,i)=>{const g=SG[s.id],n=res[i].sig,x=s.plan||{},say=[s.look,s.move,x.change&&'变化：'+x.change].filter(Boolean).join('；'),o=R.镜头[s.id];if(!g)SG[s.id]={first:n,last:n};
   if(!o||!g||changed(g.last,n)||o.说好的!=say)R.镜头[s.id]={字幕:s.sub||'',说好的:say,看到的:'',三张之间变了什么:'',对得上:''};if(g&&changed(g.last,n))g.last=n});write('签名.json',SG);write('交卷.json',R);
  const D=F.shots.filter(s=>SG[s.id]).map(s=>({id:s.id,sig:SG[s.id].last})),r=flat(D);if(r){console.log(`到目前为止 ${D.length} 镜：${flatText(r)}`);flatErrors(r).forEach(e=>console.log('提醒  '+e))}}
 files.forEach(f=>console.log(f))}}catch(e){console.log('出错：'+e.message);bad=1}finally{await Promise.all(P.map(p=>p.close()));process.exit(bad)}
