// 公用：画面签名、相似度、“平不平”的算法。review.mjs 和 qa.mjs 都用这里的，标准只写一处
import fs from'fs';import path from'path';import{createHash}from'crypto';
export const srcHash=pj=>{const h=createHash('sha256');for(const n of['film.js','film.json']){const f=path.join(pj,n);if(fs.existsSync(f))h.update(fs.readFileSync(f));h.update('\0')}const I=path.join(pj,'images');if(fs.existsSync(I))for(const d of fs.readdirSync(I,{withFileTypes:true}).filter(d=>d.isFile()&&/\.(png|webp|jpg)$/.test(d.name)).map(d=>d.name).sort((a,b)=>Buffer.compare(Buffer.from(a),Buffer.from(b))))h.update(`${d}:${fs.statSync(path.join(I,d)).size}\n`);for(const n of['core.js','export.js','page.html'])h.update(fs.readFileSync(new URL('../engine/'+n,import.meta.url)));return h.digest('hex').slice(0,16)};
export const AT=[.12,.5,.9],GW=16,GH=9; // 每镜取 3 个时刻，每张缩成 16×9 块颜色
// 页面里用：GRID() 读当前画面，返回 16×9 块的平均颜色
export const PAGE=`window.GRID=q=>{const o=[];for(let y=0;y<${GH};y++)for(let x=0;x<${GW};x++){let r=0,g=0,b=0;for(let j=0;j<12;j++)for(let i=0;i<12;i++){const k=((H-1-y*120-j*10-5)*W+x*120+i*10+5)*4;r+=q[k];g+=q[k+1];b+=q[k+2]}o.push(Math.round(r/144),Math.round(g/144),Math.round(b/144))}return o}`;
const lin=v=>{v/=255;return v>.04045?((v+.055)/1.055)**2.4:v/12.92},f=x=>x>.008856?Math.cbrt(x):7.787*x+16/116;
export const lab=a=>{const o=[];for(let i=0;i<a.length;i+=3){const r=lin(a[i]),g=lin(a[i+1]),b=lin(a[i+2]),X=f((.4124*r+.3576*g+.1805*b)/.9505),Y=f(.2126*r+.7152*g+.0722*b),Z=f((.0193*r+.1192*g+.9505*b)/1.089);o.push([116*Y-16,500*(X-Y),200*(Y-Z)])}return o};
const nd=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);
export const dist=(A,B)=>A.reduce((s,p,i)=>s+nd(p,B[i]),0)/A.length; // 两张画面差多少，0 是一样
export const changed=(s,t)=>s.some((a,k)=>{const A=lab(a),B=lab(t[k]);return dist(A,B)>1||Math.max(...A.map((p,i)=>nd(p,B[i])))>6}); // 画面是不是真的改了
const med=a=>{const b=[...a].sort((x,y)=>x-y),n=b.length;return n%2?b[n>>1]:(b[n/2-1]+b[n/2])/2};
export const LIMIT={twin:12,twinShare:.7,tone:30,win:8,min:10};
// 平不平。S=[{id,sig}]，按镜头顺序。标准是拿用户满意的 4 条和被嫌平的 1 条量出来的，见 references/12_自动过关.md
export function flat(S){if(S.length<LIMIT.min)return null;const M=S.map(s=>lab(s.sig[1])),avg=M.map(m=>[0,1,2].map(c=>m.reduce((s,p)=>s+p[c],0)/m.length));
 const near=M.map((m,i)=>{let d=1e9,j=-1;M.forEach((n,k)=>{if(k!=i){const x=dist(m,n);if(x<d){d=x;j=k}}});return[d,j]}),tw=S.map((s,i)=>[s.id,S[near[i][1]].id,near[i][0]]).filter(x=>x[2]<LIMIT.twin);
 const w=Math.min(LIMIT.win,S.length),R=[];for(let k=0;k+w<=S.length;k++){let m=0;for(let i=k;i<k+w;i++)for(let j=i+1;j<k+w;j++)m=Math.max(m,nd(avg[i],avg[j]));R.push([m,S[k].id,S[k+w-1].id])}
 const lo=R.reduce((a,b)=>b[0]<a[0]?b:a);return{twinShare:tw.length/S.length,twins:tw,tone:med(R.map(x=>x[0])),low:lo}}
export const flatText=r=>`像别的镜头 ${(r.twinShare*100).toFixed(0)}%（上限 ${Math.round(LIMIT.twinShare*100)}%），颜色和明暗的起伏 ${r.tone.toFixed(0)}（至少 ${LIMIT.tone}）`;
export function flatErrors(r){const E=[];if(!r)return E;
 if(r.twinShare>LIMIT.twinShare)E.push(`太平：${(r.twinShare*100).toFixed(0)}% 的镜头和别的镜头长得差不多（上限 ${Math.round(LIMIT.twinShare*100)}%）。多半是同一张背景放大缩小。换场景、拆零件重新摆、换光。最像的几对：${[...new Set([...r.twins].sort((a,b)=>a[2]-b[2]).map(x=>[x[0],x[1]].sort((a,b)=>a-b).join('≈')))].slice(0,8).join('、')}`);
 if(r.tone<LIMIT.tone)E.push(`太平：全片颜色和明暗几乎不变（起伏 ${r.tone.toFixed(0)}，至少 ${LIMIT.tone}）。让时间、季节、冷暖、明暗跟着故事走。最平的一段是第 ${r.low[1]}–${r.low[2]} 镜`);return E}
export const readJ=(f,d)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return d}};
export const draft=pj=>{const h=path.join(pj,'检查','渲染_草稿.html');if(!fs.existsSync(h)){console.log('先运行 python build.py <项目> --draft');process.exit(1)}return h};
export async function fresh(p,pj){const s=await p.ev('typeof SRC=="undefined"?"":SRC');if(s&&s!=srcHash(pj))throw Error('草稿是旧的：film.js、film.json 或图片改过，先运行 python build.py <项目> --draft')}
