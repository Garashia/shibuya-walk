'use strict';
// Optional, collision-checked floor guidance. All positions are game coordinates.
let guideEnabled=true,guideSource=null,guidePoints=[],guideCount=0,guideTravel=0;
const guideProgram=program(common+`
layout(location=0)in vec3 p;
out float dep;
void main(){vec3 d=p-eye;dep=dot(d,L);gl_Position=vec4(vec2(dot(d,R),dot(d,U))*scale,1.0018*dep-.51,dep);}
`,`
in float dep;out vec4 frag;
void main(){frag=vec4(mix(vec3(1.,.73,.18),vec3(.74,.50,.12),smoothstep(5.,23.,dep)),.62);}
`);
const guideVAO=gl.createVertexArray(),guideBuffer=gl.createBuffer();
gl.bindVertexArray(guideVAO);gl.bindBuffer(gl.ARRAY_BUFFER,guideBuffer);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,12,0);gl.bindVertexArray(null);
function updateGuidePath(trace){
 if(guideSource===trace)return;guideSource=trace;guidePoints=[];guideCount=0;
 if(!trace?.ok)return;
 const p=trace.points;let i=0,travel=0;guidePoints.push(p[0]);
 // Shorten only the near path, requiring the same clearance as the moving root.
 while(i<p.length-1&&travel<24){
  let j=min(p.length-1,i+8);
  while(j>i+1&&!clearRouteSegment(...p[i],...p[j],.25))j--;
  let a=p[i],b=p[j];travel+=hypot(b[0]-a[0],b[1]-a[1]);guidePoints.push(b);i=j;
 }
 const data=[];let offset=.85;
 for(let j=1;j<guidePoints.length;j++){
  let [x,z]=guidePoints[j-1],[X,Z]=guidePoints[j],d=hypot(X-x,Z-z);if(d<.001)continue;
  let dx=(X-x)/d,dz=(Z-z)/d;
  for(;offset<d;offset+=1.55){
   let cx=x+dx*offset,cz=z+dz*offset;
   if(!walkableRadius(cx,cz,.29))continue;
   const point=(f,s)=>[cx+dx*f-dz*s,.024,cz+dz*f+dx*s];
   // Two triangular wings, leaving an open chevron.
   for(let s of [-1,1])data.push(...point(.20,0),...point(-.13,s*.20),...point(-.07,0));
  }
  offset-=d;
 }
 guideCount=data.length/3;gl.bindBuffer(gl.ARRAY_BUFFER,guideBuffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);
}
function drawGuide(){
 if(!guideEnabled)return;const trace=currentRoute();updateGuidePath(trace);if(!guideCount||trace.length<1.2)return;
 view(guideProgram,1);gl.bindVertexArray(guideVAO);gl.drawArrays(gl.TRIANGLES,0,guideCount);gl.bindVertexArray(null);
}
function guideText(id,s){const el=$(id);if(el.textContent!==s)el.textContent=s;}
function updateGuideUI(travel){
 const trace=currentRoute(),t=wayfinding?.targets[routeChoice];if(!t)return;
 let passage=scanActive.id==='passage',b=nav.bounds[0],f=passage?(player.x-b[0])/(b[1]-b[0]):(player.z-b[2])/(b[3]-b[2]);
 let sector=f<.33?(passage?'西':'北'):f>.67?(passage?'東':'南'):'中央';
 guideText('area', (passage?'地下連絡通路':'深層ホーム周辺')+' · '+sector+'区画');
 $('guideHUD').hidden=!guideEnabled;$('guideResume').hidden=guideEnabled;
 guideTravel+=travel;if(guideTravel>2.5)$('guideHint').hidden=true;
 if(!guideEnabled)return;
 guideText('guideGoal',t.label[0]);updateGuidePath(trace);
 let arrived=trace?.ok&&trace.length<1.2;
 $('guideHUD').classList.toggle('arrived',!!arrived);
 if(arrived){guideText('guideDirection','到着！');guideText('guideDistance','目的地変更');$('guideArrow').style.transform='none';guideText('guideArrow','✓');return}
 if(!trace?.ok){guideText('guideArrow','?');$('guideArrow').style.transform='none';guideText('guideDirection','経路を確認');guideText('guideDistance','マップを開く');return}
 let next=guidePoints[1]||t.p;
 for(let p of guidePoints.slice(1)){if(!clearRouteSegment(player.x,player.z,...p,.22))break;next=p;if(hypot(p[0]-player.x,p[1]-player.z)>1.15)break;}
 let a=atan2(next[0]-player.x,-(next[1]-player.z))-yaw;a=atan2(sin(a),cos(a));
 guideText('guideArrow','↑');$('guideArrow').style.transform='rotate('+a+'rad)';
 guideText('guideDirection',abs(a)<.55?'直進':abs(a)>2.35?'後方へ':a>0?'右方向へ':'左方向へ');
 guideText('guideDistance','約 '+round(trace.length)+' m');
}
function initGuideUI(){
 $('guideHUD').onclick=openMap;$('guideResume').onclick=()=>setGuide(true);
 $('guideToggle').onclick=()=>setGuide(!guideEnabled);
 $('hintClose').onclick=()=>$('guideHint').hidden=true;
 function setGuide(on){guideEnabled=on;guideText('guideToggle',on?'画面案内：ON':'画面案内：OFF');$('guideToggle').setAttribute('aria-pressed',String(on));}
}
