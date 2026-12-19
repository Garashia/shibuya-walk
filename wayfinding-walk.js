'use strict';
let floorId=99,player={x:0,z:0,ground:0,angle:0,phase:0},yaw=0,pitch=-.035,camDist=2.9,first=false,last=performance.now(),active=null,focusTarget=null,railHit={age:-1,air:0,roll:0,spin:0,pose:0},keys=new Set(),sx=0,sy=0,runToggle=false,velocity=0,drag=null,moveId=null;
function groundAt(){return 0}
function allowed(x,z){return scanWalkable(x,z)}
// Sweep the root collider and project any blocked remainder along the closest wall.
function move(dx,dz){let n=max(1,Math.ceil(hypot(dx,dz)/.075));for(let i=0;i<n;i++){
 let vx=dx/n,vz=dz/n,x=player.x,z=player.z;
 if(allowed(x+vx,z+vz)){player.x+=vx;player.z+=vz;continue}
 let lo=0,hi=1;for(let j=0;j<7;j++){let t=(lo+hi)*.5;if(allowed(x+vx*t,z+vz*t))lo=t;else hi=t}
 player.x=x+vx*lo;player.z=z+vz*lo;
 let near=wallNear(player.x,player.z,.40);
 if(near){let e=near.edge,k=(vx*e.dx+vz*e.dz)/e.ll*(1-lo),X=player.x+e.dx*k,Z=player.z+e.dz*k;if(allowed(X,Z)){player.x=X;player.z=Z;continue}}
 // Corner fallback, not a separate foot collider.
 if(allowed(player.x+vx*(1-lo),player.z))player.x+=vx*(1-lo);
 if(allowed(player.x,player.z+vz*(1-lo)))player.z+=vz*(1-lo);
}}
function openMap(){if(scanActive){scanMap($('plan'));$('mapDialog').showModal()}}
$('mapOpen').onclick=openMap;$('mapClose').onclick=()=>$('mapDialog').close();$('closeInfo').onclick=()=>$('info').close();
$('help').onclick=()=>{$('infoTitle').textContent='操作・実測データ';$('infoText').textContent='左スティック／WASD・矢印で移動。RUN／Shiftで走る。画面ドラッグでカメラ、視点／Vで切替。マップ／Mで目的地を選び、黄色の案内経路を確認。画面上の案内はカメラに対する方向と距離を表示し、床に光の矢印が出ます。マップで案内をOFFにできます。発光案内板の矢印はゲーム内で実際に歩ける方向を示します。エリア切替から2区域を選べます。西〜東の約170mの連絡通路を連続して歩けます。移動判定は描画された壁・柱と一致し、足のアニメーションには依存しません。2017年の実測点群を平面メッシュと実測色のテクスチャに復元しています。架空の未来都市「雨都交通」のサイバーパンク風テクスチャ、案内板、照明で演出しています。実測の形状は維持していますが、看板・材質・照明は創作です。現在の駅の正確な案内ではありません。';$('info').showModal()};
$('run').onclick=()=>{runToggle=!runToggle;$('run').classList.toggle('on',runToggle)};$('view').onclick=()=>{first=!first;$('view').textContent=first?'一人称':'三人称'};
addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.code==='KeyM')openMap();if(e.code==='KeyV')$('view').click()});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();sx=sy=0});
const stick=$('stick');function stickMove(e){let r=stick.getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.34),y=(e.clientY-r.top-r.height/2)/(r.height*.34),l=max(1,hypot(x,y));sx=x/l;sy=y/l;$('nub').style.transform='translate('+sx*r.width*.34+'px,'+sy*r.height*.34+'px)'}
stick.onpointerdown=e=>{moveId=e.pointerId;stick.setPointerCapture(e.pointerId);stickMove(e)};stick.onpointermove=e=>{if(moveId===e.pointerId)stickMove(e)};stick.onpointerup=stick.onpointercancel=()=>{moveId=null;sx=sy=0;$('nub').style.transform='none'};
front.onpointerdown=e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY};front.setPointerCapture(e.pointerId)};front.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;yaw+=(e.clientX-drag.x)*.006;pitch=clamp(pitch-(e.clientY-drag.y)*.005,-.7,.5);drag.x=e.clientX;drag.y=e.clientY};front.onpointerup=front.onpointercancel=()=>drag=null;front.onwheel=e=>camDist=clamp(camDist+e.deltaY*.004,2.1,6);
function frame(now){let dt=min(.045,(now-last)/1000);last=now;time+=dt;if(!scanActive){render();requestAnimationFrame(frame);return;}let busy=scanBusy||$('info').open||$('mapDialog').open||$('scanDialog').open;
 let x=sx+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),z=sy+(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0),l=hypot(x,z),run=runToggle||keys.has('ShiftLeft')||keys.has('ShiftRight');let speed=busy?0:(run?5.8:1.75)*min(1,l);velocity+=(speed-velocity)*min(1,dt*(run?7:10));let px=player.x,pz=player.z,delta=0;
 if(!busy&&l>.08){let dx=(cos(yaw)*x-sin(yaw)*z)/l,dz=(sin(yaw)*x+cos(yaw)*z)/l;let a=atan2(dx,-dz);delta=atan2(sin(a-player.angle),cos(a-player.angle));player.angle+=delta*min(1,dt*12);move(dx*velocity*dt,dz*velocity*dt);}
 let travel=hypot(player.x-px,player.z-pz);player.phase+=travel*5.2;animateGait(dt,travel,delta);axes(yaw,pitch);
 updateSpringCamera(dt);

 updateGuideUI(travel);
 render();
 $('floorBadge').textContent='2089 · '+(run?'RUN':'WALK');scanMap($('map'));
 if($('mapDialog').open)scanMap($('plan'));
 requestAnimationFrame(frame);
}
initScanUI();initGuideUI();resize();addEventListener('resize',resize);
loadAvatar().then(()=>{if(avatarError){first=true;$('view').textContent='一人称';$('avatarStatus').textContent='モデル未取得・一人称で散歩できます';}});
enterScan(MESH_REGIONS[0]);requestAnimationFrame(frame);
