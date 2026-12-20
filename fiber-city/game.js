import {resumeLinks,goalOf,socketOf,portTag,takeLine,patch} from './links.js'
import {nodes,areas,letters,rows,ports,totalPorts,dock} from './layout.js'
import {v,clamp,cam,renderer} from './render.js'
import {colors,accents,mint,yellow,grabPos,portPos} from './art.js'
import {dist,route,advance,valid,lane} from './route.js'
import {restore,network,upgrades,buy,price,value,firstFree} from './simulation.js'
import {scenery,ray} from './world.js'

const $=id=>document.getElementById(id),key='fiber.city.v3',cv=$('world'),fx=$('fx'),g=fx.getContext('2d')
let forceCPU=false
try{forceCPU=sessionStorage.getItem('fiber.cpu')==='1'}catch{}
const engine=renderer(cv,forceCPU),soft=engine.name!=='WebGL 2'
function softwareMode(){
  save();try{sessionStorage.setItem('fiber.cpu','1');location.reload()}
  catch{tell('当前浏览器无法切换模式，请重新打开',yellow)}
}
if(!soft)cv.addEventListener('webglcontextlost',e=>{e.preventDefault();softwareMode()})
const paths={
map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
drone:'M6 6l12 12M18 6L6 18M3 5h6M15 5h6M3 19h6M15 19h6M9 9h6v6H9z',lab:'M5 12l7-7 7 7M5 20l7-7 7 7',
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
const money=n=>n.toLocaleString('zh-CN'),machineName=i=>i?'分线车':'无人机'
const html=(id,str)=>{const el=$(id);if(el._src!==str){el.innerHTML=str;el._src=str}}
const label=(id,str)=>{const el=$(id);if(el&&el.textContent!==str)el.textContent=str}
$('coin').innerHTML=icon('bolt')
let raw
try{raw=JSON.parse(localStorage.getItem(key)||localStorage.getItem('fiber.city.v1')||'null')}catch{}
const s=restore(raw),net=network(s,paid),{count,stats,units,free,enabled}=net
resumeLinks(s,raw)
s.lift=0
let liftTo=0,focus=null
let draw=scenery(engine,s,net)
let worker,threaded=false,busy=false,workerName='',presented=0
const sent=new Int16Array(nodes.length).fill(-1)
let target=nodes[s.target]
if(s.dual&&s.job)target=goalOf(s.job)
else if(!free(target))target=net.nearest(target.origin)||target
s.target=target.id
const home=n=>dock(n,innerWidth/innerHeight),player=home(target)
let W,H,clock=0,modalName='',path=null,point=null,drag=null,look=null,stick=null,joy=[0,0],keys={},dirty=true,moving=false,still=0
let working=!s.dual&&s.resume&&s.assist&&free(target),held=false,carry=0,transition=0,changed=false,lastSave=0,bursts=[],bonus=0
let lastUI=-1,lastSound=-1,selected=target,navWork=false,blocked=false,walked=false
let notice,ctx,saveFail=false,velocity=0
function tell(msg,color=mint,time=1950){
  clearTimeout(notice);$('notice').hidden=false;$('notice').textContent=msg;$('notice').style.color=color
  notice=setTimeout(()=>$('notice').hidden=true,time)
}
function save(){s.resume=working||!!transition||!!(navWork&&path);net.snapshot();changed=false;lastSave=clock;try{localStorage.setItem(key,JSON.stringify(s))}catch{if(!saveFail)tell('本地存储不可用，进度仅在本页有效',yellow,5000);saveFail=true}}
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
function camera(){
  cam.position.set(player.x,1.535+(s.ride?.055:0)+s.lift,player.z)
  cam.rotation.set(player.pitch,player.yaw,0,'YXZ')
  cam.updateMatrixWorld();dirty=true
}
function resize(){
  const docked=!path&&dist(player,home(target))<.97
  W=innerWidth;H=innerHeight
  cam.aspect=W/H;cam.fov=Math.max(cam.aspect>1.36?70:64,Math.atan(.713/cam.aspect)*360/Math.PI)
  cam.updateProjectionMatrix()
  // Native device pixels for the whole frame. Movement never reallocates the buffers.
  const d=devicePixelRatio||1,w=Math.round(W*d),h=Math.round(H*d)
  if(threaded){cv.width=w;cv.height=h}else engine.size(w,h)
  fx.width=w;fx.height=h;g.setTransform(w/W,0,0,h/H,0,0)
  if(docked)Object.assign(player,home(target))
  if(path){point=home(target);path=route(player,point)}
  camera()
}
onresize=resize;resize()
function proj(p){
  let a=p.clone().project(cam)
  return a.z< -1||a.z>1?null:{x:(a.x+1)*W/2,y:(1-a.y)*H/2}
}
function front(n){
  const dz=player.z-n.z
  return dz>1.12&&dz<4.88&&Math.abs(player.x-n.origin.x)<2.8
}
function nearby(){
  let l=lane(player.x)/10
  for(let i=l*rows;i<(l+1)*rows;i++)if(front(nodes[i]))return nodes[i]
}
function paid({n,add,source,slot,done}){
  changed=true
  if(n===target||dist(player,n.origin)<12)dirty=true
  if(n===target){
    if(source<0&&clock-lastSound>.61){sound('tap');lastSound=clock}
    bonus+=add
    if(add>=5||done||!bursts.length||clock-bursts.at(-1).time>.48){
      bursts.push({p:portPos(n,slot),time:clock,add:bonus,c:colors[Math.floor(slot/20)]});bonus=0
    }
    if(done){
      working=false;if(!s.dual)drag=null;held=false
      if(!s.dual&&s.travel&&s.assist&&!blocked&&!path)transition=clock+1.15
      sound('finish')
      if(!modalName)tell(n.name+' 全部接通 · '+stats.complete+' 台已完成')
    }
  }
  if(stats.total===totalPorts){tell('全网恢复！76,800 口全部接通',mint,5200);transition=0}
  if(done)save()
}
function choose(n){
  focus=null
  s.target=n.id;target=n;transition=0;path=null;working=false;blocked=false
  carry=0;bonus=0;drag=null;held=false;bursts=[];changed=true;dirty=true
}
function feed(at=0,byHand=false){
  if(s.dual)return
  if(!free(target)||!front(target)||path)return
  if(byHand){
    net.connect(target,20+s.levels[0]*5,-1,at)
    s.pulls++;changed=true;sound('plug')
  }
  s.started=true;working=free(target)&&s.assist;blocked=false;transition=0
  if(!free(target)&&s.travel&&s.assist)transition=clock+1.12
  hud()
}
function startNav(n,action=true){
  if(s.dual){liftTo=0;action=false;if(s.job)n=goalOf(s.job)}
  if(!n)return show('goals')
  choose(n);point=home(n);path=route(player,point);navWork=action
  look=null;hud()
}
function cancelNav(){
  path=null;navWork=false;transition=0;blocked=true;hud()
}
function next(){
  const n=net.nearest(player)
  if(n)startNav(n)
  else show('goals')
}
function action(){
  if(s.dual)return fieldAction()
  if(path){cancelNav();return}
  const n=nearby()
  if(n&&free(n)){
    if(n!==target)choose(n)
    feed(firstFree(s.sockets[n.id]),true)
  }else if(free(target))startNav(target)
  else next()
}
function auto(){
  if(s.dual){if(path)cancelNav();else if(s.job||!front(target))returnToJob();else lift();return}
  if(path){cancelNav();return}
  if(!free(target)){next();return}
  if(front(target)){
    if(!s.assist){s.assist=true;s.travel=true;feed(0,true);tell('连续接线已开启')}
    else if(working){working=false;blocked=true;transition=0;save();hud()}
    else {s.started=true;working=true;blocked=false;save();hud()}
  }else startNav(target)
}
function move(dt){
  const x0=player.x,z0=player.z
  const moveX=joy[0]+(+!!keys.KeyD)-(+!!keys.KeyA),moveZ=joy[1]+(+!!keys.KeyS)-(+!!keys.KeyW)
  const speed=dt*value(s,1)*(s.ride?1.8:1)
  if(moveX||moveZ){
    focus=null
    if(path||transition)cancelNav()
    let sc=speed/Math.max(1,Math.hypot(moveX,moveZ))
    let xx=(moveX*Math.cos(player.yaw)+moveZ*Math.sin(player.yaw))*sc,zz=(moveZ*Math.cos(player.yaw)-moveX*Math.sin(player.yaw))*sc
    let steps=Math.max(1,Math.ceil(speed/.17))
    for(let k=0;k<steps;k++){
      if(valid(player.x+xx/steps,player.z))player.x+=xx/steps
      if(valid(player.x,player.z+zz/steps))player.z+=zz/steps
    }
    walked=true;camera()
    const n=nearby()
    if(!n){working=false;blocked=false}
    if(n&&(!s.dual||!s.job)&&(free(n)||s.dual)&&n!==target)choose(n)
  }else if(walked){
    walked=false
    if(s.assist&&!blocked&&front(target)&&free(target))feed()
  }
  if(keys.ArrowLeft||keys.ArrowRight){player.yaw+=dt*(keys.ArrowLeft?1.8:-1.8);camera()}
  if(path){
    const arrive=advance(player,path,speed),d=dist(player,point)
    // Look just beyond the next bend, then turn towards the panel before docking.
    const ahead={x:player.x,z:player.z}
    advance(ahead,path.slice(),Math.min(3.5,1.54+speed/dt*.082))
    const to=d<2.86||arrive?point.yaw:Math.atan2(player.x-ahead.x,player.z-ahead.z)
    const k=1-Math.exp(-dt*7.7),angle=to-player.yaw
    player.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*k
    player.pitch+=(point.pitch-player.pitch)*k
    if(arrive&&Math.cos(player.yaw-point.yaw)>.9994){
      Object.assign(player,point);path=null
      if(navWork&&s.assist&&free(target))feed()
      else if(navWork&&!free(target)&&s.travel&&stats.total<totalPorts)transition=clock+.46
      navWork=false;hud()
    }
    camera()
  }
  if(focus&&!path){
    const delta=focus.yaw-player.yaw,a=Math.atan2(Math.sin(delta),Math.cos(delta)),b=focus.pitch-player.pitch
    const k=1-Math.exp(-18*dt)
    player.yaw+=a*k;player.pitch+=b*k
    if(Math.abs(a)+Math.abs(b)<.001){Object.assign(player,focus);focus=null}
    camera()
  }
  velocity=Math.hypot(player.x-x0,player.z-z0)/dt
}
function update(dt){
  clock+=dt
  if(!modalName){
    if(transition&&clock>=transition){transition=0;if(stats.total<totalPorts)next()}
    if(s.lift!==liftTo){
      s.lift+=clamp(liftTo-s.lift,-dt*2.95,dt*2.95)
      if(Math.abs(s.lift-liftTo)<.001)s.lift=liftTo
      camera()
    }else if(s.lift===0)move(dt)
  }
  if(!s.dual&&(working||held)&&!path&&free(target)&&front(target)){
    carry+=value(s,0)*dt*(held?2.5:1)
    if(carry>=1){
      const k=Math.floor(carry);carry-=k
      net.connect(target,k)
    }
  }
  net.tick(dt)
  if(changed&&clock-lastSave>1.3)save()
}
function switchWork(){
  if(path)cancelNav()
  if(s.job&&s.dual){
    s.dual=false
    tell('已保留双端进度，切回后可继续')
  }else s.dual=!s.dual
  working=false;held=false;transition=0;blocked=true
  resetInput();focus=null;liftTo=s.lift=0
  if(s.job&&s.dual)choose(goalOf(s.job))
  camera();save();hud()
}
function align(n){
  choose(n);Object.assign(player,home(n));camera()
}
function take(color){
  if(!s.dual||s.job||path)return
  const n=nearby()
  if(!n){startNav(target,false);return}
  if(n!==target)choose(n)
  if(liftTo>0&&s.lift<2.33)return tell('升降台正在上升',yellow)
  const high=s.lift>2.33
  if(s.lift>0&&!high)return
  takeLine(s,net,n,color,high)
  blocked=true;working=false;transition=0;liftTo=0;dirty=true
  sound('grip');save();hud()
}
function returnToJob(){
  const n=s.job?goalOf(s.job):target
  if(!front(n)||dist(player,home(n))>.4)startNav(n,false)
  else{align(n);hud()}
}
function attemptPort(x,y){
  const j=s.job
  if(!j||!s.dual||path||s.lift>0)return
  const n=goalOf(j),slot=socketOf(j)
  if(!front(n)){returnToJob();return}
  const spot=jobSpot(),r=touchRange()
  if(!spot||spot.x<0||spot.x>W||spot.y<0||spot.y>H){
    returnToJob();return
  }
  if(Math.hypot(x-spot.x,y-spot.y)>r){
    const p=ray(x,y,W,H,n)
    if(p?.panel){sound('wrong');tell('请对准亮圈里的 '+portTag(n,slot),yellow)}
    else if(j.stage===2)tell('点亮圈拾起线头',yellow)
    return
  }
  if(j.stage===2){
    j.stage=3;dirty=true
    const view=home(n)
    focus={yaw:view.yaw,pitch:view.pitch}
    camera();sound('grip');save();hud();return
  }
  focus=null
  const result=patch(s,net,n,slot)
  if(!result)return
  dirty=true;transition=0;blocked=true;working=false;held=false
  if(result.first){
    choose(nodes[j.b]);blocked=true;sound('plug')
    tell('第一端已锁定 · 顺着彩线找另一端',colors[j.color])
  }else{
    sound('finish')
    tell('双端接通！　+'+result.earned+' 金币 · 第 '+s.links+' 根',yellow,2600)
    bursts.push({p:portPos(n,slot),time:clock,add:result.fee,c:colors[j.color]})
  }
  camera();save();hud()
}
function jobPoint(){
  const j=s.job
  if(!j)return null
  const n=goalOf(j)
  if(j.stage===2)return v(n.origin.x-1.16,.44,n.z+1.22)
  const p=portPos(n,socketOf(j));p.z=n.z+.08
  return p
}
function jobSpot(){const point=jobPoint();return point&&proj(point)}
function touchRange(){
  return Math.max(23,Math.min(38,H*.042))
}
function lift(){
  if(path||s.job||!s.dual)return
  const n=nearby()
  if(!n){returnToJob();return}
  if(liftTo>0||s.lift>0){liftTo=0;return}
  s.ride=false;align(n);liftTo=2.52;hud()
}
function fieldAction(){
  if(path){cancelNav();return}
  if(!s.job){take((s.links*3+3)%10);return}
  const n=goalOf(s.job)
  if(!front(n)||s.lift>0){returnToJob();return}
  const spot=jobSpot()
  if(!spot||Math.hypot(spot.x-W/2,spot.y-H/2)>touchRange()){
    const a=jobPoint().sub(cam.position)
    focus={yaw:Math.atan2(-a.x,-a.z),pitch:Math.atan2(a.y,Math.hypot(a.x,a.z))}
    tell(s.job.stage===2?'已瞄准 · 再按一次拾取':'已瞄准 · 再按一次插入',yellow,990)
    return
  }
  attemptPort(W/2,H/2)
}
function fieldHUD(){
  const j=s.job,near=front(target),ready=near&&!path
  const expected=j&&portTag(goalOf(j),socketOf(j))
  let text
  if(path)text=directions()
  else if(liftTo&&s.lift<2.5)text='升降台上行 · '+s.lift.toFixed(1)+' 米'
  else if(!liftTo&&s.lift>0)text='升降台下降中'
  else if(s.lift>0)text='点选悬挂线头 · 高空作业 +70'
  else if(!j)text=near?'从地上拾一根线，接好两端':'返回机柜旁的线堆'
  else if(j.stage===2)text=ready?'捡起同色线头 · '+target.name:'顺线去 '+target.name+' · 点导航可带路'
  else text=ready?'点亮圈插入 '+expected:'带线前往 '+expected
  html('guide',icon(j?'plug':'grab')+text)
  label('taskstate',j?(j.stage===1?'第一端':j.stage===2?'找另一端':'第二端')+'　'+expected:'双端接线　'+s.links+' 根')
  $('taskstate').style.setProperty('--wire',j?colors[j.color]:mint)
  $('auto').hidden=!!path
  html('auto',icon('auto')+(j||!ready?'导航':liftTo?'下降':'升降台'))
  html('grab',icon(path?'pause':j?'plug':'grab')+(path?'停止导航':!ready?'去机柜':!j?liftTo?'取高线':'捡线':j.stage===2?'对准拾取':'对准插入'))
  $('grab').classList.toggle('active',!!j)
  $('ret').hidden=!j||!!path||!!drag
  $('car').hidden=s.lift>0||liftTo>0
}
function tagAt(p,title,col,above=true){
  const size=H<530||W<510?12:15
  g.save();g.font='bold '+size+'px system-ui'
  const w=Math.ceil(g.measureText(title).width+22),h=size+14
  const x=clamp(p.x,w/2+6,W-w/2-6),y=clamp(p.y+(above?-1:1)*(30+h/2),h/2+4,H-h/2-4)
  g.fillStyle='#071828f5';g.strokeStyle=col;g.lineWidth=1.5;g.beginPath()
  g.roundRect(x-w/2,y-h/2,w,h,8);g.fill();g.stroke()
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=col;g.fillText(title,x,y)
  g.restore()
}
function fieldFX(){
  const j=s.job
  if(!front(target)||s.lift>0&&s.lift<2.43)return
  if(!j){
    if(!s.help)return
    const p=proj(s.lift>0?v(target.origin.x-.26,3.97,target.z+1.15):v(target.origin.x-1.10,.30,target.z+1.06))
    if(p){aim(p,yellow,18+3*Math.sin(5*clock));tagAt(p,s.lift?'取一根高线':'点这里捡线',yellow)}
    return
  }
  const p=jobSpot(),col=colors[j.color]
  if(!p||p.x<0||p.x>W||p.y<0||p.y>H)return
  const r=touchRange()
  g.save();g.strokeStyle='#04121f';g.lineWidth=6;g.beginPath();g.arc(p.x,p.y,r*.65,0,7);g.stroke()
  g.shadowBlur=10;g.shadowColor=col;ring(p,r*.65,col)
  aim(p,col,r*.8+2*Math.sin(clock*4));dot(p,3.2,'white');g.restore()
  const id=socketOf(j)
  const title=j.stage===2?'拾起另一端':String(id+1)+' 号 · '+(Math.floor(id/20)+1)+' 排 '+(id%20+1)+' 列'
  tagAt(p,title,col,p.y>H*.35||p.y>H-145)
}

function hit(n,x,y){
  if(!n||(!s.dual&&!free(n)))return null
  const point=ray(x,y,W,H,n)
  if(point?.panel||point?.spool)return point
  const a=proj(grabPos(n))
  if(a&&Math.hypot(x-a.x,y-a.y)<Math.max(31,Math.min(W,H)*.072))return {spool:true,row:0}
  return null
}
function pull(x,y){
  if(!drag)return
  const r=ray(x,y,W,H,drag.n,.4)
  drag.over=ray(x,y,W,H,drag.n)
  if(!drag.field)drag.row=drag.over?.row??drag.row
  if(r)drag.tip=r.p
  else drag.tip=v(2*x/W-1,1-2*y/H,.95).unproject(cam)
  dirty=true
}
cv.onpointerdown=e=>{
  if(modalName||e.button!==0||drag||look)return
  let x=e.clientX,y=e.clientY,id=e.pointerId
  cv.setPointerCapture(id)
  if(path)cancelNav()
  focus=null
  if(s.dual){
    const n=nearby(),p=hit(n,x,y)
    const floor=n&&proj(v(n.origin.x-1.10,.30,n.z+1.06))
    const onPile=floor&&x>floor.x-55&&x<floor.x+55&&y>=floor.y-60&&y<floor.y+22
    if(!s.job&&(p?.spool||s.lift>2.43||onPile)){
      const pos=n&&proj(v(n.origin.x-.26,3.97,n.z+1.15))
      if(!s.lift||pos&&Math.abs(pos.x-x)<H*.39&&Math.abs(pos.y-y)<H*.29){
        let color=(Math.floor(x/18)+Math.floor(y/15))%10
        if(s.lift>2.43){
          let best=Infinity
          for(let i=0;i<23;i++){
            const p=proj(v(n.origin.x-1.25+i*.09,3.893+.15*Math.sin(i*2.2),n.z+1.163))
            const d=p?Math.hypot(p.x-x,p.y-y):Infinity
            if(d<best){best=d;color=(i*7)%10}
          }
        }
        take(color)
        if(s.job&&s.lift===0)drag={n,x,y,id,row:s.job.color,field:true}
        return
      }
    }
    const spot=jobSpot()
    if(s.job&&front(target)&&spot&&Math.hypot(spot.x-x,spot.y-y)<=touchRange()){
      attemptPort(x,y);return
    }
    look={x,y,sx:x,sy:y,id,fieldTap:true}
    return
  }
  const n=nearby(),p=hit(n,x,y)
  if(p?.spool){
    if(n!==target)choose(n)
    drag={n,x,y,id,row:p.row};pull(x,y);sound('grip');hud()
  }else look={x,y,sx:x,sy:y,id,n: p?.panel?n:null,slot:p?.slot}
}
cv.onpointermove=e=>{
  let x=e.clientX,y=e.clientY
  if(look?.id===e.pointerId){
    if((look.n||look.fieldTap)&&Math.hypot(look.sx-x,look.sy-y)<7)return
    look.fieldTap=false
    look.n=null
    const speed=s.sense*2.66/Math.max(490,Math.min(W,H*1.35))
    player.yaw-=(x-look.x)*speed;player.pitch=clamp(player.pitch-(y-look.y)*speed,-1.27,1.27)
    look.x=x;look.y=y;camera()
  }else if(drag?.id===e.pointerId)pull(x,y)
  else if(e.pointerType==='mouse')cv.style.cursor=hit(nearby(),x,y)?'grab':'default'
}
function up(e){
  const ok=e.type==='pointerup'
  if(drag?.id===e.pointerId){
    pull(e.clientX,e.clientY)
    const d=drag;drag=null;dirty=true
    if(d.field){
      if(ok&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>18)attemptPort(e.clientX,e.clientY)
      hud();return
    }
    if(ok&&(d.over?.panel||Math.hypot(e.clientX-d.x,e.clientY-d.y)<19))feed(d.over?.panel?d.over.slot:0,true)
    else if(ok)tell('拖到右侧接口区松开，即可接入一束线',yellow)
    hud()
  }
  if(look?.id===e.pointerId){
    if(ok&&look.fieldTap&&s.job)attemptPort(e.clientX,e.clientY)
    if(ok&&look.n&&free(look.n)){
      if(look.n!==target)choose(look.n)
      feed(look.slot,true)
    }
    look=null
  }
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
function resetInput(){keys={};drag=look=null;held=false;resetStick();dirty=true}
onblur=resetInput
onkeydown=e=>{
  if(e.repeat)return
  warm()
  if(e.key==='Escape'){
    if(modalName)close()
    else if(path)cancelNav()
    else if(drag)resetInput()
    else show('gear')
    return
  }
  if(modalName)return
  keys[e.code]=true
  if(e.code==='KeyQ')switchWork()
  if(e.code==='KeyM')show('map')
  if(e.code==='KeyU')show('lab')
  if(e.code==='KeyR')auto()
  if(e.code==='KeyE'&&!drag){action();held=!s.dual&&free(target)&&front(target)&&!path}
}
onkeyup=e=>{keys[e.code]=false;if(e.code==='KeyE')held=false}
$('grab').onpointerdown=e=>{
  if(e.button!==0)return
  e.currentTarget.setPointerCapture(e.pointerId)
  action();held=!s.dual&&free(target)&&front(target)&&!path;hud()
}
$('grab').onpointerup=$('grab').onpointercancel=$('grab').onlostpointercapture=()=>{held=false;hud()}
$('grab').onclick=e=>{if(e.detail===0)action()}
$('car').onclick=()=>{s.ride=!s.ride;save();camera();hud();tell(s.ride?'工程车 · 移速 ×1.8':'已下车')}
function status(u,long=false){
  if(!s.levels[2+u.i])return '未解锁'
  if(!enabled(u.i))return '已暂停'
  if(stats.total===totalPorts)return '全网已接通'
  if(!u.goal||!free(u.goal))return '正在换柜'
  const name=u.goal.name
  if(u.road.length)return name+' · 在途 '+Math.ceil(dist(u,u.goal.origin))+' m'
  return name+' · '+count[u.goal.id]+'/200'+(long?' · '+value(s,2+u.i)+' 口/秒':'')
}
const percent=()=>stats.total===totalPorts?'100':(stats.total/totalPorts*100).toFixed(2)
function speedNow(){
  return (held?value(s,0)*2.5:working?value(s,0):0)+units.reduce((a,u)=>a+(enabled(u.i)&&u.goal&&free(u.goal)&&!u.road.length?value(s,2+u.i):0),0)
}
function directions(){
  let meters=0,a=player,turn=''
  for(const point of path){
    const d=dist(a,point)
    if(!turn&&d>.26){
      const angle=Math.atan2(a.x-point.x,a.z-point.z)-player.yaw
      const delta=Math.atan2(Math.sin(angle),Math.cos(angle))
      turn=Math.abs(delta)>2.6?'掉头':delta>.48?'向左转':delta<-.48?'向右转':'直行'
    }
    meters+=d;a=point
  }
  return (turn||'抵达')+' · '+target.name+'　'+Math.ceil(meters)+' 米'
}
function hud(){
  const amount=count[target.id],near=front(target),empty=stats.total===totalPorts
  label('tag',target.name);label('place',areas[target.bay]+'  '+amount+' / 200')
  const list=s.sockets[target.id]
  html('meter',colors.map((c,i)=>{
    const p=list?.[i]?list[i].toString(2).replaceAll('0','').length*5:0
    return '<i style="background:linear-gradient(90deg,'+c+' '+p+'%,#385365 '+p+'%)"></i>'
  }).join(''))
  label('points',money(s.credits));label('rate','+'+speedNow()+'/秒')
  label('global','全网 '+percent()+'%  ·  '+stats.complete+'/384 柜')
  $('lab').dataset.dot=+upgrades.some((_,i)=>s.credits>=price(s,i))
  $('fleet').classList.toggle('running',units.some(u=>enabled(u.i)))
  $('carview').hidden=!s.ride
  document.body.classList.toggle('riding',!!s.ride)
  label('carview',(path?'AUTO':'FC–07')+'　'+Math.round(velocity*3.6)+' km/h')
  html('car',icon('car')+(s.ride?'下车':'骑车'))
  $('auto').hidden=empty||!!path
  html('auto',!free(target)?icon('map')+'地图':!near?icon('auto')+'导航':working?icon('pause')+'暂停':icon('auto')+'自动')
  html('grab',path?icon('pause')+'停止导航':empty?icon('ok')+'已通关':!free(target)?icon('auto')+'下一柜':!near?icon('auto')+'去接线':working?icon('bolt')+(held?'加速中':'按住加速'):icon('grab')+'拾取线束')
  $('grab').classList.toggle('active',working||held)
  let msg=icon('grab')+'拖动线堆或黄色线头，接入右侧'
  if(path)msg=icon('auto')+directions()
  else if(empty)msg=icon('ok')+'全网恢复 · 76,800 口已接通'
  else if(!free(target))msg=icon('ok')+target.name+' 接通'+(transition?' · 即将前往下一柜':' · 可前往下一柜')
  else if(drag)msg=icon('plug')+(drag.over?.panel?'松手接入第 '+(drag.over.row+1)+' 排':'拖到任意一排松开')
  else if(!near)msg=icon('auto')+target.name+' · '+Math.ceil(dist(player,target.origin))+' 米，点「去接线」'
  else if(held)msg=icon('bolt')+'加速接线 · '+(2.5*value(s,0))+' 口/秒'
  else if(working)msg=icon('plug')+'连续接线 '+value(s,0)+' 口/秒'+(s.levels[2]===0&&s.credits>=80?'　<b>可解锁无人机</b>':' · 拖线可加速')
  else if(units.some(u=>u.goal===target&&!u.road.length&&enabled(u.i)))msg=icon('fleet')+'机组正在接线 · 拖线可协助'
  else if(blocked&&s.assist)msg=icon('pause')+'连续接线已暂停 · 点「自动」继续'
  else if(!s.assist)msg=icon('grab')+'手动接线 · 拖一束或长按加速'
  html('guide',msg)
  $('ret').hidden=near||!!drag
  const listUnits=units.filter(u=>s.levels[u.i+2])
  $('assist').hidden=!listUnits.length
  for(const u of units){
    $('watch'+u.i).hidden=!s.levels[u.i+2]
    html('watch'+u.i,icon(u.i?'fleet':'drone')+machineName(u.i)+' '+status(u))
  }
  $('car').hidden=false
  $('taskstate').hidden=!s.dual
  document.body.classList.toggle('dual',!!s.dual)
  html('mode',icon(s.dual?'bolt':'plug')+(s.dual?'快速接线':'双端接线')+(s.job&&!s.dual?' · 继续':''))
  if(s.dual)fieldHUD()
  $('metrics').hidden=!s.metrics
  if(modalName)liveMenu()
}
$('mode').onclick=switchWork
$('auto').onclick=()=>{if(!s.dual&&!free(target)&&!path)show('map');else auto()}
for(let i of [0,1]){
  const btn=document.createElement('button');btn.id='watch'+i;btn.hidden=true;btn.onclick=()=>show('fleet');$('assist').appendChild(btn)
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
function effects(){
  g.clearRect(0,0,W,H)
  if(path)return
  if(s.dual)fieldFX()
  else if(free(target)&&front(target)){
    const x=proj(grabPos(target)),i=firstFree(s.sockets[target.id]),p=proj(portPos(target,i))
    const crew=units.filter(u=>enabled(u.i)&&u.goal===target&&!u.road.length)
    for(let u of crew){
      const a=proj(v(u.x,u.i?1.24:(W/H<1.35?3.03:2.57),u.z))
      if(!a)continue
      const compact=W<870||H<500
      const width=compact?84:114,height=compact?21:28
      const left=clamp(a.x-width/2,4,W-width-4)
      g.save();g.fillStyle='#071725ed';g.strokeStyle=u.i?yellow:mint;g.lineWidth=1.3
      g.beginPath();g.roundRect(left,a.y-height/2,width,height,7);g.fill();g.stroke()
      g.textAlign='center';g.textBaseline='middle';g.fillStyle=u.i?yellow:mint
      g.font='bold '+(compact?11:14)+'px system-ui'
      g.fillText(machineName(u.i)+' +'+value(s,2+u.i)+'/秒',left+width/2,a.y)
      g.restore()
    }
    if(x&&!drag&&!working&&!held&&s.help&&!crew.length){
      const size=clamp(.281*H*cam.projectionMatrix.elements[5]/(player.z-target.z-.43),17,100)
      aim(x,yellow,size+2.5*Math.sin(clock*5))
      const y=proj(portPos(target,91))
      if(y&&y.x-x.x>size*2){
        g.save();g.strokeStyle='#ffe6a0';g.setLineDash([4,7]);g.lineDashOffset=-clock*23;g.lineWidth=2
        g.beginPath();g.moveTo(x.x+size,x.y);g.lineTo(y.x,y.y);g.stroke()
        const k=clock*.73%1
        g.shadowColor=yellow;g.shadowBlur=10;dot({x:x.x+size+(y.x-x.x-size)*k,y:x.y+(y.y-x.y)*k},4.5,'#fff2b6')
        g.restore();aim(y,yellow,clamp(size*.6,15,30))
      }
    }
    if(drag&&drag.over?.panel){
      const q=proj(portPos(target,drag.over.slot))
      aim(q,colors[drag.row],22,1)
    }
    if(p&&(working||held||crew.length)){
      const col=colors[Math.floor(i/20)]
      const size=clamp(H*cam.projectionMatrix.elements[5]/(player.z-target.z)*.045,7,22)
      g.save();g.shadowColor=col;g.shadowBlur=12;ring(p,size+Math.sin(12*clock)*2,col);dot(p,3,'white');g.restore()
    }
  }
  bursts=bursts.filter(b=>clock-b.time<.78)
  for(let b of bursts){
    const p=proj(b.p),t=(clock-b.time)/.78
    if(!p)continue
    g.save();g.globalAlpha=1-t*t
    if(t<.58){
      for(let k=0;k<8;k++)dot({x:p.x+Math.cos(k*1.63)*t*67,y:p.y+Math.sin(k*1.63)*t*56+22*t*t},2-t,b.c)
    }
    g.font='800 '+(W<750?15:20)+'px system-ui';g.textAlign='center'
    g.fillStyle=yellow;g.shadowBlur=5;g.shadowColor='#080d16';g.lineWidth=4;g.strokeStyle='#101b2ad4'
    const msg='+'+b.add
    g.strokeText(msg,p.x,p.y-14-46*t);g.fillText(msg,p.x,p.y-14-46*t);g.restore()
  }
}
// At most one frame can be in flight. On slow devices the next submission always
// uses the latest camera pose, without blocking the joystick or accumulating a queue.
function paintFrame(){
  if(!threaded){draw(player,drag,clock,moving,path);return}
  const changed=[]
  for(let id=0;id<count.length;id++){
    if(sent[id]===count[id])continue
    sent[id]=count[id]
    if(count[id])changed.push([id,count[id],s.sockets[id]])
  }
  const machines=units.map(u=>({i:u.i,x:u.x,z:u.z,slot:u.slot,goal:u.goal?.id,routing:u.road.length>0}))
  busy=true
  worker.postMessage({
    player,camera:cam.position.toArray(),clock,moving,path,changed,units:machines,ride:s.ride,
    dual:s.dual,job:s.dual?s.job:null,lift:s.lift,runs:s.runs,links:s.links,
    w:cv.width,h:cv.height,aspect:cam.aspect,fov:cam.fov,levels:s.levels,active:s.active,
    drag:drag?.tip?{id:drag.n.id,tip:drag.tip.toArray(),row:drag.row}:null
  })
}
async function enableCPU(){
  const res=await fetch('fiber-5.wasm')
  if(!res.ok)return
  const binary=await res.arrayBuffer()
  async function local(){
    worker?.terminate();worker=null
    if(threaded){
      engine.size(cv.width,cv.height)
      draw=scenery(engine,s,net)
    }
    workerName='';threaded=busy=false;dirty=true
    try{await engine.accelerate(binary);dirty=true}catch{}
  }
  if(typeof Worker==='undefined'||typeof OffscreenCanvas==='undefined')return local()
  try{
    worker=new Worker('draw-5.js')
    const screen=cv.getContext('2d')
    worker.onerror=()=>local()
    worker.onmessage=({data})=>{
      if(data.failure){console.warn(data.failure);local();return}
      if(data.ready){
        threaded=dirty=true;workerName='Wasm 3D'
        engine.release();draw=null
        return
      }
      const {image,mode}=data
      workerName=mode+' · 独立渲染'
      if(image.width===cv.width&&image.height===cv.height){
        screen.drawImage(image,0,0);presented++
      }else dirty=true
      image.close();busy=false
    }
    worker.postMessage({binary})
  }catch{await local()}
}
if(soft&&typeof WebAssembly!=='undefined')enableCPU().catch(()=>{})
let last=performance.now(),fpsStart=last,frames=0
function measure(now){
  if(!s.metrics||modalName){frames=presented=0;fpsStart=now;return}
  frames++
  if(now-fpsStart<750)return
  const samples=threaded&&moving?presented:frames
  const fps=Math.round(samples*1000/(now-fpsStart))
  label('metrics',(workerName||engine.name)+'  '+cv.width+'×'+cv.height+'  '+fps+' FPS')
  frames=presented=0;fpsStart=now
}
function frame(now){
  if(!document.hidden){
    let elapsed=clamp((now-last)/1000,0,1)
    // Fixed upper bound for steering and collision. Simulation is independent of the render rate.
    while(elapsed>0){let dt=Math.min(.05,elapsed);update(dt);elapsed-=dt}
    if(clock-lastUI>.154){hud();lastUI=clock}
    if(!modalName){
      let m=!!(path||look||joy[0]||joy[1]||keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD||keys.ArrowLeft||keys.ArrowRight)
      if(m)still=clock+.14
      m=m||clock<still
      if(moving!==m){moving=m;dirty=true}
      if(units.some(u=>enabled(u.i)&&dist(u,player)<15))dirty=true
      if(dirty&&!busy){
        paintFrame()
        dirty=false
      }
      effects()
    }
  }
  measure(now);last=now;requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden){resetInput();save()}})
addEventListener('pagehide',save)
addEventListener('pageshow',()=>{last=performance.now()})
const btn=(key,val,title,on=false,extra='')=>'<button data-key="'+key+'" data-val="'+val+'" class="'+(on?'on ':'')+extra+'">'+title+'</button>'
const row=(title,desc,action)=>'<div class="list spread"><div>'+title+'<small>'+desc+'</small></div>'+action+'</div>'
const titles={map:'全网地图',lab:'工具升级',fleet:'自动化调度',goals:'接线进度',gear:'设置与操作'}
function close(){
  modalName='';$('veil').hidden=true;hud();dirty=true
}
function show(kind){
  resetInput();modalName=kind
  if(kind==='map')selected=target
  const sections={map:mapMenu,lab:labMenu,fleet:fleetMenu,goals:goalMenu,gear:settings}
  $('box').innerHTML='<button id="close" aria-label="关闭">'+icon('close')+'</button><h2>'+titles[kind]+'</h2>'+sections[kind]()
  $('veil').hidden=false;$('close').onclick=close
  $('box').scrollTop=0;liveMenu()
  if(kind==='map'){
    const map=$('atlas')
    map.onpointerdown=e=>{
      const r=map.getBoundingClientRect()
      const l=clamp(Math.floor(((e.clientX-r.left)*map.width/r.width-48)/32),0,15)
      const j=clamp(Math.floor(((e.clientY-r.top)*map.height/r.height-31)/26),0,23)
      selected=nodes[l*rows+j];liveMenu()
    }
  }
}
for(let k in titles)$(k).onclick=()=>show(k)
$('veil').onclick=e=>{if(e.target===$('veil'))close()}
function mapMenu(){
  return '<div id="overview" class="sub"></div><div class="legend"><span><i style="background:#546879"></i>未接</span><span><i style="background:#4bb3f2"></i>部分</span><span><i style="background:#63f6cf"></i>完成</span><span><i style="background:#ffb53c"></i>机组</span><span>◎ 当前位置</span></div>'+
    '<div class="mapflex"><canvas id="atlas" width="568" height="662" aria-label="选择通道 A 至 P 和机柜 01 至 24"></canvas><aside><div class="summary"><h3 id="chosen"></h3><span id="chosenCount" class="bignum"></span></div><div class="spread"><select aria-label="通道" id="lane">'+[...letters].map((n,i)=>'<option value="'+i+'">'+n+' 区</option>').join('')+'</select><select aria-label="机柜编号" id="row">'+Array.from({length:rows},(_,i)=>'<option value="'+i+'">'+String(i+1).padStart(2,'0')+' 柜</option>').join('')+'</select></div>'+
    btn('travelTo',0,'自动前往',true)+btn('jump',0,'快速抵达')+btn('nearest',0,'最近的空口')+
    '<div id="distance" class="desc"></div></aside></div><footer>点选地图中的机柜，或按通道和编号查找。深色横线是连通各区的横向通道。</footer>'
}
function drawMap(){
  const a=$('atlas'),c=a.getContext('2d')
  c.clearRect(0,0,a.width,a.height);c.font='bold 20px monospace';c.textAlign='center'
  for(let i=0;i<16;i++){c.fillStyle='#c6dced';c.fillText(letters[i],64+i*32,24)}
  for(let i=0;i<24;i++){c.fillStyle=accents[Math.floor(i/6)];c.fillText(String(i+1).padStart(2,'0'),21,52+i*26)}
  const current=nearby()||nodes.reduce((a,b)=>dist(player,a.origin)<dist(player,b.origin)?a:b)
  for(let n of nodes){
    const x=64+n.l*32,y=44+n.j*26,done=count[n.id]
    c.fillStyle=done===200?mint:done?'#4bb3f2':'#485e72'
    const h=n.j%6===5?14:19
    c.beginPath();c.roundRect(x-12,y-h/2,24,h,4);c.fill()
    if(units.some(u=>u.goal===n)){c.fillStyle=yellow;c.beginPath();c.arc(x,y,6,0,6.29);c.fill()}
    if(n===current){c.lineWidth=3;c.strokeStyle='white';c.beginPath();c.arc(x,y,7,0,6.29);c.stroke()}
    if(n===selected){c.strokeStyle=yellow;c.lineWidth=3;c.strokeRect(x-15,y-12,30,24)}
  }
  label('chosen',areas[selected.bay]+' · '+selected.name)
  label('chosenCount',count[selected.id]+'/200')
  label('distance',Math.ceil(dist(player,home(selected)))+' 米 · '+(free(selected)?'还有 '+(200-count[selected.id])+' 个空口':'全部接通'))
  if(document.activeElement!==$('lane'))$('lane').value=selected.l
  if(document.activeElement!==$('row'))$('row').value=selected.j
}
const descriptions=['连续接线升级，手拉每束再多接 5 口','步行、骑车和两台机器一起提速','飞到有空口的机柜，自动补线','沿通道送线，每台机柜都能独立接完']
function labMenu(){
  return '<div id="bank" class="sub"></div><div class="desc">每接通 1 个新接口赚 1 枚金币。新设备买好就开工。</div>'+upgrades.map((u,i)=>{
    const level=s.levels[i],cost=price(s,i)
    const name=u.name+'<span class="level">Lv.'+level+'</span>'
    return row(name,'<b>'+value(s,i)+(cost?' → '+u.values[level+1]:'')+' '+u.unit+'</b><br>'+descriptions[i],cost?btn('buy',i,(level||i<2?'升级':'解锁')+' · '+money(cost),s.credits>=cost,'money'):'<b>已满级</b>')
  }).join('')+'<footer class="spread"><span>自动化设备可以单独暂停、定位和指定优先区域。</span>'+btn('fleet',0,'管理机组')+'</footer>'
}
function fleetMenu(){
  return '<div id="bank" class="sub"></div>'+units.map(({i})=>{
    const level=s.levels[2+i],name=upgrades[i+2].name
    if(!level)return row(name,descriptions[2+i],btn('lab',0,'解锁 · '+price(s,2+i)))
    return '<div class="item"><div class="spread"><strong>'+name+'　Lv.'+level+'</strong><small id="made'+i+'"></small></div><div class="fleetbar" id="status'+i+'"></div><progress class="working" max="200" id="pace'+i+'"></progress><div class="row"><select data-unit="'+i+'" aria-label="'+name+'优先区域">'+['全图就近',...areas.map(a=>a+'优先')].map((a,k)=>'<option value="'+(k-1)+'" '+(s.zones[i]===k-1?'selected':'')+'>'+a+'</option>').join('')+'</select>'+btn('run',i,enabled(i)?'暂停':'启动',enabled(i))+btn('watch',i,'看现场')+btn('dispatch',i,'派到本柜')+'</div></div>'
  }).join('')+'<footer>到达机柜后才开始接线。优先区接满会自动转区，只剩一柜时可以两台一起接。看地图和升级时照常工作，切到后台会暂停。</footer>'
}
function goalMenu(){
  return '<div id="overview" class="sub"></div><div class="stats" id="totals"></div><div id="tasks"></div><footer>每条通道有 24 台机柜，每 6 排形成一个区。全部接通后可以继续在机房里参观。</footer>'
}
function settings(){
  return '<p>双端接线时，点线堆取线，再点亮圈插入第一端。沿彩线走或点导航，到站捡起线头，插好第二端。用升降台可取高线。快速接线时可拖拽一束或长按加速，连续接线和自动换柜只作用于快速接线。两种玩法共享金币和机组。</p><p>左摇杆或 WASD 移动，划动空处转向。Q 切换玩法，E 对准接线，R 导航或自动，M 地图，U 升级，Esc 关闭。</p><div class="row">'+
    [['assist','连续接线'],['travel','自动换柜'],['help','拉线引导'],['sound','音效']].map(([k,t])=>btn(k,0,t+' '+(s[k]?'开':'关'),s[k])).join('')+
    btn('metrics',0,'显示帧率 '+(s.metrics?'开':'关'),s.metrics)+btn('sense',0,'转向 '+s.sense+'×')+btn('screen',0,'切换全屏')+(!soft?btn('cpu',0,'兼容模式'):forceCPU?btn('gpu',0,'恢复硬件加速'):'')+
    '</div><footer>光纤之城 5.0 · '+(workerName||engine.name)+' · '+cv.width+'×'+cv.height+' · '+(saveFail?'本地存储不可用':'本机自动存档')+'<br>只在游戏可见时结算。用同一浏览器继续，清除网站数据会丢失进度。</footer>'
}
function liveMenu(){
  label('bank','金币 '+money(s.credits)+'　·　当前 +'+speedNow()+' / 秒')
  label('overview',stats.complete+' / 384 柜　·　'+money(stats.total)+' / 76,800 口')
  if(modalName==='map')drawMap()
  if(modalName==='lab')for(let b of $('box').querySelectorAll('[data-key=buy]'))b.classList.toggle('on',s.credits>=price(s,+b.dataset.val))
  if(modalName==='fleet')for(let u of units)if(s.levels[2+u.i]){
    label('made'+u.i,'累计 '+money(s.made[u.i])+' 口')
    label('status'+u.i,status(u,true))
    $('pace'+u.i).value=u.goal?count[u.goal.id]:stats.total===totalPorts?200:0
  }
  if(modalName==='goals'){
    label('totals','双端完成 '+s.links+' 根 · 高空 '+s.highLinks+' 根　·　亲自接线 '+money(s.manual)+' 口　·　机组接线 '+money(s.made[0]+s.made[1])+' 口')
    const tasks=[['第一束线',s.pulls,1],['整柜点亮',stats.complete,1],['协同作业',s.levels.slice(2).filter(Boolean).length,2],
      ...areas.map((a,b)=>[a+'机房',nodes.filter(n=>n.bay===b&&!free(n)).length,96]),['全网恢复',stats.complete,384]]
    html('tasks',tasks.map(([title,n,max])=>row(title,'<progress value="'+n+'" max="'+max+'"></progress>',n>=max?'<b>已完成</b>':n+' / '+max)).join(''))
  }
}
$('box').onchange=e=>{
  const a=e.target
  if(a.dataset.unit!==undefined){
    const i=+a.dataset.unit;s.zones[i]=+a.value;net.assign(units[i],null);save()
  }else if(a.id==='lane'||a.id==='row'){selected=nodes[(+$('lane').value)*rows+(+$('row').value)];liveMenu()}
}
$('box').onclick=async e=>{
  const b=e.target.closest('[data-key]');if(!b)return
  const k=b.dataset.key,i=Number(b.dataset.val),scroll=$('box').scrollTop
  if(k==='lab'||k==='fleet'){show(k);return}
  if(k==='nearest'){selected=net.nearest(player)||target;liveMenu();return}
  if((k==='travelTo'||k==='watch'||k==='jump')&&s.dual&&s.job){
    const n=goalOf(s.job)
    if((k==='watch'?units[i].goal:selected)!==n){
      tell('手里有线，先去 '+n.name+'。切到快速接线可保留任务并自由移动',yellow,3200);return
    }
  }
  if(k==='travelTo'){close();startNav(selected,free(selected));return}
  if(k==='jump'||k==='watch'){
    const n=k==='watch'?units[i].goal:selected
    if(!n){tell('当前没有作业目标',yellow);return}
    liftTo=s.lift=0;choose(n);Object.assign(player,home(n));camera()
    if(k==='jump'&&s.assist&&free(n))feed()
    else blocked=true
    save();close();return
  }
  if(k==='buy'){
    const cost=price(s,i)
    if(!buy(s,i)){tell('还差 '+money(cost-s.credits)+' 枚金币',yellow);return}
    if(i>=2&&s.levels[i]===1){
      const u=units[i-2]
      u.x=target.baseX+2.35;u.z=target.z+2
      net.assign(u,free(target)?target:net.nearest(player))
    }
    sound('finish');tell(upgrades[i].name+' · Lv.'+s.levels[i]+'　'+value(s,i)+' '+upgrades[i].unit)
  }
  if(k==='run'){s.active[i]=!s.active[i];net.assign(units[i],null)}
  if(k==='dispatch'){
    if(!free(target)){tell('本柜已接满，机组会自动寻找空口',yellow);return}
    s.active[i]=true;net.assign(units[i],target);tell(machineName(i)+' 正在前往 '+target.name)
  }
  if(k==='assist'){s.assist=!s.assist;working=!!(!s.dual&&s.assist&&front(target)&&free(target)&&!path);blocked=false;transition=0}
  if(k==='travel'){s.travel=!s.travel;if(!s.travel)transition=0}
  if(k==='help')s.help=!s.help
  if(k==='metrics')s.metrics=!s.metrics
  if(k==='gpu'){save();try{sessionStorage.removeItem('fiber.cpu');location.reload()}catch{tell('请在新标签页中重试',yellow)}return}
  if(k==='sense')s.sense=s.sense===1?1.4:s.sense===1.4?.7:1
  if(k==='sound'){s.sound=!s.sound;warm();sound('tap')}
  if(k==='cpu'){softwareMode();return}
  if(k==='screen'){
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{tell('当前浏览器不支持全屏',yellow)}
    return
  }
  save();show(modalName);$('box').scrollTop=scroll
}
hud();draw(player,null,0,false);dirty=false;$('load').hidden=true
if(raw?.done&&raw.version!==3){save();tell('已导入原有机柜和研发进度')}
requestAnimationFrame(frame)
