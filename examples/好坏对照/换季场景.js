// 一个会换季节的场景（出自史铁生对比版，好的那一版）。学办法，不要照搬这个园子。
// 要点：背景拆成 墙、门、树、灌木、地面，各自放在不同远近；季节是一张颜色表，一镜换一行，或用 blend 在一镜里从这一行变到那一行
// 用到的零件：tree b1–b3 l1 l2（树）、wall gate bush（从同一张背景里切出来）、s（轮椅上的他）
// st、proj、rng、cl、sprite、quad、soft 见引擎手册；litter、snow、leaves 是撒一地落叶、下雪、飘叶，自己按需写
const LT3=['l1','l2','l1'],BT3=['b1','b2','b3'];
const SE={
 gold:{A:[1.02,.55,.19],B:[.20,.13,.10],g:[.62,.40,.20],a:[.15,.095,.06],p:'255,214,150',t:LT3,c:[1.25,1,.8]},
 green:{A:[.80,.92,.52],B:[.16,.30,.24],g:[.40,.44,.22],a:[.17,.20,.10],p:'240,236,190',t:LT3,c:[.42,.95,.45]},
 cold:{A:[.30,.36,.38],B:[.035,.05,.065],g:[.30,.31,.30],a:[.055,.07,.08],p:'150,165,165',t:BT3,c:[1,1,1]},
 dusk:{A:[.62,.24,.12],B:[.05,.05,.09],g:[.28,.20,.17],a:[.055,.05,.065],p:'190,140,110',t:BT3,c:[1,1,1]},
 night:{A:[.075,.12,.21],B:[.008,.013,.032],g:[.20,.26,.38],a:[.035,.05,.085],p:'120,140,180',t:BT3,c:[1,1,1]},
 snow:{A:[.66,.74,.84],B:[.24,.31,.41],g:[1.0,1.08,1.2],a:[.16,.19,.24],p:'255,255,255',t:BT3,c:[1,1,1]},
 mist:{A:[.86,.80,.66],B:[.44,.45,.42],g:[.62,.56,.44],a:[.16,.15,.13],p:'255,246,220',t:BT3,c:[1,1,1]}};
const blend=(a,b,k)=>k<=0?a:k>=1?b:{...(k<.5?a:b),A:mixc(a.A,b.A,k),B:mixc(a.B,b.B,k),g:mixc(a.g,b.g,k),a:mixc(a.a,b.a,k)};
const TREES=[[0,-3.3,3.4,3.5],[1,3.5,3.7,3.6],[2,-2.0,5.3,3.2],[0,4.4,5.7,3.6],[1,-5.0,4.8,3.7],[2,6.1,4.4,3.7],[0,-4.1,6.6,3.2],[2,3.0,6.7,2.9],[1,-.5,6.8,2.7],[2,-6.6,6.6,3.6],[0,7.5,6.4,3.6]];
const FAR=[...Array(17)].map((_,i)=>[i%3,-13+i*1.65+Math.sin(i*7)*.5,9.5+(i*5%4),3.4+.5*Math.sin(i*3)]);
const GX=1.35,GZ=7.2,road=z=>GX*Math.pow(cl((z+1)/(GZ+1),0,1.6),1.6)*1; // 路的中线
function park(s,o={}){const c=S.cam;S.scene='stage';S.un={skyA:s.A,skyB:s.B,gnd:s.g,...(o.un||{})};S.amb=s.a;const g=back(),tz=1/(1+0),fa=z=>mixc(s.a,s.A.map(v=>v*.75),1-Math.exp(-Math.max(0,z-c.z-2)*.085));
 // 路、地面刻线
 if(!o.nopath){g.fillStyle=`rgba(${s.p},.30)`;g.beginPath();const L=[],R=[];for(let z=Math.max(c.z+.35,-3);z<GZ+8;z+=.35){const w=.62+.05*Math.sin(z*3);L.push(proj(road(z)-w,0,z));R.unshift(proj(road(z)+w,0,z))}[...L,...R].forEach((p,i)=>g[i?'lineTo':'moveTo'](p[0],p[1]));g.fill()}
 const r=rng(77);g.lineCap='round';for(let i=0;i<620;i++){const X=-9+18*r(),Z=-2+11*r()*(.3+.7*r()),l=.05+.12*r(),q=r();if(Z<c.z+.4)continue;const a=proj(X,0,Z),b=proj(X+l,0,Z+.02);if(a[0]<-100||a[0]>2020||a[1]>1180)continue;g.strokeStyle=q>.42?'rgba(20,14,8,.42)':`rgba(${s.p},.30)`;g.lineWidth=Math.min(5,a[2]*.008);g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.stroke()}
 if(o.litter)litter(g,o.litter);
 if(o.ground)o.ground(g);
 for(const[t,x,z,h]of FAR)if(z>c.z+1)sprite(s.t[t],{x,z,h,relief:0,amb:fa(z+1),op:.62,tint:s.c,shadow:0,blur:.6});
 if(!o.nowall)for(let i=-3;i<4;i++){if(i==0)continue;const x0=i>0?GX+.72+(i-1)*5.6:GX-.72+i*5.6;quad('wall',[[x0,1.27,GZ],[x0+5.68,1.27,GZ],[x0+5.68,0,GZ],[x0,0,GZ]],{relief:.8,amb:fa(GZ).map(v=>v*.9)})}
 if(!o.nowall)sprite('gate',{x:GX,z:GZ-.03,h:2.05,relief:.9,amb:fa(GZ)});
 for(const[t,x,z,h]of TREES)if(z>c.z+.7&&!(o.skip||[]).includes(x))sprite(s.t[t],{x,z,h,relief:.7,amb:fa(z),tint:s.c,shadow:o.sh??.3});
 if(o.cyp)sprite('tree',{x:-2.05,z:3.35,h:3.3,y:0,relief:1.1,amb:s.a.map(v=>v*1.2),shadow:0,...(o.cyp===true?{}:o.cyp)})}
const HX=-.95,HZ=2.95;
const him=(o={},rim)=>{const q={x:HX,z:HZ,h:.98,shadow:.5,relief:1.1,...o};if(rim)sprite('s',{...q,h:q.h*1.012,relief:0,amb:rim,blur:.8,shadow:0,order:q.z+.02});sprite('s',q)};
const bush=(x,z,h,o={})=>sprite('bush',{x,z,h,relief:1.1,shadow:0,...o});

// 三镜的用法
SHOTS[15]=(u,d)=>{const k=u/d;S.cam={...S.cam,x:mix(-1.1,-.8,k),y:.55,z:mix(1.35,1.2,k),f:1.45,hz:-.03};const s=blend(SE.dusk,SE.night,ss(0,1,k));light(-2.6,1.4,2,1.2,[.5,.65,1]);const w=ss(.45,1,k);light(GX,1.0,6.6,7*w,GOLD);park({...s,a:s.a.map(v=>v*.8)},{un:{fog:.06}});him({z:2.7,x:-.95},s.A);const p=proj(GX,.85,8.5);soft(glow(),p[0],p[1],240*w+1,'255,160,70',.5*w);soft(back(),p[0],p[1],130*w+1,'255,190,110',.9*w)};
SHOTS[25]=(u,d)=>{const n=Math.min(4,Math.floor(u/BT)),s=[SE.cold,SE.green,SE.gold,SE.snow,SE.green][n];S.cam={...S.cam,x:.05,y:.66,z:mix(.25,.62,u/d),f:1.4,hz:-.09};light(mix(-3,3,(u%BT)/BT),3,1.4,4.5,n==0||n==3?[.8,.9,1]:[1,.8,.5]);park(s,{cyp:true,litter:n==2?200:0,sh:.5});him({},s.A.map(v=>v*.8));if(n==2)leaves(S.T,40,420);if(n==3)snow(S.T,220,260)};
SHOTS[40]=(u,d)=>{const k=u/d;gateCam(.55+.45*k);light(GX-2,3,3.5,3.2,[.82,.9,1]);park(SE.snow,{un:{fog:.07}});snow(S.T,230,40);S.sat=.55;S.vig=.8};
function gateCam(k){S.cam={...S.cam,x:mix(GX-.35,GX-.15,k),y:.42,z:lmix(2.6,3.6,k),f:1.45,hz:-.10}}
