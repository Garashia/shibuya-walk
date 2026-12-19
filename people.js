'use strict';
// Articulated original characters. Each limb has a tapered cross-section,
// with separate shoulders, knees, hands, coat and hair.
function cross3(a,b){return V(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])}
function tube(a,b,r1,r2,c,n=9,flatness=1){
 const u=norm(sub(b,a)),x=norm(cross3(u,abs(u[1])>.9?V(0,0,1):up)),z=norm(cross3(u,x));
 const at=(p,r,j)=>add(p,add(mul(x,r*cos(j*TAU/n)),mul(z,r*flatness*sin(j*TAU/n))));
 for(let i=0;i<n;i++){
  const pts=[at(a,r1,i),at(a,r1,i+1),at(b,r2,i+1),at(b,r2,i)],cols=[i,i+1,i+1,i].map(k=>material(c,.82+.20*cos(k*TAU/n-.65)));
  for(let k of [0,1,2,0,2,3])batch.data.push(...pts[k],...cols[k],0,0,0,zone);
  quad(a,at(a,r1,i),at(a,r1,i+1),a,material(c,.64));quad(b,at(b,r2,i+1),at(b,r2,i),b,material(c,1.04))
 }
}
function ellipsoid(at,center,rx,ry,rz,c,n=12,m=7){
 const p=(i,j)=>{let a=i*TAU/n,b=-PI/2+j*PI/m;return at(center[0]+rx*cos(b)*cos(a),center[1]+ry*sin(b),center[2]+rz*cos(b)*sin(a))};
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){let pts=[p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1)],cols=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([k,l])=>material(c,.78+.18*cos(k*TAU/n+.9)*sin(l*PI/m)+.14*l/m));for(let k of [0,1,2,0,2,3])batch.data.push(...pts[k],...cols[k],0,0,0,zone)}
}
function human(p,yaw,phase,walk,coat,hair,isHero=false){
 const bob=.018*walk*cos(phase*2),a=(x,y,z)=>add(p,rotate(V(x,y+bob,z),yaw)),skin=isHero?0xd3af97:0xbb9b80;
 const cloth=isHero?0x343943:0x384047,trim=isHero?0x64dce0:material(coat,1.2);
 // Trapezoidal jacket, fitted waist and sturdy utility belt.
 const rings=[[.77,.16,.118],[.92,.157,.116],[1.08,.139,.107],[1.28,.184,.127],[1.39,.193,.103],[1.43,.107,.083]];
 function ring(i,j){let [y,w,d]=rings[j],t=i*TAU/12;return a(w*cos(t),y,d*sin(t))}
 for(let k=0;k<rings.length-1;k++)for(let i=0;i<12;i++)quad(ring(i,k),ring(i+1,k),ring(i+1,k+1),ring(i,k+1),material(coat,.78+.22*cos(i*TAU/12+.5)));
 const B=(x,y,z,w,h,d,c)=>box(a(x,y,z),w,h,d,c,yaw);
 B(0,.94,0,.316,.051,.245,0x222f38);B(0,.94,-.132,.079,.041,.017,0x919eaa);
 // Collar and diagonal front zipper, upper seam and luminous shoulder marks.
 for(let side of [-1,1]){
  quad(a(side*.05,1.43,-.095),a(side*.15,1.35,-.118),a(side*.075,1.22,-.127),a(side*.018,1.40,-.136),0x65717b);
  B(side*.173,1.355,.026,.082,.037,.12,trim);
  B(side*.09,1.14,-.121,.084,.021,.009,0x79838c)
 }
 B(0,1.19,-.131,.014,.34,.012,0x9aa6ac);
 if(isHero){
  for(let side of [-1,1]){
   const sway=.033*sin(phase+side)*walk;
   quad(a(side*.156,.94,.11),a(side*.025,.94,.126),a(side*.04,.66,.146+sway),a(side*.178,.64,.102+sway),material(coat,.8));
   quad(a(side*.157,.94,.10),a(side*.188,.89,0),a(side*.199,.68,.016+sway),a(side*.178,.64,.102+sway),material(coat,.68))
  }
  B(0,1.30,.118,.15,.085,.025,0x1e333a);B(0,1.30,.135,.10,.012,.008,trim);
  B(.168,.81,-.008,.09,.16,.115,0x333d46)
 }
 for(let side of [-1,1]){
  let t=sin(phase+(side<0?PI:0))*walk,forward=-.155*t;
  const hip=a(.087*side,.85,0),knee=a(.10*side,.45,forward*.68),ankle=a(.10*side,.13,forward*1.65+.02);
  tube(hip,knee,.093,.074,cloth,10,.9);tube(knee,ankle,.074,.058,cloth,10,.87);
  tube(ankle,a(.10*side,.065,forward*1.65+.017),.071,.078,0x222a33,9,1.1);
  B(side*.10,.068,forward*1.65-.037,.151,.118,.247,0x242c33);
  B(side*.10,.019,forward*1.65-.037,.158,.034,.257,0x121a22);
  const shoulder=a(side*.202,1.35,0),elbow=a(side*.237,1.10,-forward*.66),wrist=a(side*.22,.91,-forward*1.44-.01);
  tube(shoulder,elbow,.071,.052,coat,9,.94);tube(elbow,wrist,.052,.044,coat,9,.94);
  tube(wrist,a(side*.22,.831,-forward*1.44-.015),.046,.037,isHero?0x202933:skin,8,.9);
  if(isHero)tube(a(side*.22,.98,-forward*1.25),wrist,.054,.05,0x65717b,8)
 }
 tube(a(0,1.40,0),a(0,1.52,0),.052,.057,skin,9);
 ellipsoid(a,V(0,1.64,-.012),.111,.145,.104,skin,12,8);
 // Hair cap / asymmetric dark bob. Face remains visible from the front.
 for(let j=0;j<4;j++)for(let k=0;k<16;k++){
  const b0=.13+j*.35,b1=.13+(j+1)*.35;
  const pos=(i,b)=>{const t=i*TAU/16;return a(.122*cos(t)*sin(b),1.668+.141*cos(b),.012+.113*sin(t)*sin(b))};
  quad(pos(k,b0),pos(k+1,b0),pos(k+1,b1),pos(k,b1),material(hair,.82+.24*cos(k*TAU/16+.8)))
 }
 if(isHero){
  for(let i=0;i<12;i++){
   let a0=i*TAU/12,a1=(i+1)*TAU/12;if(sin((a0+a1)/2)<-.30)continue;
   const pt=(t,y,r)=>a(.125*cos(t)*r,y,.014+.113*sin(t)*r);
   quad(pt(a0,1.65,1),pt(a1,1.65,1),pt(a1,1.43+.065*cos(a1),.84),pt(a0,1.43+.065*cos(a0),.84),material(hair,.91+.26*cos(a0)));
  }
  quad(a(-.105,1.74,-.045),a(.034,1.78,-.104),a(-.032,1.64,-.118),a(-.112,1.58,-.071),material(hair,1.12));
 }else for(let s of [-1,1])B(.105*s,1.61,.01,.031,.12,.15,hair);
 for(let s of [-1,1]){
  B(s*.042,1.658,-.106,.042,.013,.012,0x252b32);
  B(s*.042,1.673,-.103,.051,.009,.009,hair);
  if(isHero)B(s*.114,1.596,.004,.014,.038,.019,0x9cdad9)
 }
 B(0,1.584,-.106,.042,.010,.011,0x995b57);
 if(isHero){B(.107,1.664,.02,.023,.045,.057,0x526e79);B(.116,1.666,.02,.008,.026,.036,0x65f9ea)}
}
function drawPeople(){
 batch=movable;zone=-1;
 for(let p of people){if(len(sub(p.p,cam))>50)continue;human(p.p,p.angle,0,0,p.coat,p.hair,false)}
 if(avatarError)heroBody();
}
