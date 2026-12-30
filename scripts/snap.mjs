// 抽帧拼图，给人和 AI 看图改图用
// node snap.mjs <项目> --shots 1-5 [--n 4]      每镜均匀抽 n 帧，一镜一行
// node snap.mjs <项目> --at 1.2,3.5              指定时刻
// node snap.mjs <项目> --motion 8.2 9.4          这一段连续 12 帧，看转场和动作
// node snap.mjs <项目> --full 3.5                原尺寸单帧
// 可加 --out 文件名.jpg  --sc 0.5（场景降清晰度，更快）  --notext（不要字幕，检查遮住字幕看不看得懂）
import{open}from'./browser.mjs';import fs from'fs';import path from'path';
const a=process.argv.slice(2),pj=path.resolve(a[0]),opt=(k,n=1)=>{const i=a.indexOf('--'+k);return i<0?null:n==1?a[i+1]:a.slice(i+1,i+1+n)};const F=JSON.parse(fs.readFileSync(pj+'/film.json','utf8'));let ts=[],col=4,full=opt('full');
if(full)ts=[+full],col=1;else if(opt('at'))ts=opt('at').split(',').map(Number);else if(opt('motion',2)){const[x,y]=opt('motion',2).map(Number);for(let i=0;i<12;i++)ts.push(x+(y-x)*i/11)}else{const n=+(opt('n')||4),ids=new Set();(opt('shots')||F.shots.map(s=>s.id).join(',')).split(',').forEach(r=>{const[x,y]=r.split('-').map(Number);for(let i=x;i<=(y||x);i++)ids.add(i)});col=n;for(const s of F.shots)if(ids.has(s.id))for(let k=0;k<n;k++)ts.push(s.t+s.d*(n==1?.55:.06+.86*k/(n-1)))}
const per=20,out=opt('out')||path.join(pj,'检查',full?`单帧_${full}.jpg`:'拼图.jpg');fs.mkdirSync(path.dirname(out),{recursive:true});
const html=['渲染_草稿.html'].map(f=>path.join(pj,'检查',f)).find(f=>fs.existsSync(f));if(!html){console.log('先运行 python build.py <项目> --draft');process.exit(1)}
const cw=full?1920:480,ch=cw*9/16,J=Math.min(+(process.env.JOBS||3),Math.ceil(ts.length/5)),tile=[],P=[];
try{await Promise.all([...Array(J)].map(async(_,j)=>{const p=await open(html,'sc='+(opt('sc')||(full?1:.5)));P.push(p);if(a.includes('--notext'))await p.ev('window.NOTEXT=1');for(let i=j;i<ts.length;i+=J)tile[i]=await p.ev(`(()=>{seek(${ts[i]});const c=document.createElement('canvas');c.width=${cw};c.height=${ch};const g=c.getContext('2d');g.drawImage(document.getElementById('c'),0,0,${cw},${ch});${full?'':`g.font='15px monospace';g.fillStyle='#000a';g.fillRect(3,3,112,20);g.fillStyle='#fff';g.fillText('#'+SH0T[shotAt(${ts[i]})].id+' ${ts[i].toFixed(2)}s',7,18);`}return c.toDataURL('image/jpeg',.93)})()`)}));
 for(let g=0;g*per<ts.length;g++){const T=tile.slice(g*per,g*per+per),rows=Math.ceil(T.length/col);const d=await P[0].ev(`(async()=>{const c=document.createElement('canvas');c.width=${col*(cw+2)};c.height=${rows*(ch+2)};const g=c.getContext('2d');g.fillStyle='#f0f';g.fillRect(0,0,c.width,c.height);const T=${JSON.stringify(T)};for(let i=0;i<T.length;i++){const b=await createImageBitmap(await(await fetch(T[i])).blob());g.drawImage(b,i%${col}*${cw+2}+1,Math.floor(i/${col})*${ch+2}+1)}return c.toDataURL('image/jpeg',.9)})()`);
  const f=ts.length>per?out.replace(/(\.\w+)$/,`_${g+1}$1`):out;fs.writeFileSync(f,Buffer.from(d.split(',')[1],'base64'));console.log(f)}}catch(e){console.log('出错：'+e.message);process.exitCode=1}finally{await Promise.all(P.map(p=>p.close()));process.exit()}
