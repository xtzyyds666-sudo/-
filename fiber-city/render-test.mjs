// DOM-free regression suite for camera picking, model generation and the real CPU rasterizer.
// Use deterministic texture colors. Visual texture/lighting checks run in the browser.
import assert from 'node:assert/strict'
import {resumeLinks,takeLine,patch,goalOf,socketOf} from './links.js'
import {nodes,dock} from './layout.js'
import {restore,network} from './simulation.js'
import {route} from './route.js'

let pixels,allocations=0
const ctx=new Proxy({
  createLinearGradient:()=>ctx,createRadialGradient:()=>ctx,
  createImageData:(w,h)=>{allocations++;return {data:new Uint8ClampedArray(w*h*4)}},
  putImageData:im=>{pixels=im.data},
  getImageData:(_,y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(185)})
},{get:(o,k)=>o[k]??(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const {renderer,cam,v}=await import('./render.js')
const {scenery,ray}=await import('./world.js')
const {portPos,grabPos}=await import('./art.js')
for(const useWasm of [false,true]){
  const canvas=document.createElement('canvas'),engine=renderer(canvas,true)
  if(useWasm)await engine.accelerate((await import('node:fs')).readFileSync('dist/fiber-5.wasm'))
  console.log('Testing',engine.name)
  const s=restore(),net=network(s),draw=scenery(engine,s,net)
  function view(player){
    cam.position.set(player.x,1.535+(s.ride?.055:0),player.z)
    cam.rotation.set(player.pitch,player.yaw,0,'YXZ')
    cam.updateMatrixWorld()
  }
  const before=()=>Buffer.from(pixels)
  for(const [width,height] of [[1280,720],[844,390],[393,826]]){
    cam.aspect=width/height
    cam.fov=Math.max(cam.aspect>1.36?70:64,Math.atan(.713/cam.aspect)*360/Math.PI)
    cam.updateProjectionMatrix()
    const n=nodes[0],p=dock(n,cam.aspect)
    engine.size(width,height);view(p)
    const pick=q=>{
      const projected=q.project(cam)
      return ray((projected.x+1)*width/2,(1-projected.y)*height/2,width,height,n)
    }
    assert.ok(pick(grabPos(n)).spool)
    assert.ok(pick(n.origin.clone().add(v(-1.2,.135,.89))).spool)
    for(let i=0;i<200;i++){
      const point=portPos(n,i)
      point.z=n.z+.14
      assert.equal(pick(point)?.slot,i,'port '+i+' at '+width+'x'+height)
    }
    const count=allocations
    draw(p,null,0,true)
    const movement=before()
    assert.ok(movement.some(x=>x===255)&&movement.some(x=>x<40))
    draw(p,null,0,false)
    assert.deepEqual([canvas.width,canvas.height],[width,height])
    assert.ok(movement.equals(new Uint8Array(pixels.buffer)),'same pose must produce the same pixels when stopping')
    const next={...p,x:p.x+.35,yaw:p.yaw-.29}
    view(next);draw(next,null,.2,true)
    assert.ok(!movement.equals(new Uint8Array(pixels.buffer)))
    view(p);draw(p,null,.4,false)
    assert.ok(movement.equals(new Uint8Array(pixels.buffer)),'cached static color/depth changed')
    assert.equal(count,allocations,'no resize during motion')
    draw(p,{n,row:2,tip:portPos(n,58)},.8,false)
    assert.ok(!movement.equals(new Uint8Array(pixels.buffer)))
    console.log('PASS',width+'x'+height,'200 sockets, coil, drag, full-size motion and camera cache')
  }
  s.ride=true;s.levels=[0,0,1,1]
  const target=nodes[8],p=dock(target,cam.aspect)
  view(p)
  for(const u of net.units){
    u.x=target.baseX+2.02;u.z=target.z+1.08
    net.assign(u,target)
  }
  for(let i=0;i<4;i++){
    net.tick(.24);draw(p,null,i*.24,false)
  }
  assert.ok(net.units.every(u=>!u.road.length&&u.goal===target))
  assert.ok(s.made.every(value=>value>0))
  const work=before()
  net.connect(target,200)
  draw(p,null,1.1,false)
  assert.ok(!work.equals(new Uint8Array(pixels.buffer)))
  for(const pos of [{x:42,z:-37,yaw:-Math.PI/2,pitch:0},{x:112,z:-79,yaw:1.24,pitch:.27},dock(nodes.at(-1))]){
    view(pos);draw(pos,null,1.4,true,route(pos,dock(nodes[7])))
  }
  console.log('PASS both work leads, finished rack, cockpit, turns, navigation and far corner')

  s.ride=false;resumeLinks(s,null);s.dual=true
  view(p);s.lift=2.52;cam.position.y+=s.lift;cam.updateMatrixWorld()
  draw(p,null,1.6,false)
  s.lift=0;view(p)
  const j=takeLine(s,net,target,4,true)
  draw(p,null,2,false)
  patch(s,net,goalOf(j),socketOf(j))
  const other=dock(goalOf(j),cam.aspect)
  view(other);draw(other,null,2.4,false)
  j.stage=3;draw(other,null,3,false)
  patch(s,net,goalOf(j),socketOf(j))
  draw(other,null,3.2,false)
  assert.equal(s.runs.length,1)
  console.log('PASS hanging bay, cockpit probe, trace and completed route')
  assert.equal(engine.name,useWasm?'Wasm 3D':'兼容 3D')
}
