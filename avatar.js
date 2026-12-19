'use strict';
// CC0 VRoid Project Vita model; original rendering/retargeting integration.
let avatarReady=false,avatarError=false,avatarMeshes=[],avatarMaterials=[],avatarBind,avatarBoneTex;
const avatarScale=1.07,AV=VITA_META;
const avProgram=program(common+`
layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNormal;layout(location=2)in vec2 aUV;
layout(location=3)in vec4 aJoints;layout(location=4)in vec4 aWeights;
layout(location=5)in vec3 aBlink;layout(location=6)in vec3 aTalk;
uniform sampler2D bones;uniform vec2 expression;uniform vec4 actor;uniform float bodyScale;uniform vec3 knock;
out vec2 st;out vec3 nrm;out vec3 wp;out float dep;
mat4 joint(int j){return mat4(texelFetch(bones,ivec2(0,j),0),texelFetch(bones,ivec2(1,j),0),texelFetch(bones,ivec2(2,j),0),texelFetch(bones,ivec2(3,j),0));}
void main(){
 vec4 weights=aWeights/max(.001,dot(aWeights,vec4(1.)));
 mat4 skin=joint(int(aJoints.x))*weights.x+joint(int(aJoints.y))*weights.y+joint(int(aJoints.z))*weights.z+joint(int(aJoints.w))*weights.w;
 vec3 local=(skin*vec4((aPos+aBlink*expression.x+aTalk*expression.y)/16000.,1.)).xyz*bodyScale;
 float c=cos(actor.w),s=sin(actor.w);
 float cr=cos(knock.y),sr=sin(knock.y),cp=cos(knock.z),sp=sin(knock.z);
 mat3 turn=mat3(cr,sr,0.,-sr,cr,0.,0.,0.,1.);
 mat3 pitch=mat3(1.,0.,0.,0.,cp,sp,0.,-sp,cp);
 local=turn*pitch*(local-vec3(0.,.82,0.))+vec3(0.,.82*abs(cr),0.);local.y+=knock.x;
 wp=actor.xyz+vec3(c*local.x-s*local.z,local.y,s*local.x+c*local.z);
 vec3 n=turn*pitch*mat3(skin)*aNormal;nrm=normalize(vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z));st=aUV;
 vec3 d=vec3(wp.x,wp.y*mirror,wp.z)-eye;dep=dot(d,L);gl_Position=vec4(vec2(dot(d,R),dot(d,U))*scale,1.0018*dep-.51,dep);
}`,common+`
in vec2 st;in vec3 nrm;in vec3 wp;in float dep;out vec4 frag;
uniform sampler2D albedo;uniform vec4 baseCol,shadeCol;uniform float cutoff,kind;
void main(){
 vec4 t=texture(albedo,st)*baseCol;if(t.a<cutoff)discard;
 vec3 n=normalize(nrm),v=normalize(eye*vec3(1.,mirror,1.)-wp);
 // Artist-tunable soft toon bands and environmental rim lighting.
 float d=dot(n,normalize(vec3(-.33,.65,-.56)));
 float lit=smoothstep(-.32,.17,d),high=smoothstep(.27,.72,d);
 vec3 shadow=t.rgb*mix(vec3(.56,.64,.77),shadeCol.rgb,.24);
 vec3 c=mix(shadow,t.rgb*.83,lit);c=mix(c,t.rgb*.98,high);
 if(kind>0.5&&kind<1.5)c=t.rgb*(.91+.07*lit); // iris/linework
 float rim=pow(1.-max(0.,dot(v,n)),3.);
 c+=vec3(.06,.19,.25)*rim*(kind>1.5?.55:.20);
 float zone=exp(-dot(wp-vec3(-7.,3.,wp.z),wp-vec3(-7.,3.,wp.z))*.055);
 c+=t.rgb*vec3(.12,.025,.012)*zone;
 float fog=1.-exp(-(.000079*dep*dep+.0028*max(dep-6.,0.)));
 c=c*vec3(.87,.91,.97);
 c=mix(c,fogTint*.77,min(.963,fog));
 frag=vec4(c,0.);
}`);
function avBytes(buf,range,Type){return new Type(buf,range[0],range[1]/Type.BYTES_PER_ELEMENT)}
async function loadAvatar(){
 try{
  const chunks=await Promise.all(Array.from({length:AV.chunks},(_,i)=>fetch('vita-'+i+'.bin?v=7.0.0').then(r=>{if(!r.ok)throw Error('model asset '+r.status);return r.arrayBuffer()})));
  const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip')),buf=await new Response(stream).arrayBuffer();
  avatarBind=avBytes(buf,AV.bind,Float32Array);
  avatarBoneTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,avatarBoneTex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,4,AV.joints.length,0,gl.RGBA,gl.FLOAT,null);
  for(let m of AV.meshes){
   const vao=gl.createVertexArray();gl.bindVertexArray(vao);
   const attr=(i,range,Type,count,type,normalize=false)=>{
    if(!range){gl.disableVertexAttribArray(i);gl.vertexAttrib3f(i,0,0,0);return}
    let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,avBytes(buf,range,Type),gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,count,type,normalize,0,0)
   };
   attr(0,m.pos,Int16Array,3,gl.SHORT);attr(1,m.norm,Int8Array,3,gl.BYTE,true);attr(2,m.uv,Uint16Array,2,gl.UNSIGNED_SHORT,true);attr(3,m.j,Uint8Array,4,gl.UNSIGNED_BYTE);attr(4,m.w,Uint8Array,4,gl.UNSIGNED_BYTE,true);attr(5,m.blink,Int16Array,3,gl.SHORT);attr(6,m.talk,Int16Array,3,gl.SHORT);
   let parts=m.parts.map(part=>{let b=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,avBytes(buf,part.idx,Uint16Array),gl.STATIC_DRAW);return {...part,b}});
   avatarMeshes.push({vao,parts});gl.bindVertexArray(null)
  }
  // Decode in parallel; GPU buffers are independent of the original VRM loader.
  avatarMaterials=await Promise.all(AV.mats.map(async m=>{
   let image=await createImageBitmap(new Blob([new Uint8Array(buf,m.image[0],m.image[1])],{type:'image/webp'}),{premultiplyAlpha:'none'});
   const t=tex();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);image.close();return {...m,t}
  }));
  avatarReady=true;document.body.dataset.avatar='vita';$('avatarStatus').hidden=true;
 }catch(e){console.error('Vita model unavailable:',e);avatarError=true;document.body.dataset.avatar='fallback';$('avatarStatus').textContent='モデル読み込み失敗・旧モデル表示';}
}
const aq0=[0,0,0,1],aq=(axis,a)=>[axis[0]*sin(a/2),axis[1]*sin(a/2),axis[2]*sin(a/2),cos(a/2)];
function aqmul(a,b){return [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]}
function aqrot(q,v){let u=V(q[0],q[1],q[2]),a=cross3(u,v);return add(v,mul(add(mul(a,q[3]),cross3(u,a)),2))}
function aqfrom(a,b){a=norm(a);b=norm(b);let d=dot(a,b);if(d<-.9999){let u=norm(cross3(a,abs(a[0])<.8?V(1,0,0):V(0,1,0)));return aq(u,PI)}let v=cross3(a,b),w=1+d,l=sqrt(dot(v,v)+w*w);return [v[0]/l,v[1]/l,v[2]/l,w/l]}
function amatrix(q,p){const x=aqrot(q,V(1,0,0)),y=aqrot(q,V(0,1,0)),z=aqrot(q,V(0,0,1));return [...x,0,...y,0,...z,0,...p,1]}
const avBones=new Float32Array(AV.joints.length*16),avWorld=[],avQ=[];
const ainm=AV.bones,reverse=Object.fromEntries(Object.entries(ainm).map(([k,v])=>[v,k]));
function avatarPose(){
 if(!avatarReady)return;
 const run=gait.runBlend,walk=clamp(gait.speed/1.9),cyc=gait.running?gait.runCycle*TAU:player.phase;
 const bob=.010*walk*cos(cyc*2)-.026*walk+run*(.015+.025*cos(cyc*2-TAU*.84)+(gait.flightLift||0));
 const hipDrop=-.035+bob,hips=ainm.hips;
 let legTargets={};
 for(let i=0;i<AV.nodes.length;i++){
  let n=AV.nodes[i],pa=n.parent,pq=pa>=0?avQ[pa]:aq0,pp=pa>=0?avWorld[pa]:V(),t=n.t.slice(),name=reverse[i]||'';
  if(i===hips)t[1]+=hipDrop;
  let p=add(pp,aqrot(pq,t)),q=pq;
  if(name==='hips')q=aqmul(pq,aq(V(0,1,0),.035*walk*sin(cyc)));
  else if(name==='spine')q=aqmul(pq,aq(V(1,0,0),-.045*walk-.17*run));
  else if(name==='chest')q=aqmul(pq,aq(V(0,1,0),-.085*walk*sin(cyc)));
  else if(name==='head')q=aqmul(pq,aqmul(aq(V(0,1,0),-gait.look*.70),aq(V(1,0,0),gait.lookPitch+.04*run)));
  else if(/UpperLeg$/.test(name)){
   const side=name.startsWith('left')?-1:1,k=name.replace('UpperLeg',''),ank=ainm[k+'Foot'],lower=ainm[k+'LowerLeg'],f=gait.feet.find(f=>f.side===side);
   let fp=f?.p??footWorld(side),target=mul(rotate(sub(fp,V(player.x,player.ground,player.z)),-player.angle),1/avatarScale);
   target[1]+=.027;target[0]*=.83;
   let L1=len(AV.nodes[lower].t),L2=len(AV.nodes[ank].t),dir=norm(sub(target,p)),dist=clamp(len(sub(target,p)),.08,L1+L2-.005);
   target=add(p,mul(dir,dist));let knee=twoBone(p,target,V(0,0,-1),L1,L2);
   q=aqfrom(AV.nodes[lower].t,sub(knee,p));legTargets[k]={knee,target,f};
  }else if(/LowerLeg$/.test(name)){
   let k=name.replace('LowerLeg',''),a=legTargets[k];if(a)q=aqfrom(AV.nodes[ainm[k+'Foot']].t,sub(a.target,p));
  }else if(/Foot$/.test(name)){
   let k=name.replace('Foot',''),f=legTargets[k]?.f,lift=f?.swing?sin(PI*f.u):0;q=aqmul(aq(V(0,1,0),-(f?.yaw??player.angle)+player.angle),aq(V(1,0,0),.13*lift-.35*run*lift+.48*(f?.toe||0)*run));
  }else if(/UpperArm$/.test(name)){
   let side=name.startsWith('left')?-1:1,k=name.replace('UpperArm',''),phase=cyc+(side<0?0:PI),ang=.30*walk*cos(phase)*(1-run)+(.77*cos(phase)-.08)*run;
   let d=V(side*(.17+.04*run),-cos(ang),sin(ang));q=aqfrom(AV.nodes[ainm[k+'LowerArm']].t,d);
  }else if(/LowerArm$/.test(name)){
   let side=name.startsWith('left')?-1:1,k=name.replace('LowerArm',''),phase=cyc+(side<0?0:PI),ang=.30*walk*cos(phase)*(1-run)+(.77*cos(phase)-.08)*run-(.10+.99*run);
   let d=V(-side*.05,-cos(ang),sin(ang));q=aqfrom(AV.nodes[ainm[k+'Hand']].t,d);
  }else if(name==='leftEye'||name==='rightEye')q=aqmul(pq,aq(V(0,1,0),.024*sin(time*.87)));
  if(railHit.age>=0){
   let f=railHit.pose;
   if(/UpperArm$/.test(name)){let side=name.startsWith('left')?-1:1;q=aqfrom(AV.nodes[ainm[name.replace('UpperArm','LowerArm')]].t,V(side*(.22+.68*f),-.8+.55*f,-.35*f));}
   if(/LowerArm$/.test(name)){let side=name.startsWith('left')?-1:1;q=aqfrom(AV.nodes[ainm[name.replace('LowerArm','Hand')]].t,V(side*.15,-.6,-.65*f));}
   if(/UpperLeg$/.test(name))q=aqmul(q,aq(V(1,0,0),-.55*f));
   if(/LowerLeg$/.test(name))q=aqmul(q,aq(V(1,0,0),.80*f));
  }
  avWorld[i]=p;avQ[i]=q;
 }
 for(let j=0;j<AV.joints.length;j++){
  const i=AV.joints[j],m=amatrix(avQ[i],avWorld[i]),b=j*16;
  for(let c=0;c<4;c++)for(let r=0;r<4;r++)avBones[b+c*4+r]=m[r]*avatarBind[b+c*4]+m[4+r]*avatarBind[b+c*4+1]+m[8+r]*avatarBind[b+c*4+2]+m[12+r]*avatarBind[b+c*4+3];
 }
 gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,avatarBoneTex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,4,AV.joints.length,gl.RGBA,gl.FLOAT,avBones);
}
function drawAvatar(side){
 if(!avatarReady)return;
 view(avProgram,side);bind(avProgram,3,avatarBoneTex,'bones');
 let b=(time+.4)%4.9,blink=b<.22?sin(PI*b/.22)**1.8:0,talk=active?(.35+.65*sin(time*5)**2):0;
 gl.uniform2f(loc(avProgram,'expression'),blink,talk);gl.uniform4f(loc(avProgram,'actor'),player.x,player.ground,player.z,player.angle);gl.uniform1f(loc(avProgram,'bodyScale'),avatarScale);gl.uniform3f(loc(avProgram,'knock'),railHit.air,railHit.roll,railHit.spin);
 gl.disable(gl.CULL_FACE);
 for(const m of avatarMeshes){
  gl.bindVertexArray(m.vao);
  for(const part of m.parts){let mat=avatarMaterials[part.mat];bind(avProgram,0,mat.t,'albedo');gl.uniform4fv(loc(avProgram,'baseCol'),mat.col);gl.uniform4fv(loc(avProgram,'shadeCol'),mat.shade);
   gl.uniform1f(loc(avProgram,'cutoff'),mat.alpha==='OPAQUE'?0:mat.alpha==='MASK'?.46:.22);
   gl.uniform1f(loc(avProgram,'kind'),part.mat>=12?2:part.mat<7?1:0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,part.b);gl.drawElements(gl.TRIANGLES,part.count,gl.UNSIGNED_SHORT,0)}
 }
 gl.bindVertexArray(null)
}
