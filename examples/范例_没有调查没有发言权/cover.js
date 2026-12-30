// 封面 3:4 和 4:3。出图：node <skill>/scripts/cover.mjs <片>
const COVER=(u,d)=>{const V=H>W;S.scene='void';S.cam={...S.cam,x:0,y:0,z:0,f:1,hz:0};S.un={skyA:[.040,.056,.076],skyB:[.008,.011,.017]};S.vig=.75;S.dust=.8;S.amb=[.05,.06,.08];
 const w=(X,z)=>(X-W/2)/H*z,v=(Y,z)=>(H/2-Y)/H*z,cx=V?735:1405,cy=V?790:790,h=V?1500:1440; // 像素 → 世界；脸的中心和高度
 light(w(cx+765,1.2),v(150,1.2),1.2,1.05,[1,.80,.56]);light(w(cx-1035,1.5),v(700,1.5),1.5,.32,[.45,.68,1]);
 sprite('dad_face',{x:w(cx,2),y:v(cy,2),foot:0,z:2,h:h/H*2,relief:1.2,amb:[.055,.066,.088],shadow:0});
 if(V){const f=front(),g=f.createLinearGradient(0,1000,0,1400);g.addColorStop(0,'rgba(6,8,12,0)');g.addColorStop(1,'rgba(6,8,12,.93)');f.fillStyle=g;f.fillRect(0,1000,W,H-1000)}};
const COVER_T=(u,d,g)=>{const sh=[[4,26,'#000'],[0,6,'#000']],A='#f3eee4',B='#f4c27a';
 const L=H>W?[['没有调查',720,1390,330,A],['没有发言权',720,1690,270,B]]:[['没有',90,235,310,A],['调查',90,545,310,A],['没有',90,895,310,B],['发言权',90,1205,310,B]];
 for(const[s,x,y,z,c]of L)shadowText(g,()=>text(g,s,x,y,z,{center:H>W}),sh,c)};
