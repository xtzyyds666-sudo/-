import {nodesFor,neat} from './layout.js'
import {v,clamp,cam,Batch,renderer} from './render.js'
import {cities,colors,mint,yellow,room,station,plug,wires,machine} from './art.js'
import {dist,lane,route,advance,valid} from './route.js'

const $=id=>document.getElementById(id),key='fiber.city.v1',cv=$('world'),fx=$('fx'),g=fx.getContext('2d')
let forceCPU=false
try{forceCPU=sessionStorage.getItem('fiber.cpu')==='1'}catch{}
const engine=renderer(cv,forceCPU),soft=engine.name!=='WebGL 2'
function softwareMode(){
  try{sessionStorage.setItem('fiber.cpu','1');location.reload()}
  catch{tell('当前浏览器无法切换模式，请重新打开',yellow)}
}
if(!soft)cv.addEventListener('webglcontextlost',e=>{e.preventDefault();softwareMode()})
const paths={
map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
lab:'M9 3h6m-5 0v7L4 20h16l-6-10V3M8 14h8',
fleet:'M5 8h14q2 0 2 2v8H3v-8q0-2 2-2zm7 0V4m-1 0h2M8 12v2m8-2v2M1 12v3m22-3v3M7 18v2m10-2v2',
goals:'M8 5H4v16h16V5h-4M8 3h8v4H8zM8 14l3 3 5-6',
gear:'M3 6h18M3 12h18M3 18h18M9 3v6m7 0v6m-8 0v6',
car:'M2 17h20v-6h-5l-3-6H4v12m3 0a2 2 0 1 0 4 0m4 0a2 2 0 1 0 4 0M13 5v6h4',
auto:'M3 11L21 3l-8 18-2-8z',
grab:'M8 12V4a1.6 1.6 0 0 1 3.2 0v6-2a1.6 1.6 0 0 1 3.2 0v2V9a1.6 1.6 0 0 1 3.2 0v2a1.6 1.6 0 0 1 3.2 0v4c0 4-3 7-7 7h-1q-3 0-5-3l-5-7a1.6 1.6 0 0 1 2.5-2l2.7 3z',
plug:'M6 3v6m7-6v6M4 9h11v3a5.5 5.5 0 0 1-11 0zM9.5 18v1a3 3 0 0 0 6 0v-2a3 3 0 0 1 6 0v4',
back:'M8 4L2 10l6 6M2 10h12a6 6 0 0 1 0 12',
star:'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z',
bolt:'M14 2L4 14h7l-1 8 10-13h-7z',close:'M5 5l14 14M5 19L19 5',
ok:'M3 12l6 6L21 5',pause:'M8 5v14m8-14v14'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
for(let b of $('tools').querySelectorAll('button'))b.innerHTML=icon(b.id)+b.textContent
const names=['巡检无人机','搬运机器人','智能理线扣','工程车提速','磁吸接头','双工巡检']
const info=['飞到其他机柜，逐根修复线路','分发模块，每次预接一条支线','拖到端口时自动穿过理线扣，可关闭','工程车提速 50%，机组同步提速','扩大插口的吸附范围，方便单手操作','无人机每次巡检接通两根线']
const cost=[1,1,2,3,2,4],jobName=n=>n.cross?n.clip?'桥接与收束':'跨柜布线':n.clip?'穿扣理线':n.j?'交叉跳线':'直连跳线'
const s={city:0,done:[[],[],[]],points:0,tech:[],bots:[],parts:[[],[],[]],ride:0,quality:1,sound:true,ach:[],mask:{},target:[],drags:0,meters:0,clips:0,remote:0,work:[0,0],zones:[-1,-1],help:true,autoClip:true,sense:1}
try{Object.assign(s,JSON.parse(localStorage.getItem(key)))}catch{}
const has=i=>s.tech.includes(i),enabled=i=>has(i)&&s.bots.includes(i)
let notice,ctx,saveFail=false
function tell(msg,color=mint,time=1950){
  clearTimeout(notice);$('notice').hidden=false;$('notice').textContent=msg;$('notice').style.color=color
  notice=setTimeout(()=>$('notice').hidden=true,time)
}
function save(){try{localStorage.setItem(key,JSON.stringify(s))}catch{if(!saveFail)tell('本地存储不可用，进度仅在本页有效',yellow,5000);saveFail=true}}
function warm(){if(!s.sound)return;try{ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume().catch(()=>{})}catch{}}
function sound(kind){
  if(!s.sound||!ctx)return
  const notes={grip:[340,260],clip:[590,765],plug:[190,920,1260],wrong:[240,160],finish:[392,523,659,784,1046],tap:[640]}[kind]||[640]
  notes.forEach((f,i)=>{
    const o=ctx.createOscillator(),amp=ctx.createGain(),start=ctx.currentTime+i*(kind==='finish'?.078:.048)
    o.type=i===0?'triangle':'sine';o.frequency.value=f;o.connect(amp);amp.connect(ctx.destination)
    amp.gain.setValueAtTime(.0001,start);amp.gain.exponentialRampToValueAtTime(.105,start+.005);amp.gain.exponentialRampToValueAtTime(.0001,start+(kind==='finish'?.35:.136))
    o.start(start);o.stop(start+.42)
  })
}
addEventListener('pointerdown',warm,{passive:true})
const nodes=nodesFor(s.city),done=s.done[s.city],total=()=>s.done.flat().length
const full=n=>(1<<n.count)-1,mid=n=>s.city+'/'+n.id,mask=n=>done.includes(n.id)?full(n):(s.mask[mid(n)]||0)
const count=m=>m.toString(2).replace(/0/g,'').length,amount=n=>count(mask(n))
let target=nodes.find(n=>n.id===s.target[s.city]&&!done.includes(n.id))||nodes.find(n=>!done.includes(n.id))||nodes[0]
let practice=false,practiceMask=0
const current=n=>practice&&n===target?practiceMask:mask(n),complete=()=>current(target)===full(target)
const rooms=[0,1,2].map(l=>room(l,s.city)),stations=[],leads=[]
let W=0,H=0,density=1,rev=0,dirty=true,clock=0,lastDraw=0,lastUI=0,modalName='',anim=null,passed=[],path=null,point=null,held=null,drag=null,look=null,stick=null,joy=[0,0],keys={},hover=null,transition=0
const units=[0,1].map((i)=>({i,x:target.baseX+2.15,z:target.z+(i?1:0),goal:null,road:[],work:0,status:'待命'}))
function refresh(n,body=false){
  if(body||!stations[n.id]){
    stations[n.id]?.dispose()
    stations[n.id]=station(n,s.city,current(n)===full(n))
  }
  leads[n.id]?.dispose()
  leads[n.id]=wires(n,current(n),n===target&&held?held.i:-1)
  dirty=true;rev++
}
nodes.forEach(n=>refresh(n))
function dock(n,remote=false){
  let p=n.dock(remote)
  if(!remote&&innerWidth/innerHeight<1.16){p.x=n.origin.x+.049;p.z=n.z+2.82;p.yaw=0}
  return p
}
let player={...dock(target),pitch:.038}
function camera(){
  cam.position.set(player.x,1.47+(s.ride?.055:0),player.z)
  cam.rotation.set(player.pitch,player.yaw,0,'YXZ')
  cam.updateMatrixWorld()
}
function resize(){
  let before=dist(player,target.dock(false))<1&&!path&&!held
  W=innerWidth;H=innerHeight;let aspect=W/H
  cam.aspect=aspect;cam.fov=Math.max(aspect>1.94?65:62,Math.atan(.702/aspect)*360/Math.PI)
  cam.updateProjectionMatrix()
  density=Math.min(devicePixelRatio||1,2)
  let r=Math.min(density,s.quality?(soft?1.4:1.85):1,Math.sqrt((s.quality?(soft?1300000:2700000):750000)/W/H))
  engine.size(Math.round(W*r),Math.round(H*r))
  fx.width=W*density;fx.height=H*density;g.setTransform(density,0,0,density,0,0)
  if(before)Object.assign(player,dock(target))
  camera();dirty=true;rev++
}
onresize=resize;resize()
function proj(p){
  let q=p.clone().project(cam)
  if(q.z>1||q.z< -1)return null
  return {x:(q.x+1)*W/2,y:(1-q.y)*H/2}
}
function place(x,y,depth){
  return v((2*x/W-1)*depth/cam.projectionMatrix.elements[0],(1-2*y/H)*depth/cam.projectionMatrix.elements[5],-depth).applyMatrix4(cam.matrixWorld)
}
const inside=p=>p&&p.x>0&&p.x<W&&p.y>0&&p.y<H
const reach=3.86
function usable(p,n=target,remote=false){
  return p.distanceTo(cam.position)<reach&&dist(player,n.dock(remote))<3.83&&(remote?player.x<p.x-.09:player.z>n.z+.52)
}
function hit(p,x,y,size=.24,min=24,mag=1){
  let q=proj(p);if(!q)return Infinity
  let z=-p.clone().applyMatrix4(cam.matrixWorldInverse).z
  let radius=clamp(size*cam.projectionMatrix.elements[5]*H/(2*z),min,145)*mag
  return Math.hypot(q.x-x,q.y-y)/radius
}
function sourceHit(x,y){
  let best=1,ans=null
  for(let n of nodes){
    if(current(n)===full(n)||n!==target&&practice)continue
    for(let t of n.links){
      if(current(n)&(1<<t.i)||!usable(t.free,n))continue
      let d=hit(t.free,x,y,.271,28)
      if(d<best){best=d;ans={n,t}}
    }
  }
  return ans
}
function portHit(x,y){
  let found=null,best=1
  for(let t of target.links){
    if(!usable(t.dest,target,target.cross))continue
    let d=hit(t.dest,x,y,.236,23,has(4)?1.35:1)
    if(d<best){best=d;found=t}
  }
  return found
}
function needsClip(){return held?.guide&&!held.clipped&&!(has(2)&&s.autoClip)}
function nextPoint(){return held?(needsClip()?held.guide:held.dest):target.links.find(q=>!(current(target)&1<<q.i))?.free}
function inView(p,remote=false){return p&&usable(p,target,remote)&&inside(proj(p))}
function select(n,replay=false){
  if(held)return
  let old=target,was=practice;hover=null;target=n;practice=replay;practiceMask=0;path=null;anim=null;transition=0
  if(was)refresh(old,true)
  if(practice)refresh(n,true)
  if(!practice){s.target[s.city]=target.id;save()}
  hud()
}
function take(n,t,x,y){
  if(held||anim&&n===target&&anim.i===t.i)return
  if(n!==target)select(n)
  path=null;held={...t,clipped:false,p:t.free.clone(),vel:v(),aim:t.free.clone(),over:null,turn:0}
  refresh(n);sound('grip');hud()
}
function releaseCable(quiet=false){
  if(!held)return
  hover=null;held=null;drag=null;path=null;refresh(target);hud()
  if(!quiet)tell('线头已放回原位')
}
function testClip(x,y,prev){
  if(!held?.guide||held.clipped||!usable(held.guide))return
  const p=proj(held.guide)
  if(!p)return
  let a=prev?.x??x,b=prev?.y??y,dx=x-a,dy=y-b
  const u=clamp(((p.x-a)*dx+(p.y-b)*dy)/(dx*dx+dy*dy||1),0,1)
  if(hit(held.guide,a+u*dx,b+u*dy,.19,21)<=1){
    held.clipped=true;sound('clip');burst(held.guide,held.i);hud()
  }
}
function pull(x,y,prev){
  if(!held)return
  testClip(x,y,prev)
  let over=portHit(x,y)
  held.over=over
  if(over===target.links[held.i]&&!needsClip()){
    held.aim=over.dest.clone().add(target.cross?v(-.225,0,0):v(0,0,.225))
  }else{
    let depth=clamp(-held.free.clone().applyMatrix4(cam.matrixWorldInverse).z-.12,.55,2.12)
    if(target.cross&&!needsClip()&&player.x>target.baseX)depth=clamp(target.receiver.x-player.x-.55,.46,1.8)
    held.aim=place(x,y,depth)
  }
  dirty=true
}
function drop(x,y){
  if(!held)return
  let over=portHit(x,y)
  if(over&&over.i===held.i&&!needsClip()){
    connect();return
  }
  if(over&&over.i!==held.i){
    sound('wrong');tell('这是 0'+(over.i+1)+' 号口，请找 0'+(held.i+1)+' 号口',yellow)
  }else if(needsClip()&&over){tell('先让线头穿过同色理线扣',yellow)}
  else if(target.cross&&!needsClip()&&!usable(held.dest,target,true))tell('握住线了，沿标记走到右侧机柜')
  held.over=null;dirty=true
  const resting=homePos()
  held.p.copy(place(resting.x,resting.y,1.25))
  held.vel.set(0,0,0)
  held.aim=held.p.clone()
  hud()
}
function burst(p,i){passed.push({p:p.clone(),time:clock,i})}
function record(n,i,manual){
  if(mask(n)&1<<i)return
  s.mask[mid(n)]=mask(n)|1<<i
  if(manual){
    s.drags++;s.meters+=lengthOf(neat(n,n.links[i]));if(n.cross)s.remote++
    if(n.clip&&held?.clipped)s.clips++
  }
  if(mask(n)===full(n)&&!done.includes(n.id)){done.push(n.id);s.points++}
  save()
}
function connect(){
  const n=target,i=held.i
  clearTimeout(notice);$('notice').hidden=true
  anim={i,time:clock,line:neat(n,held)}
  if(!practice)record(n,i,true)
  else practiceMask|=1<<i
  burst(held.dest,i);held=null;hover=null;path=null;drag=null
  refresh(n,complete())
  if(complete()){
    sound('finish');transition=clock+1.4
    tell(n.name+(practice?'  练习完成':'  全部接通   ·   +1 研发点'),mint,2100)
  }else{
    sound('plug')
    if(n.cross)transition=clock+1.03
  }
  hud()
}
function lengthOf(pts){return pts.reduce((sum,p,i)=>i?sum+p.distanceTo(pts[i-1]):0,0)}
function startNav(remote=false){
  point=dock(target,remote);path=route(player,point);look=null;hover=null;hud()
}
function navigate(){
  if(path){path=null;hud();return}
  if(complete())return show('map')
  startNav(!!(held&&target.cross&&!needsClip()))
}
function updateProgress(){
  if(!transition||clock<transition)return
  transition=0
  if(complete()){
    if(practice||done.length===18){show('map');return}
    let next=nodes.slice(target.id+1).concat(nodes).find(n=>!done.includes(n.id))
    select(next)
    if(s.travel!==false)startNav()
  }else if(target.cross&&!held&&s.travel!==false)startNav()
}
function turn(to,f){player.yaw+=Math.atan2(Math.sin(to-player.yaw),Math.cos(to-player.yaw))*f}
function walk(dt){
  const moveX=joy[0]+(+!!keys.KeyD)-(+!!keys.KeyA),moveZ=joy[1]+(+!!keys.KeyS)-(+!!keys.KeyW)
  const speed=dt*(s.ride?has(3)?12:8:4.05)
  if(moveX||moveZ){
    if(path){path=null;hud()}
    let sc=speed/Math.max(1,Math.hypot(moveX,moveZ))
    let xx=(moveX*Math.cos(player.yaw)+moveZ*Math.sin(player.yaw))*sc,zz=(moveZ*Math.cos(player.yaw)-moveX*Math.sin(player.yaw))*sc
    for(let k=0;k<5;k++){
      if(valid(player.x+xx/5,player.z))player.x+=xx/5
      if(valid(player.x,player.z+zz/5))player.z+=zz/5
    }
    dirty=true
  }
  if(keys.ArrowLeft||keys.ArrowRight){player.yaw+=dt*(keys.ArrowLeft?1.8:-1.8);dirty=true}
  if(path){
    const oldX=player.x,oldZ=player.z
    let arrive=advance(player,path,speed),d=dist(player,point)
    let desired=d<1.83||arrive?point.yaw:Math.atan2(oldX-player.x,oldZ-player.z)
    turn(desired,1-Math.exp(-dt*7.5));player.pitch+=(.038-player.pitch)*(1-Math.exp(-dt*7))
    if(arrive&&Math.cos(player.yaw-point.yaw)>.9998){player.yaw=point.yaw;player.pitch=.038;path=null;hud()}
    dirty=true
  }
  if(dirty)camera()
}
function homePos(){
  let x=W*(W<621?.52:.812),y=H*(W<621?.68:.67)
  if(H<480)y=H*.592
  return {x,y}
}
function heldPhysics(dt){
  if(!held)return
  let lock=held.over?.i===held.i&&!needsClip()?1:0
  held.turn+=(lock-held.turn)*(1-Math.exp(-dt*27))
  if(!drag){
    let p=homePos()
    held.aim=place(p.x,p.y,1.25)
    if(held.p.distanceTo(held.aim)<.0005&&held.vel.length()<.03&&held.turn<.001)return
  }
  let sub=Math.ceil(dt*130)
  for(let k=0;k<sub;k++){
    const ds=dt/sub
    held.vel.addScaledVector(held.aim.clone().sub(held.p),ds*2280).multiplyScalar(Math.exp(-ds*61))
    held.p.addScaledVector(held.vel,ds)
  }
  dirty=true
}
function movingLine(){
  let b=new Batch(),p=held.p,i=held.i
  const facing=cam.getWorldDirection(v()),right=v(1,0,0).applyQuaternion(cam.quaternion)
  const q=cam.quaternion.clone().slerp(cam.quaternion.clone().setFromAxisAngle(v(0,1,0),target.cross?0:Math.PI/2),held.turn)
  let behind=v(-.19,0,0).applyQuaternion(q).add(p),a=held.jack,points=[a,a.clone().add(v(.015,-.06,.204))]
  if(held.guide&&held.clipped)points.push(held.guide)
  let start=points.at(-1)
  if(player.x>target.origin.x+2.6&&target.cross){
    let h=3.45+i*.11,z=target.z+.65+i*.14
    points.push(v(start.x,h-.32,z),v(start.x+.35,h,z))
    if(behind.x>start.x+1)points.push(v(behind.x-.42,h-.18,z))
    start=points.at(-1)
  }
  if(target.cross&&player.x>target.baseX+.94&&cam.getWorldDirection(v()).x>.70){
    let corner=target.receiver.clone().add(v(-1.42,1.12,1.05))
    points.push(corner.clone().add(v(0,1.58,0)),corner)
    start=corner
  }
  let middle=start.clone().lerp(behind,.53)
  middle.y=Math.max(.12,middle.y-Math.min(.56,start.distanceTo(behind)*.18+.09)-clamp(held.vel.y*.008,-.16,.16))
  middle.addScaledVector(facing,-.096);middle.addScaledVector(right,clamp(-held.vel.x*.011,-.2,.2))
  points.push(middle,behind,p)
  b.tube(points,.038,colors[i],28,9)
  const tip=new Batch();plug(tip,v(),i)
  // Rotate the free plug into the selected port without moving the rack-side anchor.
  for(let [tex,arr] of tip.groups){
    for(let k=0;k<arr.length;k+=8){
      const pt=v(arr[k],arr[k+1],arr[k+2]).applyQuaternion(q).add(p)
      arr[k]=pt.x;arr[k+1]=pt.y;arr[k+2]=pt.z
    }
    if(!b.groups.has(tex))b.groups.set(tex,[]);b.groups.get(tex).push(...arr)
  }
  return b.seal()
}
function handHit(x,y){
  return held&&(hit(held.p,x,y,.36,43)<1||dist({x,z:y},{x:homePos().x,z:homePos().y})<Math.max(48,H*.127)||held.clipped&&hit(held.guide,x,y,.21,25)<1)
}
cv.onpointerdown=e=>{
  if(e.button!==0||modalName||drag||look)return
  let x=e.clientX,y=e.clientY,id=e.pointerId
  cv.setPointerCapture(id)
  if(path){path=null;hud()}
  if(!held){
    let got=sourceHit(x,y)
    if(got)take(got.n,got.t,x,y)
    else{look={x,y,id};return}
  }else if(!handHit(x,y)&&!portHit(x,y)&&!(needsClip()&&hit(held.guide,x,y)<1)){
    look={x,y,id};return
  }
  if(held){drag={id,x,y};pull(x,y);hud()}
}
cv.onpointermove=e=>{
  let x=e.clientX,y=e.clientY
  if(look?.id===e.pointerId){
    let speed=s.sense*2.66/Math.max(490,Math.min(W,H*1.35))
    player.yaw-=(x-look.x)*speed;player.pitch=clamp(player.pitch-(y-look.y)*speed,-1.31,1.31)
    look.x=x;look.y=y;dirty=true;camera()
  }else if(drag?.id===e.pointerId){
    pull(x,y,drag);drag.x=x;drag.y=y
  }else if(e.pointerType==='mouse'){
    hover=held?null:sourceHit(x,y)
    cv.style.cursor=hover||handHit(x,y)||held&&portHit(x,y)?'grab':'default'
  }
}
function up(e){
  if(drag?.id===e.pointerId){
    if(e.type!=='pointercancel'){pull(e.clientX,e.clientY,drag);drag=null;drop(e.clientX,e.clientY)}
    else{drag=null;if(held)held.over=null}
    hud()
  }
  if(look?.id===e.pointerId)look=null
  if(stick===e.pointerId)resetStick()
}
cv.onpointerup=cv.onpointercancel=up
cv.oncontextmenu=e=>e.preventDefault()
function resetStick(){stick=null;joy=[0,0];$('knob').style.transform=''}
function joystick(e){
  if(e.pointerId!==stick)return
  let r=$('stick').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,d=Math.max(Math.hypot(x,y),r.width*.32)
  joy=[x/d,y/d];$('knob').style.transform='translate('+joy[0]*65+'%,'+joy[1]*65+'%)'
}
$('stick').onpointerdown=e=>{stick=e.pointerId;e.currentTarget.setPointerCapture(stick);joystick(e)}
$('stick').onpointermove=joystick;$('stick').onpointerup=$('stick').onpointercancel=up
function resetInput(){keys={};drag=look=null;resetStick();if(held)held.over=null}
onblur=resetInput
onkeydown=e=>{
  if(e.repeat)return
  warm()
  if(e.key==='Escape'){
    if(modalName)close()
    else if(held)releaseCable()
    else if(path){path=null;hud()}
    else show('gear')
    return
  }
  if(modalName)return
  keys[e.code]=true
  if(e.code==='KeyM')show('map')
  if(e.code==='KeyR')navigate()
  if(e.code==='KeyE'&&!drag){
    if(held){
      if(needsClip()&&inView(held.guide)){held.clipped=true;sound('clip');hud()}
      else if(!needsClip()&&inView(held.dest,target.cross))connect()
      else navigate()
    }else{
      let t=target.links.find(t=>!(current(target)&1<<t.i)&&inView(t.free))
      if(t)take(target,t);else navigate()
    }
  }
}
onkeyup=e=>keys[e.code]=false
$('auto').onclick=()=>{if(!drag)navigate()}
$('car').onclick=()=>{
  if(held){releaseCable();return}
  s.ride=1-s.ride;save();hud();dirty=true;tell(s.ride?'已登车，可手动驾驶或导航':'已下车')
}
function hud(){
  let m=current(target),p=nextPoint(),remote=!!(held&&target.cross&&!needsClip()),near=p&&inView(p,remote)
  $('tag').textContent=target.name
  $('place').textContent=cities[s.city]+' · '+(practice?'练习':jobName(target))+'   '+count(m)+'/'+target.count
  $('meter').innerHTML=target.links.map(t=>'<i style="background:'+((m&1<<t.i)?colors[t.i]:'#435c70')+'"></i>').join('')
  $('points').innerHTML=icon('bolt')+s.points
  $('lab').dataset.dot=+cost.some((c,i)=>!has(i)&&s.points>=c)
  $('carview').hidden=!s.ride||!!held
  $('carview').textContent='FC–07   /   '+(path?'AUTO':'DRIVE')
  $('car').innerHTML=held?icon('back')+'收线':icon('car')+(s.ride?'下车':'工程车')
  $('auto').innerHTML=path?icon('pause')+'停止':complete()?icon('map')+'地图':icon('auto')+(held&&target.cross&&!needsClip()?'去对柜':near?'对正':'导航')
  $('ret').hidden=near||!!drag
  let msg=icon('grab')+'按住线头，拖到同色插口'
  if(path)msg=icon('auto')+'前往 '+target.name+(remote?' 对柜':'')+' · '+Math.ceil(dist(player,point))+' m'
  else if(complete())msg=icon('ok')+(done.length===18?'本城已接通 · 地图可选其他城市':'已接通 '+target.name)
  else if(!near&&!drag)msg=icon('auto')+(remote?'带线去右侧对柜 · 点「去对柜」':'点「导航」回到 '+target.name)
  else if(held){
    let pin='<strong style="color:'+colors[held.i]+'">0'+(held.i+1)+'</strong>'
    if(needsClip())msg=icon('grab')+pin+' 先穿过中间的同色线扣'
    else if(!drag&&remote&&!near)msg='带线前往对柜'
    else if(held.over?.i===held.i)msg=icon('plug')+pin+' 松开接通'
    else if(remote&&!near)msg=icon('grab')+'松手持线，再走向右侧对柜'
    else msg=icon('plug')+pin+(drag?' 拖到发光插口松手':' 拖动手中线头接入同号口')
  }else if(target.clip&&!(has(2)&&s.autoClip))msg=icon('grab')+'拖线穿过同色线扣，再接入插口'
  else if(target.cross)msg=icon('grab')+'拿起线头，松手后带到右侧对柜'
  else if(target.j||s.city)msg=icon('grab')+'按编号与颜色交叉接线'
  if($('guide').innerHTML!==msg)$('guide').innerHTML=msg
  let active=units.filter(u=>enabled(u.i))
  $('assist').hidden=!active.length
  if(active.length)$('assist').innerHTML=icon('fleet')+active.map(u=>(u.i?'搬运':'巡检')+' '+u.status).join('　')
}
function bots(dt){
  for(let u of units){
    if(!enabled(u.i))continue
    let n=u.goal
    if(!n||target===n||full(n)===mask(n)||s.zones[u.i]>=0&&n.l!==s.zones[u.i]){
      const allowed=nodes.filter(t=>t!==target&&t!==units[1-u.i].goal&&mask(t)!==full(t)&&(s.zones[u.i]===-1||t.l===s.zones[u.i])&&(!u.i||!s.parts[s.city]?.includes(t.id)))
      n=u.goal=allowed.sort((a,b)=>dist(u,a.origin)-dist(u,b.origin))[0]||null
      u.work=0;u.road=n?route(u,{x:n.origin.x+.96,z:n.z+1.49}):route(u,{x:lane(u.x)+2.91,z:1.5+u.i})
    }
    if(!n){
      u.status='待命'
      advance(u,u.road,dt*2.8);continue
    }
    if(!advance(u,u.road,dt*(u.i?2.45:3.6)*(has(3)?1.5:1))){u.status=n.name+' 在途';continue}
    u.work+=dt
    let end=u.i?6:12
    u.status=n.name+' '+Math.round(100*u.work/end)+'%'
    if(u.work<end)continue
    if(u.i){s.parts[s.city]??=[];s.parts[s.city].push(n.id)}
    let num=0
    for(let t of n.links){
      if(mask(n)&1<<t.i)continue
      s.work[u.i]++;num++;record(n,t.i,false)
      if(num>=(!u.i&&has(5)?2:1))break
    }
    refresh(n,mask(n)===full(n))
    if(mask(n)===full(n))tell(names[u.i]+' 已接通 '+n.name+' · +1 研发点')
    u.goal=null;u.work=0;save();hud()
  }
}
function ring(p,r,col,percent=1){
  g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.arc(p.x,p.y,r,-1.57,Math.PI*2*percent-1.57);g.stroke()
}
function aim(p,color,r,k=0){
  if(!p)return
  g.save();g.translate(p.x,p.y);g.strokeStyle=color;g.lineWidth=2.5;g.lineCap='round'
  g.shadowColor=color;g.shadowBlur=9
  for(let j=0;j<4;j++){g.beginPath();g.moveTo(r*.58,r*.83);g.lineTo(r,r*.83);g.lineTo(r,r*.38);g.stroke();g.rotate(Math.PI/2)}
  if(k)ring({x:0,y:0},r+4,color)
  g.restore()
}
function dot(p,r,color){g.beginPath();g.arc(p.x,p.y,r,0,Math.PI*2);g.fillStyle=color;g.fill()}
function guideArrow(p){
  if(!p||path||drag)return
  let a=proj(p)
  if(inView(p,!!(held&&target.cross&&!needsClip())))return
  let h=Math.atan2(player.x-p.x,player.z-p.z)-player.yaw
  let dx=-Math.sin(h),dy=-Math.cos(h)
  let x=a?clamp(a.x,66,W-66):clamp(W/2+dx*W,60,W-60),y=a?clamp(a.y,H*.3,H*.66):clamp(H/2+dy*H,H*.3,H*.63)
  g.save();g.translate(x,y);g.fillStyle='#0a1e2fee';g.strokeStyle=yellow;g.lineWidth=1.6;g.beginPath();g.roundRect(-48,-15,96,30,8);g.fill();g.stroke()
  g.textAlign='center';g.font='bold 13px system-ui';g.fillStyle=yellow;g.fillText(target.name+'  '+Math.ceil(dist(p,player))+' m',0,5);g.restore()
}
function effects(){
  g.clearRect(0,0,W,H)
  if(modalName)return
  if(path){
    let before=player
    for(let end of path){
      let d=dist(before,end)
      for(let j=(clock*1.5)%.55;j<d;j+=.55){
        let p=v(before.x,.04,before.z).lerp(v(end.x,.04,end.z),j/d),a=proj(p)
        if(inside(a)&&dist(player,p)<8){g.save();g.shadowColor=mint;g.shadowBlur=10;dot(a,clamp(17/dist(player,p),2,8),mint);g.restore()}
      }
      before=end
    }
  }else if(!complete()){
    let t=target.links.find(t=>!(current(target)&1<<t.i)),p=nextPoint()
    guideArrow(p)
    if(held){
      let near=inView(p,!!(target.cross&&!needsClip())),snap=held.over?.i===held.i&&!needsClip()
      if(near){
        let pos=proj(p),col=colors[held.i]
        let radius=clamp(H*cam.projectionMatrix.elements[5]*(needsClip()?.1:.145)/p.distanceTo(cam.position),18,104)
        aim(pos,col,radius+3*Math.sin(clock*5),snap)
        if(s.help&&!snap){
          let a=proj(held.p)
          if(a){
            g.save();g.strokeStyle=col;g.globalAlpha=.65;g.lineWidth=2;g.setLineDash([4,7]);g.lineDashOffset=-clock*18
            g.beginPath();g.moveTo(a.x,a.y);g.quadraticCurveTo((a.x+pos.x)*.5,(a.y+pos.y)*.5-22,pos.x,pos.y);g.stroke();g.restore()
          }
        }
      }
      if(!drag){const a=proj(held.p);if(a)aim(a,colors[held.i],clamp(.143*H*cam.projectionMatrix.elements[5]/1.25,28,155))}
      if(held.over&&held.over.i!==held.i)aim(proj(held.over.dest),'#ff7666',25)
    }else if(t&&inView(t.free)){
      const n=hover?.n===target?hover.t:t,q=proj(n.free)
      if(hover||s.help&&s.drags<3){
        const size=clamp(H*cam.projectionMatrix.elements[5]*.147/n.free.distanceTo(cam.position),22,100)
        aim(q,colors[n.i],size+Math.sin(clock*4)*2)
        if(!hover&&s.help&&s.drags===0&&!target.cross&&!target.clip){
          let dest=proj(n.dest)
          if(dest){
            const u=(clock*.45)%1
            g.save();g.globalAlpha=.6;g.strokeStyle=colors[n.i];g.setLineDash([4,8]);g.lineDashOffset=-clock*20;g.lineWidth=2;g.beginPath();g.moveTo(q.x+size,q.y);g.lineTo(dest.x-size,dest.y);g.stroke();g.globalAlpha=1
            let x=q.x+size+(dest.x-q.x-size*2)*u,y=q.y+(dest.y-q.y)*u
            g.shadowColor=colors[n.i];g.shadowBlur=12;dot({x,y},5,'white');g.restore()
          }
        }
      }
    }
  }
  passed=passed.filter(a=>clock-a.time<.58)
  for(let a of passed){
    let q=proj(a.p),u=(clock-a.time)/.58;if(!q)continue
    g.save();g.globalAlpha=1-u;g.shadowColor=colors[a.i];g.shadowBlur=15;ring(q,12+u*52,colors[a.i])
    for(let j=0;j<12;j++)dot({x:q.x+Math.cos(j*1.92)*u*(55+j*4),y:q.y+Math.sin(j*1.92)*u*77+30*u*u},3-u*2,colors[a.i]);g.restore()
  }
  if(anim){
    let u=(clock-anim.time)/.91
    if(u>=1){anim=null;return}
    let f=u*(anim.line.length-1),k=Math.floor(f),a=proj(anim.line[k].clone().lerp(anim.line[k+1],f-k))
    if(a){g.save();g.shadowColor=colors[anim.i];g.shadowBlur=19;dot(a,7,colors[anim.i]);dot(a,4,'white');g.restore()}
  }
}
function display(){
  if(!dirty)return
  let base=[],extra=[]
  const near=player.z> -31.97&&player.z<3.75
  for(let l=0;l<3;l++)if(!near||[0,-10,10][l]===lane(player.x))base.push(rooms[l])
  for(let n of nodes)if((!near||lane(player.x)===n.baseX)&&dist(player,n.origin)<25){
    base.push(stations[n.id],leads[n.id])
  }
  if(held)extra.push(movingLine())
  for(let u of units)if(has(u.i)&&dist(u,player)<17)extra.push(machine(u.i,v(u.x,u.i?.33:2.47+.085*Math.sin(clock*3),u.z),enabled(u.i)))
  engine.draw(base,extra,[player.x,player.z,player.yaw,player.pitch,s.ride,rev].join('/'),moving)
  for(let b of extra)b.dispose()
  dirty=false
}
let last=performance.now(),moving=false,still=0
function frame(now){
  let dt=clamp((now-last)/1000,.001,.19);last=now
  if(!modalName&&!document.hidden){
    clock+=dt;updateProgress();walk(dt);bots(dt);heldPhysics(dt)
    if(soft){
      let m=!!(path||look||joy[0]||joy[1]||keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||keys.ArrowLeft||keys.ArrowRight)
      if(m)still=clock+.12
      m=m||clock<still
      if(m!==moving){moving=m;dirty=true}
    }
    if(clock-lastUI>.18&&(dirty||path||drag||s.bots.length)){hud();lastUI=clock}
    if(clock-lastDraw>1/(soft?25:40)&&units.some(u=>has(u.i)&&dist(u,player)<17))dirty=true
    if(dirty){display();lastDraw=clock}
    effects()
  }
  requestAnimationFrame(frame)
}
function close(){modalName='';$('veil').hidden=true;hud();dirty=true}
function show(kind){
  resetInput();modalName=kind;path=null
  const titles={map:'机房地图',lab:'技术研发',fleet:'自动化机组',goals:'任务与成就',gear:'设置与操作'}
  const sections={map:mapMenu,lab:labMenu,fleet:fleetMenu,goals:goalMenu,gear:settings}
  $('box').innerHTML='<button id="close" aria-label="关闭">'+icon('close')+'</button><h2>'+titles[kind]+'</h2>'+sections[kind]()
  $('veil').hidden=false;$('close').onclick=close
  $('box').scrollTop=0
}
for(let id of ['map','lab','fleet','goals','gear'])$(id).onclick=()=>show(id)
$('veil').onclick=e=>{if(e.target===$('veil'))close()}
const btn=(key,val,title,on=false)=>'<button data-key="'+key+'" data-val="'+val+'" class="'+(on?'on':'')+'">'+title+'</button>'
const row=(title,desc,action)=>'<div class="list spread"><div>'+title+'<small>'+desc+'</small></div>'+action+'</div>'
function mapMenu(){
  return '<div class="tabs">'+cities.map((c,i)=>btn('city',i,c+' '+s.done[i].length+'/18',i===s.city)).join('')+'</div><p>选择机柜自动前往。已接通的机柜可重练，保留原进度。</p><div class="grid">'+nodes.map(n=>'<button data-key="station" data-val="'+n.id+'" class="'+(mask(n)===full(n)?'on':n===target?'here':'')+'">'+n.name+'<small>'+(mask(n)===full(n)?'✓ 重练':amount(n)+' / '+n.count)+'</small></button>').join('')+'</div><footer>01 直连　02 穿扣　03 跨柜　04 交叉　05 穿扣　06 桥接<br>切换机柜时手中的线会收回，已接通的线会保留。</footer>'
}
function labMenu(){
  return '<p>剩余 <b>'+s.points+' 研发点</b> · 首次接通整台机柜可得 1 点</p>'+names.map((name,i)=>row(name,info[i],has(i)?i<2?btn('fleet',0,'管理'):i===2?btn('clip',0,s.autoClip?'已开启':'已关闭',s.autoClip):'<b>已研发</b>':btn('buy',i,'研发 · '+cost[i]+' 点',s.points>=cost[i]))).join('')
}
function fleetMenu(){
  return '<p>机组在游玩时自动作业，避开你正在处理的机柜。可分别指定通道。</p>'+units.map(u=>{
    let i=u.i
    return row(names[i],(has(i)?enabled(i)?u.status:'已暂停':'待研发')+' · 累计接线 '+s.work[i]+' 根',has(i)?btn('run',i,enabled(i)?'暂停':'启动',enabled(i)):btn('lab',0,'去研发'))+'<div class="tabs">'+['全部','A 区','B 区','C 区'].map((x,k)=>btn('zone',i*10+k,x,s.zones[i]===k-1)).join('')+'</div><p>'+info[i]+'</p>'
  }).join('')+'<footer>搬运机器人每台只配送一次。无人机会继续处理余下的线路。</footer>'
}
function goalMenu(){
  let tasks=[['初次接通',total(),1],['手工艺人',s.drags,12],['过扣高手',s.clips,6],['跨柜布线',s.remote,6],['机组就绪',s.bots.length,2],['点亮一城',Math.max(...s.done.map(c=>c.length)),18],['全网联通',total(),54]]
  return '<p>已接通 <b>'+total()+' / 54 台</b>　手动布线 <b>'+s.meters.toFixed(1)+' 米</b></p>'+tasks.map(([a,b,n])=>row(a,'<progress style="accent-color:#67f5d4" value="'+b+'" max="'+n+'"></progress>',b>=n?'<b>已完成</b>':b+' / '+n)).join('')
}
function settings(){
  return '<p>按住左侧彩色线头拖到同色插口，松开接通。遇到线扣，先把线头拖过同色线扣。中途松手可以握住线头走动，再从手中继续拖线。</p><p>左摇杆或 WASD 移动，拖动空处转向。跨柜时可用「去对柜」。R 导航，E 辅助拿线或接线，M 地图，Esc 收线或关闭。</p><div class="row">'+btn('sound',0,'音效 '+(s.sound?'开':'关'))+btn('quality',0,s.quality?'高清画质':'流畅画质')+btn('help',0,'引导 '+(s.help?'开':'关'))+btn('travel',0,'自动转场 '+(s.travel!==false?'开':'关'))+btn('sense',0,'转向 '+s.sense+'×')+btn('screen',0,'切换全屏')+(soft?'':btn('cpu',0,'兼容模式'))+'</div><footer>光纤之城 2.0　·　'+engine.name+'　·　'+(saveFail?'本地存储不可用':'本地自动存档')+'<br>请在原浏览器中继续。清除网站数据会删除进度。</footer>'
}
$('box').onclick=async e=>{
  let b=e.target.closest('[data-key]');if(!b)return
  let k=b.dataset.key,i=Number(b.dataset.val),scroll=$('box').scrollTop
  if(k==='station'){releaseCable(true);select(nodes[i],done.includes(i));close();startNav();return}
  if(k==='city'){
    if(i!==s.city){let old=s.city;s.city=i;save();if(!saveFail)location.reload();else{s.city=old;tell('浏览器没有允许存储，无法切换城市',yellow)}}
    return
  }
  if(k==='buy'){
    if(s.points<cost[i]){tell('先接通整台机柜，获得研发点',yellow);return}
    if(!has(i)){s.tech.push(i);s.points-=cost[i];if(i<2){s.bots.push(i);units[i].x=target.baseX+2.15;units[i].z=target.z+1.35}sound('finish');tell(names[i]+' 已启用')}
  }
  if(k==='lab'||k==='fleet'){show(k);return}
  if(k==='run'){if(enabled(i)){s.bots=s.bots.filter(a=>a!==i);units[i].goal=null}else s.bots.push(i)}
  if(k==='zone'){let u=Math.floor(i/10);s.zones[u]=i%10-1;units[u].goal=null}
  if(k==='clip')s.autoClip=!s.autoClip
  if(k==='help')s.help=!s.help
  if(k==='travel')s.travel=s.travel===false
  if(k==='quality'){s.quality=1-s.quality;resize()}
  if(k==='sense')s.sense=s.sense===1?1.4:s.sense===1.4?.7:1
  if(k==='sound'){s.sound=!s.sound;warm();sound('tap')}
  if(k==='cpu'){softwareMode();return}
  if(k==='screen'){
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{tell('当前浏览器不支持全屏',yellow)}
    return
  }
  save();show(modalName);$('box').scrollTop=scroll
}
hud();display();$('load').hidden=true;requestAnimationFrame(frame)
