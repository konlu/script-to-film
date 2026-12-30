// 常用零件：粘到 film.js 最上面用。用到 soft / beam / wall / door / floor 贴图的，先用 parts.py 切出来。
// 用法和效果见 references/11_质感配方.md
const st=u=>Math.floor(u*12+.001)/12;                 // 定格动画：一秒只动 12 格
const COLD=[.62,.80,1],WARM=[1,.74,.40];

// 带一圈逆光的人：不贴上去、不糊在背景里的关键
function pup(k,o,rim,amt=1){if(rim)sprite(k,{...o,h:o.h*1.014,y:(o.y||0)-o.h*.004,relief:0,amb:rim.map(v=>v*amt),blur:.8,shadow:0,order:(o.order??o.z)+.02});sprite(k,o)}
// ---- 按屏幕像素摆位；z 只管前后和打光（flat 之后才准） ----
const flat=(z=1,x=0,y=0)=>{S.scene='void';S.cam={...S.cam,x,y,z:0,f:z,hz:0}};
const wx=(X,z)=>(X-960)/1080*z,wy=(Y,z)=>(540-Y)/1080*z;
const PS=(k,X,Y,HP,z,o={})=>sprite(k,{x:wx(X,z),y:wy(Y,z),foot:0,z,h:HP/1080*z,shadow:0,...o});
const QD=(k,c,z,o={})=>quad(k,c.map(([X,Y,e])=>[wx(X,z+(e||0)),wy(Y,z+(e||0)),z+(e||0)]),o);
const LT=(X,Y,z,w,c)=>light(wx(X,z),wy(Y,z),z,w,c);
const zm=(g,z,f)=>{g.save();g.translate(960,540);g.scale(z,z);g.translate(-960,-540);f(g);g.restore()};
const mixc=(a,b,k)=>a.map((v,i)=>mix(v,b[i],k));
// ---- 二维小工具 ----
const poly=(g,p,c)=>{g.fillStyle=c;g.beginPath();p.forEach((q,i)=>g[i?'lineTo':'moveTo'](q[0],q[1]));g.closePath();g.fill()};
const rr=(g,x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
// 没有圈的雾；大面积雾、烟别用 soft
const fogp=(g,x,y,r,rgb,a)=>{if(a<=0||r<=0)return;const G=g.createRadialGradient(x,y,0,x,y,r);for(let i=0;i<=10;i++){const k=i/10,v=1-k*k;G.addColorStop(k,`rgba(${rgb},${(a*v*v*v).toFixed(4)})`)}g.fillStyle=G;g.fillRect(x-r,y-r,r*2,r*2)};
// 砸下去扬起的尘土：k 0→1
const dust=(g,x,y,k,n,R,seed,rgb='190,180,165')=>{if(k<=0||k>=1)return;const r=rng(seed);for(let i=0;i<n;i++){const a=r()*PI,q=r(),e=eo(k)*R*(.4+q);fogp(g,x+Math.cos(a)*e,y-Math.sin(a)*e*.35,(110+170*q)*(.5+k),rgb,.17*(1-k)*cl(k*8))}};
// 裂缝：从 (x,y) 往外长，k 0→1；sk 是中心留空半径（手、物体压着的地方不画）
function cracks(g,x,y,k,n,R,seed,col,w,sk=0){for(let i=0;i<n;i++){const r=rng(seed+i*17);let a=i/n*2*PI+r()*.4,px=x,py=y,p=`M${x} ${y}`,L=0,l=R*(.6+.6*r());for(let j=0;j<9;j++){a+=(r()-.5)*.95;const s=l/9;px+=Math.cos(a)*s;py+=Math.sin(a)*s*.72;if(Math.hypot(px-x,py-y)<sk){p=`M${px.toFixed(1)} ${py.toFixed(1)}`;continue}p+=`L${px.toFixed(1)} ${py.toFixed(1)}`;L+=s}drawOn(g,p,L,k,w*(.5+.7*r()),col)}}
// 字刻进木头、石头里：k(i) 是第 i 个字长出来的进度；lit 给颜色就是从缝里透光
function carve(g,s,x,y,z,k,lit){const n=[...s].length;let X=x-n*z*1.04/2+z*.52;[...s].forEach((c,i)=>{const q=k(i);if(q>0){g.save();const r=rng(i*7+z|0);g.beginPath();const R=z*.95*eo(q);for(let j=0;j<=14;j++){const a=j/14*2*PI,e=j==14?0:j;const m=R*(.75+.25*rng(e*9+i)()+.3*q);g[j?'lineTo':'moveTo'](X+Math.cos(a)*m,y+Math.sin(a)*m)}g.clip();if(!lit){g.fillStyle='rgba(235,205,165,.40)';text(g,c,X+4,y+6,z);g.fillStyle='#050303';text(g,c,X,y,z);text(g,c,X-3,y-3,z)}else{g.fillStyle=lit;text(g,c,X,y,z)}g.restore()}X+=z*1.04})}
// 走廊尽头一扇门：op 开多大，col 门外光色，pw 光强（要 soft beam wall door floor 五张贴图）
function hall(op,col,pw){
 const a=1.55*op,x0=.15,x1=1.35,Z=6,ht=2.45,A={amb:[.050,.062,.078],relief:.7};
 quad('soft',[[-3.4,5.2,7],[4.9,5.2,7],[4.9,-2.6,7],[-3.4,-2.6,7]],{relief:0,amb:col.map(v=>v*pw*2.4),order:99});
 quad('wall',[[-6,4.6,Z],[x0,4.6,Z],[x0,-.12,Z],[-6,-.12,Z]],{...A,order:95});quad('wall',[[x1,4.6,Z],[7,4.6,Z],[7,-.12,Z],[x1,-.12,Z]],{...A,order:95});quad('wall',[[x0-.1,4.7,Z-.01],[x1+.1,4.7,Z-.01],[x1+.1,ht,Z-.01],[x0-.1,ht,Z-.01]],{...A,order:95});
 const fr=(x,X,y,Y)=>quad('door',[[x,Y,Z-.03],[X,Y,Z-.03],[X,y,Z-.03],[x,y,Z-.03]],{...A,amb:[.07,.075,.085],order:94});fr(x0-.12,x0,0,ht+.12);fr(x1,x1+.12,0,ht+.12);fr(x0-.12,x1+.12,ht,ht+.12);
 quad('floor',[[-6,0,Z+.12],[7,0,Z+.12],[7,0,.55],[-6,0,.55]],{amb:[.045,.05,.06],relief:.8,order:90});
 quad('beam',[[x0+(1-op)*.9,.01,Z],[x1,.01,Z],[x1+1.5,.01,1.0],[x0-2.6*op+(1-op)*.4,.01,1.0]],{relief:0,amb:col.map(v=>v*pw*.55),op:.75*cl(op*1.6),order:80});
 quad('door',[[x1,ht,Z-.02],[x1-1.2*Math.cos(a),ht,Z-1.2*Math.sin(a)],[x1-1.2*Math.cos(a),0,Z-1.2*Math.sin(a)],[x1,0,Z-.02]],{relief:.9,amb:[.10,.11,.13],order:70});
 light(.75,1.5,5.2,1.1*pw*op,col)}
// 夜景小城两扇窗，a b 是窗光颜色 "r,g,b"，返回电线的点
function city(z,a,b){flat(1);S.un={skyA:[.032,.044,.06],skyB:[.008,.011,.017]};const g=back(),G=glow(),r=rng(21);g.save();g.translate(960,540);g.scale(z,z);g.translate(-960,-540);for(let L=0;L<3;L++)for(let i=0;i<16-L*2;i++){const w=90+90*r(),x=-140+i*(140+L*24)+40*r(),h=(170+240*r())*(1-.16*L)+L*0,y=800+L*50-h,c=[26,18,10][L];g.fillStyle=`rgb(${c},${c+6},${c+12})`;g.fillRect(x,y,w,900);g.fillStyle='rgba(120,140,155,.07)';for(let p=0;p<4;p++)for(let q=0;q<6;q++)if(r()>.4)g.fillRect(x+12+p*w/4.3,y+16+q*42,w/8,18)}
 for(const s of[0,1]){const x=s?1510:170,y=s?330:400;g.fillStyle='#0a0e13';g.fillRect(x,y,240,1000);g.fillStyle='rgba(120,140,155,.10)';for(let p=0;p<3;p++)for(let q=0;q<7;q++)g.fillRect(x+28+p*68,y+44+q*88,44,48);const c=s?b:a;g.fillStyle=`rgb(${c})`;g.fillRect(x+96,y+132,44,48);soft(G,x+118,y+156,150,c,.7)}
 g.strokeStyle='rgba(4,6,9,.95)';g.lineWidth=5;const pts=[[288,440],[640,560],[960,530],[1290,560],[1628,380]];for(let i=1;i<4;i++){g.fillStyle='#05070a';g.fillRect(pts[i][0]-7,pts[i][1]-20,14,600);g.fillRect(pts[i][0]-46,pts[i][1]-8,92,9)}g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<5;i++)g.quadraticCurveTo((pts[i-1][0]+pts[i][0])/2,Math.max(pts[i-1][1],pts[i][1])+70,...pts[i]);g.stroke();g.restore();return pts}
