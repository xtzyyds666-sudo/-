import {Vector3} from 'three'

export const lanes=16,bays=4,rows=bays*6,ports=200
export const letters='ABCDEFGHIJKLMNOP', areas=['云汐','星桥','赤湾','青岚']
export const nodes=Array.from({length:lanes*rows},(_,id)=>{
  const l=Math.floor(id/rows),j=id%rows,bay=Math.floor(j/6)
  const baseX=l*10,z=-bay*42-6*(j%6),origin=new Vector3(baseX-1.28,0,z)
  return {id,l,j,bay,baseX,z,origin,name:letters[l]+String(j+1).padStart(2,'0')}
})
export const totalPorts=nodes.length*ports
export const crossways=Array.from({length:bays+1},(_,i)=>i===bays?-158.6:5-42*i)
export function dock(n,aspect=1.78){
  const wide=aspect>1.36
  return {x:n.origin.x+.7,z:n.z+3.81,yaw:wide?.046:.012,pitch:wide?.01:-.017}
}
