import * as T from 'three'
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
export const cam=new T.PerspectiveCamera(60,1,.055,48)
const origin=v(),white=[1,1,1],colors=new Map()
function rgb(c){
  if(Array.isArray(c))return c
  if(!colors.has(c)){const n=parseInt(c.slice(1),16);colors.set(c,[(n>>16)/255,(n>>8&255)/255,(n&255)/255])}
  return colors.get(c)
}
export function tone(c,k){return rgb(c).map(x=>x*k)}
export function paint(w,h,draw){
  const cv=typeof document==='undefined'?new OffscreenCanvas(w,h):document.createElement('canvas');cv.width=w;cv.height=h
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
    this.add(d,other,0,1)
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
    for(const [t,vertices] of this.groups){
      const data=new Float32Array(vertices)
      // Small runs of adjoining quads share one visibility check in the CPU renderer.
      const blocks=[]
      for(let k=0;k<data.length;k+=512){
        const end=Math.min(k+512,data.length)
        blocks.push({start:k,end,box:bounds(data,k,end)})
      }
      this.parts.push({t,data,blocks,box:bounds(data,0,data.length)})
    }
    // The textured skins sit in front of their solid support frames.
    this.parts.sort((a,b)=>Number(a.t===blank)-Number(b.t===blank))
    this.arr=null;this.groups.clear();this.tex=null;return this
  }
  place(shift){return {parts:this.parts,shift}}
  dispose(){
    for(const {mesh} of this.parts)if(mesh){mesh.geometry.dispose();mesh.dispose()}
    this.parts=[]
  }
}
function bounds(data,start,end){
  let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity
  for(let k=start;k<end;k+=8){
    x=Math.min(x,data[k]);X=Math.max(X,data[k])
    y=Math.min(y,data[k+1]);Y=Math.max(Y,data[k+1])
    z=Math.min(z,data[k+2]);Z=Math.max(Z,data[k+2])
  }
  return new T.Box3(v(x,y,z),v(X,Y,Z))
}
const view=new T.Frustum(),clipMatrix=new T.Matrix4(),translated=new T.Box3()
function updateFrustum(){
  view.setFromProjectionMatrix(clipMatrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
}
function visible(box,offset){return view.intersectsBox(translated.copy(box).translate(offset))}
const vertexShader=`
precision highp float;
uniform mat4 projectionMatrix,modelViewMatrix;
attribute mat4 instanceMatrix;
attribute vec3 position, tint;
attribute vec2 uv;
varying vec2 st;
varying vec3 shade;
varying float haze;
void main(){
 vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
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
  const matrix=new T.Matrix4(),parts=[],offsets=[]
  function mesh(p,capacity){
    let geom=p.mesh?.geometry
    if(!geom){
      geom=new T.BufferGeometry()
      const buf=new T.InterleavedBuffer(p.data,8),n=p.data.length/8
      for(const [name,size,offset] of [['position',3,0],['tint',3,3],['uv',2,6]])
        geom.setAttribute(name,new T.InterleavedBufferAttribute(buf,size,offset))
      const indices=new (n>65535?Uint32Array:Uint16Array)(n*1.5)
      for(let i=0,k=0;i<n;i+=4,k+=6){
        indices[k]=indices[k+3]=i;indices[k+1]=i+1;indices[k+2]=indices[k+4]=i+2;indices[k+5]=i+3
      }
      geom.setIndex(new T.BufferAttribute(indices,1))
    }else p.mesh.dispose()
    p.t.mat??=new T.RawShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,uniforms:{paper:{value:p.t.texture}}})
    const inst=new T.InstancedMesh(geom,p.t.mat,capacity)
    inst.frustumCulled=false // individual translated bounds have already been tested
    inst.instanceMatrix.setUsage(T.DynamicDrawUsage)
    return inst
  }
  const riderMatrix=new T.Matrix4()
  function queue(batches){
    for(const batch of batches){
      const shift=batch.shift||origin
      for(const p of batch.parts){
        if(!batch.rider&&!visible(p.box,shift))continue
        if(!p.locations){
          parts.push(p);p.locations=offsets.pop()||[]
        }
        p.locations.push(batch.rider?riderMatrix:shift)
      }
    }
  }
  return {name:'WebGL 2',size(w,h){engine.setSize(w,h,false)},draw(base,extra){
    updateFrustum()
    riderMatrix.makeScale(1,1/(.7*cam.projectionMatrix.elements[5]),1).premultiply(cam.matrixWorld)
    scene.clear();queue(base);queue(extra)
    for(const p of parts){
      const a=p.locations
      if(!p.mesh||p.mesh.instanceMatrix.count<a.length)p.mesh=mesh(p,2**Math.ceil(Math.log2(a.length)))
      const obj=p.mesh
      obj.count=a.length
      for(let i=0;i<a.length;i++)obj.setMatrixAt(i,a[i]===riderMatrix?riderMatrix:matrix.makeTranslation(a[i].x,a[i].y,a[i].z))
      obj.instanceMatrix.needsUpdate=true;scene.add(obj)
      a.length=0;offsets.push(a);p.locations=null
    }
    parts.length=0;engine.render(scene,cam)
  }}
}
// The optional WebAssembly backend takes complete meshes, not per-pixel JS calls.
// Both fallback paths use identical camera matrices, geometry and framebuffer dimensions.
function compiled(cpu){
  const {memory}=cpu,base=131072,eye=new T.Matrix4()
  let w,h,n,bytes,matrix,head,cache,staticKey
  function reserve(end){
    if(end<=memory.buffer.byteLength&&bytes?.length)return
    if(end>memory.buffer.byteLength)memory.grow(Math.ceil((end-memory.buffer.byteLength)/65536))
    bytes=new Uint8Array(memory.buffer)
    matrix=new Float64Array(memory.buffer,65536,16)
  }
  function size(width,height){
    w=width;h=height;n=w*h*4;staticKey=null
    head=base+n*4
    reserve(head);cache=new WeakMap()
  }
  function render(batches){
    let previous
    for(const batch of batches){
      const shift=batch.shift||origin
      const matrixSource=batch.rider?eye:cam.matrixWorldInverse
      if(matrixSource!==previous){matrix.set(matrixSource.elements);previous=matrixSource}
      for(const {box,t,data} of batch.parts){
        if(!batch.rider&&!visible(box,shift))continue
        let tex=cache.get(t)||0
        if(!tex&&t!==blank){
          const cv=t.cv
          const rgba=t.data||cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data
          t.data=null
          tex=head;head+=rgba.byteLength
          reserve(head);bytes.set(rgba,tex);cache.set(t,tex)
        }
        reserve(head+data.byteLength)
        new Float32Array(memory.buffer,head,data.length).set(data)
        cpu.batch(head,data.byteLength,tex,t.cv.width,t.cv.height,shift.x,shift.y,shift.z)
      }
    }
  }
  function draw(batches,extra,key,motion,img){
    const focal=cam.projectionMatrix.elements[5]
    eye.makeScale(1,1/(.7*focal),1)
    cpu.frame(w,h,h*.5*focal)
    if(staticKey!==key){
      new Uint32Array(memory.buffer,base,n/4).fill(0xff584534)
      bytes.fill(0,base+n,base+2*n)
      render(batches)
      if(!motion){bytes.copyWithin(base+2*n,base,base+2*n);staticKey=key}
    }else bytes.copyWithin(base,base+2*n,base+4*n)
    render(extra)
    img.data.set(bytes.subarray(base,base+n))
  }
  return {draw,size}
}
// Fallback for browsers without WebGL. Cache the static color and depth buffers while wiring.
export function raster(cv){
  const c=cv.getContext('2d',{alpha:false})
  let w,h,F,img,px,depth,staticImg,staticZ,staticKey=''
  let packed,wasm
  function alloc(width,height){
    w=cv.width=width;h=cv.height=height
    img=c.createImageData(w,h);px=img.data;packed=new Uint32Array(px.buffer)
    if(wasm){
      try{wasm.size(w,h);return}catch{wasm=null}
    }
    buffers()
  }
  function buffers(){
    depth=new Float32Array(w*h)
    staticImg=new Uint8ClampedArray(px.length);staticZ=new Float32Array(w*h);staticKey=''
  }
  const pool=Array.from({length:8},()=>new Float64Array(8))
  function project(p){
    let iz=1/p[2],haze=clamp((p[2]-3)*.025,0,.83)
    p[0]=w*.5+p[0]*F*iz;p[1]=h*.5-p[1]*F*iz;p[2]=iz
    for(let i=3;i<6;i++)p[i]=p[i]*(1-haze)
    p[6]*=iz;p[7]*=iz
  }
  function tri(a,b,d,t){
    // All untextured solids use the same clockwise outer winding.
    if(t===blank&&(b[0]-a[0])*(d[1]-a[1])<(d[0]-a[0])*(b[1]-a[1]))return
    let tmp
    if(a[1]>b[1]){tmp=a;a=b;b=tmp}
    if(b[1]>d[1]){tmp=b;b=d;d=tmp}
    if(a[1]>b[1]){tmp=a;a=b;b=tmp}
    const ax=a[0],ay=a[1],bx=b[0],by=b[1],dx=d[0],dy=d[1]
    const first=Math.max(0,Math.ceil(ay-.5)),end=Math.min(h,Math.ceil(dy-.5))
    if(first>=end)return
    const u=bx-ax,r=dx-ax,v=by-ay,s=dy-ay,det=u*s-r*v
    if(Math.abs(det)<.02)return
    const ix=s/det,jx=-v/det,iy=-r/det,jy=u/det
    const dz=ix*(b[2]-a[2])+jx*(d[2]-a[2]),du=ix*(b[6]-a[6])+jx*(d[6]-a[6]),dv=ix*(b[7]-a[7])+jx*(d[7]-a[7])
    const dr=ix*(b[3]-a[3])+jx*(d[3]-a[3]),dg=ix*(b[4]-a[4])+jx*(d[4]-a[4]),db=ix*(b[5]-a[5])+jx*(d[5]-a[5])
    const tw=t.cv.width,th=t.cv.height,pix=t.data,solid=t===blank
    const line=r/s,top=v?u/v:0,bottom=s!==v?(r-u)/(s-v):0
    const maxZ=Math.max(a[2],b[2],d[2]),noHaze=Math.min(a[2],b[2],d[2])>=1/3
    const stride=w,buf=px,zbuf=depth
    for(let y=first;y<end;y++){
      const off=y+.5-ay,left=ax+off*line,right=off<v?ax+off*top:bx+(off-v)*bottom
      const start=y*stride
      let n=start+Math.max(0,Math.ceil(Math.min(left,right)-.5)),stop=start+Math.min(stride,Math.ceil(Math.max(left,right)-.5))
      // Remove occluded spans before doing any color or UV interpolation.
      while(n<stop&&zbuf[n]>=maxZ)n++
      if(n>=stop)continue
      const offset=n-start+.5-ax,i=ix*offset+iy*off,j=jx*offset+jy*off,k=1-i-j
      let z=k*a[2]+i*b[2]+j*d[2]
      let R=k*a[3]+i*b[3]+j*d[3],G=k*a[4]+i*b[4]+j*d[4],B=k*a[5]+i*b[5]+j*d[5]
      if(solid){
        for(;n<stop;n++,z+=dz,R+=dr,G+=dg,B+=db){
          if(z<=zbuf[n])continue
          const f=noHaze?0:Math.min(.83,Math.max(0,.025/z-.075)),dst=n<<2
          zbuf[n]=z
          buf[dst]=255*R+56*f;buf[dst+1]=255*G+80*f;buf[dst+2]=255*B+106*f
        }
      }else{
        let U=k*a[6]+i*b[6]+j*d[6],V=k*a[7]+i*b[7]+j*d[7]
        for(;n<stop;n++,z+=dz,U+=du,V+=dv,R+=dr,G+=dg,B+=db){
          if(z<=zbuf[n])continue
          zbuf[n]=z
          const D=1/z,f=noHaze?0:Math.min(.83,Math.max(0,D*.025-.075)),dst=n<<2
          const at=(Math.min(tw-1,Math.max(0,U*D*tw|0))+tw*Math.min(th-1,Math.max(0,V*D*th|0)))<<2
          buf[dst]=pix[at]*R+56*f;buf[dst+1]=pix[at+1]*G+80*f;buf[dst+2]=pix[at+2]*B+106*f
        }
      }
    }
  }
  const cut=[0,1,2,0,2,3]
  function clipped(idx,t){
    // Clip each of the two triangles before division, including non-planar tubes.
    const list=[]
    for(let i=0;i<3;i++){
      const a=pool[cut[idx+i]],b=pool[cut[idx+(i+1)%3]]
      if(a[2]>=.055)list.push(Float64Array.from(a))
      if((a[2]>=.055)!=(b[2]>=.055)){
        const p=pool[4+i],u=(.055-a[2])/(b[2]-a[2])
        for(let k=0;k<8;k++)p[k]=a[k]+(b[k]-a[k])*u
        list.push(p)
      }
    }
    list.forEach(project)
    for(let i=2;i<list.length;i++)tri(list[0],list[i-1],list[i],t)
  }
  const riderMatrix=new T.Matrix4()
  function render(batches){
    for(const batch of batches){
      const M=batch.rider?riderMatrix.elements:cam.matrixWorldInverse.elements
      const shift=batch.shift||origin,{x:sx,y:sy,z:sz}=shift
      const tx=M[0]*sx+M[4]*sy+M[8]*sz+M[12],ty=M[1]*sx+M[5]*sy+M[9]*sz+M[13],tz=-M[2]*sx-M[6]*sy-M[10]*sz-M[14]
      for(const {t,data:A,blocks,box} of batch.parts){
        if(!batch.rider&&!visible(box,shift))continue
        t.data??=t.cv.getContext('2d').getImageData(0,0,t.cv.width,t.cv.height).data
        for(const block of blocks){
          if(!batch.rider&&blocks.length>1&&!visible(block.box,shift))continue
          for(let start=block.start;start<block.end;start+=32){
            let mask=31,clip=false
            for(let i=0;i<4;i++){
              const a=pool[i],k=start+8*i,x=A[k],y=A[k+1],z=A[k+2]
              const X=a[0]=M[0]*x+M[4]*y+M[8]*z+tx,Y=a[1]=M[1]*x+M[5]*y+M[9]*z+ty,Z=a[2]=-M[2]*x-M[6]*y-M[10]*z+tz
              if(Z<.055)clip=true
              mask&=(Z<.055?1:0)|(X*F< -w*.5*Z?2:0)|(X*F>w*.5*Z?4:0)|(Y*F< -h*.5*Z?8:0)|(Y*F>h*.5*Z?16:0)
            }
            if(mask)continue
            for(let i=0;i<4;i++){
              const a=pool[i],k=start+i*8
              a[3]=A[k+3];a[4]=A[k+4];a[5]=A[k+5];a[6]=A[k+6];a[7]=A[k+7]
              if(!clip)project(a)
            }
            if(clip){clipped(0,t);clipped(3,t)}
            else{tri(pool[0],pool[1],pool[2],t);tri(pool[0],pool[2],pool[3],t)}
          }
        }
      }
    }
  }
  return {
    release(){img=px=packed=staticImg=staticZ=depth=null},
    get name(){return wasm?'Wasm 3D':'兼容 3D'},
    async accelerate(data){
      const {instance}=await WebAssembly.instantiate(data,{})
      const next=compiled(instance.exports)
      if(w&&h)next.size(w,h)
      wasm=next
      staticImg=staticZ=depth=null
    },
    size:alloc,draw(base,extra,key,motion){
    updateFrustum()
    if(wasm){
      try{
        wasm.draw(base,extra,key,motion,img);c.putImageData(img,0,0);return
      }catch(e){
        console.warn('WebAssembly 过渡到兼容绘制',e)
        wasm=null;buffers()
      }
    }
    F=h/2*cam.projectionMatrix.elements[5]
    riderMatrix.makeScale(1,1/(.7*cam.projectionMatrix.elements[5]),1)
    if(staticKey!==key){
      depth.fill(0);packed.fill(0xff584534);render(base)
      if(!motion){staticImg.set(px);staticZ.set(depth);staticKey=key}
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
