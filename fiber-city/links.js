// A field job has two fixed physical ends. Its first click is a temporary patch.
// Only the second successful connection commits the job. Automated work never waits on it.
import {nodes,ports,rows} from './layout.js'
import {firstFree} from './simulation.js'
import {route,dist} from './route.js'

function validJob(j){
  return j&&[j.a,j.b,j.pa,j.pb,j.color,j.stage].every(Number.isInteger)&&nodes[j.a]&&nodes[j.b]&&j.a!==j.b&&
    Math.min(j.pa,j.pb)>=0&&Math.max(j.pa,j.pb)<ports&&j.color>=0&&j.color<10&&j.stage>=1&&j.stage<=3
}
export function resumeLinks(s,raw){
  s.dual=raw?.dual??(!s.started&&!s.resume&&s.manual===0)
  s.links=Number.isInteger(raw?.links)&&raw.links>0?Math.min(raw.links,1000000):0
  s.highLinks=Number.isInteger(raw?.highLinks)?Math.max(0,Math.min(raw.highLinks,s.links)):0
  s.job=null
  const j=raw?.job
  s.runs=Array.isArray(raw?.runs)?raw.runs.filter(validJob).slice(-8):[]
  if(validJob(j)){
    s.job={a:j.a,b:j.b,pa:j.pa,pb:j.pb,color:j.color,high:!!j.high,stage:j.stage}
  }
}
export const goalOf=j=>nodes[j.stage<2?j.a:j.b]
export const socketOf=j=>j.stage<2?j.pa:j.pb
export const portTag=(n,i)=>n.name+' · '+String(i+1).padStart(3,'0')
export function takeLine(s,net,n,color,high=false){
  if(s.job)return null
  const k=s.links
  const stride=[1,1,2,1,3,2][k%6]
  let id=n.j+stride<rows?n.id+stride:n.id-stride
  if(k%4===3)id+=n.l===15?-rows:rows
  const choices=nodes.filter(b=>b!==n&&net.free(b))
  const score=b=>Math.abs(n.baseX-b.baseX)*1.65+Math.abs(nodes[id].z-b.z)
  const b=net.free(nodes[id])?nodes[id]:choices.reduce((a,b)=>!a||score(b)<score(a)?b:a,null)||nodes[id]
  const pick=(rack,start)=>{const pos=firstFree(s.sockets[rack.id],start);return pos<0?start:pos}
  const pa=pick(n,(28+37*k)%ports),pb=pick(b,(32+67*k)%ports)
  s.job={a:n.id,b:b.id,pa,pb,stage:1,color,high}
  return s.job
}
export function patch(s,net,n,slot){
  const j=s.job
  if(!j||goalOf(j)!==n||socketOf(j)!==slot||j.stage===2)return null
  if(j.stage===1){j.stage=2;return {first:true}}
  // Clear first so a save triggered by finishing either rack can't duplicate this job.
  s.job=null;s.links++;s.pulls+=2;s.started=true
  s.runs.push(j);s.runs=s.runs.slice(-8)
  if(j.high)s.highLinks++
  const amount=20+s.levels[0]*5,fee=j.high?70:40
  s.credits+=fee
  const a=net.connect(nodes[j.a],amount,-1,j.pa)
  const b=net.connect(nodes[j.b],amount,-1,j.pb)
  return {first:false,earned:a+b+fee,newPorts:a+b,fee}
}
export function cablePath(j){
  const a=nodes[j.a],b=nodes[j.b]
  const from={x:a.baseX+2.02,z:a.z+1.74},to={x:b.baseX+2.02,z:b.z+1.74}
  return [from,...route(from,to)].filter((p,i,arr)=>i===0||dist(arr[i-1],p)>.001)
}
