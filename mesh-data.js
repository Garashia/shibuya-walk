'use strict';
// Planar mesh reconstructed from 3D City Experience Lab colored laser samples.
// Measured RGB texture projection and inferred closure surfaces.
let scanActive=null,scanMask=null,scanVAO=null,scanBusy=false;
const scanCache=new Map();
const scanProgram=program(common+`
layout(location=0)in vec3 p;layout(location=1)in vec2 atlasUV;layout(location=2)in vec3 n;layout(location=3)in float material;
out vec3 wp;out vec2 st;out vec3 normal;out float dep;flat out int mat;
void main(){
 wp=p*.01;st=atlasUV;normal=n;mat=int(material+.5);vec3 d=wp-eye;dep=dot(d,L);
 gl_Position=vec4(vec2(dot(d,R),dot(d,U))*scale,1.0018*dep-.51,dep);
}`,common+`
in vec3 wp;in vec2 st;in vec3 normal;in float dep;flat in int mat;out vec4 frag;
uniform sampler2D scanAtlas;uniform int lightCount;uniform vec3 lamps[24];uniform float roof;
float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float seam(float x,float scale,float thickness){float v=abs(fract(x/scale+.5)-.5)*scale;return 1.-smoothstep(thickness,thickness+max(.002,fwidth(x)),v);}
void main(){
 if(mat==5){frag=vec4(1.,.97,.87,.86);return;}
 if(mat==4){frag=vec4(.33,.36,.36,0.);return;}
 vec3 t=texture(scanAtlas,st).rgb,n=normalize(normal),V=normalize(eye-wp);
 // orient each face toward interior/camera, useful for columns and projected walls
 if(dot(n,V)<0.)n=-n;
 // The source RGB includes baked lighting and scan shadows. Compress broad
 // tonal variation before adding our new lighting; preserve vivid measured markings.
 float saturation=max(t.r,max(t.g,t.b))-min(t.r,min(t.g,t.b));
 if(mat==1)t=mix(t,vec3(.69,.71,.70),.69);
 else if(mat==0)t=mix(t,vec3(.48,.50,.49),.18*(1.-smoothstep(.06,.22,saturation)));
 else t=mix(t,vec3(.68,.70,.69),.24*(1.-smoothstep(.06,.22,saturation)));
 vec3 base=pow(max(t,vec3(.018)),vec3(1.55));
 float rough=.54,metal=0.,s=0.;
 vec2 planar=wp.xz;
 if(mat==0){rough=.42;s=max(seam(wp.x,.45,.006),seam(wp.z,.45,.006));base*=1.-.16*s;
   float yellow=smoothstep(.04,.21,t.r-t.b)*smoothstep(.025,.13,t.g-t.b);rough=mix(rough,.76,yellow);
   float bumps=pow(max(0.,1.-length(fract(wp.xz/.048)-.5)*2.),2.);
   base*=1.+yellow*.17*bumps;
 }else if(mat==1){rough=.76;s=max(seam(wp.x,.60,.004),seam(wp.z,1.20,.004));base=mix(base,base*.75,s*.45);
 }else{float along=abs(n.x)>.7?wp.z:wp.x;rough=mat==3?.40:.55;metal=mat==3?.10:.035;
   s=max(seam(along,.62,.007),seam(wp.y,.60,.005));base*=1.-s*.13;
   float skirt=1.-smoothstep(.12,.15,wp.y);base=mix(base,vec3(.12,.14,.15),skirt*.76);rough=mix(rough,.38,skirt);metal=mix(metal,.42,skirt);
 }
 float texgrain=grain(floor((planar+wp.y)*190.))-.5;base*=1.+texgrain*.045;
 vec3 ambient=base*(mat==1?.97:.75);vec3 light=vec3(0.),nearest=vec3(0.,roof,0.);float best=1e6;
 for(int i=0;i<24;i++){if(i>=lightCount)break;vec3 D=lamps[i]-wp;float d2=dot(D,D);if(d2<best){best=d2;nearest=lamps[i];}
   float nd=max(.0,dot(n,normalize(D)));float attenuation=1./(1.+d2*.28);
   light+=base*vec3(1.,.96,.87)*nd*attenuation*.45;
 }
 vec3 L=normalize(nearest-wp),H=normalize(L+V);
 float NoL=max(.0,dot(n,L)),NoV=max(.08,dot(n,V)),NoH=max(.0,dot(n,H)),VoH=max(0.,dot(V,H));
 float a2=pow(rough,4.),den=NoH*NoH*(a2-1.)+1.;float D=a2/(3.14159*den*den+.0001);
 vec3 F0=mix(vec3(.04),base,metal),F=F0+(1.-F0)*pow(1.-VoH,5.);
 float k=pow(rough+1.,2.)/8.;float G=NoL/(NoL*(1.-k)+k)*NoV/(NoV*(1.-k)+k);
 vec3 spec=D*G*F/(4.*NoL*NoV+.003)*NoL/(1.+best*.12)*.48;
 // Contact darkening at floor-wall and wall-ceiling joins; smooth scan-based irradiance.
 float ao=mat>=2?mix(.73,1.,smoothstep(.0,.32,wp.y))*mix(.84,1.,smoothstep(.0,.20,roof-wp.y)):1.;
 vec3 c=pow(clamp((ambient+light+spec)*ao,vec3(.0),vec3(1.4)),vec3(.66));
 c=mix(c,vec3(.43,.47,.48),min(.26,1.-exp(-.00030*dep*dep)));
 frag=vec4(c,0.);
}`);
function scanCell(x,z){let g=scanActive?.grid;if(!g)return 0;let i=floor((x-g.x0)/g.cell),j=floor((z-g.z0)/g.cell);return i>=0&&i<g.w&&j>=0&&j<g.h?scanMask[j*g.w+i]:0}
function scanWalkable(x,z){return !!scanCell(x,z)}
function scanCollision(p,r){if(p[1]<.1||p[1]>scanActive.headroom)return true;for(let [dx,dz] of [[0,0],[r,0],[-r,0],[0,r],[0,-r]])if(!scanCell(p[0]+dx,p[2]+dz))return true;return false}
function scanMap(cv){let g=cv.getContext('2d'),w=cv.width,h=cv.height,data=scanActive.grid,scale=min((w-12)/(data.w*data.cell),(h-12)/(data.h*data.cell)),X=x=>w/2+x*scale,Z=z=>h/2+z*scale;g.fillStyle='#0b151d';g.fillRect(0,0,w,h);g.fillStyle='#73999d';for(let j=0;j<data.h;j++)for(let i=0;i<data.w;i++)if(scanMask[j*data.w+i])g.fillRect(X(data.x0+i*data.cell),Z(data.z0+j*data.cell),data.cell*scale+.25,data.cell*scale+.25);g.save();g.translate(X(player.x),Z(player.z));g.rotate(player.angle);g.fillStyle='#7affec';g.beginPath();g.moveTo(0,-7);g.lineTo(5,5);g.lineTo(-5,5);g.closePath();g.fill();g.restore();g.fillStyle='#e3eeef';g.font='10px sans-serif';g.fillText('2017 SCAN  N ↑',6,12)}
async function acquireScan(region){
 if(scanCache.has(region.id))return scanCache.get(region.id);
 let chunks=await Promise.all(region.mesh.chunks.map(name=>fetch('scans/'+name+'?v=1.5').then(r=>{if(!r.ok)throw Error('mesh HTTP '+r.status);return r.arrayBuffer()})));
 let bytes=await new Response(new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),hdr=new DataView(bytes),count=hdr.getUint32(0,true),size=hdr.getUint32(4,true);
 if(count!==region.mesh.count||size!==count*16||8+size>=bytes.byteLength)throw Error('mesh buffer mismatch');
 const image=await createImageBitmap(new Blob([bytes.slice(8+size)],{type:'image/jpeg'}));
 let atlas=tex();gl.bindTexture(gl.TEXTURE_2D,atlas);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);image.close();gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 let vao=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(bytes,8,size),gl.STATIC_DRAW);
 for(const [i,n,t,norm,offset] of [[0,3,gl.SHORT,false,0],[1,2,gl.UNSIGNED_SHORT,true,6],[2,3,gl.BYTE,true,10],[3,1,gl.UNSIGNED_BYTE,false,13]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,t,norm,16,offset)}
 gl.bindVertexArray(null);let lamps=region.mesh.lights.slice(0,24).flatMap(([x,z])=>[x,region.mesh.roof-.04,z]);let packed=new Float32Array(24*3);packed.set(lamps);let item={vao,b,atlas,count,lamps:packed,lightCount:lamps.length/3};scanCache.set(region.id,item);return item;
}
function drawScan(){if(!scanVAO)return;view(scanProgram,1);bind(scanProgram,0,scanVAO.atlas,'scanAtlas');gl.uniform1f(loc(scanProgram,'roof'),scanActive.mesh.roof);gl.uniform1i(loc(scanProgram,'lightCount'),scanVAO.lightCount);gl.uniform3fv(loc(scanProgram,'lamps[0]'),scanVAO.lamps);gl.bindVertexArray(scanVAO.vao);gl.drawArrays(gl.TRIANGLES,0,scanVAO.count);gl.bindVertexArray(null);}
async function enterScan(region){
 if(scanBusy)return false;
 scanBusy=true;$('scanStatus').textContent='復元メッシュを読み込み中…';$('loading').hidden=false;$('loadingText').textContent=region.title+' を復元中…';document.querySelectorAll('#scanChoices button').forEach(b=>b.disabled=true);
 try{
  let gpu=await acquireScan(region);
  scanActive={...region,headroom:region.mesh.roof-.10};
  scanMask=Uint8Array.from(atob(region.grid.mask),s=>s.charCodeAt(0));scanVAO=gpu;
  player.x=region.spawn[0];player.z=region.spawn[1];player.angle=yaw=region.yaw;pitch=-.035;camDist=2.9;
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
function initScanUI(){for(let region of MESH_REGIONS){let b=document.createElement('button');b.dataset.region=region.id;b.innerHTML='<b>'+region.title+'</b><small>'+region.mesh.pillars+' 柱・構造物 · '+Math.round(region.mesh.bytes/1024)+' KB</small>';b.onclick=()=>enterScan(region);$('scanChoices').append(b)}$('scanOpen').onclick=openScanDialog;$('scanClose').onclick=()=>$('scanDialog').close()}
