'use strict';
// Part 01 — independently interpreted 2025-era Hachiko / east-west concourse.
// Geography and materials are schematic and not for navigation.
rect(0,'ハチ公広場',-28,-20,30,31,'public','outside');
rect(0,'スクランブル交差点方面',-28,-42,30,14,'public','outside');
rect(0,'ハチ公口・東西連絡通路',-1,-20,55,12);
rect(0,'JRハチ公改札・券売機',5,-7,20,20,'JR');
rect(0,'西口連絡通路',-22,12,16,38);
rect(0,'JR南改札・西口',-5,30,28,19,'JR');
rect(0,'宮益坂口・東口広場',26,-12,20,32,'public','outside');
rect(0,'明治通り側連絡通路',21,17,10,52);
rect(0,'新南口方面',9,47,29,12);
const plazaObstacles=[],plazaGate={z:-5,minX:-5,maxX:15};
let jrPass=false,jrInside=false;
function blockProp(x,z,w,d){plazaObstacles.push({x,z,w,d})}
function plazaPoint(x,z,n,desc,action){landmarks.push({f:0,x,z,n,desc,action,custom:true})}
plazaPoint(-37,-24,'ハチ公広場','待ち合わせ広場。犬のモニュメントは独自の形状で制作しました。');
plazaPoint(12,-11.5,'JR 券売機','無料の散歩用入場券を発行します。','ticket');
plazaPoint(5,-7.5,'JR ハチ公改札','入場券を発行してから改札を通過できます。','gate');
plazaPoint(-28,-41,'スクランブル交差点方面','交差点を模した景観。実際の道路配置や横断距離とは異なります。');
plazaPoint(-12,-22,'東西連絡通路','ハチ公広場から宮益坂方面へ。2025年の改札移転を参考に改札を奥に配置しています。');
function plazaBlocked(x,z){
 if(plazaObstacles.some(o=>abs(x-o.x)<o.w/2+.18&&abs(z-o.z)<o.d/2+.18))return true;
 if(x>=plazaGate.minX&&x<=plazaGate.maxX&&abs(z-plazaGate.z)<.43&&!jrPass)return true;return false;
}
function pbox(x,y,z,w,h,d,c,m=0,collision=false){B(x,y,z,w,h,d,c,m);if(collision)blockProp(x,z,w,d)}
function pSign(x,y,z,w,h,axis,title,sub,col){pbox(x,y,z,axis==='x'?.16:w+.15,h+.12,axis==='x'?w+.15:.16,0x1d2729,-4);let i=tile(title,sub,col);if(axis==='x'){sign(x-.09,y,z,w,h,axis,i);sign(x+.09,y,z,w,h,axis,i,true)}else{sign(x,y,z+.09,w,h,axis,i);sign(x,y,z-.09,w,h,axis,i,true)}}
function streetFacade(x,z,w,h,style){
 const col=[0x7b8088,0xa6a29b,0x535961,0x929ba1][style%4];
 pbox(x,h/2,z,w,h,6,col,-3);
 for(let k=1;k<h/2.75;k++)for(let x0=x-w/2+1.25;x0<x+w/2-.8;x0+=2.5){
  pbox(x0,k*2.75+.1,z+3.03,2.12,1.96,.07,0x374c55,-6);
  pbox(x0,k*2.75-1.01,z+3.13,2.3,.12,.28,0x687278,-2);
  pbox(x0+1.13,k*2.75+.1,z+3.12,.08,2.1,.10,0x929fa2,-2);
 }
 for(let x0=x-w/2+1.5;x0<x+w/2-1;x0+=3){
  pbox(x0,1.45,z+3.03,2.64,2.5,.08,0x31494b,-6);pbox(x0,3.02,z+3.26,2.72,.21,.65,0x303b42,-4);
 }
}
function bollard(x,z){pbox(x,.47,z,.13,.94,.13,0x474e52,-2,true);pbox(x,.78,z,.155,.11,.155,0xb6c5c7,-2);}
function tree(x,z,style){
 pbox(x,.22,z,2.45,.44,2.45,0x777e7c,-3,true);pbox(x,.46,z,2.26,.05,2.26,0x524c38,-3);tube(V(x,.45,z),V(x,3.9,z),.13,.075,0x615444,10);
 for(let i=0;i<9;i++){let a=i*2.4,l=i%3*.45;ellipsoid((x,y,z)=>V(x,y,z),V(x+cos(a)*l,3.3+(i%4)*.44,z+sin(a)*l),1.02,.71,1.1,[0x41664b,0x39553e,0x517752][(i+style)%3],9,6);}
}
function gateMachine(x,z,direction){
 pbox(x,.48,z,.40,.96,1.65,0x8b969b,-2,true);pbox(x,.98,z,.44,.11,1.68,0x3c4c51,-4);
 pbox(x,1.055,z+direction*.49,.34,.055,.36,0x609bb6,-4);
 pbox(x,1.08,z+direction*.49,.18,.014,.20,0x80d9f0,-7);
 pbox(x,.62,z+direction*.84,.19,.15,.028,0x64e7a1,-7);
 pbox(x,.73,z-direction*.18,.43,.36,.05,0x425d62,-4);
}
function buildHachikoPart(){
 // continuous streetscape and compressed crossing (walkable plaza section)
 pbox(-28,-.025,-42,30,.10,14,0x41494b,-3);
 for(let i=0;i<17;i++)pbox(-41.5+i*1.65,.035,-42,1.05,.02,8.8,0xdadbd0,-4);
 pbox(-28,.03,-35.6,30,.13,.50,0x969b99,-3);
 for(let x=-42;x<=-14;x+=3.6)bollard(x,-35);
 for(let x=-58,i=0;x<53;x+=12,i++)streetFacade(x,-56,11.65,13+(i%4)*5,i);
 // tall independent storefront volumes and balconies around the plaza
 for(let z=-29,i=0;z<15;z+=11,i++){pbox(-47,10+(i%3),z,7,20+(i%3)*2,10,0x6f797f,-3);for(let y=2;y<20;y+=2.7)for(let zz=z-3.3;zz<z+4;zz+=2.5)pbox(-43.47,y,zz,.04,1.9,2.15,0x354a55,-6);}
 pSign(-28,13.4,-52.9,9.1,2.2,'z','SHIBUYA','CITY GATE  /  渋谷',0xf89554);
 pSign(-5,8.5,-52.9,8.8,1.2,'z','街の交差点','TOKYO  •  NIGHT & DAY',0x3aa6b0);
 pSign(19,12.0,-52.9,8.2,2.1,'z','SHIBUYA','CROSSING DISTRICT',0x789dca);
 // original city-facing station wall, canopy and long pedestrian passage
 pbox(-12,6.9,-7,1.1,6.1,23,0xc3c6c4,-3);
 for(let z=-20;z<4;z+=3.9){pbox(-12.61,6.9,z,.06,3.3,3.4,0x4d616d,-6);pbox(-12.69,6.9,z+1.8,.09,3.4,.10,0x97a2a4,-2);}
 pbox(-11,4.22,-20,3.4,.25,15.8,0x69777d,-2);
 for(let z=-27;z<-12;z+=3.9){pbox(-12.5,1.98,z,.38,3.96,.38,0xbfc4c2,-3);pbox(-12.5,3.87,z+.8,2.9,.07,.17,0xf2f5e7,-7);}
 pSign(-13.1,3.22,-20,7.1,.69,'x','渋谷駅  SHIBUYA','ハチ公口  Hachiko Exit',0x6caf50);
 // bulk station architecture, continuous corridor roof & sign bridges
 pbox(6,4.5,-18,38,.35,13,0xa4b0b5,-2);
 for(let x=-11;x<27;x+=4.2){pbox(x,3.39,-20,.22,.16,11.5,0x59666d,-2);pbox(x,3.32,-20,.11,.08,6.4,0xfff3d9,-7);}
 for(let x=-10;x<=26;x+=6){pbox(x,.02,-20,5.9,.035,.11,0xe0bc4c,-4);pbox(x,.02,-24.1,5.9,.035,.32,0xe1b53d,-4);}
 pSign(-4,2.92,-20,6.8,.66,'x','JR ハチ公改札 →','宮益坂口 / MIYAMASUZAKA',0x67ad51);
 pSign(16,2.92,-20,6.6,.66,'x','← ハチ公広場','SCRAMBLE CROSSING',0xd5a54b);
 // 2025-era interpretation: ticket machines BEFORE gate array
 for(let x of [10.25,11.45,12.65,13.85]){
  pbox(x,.92,-13.7,1.06,1.84,.80,0x99a7a5,-2,true);pbox(x,1.38,-13.24,.78,.54,.035,0x152f3c,-4);
  pbox(x,1.41,-13.21,.65,.34,.018,0x70b9d5,-7);pbox(x,.95,-13.20,.57,.11,.025,0x38474b,-4);pbox(x,.69,-13.2,.25,.075,.045,0x2e373a,-4);
 }
 pSign(12,2.36,-13.69,4.9,.55,'z','きっぷうりば','TICKETS · 入場券',0x529e57);
 // Free pass checkpoint: row of real passable lanes + solid side partitions.
 for(let x=-4.4;x<=14.5;x+=1.35)gateMachine(x,-5,1);
 pSign(5,2.82,-5,11.5,.62,'z','JR ハチ公改札','1・2 山手線   |   3・4 埼京線・湘南新宿ライン',0x55a84b);
 pbox(-4.8,.59,-3.4,.23,1.18,2.6,0x839196,-3,true);pbox(14.8,.59,-3.4,.23,1.18,2.6,0x839196,-3,true);
 for(let x=-3;x<14;x+=3) {pbox(x,.016,-2.2,2.8,.034,.30,0xd1af37,-4);pbox(x,.016,-8.1,2.8,.034,.30,0xd1af37,-4);}
 // taxiway / benches / planter / realistic lampposts, non-copy dog sculpture
 tree(-37,-14,0);tree(-22,-30,1);tree(-36,-31,2);
 for(let x of [-38.5,-18.5]) {pbox(x,.42,-8,3,.12,.76,0x957857,-9,true);pbox(x,.69,-8.4,3,.47,.09,0x957857,-9);for(let o of [-1.2,1.2])pbox(x+o,.20,-8,.08,.4,.6,0x566368,-2);}
 pbox(-37,.42,-24,1.6,.84,1.5,0x7b8179,-3,true);pbox(-37,.86,-24,1.67,.11,1.57,0x99978a,-3);
 const dog=(x,y,z)=>V(-37+x,.88+y,-24+z), bronze=0x70644a;
 ellipsoid(dog,V(0,.35,.02),.23,.37,.27,bronze,16,10);
 ellipsoid(dog,V(0,.69,-.09),.19,.19,.22,bronze,16,9);
 ellipsoid(dog,V(0,.63,-.26),.105,.10,.13,bronze,12,8);
 for(let s of [-1,1]){tube(dog(s*.105,.26,-.13),dog(s*.14,.055,-.15),.07,.065,bronze);tube(dog(s*.12,.75,-.06),dog(s*.14,.91,-.01),.095,.012,bronze);}
 tube(dog(0,.27,.22),dog(.21,.42,.31),.067,.04,bronze);tube(dog(.21,.42,.31),dog(.17,.56,.23),.04,.02,bronze);
 for(let x of [-42,-15])for(let z=-32;z<-5;z+=9){pbox(x,2.5,z,.12,5,.12,0x59686c,-2,true);pbox(x,4.98,z,.85,.17,.36,0xbac6c6,-2);pbox(x,4.86,z,.74,.06,.29,0xfff4d5,-7);}
 // Additional information panel, handrails and subway entrance (interaction at original portal).
 pbox(-25,2.1,-26.2,3.9,.57,.20,0x304b4e,-4);sign(-25,2.1,-26.08,3.75,.51,'z',tile('地下鉄 / 東急線','B1F  地下自由通路',0x4fad9d));
}
