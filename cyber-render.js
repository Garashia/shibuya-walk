'use strict';
// Scan-only renderer; world positions in metres.
const $=s=>document.getElementById(s), {sin,cos,atan2,abs,PI,sqrt,min,max,floor,round,hypot}=Math, TAU=PI*2;
let worldSeed=127125;const randomLevel=()=>((worldSeed=worldSeed*16807%2147483647)/2147483647);let generating=true;const clamp=(x,a=0,b=1)=>min(b,max(a,x)),rnd=(a=0,b=1)=>a+(generating?randomLevel():Math.random())*(b-a),pick=a=>a[floor(rnd(0,a.length))];
const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>sqrt(dot(a,a)),norm=a=>mul(a,1/(len(a)||1)),mix=(a,b,s)=>add(a,mul(sub(b,a),s)),up=V(0,1,0);
function rotate(v,a){return V(v[0]*cos(a)-v[2]*sin(a),v[1],v[0]*sin(a)+v[2]*cos(a))}
const canvas=$('city'),front=$('front'),pen=front.getContext('2d');
const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:true,powerPreference:'high-performance'});
if(!gl){$('fail').hidden=false;throw Error('WebGL 2 required')}
const colCache=new Map();
function rgb(c){if(typeof c!=='number')return c;if(!colCache.has(c))colCache.set(c,[(c>>16)/255,((c>>8)&255)/255,(c&255)/255]);return colCache.get(c)}
let W,H,shortSide,DPR,FOV,aspect,flat,portrait,cam=V(),look=V(),right=V(),vertical=V(),time=0;
let power=Array(8).fill(1),flashPoint=[0,0,0,0];
function axes(yaw,pitch){
 right=V(cos(yaw),0,sin(yaw));vertical=V(-sin(yaw)*sin(pitch),cos(pitch),cos(yaw)*sin(pitch));look=V(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))
}
function screenPos(p){
 const d=sub(p,cam),z=dot(d,look);if(z<.1)return null;
 const k=H/(2*FOV*z);return [W/2+k*dot(d,right),H/2-k*dot(d,vertical),k]
}
function screenRay(x,y){return norm(add(look,add(mul(right,(2*x-W)/H*FOV),mul(vertical,(1-2*y/H)*FOV))))}
function program(v,f){
 const p=gl.createProgram();
 for(const [t,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
  const s=gl.createShader(t);gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));gl.attachShader(p,s)
 }
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p
}
const screenVert=`out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,1.,1.);}`;
const common=`uniform vec3 eye,R,U,L;uniform vec2 scale;
uniform float mirror,clock;uniform int district;uniform vec3 fogTint;uniform vec4 flare;`;
function cross3(a,b){return V(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])}
const blur=program(screenVert,`in vec2 uv;out vec4 outColor;uniform sampler2D src;uniform vec2 stepUV;uniform float first;
void main(){
 vec3 sum=vec3(0.);
 for(int i=-5;i<=5;i++){
  vec4 a=texture(src,uv+float(i)*stepUV);
  sum+=a.rgb*mix(1.,a.a,first)*(6.-abs(float(i)))/36.;
 }
 outColor=vec4(sum,1.);
}`);
const present=program(screenVert,`in vec2 uv;uniform sampler2D src,bloom;uniform vec4 impactRing;uniform float aspect;out vec4 outColor;
void main(){
 vec2 q=uv;
 if(impactRing.w>0.){
  vec2 dv=uv-impactRing.xy;
  float dist=length(dv*vec2(aspect,1.));
  float w=1.-smoothstep(.0,.037,abs(dist-impactRing.z));
  q+=dv/max(.05,dist)*impactRing.w*w*w;
 }
 // Small edge-directed resolve: preserves flat skin and materials while
 // smoothing the thin geometry of lashes, hair strands and neon signage.
 vec2 px=1./vec2(textureSize(src,0));
 vec3 center=texture(src,q).rgb;
 vec3 l=texture(src,q-vec2(px.x,0.)).rgb,r=texture(src,q+vec2(px.x,0.)).rgb;
 vec3 u=texture(src,q+vec2(0.,px.y)).rgb,d=texture(src,q-vec2(0.,px.y)).rgb;
 vec3 lum=vec3(.299,.587,.114);
 float dx=dot(r-l,lum),dy=dot(u-d,lum);
 float edge=length(vec2(dx,dy));
 vec2 direction=normalize(vec2(-dy,dx)+vec2(.00001))*px;
 vec3 along=(texture(src,q-direction*.54).rgb+texture(src,q+direction*.54).rgb)*.5;
 vec3 c=mix(center,along,smoothstep(.035,.24,edge)*.75)+texture(bloom,q).rgb*.91;
 c*=1.076-.56*dot(uv-.5,uv-.5);
 c=pow(max(vec3(0.),c),vec3(1.06,1.035,1.015));
 c=mix(c,vec3(dot(c,vec3(.26,.66,.08))),.104);
 c+=.009*(fract(52.937*fract(dot(gl_FragCoord.xy,vec2(.0876,.0137))))-.5);
 outColor=vec4(c,1.);
}`);
function tex(){
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
 for(const v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.CLAMP_TO_EDGE);
 for(const v of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,v,gl.LINEAR);
 return t
}
function target(w,h,z){
 const f=gl.createFramebuffer(),t=tex();gl.bindFramebuffer(gl.FRAMEBUFFER,f);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
 let depth=null;
 if(z){depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)}
 return {w,h,t,f,depth}
}
let base,reflection,lightA,lightB,quality=1;
function resize(){
 W=innerWidth;H=innerHeight;aspect=W/H;shortSide=min(W,H);portrait=aspect<.95;flat=H<465&&!portrait;
 FOV=portrait?min(1.05,.59/aspect):.67;
 DPR=min(devicePixelRatio||1,1.65,1500/max(W,H));
 let w=round(W*DPR),h=round(H*DPR);
 front.width=w;front.height=h;pen.setTransform(DPR,0,0,DPR,0,0);
 resizeScene()
}
function resizeScene(){
 const w=canvas.width=max(8,round(front.width*quality)),h=canvas.height=max(8,round(front.height*quality));
 for(let obj of [base,reflection,lightA,lightB])if(obj){gl.deleteFramebuffer(obj.f);gl.deleteTexture(obj.t);if(obj.depth)gl.deleteRenderbuffer(obj.depth)}
 base=target(w,h,true);reflection=target(max(4,w>>1),max(4,h>>1),true);lightA=target(w>>2,h>>2,false);lightB=target(w>>2,h>>2,false)
}
const locs=new WeakMap();
function loc(p,k){if(!locs.has(p))locs.set(p,{});const l=locs.get(p);return l[k]??(l[k]=gl.getUniformLocation(p,k))}
function bind(p,n,t,k){
 gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(loc(p,k),n)
}
function view(p,mirror){
 gl.useProgram(p);
 gl.uniform1i(loc(p,'district'),0);
 gl.uniform3fv(loc(p,'fogTint'),[.38,.40,.43]);
 gl.uniform1f(loc(p,'clock'),time);
 for(const [k,v] of [['eye',cam],['R',right],['U',vertical],['L',look]])gl.uniform3fv(loc(p,k),v);
 gl.uniform2f(loc(p,'scale'),1/(aspect*FOV),1/FOV);
 gl.uniform1f(loc(p,'mirror'),mirror);gl.uniform4fv(loc(p,'flare'),flashPoint)
}
function useTarget(a){gl.bindFramebuffer(gl.FRAMEBUFFER,a?.f||null);gl.viewport(0,0,a?.w||base.w,a?.h||base.h)}
function render(){
 if(scanActive&&avatarReady&&!first&&!cameraSpring.occluded)avatarPose();
 if(scanActive){useTarget(reflection);gl.disable(gl.BLEND);gl.depthMask(true);gl.clearColor(.025,.041,.065,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);drawScan(-1);drawCyberDecor(-1);if(avatarReady&&!first&&!cameraSpring.occluded)drawAvatar(-1);}
 useTarget(base);gl.disable(gl.BLEND);gl.depthMask(true);gl.clearColor(.025,.038,.047,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.DEPTH_TEST);
 if(scanActive){drawScan(1);drawCyberDecor(1);drawGuide();if(avatarReady&&!first&&!cameraSpring.occluded)drawAvatar(1)}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 for(let i=0;i<2;i++){
  useTarget(i?lightB:lightA);gl.useProgram(blur);bind(blur,0,i?lightA.t:base.t,'src');
  gl.uniform2f(loc(blur,'stepUV'),i?0:1.75/lightA.w,i?1.75/lightA.h:0);gl.uniform1f(loc(blur,'first'),i?0:1);
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
 useTarget(null);gl.useProgram(present);bind(present,0,base.t,'src');bind(present,1,lightB.t,'bloom');
 gl.uniform1f(loc(present,'aspect'),aspect);gl.uniform4fv(loc(present,'impactRing'),[0,0,0,0]);gl.drawArrays(gl.TRIANGLES,0,3);
}
