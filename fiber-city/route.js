export const lane=x=>Math.round(x/10)*10
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
export function valid(x,z){
  if(x< -13.7||x>13.62||z< -33.4||z>6.25)return false
  if(z>3.75||z< -31.97)return true
  let a=x-lane(x)
  if(a< -3.72||a>3.58)return false
  for(let j=0;j<6;j++)if(z+j*6> -1.72&&z+j*6<.82&&a<.72)return false
  return true
}
export function route(from,to){
  let a=lane(from.x),b=lane(to.x),points=[]
  if(a===b&&Math.abs(from.z-to.z)<2.5&&from.z>to.z-1.2)points.push(to)
  else{
    points.push({x:a+2.08,z:from.z})
    if(a!==b){
      let end=from.z+to.z< -27?-32.58:4.94
      points.push({x:a+2.08,z:end},{x:b+2.08,z:end})
    }
    points.push({x:b+2.08,z:to.z},to)
  }
  return points
}
export function advance(p,points,step){
  while(points.length){
    let a=points[0],d=dist(p,a)
    if(d>step){p.x+=(a.x-p.x)*step/d;p.z+=(a.z-p.z)*step/d;return false}
    p.x=a.x;p.z=a.z;step-=d;points.shift()
  }
  return true
}
