'use strict';
// Original fictional station signage attached to measured boundary polygons.
// Decoration lies flush against the mesh or above the player head; no new hidden obstacles.
const cyberSignProgram=program(common+`
layout(location=0)in vec3 p;layout(location=1)in vec2 uv;layout(location=2)in vec3 N;
out vec2 st;out vec3 wp;out vec3 normal;out float dep;
void main(){wp=p;st=uv;normal=N;vec3 d=vec3(p.x,p.y*mirror,p.z)-eye;dep=dot(d,L);gl_Position=vec4(vec2(dot(d,R),dot(d,U))*scale,1.0018*dep-.51,dep);}
`,common+`
uniform sampler2D signage;in vec2 st;in vec3 wp;in vec3 normal;in float dep;out vec4 frag;
void main(){if(dot(normal,vec3(eye.x,eye.y*mirror,eye.z)-wp)<0.)discard;vec3 c=texture(signage,st).rgb;
float emit=smoothstep(.17,.69,max(c.r,max(c.g,c.b)))*.73;float fog=min(.3,1.-exp(-.00023*dep*dep));c=mix(c,vec3(.036,.071,.096),fog);frag=vec4(c,emit);}
`);
let signAtlas=null,cyberSigns=null;const signCache=new Map();
// Static advertising/system panels contain no directional arrows or fictitious exits.
// Route panels occupy a second set of atlas cells and are placed by verifiedSign only.
const SIGN_D=[['雨都交通','RAINWARD TRANSIT','2089','▥','#5ce8ff'],['都市交通網','METRO GRID','DATA','◈','#ff5cb9'],['夜間急行','NIGHT SERVICE','2089','◉','#ffb157'],['環境監視','AIR / SYSTEM','OK','▥','#74e9ec'],['都市回廊','CITY WALK','2089','◇','#c7a3ff'],['記憶端末','MEMORY TERMINAL','SYNC','◈','#ee77bc'],['電脳珈琲','NEURAL COFFEE','24H','◉','#fcb75a'],['月光通信','LUNAR SIGNAL','03:42','◐','#58ddff'],['雨都交通','RAINWARD TRANSIT','METRO','◇','#54e6f5'],['環境監視','AIR / SYSTEM','OK','▥','#70f0c2'],['深層都市','DEEP CITY','2089','◈','#dc89ff'],['光学研究所','OPTIC LAB','NEXUS','◇','#6ab7ff'],['雨都交通','RAINWARD TRANSIT','2089','▥','#77d6ff'],['都市情報','CITY INFORMATION','DATA','◈','#ffbc70'],['夜の街','CITY AFTER DARK','2089','◐','#ff87c1'],['都市回廊','CITY WALK','2089','◇','#72e9dd']];
const ROUTE_LABELS=[['西側到達点','WEST END','W','#54e6f5'],['東側到達点','EAST END','E','#ffb157'],['北側到達点','NORTH END','N','#b3e9ff'],['南側到達点','SOUTH END','S','#ff83d1']];
for(let l of ROUTE_LABELS)for(let arrow of ['←','→','↑'])SIGN_D.push([l[0],l[1],l[2],arrow,l[3]]);
// Two sets of endpoint markers without arrows, mounted at navigable destination points.
for(let l of ROUTE_LABELS)SIGN_D.push([l[0],l[1],'HERE','●',l[3]]);
function buildSignAtlas(){
 let cv=document.createElement('canvas');cv.width=2048;cv.height=2048;let g=cv.getContext('2d');
 for(let i=0;i<SIGN_D.length;i++){
  const [jp,en,tag,arrow,col]=SIGN_D[i];let X=i%4*512,Y=floor(i/4)*256;g.save();g.translate(X,Y);
  g.fillStyle='#0a1018';g.fillRect(0,0,512,256);g.fillStyle='#172732';g.fillRect(7,7,498,242);g.fillStyle='#09131c';g.fillRect(13,13,486,230);
  g.strokeStyle=col;g.lineWidth=3;g.strokeRect(14,14,484,228);g.fillStyle=col;g.fillRect(15,15,8,226);g.fillRect(24,15,473,5);
  // Different original artwork families: transport guidance, commercial posters, system terminals.
  if([5,6,7,11,14].includes(i)){
   let grad=g.createLinearGradient(25,25,465,245);grad.addColorStop(0,'#111929');grad.addColorStop(.48,col);grad.addColorStop(1,'#070b19');g.fillStyle=grad;g.fillRect(24,24,464,211);
   g.fillStyle='#071019d9';g.fillRect(24,24,241,211);
   g.fillStyle=col;g.font='800 19px system-ui';g.fillText('RAINWARD / 2089',38,53);
   g.fillStyle='#f2f5f2';g.font='900 55px system-ui';g.fillText(jp,37,119,225);
   g.fillStyle=col;g.font='700 21px system-ui';g.fillText(en,38,157,220);
   g.fillStyle='#f2f2f7';g.font='bold 24px monospace';g.fillText(tag,38,204);
   g.save();g.translate(383,127);
   if(i===6){
    g.strokeStyle='#fff2c4';g.lineWidth=5;g.beginPath();g.roundRect(-57,-39,94,79,15);g.stroke();g.beginPath();g.arc(41,-6,18,-PI/2,PI/2);g.stroke();for(let k of [-29,-7,15]){g.beginPath();g.moveTo(k,-49);g.bezierCurveTo(k+14,-65,k-9,-75,k+5,-89);g.stroke()}g.beginPath();g.ellipse(-8,52,72,10,0,0,TAU);g.stroke()
   }else if(i===7){
    g.fillStyle='#c4f9ff';g.beginPath();g.arc(0,0,65,0,TAU);g.fill();g.fillStyle='#10212c';g.beginPath();g.arc(24,-14,59,0,TAU);g.fill();g.strokeStyle=col;for(let k=0;k<3;k++){g.beginPath();g.ellipse(0,0,77+k*9,34+k*9,-.32,0,TAU);g.stroke()}
   }else if(i===14){
    for(let k=0;k<14;k++){let h=33+(k*27%96);g.fillStyle=k%3===0?'#203452':'#0a1427';g.fillRect(-84+k*12,91-h,10,h);g.fillStyle=col;for(let j=0;j<h-12;j+=11)g.fillRect(-82+k*12,86-h+j,3,5)}g.strokeStyle='#fff';g.beginPath();g.arc(12,-33,37,0,TAU);g.stroke()
   }else{
    for(let k=0;k<9;k++){g.strokeStyle=k%2?'#021922':'#f3ffff';g.lineWidth=2;g.beginPath();g.ellipse(0,0,75-k*7,75-k*7,0,k*.47,k*.47+PI*1.42);g.stroke();}g.fillStyle='#edfaff';g.beginPath();g.arc(0,0,17,0,TAU);g.fill();for(let k=0;k<8;k++){let a=k*TAU/8;g.strokeStyle=col;g.beginPath();g.moveTo(cos(a)*19,sin(a)*19);g.lineTo(cos(a)*72,sin(a)*72);g.stroke()}
   }
   g.restore();
  }else{
   g.fillStyle=col;g.font='bold 19px system-ui';g.fillText(i>=16?'WALK NAVIGATION':'RAINWARD TRANSIT',33,49);
   g.fillStyle='#eafcfc';g.font='900 67px system-ui';g.fillText(jp,31,130,361);
   g.fillStyle=col;g.font='700 26px system-ui';g.fillText(en,33,171,345);
   g.fillStyle='#233b49';g.fillRect(32,187,345,36);g.fillStyle=col;g.font='bold 24px monospace';g.fillText(tag,43,213);
   if(i<16){g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.moveTo(182,204);g.lineTo(348,204);g.stroke();for(let k=190;k<=340;k+=50){g.beginPath();g.arc(k,204,5,0,TAU);g.fill();}}else{g.font='600 17px system-ui';g.fillText(i>=28?'ARRIVAL POINT':'VERIFIED ROUTE',130,212);}
   g.fillStyle=col;g.font='bold 100px system-ui';g.textAlign='center';g.fillText(arrow,438,154);g.textAlign='left';
  }
  g.restore();
 }
 signAtlas=tex();gl.bindTexture(gl.TEXTURE_2D,signAtlas);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
}
function loadCyberDecor(region){
 if(signCache.has(region.id)){cyberSigns=signCache.get(region.id);return}
 if(!signAtlas)buildSignAtlas();let data=[],loop=region.mesh.outline,roof=region.mesh.roof,nSigns=0,verified=[],arrivals=[];
 function sign(x,y,z,dx,dz,nx,nz,w,h,id,overhead=false,routeAllowed=false){
  if(routeAllowed){const proof=verifiedSign(x,z,dx,dz,nx,nz,overhead);if(proof){let label=(region.id==='passage'?0:2)+proof.target;id=16+label*3+proof.arrow;verified.push({...proof,id,x,z,dx,dz,nx,nz,overhead});}}
  let u=(id%4*512+3)/2048,v=(floor(id/4)*256+3)/2048,du=506/2048,dv=250/2048;
  let ps=[[x-dx*w/2,y-h/2,z-dz*w/2],[x+dx*w/2,y-h/2,z+dz*w/2],[x+dx*w/2,y+h/2,z+dz*w/2],[x-dx*w/2,y+h/2,z-dz*w/2]],uv=[[u,v+dv],[u+du,v+dv],[u+du,v],[u,v]];
  for(let k of [0,1,2,0,2,3])data.push(...ps[k],...uv[k],nx,0,nz);nSigns++;
 }
 function area(P){return P.reduce((sum,p,i)=>sum+p[0]*P[(i+1)%P.length][1]-p[1]*P[(i+1)%P.length][0],0)}
 const winding=area(loop)>0?1:-1;
 let last=[];
 // Wall panels: selected measured boundary segments, no freely floating advertisements.
 for(let i=0;i<loop.length;i++){
  let a=loop[i],b=loop[(i+1)%loop.length],dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz);if(l<1.75)continue;dx/=l;dz/=l;let nx=-dz*winding,nz=dx*winding;
  let count=max(1,floor(l/6.8));for(let j=0;j<count;j++){
   let t=(j+.5)/count,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;
   if(last.some(p=>hypot(p[0]-x,p[1]-z)<4.1))continue;
   let w=min(l/count-.14,3.2),h=min(1.35,w*.47);let id=(i*7+j*3)%16;
   if(winding<0){sign(x+nx*.028,1.52,z+nz*.028,-dx,-dz,nx,nz,w,h,id,false,i%3!==0)}else sign(x+nx*.028,1.52,z+nz*.028,dx,dz,nx,nz,w,h,id,false,i%3!==0);
   last.push([x,z]);
  }
 }
 // Pillar-mounted service info on the longest measured face.
 for(let i=0;i<region.mesh.obstacles.length;i++){let P=region.mesh.obstacles[i];if(i%2===1)continue;let side=area(P)>0?-1:1,best=-1,pair=null;
  for(let j=0;j<P.length;j++){let a=P[j],b=P[(j+1)%P.length],l=hypot(b[0]-a[0],b[1]-a[1]);if(l>best){best=l;pair=[a,b]}}
  if(best<.39)continue;let [a,b]=pair,dx=(b[0]-a[0])/best,dz=(b[1]-a[1])/best,nx=-dz*side,nz=dx*side;
  sign((a[0]+b[0])*.5+nx*.026,1.61,(a[1]+b[1])*.5+nz*.026,dx*side,dz*side,nx,nz,min(best*.88,1.6),min(.75,best*.54),(i+5)%16)
 }
 // Suspended corridor guidance at head-clearance height, oriented toward both travel directions.
 let [x0,x1,z0,z1]=nav.bounds[0],longX=region.id==='passage',span=longX?x1-x0:z1-z0;
 for(let d=7;d<span-4;d+=13.5){
  let axis=(longX?x0:z0)+d,otherLo=longX?z0:x0,otherHi=longX?z1:x1,mid=(otherLo+otherHi)*.5,found=null;
  for(let off=0;off<(otherHi-otherLo)/2&&!found;off+=.5)for(let dir of [-1,1]){let a=mid+off*dir,x=longX?axis:a,z=longX?a:axis;if(walkableRadius(x,z,1.8)){found=[x,z];break}}
  if(!found)continue;let [x,z]=found,y=roof-.27,h=.49,w=3.15,id=(floor(d/13.5)*4+(longX?0:10))%16;
  if(longX){sign(x-.018,y,z,0,1,-1,0,w,h,id,true,true);sign(x+.018,y,z,0,-1,1,0,w,h,(id+8)%16,true,true)}
  else{sign(x,y,z-.018,-1,0,0,-1,w,h,id,true,true);sign(x,y,z+.018,1,0,0,1,w,h,(id+8)%16,true,true)}
 }
 // Each endpoint has a small overhead marker centered on the actual reachable node.
 for(let k=0;k<wayfinding.targets.length;k++){
  let t=wayfinding.targets[k],[x,z]=t.p,y=roof-.26,id=28+(region.id==='passage'?0:2)+k;
  if(longX){sign(x,y,z,0,1,-1,0,1.8,.43,id);sign(x+.025,y,z,0,-1,1,0,1.8,.43,id)}
  else{sign(x,y,z,-1,0,0,-1,1.8,.43,id);sign(x,y,z+.025,1,0,0,1,1.8,.43,id)}
  arrivals.push({id,p:t.p});
 }
 let vao=gl.createVertexArray(),buffer=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 for(let [i,n,o] of [[0,3,0],[1,2,12],[2,3,20]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,o)}gl.bindVertexArray(null);
 cyberSigns={vao,buffer,count:data.length/8,nSigns,verified,arrivals};signCache.set(region.id,cyberSigns);
}
function drawCyberDecor(side){if(!cyberSigns)return;view(cyberSignProgram,side);bind(cyberSignProgram,0,signAtlas,'signage');gl.bindVertexArray(cyberSigns.vao);gl.drawArrays(gl.TRIANGLES,0,cyberSigns.count);gl.bindVertexArray(null)}
