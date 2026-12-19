'use strict';
// Hand-authored face atlas: independent skin, eye and makeup artwork,
// mapped onto a shaped 3D head. Three expression frames share geometry.
function paintFace(g,blink){
 // Only diffuse skin and makeup; there are no painted eyes, lashes, lips or nostrils.
 const C=(x,y,r,col)=>{let gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(255,130,126,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,r*2,r*2)};
 let skin=g.createLinearGradient(0,0,0,512);skin.addColorStop(0,'#f4d3bd');skin.addColorStop(.58,'#ffdfc9');skin.addColorStop(1,'#f3c1ac');g.fillStyle=skin;g.fillRect(0,0,512,512);
 C(118,292,86,'rgba(221,126,131,.31)');C(394,292,86,'rgba(221,126,131,.31)');
 C(256,300,38,'rgba(255,245,223,.38)');C(256,437,58,'rgba(255,233,205,.15)');
 for(let side of [-1,1])C(256+side*99,213,68,'rgba(166,98,112,.21)');
 // Small original cosmetic circuit at the temple, not a facial photograph.
 g.strokeStyle='#578d9c';g.lineWidth=3;g.lineCap='round';g.beginPath();g.moveTo(443,245);g.lineTo(434,263);g.lineTo(444,281);g.lineTo(438,307);g.stroke();
}

// Arbitrary UV triangle: front projection of the painted face follows its
// actual deformed skull geometry, including the projecting nose and jaw.
function faceQuad(pts,uv,tile,normals){
 const dst=batch.data;
 for(let i of [0,1,2,0,2,3]){let p=pts[i],u=(tile%4+.006+.988*clamp(uv[i][0]))*.25,v=(floor(tile/4)+.006+.988*clamp(uv[i][1]))*.2;dst.push(...p,...normals[i].map(n=>n*.5+.5),u,v,2.1,zone)}
}
// Smoothly interpolate the artist-designed cross sections in height. A
// deliberately designed continuous normal replaces triangle-derived lighting.
function heroHead(A,blink,headYaw,headPitch,breath,hi=true){
 const ctr=V(0,1.658,0),h=(x,y,z)=>{let v=V(x,y-ctr[1],z),cp=cos(headPitch),sp=sin(headPitch);v=V(v[0],v[1]*cp-v[2]*sp,v[1]*sp+v[2]*cp);v=rotate(v,headYaw);return A(v[0],v[1]+ctr[1],v[2])};
 const control=[[1.490,.006,.020,-.013],[1.493,.034,.049,-.012],[1.502,.063,.073,-.009],[1.517,.085,.090,-.006],[1.540,.105,.105,-.002],[1.568,.118,.116,.003],[1.595,.127,.121,.008],[1.626,.130,.121,.009],[1.654,.125,.117,.012],[1.684,.123,.115,.014],[1.718,.119,.113,.016],[1.752,.107,.106,.018],[1.790,.083,.088,.020],[1.818,.049,.057,.021],[1.834,.004,.011,.021]];
 const rows=[],subdiv=hi?3:1;for(let j=0;j<control.length-1;j++)for(let q=0;q<subdiv;q++){let t=q/subdiv,c0=control[max(0,j-1)],c1=control[j],c2=control[j+1],c3=control[min(control.length-1,j+2)];rows.push(c1.map((v,k)=>k===0?v+(c2[k]-v)*t:.5*((2*v)+(-c0[k]+c2[k])*t+(2*c0[k]-5*v+4*c2[k]-c3[k])*t*t+(-c0[k]+3*v-3*c2[k]+c3[k])*t*t*t)))}rows.push(control.at(-1));
 const N=hi?64:32;
 // Evaluate the same surface for the skin, eyes, lips and brows.
 function profile(y){let j=0;while(j<control.length-2&&control[j+1][0]<y)j++;
  let c0=control[max(0,j-1)],c1=control[j],c2=control[j+1],c3=control[min(control.length-1,j+2)],
   t=clamp((y-c1[0])/(c2[0]-c1[0]));return c1.map((v,k)=>k===0?y:.5*((2*v)+(-c0[k]+c2[k])*t+(2*c0[k]-5*v+4*c2[k]-c3[k])*t*t+(-c0[k]+3*v-3*c2[k]+c3[k])*t*t*t))}
 function faceDepth(x,y,c,r=profile(y)){
  let z=r[3]-r[2]*c,front=max(0,c),G=(a,b)=>Math.exp(-(a*a+b*b));
  // Shallow eye sockets, cheekbones, bridge, tip, nostril wings and muzzle.
  z-=(.023*G(x/.020,(y-1.605)/.045)+.015*G(x/.022,(y-1.576)/.015))*front**6;
  z-=.006*G((abs(x)-.016)/.013,(y-1.574)/.010)*front**6;
  z+=.007*G((abs(x)-.052)/.035,(y-1.641)/.022)*front**4;
  z-=.008*G((abs(x)-.075)/.039,(y-1.595)/.030)*front;
  z-=.006*G(x/.034,(y-1.544)/.022)*front**4;
  return z;
 }
 function frontAt(x,y){let r=profile(y),c=sqrt(max(.001,1-(x/r[1])**2));return faceDepth(x,y,c,r)}
 function skull(i,j){let t=i*TAU/N,y=rows[j][0],x=rows[j][1]*sin(t),z=faceDepth(x,y,cos(t),rows[j]);
  // A softened geometric normal: actual profile gradients preserve the nose
  // and cheek volume, but the broad planes stay clean in anime lighting.
  let c=cos(t),n;
  if(c>.33&&abs(x)<rows[j][1]-.004&&y>1.5&&y<1.815){
   let d=.0015,dx=(frontAt(x+d,y)-frontAt(x-d,y))/(2*d),dy=(frontAt(x,y+d)-frontAt(x,y-d))/(2*d);
   let geom=norm(V(dx,dy,-1));n=norm(mix(V(sin(t)*.72,(y-1.64)*2.8,-c),geom,.34));
  }else n=norm(V(sin(t),clamp((y-1.64)*4,-.85,.85),-c));
  let u=(x+.133)/.266,w=0.;const marks=[[1.835,0],[1.70,.25],[1.638,.445],[1.582,.62],[1.545,.745],[1.487,.995]];
  for(let k=0;k<marks.length-1;k++){let [ya,va]=marks[k],[yb,vb]=marks[k+1];if(y<=ya&&(y>=yb||k===marks.length-2)){w=va+(vb-va)*clamp((ya-y)/(ya-yb));break;}}
  let sideAmt=clamp((.25-c)/.36);if(sideAmt>0)u=u+( (sin(t)>0?.985:.015)-u)*sideAmt;
  return {p:h(x,y,z),uv:[u,w],n}
 }
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<N;i++){let s=[skull(i,j),skull(i+1,j),skull(i+1,j+1),skull(i,j+1)];
  faceQuad(s.map(c=>c.p),s.map(c=>c.uv),16,s.map(c=>c.n));}
 // Independent curved eye surfaces, sculpted eyelids and eyebrows.
 // Each surface has matching topology in open, blink and speech morph targets.
 const modelQuad=(pts,uv,cols,mode=2.3)=>{
  for(let k of [0,1,2,0,2,3])batch.data.push(...pts[k],...rgb(cols[k]),...uv[k],mode,zone)
 };
 const solidQuad=(pts,c)=>modelQuad(pts,[[0,0],[0,0],[0,0],[0,0]],[c,c,c,c]);
 const surf=(x,y,offset)=>h(x,y,frontAt(x,y)-offset);
 const eyeN=hi?30:18,eyeM=hi?12:7;
 let closed=blink===1?1:0,talking=blink===2?1:0;
 for(let side of [-1,1]){
  const cx=.053,cy=1.643,w=.0385;
  const eyeY=(u,v)=>{
   let arc=max(0,1-u*u)**.65,center=cy+.0060*u;
   let top=center+(.0175*(1-closed)+.0007)*arc-.007*closed*arc,
       bot=center-(.0125*(1-closed)+.0007)*arc-.007*closed*arc;
   return bot+(top-bot)*v
  };
  const eyeP=(u,v,depth=0)=>{
   let x=side*(cx+u*w),y=eyeY(u,v),bulge=.0075*max(0,1-u*u)*sin(v*PI)*(1-closed);
   return surf(x,y,.0050+bulge+depth)
  };
  const eyeUV=(u,v)=>[u*.5+.5,(eyeY(u,v)-cy)/.054+.5];
  for(let i=0;i<eyeN;i++)for(let j=0;j<eyeM;j++){
   let a=-1+2*i/eyeN,b=-1+2*(i+1)/eyeN,v=j/eyeM,k=(j+1)/eyeM;
   let pts=[eyeP(a,v),eyeP(b,v),eyeP(b,k),eyeP(a,k)],uv=[eyeUV(a,v),eyeUV(b,v),eyeUV(b,k),eyeUV(a,k)];
   modelQuad(pts,uv,[0xffffff,0xffffff,0xffffff,0xffffff],2.2)
  }
  // Eyelids follow the same morph coordinates as the eye surface. The upper
  // lid is deliberately thicker on the outer third; no floating eye image.
  for(let i=0;i<eyeN;i++){
   let a=-1+2*i/eyeN,b=-1+2*(i+1)/eyeN;
   const edge=(u,v,out)=>{
    let x=side*(cx+u*w),y=eyeY(u,v),arc=max(0,1-u*u)**.5;
    let thick=v===1?(.0025+.0043*arc+.0028*max(0,u)):(.0008+.0009*arc);
    return surf(x,y+out*(v===1?thick:-thick),.0060+.0004*out);
   };
   solidQuad([edge(a,1,-.10),edge(b,1,-.10),edge(b,1,1),edge(a,1,1)],0x29233b);
   solidQuad([edge(a,0,-.3),edge(b,0,-.3),edge(b,0,1),edge(a,0,1)],0xae7279);
   // warm crease above the upper eye line, below the eyebrows.
   let crease=u=>surf(side*(cx+u*w*.91),eyeY(u,1)+.008*(1-u*u),.0028);
   if(i>1&&i<eyeN-2){let p=crease(a),q=crease(b);let p2=surf(side*(cx+a*w*.91),eyeY(a,1)+.0093*(1-a*a),.0029),q2=surf(side*(cx+b*w*.91),eyeY(b,1)+.0093*(1-b*b),.0029);solidQuad([p,q,q2,p2],0xc69091)}
   // Eyebrow: tapered, gentle arch in its own 3D ribbon.
   const brow=(u,v)=>{let x=side*(cx+u*w*.97),y=1.676+.005*(1-u*u)+.003*u-talking*.002;return surf(x,y+v*(.0015+.0044*(1-u*u)),.0026)};
   solidQuad([brow(a,-.45),brow(b,-.45),brow(b,.7),brow(a,.7)],0x35283e)
  }
  // Short actual tapered outer lash, tracks the eyelid on blink.
  for(let j=0;j<3;j++){
   let u=.70+j*.095,x=side*(cx+u*w),y=eyeY(u,1);
   let a=surf(x,y,.0063),b=surf(x+side*.004,y+.0018,.0064),
       c=surf(x+side*(.007-j*.001),y+.0058*(1-.55*closed),.0061);
   solidQuad([a,b,c,c],0x29233b);
  }
  // Nose wings and nostril recesses, shadowed but not painted dots.
  let x=side*.014,y=1.569;for(let i=0;i<12;i++){let a=i*TAU/12,b=(i+1)*TAU/12;
   let loc=t=>surf(x+.0032*cos(t),y+.0013*sin(t),.0014);
   solidQuad([surf(x,y,.0015),loc(a),loc(b),surf(x,y,.0015)],0xb47772);
  }
 }
 // Lips, mouth opening and the lip seam are separately deformed surfaces.
 const lipN=hi?36:20,lipW=.0315,mouthY=1.543;
 function lip(u,v,upper){
  let arc=max(0,1-u*u)**.8,cup=.0023*Math.exp(-(((abs(u)-.28)/.25)**2));
  let mid=mouthY+.0009*u*u-.0006*cos(u*PI)+talking*.0015*u*u;
  let gap=talking*.0062*arc,edge=upper?mid+gap:mid-gap;
  let height=upper?(.0035*arc+cup):.0055*arc;
  let x=u*lipW,y=edge+(upper?1:-1)*height*v;
  return surf(x,y,.0038+.0020*arc*sin(v*PI)*(.75+talking*.25))
 }
 for(let i=0;i<lipN;i++){
  let a=-1+2*i/lipN,b=-1+2*(i+1)/lipN;
  for(let j=0;j<3;j++){let v=j/3,k=(j+1)/3;
   for(let upper of [true,false]){
    let c=upper?mix(rgb(0xa65f68),rgb(0xdf9b99),v):mix(rgb(0xc98080),rgb(0xe8aaa1),v);
    let d=upper?mix(rgb(0xa65f68),rgb(0xdf9b99),k):mix(rgb(0xc98080),rgb(0xe8aaa1),k);
    modelQuad([lip(a,v,upper),lip(b,v,upper),lip(b,k,upper),lip(a,k,upper)],[[0,0],[0,0],[0,0],[0,0]],[c,c,d,d])
   }
  }
  // The interior follows the same target positions; seam remains subtle.
  let pa=lip(a,0,true),pb=lip(b,0,true),pc=lip(b,0,false),pd=lip(a,0,false);
  if(!talking){pc=add(pc,V(0,-.0011,0));pd=add(pd,V(0,-.0011,0))}
  solidQuad([pa,pb,pc,pd],0x794853)
 }
 for(let side of [-1,1]){
  ellipsoid(h,V(side*.129,1.611,.016),.019,.040,.025,0xdca795,22,14);
  ellipsoid(h,V(side*.143,1.613,.014),.005,.024,.014,0xa96570,16,12);
  ellipsoid(h,V(side*.143,1.586,.004),.008,.010,.008,0x64bcca,16,10);
 }
 // Indigo cut: actual tapered, curved volumes, not hair cards.
 const hair=0x27283d;
 const capN=hi?52:28,capR=hi?12:7;
 for(let j=0;j<capR;j++)for(let k=0;k<capN;k++){
  let t=(k+.5)*TAU/capN;
  const pt=(i,r)=>{let a=i*TAU/capN,f=clamp((cos(a)+.15)/.80);f=f*f*(3-2*f);let lim=2.29-(1.24-.15*sin(a*2))*f,b=r/capR*lim;return h(.156*sin(a)*sin(b),1.682+.178*cos(b),.025-.153*cos(a)*sin(b))};
  quad(pt(k,j),pt(k+1,j),pt(k+1,j+1),pt(k,j+1),material(hair,.7+.4*sin(t+.9)**2+.12*j/12));
 }
 // Each stylised lock is a smoothly tapered elliptical swept section.
 const strand=(P,w,d,c,twist=0)=>{const at=t=>{let q=1-t;return add(add(mul(P[0],q**3),mul(P[1],3*q*q*t)),add(mul(P[2],3*q*t*t),mul(P[3],t**3)))};
  const section=(t,i,offset=1)=>{let p=at(t),dir=norm(sub(at(min(1,t+.015)),at(max(0,t-.015)))),side=norm(cross3(dir,V(0,0,1))),upv=norm(cross3(dir,side)),taper=(.48+.74*sin(PI*t))*(1-t)**.6+.01;let a=i*TAU/12+twist*t;return h(...add(p,add(mul(side,w*taper*cos(a)*offset),mul(upv,d*taper*sin(a)*offset))))};
  const colorAt=(t,i)=>{let a=i*TAU/12+twist*t;let sheen=max(0,cos(a-.7))**4*(.24+.46*sin(PI*t)**2);
   let base=rgb(c),detail=.78+.15*cos(a+.5)+.09*sin(i*1.7+t*19);return [base[0]*detail+sheen*.18,base[1]*detail+sheen*.12,base[2]*detail+sheen*.24]};
  let segments=hi?18:9;for(let j=0;j<segments;j++)for(let i=0;i<12;i++){
   let t=j/segments,u=(j+1)/segments,pts=[section(t,i),section(t,i+1),section(u,i+1),section(u,i)],cols=[colorAt(t,i),colorAt(t,i+1),colorAt(u,i+1),colorAt(u,i)];
   for(let k of [0,1,2,0,2,3])batch.data.push(...pts[k],...cols[k],(i+(k===1||k===2?1:0))/12,k<2?t:u,0,zone);
  }
  for(let n of (hi?[1.4,2.1,3.5,7.6,8.2]:[2.1,7.6]))for(let j=1;j<segments-2;j++){let t=j/segments,u=(j+1)/segments;quad(section(t,n,1.005),section(t,n+.055,1.005),section(u,n+.055,1.005),section(u,n,1.005),material(c,1.08+.23*sin(j*PI/18)))}
 };
 const locks=[
 [[.038,1.842,-.001],[-.016,1.865,-.096],[-.097,1.759,-.147],[-.117,1.665,-.086],.041,.025,0x34305d],
 [[.045,1.85,-.021],[.014,1.8,-.14],[-.044,1.766,-.151],[-.092,1.704,-.125],.027,.018,0x45406b],
 [[.030,1.84,-.004],[-.006,1.81,-.13],[-.088,1.747,-.143],[-.123,1.714,-.094],.021,.011,0x1baed8],
 [[.052,1.855,.005],[.098,1.805,-.055],[.132,1.75,-.086],[.122,1.59,-.044],.042,.024,0x2e2b53],
 [[.063,1.85,.029],[.13,1.816,.004],[.151,1.72,.034],[.118,1.573,.051],.038,.022,0x302c52],
 [[-.016,1.85,.021],[-.106,1.834,.037],[-.159,1.72,.009],[-.100,1.492,.055],.042,.026,0x292c51],
 [[-.02,1.837,.045],[-.12,1.82,.102],[-.124,1.70,.153],[-.064,1.57,.139],.057,.025,0x393357],
 [[.034,1.846,.044],[.12,1.802,.101],[.145,1.67,.131],[.074,1.502,.099],.049,.025,0x38315c],
 [[.01,1.851,.019],[-.01,1.837,.13],[.029,1.73,.16],[.017,1.469,.112],.061,.025,0x303157],
 [[.005,1.84,.035],[-.063,1.859,.11],[-.087,1.747,.16],[-.105,1.62,.13],.031,.018,0x4a3c76],
 [[.050,1.85,.02],[.088,1.856,.004],[.131,1.818,.042],[.146,1.755,.061],.024,.016,0x595174],
 [[-.005,1.848,.005],[-.056,1.870,.027],[-.12,1.826,.042],[-.154,1.758,.036],.019,.014,0x44365f]
 ];
 for(let [p0,p1,p2,p3,w,d,c] of locks){p3=add(p3,V(breath*.002,0,breath*.003));strand([p0,p1,p2,p3],w,d,c)}
 strand([V(.024,1.843,-.026),V(.006,1.828,-.151),V(-.052,1.765,-.169),V(-.102,1.705,-.118)],.006,.004,0x37a5c8);
 strand([V(.019,1.840,-.061),V(-.018,1.790,-.164),V(-.085,1.722,-.165),V(-.121,1.647,-.099)],.033,.015,0x38345c);
 strand([V(.037,1.838,-.057),V(.006,1.788,-.165),V(-.031,1.723,-.170),V(-.072,1.680,-.137)],.025,.013,0x47406e);
 strand([V(.045,1.837,-.045),V(.071,1.798,-.156),V(.095,1.732,-.155),V(.122,1.648,-.105)],.027,.015,0x37335b);
 strand([V(.051,1.832,-.059),V(.067,1.790,-.166),V(.092,1.722,-.161),V(.116,1.663,-.115)],.007,.005,0x1ba6c6);
 strand([V(.060,1.839,.018),V(.125,1.79,-.042),V(.147,1.665,-.06),V(.119,1.515,-.041)],.023,.013,0x393452);
 strand([V(-.045,1.839,.027),V(-.122,1.803,-.009),V(-.155,1.69,.004),V(-.115,1.511,-.02)],.022,.014,0x3b3454);
 strand([V(.052,1.838,.010),V(.132,1.793,-.029),V(.153,1.695,-.039),V(.128,1.607,-.044)],.005,.003,0x199bbc);

}
// Motion controller: two-bone IK leg solve, stance-phase foot contacts in
// world space, smooth swing trajectory and predictive foot placement.
const gait={feet:[],distance:0,turn:0,speed:0,look:0,lookPitch:0,lean:0,lastX:0,lastZ:0,settled:true,runCycle:0,running:false,runBlend:0};
function resetGait(){gait.feet=[];gait.speed=0;gait.running=false;gait.runBlend=0;gait.runCycle=0;gait.settled=true;gait.lastX=player.x;gait.lastZ=player.z}
function footWorld(side,z=0){const p=add(V(player.x,.115,player.z),rotate(V(side*.103,0,z),player.angle));p[1]+=groundAt(p[0],p[2]);return p}
function animateGait(dt,traveled,delta){
 let speed=dt>0?traveled/dt:0;gait.speed+=(speed-gait.speed)*min(1,dt*10);gait.turn+=(delta-gait.turn)*min(1,dt*8);
 if(!gait.feet.length||hypot(player.x-gait.lastX,player.z-gait.lastZ)>1.25){
  gait.feet=[{p:footWorld(-1),from:footWorld(-1),to:footWorld(-1),u:0,swing:false,side:-1,yaw:player.angle,fromYaw:player.angle,toYaw:player.angle},{p:footWorld(1),from:footWorld(1),to:footWorld(1),u:0,swing:false,side:1,yaw:player.angle,fromYaw:player.angle,toYaw:player.angle}];gait.settled=true;
 }
 gait.lastX=player.x;gait.lastZ=player.z;
 let runTarget=clamp((gait.speed-2.15)/1.25);gait.runBlend+=(runTarget-gait.runBlend)*min(1,dt*8);
 if(gait.runBlend>.50||gait.running&&gait.runBlend>.25){
  if(!gait.running){gait.running=true;gait.runCycle=0;for(let f of gait.feet){f.runPhase=-1;f.runStance=false;}}
  // Running: 34% stance, 66% swing; opposite foot phases allow true flight.
  let cycle=clamp(gait.speed/1.65,1.65,2.65);gait.runCycle=(gait.runCycle+dt*(1.45+.22*runTarget))%1.;gait.flightLift=0;
  for(let f of gait.feet){
    let phase=(gait.runCycle+(f.side>0?.5:0))%1,stance=phase<.37;
    if(stance){
      if(!f.runStance){f.p=footWorld(f.side,-cycle*.17);f.yaw=player.angle;f.runStance=true;}
      f.swing=false;f.u=0;f.toe=clamp((phase-.24)/.13); // anchored touchdown, then toe-off
    }else{
      let u=(phase-.37)/.63; f.toe=0;
      if(f.runStance||f.runPhase<0){f.from=f.p.slice();f.fromYaw=f.yaw;f.runStance=false;}
      // Predict touchdown from remaining duration and root travel.
      let target=footWorld(f.side,-(cycle*.17+cycle*.66*(1-u)));
      let a=u*u*(3-2*u);f.p=mix(f.from,target,a);
      // Fast heel recovery at toe-off; knee comes forward, then reaches for touchdown.
      let tuck=u<.36?sin((u/.36)*PI/2):cos(((u-.36)/.64)*PI/2);
      f.p[1]+=max(0,tuck)**1.3*(.45+.09*gait.runBlend);f.yaw=f.fromYaw+atan2(sin(player.angle-f.fromYaw),cos(player.angle-f.fromYaw))*a;
      f.swing=true;f.u=u;
    }
    f.runPhase=phase; if(phase>.37&&phase<.5)gait.flightLift=max(gait.flightLift,.13*sin(PI*(phase-.37)/.13));
  }
 }else{
  if(gait.running){gait.running=false;for(let f of gait.feet){f.from=f.p.slice();f.to=footWorld(f.side);f.fromYaw=f.yaw;f.toYaw=player.angle;f.swing=true;f.u=0;}}
 let moving=gait.speed>.10,duration=clamp(.35-gait.speed*.056,.24,.35),stepLen=clamp(gait.speed*duration+.16,.16,.62);
 // The support foot remains stationary; only one swing foot is lifted.
 for(let f of gait.feet)if(f.swing){
  let support=gait.feet.find(k=>k!==f&&!k.swing),supportReach=support?hypot(support.p[0]-player.x,support.p[2]-player.z):0;
  f.u=min(1,f.u+dt/duration*(1+clamp((supportReach-.35)*7,0,2)));let a=f.u*f.u*(3-2*f.u);
  f.p=mix(f.from,f.to,a);f.yaw=f.fromYaw+atan2(sin(f.toYaw-f.fromYaw),cos(f.toYaw-f.fromYaw))*a;f.p[1]+=sin(PI*f.u)**1.45*(moving?.105:.045);
  if(f.u>=1){f.p=f.to.slice();f.swing=false;}
 }
 if(!gait.feet.some(f=>f.swing)){
  let candidates=gait.feet.map(f=>({f,err:len(sub(f.p,footWorld(f.side)))+.10*abs(atan2(sin(player.angle-f.yaw),cos(player.angle-f.yaw))),behind:rotate(sub(f.p,V(player.x,.115,player.z)),-player.angle)[2]})).sort((a,b)=>b.err-a.err);
  let c=candidates[0];
  if((moving&&(c.behind>.14||c.err>.29||gait.settled))||(!moving&&c.err>.045)){
   let f=c.f;f.from=f.p.slice();f.fromYaw=f.yaw;f.toYaw=player.angle;f.to=footWorld(f.side,moving?-stepLen:0);f.u=0;f.swing=true;gait.settled=false;
  }else if(!moving)gait.settled=true;
 }
 }
 // Rotate head towards interaction without snapping; a restrained idle scan.
 let desired=0;if(active?.p||focusTarget?.p){let p=(active||focusTarget).p;let d=atan2(p[0]-player.x,-(p[2]-player.z))-player.angle;desired=clamp(atan2(sin(d),cos(d)),-.85,.85);}
 else desired=.13*sin(time*.53)+.045*sin(time*1.7);
 gait.look+=(desired-gait.look)*min(1,dt*4);gait.lookPitch+=(0-gait.lookPitch)*min(1,dt*4);
 gait.lean+=(clamp(gait.speed*.022,0,.11)+gait.runBlend*.15-gait.lean)*min(1,dt*6);
}
function twoBone(hip,ankle,pole,l1,l2){
 let v=sub(ankle,hip),d=clamp(len(v),.045,l1+l2-.003),dir=norm(v),a=(l1*l1-l2*l2+d*d)/(2*d),height=sqrt(max(0,l1*l1-a*a)),bend=norm(sub(pole,mul(dir,dot(pole,dir))));return add(hip,add(mul(dir,a),mul(bend,height)))
}
function heroBody(){
 let p=V(player.x,player.ground,player.z),yaw=player.angle,walk=clamp(gait.speed/1.9),run=gait.runBlend,cyc=gait.running?gait.runCycle*TAU:player.phase,breath=sin(time*2.1),sway=.015*walk*sin(cyc),bob=.014*walk*cos(cyc*2)+.004*breath-.04*walk+run*(.024+.061*cos(cyc*2-TAU*.84));
 const stanceReach=max(0,...gait.feet.filter(f=>!f.swing).map(f=>hypot(f.p[0]-player.x,f.p[2]-player.z)));bob-=clamp((stanceReach-.33)*.20,0,.046);let hipsY=.89+bob,torsoAngle=.055*walk*sin(cyc)+gait.turn*.06,lean=gait.lean;
 const A=(x,y,z)=>add(p,rotate(V(x+sway,y+bob,z-(y-.8)*lean),yaw+(y>1.02?torsoAngle:0)));
 const E=(x,y,z)=>A(x,y,z);
 const B=(x,y,z,w,h,d,c,turn=0,tilt=0)=>box(A(x,y,z),w,h,d,c,yaw+turn,tilt);
 const navy=0x202b3e,red=0x543347,redLight=0x7d4e68,shade=0x152334,trim=0x75e7ec,metal=0x9bafb8;
 // Fitted utility jacket and tailored trousers: variable rings, shoulders, seams.
 const rings=[[.89,.169,.111],[.97,.149,.103],[1.04,.137,.100],[1.15,.151,.113],[1.25,.175,.126],[1.34,.197,.113],[1.40,.174,.098],[1.44,.111,.076]];
 const R=(i,j)=>{let [y,w,d]=rings[j],t=i*TAU/32;return A(w*cos(t),y,d*sin(t))};
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<32;i++){let t=(i+.5)*TAU/32,c=(j>=4&&sin(t)>-.2)?red:navy;{let pts=[R(i,j),R(i+1,j),R(i+1,j+1),R(i,j+1)];let cols=[i,i+1,i+1,i].map(k=>material(c,.85+.18*cos(k*TAU/32+.7)));for(let k of [0,1,2,0,2,3])batch.data.push(...pts[k],...cols[k],0,0,0,zone)}}
 // Turtleneck, separate collar lapels, asymmetrical smart fabric panels.
 tube(A(0,1.36,0),A(0,1.50,-.005),.075,.055,0x303846,20);
 for(let side of [-1,1]){
  quad(A(side*.035,1.44,-.072),A(side*.134,1.38,-.109),A(side*.070,1.32,-.121),A(side*.015,1.38,-.106),redLight);
  quad(A(side*.131,1.32,-.094),A(side*.186,1.35,-.087),A(side*.146,1.20,-.108),A(side*.098,1.23,-.119),0x425066);
  B(side*.137,1.335,.085,.088,.032,.02,trim);
  B(side*.12,1.15,-.115,.042,.009,.008,0x627986);
 }
 B(0,1.19,-.126,.007,.34,.009,0x637782);B(0,1.34,-.134,.015,.026,.011,trim);
 B(0,.93,0,.326,.063,.233,shade);B(0,.93,-.129,.095,.048,.016,0x9db9bd);
 B(.167,.87,.002,.082,.16,.127,0x4f5364);B(.173,.90,-.064,.043,.043,.015,trim);
 // Back yoke, luminous chevron and layered jacket panels with lagging swing.
 B(0,1.29,.12,.17,.08,.025,0x303a4d);B(0,1.29,.144,.096,.012,.007,trim);
 for(let side of [-1,1]){
  let flutter=.017*walk*sin(cyc+side+.8)+.008*sin(time*2+side);
  for(let k=0;k<7;k++){let u=k/7,v=(k+1)/7;const tail=(t,z)=>A(side*(.027+.139*t),.69+.16*t+.013*sin(t*PI),z+.02*sin(t*PI)+flutter);quad(A(side*(.028+.129*u),.94,.117),A(side*(.028+.129*v),.94,.117),tail(v,.145),tail(u,.145),material(red,.72+.20*u))}
  // IK feet are in world coordinates, hips share the animated pelvis.
  let f=gait.feet.find(f=>f.side===side),ankle=f?f.p:footWorld(side),hip=add(p,rotate(V(side*.089+sway,hipsY,0),yaw));
  let knee=twoBone(hip,ankle,rotate(V(0,0,-1),yaw),.427,.413);
  tube(hip,knee,.097,.070,navy,18,.94);ellipsoid((x,y,z)=>add(knee,V(x,y,z)),V(),.068,.071,.064,shade,12,7);
  tube(knee,ankle,.065,.045,0x29364a,18,.90);
  let lift=f?.swing?sin(PI*f.u):0,footYaw=f?.yaw??yaw,foot=add(ankle,rotate(V(0,-.045,-.061),footYaw));
  let toeTilt=mix([.19*lift,0,0],[f?.swing?(-.48*(1-f.u)+.24*f.u)*lift:-.20*clamp((f?.runPhase??0)/.34),0,0],run)[0];
  box(foot,.127,.118,.249,0x192334,footYaw,toeTilt);box(add(foot,V(0,-.054)),.137,.029,.258,0x0f1824,footYaw,toeTilt);
  box(add(ankle,rotate(V(0,.043,.011),yaw)),.118,.16,.115,0x243349,yaw);
  // Opposed arm swing around the shoulder with a bent elbow. During
  // running the upper arm rotates in the sagittal plane; the forearm is
  // flexed relative to it, never just a hand projected forwards.
  let phase=cyc+(side<0?0:PI),sag=.011*sin(time*1.8+side);
  let shoulder=A(side*.183,1.348,0);
  let walkAng=.32*walk*cos(phase),runAng=.84*cos(phase)-.09;
  let upper=walkAng*(1-run)+runAng*run,flex=(.04+.14*walk)*(1-run)+(1.35+.18*cos(phase))*run;
  let upperLen=.247,foreLen=.225;
  let le=V(side*.223,1.348-upperLen*cos(upper),upperLen*sin(upper));
  let lower=upper-flex,lw=add(le,V(-side*.027,-foreLen*cos(lower),foreLen*sin(lower)+sag));
  let elbow=A(...le),wrist=A(...lw);
  tube(shoulder,elbow,.060,.050,red,18,.94);ellipsoid((x,y,z)=>add(shoulder,V(x,y,z)),V(),.062,.064,.061,red,20,12);
  tube(elbow,wrist,.052,.039,navy,16,.91);
  tube(mix(elbow,wrist,.72),wrist,.049,.043,0x516175,16);
  // Gloves follow the lower arm; slight fist closure during running.
  let handDir=norm(sub(wrist,elbow)),handEnd=add(wrist,mul(handDir,.066-run*.012)),handSide=norm(cross3(handDir,rotate(V(0,0,1),yaw)));if(len(handSide)<.1)handSide=rotate(V(1,0,0),yaw);
  tube(wrist,handEnd,.038,.027,0x192334,16,.78);
  for(let i=0;i<4;i++){let at=add(handEnd,mul(handSide,(i-1.5)*.013));let tip=add(at,mul(handDir,.019-run*.009));tube(at,tip,.008,.006,0x263647,8);}
  let thumb=add(wrist,mul(handSide,-side*.033));tube(thumb,add(thumb,mul(handDir,.036)),.011,.008,0x263647,8);

 }
 tube(A(0,1.44,0),A(0,1.55,-.004),.050,.057,0xe2af9d,24);
 let b=(time+.4)%4.9,blink=b<.22?sin(PI*b/.22)**1.8:0,talk=active?(.35+.65*sin(time*5)**2):0;
 cachedHead(E,blink,talk,gait.look,gait.lookPitch+.016*breath-.05*run,breath+run*sin(cyc)*1.8);
}

// Pre-bake geometry and UVs per expression, update the articulated transform
// only at runtime. This avoids thousands of trigonometric evaluations per frame.
const headCache=[];
function cachedHead(A,blink,talk,hy,hp,breath){
 const hi=portraitMode||len(sub(cam,V(player.x,player.ground+1.65,player.z)))<2.5,idx=hi?0:3;
 for(let k=0;k<3;k++)if(!headCache[idx+k]){const old=batch,tmp={data:[]};batch=tmp;heroHead((x,y,z)=>V(x,y,z),k,0,0,0,hi);batch=old;headCache[idx+k]=new Float32Array(tmp.data)}
 const m=headCache[idx],mb=headCache[idx+1],mt=headCache[idx+2],dst=batch.data,cy=cos(hy),sy=sin(hy),cp=cos(hp),sp=sin(hp);
 const v=i=>m[i]+(mb[i]-m[i])*blink+(mt[i]-m[i])*talk;
 const org=A(0,1.65,0),ax=norm(sub(A(1,1.65,0),org)),az=norm(sub(A(0,1.65,1),org));
 for(let i=0;i<m.length;i+=10){
   let x=v(i),y=v(i+1)-1.658,z=v(i+2),yv=y*cp-z*sp,zv=y*sp+z*cp;
   if(z>.10&&y>.02)zv+=.0017*breath;
   let p=A(x*cy-zv*sy,yv+1.658,x*sy+zv*cy);
   let c=[m[i+3],m[i+4],m[i+5]];
   if(abs(m[i+8]-2.1)<.01){let nx=c[0]*2-1,ny=c[1]*2-1,nz=c[2]*2-1,ry=ny*cp-nz*sp,rz=ny*sp+nz*cp;
    let wx=nx*cy-rz*sy,wz=nx*sy+rz*cy,n=norm(add(add(mul(ax,wx),V(0,ry,0)),mul(az,wz)));c=n.map(n=>n*.5+.5);
   }
   dst.push(p[0],p[1],p[2],...c,v(i+6),v(i+7),m[i+8],zone)
 }
}
