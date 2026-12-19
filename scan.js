'use strict';
// Actual colored laser point data, sampled and cropped from 3D City Experience Lab.
// Separate from the fictional modeled station; coordinates have been translated and quantized.
let scanActive=null,scanMask=null,scanVAO=null,scanBuffer=null,scanReturn=null,scanBusy=false;
const scanCache=new Map();
const scanProgram=program(common+`
layout(location=0)in vec3 p;layout(location=1)in vec3 rgb;layout(location=2)in float plane;
uniform float pointDiameter;
out vec3 pointColor;out float dep;
void main(){
 vec2 corners[6]=vec2[6](vec2(-1.,-1.),vec2(1.,-1.),vec2(-1.,1.),vec2(-1.,1.),vec2(1.,-1.),vec2(1.,1.));
 vec2 q=corners[gl_VertexID]*pointDiameter*.5;
 vec3 off=plane<.5?vec3(0.,q.x,q.y):plane<1.5?vec3(q.x,0.,q.y):vec3(q.x,q.y,0.);
 vec3 d=p*.01+off-eye;dep=dot(d,L);
 gl_Position=vec4(vec2(dot(d,R),dot(d,U))*scale,1.0018*dep-.51,dep);
 pointColor=rgb;
}
`,common+`
in vec3 pointColor;in float dep;out vec4 frag;
void main(){
 vec3 c=pow(max(pointColor,vec3(.018)),vec3(.85))*.92+vec3(.023,.030,.032);
 float fog=1.-exp(-.0012*dep*dep);c=mix(c,vec3(.07,.10,.13),min(.80,fog));
 frag=vec4(c,0.);
}
`);
// Estimate dominant surface orientation from nearby measured samples; no synthetic geometry.
function scanPlanes(p){let n=p.length/3,g=new Map(),q=new Int16Array(p.length),code=(x,y,z)=>((x+512)*128+y+64)*1024+z+512;for(let i=0;i<n;i++){let x=q[3*i]=floor(p[3*i]/15),y=q[3*i+1]=floor(p[3*i+1]/15),z=q[3*i+2]=floor(p[3*i+2]/15);g.set(code(x,y,z),i)}let out=new Uint8Array(n);for(let i=0;i<n;i++){let x=q[i*3],y=q[i*3+1],z=q[i*3+2],a=0,b=0,c=0,aa=0,bb=0,cc=0,N=0;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){let j=g.get(code(x+dx,y+dy,z+dz));if(j===undefined)continue;let X=p[j*3]-p[i*3],Y=p[j*3+1]-p[i*3+1],Z=p[j*3+2]-p[i*3+2];a+=X;b+=Y;c+=Z;aa+=X*X;bb+=Y*Y;cc+=Z*Z;N++}let A=aa-a*a/N,B=bb-b*b/N,C=cc-c*c/N;out[i]=N<4?(p[i*3+1]<22||p[i*3+1]>230?1:2):B<=A&&B<=C?1:A<C?0:2}return out}
function scanCell(x,z){let g=scanActive?.grid;if(!g)return 0;let i=floor((x-g.x0)/g.cell),j=floor((z-g.z0)/g.cell);return i>=0&&i<g.w&&j>=0&&j<g.h?scanMask[j*g.w+i]:0}
function scanWalkable(x,z){return !!scanCell(x,z)}
function scanCollision(p,r){if(p[1]<.1||p[1]>scanActive.headroom)return true;for(let [dx,dz] of [[0,0],[r,0],[-r,0],[0,r],[0,-r]])if(!scanCell(p[0]+dx,p[2]+dz))return true;return false}
function scanMap(cv){let g=cv.getContext('2d'),w=cv.width,h=cv.height,data=scanActive.grid,scale=min((w-12)/(data.w*data.cell),(h-12)/(data.h*data.cell)),X=x=>w/2+x*scale,Z=z=>h/2+z*scale;g.fillStyle='#0b151d';g.fillRect(0,0,w,h);g.fillStyle='#73999d';for(let j=0;j<data.h;j++)for(let i=0;i<data.w;i++)if(scanMask[j*data.w+i])g.fillRect(X(data.x0+i*data.cell),Z(data.z0+j*data.cell),data.cell*scale+.25,data.cell*scale+.25);g.save();g.translate(X(player.x),Z(player.z));g.rotate(player.angle);g.fillStyle='#7affec';g.beginPath();g.moveTo(0,-7);g.lineTo(5,5);g.lineTo(-5,5);g.closePath();g.fill();g.restore();g.fillStyle='#e3eeef';g.font='10px sans-serif';g.fillText('2017 SCAN  N ↑',6,12)}
async function acquireScan(region){if(scanCache.has(region.id))return scanCache.get(region.id);let chunks=await Promise.all(region.chunks.map(name=>fetch('scans/'+name+'?v=1.3').then(r=>{if(!r.ok)throw Error('scan data HTTP '+r.status);return r.arrayBuffer()})));let stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip')),raw=await new Response(stream).arrayBuffer();if(raw.byteLength!==region.count*9)throw Error('scan length mismatch');let src=new DataView(raw),positions=new Int16Array(region.count*3),colors=new Uint8Array(region.count*3);for(let i=0;i<region.count;i++){let k=i*9;for(let j=0;j<3;j++){positions[i*3+j]=src.getInt16(k+j*2,true);colors[i*3+j]=src.getUint8(k+6+j)}}let vao=gl.createVertexArray();gl.bindVertexArray(vao);let pos=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,pos);gl.bufferData(gl.ARRAY_BUFFER,positions,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,false,0,0);gl.vertexAttribDivisor(0,1);let color=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,color);gl.bufferData(gl.ARRAY_BUFFER,colors,gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.UNSIGNED_BYTE,true,0,0);gl.vertexAttribDivisor(1,1);let plane=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,plane);gl.bufferData(gl.ARRAY_BUFFER,scanPlanes(positions),gl.STATIC_DRAW);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.UNSIGNED_BYTE,false,0,0);gl.vertexAttribDivisor(2,1);gl.bindVertexArray(null);let a={vao,pos,color,plane,count:region.count};scanCache.set(region.id,a);return a}
function drawScan(){if(!scanVAO)return;view(scanProgram,1);gl.uniform1f(loc(scanProgram,'pointDiameter'),.22);gl.bindVertexArray(scanVAO.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,6,scanVAO.count);gl.bindVertexArray(null);}
async function enterScan(region){if(scanBusy)return;scanBusy=true;$('scanStatus').textContent='実測点群を読み込み中…';document.querySelectorAll('#scanChoices button').forEach(b=>b.disabled=true);
 try{let gpu=await acquireScan(region);if(!scanActive)scanReturn={floorId,x:player.x,z:player.z,yaw,pitch,first,camDist,angle:player.angle};scanActive={...region,headroom:region.id==='passage'?2.24:2.85};scanMask=Uint8Array.from(atob(region.grid.mask),s=>s.charCodeAt(0));scanVAO=gpu;floorId=99;player.x=region.spawn[0];player.z=region.spawn[1];player.angle=yaw=region.yaw;pitch=-.035;first=false;camDist=2.9;velocity=0;keys.clear();sx=sy=0;resetCamera();resetGait();$('scanDialog').close();$('mapOpen').querySelector('small').textContent='実測範囲';$('scanOpen').classList.add('on');$('scanStatus').textContent='';notice('実測モード · '+region.title);}catch(e){console.error(e);$('scanStatus').textContent='データ読み込みに失敗しました。元の散歩モードは利用できます。';}finally{scanBusy=false;document.querySelectorAll('#scanChoices button').forEach(b=>b.disabled=false);}}
function leaveScan(){if(!scanActive){$('scanDialog').close();return}let b=scanReturn;scanActive=null;scanVAO=null;scanMask=null;floorId=b.floorId;player.x=b.x;player.z=b.z;player.angle=b.angle;yaw=b.yaw;pitch=b.pitch;first=b.first;camDist=b.camDist;resetGait();resetCamera();velocity=0;scanReturn=null;$('scanDialog').close();$('mapOpen').querySelector('small').textContent='構内図 ▾';$('scanOpen').classList.remove('on');notice('造形版の散歩に戻りました');}
function openScanDialog(){$('scanStatus').textContent='';$('scanBack').hidden=!scanActive;$('scanDialog').showModal()}
function initScanUI(){for(let region of SCAN_REGIONS){let b=document.createElement('button');b.innerHTML='<b>'+region.title+'</b><small>'+region.count.toLocaleString('ja-JP')+'点 · '+Math.round(region.compressed/1024)+' KB</small>';b.onclick=()=>enterScan(region);$('scanChoices').append(b)}$('scanOpen').onclick=openScanDialog;$('scanClose').onclick=()=>$('scanDialog').close();$('scanBack').onclick=leaveScan}
