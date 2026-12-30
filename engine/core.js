// ============================================================
// core.js  通用逐帧引擎。画面只由 seek(t) 决定，任何电脑结果一致。
// 每部片子只写 film.js：SHOTS[镜号]=(u,d)=>{...}，u=本镜已过秒数，d=本镜时长
// 坐标：世界坐标 x 右、y 上、z 远；屏幕像素 1920×1080
// ============================================================
const W=1920,H=1080,PI=Math.PI,FPS=30;
// ---- 数学小工具
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));            // 夹住
const mix=(a,b,k)=>a+(b-a)*k;                                // 线性过渡
const ss=(a,b,x)=>{const k=cl((x-a)/(b-a));return k*k*(3-2*k)};  // 平滑 0→1
const pr=(u,t,d)=>cl((u-t)/d);                               // 从 t 秒起、历时 d 秒的 0→1
const eo=k=>1-Math.pow(1-cl(k),4);                           // 快进慢停：落位、出现
const ei=k=>Math.pow(cl(k),3);                               // 慢起快冲：蓄力、砸下
const eio=k=>{k=cl(k);return k<.5?8*k**4:1-8*(1-k)**4};      // 两头慢：推拉镜头
const bk=k=>{k=cl(k)-1;return 1+2.2*k**3+1.2*k*k};           // 冲过头再回来
const rng=s=>{let a=s>>>0||1;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}; // 固定种子随机
const lmix=(a,b,k)=>Math.exp(mix(Math.log(a),Math.log(b),k)); // 对数过渡：推拉缩放必须用它，否则先慢后猛
const hit=(u,t,p=9)=>u<t?0:Math.exp(-(u-t)*p);               // t 时刻的冲击，之后衰减：震屏、闪白
const wob=(t,a=1)=>a*(Math.sin(t*1.7)+.6*Math.sin(t*2.9+1)+.3*Math.sin(t*5.3+2)); // 轻微晃动，永不重复感
const flick=t=>1+.05*Math.sin(t*11)+.035*Math.sin(t*17.3+1)+.02*Math.sin(t*29+2);   // 火光闪烁
const hex=c=>{const n=parseInt(c.slice(1),16);return[n>>16&255,n>>8&255,n&255].map(v=>Math.pow(v/255,2.2))}; // '#rrggbb' → 线性光
const DURATION=FILM.duration,SH0T=FILM.shots,SHOTS={},SHADERS={};
// ---- 着色器公用部分：整数哈希噪点（各家显卡一致）、手写插值
const HEAD=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D A,B,C;uniform vec2 res,dir;uniform float t;out vec4 o;
float h(vec2 p){uvec2 v=uvec2(ivec2(floor(p)));v=v*1664525u+1013904223u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;v.x+=v.y*1664525u;v.y+=v.x*1664525u;v^=v>>16u;return float(v.x>>8u)/16777216.;}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
const mat2 M=mat2(1.6,1.2,-1.2,1.6);
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=M*p;a*=.5;}return s;}
float fb3(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*n(p);p=M*p;a*=.5;}return s*1.1;}
vec4 t0(sampler2D s,vec2 u,int l){ivec2 z=textureSize(s,l);vec2 p=u*vec2(z)-.5,f=fract(p);ivec2 i=ivec2(floor(p)),m=z-1;return mix(mix(texelFetch(s,clamp(i,ivec2(0),m),l),texelFetch(s,clamp(i+ivec2(1,0),ivec2(0),m),l),f.x),mix(texelFetch(s,clamp(i+ivec2(0,1),ivec2(0),m),l),texelFetch(s,clamp(i+1,ivec2(0),m),l),f.x),f.y);}
vec4 tl(sampler2D s,vec2 u,float l){l=max(l,0.);int i=int(floor(l));float f=l-float(i);vec4 a=t0(s,u,i);return f>.001?mix(a,t0(s,u,i+1),f):a;}
vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
`;
// 场景着色器公用：camp=(x,y,z,f) hz=地平线 view=(cos,sin,晃x,晃y) L=4盏灯(x,y,z,强度) LC=灯色
const SCN=`uniform vec4 camp,view;uniform float hz,dust;uniform vec4 L[4];uniform vec3 LC[4];
vec2 scr(){vec2 p=(gl_FragCoord.xy-.5*res)/res.y;return mat2(view.x,view.y,-view.y,view.x)*p+view.zw;}
vec2 pj(vec3 q){float d=q.z-camp.z;return vec2((q.x-camp.x)*camp.w/d,hz+(q.y-camp.y)*camp.w/d);}
vec3 dusts(vec2 p){vec3 c=vec3(0);if(dust<=0.)return c;for(int i=0;i<46;i++){vec2 q=vec2(h(vec2(i,1.))-.5+.03*sin(t*.4+float(i)),fract(h(vec2(i,2.))+t*.010*(1.+h(vec2(i,5.))))-.5)*vec2(1.85,1.1);float s=.0007+.0014*h(vec2(i,3.)),l=.10;for(int j=0;j<4;j++){if(L[j].w<=0.)continue;float d=length(q-pj(L[j].xyz));l+=L[j].w*exp(-d*3.);}c+=LC[0]*l*smoothstep(s*1.7,0.,length(p-q));}return c*dust*.5;}
`;
const BASE={
// 舞台：天空渐变 + 平地。鲁迅那条片子的“空台子”
stage:SCN+`uniform vec3 skyA,skyB,gnd;uniform float fog,tex,mist;
void main(){vec2 p=scr();vec3 c;if(p.y>=hz){float y=p.y-hz;c=mix(skyA,skyB,smoothstep(0.,.75,y));c*=1.+mist*(fbm(p*vec2(1.6,3.2)+vec2(t*.015,0.))-.5)*exp(-y*2.);}
 else{float z=camp.y*camp.w/(hz-p.y+1e-4);vec2 g=vec2(p.x*z/camp.w+camp.x,z+camp.z);float m=fbm(g*3.)*.6+n(g*46.)*.22*exp(-z*.5)+n(g*13.)*.18;vec3 al=gnd*mix(1.,.55+.9*m,tex);c=al*(skyA*.9+skyB*.25);
  for(int i=0;i<4;i++){if(L[i].w<=0.)continue;vec3 d=L[i].xyz-vec3(g.x,0.,g.y);float r=dot(d,d);c+=al*LC[i]*L[i].w*(.25+.75*max(d.y,0.)/sqrt(r+1e-4))/(r*1.6+.25);}
  c=mix(skyA,c,exp(-z*fog));c=mix(c,skyA,smoothstep(.02,0.,hz-p.y)*.6);}
 for(int i=0;i<4;i++){if(L[i].w<=0.)continue;float d=length(p-pj(L[i].xyz));c+=LC[i]*L[i].w*.035*exp(-d*7.);}
 o=vec4(c+dusts(p),1);}`,
// 纸面：俯看一张纸。pz=纸离镜头多远（越小越近）
paper:SCN+`uniform vec3 pap;uniform float pz,tex,stain;uniform vec4 spot;
void main(){vec2 p=scr(),w=p*pz/camp.w+camp.xy;float a=fbm(w*22.),b=fbm(w*vec2(5.,90.)),s=fbm(w*2.+3.);float d=length((p-spot.xy)*vec2(.8,1.));
 vec3 c=pap*mix(1.,.62+.42*a+.18*b,tex)*mix(1.,.55+.75*s,stain);c*=spot.w*exp(-d*d/(spot.z*spot.z))+.05;o=vec4(c+dusts(p),1);}`,
// 虚空：几乎纯色，中间稍亮
void:SCN+`uniform vec3 skyA,skyB;void main(){vec2 p=scr();float d=length(p*vec2(.8,1.));vec3 c=mix(skyA,skyB,smoothstep(0.,.9,d))*(.85+.3*fbm(p*3.+t*.02));for(int i=0;i<4;i++){if(L[i].w<=0.)continue;float e=length(p-pj(L[i].xyz));c+=LC[i]*L[i].w*.05*exp(-e*4.);}o=vec4(c+dusts(p),1);}`,
br:`void main(){vec2 u=gl_FragCoord.xy/res,s=1./vec2(textureSize(A,0));vec3 c=vec3(0);for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++)c+=min(t0(A,u+(vec2(i,j)-.5)*s,0).rgb,vec3(14.));c/=16.;if(dir.x>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.45,1.6,l);}o=vec4(c,1);}`,
bl:`void main(){vec2 u=gl_FragCoord.xy/res;vec3 c=vec3(0);float w=0.;for(int i=-9;i<=9;i++){float k=exp(-float(i*i)/32.);c+=k*t0(A,u+dir*float(i)/res,0).rgb;w+=k;}o=vec4(c/w,1);}`,
cp:`uniform float k;void main(){o=texelFetch(A,ivec2(gl_FragCoord.xy),0)*k;}`,
dn:`void main(){o=t0(A,gl_FragCoord.xy/res,0);}`,
pm:`void main(){vec4 c=texelFetch(A,ivec2(gl_FragCoord.xy),0);o=vec4(c.rgb*c.a,c.a);}`,
// 2D 画布贴到场景里（sRGB → 线性光）
lay:`uniform float k,add;void main(){vec4 c=texelFetch(A,ivec2(gl_FragCoord.xy*vec2(1920.,1080.)/res),0);if(add>0.)o=vec4(pow(c.rgb,vec3(2.2))*k,0.);else o=vec4(lin(c.rgb/max(c.a,1e-4))*c.a,c.a);}`,
ov:`void main(){o=texelFetch(A,ivec2(gl_FragCoord.xy),0);}`,
// 收尾：泛光、暗角、墨/血漫开转场、闪光、ACES 调色、颗粒
fin:`uniform float fade,ink,expo,bloom,vig,grain,sat,band;uniform vec3 inkc;uniform vec2 inko;uniform vec4 flash;
vec3 ac(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=gl_FragCoord.xy/res,d=u-.5;float k=.0014*dot(d,d)*4.;vec3 c=vec3(t0(A,u+d*k,0).r,texelFetch(A,ivec2(u*vec2(textureSize(A,0))),0).g,t0(A,u-d*k,0).b);
 c+=(t0(B,u,0).rgb*.34+t0(C,u,0).rgb*.30)*bloom;c*=1.-vig*smoothstep(.25,.85,length(d*vec2(1.05,1.)));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,sat);
 if(ink>0.){vec2 p=(d-inko)*vec2(res.x/res.y,1);float r=length(p)*.62+.55*(fbm(p*3.+3.)-.45)+.14*(fbm(p*14.)-.45);float m=smoothstep(ink*1.12-.03,ink*1.12+.05,r+.02);c=mix(inkc,c,m);}
 c+=flash.rgb*flash.w;c*=fade*expo*(1.-band*smoothstep(.27,.10,u.y));c=pow(ac(c*1.12),vec3(1./2.2));vec2 gc=gl_FragCoord.xy+floor(mod(t*30.,97.))*vec2(37.,17.);float g=h(gc)-.5+.6*(n(gc*.6)-.5);c+=g*.032*grain*(1.-.55*dot(c,vec3(.33)));o=vec4(c,1);}`};
// 图片精灵：四个角可放在三维空间任意位置；从图片明暗算出凹凸，灯一动，皱纹的影子跟着动
const SVS=`#version 300 es
precision highp float;uniform vec4 P[4];uniform vec3 Q[4];out vec2 uv;out vec3 wp;out float vz;
void main(){int i=gl_VertexID==0?0:gl_VertexID==1?1:gl_VertexID==2?3:2;vec4 p=P[i];uv=vec2(i==1||i==2?1.:0.,i>1?1.:0.);wp=Q[i];vz=p.w;gl_Position=vec4(p.xy*p.w,0.,p.w);}`;
const SFS=HEAD+`in vec2 uv;in vec3 wp;in float vz;uniform vec4 L[4];uniform vec3 LC[4],amb,tint;uniform float relief,op,blur,tpp,crack,dis,gray,shade,emit,asp,wrap;uniform vec4 blood,clip,cko;uniform vec3 bloodc,dise;uniform vec3 ux,uy,nn;
float lum(vec2 u,float l){vec4 c=tl(A,u,l);return dot(c.rgb,vec3(.3,.59,.11))/max(c.a,.05);}
float edge(vec2 p){vec2 i=floor(p),f=fract(p);float a=8.,b=8.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+vec2(h(i+g),h(i+g+71.))-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
void main(){vec2 q=(uv-.5)*vec2(asp,1.);float lod=tpp+blur;vec4 c=tl(A,uv,lod);vec2 eb=min(uv,1.-uv);float a=c.a*smoothstep(0.,.006,min(eb.x,eb.y));
 if(clip.w>0.){float j=(fbm(q*9.)-.5)*.05*clip.w+(n(q*60.)-.5)*.008;if(dot(q,clip.xy)+j>clip.z)a=0.;}
 float ed=0.;if(dis>0.){float dis=mix(.16,.86,dis);float m=fbm(q*4.+7.)*.75+n(q*40.)*.18+.07;ed=smoothstep(.07,0.,m-dis)*step(dis,m);a*=smoothstep(dis-.01,dis+.02,m);}
 if(a<.003){o=vec4(0);return;}
 if(shade>0.){a*=smoothstep(0.,.30,uv.y)*smoothstep(0.,.05,eb.x)*smoothstep(0.,.06,1.-uv.y);o=vec4(0.,0.,0.,a*op*shade);return;}
 vec3 al=lin(c.rgb/max(c.a,1e-4));al=mix(al,vec3(dot(al,vec3(.3,.59,.11))),gray)*tint;
 float ln=0.;if(crack>0.){float r=length(q-cko.xy)*.8+.25*(fbm(q*5.)-.4);float m=smoothstep(crack*1.3,crack*1.3-.18,r);vec2 w=q+vec2(fbm(q*8.),fbm(q*8.+9.))*.10;ln=max(smoothstep(.055,.0,edge(w*cko.z)),.6*smoothstep(.05,0.,edge(w*cko.z*2.7+5.)))*m;}
 float bm=0.;if(blood.z>0.){vec2 e=q-blood.xy;float r=length(e*vec2(1.,.72+.28*step(0.,e.y)))+.30*blood.z*(fbm(q*7.+2.)-.5)+.02*(n(q*70.)-.5);bm=smoothstep(blood.z,blood.z*.88,r)*blood.w;}
 vec3 lt=amb;if(relief>0.){vec2 px=vec2(1.)/vec2(textureSize(A,0)),e1=px*exp2(max(lod,1.)),e2=px*exp2(max(lod,4.5));
  vec2 g=vec2(lum(uv+vec2(e1.x,0.),lod)-lum(uv-vec2(e1.x,0.),lod),lum(uv+vec2(0.,e1.y),lod)-lum(uv-vec2(0.,e1.y),lod))*1.5;
  g+=vec2(lum(uv+vec2(e2.x,0.),4.5)-lum(uv-vec2(e2.x,0.),4.5),lum(uv+vec2(0.,e2.y),4.5)-lum(uv-vec2(0.,e2.y),4.5))*1.8;
  vec2 rd=vec2(tl(A,uv+vec2(e2.x*3.,0.),5.).a-tl(A,uv-vec2(e2.x*3.,0.),5.).a,tl(A,uv+vec2(0.,e2.y*3.),5.).a-tl(A,uv-vec2(0.,e2.y*3.),5.).a); // 边缘往里卷，做出体积
  vec3 N=normalize(nn-(ux*(g.x*relief+rd.x*1.1)+uy*(g.y*relief+rd.y*1.1)));float h0=lum(uv,max(lod,2.));
  for(int i=0;i<4;i++){if(L[i].w<=0.)continue;vec3 d=L[i].xyz-wp;float r=dot(d,d);d/=sqrt(r+1e-5);vec2 s=vec2(dot(d,ux)/asp,dot(d,uy));float oc=0.;for(int k=1;k<=6;k++){float f=float(k)*.011;oc=max(oc,(lum(uv+s*f,max(lod,2.))-h0)-float(k)*.035);}
   float df=max((dot(N,d)+wrap)/(1.+wrap),0.);lt+=LC[i]*L[i].w*df*(1.-cl1(oc*3.2*min(relief,1.5)))*1.5/(r*1.1+.30);}}
 al*=1.-.90*ln;al=mix(al,bloodc*(.10+1.5*dot(al,vec3(.4)))*(1.-.55*ln),bm);
 vec3 r=al*lt+al*emit+dise*ed*3.;o=vec4(r*a*op,a*op);}`.replace(/cl1\(/g,'clamp1(').replace('float edge(','float clamp1(float x){return clamp(x,0.,1.);}\nfloat edge(');
// ---- WebGL
let gl,PRG={},TX,FB,VAO,S;const IMG={};
const texp=(m)=>{for(const[k,v]of[['MIN_FILTER',m],['MAG_FILTER','NEAREST'],['WRAP_S','CLAMP_TO_EDGE'],['WRAP_T','CLAMP_TO_EDGE']])gl.texParameteri(gl.TEXTURE_2D,gl['TEXTURE_'+k],gl[v])};
const tex=()=>{const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);texp('NEAREST');return x};
const fbo=(w,h,f='RGBA16F')=>{const x=tex();gl.texStorage2D(gl.TEXTURE_2D,1,gl[f],w,h);const b=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,b);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,x,0);return{x,f:b,w,h}};
function prog(name,vs,fs){const p=gl.createProgram();for(const[a,b]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const x=gl.createShader(a);gl.shaderSource(x,b);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error('着色器 '+name+' 编译失败：'+gl.getShaderInfoLog(x));gl.attachShader(p,x)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error('着色器 '+name+' 链接失败：'+gl.getProgramInfoLog(p));PRG[name]={p,u:{}}}
function setu(P,un){for(const k in un){const v=un[k];let l=P.u[k];if(l===undefined)l=P.u[k]=gl.getUniformLocation(P.p,k);if(!l)continue;if(typeof v=='number')gl.uniform1f(l,v);else if(v instanceof Float32Array)gl['uniform'+v.n+'fv'](l,v);else gl['uniform'+v.length+'fv'](l,v)}}
const arr=(a,n)=>{const f=new Float32Array(a.flat());f.n=n;return f};
function pass(k,to,tx,un={}){const P=PRG[k];if(!P)throw Error('没有这个场景着色器：'+k);gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.f:null);const w=to?to.w:W,h=to?to.h:H;gl.viewport(0,0,w,h);gl.useProgram(P.p);tx.forEach((x,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,x);gl.uniform1i(gl.getUniformLocation(P.p,'ABC'[i]),i)});gl.activeTexture(gl.TEXTURE0);setu(P,{res:[w,h],...un});gl.drawArrays(gl.TRIANGLES,0,3)}
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d',{willReadFrequently:true})]};
const CV={back:cv(W,H),front:cv(W,H),glow:cv(W,H),text:cv(W,H)};
async function initGL(c){gl=c.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false,alpha:false,powerPreference:'high-performance'});if(!gl)throw Error('浏览器没有 WebGL2');if(!gl.getExtension('EXT_color_buffer_float'))throw Error('显卡不支持浮点画布');gl.disable(gl.DITHER);VAO=gl.createVertexArray();gl.bindVertexArray(VAO);
 const VS='#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}',all={...BASE};for(const k in SHADERS)all[k]=SCN+SHADERS[k];
 for(const k in all)prog(k,VS,HEAD+all[k]);prog('spr',SVS,SFS);TX={};for(const k in CV){TX[k]=tex()}
 const sc=+(new URLSearchParams(location.search).get('sc')||1),w=Math.round(W*sc),h=Math.round(H*sc),q=x=>Math.max(1,x|0);FB={s:fbo(w,h),m:fbo(w,h),a1:fbo(W/4,H/4),a2:fbo(W/4,H/4),b1:fbo(W/16,q(H/16)),b2:fbo(W/16,q(H/16))};
 for(const k in IMGS)await loadImg(k,IMGS[k])}
async function loadImg(k,src){const b=await createImageBitmap(await(await fetch(src)).blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),w=b.width,h=b.height,raw=tex();gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,0);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,b);
 const n=Math.floor(Math.log2(Math.max(w,h)))+1,x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texStorage2D(gl.TEXTURE_2D,n,gl.RGBA8,w,h);texp('NEAREST_MIPMAP_NEAREST');let src2=raw,cw=w,ch=h;const tmp=[];
 for(let l=0;l<n;l++){if(l){cw=Math.max(1,cw>>1);ch=Math.max(1,ch>>1)}const f=fbo(cw,ch,'RGBA8');pass(l?'dn':'pm',f,[src2]);src2=f.x;gl.bindTexture(gl.TEXTURE_2D,x);gl.copyTexSubImage2D(gl.TEXTURE_2D,l,0,0,0,0,cw,ch);tmp.push(f)}
 tmp.forEach(f=>{gl.deleteFramebuffer(f.f);gl.deleteTexture(f.x)});gl.deleteTexture(raw);IMG[k]={x,w,h,a:w/h}}
// ---- 每帧状态：film.js 里直接改 S
const fresh=t=>({T:t,scene:'stage',un:{},cam:{x:0,y:.5,z:0,f:1.4,hz:-.08,roll:0,sx:0,sy:0},lights:[],spr:[],fade:1,ink:0,inkc:[0,0,0],inko:[0,0],flash:[0,0,0,0],expo:1,bloom:1,vig:.62,grain:1,sat:1,dust:.6,amb:[.10,.10,.12],used:{}});
const LOOK={skyA:[.05,.07,.11],skyB:[.008,.012,.028],gnd:[.5,.42,.32],fog:.10,tex:.8,mist:.8,pap:[.62,.46,.27],pz:1,stain:.5,spot:[0,.05,.75,1]}; // 默认色，film.js 里 Object.assign(LOOK,{...}) 定全片
const light=(x,y,z,w,c=[1,.62,.30])=>S.lights.push({p:[x,y,z],w,c});                       // 灯：位置、强度、颜色。最多 4 盏
const shake=(a)=>{S.cam.sx+=a*Math.sin(S.T*71)*.5;S.cam.sy+=a*Math.sin(S.T*83+1)*.5;S.cam.roll+=a*.3*Math.sin(S.T*63+2)}; // 震屏，a 约 .01–.05
const proj=(X,Y,Z)=>{const c=S.cam,d=Z-c.z;return[960+(X-c.x)*c.f/d*H,540-(c.hz+(Y-c.y)*c.f/d)*H,c.f/d*H]}; // 世界 → 屏幕像素，第三个值是 1 单位等于多少像素
function g2(k){const g=CV[k][1];if(!S.used[k]){S.used[k]=1;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.lineCap='butt';g.lineJoin='miter';g.miterLimit=10;g.lineWidth=1;g.lineDashOffset=0;g.setLineDash([]);g.fillStyle=g.strokeStyle='#000';g.globalCompositeOperation='source-over';g.filter='none';g.shadowColor='transparent';g.clearRect(0,0,W,H);g.fillStyle='rgba(0,0,0,.01)';g.fillRect(0,0,2,2);if(k!='text'){const c=S.cam,co=Math.cos(c.roll),si=Math.sin(c.roll);g.translate(960,540);g.transform(co,si,-si,co,0,0);g.translate(-960-c.sx*H,-540+c.sy*H)}}return g}
const back=()=>g2('back'),front=()=>g2('front'),glow=()=>g2('glow'); // 二维画布：图片后面 / 图片前面 / 发光叠加。先设 S.cam 再取
// 图片精灵。o:{x,y,z,h 高度(世界单位), yaw 转身, rot 倾斜, flip, relief 凹凸0–2, wrap 光绕0–.5, crack 0–1, cko:[x,y,密度], blood:[x,y,半径,浓度], clip:[法线x,法线y,位置,毛边], dis 消散0–1, blur 虚化0–4, gray, tint, op, emit, foot 1=y 指脚底, shadow 影子浓度, order}
function sprite(k,o={}){const m=IMG[k];if(!m)throw Error('没有图片：'+k);const h=o.h||1,w=h*m.a,ya=o.yaw||0,ro=o.rot||0,cy=(o.y||0)+(o.foot===0?0:h/2),X=o.x||0,Z=o.z||3;const ux=[Math.cos(ya)*Math.cos(ro),Math.sin(ro),-Math.sin(ya)*Math.cos(ro)],uy=[-Math.sin(ro)*Math.cos(ya),Math.cos(ro),Math.sin(ro)*Math.sin(ya)];const C=(a,b)=>[X+ux[0]*a*w/2+uy[0]*b*h/2,cy+ux[1]*a*w/2+uy[1]*b*h/2,Z+ux[2]*a*w/2+uy[2]*b*h/2];const q=[C(-1,1),C(1,1),C(1,-1),C(-1,-1)];quad(k,o.flip?[q[1],q[0],q[3],q[2]]:q,{...o,_h:h,_ux:o.flip?ux.map(v=>-v):ux,_uy:uy.map(v=>-v)});
 if(o.shadow>0&&S.lights[0]){const l=S.lights[o.slight||0].p,B=q[3],D=q[2],y0=Math.max(.02,(o.y||0)),sh=p=>{const k=Math.min(4,l[1]>p[1]+.05?p[1]/(l[1]-p[1]):4);return[p[0]+(p[0]-l[0])*k,0.002,p[2]+(p[2]-l[2])*k]};const T0=sh([q[0][0],h*.96+y0,q[0][2]]),T1=sh([q[1][0],h*.96+y0,q[1][2]]);T0[2]=Math.max(T0[2],S.cam.z+.25);T1[2]=Math.max(T1[2],S.cam.z+.25);quad(k,[T0,T1,[D[0],.002,D[2]],[B[0],.002,B[2]]],{...o,shade:o.shadow,blur:(o.blur||0)+2.5,_h:h,order:(o.order??Z)+1e3})}}
// 任意四角（左上、右上、右下、左下）的图片，可平铺在地上、斜立、翻页
function quad(k,c,o={}){const m=IMG[k];if(!m)throw Error('没有图片：'+k);S.spr.push({k,m,c,o,ord:o.order??Math.max(...c.map(p=>p[2]))})}
function drawSprites(LL,LCc){const P=PRG.spr,c=S.cam,co=Math.cos(c.roll),si=Math.sin(c.roll);S.spr.sort((a,b)=>b.ord-a.ord);gl.useProgram(P.p);gl.activeTexture(gl.TEXTURE0);
 for(const{m,c:q,o}of S.spr){const ps=q.map(p=>{const d=p[2]-c.z;let x=(p[0]-c.x)*c.f/d-c.sx,y=c.hz+(p[1]-c.y)*c.f/d-c.sy;[x,y]=[co*x+si*y,-si*x+co*y];return[x*2*H/W,y*2,0,d]});if(q.some(p=>p[2]-c.z<.02))continue;gl.bindTexture(gl.TEXTURE_2D,m.x);const sub=(a,b)=>a.map((v,i)=>v-b[i]),nrm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};const ux=o._ux||nrm(sub(q[1],q[0])),uy=o._uy||nrm(sub(q[3],q[0]));let nn=nrm([ux[1]*uy[2]-ux[2]*uy[1],ux[2]*uy[0]-ux[0]*uy[2],ux[0]*uy[1]-ux[1]*uy[0]]);if(nn[2]>0)nn=nn.map(v=>-v);const hh=o._h||Math.hypot(...sub(q[3],q[0]));
  setu(P,{P:arr(ps,4),Q:arr(q,3),L:LL,LC:LCc,t:S.T,amb:o.amb||S.amb,tint:o.tint||[1,1,1],relief:o.relief??1,op:o.op??1,blur:o.blur||0,tpp:Math.round(Math.max(0,Math.log2(m.h/hh/(c.f*H)*Math.min(...ps.map(p=>p[3]))))*64)/64,crack:o.crack||0,cko:[...(o.cko||[0,0,7]),0],dis:o.dis||0,dise:o.dise||[0,0,0],gray:o.gray||0,shade:o.shade||0,emit:o.emit||0,asp:m.a,wrap:o.wrap??.15,blood:o.blood||[0,0,0,0],bloodc:o.bloodc||[.30,.004,.006],clip:o.clip||[0,0,0,0],ux,uy,nn});gl.uniform1i(gl.getUniformLocation(P.p,'A'),0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}}
function upl(k){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,TX[k]);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,1);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,CV[k][0])}
function scene(sh,u,t){S=fresh(t);SHOTS[sh.id](u,sh.d);if(S.lights.length>4)throw Error('灯最多 4 盏，第 '+sh.id+' 镜用了 '+S.lights.length);const c=S.cam,L4=[0,1,2,3].map(i=>S.lights[i]),LL=arr(L4.map(l=>l?[...l.p,l.w]:[0,0,0,0]),4),LCc=arr(L4.map(l=>l?l.c:[0,0,0]),3);
 pass(S.scene,FB.s,[],{...LOOK,...S.un,t,camp:[c.x,c.y,c.z,c.f],hz:c.hz,view:[Math.cos(c.roll),Math.sin(c.roll),c.sx,c.sy],L:LL,LC:LCc,dust:S.dust});
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);if(S.used.back){upl('back');pass('lay',FB.s,[TX.back],{k:1,add:0})}gl.bindFramebuffer(gl.FRAMEBUFFER,FB.s.f);gl.viewport(0,0,FB.s.w,FB.s.h);if(S.spr.length)drawSprites(LL,LCc);if(S.used.front){upl('front');pass('lay',FB.s,[TX.front],{k:1,add:0})}if(S.used.glow){upl('glow');pass('lay',FB.s,[TX.glow],{k:3,add:1})}gl.disable(gl.BLEND)}
const shotAt=t=>{let i=SH0T.findIndex(s=>t<s.t+s.d-1e-4);return i<0?SH0T.length-1:i};
function seek(t){t=cl(t,0,DURATION-.001);const i=shotAt(t),sh=SH0T[i],u=Math.max(0,t-sh.t);if(!SHOTS[sh.id])throw Error('film.js 里没有第 '+sh.id+' 镜');let src=FB.s;
 const mb=sh.mb||0;if(mb>1){for(let k=0;k<mb;k++){const v=cl(u+(k/mb-.5)*(sh.mbs||.5)/FPS*1.0,0,sh.d-.001);scene(sh,v,sh.t+v);if(k)gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);pass('cp',FB.m,[FB.s.x],{k:1/mb});gl.disable(gl.BLEND)}src=FB.m}else scene(sh,u,t);
 pass('br',FB.a1,[src.x],{dir:[1,0]});pass('bl',FB.a2,[FB.a1.x],{dir:[1,0]});pass('bl',FB.a1,[FB.a2.x],{dir:[0,1]});pass('br',FB.b1,[FB.a1.x],{dir:[0,0]});pass('bl',FB.b2,[FB.b1.x],{dir:[1.4,0]});pass('bl',FB.b1,[FB.b2.x],{dir:[0,1.4]});
 pass('fin',null,[src.x,FB.a1.x,FB.b1.x],{t,fade:S.fade,ink:S.ink,inkc:S.inkc,inko:S.inko,flash:S.flash,expo:S.expo,bloom:S.bloom,vig:S.vig,grain:S.grain,sat:S.sat,band:S.band??sh.band??0});
 delete S.used.text;if(!window.NOTEXT){if(sh.sub)subtitle(sh,u);if(SHOTS[sh.id+'T'])SHOTS[sh.id+'T'](u,sh.d,g2('text'))}if(S.used.text){upl('text');gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);pass('ov',null,[TX.text]);gl.disable(gl.BLEND)}gl.finish()}
// ---- 文字：全部用字形轮廓画，不依赖电脑装了什么字体。font：'main' 正文字体，'brush' 毛笔字体
const GPATH={},SPR={},adv=(c,f='main')=>{const g=GLY[f][c];if(!g)throw Error(`字体 ${f} 缺字：${c}`);return g[0]/1000};
const textW=(s,z,f='main',ls=0)=>[...s].reduce((a,c)=>a+adv(c,f)*z+ls,0);
function text(g,s,x,y,z,o={}){const f=o.font||'main',ls=o.ls||0;if(o.center!==false)x-=(textW(s,z,f,ls)-ls)/2;y+=.36*z;for(const c of s){const G=GLY[f][c],w=adv(c,f)*z;if(G[1]){const k=f+c;g.save();g.translate(x,y);g.scale(z/1000,z/1000);g.fill(GPATH[k]||(GPATH[k]=new Path2D(G[1])));g.restore()}x+=w+ls}} // x,y 是文字中心；center:false 时 x 是左边
function shadowText(g,draw,list,col){for(const[oy,b,c]of[...list].reverse()){g.save();g.shadowColor=c;g.shadowBlur=b;g.shadowOffsetX=6000;g.shadowOffsetY=oy;g.fillStyle='#000';const D=g.getTransform();g.setTransform(1,0,0,1,-6000,0);g.transform(D.a,D.b,D.c,D.d,D.e,D.f);draw();g.restore()}g.save();g.fillStyle=col;draw();g.restore()}
const SUB={size:76,ls:6,y:968,color:'#f3eee4',hl:{gold:'#f6bf62',red:'#ee5a3c',ice:'#9fd0ff',plain:'#f3eee4'},max:1640,sh:[[3,18,'#000'],[0,5,'#000'],[0,30,'rgba(0,0,0,.6)']],...(FILM.sub||{})};
function subtitle(sh,u){const g=g2('text'),s=sh.sub,p=sh.hl?s.indexOf(sh.hl):-1,q=p+(sh.hl||'').length,C=[...s],out=1-ss(sh.d-.16,sh.d-.02,u),st=Math.min(.045,.5/C.length);let z=SUB.size;const w0=textW(s,z,'main',SUB.ls);if(w0>SUB.max)z*=SUB.max/w0;z=Math.round(z);let x=(W-textW(s,z,'main',SUB.ls)+SUB.ls)/2,ci=0;const y=SUB.y-(sh.cite?26:0);
 for(const c of C){const at=ci,k=eo((u-(sh.subAt??.06)-at*st)/.24),dk=sh.ink=='dark',col=p>=0&&ci>=p&&ci<q?(dk?'#a3160f':SUB.hl[sh.tone||'gold']):dk?'#1c1510':SUB.color;if(k*out>0&&c.trim()){const m=glyphSprite(c,col,z,dk);g.globalAlpha=k*out;g.drawImage(m,Math.round(x)-90,Math.round(y+.36*z+(1-k)*16)-Math.round(z*1.3)-60)}x+=adv(c)*z+SUB.ls;ci+=c.length}
 if(sh.cite){const k=ss(.35,.7,u)*out;if(k>0){g.globalAlpha=k;shadowText(g,()=>text(g,sh.cite,960,y+72,30,{ls:3}),sh.ink=='dark'?[[0,8,'rgba(255,246,225,.7)']]:[[0,8,'#000'],[0,16,'#000']],sh.ink=='dark'?'#3a2d20':'#d8d0c0')}}g.globalAlpha=1}
function glyphSprite(c,col,z,dk){const k=c+col+z;if(SPR[k])return SPR[k];const by=Math.round(z*1.3)+60,[m,g]=cv(Math.ceil(z*1.4)+180,by+Math.ceil(z*.5)+70);shadowText(g,()=>text(g,c,90,by-.36*z,z,{center:false}),dk?[[0,14,'rgba(255,246,225,.75)'],[0,4,'rgba(255,246,225,.6)']]:SUB.sh,col);return SPR[k]=m}
// ---- 常用二维零件
const path=(g,d,w)=>{const p=new Path2D(d);if(w){g.lineWidth=w;g.stroke(p)}else g.fill(p)}; // SVG 路径：给 w 是描线，不给是填充
function soft(g,x,y,r,rgb,a=1){if(a<=0||r<=0)return;const G=g.createRadialGradient(x,y,0,x,y,r);for(const[s,k]of[[0,1],[.12,.72],[.3,.32],[.55,.09],[1,0]])G.addColorStop(s,`rgba(${rgb},${k*a})`);g.fillStyle=G;g.fillRect(x-r,y-r,2*r,2*r)} // 柔光点，rgb 写 '255,180,90'
function drawOn(g,d,len,k,w,col){if(k<=0)return;g.save();g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.setLineDash([len*cl(k),len*2]);g.stroke(new Path2D(d));g.restore()} // 线从一端长到另一端
function blot(g,x,y,r,seed,col,k=1){const q=rng(seed),n=22;g.fillStyle=col;g.beginPath();for(let i=0;i<=n;i++){const a=i/n*2*PI,s=i==n?0:i,e=rng(seed*31+s)(),rr=r*eo(k)*(.72+.42*e*e);g[i?'lineTo':'moveTo'](x+Math.cos(a)*rr,y+Math.sin(a)*rr)}g.closePath();g.fill();for(let i=0;i<9;i++){const a=q()*2*PI,d=r*(1+q()*1.1)*eo(k),s=r*(.03+.10*q());g.beginPath();g.arc(x+Math.cos(a)*d,y+Math.sin(a)*d,s,0,7);g.fill()}} // 墨点/血点
function stamp(g,x,y,size,str,k,col='#b3201a',font='main'){if(k<=0)return;const s=mix(2.1,1,ei(k));g.save();g.globalAlpha=cl(k*2);g.translate(x,y);g.rotate(-.04);g.scale(s,s);g.strokeStyle=g.fillStyle=col;g.lineWidth=size*.07;g.strokeRect(-size/2,-size/2,size,size);const n=[...str].length;[...str].forEach((c,i)=>text(g,c,0,n>1?(i-(n-1)/2)*size*.43:0,n>1?size*.40:size*.74,{font}));g.restore()} // 盖印
