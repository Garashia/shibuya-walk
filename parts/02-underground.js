'use strict';
// Part 02 — five underground floors. Independently modeled architectural interpretation.
// The central opening is inspired by the documented multi-level atrium, not a survey.
const undergroundPalette={
 '-1':{floor:0xb1aba2,wall:0xd4d0c5,base:0x5f6869,accent:0x57838b,ceiling:0xc0c6c6},
 '-2':{floor:0xc8c4b8,wall:0xe6e2d9,base:0x73736c,accent:0xc59943,ceiling:0xd5d6cf},
 '-3':{floor:0xb6babe,wall:0xcecfcc,base:0x6e7f80,accent:0x8260ad,ceiling:0xc7cac7},
 '-4':{floor:0xa6abac,wall:0xbec7c9,base:0x6a777c,accent:0xbf624e,ceiling:0xc9d1d1},
 '-5':{floor:0xc4c8c5,wall:0xd0d0c7,base:0x7c8a8b,accent:0xbc534d,ceiling:0xdae0de}
};
const undergroundSignCache=new Map();
function uTile(n,sub,c){let key=n+'|'+sub+'|'+c;if(!undergroundSignCache.has(key))undergroundSignCache.set(key,tile(n,sub,c));return undergroundSignCache.get(key)}
function uSign(x,y,z,w,h,axis,title,sub,c){let i=uTile(title,sub,c);B(x,y,z,axis==='x'?.12:w+.08,h+.06,axis==='x'?w+.08:.12,0x17282e,-4);if(axis==='x'){sign(x-.07,y,z,w,h,axis,i);sign(x+.07,y,z,w,h,axis,i,true)}else{sign(x,y,z+.07,w,h,axis,i);sign(x,y,z-.07,w,h,axis,i,true)}}
function uFloorStrip(x,z,w,d,c=0xe6b83f){B(x,.014,z,w,.028,d,c,-4)}
function undergroundWall(f,x,z,w,d,r,axis){
 let p=undergroundPalette[f];B(x,1.8,z,w,3.6,d,p.wall,-3);B(x,.28,z,w+.025,.56,d+.025,p.base,-4);B(x,2.59,z,w+.035,.19,d+.035,p.accent,-4);
 // Modular cladding joints, skirting and recessed utility strips.
 let length=axis==='x'?w:d;for(let k=-length/2+.8;k<length/2;k+=1.65){let X=x+(axis==='x'?k:0),Z=z+(axis==='z'?k:0);B(X,1.5,Z,axis==='x'?.025:.145,2.37,axis==='x'?.145:.025,0xa0a5a0,-2);}
 B(x,3.25,z,w+.03,.065,d+.03,0x858f93,-2);
 if(f===-1||f===-2){B(x,2.95,z,w+.05,.12,d+.05,0xf5e9d0,-7)}
}
function undergroundCeiling(f,x,z,w,d,r){
 const p=undergroundPalette[f];if(f===-5&&r.type.startsWith('platform'))return;
 let h=f===-4?4.35:3.60;B(x,h+.17,z,w,.34,d,p.ceiling,-3);
 if(w>.4&&d>.4){let axis=w>d?'x':'z',length=max(w,d),width=min(w,d);
 for(let k=-length/2+.75;k<length/2;k+=3.8){let X=x+(axis==='x'?k:0),Z=z+(axis==='z'?k:0);B(X,h-.11,Z,axis==='x'?.14:min(width-.08,4.3),.20,axis==='z'?.14:min(width-.08,4.3),0x56696e,-2);}
 for(let side of [-1,1])B(x+(axis==='z'?side*width*.29:0),h-.20,z+(axis==='x'?side*width*.29:0),axis==='x'?max(.1,w-.16):.16,.08,axis==='z'?max(.1,d-.16):.16,0xf4f8ed,-7);
 }}
function uColumn(x,z,accent,f,roundCol=false){
 let h=f===-4?4.3:f===-5?4.9:3.55;
 if(roundCol){tube(V(x,0,z),V(x,h,z),.36,.36,0xd1d1c9,16);tube(V(x,0,z),V(x,.31,z),.39,.39,0x8b9698,16);tube(V(x,2.29,z),V(x,2.63,z),.375,.375,accent,16);addSolid(f,x,h*.5,z,.71,h,.71)}
 else{B(x,h*.5,z,.66,h,.66,0xd1d1ca,-3);B(x,.27,z,.72,.54,.72,0x899497,-2);B(x,2.43,z,.72,.27,.72,accent,-4);}
}
function undergroundStair(p){
 let f=p.f,signColor=p.to<f?0x187a97:0x6f974d;
 // Visible physical stair landing and handrails, with level changes at E.
 let zz=p.z-1.55,dir=p.to<f?-1:1;
 for(let i=0;i<7;i++){let h=.07+i*.041;B(p.x,h/2,zz+dir*i*.19,2.3,h,.19,0x879397,-3);B(p.x,h+.005,zz+dir*i*.19+.07,2.3,.016,.035,0xd4d7ce,-2)}
 for(let s of [-1,1]){B(p.x+s*1.22,.52,p.z-1.55,.1,1.05,2.1,0x718287,-2);B(p.x+s*1.22,1.08,p.z-1.55,.15,.09,2.18,0x283d42,-4)}
 uSign(p.x,2.75,p.z-1.52,3.7,.58,'z',p.n,(p.to<f?'↓ DOWN  ':'↑ UP  ')+names[p.to],signColor);
}
function uMachine(x,z,kind,face=1){
 let c=kind==='ticket'?0x939c9d:0xe5e9e9;B(x,1.02,z,1.05,2.04,.78,c,-4);
 B(x,1.50,z+face*.405,.80,.61,.04,0x24353b,-4);B(x,1.50,z+face*.431,.68,.43,.018,kind==='ticket'?0x71b7c9:0xc4e4f1,-7);
 B(x,.97,z+face*.41,.55,.11,.035,0x485c60,-4);B(x,.65,z+face*.414,.40,.25,.04,0x38464b,-4);
}
function uGate(x,z,c=0x758c90){B(x,.49,z,.40,.98,1.55,c,-2);B(x,1.01,z,.44,.095,1.62,0x34474e,-4);B(x,1.067,z+.43,.31,.035,.29,0x50b0d9,-7);for(let k of [-1,1])B(x,.65,z+k*.79,.20,.15,.025,0x70d4a7,-7)}
function uBench(x,z,axis='z',c=0x6d8e8e){B(x,.45,z,axis==='z'?2.3:.66,.12,axis==='z'?.66:2.3,c,-4);B(x,.78,z+(axis==='z'?.28:0),axis==='z'?2.3:.08,.55,axis==='z'?.08:2.3,c,-4);for(let s of [-1,1])B(x+(axis==='z'?s*.9:0),.22,z+(axis==='x'?s*.9:0),.10,.44,.10,0x68767a,-2)}
function uStore(x,z,w,kind,col){
 B(x,1.48,z,w,2.96,.18,0x667879,-2);B(x,1.36,z+.105,w-.20,2.41,.035,0x3b545e,-6);B(x,2.88,z+.17,w,.40,.13,col,-4);
 uSign(x,2.89,z+.26,w-.25,.34,'z',kind,'地下街  /  SHIBUYA',col);B(x,.27,z+.25,w,.13,.12,0x647479,-2);
 for(let k=-w/2+1.15;k<w/2-.4;k+=1.2)B(x+k,1.45,z+.19,.07,2.5,.09,0x859b9f,-2);
}
function uPlatform(f,r){
 let axis=r.type==='platformZ'?'z':'x',length=axis==='z'?r.d:r.w,width=axis==='z'?r.w:r.d,c=C[r.line],center=(u,v)=>[r.x+(axis==='z'?v:u),r.z+(axis==='z'?u:v)];
 for(let side of [-1,1]){
  let edge=side*(width*.5-.22),tactile=edge-side*.53;let [x,z]=center(0,tactile);uFloorStrip(x,z,axis==='z'?.38:length-.7,axis==='z'?length-.7:.38);
  // Detailed tactile dots, platform screen-door panels and steel frames.
  for(let k=-length/2+1.05;k<length/2-.6;k+=.57){let [x,z]=center(k,tactile);for(let m of [-.11,.11]){let x1=x+(axis==='z'?m:0),z1=z+(axis==='x'?m:0);B(x1,.034,z1,.085,.018,.085,0xf5cd55,-4)}}
  for(let k=-length/2+2.1;k<length/2-1.1;k+=3.65){
   let [x,z]=center(k,edge);
   // Keep the bridge and concourse mouths clear: PSDs only face actual track, never a transfer opening.
   if(f===-5&&abs(k)>39)continue;
   if(f===-3&&side>0&&(x>=-40&&x<=-24||x>=12&&x<=36))continue;
   B(x,.45,z,axis==='z'?.12:3.46,.90,axis==='z'?3.46:.12,0xb7c1c3,-2);
   B(x,.94,z,axis==='z'?.19:3.52,.09,axis==='z'?3.52:.19,c,-4);
   B(x,1.12,z,axis==='z'?.11:3.52,.046,axis==='z'?3.52:.11,0x50686f,-2);
   for(let s of [-1,1]){let [X,Z]=center(k+s*1.64,edge);B(X,.65,Z,.14,1.3,.14,0x647d82,-2);B(X,1.33,Z,.20,.10,.20,0xc4c9c6,-2)}
   // thin contrasting central seam and instruction band
   B(x,.67,z,axis==='z'?.135:.04,.45,axis==='z'?.04:.135,0x40545b,-2); 
   let [X,Z]=center(k,edge-side*.082);B(X,.72,Z,axis==='z'?.05:.64,.14,axis==='z'?.64:.05,0xd6e1de,-4);
  }
 }
 // Offset columns leave a real unobstructed walking lane along each platform.
 for(let k=-length/2+9;k<length/2-6;k+=15){let [x,z]=center(k,0);uColumn(x,z,c,f,f===-5);let [X,Z]=center(k+3.2,-.62);uBench(X,Z,axis==='z'?'x':'z',f===-3?0x777b87:0x8c918e);}
 for(let k=-length/2+8;k<length/2-4;k+=19){let [x,z]=center(k,0),line=f===-3?'1   田園都市線    ｜    2   半蔵門線':r.x<23?'3   東横線    ｜    4   東横線':'5   副都心線    ｜    6   副都心線';uSign(x,2.62,z,3.6,.62,axis==='z'?'z':'x',line,'渋谷  SHIBUYA  ·  発車案内',c);}
}
function atriumEdge(x,z,w,d){return (abs(abs(x-23)-3.5)<.08&&abs(z)<8.05&&d<=16.1)||(abs(abs(z)-8)<.08&&x>19.4&&x<26.6&&w<=7.1)}
function atriumRail(x,z,w,d){
 // Open void: only a low solid parapet and rails, preserving the view down.
 B(x,.15,z,w,.30,d,0xb6c3c5,-3);B(x,1.13,z,w+.06,.12,d+.06,0x4e6269,-2);B(x,.48,z,w+.018,.045,d+.018,0x809598,-2);
 let axis=w>d?'x':'z',l=max(w,d);for(let k=-l/2+.25;k<l/2;k+=.8)B(x+(axis==='x'?k:0),.71,z+(axis==='z'?k:0),.055,.82,.055,0x879a9e,-2);
}
function atriumB4(){
 // Lower-level geometry is rendered below the hole; moving B5 trains use the same fleet batches.
 const y=-5.1;B(23,y-1.15,0,8.6,.36,27,0x303d41,-3);
 for(let x of [21,25]){for(let o of [-.73,.73])B(x+o,y-.8,0,.11,.18,25,0x94a4a9,-2);for(let z=-12;z<=12;z+=.85)B(x,y-.97,z,2.3,.13,.22,0x6c7377,-3);}
 for(let x of [17.5,28.5]){B(x,y-.16,0,3.7,.3,24,0xbac5c4,-15);B(x+(x<23?1.4:-1.4),y+.03,0,.35,.05,24,0xe7bb3d,-4);}
 for(let side of [-1,1]){B(23+side*4.0,-2.6,0,.18,5.1,16.2,0xadbcbf,-3);B(23+side*3.82,-.42,0,.12,.20,16.1,0xe8f5f6,-7);}
 // Rounded ribs embrace the opening above the viewer, avoiding the walkway.
 for(let z of [-7.7,-4,0,4,7.7]){let prev=null;for(let j=0;j<=16;j++){let a=PI*j/16,p=V(23+4.28*cos(a),1.65+3.0*sin(a),z);if(prev)tube(prev,p,.085,.085,0xb9c7c8,8);prev=p;}}
 uSign(16,2.75,-3,5.4,.56,'z','東横線・副都心線 ↓','B5F  /  TRANSFER',0xc55649);
 uSign(30,2.75,3,5.4,.56,'z','田園都市線・半蔵門線 ↑','B3F  /  TRANSFER',0x8060a9);
}
function shellB5(){
 // Original curved shell inspired by the documented atrium; open center towards B4.
 for(let z=-54;z<54;z+=6){
  let next=z+5.97;
  for(let i=0;i<28;i++){
   let a=PI*i/28,b=PI*(i+1)/28;
   let p=(ang,Z)=>V(23+15.1*cos(ang),2.5+5.0*sin(ang),Z);
   let A=p(a,z),B0=p(b,z),C0=p(b,next),D=p(a,next);
   if(abs(z)<12&&abs((A[0]+B0[0])/2-23)<4.8)continue;
   quad(A,B0,C0,D,i%4===0?0xb7c1bf:0xd1d6d0,-3);
   tube(A,B0,.065,.065,0x919e9e,8);
   if(i===5||i===22){tube(A,D,.075,.075,0xfff9de,8);quad(add(A,V(0,-.10,0)),add(D,V(0,-.10,0)),add(D,V(.13,-.10,0)),add(A,V(.13,-.10,0)),0xf4faf4,-7)}
  }
 }
 for(let s of [-1,1]){B(23+s*15.25,1.15,0,.34,2.35,108,0x9ba8ab,-3);B(23+s*15.02,2.52,0,.11,.17,108,0xe7f4f2,-7);}
 // B4 balcony silhouettes visible up through the central roof opening.
 for(let x of [18.3,27.7]){B(x,5.05,0,1.25,.30,16,0xa2afb0,-3);B(x+(x<23?.52:-.52),5.65,0,.09,1.01,16,0x9aa9aa,-2)}
}
function buildUndergroundPart(f){
 let p=undergroundPalette[f];
 if(f===-1){
  // Public shopping passage with storefronts cut into the wall (not copied brands).
  for(let x of [-28,-18,-8,2,12]){uStore(x,-25.7,4.2,x%3===0?'売店':'地下街',0x5e8588);uFloorStrip(x,-19,4.5,.31)}
  for(let x of [-19,2,14])uColumn(x,-22.8,p.accent,f);
  uMachine(-32,-13,'vending',-1);uMachine(-30.8,-13,'vending',-1);
  uSign(-18,2.74,-20,6.6,.63,'x','ハチ公広場・道玄坂方面','A出口  /  HACHIKO',0xd1aa35);
  uSign(12,2.75,-20,6.8,.63,'x','宮益坂・東口方面','B出口  /  MIYAMASUZAKA',0xd1aa35);
 }else if(f===-2){
  for(let x of [-34,-32.85,-31.7])uMachine(x,-26.6,'ticket',1);
  uSign(-32.8,2.65,-26.6,4.3,.51,'z','きっぷうりば','東急線・東京メトロ',0x359985);
  for(let x of [-35,-33.65,-32.3,-30.95,-29.60,-28.25])uGate(x,-9.5);
  uSign(-31.7,2.65,-9.5,7.3,.65,'z','道玄坂改札','DT 田園都市線  ｜  Z 半蔵門線',0x289c8e);
  for(let x of [-13,-4,5,14]){uColumn(x,-23.9,p.accent,f);uFloorStrip(x,-18.2,8.4,.32)}
  uSign(-12,2.85,-20,5.5,.58,'x','ハチ公改札・道玄坂','A  HACHIKO  /  DOGENZAKA',0xd3ae48);
  uSign(18,2.85,-20,5.7,.58,'x','宮益坂方面改札','B  MIYAMASUZAKA  /  HIKARIE',0xd3ae48);
  uStore(26,-28.5,4.3,'駅売店',0x547b80);uMachine(30,-28.1,'vending',1);uMachine(31.15,-28.1,'vending',1);
 }else if(f===-3){
  for(let r of levels[f].filter(r=>r.type.startsWith('platform')))uPlatform(f,r);
  for(let x of [17.2,18.55,19.9,21.25,22.6])uGate(x,-5);
  uSign(20,2.68,-5,6.6,.60,'z','渋谷ヒカリエ改札','1・2  /  HIKARIE',0xc95756);
  uSign(-32,2.92,-11,5,.55,'z','道玄坂・ハチ公改札','EXIT  A  /  JR・京王井の頭線',0x249786);
  for(let x of [-36,26,30])uColumn(x,-8,p.accent,f);
  uSign(16,2.73,3,5.2,.60,'x','東横線・副都心線','B4F  乗換通路',0xc6584d);
 }else if(f===-4){
  atriumB4();for(let x of [15,31])for(let z of [-37,-19,15,32])uColumn(x,z,p.accent,f,true);
  for(let x of [16,30])for(let z of [-7,0,7])uFloorStrip(x,z,.32,6.5);
  uSign(23,2.69,-30,6.2,.63,'z','B5F　3・4・5・6番線','東横線・副都心線',0xbd554f);
  uSign(23,2.69,27,5.7,.63,'z','B5F　ホーム南側','横浜・新宿方面',0x986a43);
 }else if(f===-5){
  shellB5();for(let r of levels[f].filter(r=>r.type.startsWith('platform')))uPlatform(f,r);
  for(let z of [-45,45]){uSign(23,2.81,z,6.6,.64,'z','乗換・改札口 ↑','B4F  /  TRANSFER & EXIT',0xd4ac45);uFloorStrip(23,z,13,.35);}
  for(let x of [15,31]){uSign(x,3.25,6,4.6,.65,'z','渋谷　SHIBUYA',x<23?'TY 01   東横線':'F 16   副都心線',x<23?0xc8444d:0x9a6340);}
 }
}
