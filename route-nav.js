'use strict';
// Wayfinding uses the very same collision geometry as the playable floor.
// Destinations are named in-game endpoints, not claims of real Shibuya station exits.
let wayfinding=null,routeChoice=1,routeTraceCache=null;const routeCache=new Map(),ROUTE_CELL=.48;
function clearRouteSegment(x,z,X,Z,r=.23){
 const n=max(1,Math.ceil(hypot(X-x,Z-z)/.12));
 for(let i=0;i<=n;i++){const t=i/n;if(!walkableRadius(x+(X-x)*t,z+(Z-z)*t,r))return false}
 return true;
}
function routePoint(g,i){return [g.x0+(i%g.w+.5)*g.cell,g.z0+(floor(i/g.w)+.5)*g.cell]}
function routeNear(g,x,z,range=1.4,connected=true){
 let ix=floor((x-g.x0)/g.cell),iz=floor((z-g.z0)/g.cell),s=Math.ceil(range/g.cell),best=-1,d2=range*range;
 for(let j=max(0,iz-s);j<=min(g.h-1,iz+s);j++)for(let i=max(0,ix-s);i<=min(g.w-1,ix+s);i++){
  let id=j*g.w+i;if(!g.open[id]||(connected&&g.component&&!g.component[id]))continue;
  let [X,Z]=routePoint(g,id),dd=(X-x)**2+(Z-z)**2;if(dd<d2&&clearRouteSegment(x,z,X,Z,.22)){best=id;d2=dd}
 }return best;
}
function routeNeighbors(g,i,fn){
 const x=i%g.w,z=floor(i/g.w),e=g.edges[i];
 if(e&1)fn(i+1);if(e&2)fn(i-1);if(e&4)fn(i+g.w);if(e&8)fn(i-g.w);
}
function routeDistances(g,seed){
 const d=new Int32Array(g.open.length).fill(-1),q=new Int32Array(g.open.length);let h=0,t=0;d[seed]=0;q[t++]=seed;
 while(h<t){let i=q[h++];routeNeighbors(g,i,j=>{if(d[j]<0){d[j]=d[i]+1;q[t++]=j}})}return d;
}
function prepareWayfinding(region){
 if(routeCache.has(region.id)){wayfinding=routeCache.get(region.id);setRouteChoice(1);return wayfinding}
 const [x0,x1,z0,z1]=nav.bounds[0],cell=ROUTE_CELL,w=Math.ceil((x1-x0)/cell),h=Math.ceil((z1-z0)/cell),g={x0,z0,cell,w,h,open:new Uint8Array(w*h),edges:new Uint8Array(w*h)};
 // Clearance larger than the swept 0.22 m root, with every edge explicitly checked.
 for(let i=0;i<g.open.length;i++){let [x,z]=routePoint(g,i);if(walkableRadius(x,z,.32))g.open[i]=1}
 for(let i=0;i<g.open.length;i++)if(g.open[i]){let [x,z]=routePoint(g,i);
  for(let [j,bit,reverse] of [[i+1,1,2],[i+w,4,8]]){if(j>=g.open.length||!g.open[j]||(bit===1&&i%w===w-1))continue;let [X,Z]=routePoint(g,j);if(clearRouteSegment(x,z,X,Z,.26)){g.edges[i]|=bit;g.edges[j]|=reverse}}
 }
 let seed=routeNear(g,region.spawn[0],region.spawn[1],4,false);
 if(seed<0)seed=g.open.findIndex(v=>v);
 if(seed<0)throw Error('walkable route graph empty');
 let d=routeDistances(g,seed);g.component=Uint8Array.from(d,v=>v>=0?1:0);g.reachable=g.component.reduce((s,v)=>s+v,0);
 const longX=region.id==='passage',axis=longX?0:1;let lo=Infinity,hi=-Infinity;
 for(let i=0;i<g.component.length;i++)if(g.component[i]){let p=routePoint(g,i)[axis];lo=min(lo,p);hi=max(hi,p)}
 const labels=longX?[['西側到達点','WEST END','W','#54e6f5'],['東側到達点','EAST END','E','#ffb157']]:[['北側到達点','NORTH END','N','#b3e9ff'],['南側到達点','SOUTH END','S','#ff83d1']];
 g.targets=labels.map((label,k)=>{let best=-1,score=Infinity,edge=k?hi:lo;
  // Pick a clear terminal point slightly inward from the extremity, not a wall.
  for(let i=0;i<g.component.length;i++)if(g.component[i]){let p=routePoint(g,i),back=k?edge-p[axis]:p[axis]-edge;if(back>3)continue;let clear=walkableRadius(p[0],p[1],.65),s=abs(back-1.25)+(clear?0:4);if(s<score){score=s;best=i}}
  if(best<0)throw Error('route endpoint unavailable');
  return {label,index:best,p:routePoint(g,best),dist:routeDistances(g,best)};
 });
 routeCache.set(region.id,g);wayfinding=g;setRouteChoice(1);return g;
}
function setRouteChoice(i){
 routeChoice=i;routeTraceCache=null;if(!wayfinding)return;
 const plan=$('plan');if(plan){const passage=wayfinding.targets[0].label[2]==='W';plan.width=480;plan.height=passage?210:500;}
 const wrap=$('routeOptions');if(!wrap)return;wrap.replaceChildren();
 wayfinding.targets.forEach((t,j)=>{const b=document.createElement('button');b.textContent=t.label[0];b.classList.toggle('on',j===i);b.setAttribute('aria-pressed',String(j===i));b.onclick=()=>setRouteChoice(j);wrap.append(b)});
}
function currentRoute(){
 const g=wayfinding;if(!g)return null;let t=g.targets[routeChoice];if(!t)return null;
 if(routeTraceCache&&routeTraceCache.target===routeChoice&&hypot(player.x-routeTraceCache.x,player.z-routeTraceCache.z)<.45)return routeTraceCache;
 let i=routeNear(g,player.x,player.z,1.4),points=[];
 if(i>=0&&t.dist[i]>=0){
  points.push([player.x,player.z]);const d=t.dist[i];points.push(routePoint(g,i));
  for(let step=0;step<=d&&i!==t.index;step++){let n=-1,best=-Infinity;let a=routePoint(g,i),prev=points[points.length-2]||a;
   routeNeighbors(g,i,j=>{if(t.dist[j]!==t.dist[i]-1)return;let b=routePoint(g,j),dx=b[0]-a[0],dz=b[1]-a[1],goalX=t.p[0]-a[0],goalZ=t.p[1]-a[1];
    // Break equally short route ties toward the destination, retaining straight
    // travel where possible instead of immediately turning across a wide hall.
    let score=(dx*goalX+dz*goalZ)/max(g.cell,hypot(goalX,goalZ))+.24*(dx*(a[0]-prev[0])+dz*(a[1]-prev[1]))/g.cell;
    if(score>best){best=score;n=j}});
   if(n<0)break;i=n;points.push(routePoint(g,i))}
 }
 let length=0;for(let j=1;j<points.length;j++)length+=hypot(points[j][0]-points[j-1][0],points[j][1]-points[j-1][1]);
 routeTraceCache={target:routeChoice,x:player.x,z:player.z,points,length,ok:points.length>0&&i===t.index};return routeTraceCache;
}
// Each physical sign is issued only when its displayed direction has a clear
// initial segment and a strictly descending distance to a connected endpoint.
function verifiedSign(x,z,dx,dz,nx,nz,overhead){
 const g=wayfinding;if(!g)return null;
 const offset=overhead?1.25:.83,ax=x+nx*offset,az=z+nz*offset;
 if(!walkableRadius(ax,az,.30))return null;const a=routeNear(g,ax,az,.80);if(a<0)return null;
 const dirs=overhead?[[-nx,-nz,2,2.65],[-dx,-dz,0,1.75],[dx,dz,1,1.75]]:[[-dx,-dz,0,1.65],[dx,dz,1,1.65]];
 let best=null;
 for(let [vx,vz,arrow,len] of dirs){
  let bx=ax+vx*len,bz=az+vz*len;if(!clearRouteSegment(ax,az,bx,bz,.30))continue;
  let b=routeNear(g,bx,bz,.80);if(b<0)continue;
  for(let k=0;k<g.targets.length;k++){
   let t=g.targets[k],da=t.dist[a],db=t.dist[b],progress=(da-db)*g.cell;
   if(da<0||db<0||progress<.80||progress>len*1.6)continue;
   // Reject a candidate requiring a detour immediately after the arrow. Prefer forward overhead signs.
   let score=progress/len+(arrow===2?.35:0)-da*.0001;
   if(!best||score>best.score)best={target:k,arrow,score,from:[ax,az],to:[bx,bz],a,b};
  }
 }
 return best;
}
