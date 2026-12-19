import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const $=id=>document.getElementById(id),cities=['南宁','上海','东京'],pal=['#32f7ed','#ff9044','#ef63bd','#9e96ff','#e5f876'],key='fiber.city.v1'
let s={city:0,done:[[],[],[]],points:0,tech:[],bots:[],ach:[],ride:0,quality:1,sound:true}
try{Object.assign(s,JSON.parse(localStorage.getItem(key)))}catch{}
let timer,ctx
function say(t){$('toast').hidden=false;$('toast').innerText=t;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,2300)}
function save(){try{localStorage.setItem(key,JSON.stringify(s))}catch{say('存档不可写，请允许本地存储')}}
function ping(freq=660){if(!s.sound)return;try{ctx??=new AudioContext();let o=ctx.createOscillator(),g=ctx.createGain();o.frequency.value=freq;o.connect(g);g.connect(ctx.destination);g.gain.value=.07;g.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.32);o.start();o.stop(ctx.currentTime+.34)}catch{}}
const icons=['M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16','M9 3h6m-5 0v7L4 20h16l-6-10V3M8 14h8','M8 5H4v16h16V5h-4M8 3h8v4H8zM8 14l3 3 5-6','M4 6h16M4 12h16M4 18h16M9 4v4m7 2v4M8 16v4','M2 17h20v-6h-5l-3-6H4v12m3 0a2 2 0 1 0 4 0m4 0a2 2 0 1 0 4 0M13 5v6h4','M3 11L21 3l-8 18-2-8z','M5 3v6m7-6v6M3 9h11v3a5.5 5.5 0 0 1-11 0zM8.5 18v1a3 3 0 0 0 6 0v-2a3 3 0 0 1 6 0v4']
function label(id,t){$(id).innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[['map','tech','goals','settings','car','nav','act'].indexOf(id)]+'"/></svg>'+t}
for(let id of ['map','tech','goals','settings'])label(id,$(id).innerText)
let renderer
function software(){
const cv=$('world'),c=cv.getContext('2d')
let ratio=1,prev='',stamp=0
return {setPixelRatio(r){ratio=Math.min(r,1.25)},setSize(w,h){cv.width=w*ratio;cv.height=h*ratio;prev=''},render(){
let state=[px,pz,yaw,pitch,s.ride,done.length,units.map(g=>g.position.toArray().map(v=>v.toFixed(1)))].join()
if(prev===state||elapsed-stamp<.032)return
prev=state;stamp=elapsed
let W=cv.width,H=cv.height,F=H/2/Math.tan(cam.fov*Math.PI/360),q=[],M=cam.matrixWorldInverse.elements
function pt(x,y,z){return [M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],-M[2]*x-M[6]*y-M[10]*z-M[14]]}
function screen([x,y,z]){return [W/2+F*x/z,H/2-F*y/z]}
function poly(a,col,offset=0){
let b=[],depth=0
for(let i=0;i<a.length;i++){let p=a[i],n=a[(i+1)%a.length];if(p[2]>.06)b.push(p);if((p[2]>.06)!=(n[2]>.06)){let t=(.06-p[2])/(n[2]-p[2]);b.push(p.map((v,j)=>v+(n[j]-v)*t))}}
if(b.length<3)return
depth=b.reduce((u,p)=>u+p[2],0)/b.length
let pts=b.map(screen)
if(pts.every(p=>p[0]<0)||pts.every(p=>p[0]>W)||pts.every(p=>p[1]<0)||pts.every(p=>p[1]>H))return
q.push([depth+offset,pts,col])}
function flat(x,y,z,w,d,col){poly([pt(x,y,z),pt(x+w,y,z),pt(x+w,y,z+d),pt(x,y,z+d)],col)}
function wall(x,y,z,w,h,col,r=0){poly([pt(x,y,z),pt(x,y+h,z),pt(x+w,y+h,z+r),pt(x+w,y,z+r)],col)}
function stripe(a,b,size,col,bias=0){if(a[2]<.08||b[2]<.08)return;let z=(a[2]+b[2])/2;q.push([z+bias,[screen(a),screen(b)],col,Math.max(1,F*size/z)])}
let sky=c.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#07101f');sky.addColorStop(.5,'#45627a');sky.addColorStop(1,'#152e43');c.fillStyle=sky;c.fillRect(0,0,W,H)
let L=lane(px)
for(let x of [-9,0,9]){
if(Math.abs(x-px)>5&&pz<0&&pz>-30)continue
for(let j=-3;j<33;j++){
let z=-j-1
if(pt(x,1.5,z)[2]<-5)continue
for(let k=-3;k<3;k++)flat(x+k,0,z,.993,.993,(k+j)%2?'#455e72':'#496477')
flat(x-3,5,z,6,.975,'#172738')
for(let d of [-1,1]){
flat(x+d*1.4,4.95,z,.15,1,'#d8fcff')
if(j<0||j>=30){flat(x+(d<0?-4.5:3),0,z,1.5,1,'#384e65');continue}
let X=x+d*2.42
flat(x+d*1.86,.01,z,.07,1,'#ffc05f')
let surf=(y,h,col,start=.04,end=.96,bias=0)=>poly([pt(X,y,z+start),pt(X,y+h,z+start),pt(X,y+h,z+end),pt(X,y,z+end)],col,bias)
surf(.02,3.77,'#08111e',0,1,.05)
surf(.12,.04,theme.slice(1));surf(3.45,.04,theme.slice(1))
let close=Math.abs(pz-z)<9
for(let i=0;i<(close?12:5);i++){
let y=.24+i*(close?.255:.61)
surf(y,.035,'#405569')
if(close)for(let k=0;k<5;k++)surf(y+.095,.038,['#18efcd','#ffae48','#6bfefa'][k%3],.09+k*.09,.145+k*.09,-.45)
}
if(j%5===2){
for(let k=0;k<5;k++){
let a=pt(X,2.15,z+.2+k*.13),b=pt(X-d*.47,3.07,z+.28+k*.09),e=pt(X-d*.25,4.34+k*.086,z+.5)
stripe(a,b,.063,pal[k],-.5);stripe(b,e,.063,pal[k],-.5);stripe(e,pt(x,3.95+k*.086,z+.5),.06,pal[k])}
surf(2.18,.24,'#ffbc58',.05,.94,-.45)
}
}}
for(let z of [0,-30]){for(let d of [-1,1])wall(x+d*2.42,0,z,d*1.85,3.82,'#1d3445');wall(x-2.4,3.81,z,4.8,.68,'#061222');wall(x-2.4,3.79,z,4.8,.04,'#39eee8')}
}
for(let [depth,pts,col,width] of q.sort((a,b)=>b[0]-a[0])){
c.globalAlpha=Math.max(.33,1-depth*.027);c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i])
if(width){c.lineWidth=width;c.strokeStyle=col;c.stroke()}else{c.closePath();c.fillStyle=col;c.fill()}}
c.globalAlpha=1
for(let n of nodes){if(lane(n.x)!==L)continue
let p=pt(n.x,1.65,n.z);if(p[2]<.45||p[2]>12)continue
let [a,b]=screen(p),w=F*.68/p[2]
c.fillStyle='#081626';c.fillRect(a-w/2,b-w*.46,w,w*.96);c.fillStyle=done.includes(n.id)?'#54ffda':'#ffc663';c.font='bold '+w*.29+'px monospace';c.textAlign='center';c.fillText(n.name,a,b-w*.15)
pal.forEach((v,i)=>{c.fillStyle=v;c.fillRect(a-w*.39,b+w*i*.085,w*.78,w*.044)})}
units.forEach((g,i)=>{if(!g.visible)return;let v=g.position,p=pt(v.x,v.y,v.z);if(p[2]<.4||lane(v.x)!==L)return
let [x,y]=screen(p),a=F*.5/p[2];c.fillStyle=i?'#ec9033':'#e2f6ff';c.fillRect(x-a/2,y-a*.25,a,a*.5);c.fillStyle='#061726';c.fillRect(x-a*.7,y-a*.1,a*1.4,a*.2);c.fillStyle='#35ffee';c.fillRect(x-a*.23,y-a*.05,a*.46,a*.1)})
if(s.ride){c.fillStyle='#ee8833';c.fillRect(W*.23,H*.87,W*.54,H*.13);c.fillStyle='#112331';c.fillRect(W*.36,H*.83,W*.28,H*.17);c.fillStyle='#53ffdc';c.fillRect(W*.4,H*.86,W*.2,H*.01)}
}}
}
renderer=$('world').getContext('webgl2',{antialias:true})?new T.WebGLRenderer({canvas:$('world'),antialias:true}):software()
const scene=new T.Scene(),cam=new T.PerspectiveCamera(69,1,.045,75),V=T.Vector3
scene.add(cam);scene.background=new T.Color(0x183148);scene.fog=new T.FogExp2(0x284863,.034)
function resize(){cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1?82:67;cam.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio,s.quality?1.65:1));renderer.setSize(innerWidth,innerHeight,false)}
onresize=resize;resize()
scene.add(new T.HemisphereLight(0xe1faff,0xa1bedc,1.85))
let sun=new T.DirectionalLight(0xd8f6ff,1.55);sun.position.set(5,10,4);scene.add(sun)
let batch=new Map(),mats={}
function mat(c){if(typeof c!='string')return c;return mats[c]??=(c.startsWith('!')?new T.MeshBasicMaterial({color:c.slice(1)}):new T.MeshPhongMaterial({color:c,shininess:32}))}
function shape(g,c,x,y,z,parent){let m=mat(c);if(parent){let a=new T.Mesh(g,m);parent.add(a);a.position.set(x,y,z);return a}if(!batch.has(m))batch.set(m,[]);batch.get(m).push(g.translate(x,y,z))}
function box(x,y,z,w,h,d,c,p){return shape(new T.BoxGeometry(w,h,d),c,x,y,z,p)}
function line(pts,r,c){shape(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>new V(...a))),18,r,6,false),c,0,0,0)}
function tex(w,h,fn){let a=document.createElement('canvas');a.width=w;a.height=h;fn(a.getContext('2d'));let t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function sign(str,x,y,z,w,h,angle=0,col='#caffff'){
let t=tex(512,128,c=>{c.fillStyle='#081e31';c.fillRect(0,0,512,128);c.fillStyle=col;c.font='bold 80px monospace';c.textAlign='center';c.fillText(str,256,92,486)})
shape(new T.PlaneGeometry(w,h).rotateY(angle),new T.MeshBasicMaterial({map:t}),x,y,z)}
const steel='#3b5167',dark='#102031',ink='#060e19',light='!#ddffff',ice='!#33edff',gold='!#ffae44',theme=[ice,'!#c5a0ff','!#ffbd74'][s.city]
let tile=tex(256,256,c=>{let g=c.createLinearGradient(0,0,220,200);g.addColorStop(0,'#688298');g.addColorStop(1,'#42596f');c.fillStyle=g;c.fillRect(0,0,256,256);c.strokeStyle='#12293b';c.lineWidth=4;c.strokeRect(0,0,256,256);c.strokeStyle='#98aebe';c.lineWidth=1;c.strokeRect(3,3,250,250);for(let i of [10,246])for(let j of [10,246])c.fillRect(i,j,4,4)})
tile.wrapS=tile.wrapT=T.RepeatWrapping;tile.repeat.set(24,32)
box(0,-.1,-15,30,.2,40,new T.MeshPhongMaterial({map:tile,specular:0x526778,shininess:12}))
box(0,5.6,-15,30,.3,40,dark)
for(let i of [-1,1]){box(14*i,2.7,-15,.3,5.5,40,steel);box(0,2.7,-15+19*i,30,5.5,.25,steel)}
let rack=tex(256,768,c=>{c.fillStyle='#0e1c28';c.fillRect(0,0,256,768)
for(let i=0;i<16;i++){let y=i*48;c.fillStyle='#344757';c.fillRect(3,y,250,45);c.fillStyle='#050d19';c.fillRect(6,y+3,244,39);for(let j=0;j<19;j++){c.fillStyle='#273642';c.fillRect(12+j*8,y+8,4,27)}for(let j=0;j<5;j++){c.fillStyle=['#52ffaf','#18eeff','#ffb036'][(i*j+1)%3];c.fillRect(176+j*13,y+10,7,5);c.fillStyle='#546778';c.fillRect(176+j*13,y+22,7,11)}}})
let front=new T.MeshBasicMaterial({map:rack}),nodes=[]
for(let [lane,x] of [0,-9,9].entries()){
let letter='ABC'[lane]
for(let z of [1,-31]){box(x,4,z,5,.87,.19,dark);sign(letter+'  /  0'+(s.city+1),x,4,z+.105,2.9,.66);box(x,3.55,z,5,.045,.22,theme);for(let d of [-1,1])box(x+d*2.47,2,z,.14,4,.32,steel)}
for(let d of [-1,1]){
box(x+d*1.85,.006,-15,.1,.01,31,gold);box(x+d*2.14,.009,-15,.28,.01,31,dark)
box(x+d*1.45,4.9,-15,.36,.2,38,steel);box(x+d*1.45,4.78,-15,.18,.05,38,light)
for(let j=0;j<6;j++)box(x+d*(2.25+j*.11),4.48,-15,.088,.088,33,pal[j%5])
for(let j=0;j<24;j++){
let z=-.625-j*1.25,X=x+d*3.27
box(X,1.85,z,1.51,3.7,1.225,dark);box(x+d*2.5,1.87,z,.055,3.3,1.12,steel)
shape(new T.PlaneGeometry(1.01,2.98).rotateY(-d*Math.PI/2),front,x+d*2.46,1.78,z)
box(x+d*2.445,3.46,z,.05,.039,1,j%4?theme:gold)
box(x+d*2.44,.13,z,.09,.052,1.16,theme)
if(j%4===0){box(x+d*2.36,2.2,z,.14,4.38,.12,steel);box(x+d*2.36,4.32,z,1.4,.11,.12,steel)}
}}
for(let j=0;j<6;j++){
let z=-2.5-j*5,d=j%2?1:-1,id=nodes.length,name=letter+'0'+(j+1)
box(x,5.16,z,9,.26,.24,steel);box(x,5.2,z,1.4,.25,4.85,ink)
for(let k=0;k<5;k++){
let a=z+(k-2)*.115
line([[x-2.6,3.6,a],[x-2.15,4.25,a],[x-1,4.05+k*.049,a],[x+.7,4.08+k*.048,a],[x+2.15,4.34,a],[x+2.6,3.5,a]],.049,pal[k])
line([[x+d*2.4,3.58,a],[x+d*1.9,3.13,a+.28],[x+d*(1.72+.075*k),2.7,a-.2],[x+d*2.08,2.1,a]],.047,pal[k])}
box(x+d*2.25,1.24,z,.52,2.12,1.52,steel);box(x+d*1.974,1.27,z,.05,1.86,1.4,ink)
sign(name,x+d*1.94,1.95,z,1.13,.32,-d*Math.PI/2)
for(let k=0;k<5;k++){box(x+d*1.928,1.58-k*.21,z,.08,.115,1.14,dark);for(let l=0;l<6;l++)box(x+d*1.87,1.58-k*.21,z-.5+l*.19,.06,.065,.12,'!'+pal[k])}
let lamp=box(x+d*1.92,.49,z,.06,.08,1.18,s.done[s.city].includes(id)?ice:gold,scene)
nodes.push({x:x+d*1.78,z,d,lane,name,lamp,id,stop:x+d*.65})
for(let k of [-1,1])shape(new T.BoxGeometry(.46,.012,.09).rotateY(-k*.56),theme,x+k*.195,.018,z+1.2)
}}
for(let [m,gs] of batch){scene.add(new T.Mesh(mergeGeometries(gs),m));gs.forEach(g=>g.dispose())}batch.clear()
let done=s.done[s.city],total=()=>s.done.flat().length,has=i=>s.tech.includes(i)
let target=nodes.find(n=>!done.includes(n.id))||nodes[0],auto=false,yaw=0,pitch=0,px=0,pz=.45,joy=[0,0],keys={},drag,stick,open=false,elapsed=0
let truck=new T.Group();cam.add(truck)
box(0,-.48,-.69,1.1,.28,.52,'#ec8422',truck)
box(0,-.36,-.69,.56,.16,.19,dark,truck)
for(let i=-3;i<=3;i++)box(i*.064,-.287,-.59,.05,.031,.022,ice,truck)
for(let d of [-1,1]){box(d*.47,-.31,-.88,.046,.53,.05,steel,truck);box(d*.47,-.07,-.88,.053,.04,.05,gold,truck)}
let units=[0,1].map(i=>{let g=new T.Group();scene.add(g);box(0,0,0,.64,i?.56:.22,.52,i?'#ff9136':'#e3efff',g);box(0,.02,0,.68,.1,.55,dark,g);box(0,.03,.29,.43,.05,.03,ice,g)
for(let d of [-1,1])for(let t of [-1,1]){if(i)box(d*.33,-.22,t*.19,.13,.23,.18,ink,g);else{box(d*.32,.05,t*.2,.39,.07,.1,steel,g);shape(new T.CylinderGeometry(.2,.2,.045,16),ink,d*.5,.11,t*.2,g)}}
g.position.set(i?.9:-.9,i?.37:2.7,1);return g})
let cargo=box(0,.46,0,.54,.32,.44,steel,units[1]),parts=new Set(s.parts?.[s.city]||[]),jobs=[null,null]
function lane(x){return Math.round(x/9)*9}
function move(obj,x,z,step){
let a=lane(obj.x),b=lane(x),tx=x,tz=z
if(a!==b||Math.abs(obj.x-a)>1.36&&(obj.z>1.34||obj.z< -31.34)){let end=z+obj.z<-30?-32:2
if(obj.z>1.34||obj.z< -31.34){tz=obj.z;tx=b}
else{tx=a;tz=end}}
let dx=tx-obj.x,dz=tz-obj.z,dist=Math.hypot(dx,dz)||.001
obj.x+=dx*Math.min(1,step/dist);obj.z+=dz*Math.min(1,step/dist)
return Math.hypot(x-obj.x,z-obj.z)<.05}
const research=[['巡检无人机','自动巡逻，独立修复未接通的线路',1],['搬运机器人','运送并安装配线模块，每 3 台直接接通 1 台',1],['快速理线','每次人工理线预先整理一对线',2],['高效电机','工程车和自动设备提速 50%',3]]
const awards=[['第一次握手',1],['接线能手',6],['点亮一城',18],['全网畅通',54]]
function finish(n,who){
if(done.includes(n.id))return
done.push(n.id);n.lamp.material=mat(ice);s.points++;ping(930)
let msg=who+' · '+n.name+' 已接通  +1 研发点'
for(let [a,num] of awards)if(total()>=num&&!s.ach.includes(a)){s.ach.push(a);msg+=' · '+a}
if(target===n){target=nodes.find(t=>!done.includes(t.id))||n;auto=false}
if(done.length===18)msg='本城已全通！打开地图切换城市'
say(msg);save();hud()}
function bots(dt){
units.forEach((g,i)=>{
g.visible=has(i);if(!has(i)||!s.bots.includes(i))return
let n=jobs[i]
if(!n||done.includes(n.id)||n===target){
n=jobs[i]=nodes.find(t=>!done.includes(t.id)&&t!==target&&t!==jobs[1-i]&&(!i||!parts.has(t.id)))||null;g.userData.wait=0}
if(!n){move(g.position,i?.95:-.95,2,dt*2);return}
let reached=move(g.position,n.stop,n.z,dt*(i?2.2:3.2)*(has(3)?1.5:1))
if(!i)g.position.y=2.65+.09*Math.sin(elapsed*3)
else cargo.visible=!reached
if(reached&&!(open&&target===n)){g.userData.wait+=dt;if(g.userData.wait> (i?4:12)){
if(i){parts.add(n.id);s.parts??={};s.parts[s.city]=[...parts];save();if(parts.size%3===0)finish(n,'机器人安装');else say(n.name+' 模块就位，接线已简化')}
else finish(n,'无人机维修')
jobs[i]=null
}}})}
let dist=()=>Math.hypot(target.x-px,target.z-pz),near=()=>dist()<2.45
function hud(){
$('task').innerHTML='<div class="row"><b>'+cities[s.city]+' · 数据中心</b><small>'+done.length+' / 18</small></div><h3>'+(done.length===18?'全城已联通':'接通 '+target.name+' 配线台')+'</h3><small>'+(done.length===18?'在地图中选择下一站':near()?'点击「理线」整理跳线':'前往金色标记或自动导航')+'</small><div id="bar"><div style="width:'+done.length/18*100+'%"></div></div>'
$('xp').textContent='◆ '+s.points
label('car',s.ride?'下车':'工程车');truck.visible=!!s.ride
label('nav',auto?'停止':'导航');$('nav').className=auto?'on':''
label('act',done.length===18?'地图':near()?'理线':auto?'前往中':'找线')
$('tips').innerText=matchMedia('(pointer:coarse)').matches?'左侧移动 · 右侧滑动转向':'WASD 移动　拖动转向　E 交互　R 导航'
$('pin').hidden=done.length===18}
function modal(title,html){open=true;auto=false;keys={};joy=[0,0];$('knob').style.transform='';drag=stick=null;$('shade').hidden=false;$('panel').innerHTML='<button id="close">×</button><h2>'+title+'</h2>'+html;$('close').onclick=closePanel;$('panel').scrollTop=0;hud()}
function closePanel(){open=false;$('shade').hidden=true;hud()}
$('shade').onclick=e=>{if(e.target===$('shade'))closePanel()}
function navigate(){if(done.length===18)return map();auto=!auto;hud()}
$('nav').onclick=navigate;$('car').onclick=()=>{s.ride=1-s.ride;save();hud();say(s.ride?'已登上工程车 · 可自动驾驶':'已下车')}
function map(){
modal('城市网络 · '+total()+' / 54','<div class="row">'+cities.map((c,i)=>'<button data-city="'+i+'" class="'+(i===s.city?'on':'')+'">'+c+' '+s.done[i].length+'/18</button>').join('')+'</div><p>选择未接通的配线台自动前往。绿色 ✓ 表示已完成。</p>'+[0,1,2].map(i=>'<article class="row">'+nodes.slice(i*6,i*6+6).map(n=>'<button style="padding:8px" data-node="'+n.id+'" '+(done.includes(n.id)?'disabled class="on"':'')+'>'+n.name+(done.includes(n.id)?' ✓':'')+'</button>').join('')+'</article>').join(''))
document.querySelectorAll('[data-city]').forEach(b=>b.onclick=()=>{if(s.city!=b.dataset.city){s.city=+b.dataset.city;save();location.reload()}})
document.querySelectorAll('[data-node]').forEach(b=>b.onclick=()=>{target=nodes[b.dataset.node];closePanel();auto=true;hud()})}
$('map').onclick=map
function tech(){
modal('技术研发 · ◆ '+s.points,'<p>每接通一台获得 1 点。自动设备优先处理其他机柜，当前目标留给你。</p>'+research.map(([a,b,c],i)=>'<article><button data-tech="'+i+'">'+(has(i)?i<2?s.bots.includes(i)?'暂停':'启动':'已研发':'研发 ◆ '+c)+'</button><b>'+a+'</b><p>'+b+'</p></article>').join(''))
document.querySelectorAll('[data-tech]').forEach((b,i)=>b.onclick=()=>{if(!has(i)){if(s.points<research[i][2])return say('研发点不足，先接通更多线路');s.points-=research[i][2];s.tech.push(i);ping()}if(i<2)s.bots=s.bots.includes(i)?s.bots.filter(j=>j!==i):[...s.bots,i];save();tech()})}
$('tech').onclick=tech
$('goals').onclick=()=>modal('任务与成就','<p>主线 · 接通三座城市的 54 个配线台。<br>支线 · 研发并启用巡检无人机和搬运机器人（'+[0,1].filter(i=>s.bots.includes(i)).length+'/2）</p>'+awards.map(([a,n])=>'<article>'+(s.ach.includes(a)?'<b>✓ '+a+'</b>':a+'　'+total()+' / '+n)+'</article>').join(''))
$('settings').onclick=()=>{modal('设置','<p>光纤之城 · 01<br>用摇杆或 WASD 移动，拖动屏幕转向。点目标标记可自动前往，靠近后点理线。工程车可以手动驾驶或配合导航。</p><div class="row"><button id="sound">音效 '+(s.sound?'开':'关')+'</button><button id="quality">'+(s.quality?'高清画质':'流畅画质')+'</button><button id="full">切换全屏</button></div><p>进度自动保存在当前浏览器。清除网站数据会删除存档。</p>')
$('sound').onclick=()=>{s.sound=!s.sound;ping();save();$('settings').click()}
$('quality').onclick=()=>{s.quality=1-s.quality;resize();save();$('settings').click()}
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{say('此浏览器不支持全屏')}}}
function play(){
if(done.length===18)return map()
if(!near()){auto=true;hud();return}
let n=target,count=3+(n.id+s.city)%3,arr=Array.from({length:count},(_,i)=>i),sel=-1
let start=has(2)||parts.has(n.id)?1:0
for(let j=count-1;j>start;j--){let k=start+Math.floor(Math.random()*(j-start));[arr[k],arr[j]]=[arr[j],arr[k]]}
modal(n.name+' · 整理跳线','<p>依次点击右侧两个插头交换位置，让左右编号一致。</p><div id="board"></div><div class="row"><button id="hint">提示</button><button id="connect" class="primary">接通线路</button><b id="score"></b></div>')
function draw(){
let port=(v,i)=>'<button style="--wire:'+pal[v]+'" class="'+(sel===i?'sel':'')+'" data-p="'+i+'">0'+(v+1)+'</button>'
$('board').innerHTML=arr.map((v,i)=>'<div style="grid-area:'+(i+1)+'/1">'+port(i,-2)+'</div><div style="grid-area:'+(i+1)+'/3">'+port(v,i)+'</div>').join('')+'<svg preserveAspectRatio="none" viewBox="0 0 300 '+count*48+'" style="grid-area:1/2/'+(count+1)+'/3">'+arr.map((v,i)=>'<path stroke="'+pal[v]+'" stroke-width="'+(sel===i?8:4)+'" d="M0 '+(24+48*v)+' C140 '+(24+48*v)+' 160 '+(24+48*i)+' 300 '+(24+48*i)+'"/>').join('')+'</svg>'
$('score').textContent=arr.filter((v,i)=>v===i).length+' / '+count
document.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{let i=+b.dataset.p;if(i<0)return say('点击右侧两个插头来交换');if(sel<0)sel=i;else{[arr[i],arr[sel]]=[arr[sel],arr[i]];sel=-1}ping(420+i*75);draw()})}
draw()
$('hint').onclick=()=>{sel=arr.findIndex((v,i)=>v!==i);draw();say(sel<0?'已理顺，点击接通线路':'再点右侧 0'+(sel+1)+' 号插头')}
$('connect').onclick=()=>{if(arr.some((v,i)=>v!==i))return say('还有线缆交叉，点击提示试试');closePanel();finish(n,'手动理线')}}
$('pin').onclick=$('act').onclick=play
onkeydown=e=>{if(e.key==='Escape')closePanel();if(open||e.repeat)return;keys[e.code]=1;if(e.code==='KeyE')play();if(e.code==='KeyR')navigate();if(e.code==='KeyM')map()}
onkeyup=e=>keys[e.code]=0
onblur=()=>{keys={};drag=stick=null;joy=[0,0];$('knob').style.transform=''}
let oldX,oldY;$('world').onpointerdown=e=>{oldX=e.clientX;oldY=e.clientY;drag=e.pointerId;e.target.setPointerCapture(drag)}
$('stick').onpointerdown=e=>{stick=e.pointerId;$('stick').setPointerCapture(stick);input(e)}
function input(e){if(e.pointerId===drag){yaw-=(e.clientX-oldX)*.005;pitch=T.MathUtils.clamp(pitch-(e.clientY-oldY)*.004,-1.32,1.32);oldX=e.clientX;oldY=e.clientY}
if(e.pointerId===stick){let r=$('stick').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,f=Math.max(Math.hypot(x,y),r.width*.31);joy=[x/f,y/f];$('knob').style.transform='translate('+joy[0]*65+'%,'+joy[1]*65+'%)'}}
onpointermove=input;onpointerup=onpointercancel=e=>{if(e.pointerId===drag)drag=null;if(e.pointerId===stick){stick=null;joy=[0,0];$('knob').style.transform=''}}
let last=performance.now(),previous=false,tmp=new V()
function frame(now){
let dt=Math.min(.08,(now-last)/1000);last=now;elapsed+=dt
if(!open){
bots(dt)
let u=joy[0]+(keys.KeyD||0)-(keys.KeyA||0),v=joy[1]+(keys.KeyS||0)-(keys.KeyW||0),speed=dt*(s.ride?7:3.4)*(has(3)&&s.ride?1.5:1)
if(u||v){if(auto){auto=false;hud()}let f=speed/Math.max(1,Math.hypot(u,v)),x=px+(u*Math.cos(yaw)+v*Math.sin(yaw))*f,z=pz+(v*Math.cos(yaw)-u*Math.sin(yaw))*f
let valid=(a,b)=>Math.abs(a)<=12&&b>=-33&&b<=3&&(b>1.34||b< -31.34||Math.abs(a-lane(a))<1.47)
if(valid(x,pz))px=x;if(valid(px,z))pz=z}
if(auto){
let pos={x:px,z:pz},arrive=move(pos,target.stop,target.z,speed),dx=px-pos.x,dz=pz-pos.z
let aim=arrive||near()?Math.atan2(px-target.x,pz-target.z):Math.atan2(dx,dz)
yaw+=Math.atan2(Math.sin(aim-yaw),Math.cos(aim-yaw))*Math.min(1,dt*7);pitch*=1-dt*6;px=pos.x;pz=pos.z
if(arrive){auto=false;yaw=aim;pitch=-.12;hud();ping()}}
if(previous!==near()){previous=near();hud()}
cam.position.set(px,1.56+(s.ride?.16:0),pz);cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld()
tmp.set(target.x,2.55,target.z).project(cam)
let x=tmp.z>1?(tmp.x>0?0:1):.5+.5*tmp.x,y=tmp.z>1?.5:.5-.5*tmp.y
$('pin').style.left=T.MathUtils.clamp(x*innerWidth,66,innerWidth-66)+'px';$('pin').style.top=T.MathUtils.clamp(y*innerHeight,innerWidth<580?210:innerHeight*.34,innerHeight*.66)+'px'
$('pin').innerText=target.name+'  ·  '+(near()?'理线':Math.ceil(dist())+' m')
renderer.render(scene,cam)}
requestAnimationFrame(frame)}
hud();requestAnimationFrame(frame)
