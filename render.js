'use strict';
// RAIN DRIFT. World positions in metres; mirrored road pass and bloom.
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
const sky=program(screenVert,common+`uniform sampler2D turbulence;in vec2 uv;out vec4 outColor;
void main(){
 vec2 q=(uv*2.-1.)/scale;
 vec3 ray=normalize(L+q.x*R+q.y*U);ray.y*=mirror;
 float t=max(0.,ray.y);
 vec2 p=ray.xz/(t+.18)*.14;
 float cloud=texture(turbulence,p+clock*.0019).r*.62+texture(turbulence,p*3.8-clock*.0026).r*.27+texture(turbulence,p*10.).r*.11;
 vec3 top=district==0?vec3(.009,.04,.075):district==1?vec3(.068,.035,.097):district==2?vec3(.017,.058,.096):vec3(.096,.16,.27);
 vec3 dusk=mix(fogTint,top,smoothstep(-.2,.71,t+cloud*.24-.08));
 float moon=length(ray-normalize(vec3(.019,district==3?.54:.36,-1.)));
 float size=district==3?.153:.044;
 vec3 warmth=district==0?vec3(.23,.62,.8):district==2?vec3(.14,.76,.72):vec3(1.,.49,.27);
 dusk+=warmth*exp(-5.*moon)*(.82-cloud*.64);
 dusk+=vec3(.08,.095,.11)*(cloud-.54);
 if(district==1||district==3){
  float disc=1.-smoothstep(size-.002,size,moon);
  vec3 color=district==3?vec3(.94,.76,.69):vec3(1.,.77,.43);
  dusk=mix(dusk,color,disc*(1.-smoothstep(.37,.94,cloud)));
  if(district==3){
   float shadow=length(ray-normalize(vec3(-.009,.582,-1.)));
   dusk=mix(dusk,vec3(.089,.119,.195),.94*(1.-smoothstep(.143,.146,shadow)));
   dusk+=.17*vec3(1.,.64,.52)*exp(-160.*abs(moon-size));
  }
 }
 outColor=vec4(dusk,0.);
}`);
const world=program(common+`
layout(location=0) in vec3 pos;layout(location=1) in vec3 color;layout(location=2) in vec2 st;layout(location=3) in vec2 info;
out vec2 uv;out vec3 tint;out vec3 wp;out vec3 localPos;out float depth;out float live;flat out float mode;
uniform float sectors[8];uniform vec3 trainOffset;
void main(){
 mode=info.x;live=info.y<0.?1.:sectors[int(clamp(info.y,0.,7.))];
 localPos=pos;wp=pos+trainOffset;tint=color;uv=st;
 vec3 d=vec3(wp.x,wp.y*mirror,wp.z)-eye;
 depth=dot(d,L);
 gl_Position=vec4(vec2(dot(d,R),dot(d,U))*scale,1.0018*depth-.51,depth);
}`,common+`
in vec2 uv;in vec3 tint;in vec3 wp;in vec3 localPos;in float depth;in float live;flat in float mode;
uniform sampler2D atlas,reflection,turbulence,railDecals;uniform vec2 res;out vec4 outColor;
float hash(vec2 a){return fract(51.883*fract(dot(a,vec2(.06711056,.00583715))));}
// Material library. Ray-box interiors, height-field intersection, and
// roughness-dependent BRDF. All textures are procedural and world anchored.
float noise2(vec2 p){return texture(turbulence,p).r;}
vec3 geomNormal(vec3 v){vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));return dot(n,v)<0.?-n:n;}
float rayFurniture(vec3 ro,vec3 rd,vec3 lo,vec3 hi){
 vec3 safe=rd+vec3(1e-5);vec3 t0=(lo-ro)/safe,t1=(hi-ro)/safe;
 vec3 tmin=min(t0,t1),tmax=max(t0,t1);float enter=max(tmin.x,max(tmin.y,tmin.z)),exit=min(tmax.x,min(tmax.y,tmax.z));
 return exit>=max(enter,0.)?max(enter,0.):1e5;
}
vec3 roomLighting(vec3 v,vec3 n,out float lightMask){
 vec3 T=normalize(cross(vec3(0.,1.,0.),n));
 float style=abs(wp.x)>28.? (wp.x<0.?1.:2.):0.;
 vec2 grid=vec2(dot(wp,T)/mix(2.1,style<1.5?1.25:2.85,step(.5,style)),-wp.y/mix(3.25,style<1.5?2.7:3.5,step(.5,style)));
 vec2 g=fract(grid);vec2 cell=floor(grid);
 float seed=hash(cell+floor(dot(wp,n)*1.3)*13.7);
 float frameX=smoothstep(.055,.095,g.x)*smoothstep(.055,.095,1.-g.x);
 float frameY=smoothstep(.10,.13,g.y)*smoothstep(.10,.13,1.-g.y);
 float opening=frameX*frameY;
 vec3 edge=vec3(.085,.115,.145)*(0.68+.45*noise2(grid*.46));
 edge+=vec3(.045,.072,.085)*pow(1.-max(.0,dot(v,n)),2.);
 lightMask=0.;
 if(opening<.01)return edge;
 vec2 p=clamp((g-vec2(.09,.13))/vec2(.82,.74),.0001,.9999);
 // Ray in room coordinates: x, downward y, inward z.
 vec3 ro=vec3(p,0.001),rd=vec3(-dot(v,T)*1.48,v.y*1.06,max(.025,dot(v,n)));
 vec3 safe=sign(rd)*max(abs(rd),vec3(.00001));safe+=vec3(equal(safe,vec3(0.)))*.00001;
 vec3 ts=(mix(vec3(0.),vec3(1.),step(0.,rd))-ro)/safe;
 float t=max(0.,min(ts.x,min(ts.y,ts.z)));vec3 hit=clamp(ro+rd*t,0.,1.);
 float on=step(.37,seed);vec3 warm=mix(vec3(.70,.47,.27),vec3(.27,.62,.76),step(.61,seed));
 vec3 ambient=mix(vec3(.040,.060,.085),warm*.45,on);
 vec3 col=ambient*.75;
 if(ts.z<=ts.x&&ts.z<=ts.y){
   // Rear wall, vertical partitions, furniture and a screen.
   col=ambient*(.91+.25*noise2(hit.xy*1.7));
   float strip=step(.46,hit.y)*step(hit.y,.50)*step(.08,hit.x)*step(hit.x,.92);
   float cabinet=step(.58,hit.y)*step(.10,hit.x)*step(hit.x,.42);
   float monitor=step(.52,hit.x)*step(hit.x,.81)*step(.38,hit.y)*step(hit.y,.59);
   float picture=step(.12,hit.y)*step(hit.y,.30)*step(.15,hit.x)*step(hit.x,.39);
   col=mix(col,ambient*.33,cabinet);col=mix(col,warm*.70,on*strip);
   col=mix(col,vec3(.07,.22,.29)+warm*.20,on*monitor);col=mix(col,ambient*1.35,picture*.65);
   lightMask=max(lightMask,on*(strip*.6+monitor*.25));
 }else if(ts.y<=ts.x){
   if(rd.y<0.){
     float lamp=step(.14,hit.x)*step(hit.x,.86)*step(.27,hit.z)*step(hit.z,.63);
     col=ambient*.71+warm*on*lamp*.70;lightMask=on*lamp*.8;
   }else{
     float boards=smoothstep(.015,.07,fract(hit.x*9.));col=ambient*.49*boards;
     col+=warm*.10*on*exp(-3.*abs(hit.x-.55));
   }
 }else{
   float blinds=smoothstep(.04,.13,fract(hit.z*8.));col=ambient*(.46+.21*blinds);
   col+=warm*.17*on*step(.19,hit.z)*step(hit.z,.76)*step(.38,hit.y)*step(hit.y,.68);
 }
 // Additional interior furniture volumes, ray-box occlusion before the shell.
 if(on>.5&&depth<38.){
   float desk=rayFurniture(ro,rd,vec3(.13,.64,.43),vec3(.82,.70,.76));
   float cabinet=rayFurniture(ro,rd,vec3(.12,.70,.48),vec3(.35,.99,.77));
   float terminal=rayFurniture(ro,rd,vec3(.57,.44,.57),vec3(.78,.64,.64));
   float cupboard=rayFurniture(ro,rd,vec3(.02,.33,.82),vec3(.22,.98,.98));
   float nearest=min(min(desk,cabinet),min(terminal,cupboard));
   if(nearest<t){
      vec3 q=ro+rd*nearest;col=ambient*(nearest==desk?.58:.33);
      if(nearest==terminal){float display=step(.59,q.x)*step(q.x,.76)*step(.46,q.y)*step(q.y,.60);col=mix(ambient*.23,vec3(.10,.35,.42)+warm*.13,display);lightMask=display*.48;}
      else if(nearest==cupboard){col*=.77+.29*step(.10,fract(q.y*10.));lightMask=0.;}
      else lightMask=0.;
   }
 }
 col*=mix(.45,1.,on);
 // Glazing with Fresnel reflections and occasional closed shades.
 float F=.04+.44*pow(1.-clamp(dot(v,n),0.,1.),3.);
 float shade=step(.89,seed)*step(g.y,.57);
 col=mix(col,ambient*.35*(.7+.3*step(.18,fract(g.y*23.))),shade);
 vec3 glass=vec3(.13,.22,.30)+vec3(.07,.09,.12)*noise2(vec2(dot(wp,T)*.09,wp.y*.08));
 col=mix(col,glass,F);lightMask*=opening*(1.-F)*(1.-shade);
 // Physical mullion and outer frame.
 float mull=smoothstep(.008,.024,abs(g.x-.5));col=mix(edge,col,mull);
 return mix(edge,col,opening);
}
// Train-specific UV-mapped cabin: parallax of opposite windows, aisle, seats and racks.
vec3 railInterior(vec3 v,vec3 n,vec3 tint,float style,out float emission){
 vec3 tangent=normalize(cross(vec3(0.,1.,0.),n));
 // UV is deliberately oriented with increasing local tangent, y downward.
 vec3 ro=vec3(clamp(uv,vec2(.001),vec2(.999)),.001);
 vec3 rd=vec3(-dot(v,tangent)*1.5,v.y*1.25,max(.025,dot(v,n)));
 vec3 safe=rd+vec3(.00001);
 vec3 ts=(mix(vec3(0.),vec3(1.),step(0.,rd))-ro)/safe;
 float t=max(0.,min(ts.x,min(ts.y,ts.z)));
 vec3 p=clamp(ro+rd*t,0.,1.);
 vec3 warm=mix(vec3(.83,.67,.47),vec3(.58,.76,.81),clamp(tint.b,0.,1.));
 vec3 c=warm*.39;
 emission=.04;
 if(ts.z<=min(ts.x,ts.y)){
   float win=step(.12,p.x)*step(p.x,.88)*step(.19,p.y)*step(p.y,.61);
   vec3 exterior=vec3(.045,.09,.14)+vec3(.10,.17,.20)*noise2(vec2(p.x*2.,p.y*3.+localPos.z*.1));
   c=mix(warm*.53,exterior,win);c+=warm*.13*step(.72,p.y);
 }else if(ts.y<=ts.x){
   if(rd.y<0.){float lamp=step(.10,p.x)*step(p.x,.90)*step(.38,p.z)*step(p.z,.56);c=warm*(.47+.44*lamp);emission=.32*lamp;}
   else c=warm*.22*(.7+.3*noise2(p.xz*5.));
 }else c=warm*(.32+.12*step(.90,fract(p.y*7.)));
 // Ray-box volumes: seat backs, headrests, seat cushions and luggage rack.
 float back1=rayFurniture(ro,rd,vec3(.09,.35,.18),vec3(.22,.99,.53));
 float back2=rayFurniture(ro,rd,vec3(.73,.35,.49),vec3(.86,.99,.83));
 float seat1=rayFurniture(ro,rd,vec3(.20,.77,.18),vec3(.49,.91,.53));
 float seat2=rayFurniture(ro,rd,vec3(.46,.77,.49),vec3(.75,.91,.83));
 float rack=rayFurniture(ro,rd,vec3(.04,.08,.18),vec3(.96,.14,.40));
 float nearest=min(min(back1,back2),min(min(seat1,seat2),rack));
 if(nearest<t){
   vec3 q=ro+rd*nearest;
   vec3 fabric=mix(vec3(.10,.22,.30),vec3(.39,.16,.25),style);
   c=nearest==rack?warm*.42:fabric*(.83+.28*noise2(q.xy*18.));
   if(nearest!=rack&&q.y<.49)c=mix(c,warm*.64,.83);
   emission=0.;
 }
 float F=.055+.76*pow(1.-clamp(dot(v,n),0.,1.),3.);
 vec3 reflectTint=vec3(.10,.18,.24)+vec3(.11,.19,.23)*noise2(vec2(localPos.z*.17,localPos.y*.48));
 c=mix(c,reflectTint,F);
 // rubber seal, specular glass edge, subtle tint
 float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
 c=mix(vec3(.032,.054,.071),c,smoothstep(.012,.035,edge));
 emission*=1.-F;
 return c;
}
float relief(vec2 p,float kind){
 vec2 q=fract(p);
 float n=noise2(p*.55)*.69+noise2(p*2.8)*.31;
 if(kind<.5){ // asphalt: granular aggregate
  return .14+.57*n+.23*noise2(p*5.1);
 }else if(kind<1.5){ // concrete pavers: grout and chamfer
  float joint=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
  return .32+.50*smoothstep(.010,.042,joint)+.14*n;
 }else{ // timber joints and fine grain
  float joint=min(q.x,1.-q.x);
  return .20+.67*smoothstep(.018,.06,joint)+.10*noise2(vec2(p.x*4.8,p.y*.08));
 }
}
vec2 parallaxUV(vec2 p,vec3 v,float kind,float amount){
 // Layered interval search and interpolation at the actual height-field hit.
 const int layers=12;
 float fade=1.-smoothstep(8.,31.,depth);
 vec2 delta=(v.xz/max(.18,abs(v.y)))*amount*fade/float(layers);
 float h=1.-relief(p,kind);float z=0.;vec2 lastP=p;float lastD=h;
 for(int i=0;i<layers;i++){
   if(z>=h)break;
   lastP=p;lastD=h-z;p-=delta;z+=1./float(layers);h=1.-relief(p,kind);
 }
 float d=h-z;float a=clamp(lastD/max(.0001,lastD-d),0.,1.);
 return mix(lastP,p,a);
}
vec3 pavementMat(vec3 v,vec3 tint,float kind,out vec3 n,out float rough){
 vec2 scale=kind<.5?vec2(8.):kind<1.5?vec2(1.55,1.85):vec2(5.8,.42);
 vec2 p=wp.xz*scale;
 if(kind>1.5)p.y+=hash(vec2(floor(p.x),7.))*1.2;
 p=parallaxUV(p,v,kind,kind<.5?.19:kind<1.5?.075:.045);
 float h=relief(p,kind);
 float dx=relief(p+vec2(.035,0.),kind)-h,dz=relief(p+vec2(0.,.035),kind)-h;
 n=normalize(vec3(-dx*(kind<.5?2.4:4.),1.,-dz*(kind<.5?2.4:4.)));
 float fine=noise2(p*3.9),large=noise2(wp.xz*.28);
 rough=kind<.5?.77:kind<1.5?.89:.45;
 vec3 c=tint*(.48+.48*h+.23*fine+.15*large);
 if(kind<.5)c+=vec3(.018,.020,.024)*smoothstep(.60,.83,fine);
 if(kind>1.5)c*=.86+.24*noise2(vec2(p.x*7.,p.y*.13));
 return c;
}
vec3 brdf(vec3 baseColor,vec3 n,vec3 v,float rough,float metal){
 vec3 key=normalize(vec3(-.38,.82,-.4)),H=normalize(v+key);
 float nv=max(.001,dot(n,v)),nl=max(.0,dot(n,key)),nh=max(0.,dot(n,H)),vh=max(0.,dot(v,H));
 float a=rough*rough,a2=a*a,den=nh*nh*(a2-1.)+1.;
 float D=a2/max(.001,3.14159*den*den);
 float k=(rough+1.);k=k*k*.125;
 float G=nv/(nv*(1.-k)+k)*nl/(nl*(1.-k)+k);
 vec3 F0=mix(vec3(.045),baseColor,metal),F=F0+(1.-F0)*pow(1.-vh,5.);
 vec3 spec=F*D*G/max(.01,4.*nv*nl);
 vec3 r=reflect(-v,n);
 float horizon=pow(1.-abs(r.y),max(1.,9.*(1.-rough)));
 float litBand=pow(max(0.,cos(r.z*8.+r.x*3.)),mix(6.,1.,rough));
 vec3 env=mix(vec3(.04,.07,.10),vec3(.21,.35,.43),horizon);
 env+=mix(vec3(.10,.38,.44),vec3(.48,.19,.14),smoothstep(-.2,.4,r.x))*litBand*horizon*(1.-rough)*.58;
 vec3 fres=F0+(1.-F0)*pow(1.-nv,5.);
 // Illuminated shop signs: diffuse and specular light spill in the nearby street.
 float shopZ=12.-20.*clamp(floor((12.-wp.z)/20.+.5),0.,2.);
 vec3 lp=vec3(sign(wp.x)*6.8,3.55,shopZ);
 if(wp.x<-27.)lp=vec3(-40.,3.2,4.*floor(wp.z/4.+.5));
 if(wp.x>27.)lp=vec3(38.,4.8,-10.);
 vec3 dl=lp-wp;float att=1./(1.+dot(dl,dl)*(abs(wp.x)>27.?.055:.19));
 vec3 lc=wp.x<0.?vec3(1.,.28,.13):vec3(.10,.66,.95);
 if(wp.z<-58.){lp=vec3(7.*floor(wp.x/7.+.5),5.0,7.45*floor(wp.z/7.45+.5));dl=lp-wp;att=1./(1.+dot(dl,dl)*.06);lc=vec3(.30,.78,.95);}
 vec3 l=normalize(dl);vec3 h=normalize(l+v);
 float gloss=pow(max(0.,dot(n,h)),mix(90.,4.,rough))*att;
 return baseColor*(.48+.38*nl)*(1.-metal*.63)+spec*nl*.54+env*fres*(.45+.55*metal)+lc*(baseColor*.64*max(0.,dot(n,l))*att+gloss*F0*.9);
}

void main(){
 vec3 c=tint;float alpha=1.,emit=0.;
 vec3 v=normalize(eye*vec3(1.,mirror,1.)-wp);
 if(mode>0.5&&mode<2.05)c*=texture(atlas,uv).rgb;
 if(mode>2.5&&mode<3.5){
   vec2 p=gl_FragCoord.xy/res;
   vec2 ground=wp.xz;
   float grain=hash(floor(ground*vec2(17.,119.)));vec3 n;float rough;vec3 asphalt=pavementMat(v,vec3(.135,.147,.158),0.,n,rough);
   float pool=texture(turbulence,ground*.053).r;
   float bump=texture(turbulence,ground*vec2(.33,2.71)).r-.5;
   vec2 bend=vec2((grain-.5)*.001+bump*.007,(grain-.5)*.005+bump*.011)*(1.25-pool*.88)+n.xz*.003;
   // World-anchored rain impacts deform the reflected street, not the camera.
   float crest=0.;
   if((district==0||district==2)&&depth<31.&&pool>.31){
    vec2 cell=floor(ground*1.26);
    float id=hash(cell);
    vec2 offset=fract(ground*1.26)-.36-.28*vec2(id,hash(cell+29.));
    float radius=length(offset);
    float age=fract(id*23.+clock*.87);
    float phase=radius-age*.42;
    float envelope=(1.-smoothstep(.004,.061,abs(phase)))*(1.-age)*smoothstep(.31,.68,pool);
    crest=sin(phase*132.)*envelope;
    bend+=offset/max(.015,radius)*crest*.017;
   }
   vec3 refl=texture(reflection,p+bend).rgb;
   float wet=.12+.52*smoothstep(.30,.76,pool);
   float stone=texture(turbulence,ground*.71).r;
   c=brdf(asphalt,n,v,.68,0.)+stone*.014+vec3(.050,.075,.096)*max(crest,0.)+refl*wet*(.66+.34*pow(1.-abs(v.y),2.))*(.80+grain*.10);
   if(district==3)c+=vec3(.16,.21,.26)*smoothstep(.39,.71,pool-.12*grain);
   if(district==2&&abs(wp.x)>55.1&&abs(wp.z)<40.92&&abs(wp.z)>7.1){
    vec2 waves=vec2(sin(wp.x*2.+clock),cos(wp.z*2.+clock*.8))*.013+vec2(0.,bump*.053);
    c=vec3(.016,.066,.08)+texture(reflection,p+waves+bend).rgb*.82;
   }
 }
 if(mode<-.5){
   vec3 n=geomNormal(v);
   if(mode> -1.5){ // LED diode face
     vec2 q=uv*2.-1.;float rr=dot(q,q);if(rr>1.)discard;c*=1.1-.3*rr;emit=.85;
   }else if(mode>-2.5){ // brushed metal
     vec2 grainUV=vec2(wp.x+wp.z,wp.y);float brush=noise2(grainUV*vec2(2.1,80.));
     c=brdf(c*(.79+.35*brush),n,v,.27,.87);
   }else if(mode>-3.5){ // concrete: aggregate, pitting, rough diffuse
     vec2 q=abs(n.y)>.7?wp.xz:vec2(wp.x+wp.z,wp.y);
     float a=noise2(q*1.7),b=noise2(q*14.),p=noise2(q*38.);
     c*=.61+.32*a+.21*b+.13*p;
     vec3 tangent=normalize(abs(n.y)>.7?vec3(1.,0.,0.):cross(vec3(0.,1.,0.),n));
     vec3 bitangent=cross(n,tangent);
     float nx=noise2(q*14.+vec2(.13,0.))-b,ny=noise2(q*14.+vec2(0.,.13))-b;
     n=normalize(n-tangent*nx*.55-bitangent*ny*.55);c=brdf(c,n,v,.91,0.);
   }else if(mode>-4.5){ // polymer and painted surfaces
     c=brdf(c*(.96+.08*noise2(vec2(wp.x+wp.z,wp.y)*8.)),n,v,.20,0.);
   }else if(mode>-5.5){ // stone floor POM
     float rough;c=pavementMat(v,c,1.,n,rough);c=brdf(c,n,v,rough,0.);
   }else if(mode>-6.5){ // interior mapping
     c=roomLighting(v,n,emit);
   }else if(mode>-7.5){ // explicit emission
     c*=1.06;emit=1.;
   }else if(mode>-8.5){ // matte cloth, rubber
     float grain=noise2(vec2(wp.x+wp.z,wp.y)*48.);c=brdf(c*(.89+.20*grain),n,v,.86,0.);
   }else if(mode> -9.5){ // indoor wood floor POM
     float rough;c=pavementMat(v,c,2.,n,rough);c=brdf(c,n,v,rough,0.);
   }else if(mode> -10.5){ // rail car paint: UV mapped brushed clearcoat, seams, speckle
     vec2 q=vec2(localPos.z,localPos.y);
     float brush=noise2(q*vec2(.5,39.));
     float fleck=noise2(q*vec2(23.,46.));
     float seam=smoothstep(.004,.018,abs(fract(q.x/2.7)-.5));
     float dirt=(1.-smoothstep(.48,.95,localPos.y))*noise2(q*vec2(2.,8.));
     c*= (.84+.23*brush+.10*fleck)*(.83+.17*seam)*(1.-.30*dirt);
     c=brdf(c,n,v,.24,.62);
     c+=vec3(.07,.14,.19)*pow(1.-max(0.,dot(n,v)),2.);
   }else if(mode> -12.5){ // local window UV, different seat fabrics
     c=railInterior(v,n,tint,mode< -11.5?1.:0.,emit);
   }else if(mode> -13.5){ // UV mapped equipment grilles
     float grille=smoothstep(.17,.34,fract(uv.x*22.));
     c=brdf(c*(.27+.73*grille)*(.88+.14*noise2(uv*6.)),n,v,.38,.72);
   }else if(mode>-14.5){ // independently authored UV decal atlas
     c=texture(railDecals,uv).rgb;
     c=brdf(c,n,v,.47,.12)+c*.28;
   }else{ // finely polished station terrazzo, shallow grout and mineral flecks
     vec2 p=wp.xz*1.75;float joint=min(min(fract(p.x),1.-fract(p.x)),min(fract(p.y),1.-fract(p.y)));
     float grout=smoothstep(.003,.018,joint);float grain=noise2(wp.xz*48.);float fleck=hash(floor(wp.xz*88.));
     c*=mix(.57,1.,grout)*(.93+.12*grain+.05*fleck);c=brdf(c,n,v,.36,0.);
     float stripe=pow(.5+.5*cos(wp.x*2.1),12.)*.06;c+=vec3(.11,.14,.13)*stripe;
   }
 }
 if(mode>1.5&&mode<2.05){emit=smoothstep(.24,.72,max(c.r,max(c.g,c.b)));c*=.94+emit*.18;}
 if(mode>2.05&&mode<2.16){
  // Independent three-tone anime skin lighting with soft thresholds.
  vec3 n=normalize(tint*2.-1.),base=texture(atlas,uv).rgb;
  float nd=dot(n,normalize(vec3(-.32,.62,-.64)));
  float s1=smoothstep(-.25,.13,nd),s2=smoothstep(.19,.62,nd);
  vec3 shadow=base*vec3(.68,.57,.64),mid=base*vec3(.82,.72,.72),lit=base*vec3(.94,.89,.86);
  c=mix(mix(shadow,mid,s1),lit,s2);
  float rim=pow(1.-max(0.,dot(v,n)),3.)*.13;
  c+=vec3(.13,.36,.43)*rim+vec3(.018,.035,.052)*max(0.,n.x);
 }else if(mode>2.16&&mode<2.25){
  // The curved sclera carries its own iris coordinates, no face decal.
  vec2 e=vec2((uv.x-.5)*2.,(uv.y-.5)*2.);
  e.x+=.026*sin(clock*.67);
  vec2 q=(e-vec2(0.,.08))/vec2(.53,.79);
  float radius=length(q),a=atan(q.y,q.x);
  vec3 sclera=mix(vec3(.82,.77,.79),vec3(.98,.95,.94),(1.-smoothstep(-.44,.70,e.y)));
  sclera*=.89+.11*(1.-abs(e.x));
  float rays=.5+.5*sin(a*35.+sin(a*13.)*1.7+radius*23.);
  vec3 iris=mix(vec3(.032,.15,.27),vec3(.14,.67,.77),smoothstep(.10,.82,radius)*(.64+.36*rays));
  iris=mix(iris,vec3(.014,.055,.10),smoothstep(.85,1.0,radius));
  iris=mix(vec3(.012,.025,.055),iris,smoothstep(.29,.36,radius));
  iris*=.64+.36*(1.-smoothstep(-.25,.66,q.y));
  c=mix(iris,sclera,smoothstep(.97,1.02,radius));
  float catchlight=1.-smoothstep(.13,.20,length((q-vec2(-.22,.37))*vec2(.9,1.4)));
  float bounce=1.-smoothstep(.038,.075,length(q-vec2(.32,-.50)));
  c=mix(c,vec3(1.,.99,.94),catchlight*(1.-smoothstep(.95,1.0,radius)));
  c+=vec3(.46,.82,.91)*bounce*.65;
 }else if(mode>2.25&&mode<2.5){
  c=tint*.86+fogTint*.015;
 }
 if(mode>=0.&&mode<.5&&max(c.r,max(c.g,c.b))<.9){
  vec2 grainUV=vec2(wp.x+wp.z,wp.y+wp.z*.2);
  c*=.86+.2*texture(turbulence,grainUV*.28).r+.076*hash(floor(grainUV*34.));
  c+=fogTint*.033;
 }
 if(mode>.5&&mode<1.5){
  // Printed ink, dust and skylight on the remaining atlas surfaces.
  c*=.941+.1*hash(floor(gl_FragCoord.xy));
  c+=fogTint*.061*clamp(wp.y*.052,0.,1.);
 }
 if(mode>7.5){
  float cloud=texture(turbulence,wp.xy*.21+wp.z*.05-vec2(.025,.093)*clock).r;
  float x=2.*uv.x-1.;
  if(mode<8.25){
   alpha=pow(max(0.,1.-x*x),2.)*(.25-.18*uv.y)*(.53+.7*cloud);
  }else{
   alpha=clamp(1.-length(uv*2.-1.),0.,1.)*smoothstep(.23,.77,cloud)*.78;
  }
 }else if(mode>3.5){
   float r=length(uv*2.-1.);if(r>1.)discard;
   if(mode<4.5){alpha=pow(1.-r,2.4);}
   else {
    float age=fract(mode)*2.5;
    vec2 t=uv+wp.xz*.078+vec2(.023,.146)*clock;
    float a=texture(turbulence,t*.87).r;
    float b=texture(turbulence,t*2.53+vec2(-.1,.15)*age+.23*a).r;
    float n=.62*a+.38*b;
    float d=(1.-r)+.88*(n-.52);
    float edge=1.-smoothstep(.72,1.,r);
    if(mode<5.5){
     alpha=smoothstep(.05,.68,d)*edge*.91*(1.-smoothstep(.51,.99,age));
     float light=flare.w/(1.+.31*dot(wp-flare.xyz,wp-flare.xyz));
     c=c*(.51+n*.94-.22*r)+vec3(.94,.28,.045)*(1.-n)*light;
    }else if(mode<6.5){
     float heat=clamp(d*1.33-.56*age,0.,1.);
     alpha=edge*smoothstep(.03,.55,d)*(1.-smoothstep(.6,1.,age))*.84;
     c=mix(vec3(.54,.035,.009),vec3(1.,.35,.025),smoothstep(.06,.67,heat));
     c=mix(c,vec3(1.,.94,.55),smoothstep(.65,1.,heat));
    }else{alpha=edge*smoothstep(-.03,.56,d)*.9;}
   }
 }
 if(mode<3.5){
   c*=mix(vec3(.13,.17,.24),vec3(1.),live);
   float d=distance(wp,flare.xyz);
   c+=vec3(1.,.34,.061)*flare.w/(1.+d*d*.115);
 }
 float fog=1.-exp(-(.000079*depth*depth+.0028*max(depth-6.,0.))*(district==2?1.08:1.0));
 if(mode<3.5){
  float low=clamp(1.-wp.y*.032,0.,1.);
  vec3 air=mix(fogTint*.41,fogTint,low);
  c=mix(c,air,min(.963,fog));
 }
 if(mode>3.5)alpha*=1.-fog*.83;
 outColor=vec4(c,mode>3.5?alpha:emit*(1.-fog));
}`);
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
 vec3 c=mix(center,along,smoothstep(.035,.24,edge)*.75)+texture(bloom,q).rgb*.80;
 c*=1.076-.56*dot(uv-.5,uv-.5);
 c=pow(max(vec3(0.),c),vec3(1.06,1.035,1.015));
 c=mix(c,vec3(dot(c,vec3(.26,.66,.08))),.104);
 c+=.019*(fract(52.937*fract(dot(gl_FragCoord.xy,vec2(.0876,.0137))))-.5);
 outColor=vec4(c,1.);
}`);
function tex(){
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
 for(const v of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,v,gl.CLAMP_TO_EDGE);
 for(const v of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,v,gl.LINEAR);
 return t
}
const atlasTexture=tex();
// Tileable octave noise, baked once. Both reflection and main passes sample the same field.
const turbulentTexture=tex();
function makeTurbulence(){
 const n=128,field=new Float32Array(n*n),data=new Uint8Array(n*n);
 let seed=1337;
 for(let f=4;f<=128;f*=2){
  const vals=Array.from({length:f*f},()=>((seed=seed*16807%2147483647)/2147483647)-.5);
  const pick=(x,y)=>vals[(x%f)+f*(y%f)];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const a=x*f/n,b=y*f/n,i=floor(a),j=floor(b);
   let rx=a-i,ry=b-j;rx*=rx*(3-2*rx);ry*=ry*(3-2*ry);
   field[x+n*y]+=((pick(i,j)*(1-rx)+pick(i+1,j)*rx)*(1-ry)+(pick(i,j+1)*(1-rx)+pick(i+1,j+1)*rx)*ry)*Math.pow(4/f,.72)
  }
 }
 for(let i=0;i<field.length;i++)data[i]=255*clamp(.5+field[i]*.72);
 gl.bindTexture(gl.TEXTURE_2D,turbulentTexture);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,n,n,0,gl.RED,gl.UNSIGNED_BYTE,data);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);
 gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
}
makeTurbulence();
function upload(img){
 gl.bindTexture(gl.TEXTURE_2D,atlasTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
 gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
}
function target(w,h,z){
 const f=gl.createFramebuffer(),t=tex();gl.bindFramebuffer(gl.FRAMEBUFFER,f);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
 let depth=null;
 if(z){depth=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)}
 return {w,h,t,f,depth}
}
let base,wet,lightA,lightB,quality=1;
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
 for(let obj of [base,wet,lightA,lightB])if(obj){gl.deleteFramebuffer(obj.f);gl.deleteTexture(obj.t);if(obj.depth)gl.deleteRenderbuffer(obj.depth)}
 base=target(w,h,true);wet=target(w>>1,h>>1,true);lightA=target(w>>2,h>>2,false);lightB=target(w>>2,h>>2,false)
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
class Batch{
 constructor(){this.buffer=gl.createBuffer();this.data=[];this.count=0}
 send(stream=false){this.count=this.data.length/10;gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.data),stream?gl.STREAM_DRAW:gl.STATIC_DRAW);this.data.length=0}
 draw(ranges=null){
  if(!this.count)return;
  gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
  for(let i=0;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i<2?3:2,gl.FLOAT,false,40,[0,12,24,32][i])}
  if(!ranges){gl.drawArrays(gl.TRIANGLES,0,this.count);return}
  for(let part of ranges){
   const o=objects[part.owner];if(o.dead)continue;
   const p=sub(o.p,cam),x=abs(dot(right,p)),z=dot(look,p);
   if(o.h){
    if(z<-15-o.h*.5||x>max(0,z+o.h*.5+12)*aspect*FOV+13)continue
   }else if(z< -2||x>max(0,z+2)*aspect*FOV+2||z>85)continue;
   gl.drawArrays(gl.TRIANGLES,part.start,part.count)
  }
 }
}
const fronts=new Batch(),facadeRanges=[];
const fixed=new Batch(),buildings=new Batch(),movable=new Batch(),gas=new Batch(),sparkles=new Batch(),pavement=new Batch();
let batch=fixed,zone=-1;
function quad(a,b,c,d,color,mode=0,tile=0,crop=null){
 const [r,g,h]=rgb(color),dst=batch.data;
 const u=(tile%4+.006)*.25,v=(floor(tile/4)+.006)*.2,plain=mode>=4||mode<0,s=plain?0:u,t=plain?0:v,w=plain?1:.247,hv=plain?1:.1976;
 function vertex(p,x,y){dst.push(p[0],p[1],p[2],r,g,h,x,y,mode,zone)}
 if(crop){
  const x=s+crop.u*w,y=t+crop.v*hv,x1=x+crop.sw*w,y1=y+crop.sh*hv;
  vertex(a,x,y);vertex(b,x1,y);vertex(c,x1,y1);vertex(a,x,y);vertex(c,x1,y1);vertex(d,x,y1);
  return
 }
 vertex(a,s,t);vertex(b,s+w,t);vertex(c,s+w,t+hv);vertex(a,s,t);vertex(c,s+w,t+hv);vertex(d,s,t+hv)
}
function panel(p,r,u,c,m=0,t=0){
 const a=add(p,u),b=sub(p,u);quad(sub(a,r),add(a,r),add(b,r),sub(b,r),c,m,t)
}
function box(p,x,y,z,c,a=0,tilt=0,m=null){
 if(m===null){if(typeof c==='number'){
   let r=(c>>16)&255,g=(c>>8)&255,b=c&255;
   if(max(r,g,b)>218&&max(r,g,b)-min(r,g,b)>50&&min(x,y,z)<.37)m=-7;
   else if(batch===fixed||batch===buildings){
     if(max(r,g,b)-min(r,g,b)<32&&max(r,g,b)>74&&max(r,g,b)<180)m=-2;
     else if(g>r&&b>=g-18&&max(r,g,b)<130)m=(min(x,y,z)<.45?-2:-3);
     else if(r>g&&g>b&&r>90)m=-8;
     else m=-3;
   }else m=0;
 }else m=0;}

 const i=rotate(V(x*.5,0,0),a),j=rotate(V(0,y*.5*cos(tilt),y*.5*sin(tilt)),a),k=rotate(V(0,-z*.5*sin(tilt),z*.5*cos(tilt)),a);
 c=rgb(c);
 let sideMat=m===-5?-3:m===-9?-8:m;
 panel(add(p,k),i,j,c,sideMat);panel(sub(p,k),mul(i,-1),j,mul(c,.84),sideMat);
 panel(add(p,i),mul(k,-1),j,mul(c,.7),sideMat);panel(sub(p,i),k,j,mul(c,.9),sideMat);
 panel(add(p,j),i,k,mul(c,1.12),m);panel(sub(p,j),i,k,mul(c,.62),sideMat)
}
function beam(a,b,width,color){
 const d=sub(b,a),n=[d[1]*look[2]-d[2]*look[1],d[2]*look[0]-d[0]*look[2],d[0]*look[1]-d[1]*look[0]];
 panel(mix(a,b,.5),mul(d,.5),mul(norm(n),width*.5),color)
}
function puff(pos,r,c,type=4){panel(pos,mul(right,r),mul(vertical,r),c,type)}
function useTarget(a){gl.bindFramebuffer(gl.FRAMEBUFFER,a?.f||null);gl.viewport(0,0,a?.w||base.w,a?.h||base.h)}
function scenePass(obj,side){
 useTarget(obj);gl.disable(gl.BLEND);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.disable(gl.DEPTH_TEST);if(scanActive){gl.clearColor(.025,.038,.047,1);gl.clear(gl.COLOR_BUFFER_BIT)}else{view(sky,side);bind(sky,2,turbulentTexture,'turbulence');gl.drawArrays(gl.TRIANGLES,0,3);}
 gl.enable(gl.DEPTH_TEST);view(world,side);bind(world,0,atlasTexture,'atlas');
 bind(world,1,side>0?wet.t:atlasTexture,'reflection');
 bind(world,2,turbulentTexture,'turbulence');gl.uniform1f(loc(world,'clock'),time);
 gl.uniform2f(loc(world,'res'),base.w,base.h);gl.uniform1fv(loc(world,'sectors[0]'),power);
 gl.uniform3f(loc(world,"trainOffset"),0,0,0);bind(world,4,railDecalTexture,"railDecals");if(scanActive){movable.draw();drawScan()}else{levelBatches.get(floorId).draw();movable.draw();drawTrains();}
 drawAvatar(side);

}
function render(){
 zone=-1;
 movable.send(true);gas.send(true);sparkles.send(true);
 avatarPose();scenePass(base,1);
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 for(let i=0;i<2;i++){
  useTarget(i?lightB:lightA);gl.useProgram(blur);bind(blur,0,i?lightA.t:base.t,'src');
  gl.uniform2f(loc(blur,'stepUV'),i?0:1.75/lightA.w,i?1.75/lightA.h:0);gl.uniform1f(loc(blur,'first'),i?0:1);
  gl.drawArrays(gl.TRIANGLES,0,3)
 }
 useTarget(null);gl.useProgram(present);bind(present,0,base.t,'src');bind(present,1,lightB.t,'bloom');
 let ring=[0,0,0,0];
 if(false)for(const w of []){
  const pt=screenPos(w.p);if(!pt)continue;
  const u=clamp((time-w.start)/.36),intensity=.017*w.weight*(1-u)**2;
  if(intensity>ring[3]&&pt[0]>=0&&pt[0]<=W&&pt[1]>=0&&pt[1]<=H)
   ring=[pt[0]/W,1-pt[1]/H,.018+.37*(1-(1-u)**2),intensity]
 }
 if(!calm&&railHit.age>=0&&railHit.age<.38)ring=[.5,.5,.05+railHit.age*.90,.030*(1.-railHit.age/.38)];
 gl.uniform1f(loc(present,'aspect'),aspect);gl.uniform4fv(loc(present,'impactRing'),ring);
 gl.drawArrays(gl.TRIANGLES,0,3);
}

