import {Vector3} from 'three'
const v=(x,y,z)=>new Vector3(x,y,z)
export function nodesFor(city){
 return Array.from({length:18},(_,id)=>{
  const j=id%6,l=Math.floor(id/6),baseX=[0,-10,10][l],z=-j*6
  const cross=[2,5].includes(j),clip=[1,4,5].includes(j),count=cross?2+(l>0):j===0&&l===0?3:4
  const order=Array.from({length:count},(_,i)=>i)
  if(j!==0||city!==0)order.push(...order.splice(0,1+(j+city+l)%(count-1)))
  const origin=v(baseX-1.45,0,z),receiver=cross?v(baseX+4.12,0,z+1.9):origin
  let n={id,j,l,baseX,z,origin,receiver,name:'ABC'[l]+'0'+(j+1),cross,clip,count,order}
  n.links=order.map((_,i)=>{
    let y=1.35+((count-1)/2-i)*.55,ty=1.35+((count-1)/2-order.indexOf(i))*.55
    let jack=origin.clone().add(v(-1.28,y,.239)),free=origin.clone().add(v(-.61,y,.432))
    let dest=cross?receiver.clone().add(v(-.219,ty,0)):origin.clone().add(v(.875,ty,.21))
    let guide=clip?origin.clone().add(v(.07,1.35+(i-(count-1)/2)*.47,.34)):null
    return {jack,free,dest,guide,i,y,ty}
  })
  n.dock=remote=>remote&&cross?{x:receiver.x-2.58,z:receiver.z,yaw: -Math.PI/2}:{x:origin.x+.74,z:z+3.28,yaw:.095}
  return n
 })
}
export function neat(n,t){
  let {jack:a,dest:d,guide:g,i}=t
  if(n.cross){
    let h=3.45+i*.11,z=n.z+.65+i*.14
    let start=g?[a,a.clone().add(v(.13,-.04,.2)),g]:[a,a.clone().add(v(0,0,.25))]
    let px=g?g.x:a.x
    return [...start,v(px,(g?.y??a.y)+.28,z),v(px,h-.33,z),v(px+.35,h,z),v(d.x-.84,h,z),v(d.x-.48,h-.3,d.z),v(d.x-.46,d.y+.34,d.z),v(d.x-.245,d.y,d.z),d]
  }
  let start=a.clone().add(v(.16,-.065,.183)),end=d.clone().add(v(-.15,-.082,.205))
  if(g){
    let out=g.x-.38+.056*i,layer=n.z+.31+i*.038
    return [a,start,v(out-.14,a.y-.092,layer),v(out,a.y-.12,layer),v(out,g.y,layer),g,v(g.x+.19,g.y-.018,layer+.045),end,d]
  }
  return [a,start,v(a.x+.82,(a.y+d.y)*.5-.142,n.z+.41+.041*i),end,d]
}
