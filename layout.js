'use strict';
const material=(c,s)=>mul(rgb(c),s),levelBatches=new Map(),trainBatches=new Map(),railDecalTexture=tex();
const names={'-5':'B5F','-4':'B4F','-3':'B3F','-2':'B2F','-1':'B1F','0':'1F','1':'2F','2':'3F'};
const C={JR:0x64a731,JS:0xe95f41,IN:0x4787b2,G:0xe99b22,Z:0x8862b4,DT:0x16a18f,TY:0xdb414b,F:0xa86838,public:0x8b9597};
const levels={},links=[],trains=[],landmarks=[];
function rect(f,n,x,z,w,d,line='public',type='hall'){(levels[f]??=[]).push({f,n,x,z,w,d,line,type});}
function link(a,x,z,b,X,Z,n){links.push({f:a,x,z,to:b,X,Z,n},{f:b,x:X,z:Z,to:a,X:x,Z:z,n});}
function point(f,x,z,n,desc){landmarks.push({f,x,z,n,desc});}
function track(f,axis,c,start,end,line,n,dest){trains.push({f,axis,c,start,end,line,n,dest});}
function inside(r,x,z,p=0){return abs(x-r.x)<=r.w/2-p&&abs(z-r.z)<=r.d/2-p}
function walkable(f,x,z){if(f===99)return scanWalkable(x,z);return levels[f].some(r=>inside(r,x,z,.22))||levels[f].some(r=>inside(r,x,z))&&[[.22,0],[-.22,0],[0,.22],[0,-.22]].every(([a,b])=>levels[f].some(r=>inside(r,x+a,z+b)))}
function B(x,y,z,w,h,d,c,m=0){box(V(x,y,z),w,h,d,c,0,0,m);if(buildingFloor!==null)addSolid(buildingFloor,x,y,z,w,h,d)}
const tiles=[];function tile(n,sub,c){let i=tiles.length;tiles.push({n,sub,c});return i}
function sign(x,y,z,w,h,axis,i,reverse=false){let u=(i%4)/4,v=floor(i/4)/64;const a=mul(axis==='z'?V(w/2,0,0):V(0,0,w/2),reverse?-1:1),p=V(x,y,z),up2=V(0,h/2,0);quad(add(sub(p,a),up2),add(add(p,a),up2),sub(add(p,a),up2),sub(sub(p,a),up2),0xffffff,-14,0,{u,v,sw:.25,sh:1/64})}
function signAtlas(){let cv=document.createElement('canvas');cv.width=2048;cv.height=4096;let g=cv.getContext('2d');g.fillStyle='#18313d';g.fillRect(0,0,cv.width,cv.height);tiles.forEach((s,i)=>{let x=i%4*512,y=floor(i/4)*64;g.fillStyle='#17262c';g.fillRect(x,y,512,64);g.fillStyle='#'+s.c.toString(16).padStart(6,'0');g.fillRect(x,y,14,64);g.fillStyle='white';g.font='bold 24px sans-serif';g.fillText(s.n,x+24,y+28,465);g.font='17px sans-serif';g.fillText(s.sub,x+24,y+51,465)});gl.bindTexture(gl.TEXTURE_2D,railDecalTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);upload(cv)}
function buildLevel(f){buildingFloor=f;batch=new Batch();levelBatches.set(f,batch);let rs=levels[f],ts=trains.filter(t=>t.f===f),y=0;
 let xs=[...new Set(rs.flatMap(r=>[r.x-r.w/2,r.x+r.w/2]))].sort((a,b)=>a-b),zs=[...new Set(rs.flatMap(r=>[r.z-r.d/2,r.z+r.d/2]))].sort((a,b)=>a-b);
 function wall(x,z,w,d,r,axis){let near=ts.some(t=>t.axis===axis&&abs((axis==='z'?x:z)-t.c)<5);if(near||r.type==='outside')return;if(f===-4&&atriumEdge(x,z,w,d)){atriumRail(x,z,w,d);return;}if(f<0){undergroundWall(f,x,z,w,d,r,axis);return;}B(x,1.8,z,w,3.6,d,0xb1b6b4,-3);B(x,.45,z,w+(.03),.85,d+.03,0x8b9396,-4);B(x,2.85,z,w+.03,.13,d+.03,C[r.line],-4);}
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){let w=xs[i+1]-xs[i],d=zs[j+1]-zs[j],x=(xs[i]+xs[i+1])/2,z=(zs[j]+zs[j+1])/2,r=rs.find(r=>inside(r,x,z));if(!r)continue;B(x,-.15,z,w,.30,d,r.type==='outside'?0x8f9b9a:f<0?undergroundPalette[f].floor:0xc1c5c0,f<0?-15:-5);
 if(r.type!=='outside'){if(f<0)undergroundCeiling(f,x,z,w,d,r);else{B(x,3.75,z,w,.22,d,0xc2c5c2,-3);for(let k=0;k<d;k+=4)B(x,3.52,z-d/2+k+.4,min(w*.72,4),.10,.23,0xe6f6f7,-7);}}
 if(!rs.some(q=>inside(q,x-w/2-.04,z)))wall(x-w/2,z,.12,d,r,'z');if(!rs.some(q=>inside(q,x+w/2+.04,z)))wall(x+w/2,z,.12,d,r,'z');if(!rs.some(q=>inside(q,x,z-d/2-.04)))wall(x,z-d/2,w,.12,r,'x');if(!rs.some(q=>inside(q,x,z+d/2+.04)))wall(x,z+d/2,w,.12,r,'x');
 }
 for(const r of rs){let c=C[r.line],i=tile(r.n,names[f]+'  |  SHIBUYA',c);let pz=r.z-r.d/2+1.8;if(!(f===0&&r.type==='outside')){B(r.x,2.8,pz,min(r.w-1,5.4),.68,.19,0x172931,-4);sign(r.x,2.8,pz+.105,min(r.w-1,5.2),.62,'z',i);sign(r.x,2.8,pz-.105,min(r.w-1,5.2),.62,'z',i,true);}
 if(f<0)continue;
 if(r.type.includes('platform')){let axis=r.type==='platformZ'?'z':'x',l=axis==='z'?r.d:r.w;for(let side of [-1,1]){let off=side*((axis==='z'?r.w:r.d)/2-.44);for(let k=-l/2+1;k<l/2;k+=1.25){let x=r.x+(axis==='z'?off:k),z=r.z+(axis==='z'?k:off);B(x,.027,z,axis==='z'?.34:1.2,.05,axis==='z'?1.2:.34,0xe1ad38,-4);if(round(k*10)%3===0){B(x,.65,z,.065,1.3,.065,0x738081,-2)}}
 let x=r.x+(axis==='z'?off:0),z=r.z+(axis==='z'?0:off);B(x,.95,z,axis==='z'?.06:l-2,.07,axis==='z'?l-2:.06,0x9aa1a3,-2);
 }for(let k=-l/2+8;k<l/2;k+=14){let x=r.x+(axis==='x'?k:0),z=r.z+(axis==='z'?k:0);B(x,1.75,z,.55,3.5,.55,0xcdd0c6,-3);B(x,2.5,z,.62,.27,.62,c,-4);B(x+.9,.49,z,1.3,.15,1.6,0x76929a,-4);}}
 else if(r.type==='outside'&&f!==0){for(let a=-1;a<=1;a+=2){let x=r.x+a*(r.w/2+.9);B(x,6,r.z,2,12,r.d,0x565d64,-3);for(let k=1;k<6;k++)for(let z=r.z-r.d/2+2;z<r.z+r.d/2;z+=4){B(x-a*1.01,k*1.9,z,.05,1.3,2.65,0x283f4e,-6)}}}
 else if(r.type!=='outside'&&f!==0){for(let k=r.z-r.d/2+5;k<r.z+r.d/2-2;k+=9){B(r.x-r.w/2+.85,1.75,k,.65,3.5,.65,0xc3c8c4,-3);B(r.x-r.w/2+.85,2.65,k,.7,.22,.7,c,-4);}}
 }
 for(const t of ts){let l=t.end-t.start,mid=(t.end+t.start)/2,x=t.axis==='z'?t.c:mid,z=t.axis==='z'?mid:t.c;B(x,-1.16,z,t.axis==='z'?4.8:l,.3,t.axis==='z'?l:4.8,0x444749,-3);for(let o of [-.73,.73])B(x+(t.axis==='z'?o:0),-.82,z+(t.axis==='x'?o:0),t.axis==='z'?.08:l,.13,t.axis==='z'?l:.08,0x87999d,-2);for(let k=t.start;k<t.end;k+=.95)B(t.axis==='z'?x:k,-.94,t.axis==='z'?k:z,t.axis==='z'?2.3:.23,.12,t.axis==='z'?.23:2.3,0x63646a,-3);}
 if(f===0)buildHachikoPart();if(f<0)buildUndergroundPart(f);
 for(let r of rs.filter(r=>f>0&&r.n.includes('改札')&&!r.n.includes('外')&&!r.type.includes('platform'))){let z=r.z+2.5;for(let k=-2;k<=2;k++){let x=r.x+k*1.35;B(x,.58,z,.45,1.16,1.55,0x798a8f,-2);B(x,1.17,z,.45,.12,1.46,0x30444c,-4);B(x,1.25,z+.43,.33,.04,.27,0x64b6e2,-7);B(x-k*.015,.85,z+.67,.39,.16,.04,0x54ab78,-7);}let i=tile('改札口  TICKET GATE',r.n,C[r.line]);B(r.x,2.8,z,6.8,.55,.18,0x263a43);sign(r.x,2.8,z+.10,6.75,.51,'z',i);}
 for(let r of rs.filter(r=>f>0&&r.type.includes('platform'))){let axis=r.type==='platformZ'?'z':'x',l=axis==='z'?r.d:r.w;let i=tile(r.n,'発車案内  |  DEPARTURES',C[r.line]);for(let k=-l/2+15;k<l/2-8;k+=26){let x=r.x+(axis==='x'?k:0),z=r.z+(axis==='z'?k:0);B(x,2.85,z,axis==='z'?3.6:.13,.66,axis==='z'?.13:3.6,0x172c35,-4);sign(x+(axis==='x'?.08:0),2.85,z+(axis==='z'?.08:0),3.5,.6,axis,i);sign(x-(axis==='x'?.08:0),2.85,z-(axis==='z'?.08:0),3.5,.6,axis,i);}}
 for(const p of links.filter(l=>l.f===f)){if(f<0){undergroundStair(p);continue;}let i=tile(p.n,'⇅ '+names[p.to],0x3b83a9);B(p.x,2.4,p.z-1.1,3.4,.7,.2,0x243744);sign(p.x,2.4,p.z-.985,3.25,.64,'z',i);for(let k=0;k<5;k++)B(p.x,.045+k*.045,p.z-1.25+k*.24,2.8,.09+k*.09,.24,0x9aa3a4,-3);for(let a of [-1,1])B(p.x+a*1.43,.6,p.z-.7,.07,1.2,1.2,0x5d6c70,-2);}
 for(const p of landmarks.filter(l=>l.f===f&&!l.custom&&!l.n.match(/^\d/))){let i=tile(p.n,'INFORMATION',0x536a73);B(p.x,1,p.z,.95,2,.36,0x607980,-4);sign(p.x,1.45,p.z+.19,.85,.45,'z',i);}
 batch.send();buildingFloor=null;
}
function buildTrain(t){batch=new Batch();trainBatches.set(t,batch);const a=(x,y,z)=>t.axis==='z'?V(x,y,z):V(z,y,x),b=(x,y,z,w,h,d,c,m)=>box(a(x,y,z),t.axis==='z'?w:d,h,t.axis==='z'?d:w,c,0,0,m);let c=C[t.line];for(let k=0;k<3;k++){let z=k*13-13;b(0,.25,z,2.75,2.65,12.7,0xc2c9ca,-10);b(0,1.63,z,2.54,.26,12.3,0xb1b8b9,-2);b(0,-.91,z,2.5,.3,12.2,0x343f43,-2);
 for(let s of [-1,1]){b(s*1.39,.24,z,.035,.26,12.6,c,-10);b(s*1.39,1.32,z,.035,.12,12.6,c,-10);for(let i=-5;i<=5;i+=2){b(s*1.408,.86,z+i,.032,.78,1.49,0x273c48,-11);b(s*1.42,.05,z+i+.87,.035,1.95,.045,0x616f73,-2);}for(let i of [-4,4])b(s*.9,-.86,z+i,.24,.58,.65,0x293136,-8);}
 for(let end of [-1,1]){b(0,.85,z+end*6.36,2.28,.85,.035,0x293b49,-12);b(0,.22,z+end*6.39,2.65,.17,.035,c,-10);for(let s of [-1,1])b(s*.92,.4,z+end*6.42,.22,.14,.05,0xf4e4b0,-7);}
 }batch.send();}
function drawTrains(){for(let t of trains.filter(t=>t.f===floorId||(floorId===-4&&t.f===-5))){let cycle=(time+(t.c+50)*.72)%42,span=t.end-t.start,mid=(t.end+t.start)/2,off=cycle<8?(-span*.85)*(1-cycle/8)**2:cycle<31?0:span*.85*((cycle-31)/11)**2;gl.uniform3f(loc(world,'trainOffset'),t.axis==='z'?t.c:mid+off,t.f===floorId?0:-5.1,t.axis==='z'?mid+off:t.c);trainBatches.get(t).draw();}gl.uniform3f(loc(world,'trainOffset'),0,0,0)}
function buildStation(){for(let f of Object.keys(levels).map(Number))buildLevel(f);for(let t of trains)buildTrain(t);signAtlas();generating=false;}
