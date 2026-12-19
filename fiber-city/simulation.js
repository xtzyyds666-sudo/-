import {nodes,ports,totalPorts,rows} from './layout.js'
import {dist,route,advance,valid} from './route.js'

export const upgrades=[
  {name:'多芯接线钳',unit:'口/秒',prices:[50,260,800,2200,5100,9800],values:[8,13,20,30,43,60,85]},
  {name:'移动速度',unit:'米/秒',prices:[70,260,850,1850,4000],values:[4,5.5,7,9,12,16]},
  {name:'巡检无人机',unit:'口/秒',prices:[80,380,980,2300,5000,9600],values:[0,6,11,18,28,42,65]},
  {name:'自动分线车',unit:'口/秒',prices:[180,520,1250,2700,5400,10500],values:[0,10,15,23,35,51,78]}
]
const int=(x,cap)=>Math.max(0,Math.min(Math.floor(Number(x)||0),cap))
const bits=x=>{let k=0;while(x){x&=x-1;k++}return k}
const all=(1<<20)-1
export function restore(raw={}){
  raw=raw||{}
  const state={version:3,credits:0,levels:[0,0,0,0],sockets:{},active:[true,true],zones:[-1,-1],units:[],made:[0,0],manual:0,pulls:0,target:0,started:false,resume:false,
    ride:0,sound:true,quality:1,sense:1,travel:true,help:true,assist:true}
  for(const k of ['sound','travel','help','ride'])if(k in raw)state[k]=!!raw[k]
  if([.7,1,1.4].includes(raw.sense))state.sense=raw.sense
  if(raw.quality===0)state.quality=0
  if(raw.version===3){
    state.credits=int(raw.credits,1e6)
    state.target=int(raw.target,nodes.length-1)
    state.started=!!raw.started;state.resume=!!raw.resume
    state.assist=raw.assist!==false
    state.levels=upgrades.map((t,i)=>int(raw.levels?.[i],t.prices.length))
    for(let {id} of nodes){
      const list=raw.sockets?.[id]
      if(Array.isArray(list))state.sockets[id]=Array.from({length:10},(_,i)=>int(list[i],all))
    }
    for(let i=0;i<2;i++){
      state.active[i]=raw.active?.[i]!==false
      const z=raw.zones?.[i]
      if(Number.isInteger(z)&&z>=0&&z<4)state.zones[i]=z
      const u=raw.units?.[i]
      if(u&&Number.isFinite(u.x)&&Number.isFinite(u.z)&&valid(u.x,u.z))state.units[i]={x:u.x,z:u.z,id:int(u.id,nodes.length-1)}
      state.made[i]=int(raw.made?.[i],1e6)
    }
    state.manual=int(raw.manual,1e6);state.pulls=int(raw.pulls,1e6)
  }else if(Array.isArray(raw.done)){
    // V2 cities now occupy A–C, D–F and G–I in the same hall.
    const map=(c,j)=>(c*3+Math.floor(j/6))*rows+j%6
    for(let city=0;city<3;city++)for(let j=0;j<18;j++){
      const k=j%6,n=(k===2||k===5)?2+Number(j>=6):j===0?3:4
      let m=raw.done[city]?.includes(j)?200:Math.floor(200*bits((raw.mask?.[city+'/'+j]||0)&((1<<n)-1))/n)
      if(m)state.sockets[map(city,j)]=Array.from({length:10},(_,r)=>(1<<int(m-20*r,20))-1)
    }
    const tech=i=>raw.tech?.includes(i)
    state.levels=[Number(!!tech(2))+Number(!!tech(4)),Number(!!tech(3)),tech(0)?1+Number(!!tech(5)):0,Number(!!tech(1))]
    state.credits=int(raw.points,1e3)*200
    const c=int(raw.city,2);state.target=map(c,int(raw.target?.[c],17))
    for(let i=0;i<2;i++){state.active[i]=!tech(i)||!!raw.bots?.includes(i);state.made[i]=int(raw.work?.[i],1e6)}
    state.pulls=int(raw.drags,1e6)
  }
  return state
}
export const value=(s,i)=>upgrades[i].values[s.levels[i]]
export const price=(s,i)=>upgrades[i].prices[s.levels[i]]
export function buy(s,i){
  const cost=price(s,i)
  if(!cost||s.credits<cost)return false
  s.credits-=cost;s.levels[i]++
  if(i>=2)s.active[i-2]=true
  return true
}
export function firstFree(list,start=0){
  if(!list)return start
  for(let k=0;k<200;k++){
    const pos=(start+k)%200
    if(!(list[Math.floor(pos/20)]&(1<<(pos%20))))return pos
  }
  return -1
}
export function network(s,notify=()=>{}){
  const count=nodes.map(n=>(s.sockets[n.id]||[]).reduce((a,m)=>a+bits(m),0))
  const stats={total:count.reduce((a,c)=>a+c,0),complete:count.filter(c=>c===200).length}
  const free=n=>count[n.id]<ports
  const enabled=i=>s.active[i]&&value(s,2+i)>0
  const units=[0,1].map(i=>{
    const n=nodes[s.target],old=s.units[i]
    return {i,x:old?.x??n.baseX+2.26,z:old?.z??n.z+2,goal:null,old:old?.id,road:[],carry:0}
  })
  // All work goes through one atomic path. A live port can only be credited once.
  function connect(n,amount,source=-1,at=0){
    const id=n.id,add=Math.min(ports-count[id],Math.floor(amount))
    if(add<=0)return 0
    const list=s.sockets[id]??=Array(10).fill(0)
    let slot=at
    for(let j=0;j<add;j++){
      slot=firstFree(list,slot)
      list[Math.floor(slot/20)]|=1<<(slot%20)
    }
    count[id]+=add;stats.total+=add;s.credits+=add
    if(source<0)s.manual+=add
    else s.made[source]+=add
    const done=!free(n)
    if(done)stats.complete++
    notify({n,add,source,slot,done})
    return add
  }
  const nearest=(p,zone=-1,avoid=null)=>{
    let best=Infinity,result=null
    for(const n of nodes)if(free(n)){
      const score=Math.abs(p.x-n.origin.x)+Math.abs(p.z-(n.z+2))+(zone>=0&&n.bay!==zone?1000:0)+(n===avoid?500:0)
      if(score<best){best=score;result=n}
    }
    return result
  }
  function assign(u,n){
    u.goal=n;u.old=undefined
    u.road=n?route(u,{x:n.origin.x+(u.i?2.4:2.46),z:n.z+(u.i?.79:.62)}):[]
  }
  function tick(dt){
    for(let u of units){
      const i=u.i
      if(!enabled(i)||stats.total>=totalPorts){u.goal=null;u.road=[];continue}
      if(!u.goal||!free(u.goal)){
        const preferred=nodes[u.old],other=units[1-i]
        // A preference is never a reservation. If one rack remains both can finish it.
        assign(u,preferred&&free(preferred)?preferred:nearest(u,s.zones[i],enabled(1-i)?other.goal:null))
      }
      if(!u.goal)continue
      let speed=(i?5:8)+s.levels[1]*1.6+s.levels[i+2]*.95
      if(!advance(u,u.road,dt*speed))continue
      u.carry+=dt*value(s,i+2)
      u.slot=firstFree(s.sockets[u.goal.id]);const amount=Math.floor(u.carry)
      if(amount){u.carry-=amount;connect(u.goal,amount,i)}
    }
  }
  function snapshot(){
    s.units=units.map(u=>u.goal?{x:u.x,z:u.z,id:u.goal.id}:null)
  }
  return {count,stats,free,connect,units,nearest,enabled,tick,snapshot,assign}
}
