// Keep scene construction, triangle setup and pixel shading off the input thread.
import {cam,raster,v} from './render.js'
import {scenery} from './world.js'
import {nodes} from './layout.js'
import {network,restore} from './simulation.js'

const state=restore(),net=network(state)
const surface=new OffscreenCanvas(1,1)
const engine=raster(surface),draw=scenery(engine,state,net)
self.onmessage=async({data:d})=>{
  try{
    if(d.binary){
      await engine.accelerate(d.binary)
      self.postMessage({ready:true})
      return
    }
    const {w,h,player,drag}=d
    if(surface.width!==w||surface.height!==h)engine.size(w,h)
    cam.aspect=d.aspect;cam.fov=d.fov;cam.updateProjectionMatrix()
    cam.position.set(...d.camera)
    cam.rotation.set(player.pitch,player.yaw,0,'YXZ')
    cam.updateMatrixWorld()
    state.dual=d.dual;state.job=d.job;state.lift=d.lift;state.links=d.links;state.runs=d.runs
    state.levels=d.levels;state.active=d.active;state.ride=d.ride
    for(const [id,quantity,bits] of d.changed){
      net.count[id]=quantity;state.sockets[id]=bits
    }
    for(const u of d.units){
      const m=net.units[u.i]
      m.x=u.x;m.z=u.z;m.goal=nodes[u.goal];m.slot=u.slot;m.road.length=u.routing?1:0
    }
    const held=drag&&{n:nodes[drag.id],tip:v(...drag.tip),row:drag.row}
    draw(player,held,d.clock,d.moving,d.path)
    const image=surface.transferToImageBitmap()
    self.postMessage({image,mode:engine.name},[image])
  }catch(error){
    self.postMessage({failure:String(error)})
  }
}
