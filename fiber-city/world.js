import {v,cam,Batch,clamp} from './render.js'
import {station,segment,wired,plug,machine,colors,grabPos,portPos,mint,yellow} from './art.js'
import {dist,lane} from './route.js'
import {lanes,nodes,rows} from './layout.js'

export function scenery(engine,soft,s,net){
  let serial=0,tick=0
  const chunks=new Map()
  function get(l,q,detail){
    const key=l*28+q
    let o=chunks.get(key)
    if(!o||detail&&!o.high){
      if(o)drop(o)
      const bay=Math.floor(q/7),j=q%7-1
      let n=detail&&j>=0?nodes[l*rows+bay*6+j]:null
      o={key,high:detail,n,env:segment(l,bay,j,detail),rack:n&&station(n,!net.free(n)),done:n&&!net.free(n),fill:-1,serial:++serial}
      chunks.set(key,o)
    }
    o.used=tick
    return o
  }
  function drop(o){
    o.env.dispose();o.rack?.dispose();o.leads?.dispose()
    chunks.delete(o.key)
  }
  function movingLine(n,tip,idx){
    const b=new Batch(),p=grabPos(n),q=tip.clone().add(v(-.11,0,0))
    const mid=p.clone().lerp(q,.5)
    mid.y=Math.max(.13,mid.y-.29);mid.z+=.315
    for(let k=-1;k<=1;k++){
      const a=v(0,k*.043,0)
      b.tube([p.clone().add(a),p.clone().add(v(.09,k*.041,.127)),mid.clone().add(a),q.clone().add(v(-.108,k*.031,0)),q],.021,colors[(idx+k+10)%10],16,5)
    }
    plug(b,tip,idx)
    return b.seal()
  }
  function draw(player,drag,clock,moving){
    const base=[],extra=[],temporary=[]
    const center=Math.round((4-player.z)/6),l0=lane(player.x)/10
    const f=cam.getWorldDirection(v())
    const horiz=Math.atan(1/cam.projectionMatrix.elements[0])
    const dotLimit=Math.cos(Math.min(1.57,horiz+.3+Math.abs(player.pitch)*.67))
    const test=(x,z,r)=>{let dx=x-player.x,dz=z-player.z;return dx*f.x+dz*f.z+r>=dotLimit*Math.hypot(dx,dz)}
    let key=[player.x,player.z,player.yaw,player.pitch,s.ride]
    tick++
    for(let q=Math.max(0,center-6);q<=Math.min(27,center+6);q++){
      const z=4-6*q
      const cross=q%7===0||q%7===6||Math.abs(player.z-(5-42*Math.round((5-player.z)/42)))<7
      let side=cross?3:1
      for(let l=Math.max(0,l0-side);l<=Math.min(lanes-1,l0+side);l++){
        let d=Math.hypot(l*10-player.x,z-player.z)
        if(d>34||!test(l*10,z,7.4))continue
        const detail=l===l0&&d<(soft&&moving?10:14)||d<8.7
        const c=get(l,q,detail)
        base.push(c.env);key.push(c.serial)
        if(c.n){
          const id=c.n.id
          if(!c.done&&!net.free(c.n)){
            c.rack.dispose();c.rack=station(c.n,true);c.done=true
            key.push(c.serial=++serial)
          }
          base.push(c.rack)
          if(c.fill!==net.count[id]){
            c.leads?.dispose();c.fill=net.count[id]
            c.leads=c.fill?wired(c.n,s.sockets[id]):null
          }
          if(c.leads)extra.push(c.leads)
        }
      }
    }
    if(chunks.size>50)for(const c of chunks.values())if(c.used<tick-1)drop(c)
    if(drag?.tip)temporary.push(movingLine(drag.n,drag.tip,drag.row))
    for(const u of net.units){
      if(!s.levels[u.i+2]||dist(u,player)>15||!test(u.x,u.z,1.1))continue
      const a=net.enabled(u.i),p=v(u.x,u.i?.335:2.075+.065*Math.sin(4*clock),u.z)
      temporary.push(machine(u.i,p,a))
      if(a&&u.goal&&!u.road.length&&net.free(u.goal)){
        const spot=portPos(u.goal,Math.max(0,u.slot??0))
        const b=new Batch(),elbow=p.clone().lerp(spot,.35)
        elbow.z+=.19;elbow.y+=u.i?.52:-.29
        const col=u.i?yellow:mint
        b.tube([p,elbow,spot],u.i?.018:.011,col,9,5)
        const pulse=elbow.clone().lerp(spot,clock*3%1)
        b.box(pulse.x,pulse.y,pulse.z,.076,.076,.076,'#ffffff')
        temporary.push(b.seal())
      }
    }
    engine.draw(base,extra.concat(temporary),key.join('|'),moving)
    for(let b of temporary)b.dispose()
  }
  return draw
}

// Ray intersection with the physical patch panel, also used for touch picking.
export function ray(x,y,width,height,n,z=.14){
  const direction=v(2*x/width-1,1-2*y/height,.5).unproject(cam).sub(cam.position).normalize()
  if(direction.z>-.035)return null
  const t=(.135-cam.position.y)/direction.y
  if(t>0&&t<5.5){
    const ground=direction.clone().multiplyScalar(t).add(cam.position)
    if(Math.hypot((ground.x-n.origin.x+1.23)/1.055,(ground.z-n.z-.933)/.58)<1)
      return {p:ground,spool:true,row:0,panel:false}
  }
  const distance=(n.z+z-cam.position.z)/direction.z
  if(distance<0||distance>5.45)return null
  const p=direction.multiplyScalar(distance).add(cam.position)
  const X=p.x-n.origin.x,Y=p.y
  const row=clamp(Math.floor((2.59-Y)/.225),0,9),col=clamp(Math.round((X+.606)/.1109),0,19)
  const panel=X>-.84&&X<1.73&&Y>.18&&Y<2.7
  return {p,X,Y,row,col,slot:row*20+col,panel,spool:X>=-2.08&&X<=-.8&&Y>-.04&&Y<2.74}
}
