import {v,cam,Batch,clamp} from './render.js'
import {station,segment,sign,header,connector,rowLead,completed,slotX,plug,cockpit,rotors,machine,colors,grabPos,portPos,metal,mint,yellow} from './art.js'
import {loosePile,hangingBay,railings,probe} from './art.js'
import {cablePath} from './links.js'
import {dist,lane} from './route.js'
import {lanes,nodes,rows} from './layout.js'

export function scenery(engine,s,net){
  // Repeated fixtures are immutable. A placement only stores a reference and a translation.
  const racks=new Map(),segments=new Map(),machines=new Map(),signs=new Map(),headers=new Map()
  const plugs=new Map(),leads=new Map(),fittings=new Map(),completion=completed()
  const chunkPositions=Array.from({length:lanes*28},(_,id)=>v(10*Math.floor(id/28),0,6-6*(id%28)))
  function model(cache,key,build){
    if(!cache.has(key))cache.set(key,build())
    return cache.get(key)
  }
  function wiring(n){
    let out=fittings.get(n.id)
    const count=net.count[n.id]
    if(out?.count===count)return out.parts
    const parts=[],state=s.sockets[n.id]
    for(let i=0;i<10;i++){
      const bits=state?.[i]
      if(!bits)continue
      const full=bits===1048575
      parts.push(model(leads,i,()=>rowLead(i)).place(n.origin))
      const part=model(plugs,i*2+Number(full),()=>connector(i,full))
      if(full)parts.push(part.place(n.origin))
      else for(let j=0;j<20;j++)if(bits&(1<<j))parts.push(part.place(n.origin.clone().add(v(slotX(j),0,0))))
    }
    if(count===200)parts.push(completion.place(n.origin))
    fittings.set(n.id,{count,parts})
    return parts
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
  const markers=new Map(),blades=new Map(),arms=[],light=new Batch()
  const bars=cockpit()
  bars.rider=true
  light.box(0,0,0,.069,.063,.066,'#ffffff');light.seal()
  function workLead(u,extra,clock){
    const slot=Math.max(0,u.slot??0)
    let line=arms[u.i]
    if(!line||line.goal!==u.goal||line.slot!==slot){
      line?.mesh.dispose()
      const spot=portPos(u.goal,slot)
      const start=v(u.x,u.i?1.048:1.896,u.z+(u.i?0:.064))
      const elbow=start.clone().lerp(spot,.35)
      elbow.z+=.24;elbow.y+=u.i?.29:-.29
      const b=new Batch()
      b.tube([start,elbow,spot],u.i?.018:.013,u.i?yellow:mint,12,6)
      b.box(spot.x,spot.y,spot.z,.097,.094,.124,metal)
      b.box(spot.x,spot.y,spot.z+.073,.071,.054,.035,u.i?yellow:mint)
      arms[u.i]=line={goal:u.goal,slot,mesh:b.seal(),elbow,spot}
    }
    extra.push(line.mesh,light.place(line.elbow.clone().lerp(line.spot,clock*3%1)))
  }
  function trail(player,path,clock,extra){
    // Depth-tested chevrons sit on the floor. Calculate the offset across corners only once.
    let point=player,budget=16,offset=(clock*1.82)%.78
    for(const end of path){
      const length=dist(point,end)
      if(!length)continue
      const dx=(end.x-point.x)/length,dz=(end.z-point.z)/length
      const dir=dx>.99?0:dx<-.99?1:dz>.99?2:3
      const arrow=model(markers,dir,()=>{
        const b=new Batch()
        for(const sign of [-1,1]){
          const a=v(.142*dx,0,.142*dz),c=v(-.094*dx+sign*.181*dz,0,-.094*dz-sign*.181*dx)
          b.tube([a,c],.045,'#60ffff',1,5)
        }
        return b.seal()
      })
      for(;offset<Math.min(length,budget);offset+=.78)
        extra.push(arrow.place(v(point.x+dx*offset,.068,point.z+dz*offset)))
      if((budget-=length)<=0)break
      offset-=length;point=end
    }
  }
  const accessories=new Map()
  let circuit=null,jobKey='',history=null,historyKey=-1
  function field(job,extra,base){
    // Keep the most recent completed routes visible with both boots seated.
    if(historyKey!==s.links){
      history?.dispose();history=null;historyKey=s.links
      if(s.runs?.length){
        const b=new Batch()
        s.runs.forEach((line,k)=>{
          const col=colors[line.color],dy=.038+.0018*k,offset=(k-3.5)*.057
          const via=cablePath(line).map(p=>v(p.x+offset,dy,p.z+offset))
          for(let i=1;i<via.length;i++)b.tube([via[i-1],via[i]],.022,col,1,7)
          for(const [n,slot,floor] of [[nodes[line.a],line.pa,via[0]],[nodes[line.b],line.pb,via.at(-1)]]){
            const p=portPos(n,slot)
            b.box(p.x,p.y,.14+n.z,.087,.103,.154,col)
            b.tube([p,p.clone().add(v(0,-.038,.12)),v(p.x,.081,n.z+.55),v(p.x,dy,n.z+1.15+offset)],.021,col,10,7)
            b.tube([v(p.x,dy,n.z+1.15+offset),floor],.021,col,1,7)
          }
        })
        history=b.seal()
      }
    }
    if(history)base.push(history)
    const key=job?[job.a,job.b,job.pa,job.color,job.stage].join('/'):null
    if(key!==jobKey){
      circuit?.dispose();circuit=null;jobKey=key
      if(job?.stage>=2){
        const b=new Batch(),a=nodes[job.a],end=nodes[job.b],col=colors[job.color]
        const start=portPos(a,job.pa)
        const via=cablePath(job).map(p=>v(p.x,.056,p.z))
        const last=v(end.origin.x-1.16,.44,end.z+1.22)
        const bend=v(start.x,.083,a.z+1.74)
        b.tube([start,start.clone().add(v(0,-.04,.24)),v(start.x,.10,a.z+.89),bend],.034,col,13,7)
        const run=[bend,...via,v(last.x,.058,last.z+.20),last]
        for(let i=1;i<run.length;i++)b.tube([run[i-1],run[i]],.038,col,1,7)
        b.box(start.x,start.y,start.z,.096,.121,.244,col)
        b.box(start.x,start.y,start.z+.124,.071,.048,.048,mint)
        if(job.stage===2)plug(b,last,job.color,job.pb+1)
        circuit=b.seal()
      }
    }
    if(circuit)extra.push(circuit)
    if(job&&job.stage!==2){
      const portrait=cam.aspect<1.15
      const hand=model(accessories,'glove'+job.color+portrait,()=>probe(job.color,portrait))
      hand.rider=true;extra.push(hand)
    }
    if(s.lift>0){
      const rails=model(accessories,'rails',railings)
      rails.rider=true;base.unshift(rails)
    }
  }
  function draw(player,drag,clock,moving,path){
    const base=[],extra=[],temporary=[]
    const center=Math.round((4-player.z)/6),l0=lane(player.x)/10
    const f=cam.getWorldDirection(v())
    const horiz=Math.atan(1/cam.projectionMatrix.elements[0])
    const dotLimit=Math.cos(Math.min(1.57,horiz+.3+Math.abs(player.pitch)*.67))
    const test=(x,z,r)=>{let dx=x-player.x,dz=z-player.z;return dx*f.x+dz*f.z+r>=dotLimit*Math.hypot(dx,dz)}
    let key=[...cam.position.toArray(),player.yaw,player.pitch,s.ride,s.dual,s.lift,s.links]
    const visible=[]
    for(let q=Math.max(0,center-6);q<=Math.min(27,center+6);q++){
      const z=4-6*q
      const cross=q%7===0||q%7===6||Math.abs(player.z-(5-42*Math.round((5-player.z)/42)))<7
      let side=cross?3:1
      for(let l=Math.max(0,l0-side);l<=Math.min(lanes-1,l0+side);l++){
        let d=Math.hypot(l*10-player.x,z-player.z)
        if(d>34||!test(l*10,z,7.4))continue
        visible.push({l,q,d})
      }
    }
    // Front to back traversal makes depth rejection effective even in long corridors.
    visible.sort((a,b)=>a.d-b.d)
    for(const {l,q,d} of visible){
      const bay=Math.floor(q/7),j=q%7-1,loc=chunkPositions[l*28+q]
      const detail=(l===l0&&d<15.5)||d<9
      const section=j===-1?0:j===5?2:1
      const edge=l===0?1:l===lanes-1?2:0
      const id=((bay*3+section)*3+edge)*2+Number(detail)
      key.push(l*28+q,Number(detail))
      if(j>=0){
        const n=nodes[l*rows+bay*6+j]
        if(detail){
          const done=!net.free(n)
          key.push(Number(done))
          base.push(model(headers,n.id,()=>header(n)))
          base.push(model(racks,2*bay+Number(done),()=>station(bay,done)).place(n.origin))
          if(s.dual){
            base.push(model(accessories,'bay',hangingBay).place(n.origin))
            base.push(model(accessories,'pile',loosePile).place(n.origin))
          }
          if(net.count[n.id])extra.push(...wiring(n))
        }
        if(j%2===0)base.push(model(signs,l*4+bay,()=>sign(l,bay)).place(loc))
      }
      base.push(model(segments,id,()=>segment(l,bay,j,detail)).place(loc))
    }
    field(s.dual?s.job:null,extra,base)
    if(s.ride)base.unshift(bars)
    if(path)trail(player,path,clock,extra)
    if(drag?.tip)temporary.push(movingLine(drag.n,drag.tip,drag.row))
    for(const u of net.units){
      if(!s.levels[u.i+2]||dist(u,player)>15||!test(u.x,u.z,1.1))continue
      const a=net.enabled(u.i),p=v(u.x,u.i?.335:2.075+(u.goal&&!u.road.length?.026:.065)*Math.sin(4*clock),u.z)
      extra.push(model(machines,2*u.i+Number(a),()=>machine(u.i,a)).place(p))
      if(!u.i){
        const angle=a?Math.floor(clock*47)%16:0
        extra.push(model(blades,angle,()=>rotors(angle*Math.PI/32)).place(p))
      }
      if(a&&u.goal&&!u.road.length&&net.free(u.goal))workLead(u,extra,clock)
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
    if(Math.hypot((ground.x-n.origin.x+1.22)/1.08,(ground.z-n.z-.955)/.69)<1)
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
