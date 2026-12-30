// 成片验收（用草稿页跑）：node qa.mjs <项目>。查：太黑、过曝、不动、字看不清、每次画得不一样、整条片子平不平；结果记到 检查/验收.json，正式打包时要用
import{open}from'./browser.mjs';import{AT,PAGE,changed,draft,flat,flatErrors,flatText,fresh,readJ,srcHash}from'./film.mjs';import{sweep}from'./frames.mjs';import fs from'fs';import path from'path';const pj=path.resolve(process.argv[2]),F=JSON.parse(fs.readFileSync(pj+'/film.json','utf8')),html=draft(pj),N=F.shots.length,J=Math.min(+(process.env.JOBS||3),Math.ceil(N/6)),P=[],E=[],W=[],SH=[],redo=[];const t0=Date.now();
const avg=a=>a.reduce((x,y)=>x+y,0)/a.length,dif=(a,b)=>avg(a.map((v,i)=>Math.abs(v-b[i]))),hi=a=>[...a].sort((x,y)=>y-x)[Math.floor(a.length*.05)];
try{await Promise.all([...Array(J)].map(async(_,w)=>{const p=await open(html,'sc=.5');P.push(p);if(!w)await fresh(p,pj);
 await p.ev(PAGE+`;window.QA=(t,c)=>{window.NOTEXT=1;seek(t);window.NOTEXT=0;const q=grab(),o=new Uint8Array(96*54);for(let y=0;y<54;y++)for(let x=0;x<96;x++){let s=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++){const k=((H-1-y*20-j*5)*W+x*20+i*5)*4;s+=q[k]*.3+q[k+1]*.59+q[k+2]*.11}o[y*96+x]=s/16}return[Array.from(o),c?GRID(q):0]}`);
 const Q=(t,c=0)=>p.ev(`QA(${t},${c})`),mine=[];for(let i=Math.round(w*N/J);i<Math.round((w+1)*N/J);i++){const s=F.shots[i],e=[],at=k=>s.t+s.d*k;const[a]=await Q(s.t+.02),[,g0]=await Q(at(AT[0]),1),[m,g1]=await Q(at(AT[1]),1),[m2]=await Q(at(AT[1])+.27),[,g2]=await Q(at(AT[2]),1),[z]=await Q(s.t+s.d-.04);
  if(!i){const[f0]=await Q(0);if(hi(f0)<60)e.push(`第一帧太暗（亮部只有 ${hi(f0)|0}/255）：信息流里的第一眼就是它，要一开场就有画面`)}
  if(hi(m)<38&&!s.dark)e.push(`第 ${s.id} 镜中段太暗（亮部 ${hi(m)|0}/255）；故意的就在 film.json 里写 "dark":true`);if(avg(m)>205)e.push(`第 ${s.id} 镜中段过曝`);
  const mv=dif(m,m2);if(mv<.35&&!s.hold)e.push(`第 ${s.id} 镜中段几乎没动（变化 ${mv.toFixed(2)}）；要停住就写 "hold":true`);
  if(s.sub){const b=m.slice(96*46,96*51),x=b.filter((_,i)=>i%96>18&&i%96<78);if(s.ink=='dark'?avg(x)<120:avg(x)>140)e.push(`第 ${s.id} 镜字幕区${s.ink=='dark'?'太暗，深色字':'太亮，白字'}看不清（${avg(x)|0}/255）：亮底用 "ink":"dark"，或用 "band":0.7 把底部压暗`)}
  SH[i]={id:s.id,sig:[g0,g1,g2],a,z,e};mine.push([s,at(AT[1]),m,e])}
 for(const[s,t,m,e]of mine.reverse()){const[b]=await Q(t);if(dif(m,b)>.02)e.push(`第 ${s.id} 镜重画一次结果不同：用了 Math.random、Date，或依赖上一帧`)}}));
 const nf=await P[0].ev('Math.round(DURATION*FPS)'),bad=(await Promise.all(P.map((p,w)=>sweep(p,nf,w,P.length)))).flat();for(const[f,m]of bad.slice(0,20))E.push(`第 ${f} 帧（${(f/30).toFixed(2)} 秒）算坏了，用户渲染到这里会停：${m}`);console.log(`逐帧检查过了，${bad.length} 帧有问题`);
 SH.forEach((x,i)=>{E.push(...x.e);if(i&&dif(SH[i-1].z,x.a)<1.2&&!F.shots[i].hold)W.push(`第 ${x.id} 镜和上一镜的画面几乎一样，切了等于没切`)});
 const r=flat(SH);if(r){console.log(flatText(r));(F.rules>=2?E:W).push(...flatErrors(r))}
 if(F.rules>=2){const js=fs.readFileSync(pj+'/film.js','utf8').replace(/\/\/[^\n]*/g,'');if(Object.keys(F.images||{}).length&&!/\b(sprite|quad|light)\(/.test(js))W.push('引擎的打光和贴图一次都没用（sprite、quad、light），画面容易平');
  const SG=readJ(pj+'/检查/签名.json',{});for(const x of SH)if(!SG[x.id]||changed(SG[x.id].last,x.sig))redo.push(x.id)}
}catch(e){E.push('运行出错：'+e.message)}finally{await Promise.all(P.map(p=>p.close()))}
E.forEach(x=>console.log('错误  '+x));W.forEach(x=>console.log('提醒  '+x));if(redo.length)console.log('交卷以后画面又变过，要重新交卷：第 '+redo.join('、')+' 镜');
const ok=!E.length&&!redo.length;fs.writeFileSync(pj+'/检查/验收.json',JSON.stringify({ok,src:srcHash(pj),重新交卷:redo,错误:E,提醒:W},null,1));
console.log(ok?`验收通过，${W.length} 个提醒`:`验收没过：${E.length} 个错误，${W.length} 个提醒${redo.length?`，${redo.length} 镜要重新交卷`:''}`,`（${((Date.now()-t0)/1000)|0} 秒）`);process.exit(ok?0:1);
