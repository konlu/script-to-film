// 通用导出器：自检 → 渲染 → 编码 H.264 → 封装 MP4 → 下载。影片提供 DURATION、seek(t)、SH0T
const NF=Math.round(DURATION*FPS),Q=new URLSearchParams(location.search),$=i=>document.getElementById(i),b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const inflate=async s=>new Uint8Array(await new Response(new Blob([b64(s)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
const tick=()=>new Promise(r=>{const m=new MessageChannel();m.port1.onmessage=()=>{m.port1.close();r()};m.port2.postMessage(0)});
const RGBA=new Uint8Array(W*H*4);
function grab(){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,RGBA);const e=gl.getError();if(e||gl.isContextLost())throw Error('显卡报错 '+e+(gl.isContextLost()?'（显卡中途重启了）':''));return RGBA}
// ---- 自检：每镜取一帧，跟参考画面逐像素比
const CKT=SH0T.map(s=>Math.round((s.t+s.d*(s.ref||.55))*FPS)/FPS),CW=320,CH=180,GW=W/8,GH=H/8,CX0=800,CY0=440,CKN=(CW*CH+GW*GH)*3;
function sample(t){seek(t);const p=grab(),o=new Uint8Array(CKN);let k=0;for(let y=0;y<CH;y++)for(let x=0;x<CW;x++){const i=((H-1-CY0-y)*W+CX0+x)*4;o[k++]=p[i];o[k++]=p[i+1];o[k++]=p[i+2]}
 for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){let r=0,g=0,b=0;for(let j=0;j<8;j++){let i=((H-1-y*8-j)*W+x*8)*4;for(let q=0;q<8;q++,i+=4){r+=p[i];g+=p[i+1];b+=p[i+2]}}o[k++]=r+32>>6;o[k++]=g+32>>6;o[k++]=b+32>>6}return o}
async function selfcheck(on){if(!REFS)return[];const ref=await inflate(REFS),R=[];for(let n=0;n<CKT.length;n++){const o=sample(CKT[n]);let s=0,m=0,far=0,gm=0;for(let i=0,b=n*CKN;i<CKN;i++){const d=Math.abs(o[i]-ref[b+i]);if(i<CW*CH*3){s+=d;if(d>m)m=d;if(d>4)far++}else if(d>gm)gm=d}
  R.push({n:n+1,mean:s/(CW*CH*3),max:m,far:far/(CW*CH*3),block:gm});on(n+1,R);await tick()}return R}
const okShot=r=>r.mean<=.8&&r.far<=.002&&r.block<=4;
// ---- RGB → I420（BT.709 有限范围，整数运算）
const YUV=new Uint8Array(W*H*3/2);
function toYUV(p){const P32=p;let y=0,u=W*H,v=u+W*H/4;for(let r=0;r<H;r+=2){let a=(H-1-r)*W*4,b=a-W*4,y2=y+W;for(let c=0;c<W;c+=2){const r0=P32[a],g0=P32[a+1],b0=P32[a+2],r1=P32[a+4],g1=P32[a+5],b1=P32[a+6],r2=P32[b],g2=P32[b+1],b2=P32[b+2],r3=P32[b+4],g3=P32[b+5],b3=P32[b+6];
  YUV[y++]=(11966*r0+40254*g0+4064*b0+1081344)>>16;YUV[y++]=(11966*r1+40254*g1+4064*b1+1081344)>>16;YUV[y2++]=(11966*r2+40254*g2+4064*b2+1081344)>>16;YUV[y2++]=(11966*r3+40254*g3+4064*b3+1081344)>>16;
  const R=r0+r1+r2+r3,G=g0+g1+g2+g3,B=b0+b1+b2+b3;YUV[u++]=(-6596*R-22189*G+28784*B+33685504)>>18;YUV[v++]=(28784*R-26145*G-2639*B+33685504)>>18;a+=8;b+=8}y+=W}return YUV}
// ---- MP4 封装
const u32=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255],u16=n=>[n>>8&255,n&255],str=s=>[...s].map(c=>c.charCodeAt(0));
const box=(t,...p)=>{const a=p.map(x=>x instanceof Uint8Array?x:Uint8Array.from(x)),n=8+a.reduce((s,x)=>s+x.length,0),o=new Uint8Array(n);o.set(u32(n));o.set(str(t),4);let k=8;for(const x of a){o.set(x,k);k+=x.length}return o};
const tab=(n,w,f)=>{const o=new Uint8Array(n*w*4),d=new DataView(o.buffer);for(let i=0;i<n;i++)f(i).forEach((v,j)=>d.setUint32((i*w+j)*4,v));return o};
function mux(vs,desc,as,codecW,codecH){const MT=[0x10000,0,0,0,0x10000,0,0,0,0x40000000].flatMap(u32),vd=vs.length*512,VT=FPS*512,ad=as.length*1024,dur=Math.round(vs.length/FPS*1000);
 const chunks=[],nsec=Math.ceil(vs.length/FPS);let ai=0;for(let s=0;s<nsec;s++){const v=[s*FPS,Math.min(vs.length,(s+1)*FPS)],e=s==nsec-1?as.length:Math.min(as.length,Math.floor((s+1)*44100/1024));chunks.push({v,a:[ai,e]});ai=e}
 const build=base=>{let off=base;const vo=[],ao=[];for(const c of chunks){vo.push(off);for(let i=c.v[0];i<c.v[1];i++)off+=vs[i].d.length;if(c.a[1]>c.a[0]){ao.push(off);for(let i=c.a[0];i<c.a[1];i++)off+=as[i].length}}
  const stbl=(ent,n,dt,sz,cc,co,key)=>{const sc=[];let l=-1;cc.forEach((k,i)=>{if(k!=l){sc.push([i+1,k,1]);l=k}});return box('stbl',box('stsd',u32(0),u32(1),ent),box('stts',u32(0),u32(1),u32(n),u32(dt)),...(key?[box('stss',u32(0),u32(key.length),tab(key.length,1,i=>[key[i]]))]:[]),box('stsc',u32(0),u32(sc.length),tab(sc.length,3,i=>sc[i])),box('stsz',u32(0),u32(0),u32(n),tab(n,1,i=>[sz(i)])),box('stco',u32(0),u32(co.length),tab(co.length,1,i=>[co[i]])))};
  const trak=(id,aud,ts,d,media,ent,st)=>box('trak',box('tkhd',u32(3),u32(0),u32(0),u32(id),u32(0),u32(dur),u32(0),u32(0),u16(0),u16(aud?1:0),u16(aud?256:0),u16(0),MT,u32(aud?0:W<<16),u32(aud?0:H<<16)),box('edts',box('elst',u32(0),u32(1),u32(dur),u32(media),u32(65536))),box('mdia',box('mdhd',u32(0),u32(0),u32(0),u32(ts),u32(d),u16(0x55c4),u16(0)),box('hdlr',u32(0),u32(0),str(aud?'soun':'vide'),u32(0),u32(0),u32(0),str(aud?'Sound\0':'Video\0')),box('minf',aud?box('smhd',u32(0),u32(0)):box('vmhd',u32(1),u32(0),u32(0)),box('dinf',box('dref',u32(0),u32(1),box('url ',u32(1)))),st)));
  const ve=box('avc1',u32(0),u16(0),u16(1),u32(0),u32(0),u32(0),u32(0),u16(W),u16(H),u32(0x480000),u32(0x480000),u32(0),u16(1),new Uint8Array(32),u16(24),u16(65535),box('avcC',desc),box('colr',str('nclx'),u16(1),u16(1),u16(1),[0]));
  const ae=box('mp4a',u32(0),u16(0),u16(1),u32(0),u32(0),u16(2),u16(16),u32(0),u32(44100*65536),box('esds',u32(0),[3,25,0,2,0,4,17,64,21,0,0,0],u32(192000),u32(192000),[5,2,18,16,6,1,2]));
  const key=[];vs.forEach((f,i)=>f.k&&key.push(i+1));
  return box('moov',box('mvhd',u32(0),u32(0),u32(0),u32(1000),u32(dur),u32(65536),u16(256),u16(0),u32(0),u32(0),MT,new Uint8Array(24),u32(3)),
   trak(1,0,VT,vd,0,ve,stbl(ve,vs.length,512,i=>vs[i].d.length,chunks.map(c=>c.v[1]-c.v[0]),vo,key)),
   ...(as.length?[trak(2,1,44100,ad,1024,ae,stbl(ae,as.length,1024,i=>as[i].length,chunks.filter(c=>c.a[1]>c.a[0]).map(c=>c.a[1]-c.a[0]),ao))]:[]))};
 const ft=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41'));const m0=build(0),mv=build(ft.length+m0.length+8);let n=8;vs.forEach(f=>n+=f.d.length);as.forEach(f=>n+=f.length);const parts=[ft,mv,Uint8Array.from([...u32(n),...str('mdat')])];for(const c of chunks){for(let i=c.v[0];i<c.v[1];i++)parts.push(vs[i].d);for(let i=c.a[0];i<c.a[1];i++)parts.push(as[i])}return new Blob(parts,{type:'video/mp4'})}
const aacFrames=u=>{const o=[];for(let i=0;i+7<u.length;){const n=(u[i+3]&3)<<11|u[i+4]<<3|u[i+5]>>5,h=u[i+1]&1?7:9;o.push(u.subarray(i+h,i+n));i+=n}return o};
// ---- 渲染
const PF={画面:0,读回:0,转色:0,编码:0};
async function render(a,b,on){let desc=null,err=null;const vs=[];const enc=new VideoEncoder({output:(c,m)=>{if(m?.decoderConfig?.description&&!desc){const d=m.decoderConfig.description;desc=new Uint8Array(d.buffer?d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength):d.slice(0))}const d=new Uint8Array(c.byteLength);c.copyTo(d);vs.push({d,k:c.type=='key'})},error:e=>err=e});
 let cfg=null;for(const hw of['prefer-software','no-preference'])for(const c of['avc1.640028','avc1.4d0028','avc1.42e028']){if(cfg)continue;const x={codec:c,width:W,height:H,framerate:FPS,bitrate:FILM.bitrate||1.6e7,bitrateMode:'variable',latencyMode:'quality',hardwareAcceleration:hw,avc:{format:'avc'}};if((await VideoEncoder.isConfigSupported(x)).supported)cfg=x}
 if(!cfg)throw Error('这个浏览器不能编码 H.264，请换最新版 Chrome 或 Edge');window.CFG=cfg;enc.configure(cfg);
 const z0=performance.now();for(let i=a;i<b;i++){let z=performance.now();const lap=k=>{const n=performance.now();PF[k]+=n-z;z=n};seek(i/FPS);lap('画面');const p=grab();lap('读回');toYUV(p);lap('转色');
  const f=new VideoFrame(YUV,{format:'I420',codedWidth:W,codedHeight:H,timestamp:Math.round((i-a)*1e6/FPS),duration:Math.round(1e6/FPS),colorSpace:{primaries:'bt709',transfer:'bt709',matrix:'bt709',fullRange:false}});enc.encode(f,{keyFrame:(i-a)%60==0});f.close();while(enc.encodeQueueSize>4&&!err)await tick();lap('编码');if(err)throw err;on(i-a+1,b-a,(performance.now()-z0)/1000);await tick()}
 await enc.flush();enc.close();if(err)throw err;if(vs.length!=b-a||!desc)throw Error(`编码帧数不对：${vs.length}/${b-a}`);
 let as=AAC?aacFrames(b64(AAC)):[];if(Q.has('noaudio'))as=[];if(a||b<NF)as=as.slice(0,Math.ceil((b-a)/FPS*44100/1024)+1);return mux(vs,desc,as)}
// ---- 界面
const mmss=s=>`${Math.floor(s/60)} 分 ${String(Math.floor(s%60)).padStart(2,'0')} 秒`,GPU=()=>{const e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'未知'};
const say=(t,c='')=>{$('st').textContent=t;$('st').className=c},bar=k=>$('bar').style.width=(k*100).toFixed(1)+'%';
let chk=null;async function doCheck(){say('第 1 步：核对画面，每个镜头抽一帧跟参考画面比…');const z=performance.now();chk=await selfcheck((n,R)=>{bar(n/CKT.length);const bad=R.filter(r=>!okShot(r));$('ck').textContent=`已核对 ${n}/${CKT.length} 镜，${bad.length?'不一致：第 '+bad.map(r=>r.n).join('、')+' 镜':'全部一致'}`});if(!chk.length){$('ck').textContent='这一版没有参考画面，跳过核对';return true}
 const w=chk.reduce((a,r)=>({mean:Math.max(a.mean,r.mean),max:Math.max(a.max,r.max)}),{mean:0,max:0});$('ck').textContent+=`（满分 255 级，平均最多差 ${w.mean.toFixed(3)} 级，单点最多差 ${w.max} 级）`;window.CK=chk;return chk.every(okShot)}
async function doRender(){$('go').hidden=$('any').hidden=true;const a=+(Q.get('a')||0),b=Math.min(NF,+(Q.get('b')||NF));let lk=null;try{lk=await navigator.wakeLock?.request('screen')}catch(e){}
 const blob=await render(a,b,(n,N,s)=>{bar(n/N);if(n%5==0||n==N)say(`第 2 步：渲染 ${n}/${N} 帧，每秒 ${(n/s).toFixed(1)} 帧，已用 ${mmss(s)}，还要约 ${mmss(s/n*(N-n))}`)});lk?.release?.();window.OUT=blob;
 const l=$('dl');l.href=URL.createObjectURL(blob);l.download=NAME+'.mp4';l.hidden=false;say(`完成，${(blob.size/1048576).toFixed(0)} MB。视频在浏览器的“下载”文件夹；没自动下载就点下面的按钮。`,'ok');document.title='✅ 完成';if(!Q.has('nodl'))l.click()}
const fail=e=>{window.FAIL=e.stack||String(e);say('出错了：'+(e.message||e)+'。请把这一页截图发给我。','bad')};
async function start(){$('go').hidden=true;try{if(await doCheck()){await doRender()}else{say('有镜头和参考画面不一致，先停在这里。请把这一页截图发给我；想先看看效果也可以继续。','bad');$('any').hidden=false}}catch(e){fail(e)}}
function ui(){if(!window.VideoEncoder||!window.DecompressionStream)return say('请用最新版 Chrome 或 Edge 打开这个文件。','bad');if(window.ERR)return say('画面启动失败：'+window.ERR+'。请截图发给我。','bad');const g=GPU();$('gpu').textContent='显卡：'+g;if(/swiftshader|llvmpipe|basic render/i.test(g))$('gpu').textContent+='　⚠ 现在没用上显卡，会很慢。请在浏览器设置里打开“图形加速”，重启浏览器再试。';$('go').hidden=false;$('go').onclick=start;$('any').onclick=()=>doRender().catch(fail);say('准备好了。点“开始渲染”，过程中别关这个页面。');window.addEventListener('beforeunload',e=>{if(!window.OUT&&$('go').hidden)e.preventDefault()})}
(async()=>{try{await initGL($('c'));seek(+(Q.get('t')||Math.min(DURATION*.4,3)));window.READY=1}catch(e){window.ERR=e.message||String(e)}ui()})();
