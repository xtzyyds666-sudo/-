import * as T from 'three'
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
export const cam=new T.PerspectiveCamera(60,1,.055,48)
const white=[1,1,1],colors=new Map()
function rgb(c){
  if(Array.isArray(c))return c
  if(!colors.has(c)){const n=parseInt(c.slice(1),16);colors.set(c,[(n>>16)/255,(n>>8&255)/255,(n&255)/255])}
  return colors.get(c)
}
export function tone(c,k){return rgb(c).map(x=>x*k)}
export function paint(w,h,draw){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h
  const g=cv.getContext('2d',{alpha:false});draw(g,w,h)
  const texture=new T.CanvasTexture(cv);texture.anisotropy=4;texture.flipY=false
  return {cv,texture}
}
const blank=paint(1,1,c=>{c.fillStyle='#fff';c.fillRect(0,0,1,1)})
// A batch contains textured, prelit triangles. Both renderers share the exact geometry.
export class Batch{
  constructor(){this.groups=new Map();this.tex=null;this.arr=null;this.offset=v();this.turn=0;this.parts=[]}
  at(p,turn=0){this.offset=p;this.turn=turn;return this}
  world(x,y,z){const a=this.offset;return this.turn?v(a.x-z,a.y+y,a.z+x):v(a.x+x,a.y+y,a.z+z)}
  add(a,color,u,t){
    const c=rgb(color),o=this.offset
    this.arr.push(this.turn?o.x-a.z:o.x+a.x,o.y+a.y,this.turn?o.z+a.x:o.z+a.z,c[0],c[1],c[2],u,t)
  }
  quad(a,b,c,d,col,tex=blank,other=col){
    if(tex!==this.tex){this.tex=tex;if(!this.groups.has(tex))this.groups.set(tex,[]);this.arr=this.groups.get(tex)}
    this.add(a,col,0,0);this.add(b,col,1,0);this.add(c,other,1,1)
    this.add(a,col,0,0);this.add(c,other,1,1);this.add(d,other,0,1)
  }
  face(x,y,z,w,h,tex,c=white){this.quad(v(x-w/2,y+h/2,z),v(x+w/2,y+h/2,z),v(x+w/2,y-h/2,z),v(x-w/2,y-h/2,z),c,tex)}
  floor(x,y,z,w,d,tex,c=white){this.quad(v(x-w/2,y,z-d/2),v(x+w/2,y,z-d/2),v(x+w/2,y,z+d/2),v(x-w/2,y,z+d/2),c,tex)}
  box(x,y,z,w,h,d,col,top=1.17){
    let l=x-w/2,r=x+w/2,u=y+h/2,b=y-h/2,f=z+d/2,k=z-d/2
    let a=v(l,u,f),e=v(r,u,f),i=v(r,b,f),m=v(l,b,f),A=v(l,u,k),E=v(r,u,k),I=v(r,b,k),M=v(l,b,k)
    this.quad(a,e,i,m,col,blank,tone(col,.82));this.quad(E,A,M,I,tone(col,.75))
    this.quad(A,E,e,a,tone(col,top));this.quad(m,i,I,M,tone(col,.39))
    this.quad(A,a,m,M,tone(col,.79));this.quad(e,E,I,i,tone(col,.61))
  }
  tube(points,r,col,steps=12,sides=7){
    const path=points.length==2?points:new T.CatmullRomCurve3(points).getPoints(steps)
    let last,colors,side
    for(let j=0;j<path.length;j++){
      let dir=path[Math.min(j+1,path.length-1)].clone().sub(path[Math.max(0,j-1)]).normalize()
      if(!side)side=Math.abs(dir.x)<.85?v(1,0,0):v(0,1,0)
      const bin=dir.clone().cross(side).normalize();side=bin.clone().cross(dir).normalize()
      let ring=[],cs=[]
      for(let i=0;i<sides;i++){
        let a=i*2*Math.PI/sides,n=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(bin,Math.sin(a))
        let l=clamp(-n.x*.38+n.y*.77+n.z*.52,0,1),shine=Math.pow(l,12)*.34
        cs.push(rgb(col).map(x=>x*(.55+l*.6)+shine));ring.push(path[j].clone().addScaledVector(n,r))
      }
      if(j)for(let i=0;i<sides;i++){let k=(i+1)%sides;this.quad(last[i],ring[i],ring[k],last[k],cs[i],blank,colors[k])}
      last=ring;colors=cs
    }
  }
  seal(){
    for(let [t,data] of this.groups)this.parts.push({t,data:new Float32Array(data)})
    this.arr=null;this.groups.clear();this.tex=null;return this
  }
  dispose(){for(let p of this.parts)p.mesh?.geometry.dispose();this.parts=[]}
}
const vertexShader=`
precision highp float;
uniform mat4 projectionMatrix,modelViewMatrix;
attribute vec3 position, tint;
attribute vec2 uv;
varying vec2 st;
varying vec3 shade;
varying float haze;
void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*p;st=uv;shade=tint;
 haze=clamp((-p.z-3.)*.025,0.,.83);
}`
const fragmentShader=`
precision highp float;
uniform sampler2D paper;
varying vec2 st;
varying vec3 shade;
varying float haze;
void main(){gl_FragColor=vec4(mix(texture2D(paper,st).rgb*shade,vec3(.22,.315,.414),haze),1.);}`
function gpu(cv,context){
  const engine=new T.WebGLRenderer({canvas:cv,context,antialias:true,alpha:false}),scene=new T.Scene()
  engine.setClearColor(0x344858)
  function mesh(p){
    const geom=new T.BufferGeometry(),buf=new T.InterleavedBuffer(p.data,8)
    for(let [name,n,offset] of [['position',3,0],['tint',3,3],['uv',2,6]])geom.setAttribute(name,new T.InterleavedBufferAttribute(buf,n,offset))
    p.t.mat??=new T.RawShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,uniforms:{paper:{value:p.t.texture}}})
    return new T.Mesh(geom,p.t.mat)
  }
  return {name:'WebGL 2',size(w,h){engine.setSize(w,h,false)},draw(base,extra){
    scene.clear();for(let b of [...base,...extra])for(let p of b.parts)scene.add(p.mesh??=mesh(p))
    engine.render(scene,cam)
  }}
}
// Fallback for browsers without WebGL. Cache the static color and depth buffers while wiring.
function raster(cv){
  const c=cv.getContext('2d',{alpha:false})
  let w,h,F,img,px,depth,staticImg,staticZ,staticKey='',M
  let fullW,fullH,fast=false
  function alloc(width,height){
    w=cv.width=width;h=cv.height=height
    img=c.createImageData(w,h);px=img.data;depth=new Float32Array(w*h)
    staticImg=new Uint8ClampedArray(px.length);staticZ=new Float32Array(w*h);staticKey=''
  }
  const pool=Array.from({length:6},()=>new Float64Array(8))
  function project(p){
    let iz=1/p[2],haze=clamp((p[2]-3)*.025,0,.83)
    p[0]=w*.5+p[0]*F*iz;p[1]=h*.5-p[1]*F*iz;p[2]=iz
    for(let i=3;i<6;i++)p[i]=p[i]*(1-haze)
    p[6]*=iz;p[7]*=iz
  }
  function tri(a,b,d,t){
    if(a[1]>b[1])[a,b]=[b,a];if(b[1]>d[1])[b,d]=[d,b];if(a[1]>b[1])[a,b]=[b,a]
    let Y=Math.max(0,Math.ceil(a[1]-.5)),end=Math.min(h,Math.ceil(d[1]-.5))
    if(Y>=end)return
    let u=b[0]-a[0],r=d[0]-a[0],v=b[1]-a[1],s=d[1]-a[1],det=u*s-r*v
    if(Math.abs(det)<.02)return
    let ix=s/det,jx=-v/det,iy=-r/det,jy=u/det
    let dz=ix*(b[2]-a[2])+jx*(d[2]-a[2]),du=ix*(b[6]-a[6])+jx*(d[6]-a[6]),dv=ix*(b[7]-a[7])+jx*(d[7]-a[7])
    let dr=ix*(b[3]-a[3])+jx*(d[3]-a[3]),dg=ix*(b[4]-a[4])+jx*(d[4]-a[4]),db=ix*(b[5]-a[5])+jx*(d[5]-a[5])
    let tw=t.cv.width,th=t.cv.height,pix=t.data
    for(let y=Y;y<end;y++){
      let dy=y+.5-a[1],left=a[0]+dy*r/s,right=dy<v?a[0]+dy*u/v:b[0]+(dy-v)*(r-u)/(s-v)
      let x=Math.max(0,Math.ceil(Math.min(left,right)-.5)),stop=Math.min(w,Math.ceil(Math.max(left,right)-.5))
      if(stop<=x)continue
      let i=ix*(x+.5-a[0])+iy*dy,j=jx*(x+.5-a[0])+jy*dy,k=1-i-j
      let z=k*a[2]+i*b[2]+j*d[2],U=k*a[6]+i*b[6]+j*d[6],V=k*a[7]+i*b[7]+j*d[7]
      let R=k*a[3]+i*b[3]+j*d[3],G=k*a[4]+i*b[4]+j*d[4],B=k*a[5]+i*b[5]+j*d[5]
      for(let n=y*w+x;x<stop;x++,n++,z+=dz,U+=du,V+=dv,R+=dr,G+=dg,B+=db){
        if(z<=depth[n])continue
        depth[n]=z
        let D=1/z,f=Math.max(0,Math.min(.83,(D-3)*.025)),dst=n*4
        let at=tw===1?0:4*(Math.min(tw-1,Math.max(0,U*D*tw|0))+tw*Math.min(th-1,Math.max(0,V*D*th|0)))
        px[dst]=pix[at]*R+56*f;px[dst+1]=pix[at+1]*G+80*f;px[dst+2]=pix[at+2]*B+106*f
      }
    }
  }
  function render(batches){
    for(let batch of batches)for(let {t,data:A} of batch.parts){
      t.data??=t.cv.getContext('2d').getImageData(0,0,t.cv.width,t.cv.height).data
      for(let start=0;start<A.length;start+=24){
        let mask=31,clip=false
        for(let i=0;i<3;i++){
          const a=pool[i],k=start+8*i,x=A[k],y=A[k+1],z=A[k+2]
          let X=a[0]=M[0]*x+M[4]*y+M[8]*z+M[12],Y=a[1]=M[1]*x+M[5]*y+M[9]*z+M[13],Z=a[2]=-M[2]*x-M[6]*y-M[10]*z-M[14]
          if(Z<.055)clip=true
          mask&=(Z<.055?1:0)|(X*F< -w*.5*Z?2:0)|(X*F>w*.5*Z?4:0)|(Y*F< -h*.5*Z?8:0)|(Y*F>h*.5*Z?16:0)
          for(let l=3;l<8;l++)a[l]=A[k+l]
        }
        if(mask)continue
        if(clip){
          let list=[],next=3
          for(let i=0;i<3;i++){
            const a=pool[i],b=pool[(i+1)%3]
            if(a[2]>=.055)list.push(a)
            if((a[2]>=.055)!=(b[2]>=.055)){
              let p=pool[next++],u=(.055-a[2])/(b[2]-a[2]);for(let k=0;k<8;k++)p[k]=a[k]+(b[k]-a[k])*u
              list.push(p)
            }
          }
          list.forEach(project);for(let i=2;i<list.length;i++)tri(list[0],list[i-1],list[i],t)
        }else{project(pool[0]);project(pool[1]);project(pool[2]);tri(pool[0],pool[1],pool[2],t)}
      }
    }
  }
  return {name:'兼容 3D',size(width,height){fullW=width;fullH=height;fast=false;alloc(width,height)},draw(base,extra,key,motion){
    if(fast!==motion){
      fast=motion
      let r=fast?Math.min(1,Math.sqrt(162000/fullW/fullH)):1
      alloc(Math.round(fullW*r),Math.round(fullH*r))
    }
    F=h/2*cam.projectionMatrix.elements[5];M=cam.matrixWorldInverse.elements
    if(staticKey!==key){
      depth.fill(0);new Uint32Array(px.buffer).fill(0xff584534);render(base)
      staticImg.set(px);staticZ.set(depth);staticKey=key
    }else{px.set(staticImg);depth.set(staticZ)}
    render(extra);c.putImageData(img,0,0)
  }}
}
export function renderer(canvas,forceCPU=false){
  if(forceCPU)return raster(canvas)
  let gl
  try{gl=canvas.getContext('webgl2',{alpha:false,antialias:true})}catch{}
  return gl?gpu(canvas,gl):raster(canvas)
}
