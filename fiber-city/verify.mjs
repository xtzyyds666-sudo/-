import assert from 'node:assert/strict'
import {nodes,dock,totalPorts} from './layout.js'
import {route,valid,advance} from './route.js'
import {network,restore,buy,firstFree} from './simulation.js'

assert.equal(nodes.length,384)
assert.equal(totalPorts,76800)
assert.equal(new Set(nodes.map(n=>n.name)).size,384)
assert.equal(nodes.at(-1).name,'P24')
const almost=()=>restore({version:3,sockets:Object.fromEntries(nodes.map(n=>[n.id,Array(10).fill(1048575)]))})
const step=(net,limit=180)=>{
  for(let i=0;i<limit*20&&net.stats.total<totalPorts;i++)net.tick(.05)
  assert.equal(net.stats.total,totalPorts)
  assert.equal(net.stats.complete,nodes.length)
}
for(let i=0;i<2;i++){
  const s=almost(),n=nodes.at(-1)
  s.sockets[n.id][9]&=~(1<<19);s.levels[2+i]=1;s.zones[i]=0;s.target=n.id
  const net=network(s)
  assert.equal(firstFree(s.sockets[n.id]),199)
  step(net)
  assert.equal(s.credits,1)
  assert.equal(s.made[i],1)
  assert.equal(net.connect(n,40),0)
}
{
  const s=almost(),n=nodes[3]
  s.sockets[n.id][4]=0;s.levels=[0,0,1,1]
  const net=network(s)
  net.tick(.02)
  assert.equal(net.units[0].goal,n);assert.equal(net.units[1].goal,n)
  assert.equal(net.connect(n,19,-1,80),19)
  step(net)
  assert.equal(s.credits,20);assert.equal(s.made[0]+s.made[1],1)
  net.tick(10);assert.equal(s.credits,20)
}
{
  const s=restore(),net=network(s),n=nodes[0]
  assert.ok(!buy(s,0))
  assert.equal(net.connect(n,20,-1,80),20);assert.equal(s.sockets[0][4],1048575)
  assert.equal(net.connect(n,70,-1,186),70)
  assert.ok(buy(s,2));assert.equal(s.credits,10)
  net.tick(.2);net.snapshot()
  let k=restore(JSON.parse(JSON.stringify(s))),game=network(k)
  assert.equal(game.stats.total,90);assert.equal(k.credits,10)
  assert.equal(game.units[0].x,net.units[0].x)
  k.active[0]=false
  for(let i=0;i<100;i++)game.tick(.05)
  assert.equal(k.credits,10)
  k.active[0]=true
  for(let i=0;i<200;i++)game.tick(.05)
  assert.ok(k.credits>10)
}
{
  const s=restore({city:2,target:[1,1,4],done:[[0,1],[17],[15]],mask:{'1/4':3},tech:[0,1,2,4,5],bots:[0],points:2})
  const net=network(s)
  assert.equal(net.stats.complete,4)
  assert.equal(net.stats.total,900)
  assert.equal(s.credits,400)
  assert.deepEqual(s.levels,[2,0,2,1])
  assert.equal(net.enabled(0),true);assert.equal(net.enabled(1),false)
}
for(const a of nodes){
  const from=dock(a)
  assert.ok(valid(from.x,from.z))
  for(const b of nodes){
    const points=route(from,dock(b))
    for(const p of points)assert.ok(valid(p.x,p.z),a.name+' '+b.name+' '+JSON.stringify(p))
    if((a.id*17+b.id*5)%83!==0)continue
    const pos={...from}
    while(!advance(pos,points,.199))assert.ok(valid(pos.x,pos.z),a.name+' '+b.name+' '+JSON.stringify(pos))
  }
}
console.log('PASS 147456 routes, picks, pause/resume, cost, migration, final slot and race')
for(const [d,r] of [[1,0],[0,1],[6,6]]){
  const s=restore()
  s.levels=[0,2,d,r];s.zones=[1,2]
  const net=network(s);let time=0
  while(net.stats.total<totalPorts&&time<18000){
    net.tick(.05);time+=.05
    if(Math.round(time*20)%431===0)for(const u of net.units)assert.ok(valid(u.x,u.z),JSON.stringify([u.x,u.z]))
  }
  assert.equal(net.stats.complete,nodes.length)
  assert.equal(s.credits,76800);assert.equal(s.made[0]+s.made[1],76800)
  assert.ok(Object.values(s.sockets).every(k=>k.length===10&&k.every(x=>x===1048575)))
  console.log('PASS all cabinets with drone Lv.'+d+' and van Lv.'+r+' in '+time.toFixed(1)+' simulated seconds',s.made)
}

import {resumeLinks,takeLine,goalOf,socketOf,patch,cablePath} from './links.js'
{
  const s=restore(),net=network(s)
  resumeLinks(s,null)
  assert.equal(s.dual,true)
  const j=takeLine(s,net,nodes[0],2)
  assert.equal(takeLine(s,net,nodes[0],3),null)
  assert.deepEqual([j.a,j.pa,j.b,j.pb],[0,28,1,32])
  assert.equal(patch(s,net,nodes[0],29),null)
  assert.equal(patch(s,net,nodes[1],28),null)
  assert.equal(patch(s,net,goalOf(j),socketOf(j)).first,true)
  assert.equal(net.stats.total,0)
  assert.equal(s.credits,0)
  assert.equal(patch(s,net,goalOf(j),socketOf(j)),null)
  j.stage=3
  const raw=JSON.parse(JSON.stringify(s)),saved=restore(raw),net2=network(saved)
  resumeLinks(saved,raw)
  const result=patch(saved,net2,goalOf(saved.job),socketOf(saved.job))
  assert.deepEqual([result.earned,net2.stats.total,saved.links,saved.runs.length],[80,40,1,1])
  assert.equal(patch(saved,net2,nodes[1],32),null)
  assert.equal(saved.credits,80)
  const high=takeLine(saved,net2,nodes[1],5,true)
  patch(saved,net2,goalOf(high),socketOf(high))
  net2.connect(nodes[high.a],200,0);net2.connect(nodes[high.b],200,1)
  const before=saved.credits
  high.stage=3
  assert.equal(patch(saved,net2,goalOf(high),socketOf(high)).newPorts,0)
  assert.equal(saved.credits-before,70)
  assert.equal(saved.highLinks,1)
  assert.equal(net2.stats.total,420)
  resumeLinks(saved,{job:{a:0,b:999,stage:3}})
  assert.equal(saved.job,null)
}
{
  const s=restore(),net=network(s)
  resumeLinks(s,null)
  for(const n of nodes)for(let k=0;k<12;k++){
    s.links=k;s.job=null
    const j=takeLine(s,net,n,k%10)
    assert.ok(nodes[j.b]&&n!==nodes[j.b])
    assert.equal(cablePath(j).every(p=>valid(p.x,p.z)),true)
  }
}
console.log('PASS two-end jobs, wrong socket, restore, rig payout, automated race and 4608 cable routes')
