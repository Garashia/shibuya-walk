'use strict';
// Critically damped follow spring and swept-sphere camera boom.
// All static geometry uses a spatially indexed AABB collision layer.
const solidsByFloor=new Map(),solidCell=4;
let buildingFloor=null;
function addSolid(f,x,y,z,w,h,d){if(h<.10||w<.04||d<.04||y+h*.5<.06)return;let grid=solidsByFloor.get(f);if(!grid){grid=new Map;solidsByFloor.set(f,grid)}let o={x0:x-w/2,x1:x+w/2,y0:y-h/2,y1:y+h/2,z0:z-d/2,z1:z+d/2};for(let i=floor(o.x0/solidCell);i<=floor(o.x1/solidCell);i++)for(let j=floor(o.z0/solidCell);j<=floor(o.z1/solidCell);j++){let key=i+','+j;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(o)}}
function nearbySolids(f,x,z,r){let grid=solidsByFloor.get(f),out=new Set;if(!grid)return out;for(let i=floor((x-r)/solidCell);i<=floor((x+r)/solidCell);i++)for(let j=floor((z-r)/solidCell);j<=floor((z+r)/solidCell);j++)for(let o of grid.get(i+','+j)||[])out.add(o);return out}
function sphereSolid(f,p,r=.23){if(f===99)return scanCollision(p,r);for(let o of nearbySolids(f,p[0],p[2],r)){let dx=max(o.x0-p[0],0,p[0]-o.x1),dy=max(o.y0-p[1],0,p[1]-o.y1),dz=max(o.z0-p[2],0,p[2]-o.z1);if(dx*dx+dy*dy+dz*dz<r*r)return true}return false}
function playerSolid(f,x,z,r=.20){for(let o of nearbySolids(f,x,z,r)){if(o.y1<.30||o.y0>1.65)continue;let dx=max(o.x0-x,0,x-o.x1),dz=max(o.z0-z,0,z-o.z1);if(dx*dx+dz*dz<r*r)return true}return false}
function sweepSphere(f,a,b,r=.25){let length=len(sub(b,a));if(length<.001)return 1;let count=max(1,Math.ceil(length/.085)),previous=0;for(let j=1;j<=count;j++){let t=j/count,p=mix(a,b,t);if(sphereSolid(f,p,r)||!walkable(f,p[0],p[2])){let lo=previous,hi=t;for(let i=0;i<7;i++){let m=(lo+hi)*.5,q=mix(a,b,m);if(sphereSolid(f,q,r)||!walkable(f,q[0],q[2]))hi=m;else lo=m}return max(0,lo-.06/length)}previous=t}return 1}
function dampSpring(x,v,target,dt,omega){let e=Math.exp(-omega*dt),d=x-target,k=v+omega*d;return [target+(d+k*dt)*e,(v-omega*k*dt)*e]}
const cameraSpring={focus:null,velocity:V(),dist:4.2,distVelocity:0,yaw:null,yawVelocity:0,pitch:null,pitchVelocity:0,floor:null,first:null,occluded:false};
function resetCamera(){cameraSpring.focus=null;cameraSpring.floor=null;cameraSpring.distVelocity=0;cameraSpring.yawVelocity=0;cameraSpring.pitchVelocity=0;}
function updateSpringCamera(dt){
 let s=cameraSpring,target=V(player.x,first?1.64:1.38,player.z),snap=!s.focus||s.floor!==floorId||s.first!==first||len(sub(s.focus,target))>4;
 if(snap){s.focus=target.slice();s.velocity=V();s.dist=first?.04:camDist;s.distVelocity=0;s.yaw=yaw;s.yawVelocity=0;s.pitch=pitch;s.pitchVelocity=0;s.floor=floorId;s.first=first;}
 const unwrap=s.yaw+atan2(sin(yaw-s.yaw),cos(yaw-s.yaw));[s.yaw,s.yawVelocity]=dampSpring(s.yaw,s.yawVelocity,unwrap,dt,19);[s.pitch,s.pitchVelocity]=dampSpring(s.pitch,s.pitchVelocity,pitch,dt,19);axes(s.yaw,s.pitch);
 if(first){let eye=add(target,mul(look,.12)),t=sweepSphere(floorId,target,eye,.12);cam=mix(target,eye,t);s.occluded=false;return}
 for(let i=0;i<3;i++)[s.focus[i],s.velocity[i]]=dampSpring(s.focus[i],s.velocity[i],target[i],dt,12);
 // Spring follow must never drag its center around a wall corner.
 if(sphereSolid(floorId,s.focus,.12)||!walkable(floorId,s.focus[0],s.focus[2])||sweepSphere(floorId,target,s.focus,.12)<.99){s.focus=target.slice();s.velocity=V()}
 let desired=add(s.focus,add(mul(look,-camDist),V(0,.38,0))),delta=sub(desired,target),maxD=len(delta),dir=norm(delta);
 let hit=sweepSphere(floorId,target,desired,.24),limit=maxD*hit;
 // Retraction is immediate; release uses a damped spring, so it cannot overshoot the obstruction.
 if(s.dist>limit){s.dist=limit;s.distVelocity=min(0,s.distVelocity)}else{[s.dist,s.distVelocity]=dampSpring(s.dist,s.distVelocity,limit,dt,8);s.dist=min(s.dist,limit)}
 cam=add(target,mul(dir,s.dist));s.occluded=s.dist<.82;
 // Always aim at the sprung center, rather than leaving it behind when the boom retracts.
 if(s.dist>.08){let direction=norm(sub(s.focus,cam)),yaw2=atan2(direction[0],-direction[2]),pitch2=Math.asin(clamp(direction[1],-1,1));axes(yaw2,pitch2)}
}
