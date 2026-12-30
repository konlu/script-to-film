// 出两张封面：3:4 竖版 1440×1920、4:3 横版 1920×1440。都是重新摆画面，不是裁图
// node cover.mjs <项目> [3:4 或 4:3]   不写比例就两张都出。先 build.py --draft，再在项目里写 cover.js：
//   const COVER=(u,d)=>{...}      画面，写法同 film.js。W、H 是当前画布宽高，H>W 就是竖版，两种比例分开摆位
//   const COVER_T=(u,d,g)=>{...}  最上层的字（可不写），只能用 film.js 或 film.json 里出现过的字
//   film.js 里自己写的 flat/PS/QD 是按 1920×1080 算的，这里别用
import{open}from'./browser.mjs';import fs from'fs';import path from'path';
const pj=path.resolve(process.argv[2]||'.'),only=process.argv[3],src=path.join(pj,'检查','渲染_草稿.html'),cj=path.join(pj,'cover.js');
for(const[f,m]of[[src,'先运行 build.py <项目> --draft'],[cj,'先写 cover.js，写法见本文件开头']])if(!fs.existsSync(f)){console.log('没有 '+f+'：'+m);process.exit(1)}
const S0=fs.readFileSync(src,'utf8'),todo=[['3:4',1440,1920,'封面_3比4.jpg'],['4:3',1920,1440,'封面_4比3.jpg']].filter(x=>!only||x[0]==only);if(!todo.length){console.log('比例只能写 3:4 或 4:3');process.exit(1)}
for(const[,w,h,name]of todo){let s=S0;const R=(a,b)=>{const n=s.split(a).length-1;if(n!=1){console.log('引擎改过，对不上：'+a);process.exit(1)}s=s.replace(a,()=>b)};
R('const W=1920,H=1080,',`const W=${w},H=${h},`);R('vec2(1920.,1080.)',`vec2(${w}.,${h}.)`);R('width="1920" height="1080"',`width="${w}" height="${h}"`);
R('g.translate(960,540);g.transform(co,si,-si,co,0,0);g.translate(-960-c.sx*H,-540+c.sy*H)','g.translate(W/2,H/2);g.transform(co,si,-si,co,0,0);g.translate(-W/2-c.sx*H,-H/2+c.sy*H)');R('return[960+(X-c.x)*c.f/d*H,540-(c.hz','return[W/2+(X-c.x)*c.f/d*H,H/2-(c.hz');
const k=s.lastIndexOf('<script>'),code=fs.readFileSync(cj,'utf8')+"\n{const s=SH0T[0];s.sub='';delete s.band;delete s.mb;SHOTS[s.id]=COVER;delete SHOTS[s.id+'T'];if(typeof COVER_T!='undefined')SHOTS[s.id+'T']=COVER_T}";s=s.slice(0,k)+'<script>'+code+'</script>\n'+s.slice(k);
const tmp=path.join(pj,'检查',`封面页_${w}.html`),out=path.join(pj,name);fs.writeFileSync(tmp,s);let p;
try{p=await open(tmp,'sc=1');const d=await p.ev("(()=>{seek(SH0T[0].d*.5);return document.getElementById('c').toDataURL('image/jpeg',.95)})()");fs.writeFileSync(out,Buffer.from(d.split(',')[1],'base64'));console.log(out)}catch(e){console.log('出错：'+e.message);process.exitCode=1}finally{if(p)await p.close();fs.rmSync(tmp,{force:true})}}
process.exit()
