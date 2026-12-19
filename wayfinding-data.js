'use strict';
// Planar mesh reconstructed from 3D City Experience Lab colored laser samples.
// Measured RGB texture projection and inferred closure surfaces.
let scanActive=null,nav=null,scanVAO=null,scanBusy=false;
const scanCache=new Map();
const scanProgram=program(common+`
layout(location=0)in vec3 p;layout(location=1)in vec2 atlasUV;layout(location=2)in vec3 n;layout(location=3)in float material;
out vec3 wp;out vec2 st;out vec3 normal;out float dep;flat out int mat;
void main(){
 wp=p*.01;st=atlasUV;normal=n;mat=int(material+.5);vec3 d=vec3(wp.x,wp.y*mirror,wp.z)-eye;dep=dot(d,L);
 gl_Position=vec4(vec2(dot(d,R),dot(d,U))*scale,1.0018*dep-.51,dep);
}`,common+`
in vec3 wp;in vec2 st;in vec3 normal;in float dep;flat in int mat;out vec4 frag;
uniform sampler2D scanAtlas,reflectionTex;uniform vec2 resolution;uniform int lightCount;uniform vec3 lamps[24];uniform float roof,stationZone;
float noise2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float hash2(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float seam(float x,float scale,float thickness){float v=abs(fract(x/scale+.5)-.5)*scale;return 1.-smoothstep(thickness,thickness+max(.001,fwidth(x)),v);}
float stripe(float x,float c,float w){return 1.-smoothstep(w,w+max(.002,fwidth(x)),abs(x-c));}
vec3 accent(vec2 p){float seg=floor((p.x+85.)/29.);float k=mod(seg+stationZone*2.,3.);return k<.5?vec3(.045,.82,.96):k<1.5?vec3(1.,.24,.60):vec3(.98,.54,.12);}
vec3 lightColor(vec2 p){return mix(vec3(.63,.82,1.),accent(p),.37);}
void main(){
 if(mat==0&&mirror<0.)discard;
 vec3 ac=accent(wp.xz),cool=vec3(.045,.65,.93),warm=vec3(1.,.48,.13);
 if(mat==5){vec3 l=mix(vec3(.75,.90,1.),ac,.52);frag=vec4(l,.91);return;}
 if(mat==4){frag=vec4(.13,.18,.22,0.);return;}
 vec3 t=texture(scanAtlas,st).rgb,n=normalize(normal),V=normalize(vec3(eye.x,eye.y*mirror,eye.z)-wp);
 if(dot(n,V)<0.)n=-n;
 float sat=max(t.r,max(t.g,t.b))-min(t.r,min(t.g,t.b));
 float lum=dot(t,vec3(.29,.58,.13));
 vec2 q=wp.xz;float rough=.5,metal=.12,em=0.;vec3 ec=ac,base=vec3(0.);
 float micro=hash2(floor(q*180.+wp.y*137.))-.5;
 if(mat==0){
  // Wet ceramic and brushed basalt with original scan-projected tactile markings.
  float yellow=smoothstep(.04,.20,t.r-t.b)*smoothstep(.02,.14,t.g-t.b);
  float joints=max(seam(wp.x,.60,.004),seam(wp.z,.60,.004));
  float tile=hash2(floor(q/.60))-.5;
  base=mix(vec3(.055,.082,.105),vec3(.16,.20,.22),lum)+tile*.017;
  base*=1.-joints*.43;
  float bump=pow(max(0.,1.-length(fract(q/.048)-.5)*2.),2.);
  base=mix(base,vec3(.48,.30,.072)*(1.+.29*bump),yellow*.85);
  rough=mix(.28+.14*hash2(floor(q*1.7)),.80,yellow);
  metal=.24;
  float lane=seam(wp.z+1.1,5.4,.024)*smoothstep(.18,.23,fract(wp.x/1.8))*smoothstep(.03,.09,1.-fract(wp.x/1.8));
  if(stationZone>.5)lane=seam(wp.x+.3,3.2,.022)*step(.18,fract(wp.z/1.6));
  em=lane*.28*(1.-yellow);ec=mix(ac,vec3(.48,.87,1.),.33);
 }else if(mat==1){
  // Recessed ribs, cable channels and ceiling grids. Emissions sit on the actual ceiling plane.
  float rib=seam(wp.x,3.6,.060),crossrib=seam(wp.z,2.7,.025);
  float slots=seam(wp.z+.91,5.4,.036);float segments=step(.11,fract(wp.x/3.6))*step(fract(wp.x/3.6),.92);
  if(stationZone>.5){slots=seam(wp.x,3.2,.041);segments=step(.13,fract(wp.z/3.6));}
  float grille=step(.62,fract(wp.z/2.7))*step(fract(wp.z/2.7),.88)*(.45+.55*seam(wp.x,.105,.012));
  base=mix(vec3(.042,.062,.080),vec3(.16,.20,.22),lum*.65);
  base*=1.-.49*max(rib,crossrib);base*=1.-.39*grille;
  rough=.58;metal=.43;
  em=slots*segments*.95+rib*seam(wp.z+.3,5.4,.16)*.55;
  ec=mix(ac,vec3(.64,.91,1.),.22);
 }else{
  // Modular metal/composite wall cladding: scanned colors remain beneath the fictional finish.
  float u=abs(n.x)>.7?wp.z:wp.x;
  float panel=hash2(vec2(floor(u/1.2),floor(wp.y/.61)));
  vec3 tinted=mix(vec3(.066,.095,.115),t*.32,sat*.57);
  base=tinted*(.77+lum*.51+panel*.25);
  float gap=max(seam(u,1.2,.009),seam(wp.y,.64,.006));
  float bracket=seam(u,1.2,.036)*step(.06,wp.y);
  base=mix(base,vec3(.018,.029,.039),gap*.80);
  base+=bracket*.027;rough=mat==3?.36:.44;metal=mat==3?.56:.39;
  float skirt=1.-smoothstep(.12,.15,wp.y);base=mix(base,vec3(.032,.046,.051),skirt*.85);rough=mix(rough,.28,skirt);
  float flange=stripe(wp.y,.20,.014)+stripe(wp.y,roof-.20,.018);
  float centerStrip=stripe(wp.y,roof*.67,.018)*step(.26,hash2(vec2(floor(u/3.6),floor(wp.x+wp.z))));
  em=(flange*.64+centerStrip*.32);
  // Pillar wraps: bright edge bands and angular metallic detail.
  if(mat==3){float ring=stripe(wp.y,1.03,.035)+stripe(wp.y,roof-.30,.05);em=max(em,ring*.8);base=mix(base,ac*.15,sat*.4);}
  ec=ac;
 }
 base*=1.+micro*.11;
 vec3 ambient=base*vec3(.52,.64,.72),direct=vec3(0.),nearest=vec3(0.,roof,0.);float best=1e8;
 for(int i=0;i<24;i++){if(i>=lightCount)break;vec3 lp=lamps[i],D=lp-wp;float d2=dot(D,D);if(d2<best){best=d2;nearest=lp;}float NoL=max(.0,dot(n,normalize(D)));float atten=1./(1.+d2*.25);direct+=base*lightColor(lp.xz)*NoL*atten*.73;}
 vec3 L=normalize(nearest-wp),H=normalize(L+V);
 float NoL=max(.0,dot(n,L)),NoV=max(.08,dot(n,V)),NoH=max(.0,dot(n,H)),VoH=max(0.,dot(V,H));
 float a2=pow(rough,4.),den=NoH*NoH*(a2-1.)+1.;float D=a2/(3.14159*den*den+.0001);
 vec3 F0=mix(vec3(.045),base,metal),F=F0+(1.-F0)*pow(1.-VoH,5.);
 float k=pow(rough+1.,2.)/8.;float G=NoL/(NoL*(1.-k)+k)*NoV/(NoV*(1.-k)+k);
 vec3 spec=D*G*F/(4.*NoL*NoV+.003)*NoL/(1.+best*.12)*.75*lightColor(nearest.xz);
 float ao=mat>=2?mix(.62,1.,smoothstep(.0,.32,wp.y))*mix(.67,1.,smoothstep(.0,.20,roof-wp.y)):1.;
 vec3 c=pow(max((ambient+direct+spec)*ao,vec3(0.)),vec3(.58));
 if(mat==0 && mirror>0.){
  vec2 uv=gl_FragCoord.xy/resolution;
  vec2 off=vec2(micro*.0035,rough*.004);
  vec3 refl=(texture(reflectionTex,uv+off).rgb+texture(reflectionTex,uv-off).rgb+texture(reflectionTex,uv).rgb)*.333;
  float fres=.18+.51*pow(1.-NoV,2.8);c=mix(c,refl*vec3(.74,.87,1.)+c*.19,fres*(1.-rough*.35));
 }
 c+=ec*em*.91;
 float fog=min(.42,1.-exp(-.00022*dep*dep));c=mix(c,vec3(.036,.071,.096)+ac*.018,fog);
 frag=vec4(clamp(c,0.,1.),clamp(em*.8,0.,.88));
}`);
// Collision is defined by the same boundary polygons used by the rendered mesh.
// Root capsule (horizontal circle) and camera sphere do not depend on animated feet.
function prepareNav(mesh){
 let loops=[mesh.outline,...mesh.obstacles],bounds=[],edges=[];
 for(let poly of loops){let xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]);bounds.push([min(...xs),max(...xs),min(...zs),max(...zs)]);for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1],ll=dx*dx+dz*dz;if(ll>1e-8)edges.push({a,dx,dz,ll,x0:min(a[0],b[0]),x1:max(a[0],b[0]),z0:min(a[1],b[1]),z1:max(a[1],b[1])})}}
 return {loops,bounds,edges};
}
function inPolygon(x,z,P){let inside=false;for(let i=0,j=P.length-1;i<P.length;j=i++){let a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside}return inside}
function wallNear(x,z,range){let best=null,d2=range*range;for(const e of nav.edges){if(x<e.x0-range||x>e.x1+range||z<e.z0-range||z>e.z1+range)continue;const t=clamp(((x-e.a[0])*e.dx+(z-e.a[1])*e.dz)/e.ll),X=e.a[0]+t*e.dx,Z=e.a[1]+t*e.dz,dd=(X-x)**2+(Z-z)**2;if(dd<d2){d2=dd;best={edge:e,x:X,z:Z,d2}}}return best}
function walkableRadius(x,z,r=.22){if(!nav||!inPolygon(x,z,nav.loops[0]))return false;for(let i=1;i<nav.loops.length;i++){let b=nav.bounds[i];if(x>=b[0]&&x<=b[1]&&z>=b[2]&&z<=b[3]&&inPolygon(x,z,nav.loops[i]))return false}return !wallNear(x,z,r)}
function scanWalkable(x,z){return walkableRadius(x,z,.22)}
function scanCollision(p,r){return !scanActive||p[1]-r<0||p[1]+r>scanActive.mesh.roof||!walkableRadius(p[0],p[2],r)}
function scanMap(cv){
 if(!nav)return;let g=cv.getContext('2d'),w=cv.width,h=cv.height,b=nav.bounds[0],full=cv.id==='plan',scale=full?min((w-24)/(b[1]-b[0]),(h-30)/(b[3]-b[2])):min((w-8)/27,(h-8)/22),cx=full?(b[0]+b[1])*.5:player.x,cz=full?(b[2]+b[3])*.5:player.z,X=x=>w/2+(x-cx)*scale,Z=z=>h/2+(z-cz)*scale;
 g.fillStyle='#0b151d';g.fillRect(0,0,w,h);g.fillStyle='#73999d';g.beginPath();for(let P of nav.loops){g.moveTo(X(P[0][0]),Z(P[0][1]));for(let p of P.slice(1))g.lineTo(X(p[0]),Z(p[1]));g.closePath()}g.fill('evenodd');
 if(wayfinding){let trace=currentRoute();if(trace?.ok&&(full||guideEnabled)){g.beginPath();g.lineJoin='round';g.lineCap='round';g.strokeStyle='#071b27';g.lineWidth=5;trace.points.forEach(([x,z],i)=>i?g.lineTo(X(x),Z(z)):g.moveTo(X(x),Z(z)));g.stroke();g.strokeStyle='#fece65';g.lineWidth=2.5;g.stroke();}
  wayfinding.targets.forEach((t,i)=>{let [x,z]=t.p;g.beginPath();g.arc(X(x),Z(z),full?5:4,0,TAU);g.fillStyle=i===routeChoice?'#ffe39d':'#b1f1ff';g.fill();g.fillStyle='#071723';g.font='bold 8px sans-serif';g.textAlign='center';g.fillText(t.label[2],X(x),Z(z)+3);g.textAlign='left';if(full){g.fillStyle='#e3eeef';g.font='12px sans-serif';g.fillText(t.label[0],max(5,min(w-83,X(x)-31)),max(14,Z(z)-11));}});
  if(full){let t=wayfinding.targets[routeChoice],status=$('routeStatus');if(status)status.textContent=trace?.ok?(trace.length<1.2?'到達：'+t.label[0]:t.label[0]+' まで約 '+Math.round(trace.length)+' m'):'現在位置から経路を取得できません';}}
 g.save();g.translate(X(player.x),Z(player.z));g.rotate(yaw);g.fillStyle='#7affec';g.beginPath();g.moveTo(0,-8);g.lineTo(5,5);g.lineTo(-5,5);g.closePath();g.fill();g.restore();g.fillStyle='#e3eeef';g.font='10px sans-serif';g.fillText(full?'2017 SCAN  N ↑':'近傍 / 視点方向  N ↑',6,12);
}
async function acquireScan(region){
 if(scanCache.has(region.id))return scanCache.get(region.id);
 let chunks=await Promise.all(region.mesh.chunks.map(name=>fetch('scans/'+name+'?v=1.6').then(r=>{if(!r.ok)throw Error('mesh HTTP '+r.status);return r.arrayBuffer()})));
 let bytes=await new Response(new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),hdr=new DataView(bytes),count=hdr.getUint32(0,true),size=hdr.getUint32(4,true);
 if(count!==region.mesh.count||size!==count*16||8+size>=bytes.byteLength)throw Error('mesh buffer mismatch');
 const image=await createImageBitmap(new Blob([bytes.slice(8+size)],{type:'image/jpeg'}));
 let atlas=tex();gl.bindTexture(gl.TEXTURE_2D,atlas);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);image.close();gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 let vao=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(bytes,8,size),gl.STATIC_DRAW);
 for(const [i,n,t,norm,offset] of [[0,3,gl.SHORT,false,0],[1,2,gl.UNSIGNED_SHORT,true,6],[2,3,gl.BYTE,true,10],[3,1,gl.UNSIGNED_BYTE,false,13]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,t,norm,16,offset)}
 gl.bindVertexArray(null);let item={vao,b,atlas,count,lamps:new Float32Array(24*3),lightCount:0,allLights:region.mesh.lights};scanCache.set(region.id,item);return item;
}
function drawScan(side=1){if(!scanVAO)return;let lights=scanVAO.allLights.map(([x,z])=>({x,z,d:(x-cam[0])**2+(z-cam[2])**2})).sort((a,b)=>a.d-b.d).slice(0,24);scanVAO.lamps.fill(0);scanVAO.lamps.set(lights.flatMap(l=>[l.x,scanActive.mesh.roof-.04,l.z]));scanVAO.lightCount=lights.length;view(scanProgram,side);bind(scanProgram,0,scanVAO.atlas,'scanAtlas');bind(scanProgram,1,side>0?reflection.t:scanVAO.atlas,'reflectionTex');gl.uniform2f(loc(scanProgram,'resolution'),base.w,base.h);gl.uniform1f(loc(scanProgram,'stationZone'),scanActive.id==='platform'?1:0);gl.uniform1f(loc(scanProgram,'roof'),scanActive.mesh.roof);gl.uniform1i(loc(scanProgram,'lightCount'),scanVAO.lightCount);gl.uniform3fv(loc(scanProgram,'lamps[0]'),scanVAO.lamps);gl.bindVertexArray(scanVAO.vao);gl.drawArrays(gl.TRIANGLES,0,scanVAO.count);gl.bindVertexArray(null);}
async function enterScan(region){
 if(scanBusy)return false;
 scanBusy=true;$('scanStatus').textContent='復元メッシュを読み込み中…';$('loading').hidden=false;$('loadingText').textContent=region.title+' を復元中…';document.querySelectorAll('#scanChoices button').forEach(b=>b.disabled=true);
 try{
  let gpu=await acquireScan(region);
  scanActive={...region,headroom:region.mesh.roof-.10};
  nav=prepareNav(region.mesh);scanVAO=gpu;prepareWayfinding(region);loadCyberDecor(region);
  player.x=region.spawn[0];player.z=region.spawn[1];if(!scanWalkable(player.x,player.z)){let safe=false;for(let d=.2;d<5&&!safe;d+=.2)for(let a=0;a<TAU;a+=PI/8){let x=region.spawn[0]+cos(a)*d,z=region.spawn[1]+sin(a)*d;if(scanWalkable(x,z)){player.x=x;player.z=z;safe=true;break}}}player.angle=yaw=region.yaw;pitch=-.035;camDist=2.9;
  velocity=0;keys.clear();sx=sy=0;$('nub').style.transform='none';resetCamera();resetGait();
  if($('scanDialog').open)$('scanDialog').close();
  $('scanStatus').textContent='';$('loading').hidden=true;
  $('area').textContent=region.title;document.body.dataset.scan=region.id;
  document.querySelectorAll('#scanChoices button').forEach(b=>b.classList.toggle('on',b.dataset.region===region.id));
  return true;
 }catch(e){console.error(e);$('scanStatus').textContent='読み込めませんでした。もう一度エリアを選択してください。';$('loadingText').textContent='実測データの読み込みに失敗しました';$('loading').hidden=true;if(!scanActive)$('area').textContent='実測データ未取得';if(!$('scanDialog').open)$('scanDialog').showModal();return false}
 finally{scanBusy=false;document.querySelectorAll('#scanChoices button').forEach(b=>b.disabled=false);}
}
function openScanDialog(){if(!scanBusy)$('scanStatus').textContent='';if(!$('scanDialog').open)$('scanDialog').showModal()}
function initScanUI(){for(let region of MESH_REGIONS){let b=document.createElement('button');b.dataset.region=region.id;b.innerHTML='<b>'+region.title+'</b><small>'+(region.id==='passage'?'約170m · ':'')+region.mesh.pillars+' 柱・構造物 · '+Math.round(region.mesh.bytes/1024)+' KB</small>';b.onclick=()=>enterScan(region);$('scanChoices').append(b)}$('scanOpen').onclick=openScanDialog;$('scanClose').onclick=()=>$('scanDialog').close()}
