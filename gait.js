'use strict';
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
