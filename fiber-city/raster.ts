// AssemblyScript software renderer. A whole material group crosses the JS boundary
// at once. The first page belongs to the runtime, the second to matrices/clip buffers.
// RGBA8, inverse depth, textures and a reusable mesh staging area follow them.
const M:i32=65536, Q:i32=M+256, CUT:i32=Q+256, IMAGE:i32=131072
let W:i32=0,H:i32=0,ZBUF:i32=0,F:f64=0
let TEX:i32=0,TW:i32=0,TH:i32=0
export function frame(w:i32,h:i32,f:f64):void{
  W=w;H=h;F=f;ZBUF=IMAGE+4*w*h
}
@inline function at(a:i32,k:i32):f64{return load<f64>(a+k*8)}
@inline function set(a:i32,k:i32,n:f64):void{store<f64>(a+k*8,n)}
@inline function shade(k:f64):i32{return min<i32>(255,max<i32>(0,i32(k+.5)))}
@inline function project(p:i32):void{
  const iz=1.0/at(p,2),fade=1.0-min<f64>(.83,max<f64>(0,(at(p,2)-3.0)*.025))
  set(p,0,W*.5+at(p,0)*F*iz);set(p,1,H*.5-at(p,1)*F*iz);set(p,2,iz)
  for(let j=3;j<6;++j)set(p,j,at(p,j)*fade)
  set(p,6,at(p,6)*iz);set(p,7,at(p,7)*iz)
}
@inline function delta(a:i32,b:i32,d:i32,k:i32,i:f64,j:f64):f64{
  const x=at(a,k)
  return i*(at(b,k)-x)+j*(at(d,k)-x)
}
function triangle(a:i32,b:i32,d:i32):void{
  if(TEX==0&&(at(b,0)-at(a,0))*(at(d,1)-at(a,1))<(at(d,0)-at(a,0))*(at(b,1)-at(a,1)))return
  let t:i32=0
  if(at(a,1)>at(b,1)){t=a;a=b;b=t}
  if(at(b,1)>at(d,1)){t=b;b=d;d=t}
  if(at(a,1)>at(b,1)){t=a;a=b;b=t}
  const ax=at(a,0),ay=at(a,1),bx=at(b,0),by=at(b,1),dx=at(d,0),dy=at(d,1)
  const first=max<i32>(0,i32(Math.ceil(ay-.5))),end=min<i32>(H,i32(Math.ceil(dy-.5)))
  if(first>=end)return
  const u=bx-ax,r=dx-ax,v=by-ay,s=dy-ay,det=u*s-r*v
  if(Math.abs(det)<.02)return
  const ix=s/det,jx=-v/det,iy=-r/det,jy=u/det
  const dz=delta(a,b,d,2,ix,jx),dr=delta(a,b,d,3,ix,jx),dg=delta(a,b,d,4,ix,jx),db=delta(a,b,d,5,ix,jx)
  const du=delta(a,b,d,6,ix,jx),dv=delta(a,b,d,7,ix,jx)
  const line=r/s,top=v!=0?u/v:0.0,bottom=s!=v?(r-u)/(s-v):0.0
  for(let y=first;y<end;++y){
    const off=y+.5-ay,left=ax+off*line,right=off<v?ax+off*top:bx+(off-v)*bottom
    const start=y*W
    let n=start+max<i32>(0,i32(Math.ceil(min<f64>(left,right)-.5)))
    const stop=start+min<i32>(W,i32(Math.ceil(max<f64>(left,right)-.5)))
    if(n>=stop)continue
    const offset=n-start+.5-ax,i=ix*offset+iy*off,j=jx*offset+jy*off
    let z=at(a,2)+delta(a,b,d,2,i,j)
    let R=at(a,3)+delta(a,b,d,3,i,j),G=at(a,4)+delta(a,b,d,4,i,j),B=at(a,5)+delta(a,b,d,5,i,j)
    let U=at(a,6)+delta(a,b,d,6,i,j),V=at(a,7)+delta(a,b,d,7,i,j)
    for(;n<stop;++n,z+=dz,U+=du,V+=dv,R+=dr,G+=dg,B+=db){
      const address=ZBUF+n*4
      if(z<=load<f32>(address))continue
      store<f32>(address,f32(z))
      const D=1.0/z,f=min<f64>(.83,max<f64>(0,D*.025-.075))
      let pixel:i32=0xffffff
      if(TEX!=0){
        const x=min<i32>(TW-1,max<i32>(0,i32(U*D*TW)))
        const y1=min<i32>(TH-1,max<i32>(0,i32(V*D*TH)))
        pixel=load<i32>(TEX+4*(x+TW*y1))
      }
      const red=shade((pixel&255)*R+56*f),green=shade(((pixel>>8)&255)*G+80*f),blue=shade(((pixel>>16)&255)*B+106*f)
      store<i32>(IMAGE+4*n,0xff000000|(blue<<16)|(green<<8)|red)
    }
  }
}
function clipped(a:i32,b:i32,c:i32):void{
  let count:i32=0
  for(let i=0;i<3;++i){
    const start=i==0?a:i==1?b:c,end=i==0?b:i==1?c:a
    const inside=at(start,2)>=.055
    if(inside){memory.copy(CUT+count*64,start,64);count++}
    if(inside!=(at(end,2)>=.055)){
      const u=(.055-at(start,2))/(at(end,2)-at(start,2))
      for(let k=0;k<8;k++)set(CUT+count*64,k,at(start,k)+(at(end,k)-at(start,k))*u)
      ++count
    }
  }
  for(let k=0;k<count;++k)project(CUT+k*64)
  if(count>=3)triangle(CUT,CUT+64,CUT+128)
  if(count==4)triangle(CUT,CUT+128,CUT+192)
}
export function batch(data:i32,bytes:i32,tex:i32,tw:i32,th:i32,sx:f64,sy:f64,sz:f64):void{
  TEX=tex;TW=tw;TH=th
  const tx=at(M,0)*sx+at(M,4)*sy+at(M,8)*sz+at(M,12)
  const ty=at(M,1)*sx+at(M,5)*sy+at(M,9)*sz+at(M,13)
  const tz=-at(M,2)*sx-at(M,6)*sy-at(M,10)*sz-at(M,14)
  for(let start=data;start<data+bytes;start+=128){
    let mask:i32=31,clip:bool=false
    for(let i=0;i<4;++i){
      const p=Q+i*64,k=start+i*32
      const x=f64(load<f32>(k)),y=f64(load<f32>(k+4)),z=f64(load<f32>(k+8))
      const X=at(M,0)*x+at(M,4)*y+at(M,8)*z+tx
      const Y=at(M,1)*x+at(M,5)*y+at(M,9)*z+ty
      const Z=-at(M,2)*x-at(M,6)*y-at(M,10)*z+tz
      set(p,0,X);set(p,1,Y);set(p,2,Z)
      if(Z<.055)clip=true
      mask&=(Z<.055?1:0)|(X*F< -W*.5*Z?2:0)|(X*F>W*.5*Z?4:0)|(Y*F< -H*.5*Z?8:0)|(Y*F>H*.5*Z?16:0)
    }
    if(mask!=0)continue
    for(let i=0;i<4;++i){
      const p=Q+i*64,k=start+i*32
      for(let j=3;j<8;++j)set(p,j,f64(load<f32>(k+j*4)))
      if(!clip)project(p)
    }
    if(clip){clipped(Q,Q+64,Q+128);clipped(Q,Q+128,Q+192)}
    else{triangle(Q,Q+64,Q+128);triangle(Q,Q+128,Q+192)}
  }
}
