import assert from 'node:assert/strict'
import {advance,dist,route,valid} from './route.js'
import {nodesFor,neat} from './layout.js'
let cables=0,routes=0
for(let c=0;c<3;c++){
  let stations=nodesFor(c)
  for(let n of stations){
    assert.equal(new Set(n.order).size,n.count)
    for(let link of n.links){
      let path=neat(n,link)
      assert.ok(link.jack.equals(path[0])&&link.dest.equals(path.at(-1)))
      if(n.clip)assert.ok(path.some(p=>p.equals(link.guide)))
      for(let p of path){
        assert.ok(p.z>=n.z&&p.z<=n.z+3,n.name+' enters another bay')
        assert.ok(p.y>0&&p.y<5)
        assert.ok(Math.abs(p.x-n.baseX)<4.5)
      }
      cables++
    }
  }
  let points=stations.flatMap(n=>n.cross?[n.dock(true),n.dock(false)]:[n.dock(false)])
  for(let a of points)for(let b of points){
    let p={...a},road=route(p,b),steps=0
    do{
      assert.ok(steps++<900)
      assert.ok(valid(p.x,p.z),'collision '+JSON.stringify({a,b,p}))
    }while(!advance(p,road,.1))
    assert.ok(dist(p,b)<.001)
    routes++
  }
}
console.log(cables+' cable paths and '+routes+' rack-to-rack routes verified')
