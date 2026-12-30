// ============ 立体铜像：每张图拆成前后几层，每层带深度和法线 ============
// 名字：图名_层；图名_层_d 是深度(红)和法线(绿、蓝)。c3 是镜头位移：x 右 y 上 z 往里走，越近的东西动得越多
const LAYV=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D B;uniform vec4 box,pose,c3,view;uniform vec3 wr;uniform float rt;out vec2 uv;out vec3 P;
vec4 b0(vec2 u){ivec2 z=textureSize(B,0);vec2 p=u*vec2(z)-.5,f=fract(p);ivec2 i=ivec2(floor(p)),m=z-1;return mix(mix(texelFetch(B,clamp(i,ivec2(0),m),0),texelFetch(B,clamp(i+ivec2(1,0),ivec2(0),m),0),f.x),mix(texelFetch(B,clamp(i+ivec2(0,1),ivec2(0),m),0),texelFetch(B,clamp(i+1,ivec2(0),m),0),f.x),f.y);}
void main(){int c=gl_VertexID/6,k=gl_VertexID%6;vec2 g=vec2(c%64,c/64)+vec2(k==1||k==2||k==4?1.:0.,k==2||k==4||k==5?1.:0.);uv=g/vec2(64.,36.);
 float d=b0(uv).r,w=wr.x+wr.y*d;vec2 m=vec2(mix(box.x,box.z,uv.x),mix(box.y,box.w,uv.y));m=m*vec2(wr.z,1.);m=vec2(m.x*cos(rt)-m.y*sin(rt),m.x*sin(rt)+m.y*cos(rt))*pose.z+pose.xy;
 vec2 q=(m-c3.xy*w)/max(1.-c3.z*w,.05);P=vec3(q,w);q-=view.zw;q=vec2(view.x*q.x+view.y*q.y,view.x*q.y-view.y*q.x);gl_Position=vec4(q*vec2(1.125,2.),0.,1.);}`;
const LAYF=HEAD+`in vec2 uv;in vec3 P;
uniform vec4 L[4],flow,fpos,fogc,rim,crk,ug;uniform vec3 LC[4],amb,sh,hi,dise,sky;uniform float sat,op,lod,ap,foc,spec,shd,hk,bend,dis,ga,emit,asp,rt,ndt,mirror,fogn;uniform vec2 wind,fy;
float edge(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+vec2(h(i+g),h(i+g+71.))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
vec4 pick(vec2 u,float l){if(l<1.2)return tl(A,u,l);vec4 c=tl(A,u,l-1.)*2.;vec2 r=exp2(l)/vec2(textureSize(A,0));c+=tl(A,u+r*vec2(.9,.2),l-1.)+tl(A,u+r*vec2(-.9,-.2),l-1.)+tl(A,u+r*vec2(.2,-.9),l-1.)+tl(A,u+r*vec2(-.2,.9),l-1.)+tl(A,u+r*vec2(.65,.65),l-1.)+tl(A,u+r*vec2(-.65,.65),l-1.)+tl(A,u+r*vec2(.65,-.65),l-1.)+tl(A,u+r*vec2(-.65,-.65),l-1.);return c*.1;}
void main(){vec4 q=t0(B,uv,0);float d=q.r,l=max(0.,lod);vec4 c;
 if(flow.w!=0.){float k=smoothstep(fy.x,fy.y,uv.y);vec2 v=flow.z!=0.?(uv-fpos.xy)*flow.z+flow.xy:flow.xy;v*=k;if(fpos.z>0.)v*=smoothstep(fpos.z,fpos.z*.4,length((uv-fpos.xy)*vec2(asp,1.)));
  float a=fract(t*flow.w+.17*n(uv*7.)),b=fract(a+.5);vec2 j=fpos.w*vec2(n(uv*22.+t*1.3)-.5,n(uv*22.+9.-t*1.1)-.5)*k;c=mix(pick(uv-v*(a-.5)+j,l),pick(uv-v*(b-.5)+j,l),abs(a-.5)*2.);}
 else{c=pick(uv,l);if(ap>0.){float x=clamp(ap*abs(P.z-foc)/1.6,0.,2.);vec4 c1=pick(uv,l+1.6),c2=pick(uv,l+3.2);c=x<1.?mix(c,c1,x):mix(c1,c2,x-1.);}}
 float a=max(0.,c.a-.03)/.97;vec2 qq=(uv-.5)*vec2(asp,1.);float ed=0.;
 if(dis>0.){float m=fbm(qq*6.+7.)*.42+n(qq*110.)*.18+n(qq*230.)*.22+.25*(uv.y);float s=mix(.12,1.08,dis);ed=smoothstep(.055,0.,m-s)*step(s,m);a*=smoothstep(s-.01,s+.03,m);}
 if(a<.004){o=vec4(0);return;}
 vec3 al=lin(c.rgb/max(c.a,.02));float lu=dot(al,vec3(.3,.59,.11));al=max(mix(vec3(lu),al,sat),0.)*mix(sh,hi,smoothstep(0.,.42,lu));al=pow(al,vec3(ga));
 float ln=0.;if(crk.w>0.){float r=length(qq-crk.xy)*.8+.25*(fbm(qq*5.)-.4),m=smoothstep(crk.w*1.3,crk.w*1.3-.18,r);vec2 w=qq+vec2(fbm(qq*8.),fbm(qq*8.+9.))*.10;ln=max(smoothstep(.05,.0,edge(w*crk.z)),.5*smoothstep(.05,0.,edge(w*crk.z*2.7+5.)))*m;al*=1.-.95*ln;}
 vec3 N=vec3((q.g*255.-128.)/127.*mirror,-(q.b*255.-128.)/127.,0.);N.xy*=bend;N.xy=vec2(N.x*cos(rt)-N.y*sin(rt),N.x*sin(rt)+N.y*cos(rt));N.z=sqrt(max(.04,1.-dot(N.xy,N.xy)));N=normalize(N);
 vec3 li=amb*(1.+sky*N.y),sp=vec3(0);
 for(int i=0;i<4;i++){if(L[i].w<=0.)continue;vec3 v=L[i].xyz-vec3(P.xy,P.z*hk);float r=dot(v,v);v/=sqrt(r+1e-5);float oc=0.;
  if(shd>0.){vec2 s=vec2(v.x*mirror,-v.y);s=s/vec2(asp,1.)*.30;float up=v.z*.30;for(int k=1;k<=9;k++){float f=float(k)/9.;f*=f;oc=max(oc,(t0(B,uv+s*f,0).r-d)-up*f*1.1-.012);}oc=clamp(oc*9.*shd,0.,1.);}
  float at=L[i].w/(r*.9+.22),df=max(dot(N,v),0.);li+=LC[i]*at*df*(1.-oc);vec3 hh=normalize(v+vec3(0,0,1));sp+=LC[i]*at*(pow(max(dot(N,hh),0.),34.)*.9+pow(max(dot(N,hh),0.),9.)*.12)*(1.-oc);}
 vec3 r=al*li+sp*spec*(.10+lu*1.6)*mix(vec3(1),hi,.6)*(1.-ln)+al*emit;
 if(rim.w>0.||ug.w>0.){float e=3.2;vec2 s=exp2(e)/vec2(textureSize(A,0));vec2 g=vec2(tl(A,uv+vec2(s.x,0.),e).a-tl(A,uv-vec2(s.x,0.),e).a,-(tl(A,uv+vec2(0.,s.y),e).a-tl(A,uv-vec2(0.,s.y),e).a));g.x*=mirror;float m=length(g);vec2 dr=normalize(rim.xy+1e-4);float f=clamp(dot(-g,dr),0.,1.);f=f*f*rim.w*(.35+2.2*lu+.5*max(dot(N.xy,dr),0.));r+=ug.rgb*f;}
 float w=clamp(P.z,0.,1.),fg=fogc.w*(1.-w)*mix(1.,(.35+1.35*fb3(P.xy*vec2(1.6,3.)+wind*t+w*3.)),fogn);r=mix(r,fogc.rgb,clamp(fg,0.,1.));r+=dise*ed*1.9;
 o=vec4(r*a*op,a*op);}`;
const G3={sat:1,sh:[1,1,1],hi:[1,1,1],amb:[.5,.5,.5],lod:0,ap:0,foc:.6,spec:.5,shd:1,hk:.9,bend:1,ga:1,emit:0,sky:[0,0,0],flow:[0,0,0,0],fpos:[.5,.5,0,0],fy:[-1,-.5],fogc:[0,0,0,0],fogn:1,wind:[.12,.02],rim:[0,1,0,0],rimc:[1,1,1],crack:[0,0,7,0],dis:0,dise:[0,0,0],op:1,par:1,wb:0,sc:1,x:0,y:0,rot:0,flip:0,lk:1};
const wrapDS=drawSprites;
drawSprites=function(LL,LCc){const all=S.spr.sort((a,b)=>b.ord-a.ord);let run=[];const go=()=>{if(run.length){S.spr=run;wrapDS(LL,LCc);run=[]}};
 for(const s of all){if(s.mid){go();gl.bindFramebuffer(gl.FRAMEBUFFER,FB.s.f);upl('back');pass('lay',FB.s,[TX.back],{k:1,add:0});continue}if(s.fx){go();gl.bindFramebuffer(gl.FRAMEBUFFER,FB.s.f);pass(s.fx,FB.s,[],{t:S.T,camp:[0,0,0,1],hz:0,view:VW(),L:LL,LC:LCc,dust:0,...s.o});continue}if(!s.lay){run.push(s);continue}go();drawLay(s,LL,LCc)}go();S.spr=all};
const VW=()=>{const c=S.cam;return[Math.cos(c.roll),Math.sin(c.roll),c.sx,c.sy]};
function drawLay(s,LL,LCc){if(!PRG.lay3)prog('lay3',LAYV.replace('1.125',(2*H/W).toFixed(5)),LAYF);const P=PRG.lay3,o=s.o,m=IMG[s.k],b=BOX[s.k],B=IMG[s.k+'_d'];gl.bindFramebuffer(gl.FRAMEBUFFER,FB.s.f);gl.viewport(0,0,FB.s.w,FB.s.h);gl.useProgram(P.p);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,m.x);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,B.x);gl.activeTexture(gl.TEXTURE0);
 if(!('_i'in P)){P._i=1;gl.uniform1i(gl.getUniformLocation(P.p,'A'),0);gl.uniform1i(gl.getUniformLocation(P.p,'B'),1)}
 const F=o.flip?-1:1,tpp=Math.max(0,Math.log2(m.h/((b[1]-b[3])*o.sc*FB.s.h))),c=o.cam||S.c3||[0,0,0];
 setu(P,{t:S.T,box:b,pose:[o.x,o.y,o.sc,0],c3:[c[0],c[1],c[2]||0,0],wr:[o.wb,o.par,F],view:VW(),rt:o.rot,mirror:F,L:o.lk==1?LL:arr([0,1,2,3].map(i=>[LL[i*4],LL[i*4+1],LL[i*4+2],LL[i*4+3]*o.lk]),4),LC:LCc,flow:o.flow,fpos:o.fpos,fy:o.fy,fogc:o.fogc,fogn:o.fogn,rim:o.rim,ug:[...o.rimc,0],crk:o.crack,amb:o.amb,sh:o.sh,hi:o.hi,dise:o.dise,sky:o.sky,sat:o.sat,op:o.op,lod:o.lod+tpp,ap:o.ap,foc:o.foc,spec:o.spec,shd:o.shd,hk:o.hk,bend:o.bend,dis:o.dis,ga:o.ga,emit:o.emit,asp:(b[2]-b[0])/(b[1]-b[3]),wind:o.wind,ndt:0});
 gl.drawArrays(gl.TRIANGLES,0,64*36*6)}
// 放一层：ord 大的在后面
function lay(k,ord,o={}){if(!BOX[k])throw Error('没有这一层：'+k);S.spr.push({lay:1,k,ord,o:{...G3,...(S.g3||{}),...(k.endsWith('_z')?{bend:.28,shd:0,spec:.15}:{}),...o}})}
// 放一整张图：各层一起放。per 里可以单独改某一层，写 0 就是不放
function scn(n,ord,o={},per={}){LAYS[n].forEach((s,i)=>{if(per[s]===0)return;lay(n+'_'+s,ord+i*.1,{...o,...(per[s]||{})})})}
const fx=(name,ord,o)=>S.spr.push({fx:name,ord,o});
const set3=(c,g)=>{S.scene='void';S.un={skyA:[.01,.01,.012],skyB:[.002,.002,.003]};S.cam={...S.cam,x:0,y:0,z:0,hz:0,f:1};S.c3=c;S.g3=g;S.dust=0;S.vig=.5;S.bloom=.7;S.grain=.8};
const lt=(x,y,z,w,c)=>light(x,y,z,w,c);
// 风沙：一团团往一边跑，amt 浓度，wind 方向和速度，yb 从哪个高度往下更浓
SHADERS.haze=`uniform vec3 col;uniform float amt,scl,yb,sd;uniform vec2 wv;void main(){vec2 p=scr();vec2 d=normalize(wv+1e-4);vec2 q=vec2(dot(p,d),dot(p,vec2(-d.y,d.x)));q.x-=length(wv)*t;q=q*vec2(1.1,3.4)*scl+sd;float f=fbm(q+vec2(fb3(q*.7+t*.12),0.)*.9);f=smoothstep(.38,.86,f)*(.55+.45*n(q*vec2(9.,26.)))*smoothstep(yb+.32,yb-.25,p.y);float a=clamp(f*amt,0.,1.);o=vec4(col*a,a);}`;
// 窗里进来的光束：src 光源屏幕位置，dr 方向
SHADERS.beam=`uniform vec3 col;uniform float amt,wd,sd;uniform vec2 src,dr;void main(){vec2 p=scr()-src;vec2 d=normalize(dr);float a=dot(p,d),b=dot(p,vec2(-d.y,d.x));float k=b/(wd+.35*max(a,0.));float s=smoothstep(1.,.25,abs(k))*(.45+.75*fb3(vec2(k*3.2+sd,sd+t*.05)));s*=smoothstep(-.02,.12,a)*exp(-a*1.05)*(.7+.6*fb3(p*3.+vec2(t*.06,-t*.04)));o=vec4(col*s*amt,0.);}`;
// 一团光
SHADERS.glo=`uniform vec3 col;uniform float amt,rad;uniform vec2 src;void main(){float d=length(scr()-src)/rad;o=vec4(col*amt*(exp(-d*d*3.)+.25*exp(-d*1.6)),0.);}`;
// 冲击波：一圈往外推的热浪
SHADERS.wave=`uniform vec3 col;uniform float amt,rad,wd,sq;uniform vec2 src;void main(){vec2 p=(scr()-src)*vec2(1.,sq);float r=length(p),w=(r-rad+.05*(fbm(p*5.)-.5))/wd;float s=exp(-w*w)*(.6+.8*fbm(p*9.-t));o=vec4(col*s*amt,s*amt*.4);}`;
// 压暗：给字幕、边角让路
SHADERS.dark=`uniform float amt,rad;uniform vec2 src;uniform vec3 col;void main(){float d=length((scr()-src)*vec2(.8,1.))/rad;float a=amt*exp(-d*d*1.6);o=vec4(col*a,a);}`;
const haze=(ord,amt,col,wv=[.9,.05],o={})=>fx('haze',ord,{amt,col,wv,scl:1,yb:.2,sd:0,...o});
const beam=(ord,amt,col,src,dr,wd=.2,sd=0)=>fx('beam',ord,{amt,col,src,dr,wd,sd});
const glo=(ord,amt,col,src,rad)=>fx('glo',ord,{amt,col,src,rad});
const wave=(ord,amt,col,src,rad,wd,sq=1)=>fx('wave',ord,{amt,col,src,rad,wd,sq});
const dark=(ord,amt,src,rad,col=[0,0,0])=>fx('dark',ord,{amt,col,src,rad});
// 夹在两层图中间的二维画布（粉笔字、稿纸）：ord 决定夹在哪
const mid=ord=>{S.spr.push({mid:1,ord,o:{}});return back()};
// 在某张图上画：坐标用 640×360，跟着镜头一起动；w 是那个位置的远近
const onImg=(g,o,w,f)=>{const c=S.c3,q=1-c[2]*w,k=o.sc/q;g.save();g.translate(960+(o.x-c[0]*w)/q*1080,540-(o.y-c[1]*w)/q*1080);g.scale(3*k,3*k);g.translate(-320,-180);f(g);g.restore()};
