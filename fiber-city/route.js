import {lanes,crossways} from './layout.js'
export const lane=x=>Math.max(0,Math.min(lanes-1,Math.round(x/10)))*10
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
export function valid(x,z){
  if(x< -4.1||x>(lanes-1)*10+4.1||z< -159.96||z>6.28)return false
  let a=x-lane(x)
  // 6 racks then a cross aisle. The clear pedestrian lane runs at x + 2.
  let local=z+42*Math.floor((6.99-z)/42)
  if(local>2.21||local< -32.13)return true
  if(a< -3.78||a>3.74)return false
  let j=Math.max(0,Math.min(5,Math.round(-local/6)))
  return a>.96||local+6*j<=-1.76||local+6*j>=1.42
}
export function route(from,to){
  const a=lane(from.x),b=lane(to.x),points=[]
  if(a===b&&Math.abs(from.z-to.z)<1.6&&valid(to.x,from.z)&&valid(from.x,to.z)){
    points.push({x:to.x,z:from.z},to)
  }else{
    points.push({x:a+2.02,z:from.z})
    if(a!==b){
      const cost=z=>Math.abs(from.z-z)+Math.abs(to.z-z)
      const end=crossways.reduce((x,y)=>cost(x)<=cost(y)?x:y)
      points.push({x:a+2.02,z:end},{x:b+2.02,z:end})
    }
    points.push({x:b+2.02,z:to.z},to)
  }
  return points.filter((p,i)=>dist(i?points[i-1]:from,p)>.00001)
}
export function advance(p,points,step){
  while(points.length){
    let a=points[0],d=dist(p,a)
    if(d>step){p.x+=(a.x-p.x)*step/d;p.z+=(a.z-p.z)*step/d;return false}
    p.x=a.x;p.z=a.z;step-=d;points.shift()
  }
  return true
}
