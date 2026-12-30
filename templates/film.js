// 写法见 <skill>/references/07_引擎手册.md，范例见 <skill>/examples/示例片/film.js
Object.assign(LOOK,{skyA:[.05,.07,.11],skyB:[.008,.012,.028],gnd:[.5,.42,.32]});

SHOTS[1]=(u,d)=>{
  const x=mix(-1,1,eio(u/d));
  S.cam={...S.cam,x:x*.2,y:.45,z:mix(-.4,0,u/d),hz:-.12};
  light(x,.35,2.2,3*flick(S.T));
  const [px,py,s]=proj(x,.35,2.2),q=glow();
  soft(q,px,py,.35*s,'255,190,110',1);
};

SHADERS.sea=`uniform vec3 deep;void main(){vec2 p=scr();float w=fbm(p*vec2(3.,16.)+vec2(t*.15,t*.3));o=vec4(deep*(.6+1.8*w)+dusts(p),1.);}`;
SHOTS[2]=(u,d)=>{
  S.scene='sea';S.un={deep:[.42,.36,.27]};S.cam={...S.cam,roll:.02*Math.sin(u)};
  shake(.03*hit(u,.6,8));
};
SHOTS['2T']=(u,d,g)=>{const k=pr(u,.42,.18);if(k<=0)return;g.save();g.translate(960,470);const s=mix(2,1,ei(k));g.scale(s,s);g.globalAlpha=k;g.fillStyle='#1a120c';text(g,'落',0,0,460,{font:'brush'});g.restore()};
