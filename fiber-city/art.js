import {neat} from './layout.js'
import {v,paint,Batch,tone} from './render.js'
export const ink='#091421',metal='#526779',edge='#a4bdcd',mint='#5cffcf',yellow='#ffc051'
export const colors=['#23eaff','#ff932d','#fc55ac','#a8f85e']
export const cities=['南宁','上海','东京'],regions=['NANNING','SHANGHAI','TOKYO'],accents=['#51e6f4','#b8a4ff','#ffad66']
const cache=new Map()
function texture(id,w,h,draw){
  if(!cache.has(id))cache.set(id,paint(w,h,draw));return cache.get(id)
}
function rect(c,x,y,w,h,f){c.fillStyle=f;c.fillRect(x,y,w,h)}
function grad(c,x,y,w,h,a,b,horizontal=false){
  let g=c.createLinearGradient(x,y,x+(horizontal?w:0),y+(horizontal?0:h));g.addColorStop(0,a);g.addColorStop(1,b);rect(c,x,y,w,h,g)
}
function text(c,str,x,y,size,color='#e2eff7',align='left',family='Arial'){
  c.fillStyle=color;c.textAlign=align;c.font='bold '+size+'px '+family;c.fillText(str,x,y)
}
function glow(c,x,y,w,h,color){c.save();c.shadowColor=color;c.shadowBlur=h*2.5;rect(c,x,y,w,h,color);c.restore()}
function vent(c,x,y,w,h,step=8){
  rect(c,x,y,w,h,'#07111c')
  for(let j=3;j<h-1;j+=step)for(let i=2;i<w-4;i+=step)rect(c,x+i+(j%2?0:1),y+j,step*.55,step*.52,'#293644')
}
function screws(c,x,y,w,h){
  for(let i of [x,x+w])for(let j of [y,y+h]){
    c.beginPath();c.arc(i,j,5,0,7);c.fillStyle='#0b1721';c.fill()
    rect(c,i-2,j-1,4,2,'#9dafb7')
  }
}
function stripes(c,x,y,w,h,color){
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
  for(let i=x-h;i<x+w;i+=h){c.beginPath();c.moveTo(i,y+h);c.lineTo(i+h*.6,y);c.lineTo(i+h*1.08,y);c.lineTo(i+h*.48,y+h);c.closePath();c.fillStyle=color;c.fill()}
  c.restore()
}
function ledRow(c,x,y,w,h,seed){
  grad(c,x,y,w,h,'#3f4f60','#0f1b27');rect(c,x+2,y+3,w-4,h-5,'#111b26')
  vent(c,x+13,y+10,w*.47,h-20,7)
  for(let j=0;j<5;j++){
    let dx=x+w*(.54+j*.079)
    grad(c,dx,y+12,w*.065,h-24,'#354557','#111923');rect(c,dx+2,y+15,w*.065-4,h-33,'#040b13')
    glow(c,dx+4,y+h-15,w*.038,4,((j+seed)%5===0?yellow:(seed*j)%3?mint:'#41c8f6'))
  }
  rect(c,x+w-16,y+7,6,h-14,'#596777')
}
export const rack=texture('rack',384,1024,(c,w,h)=>{
  grad(c,0,0,w,h,'#52687b','#192733');rect(c,15,0,w-30,h,'#111c28')
  for(let i=0;i<12;i++)ledRow(c,22,8+84*i,340,80,i)
  for(let j=0;j<18;j++)screws(c,9,15+j*56,w-18,27)
})
const panel=texture('panel',1024,768,(c,w,h)=>{
  grad(c,0,0,w,h,'#34495c','#162631')
  for(let i=0;i<3;i++){
    let x=i===0?13:i===1?409:629,d=i===1?208:382
    rect(c,x,12,d,742,'#06121e');grad(c,x+4,16,d-8,732,'#1c2b39','#0d1723')
    for(let j=0;j<27;j++)rect(c,x+7,30+j*26,d-14,2,'#020b13')
    screws(c,x+13,27,d-26,708)
    if(i!==1){
      rect(c,x+31,32,6,681,'#2d4051');rect(c,x+d-37,32,6,681,'#2d4051')
      for(let j=0;j<30;j++){rect(c,x+13,50+j*22,7,9,'#04090e');rect(c,x+d-20,50+j*22,7,9,'#04090e')}
    }else{
      vent(c,435,38,151,681,9)
      for(let k of [0,1,2]){grad(c,449,70+k*229,124,64,'#3f5363','#152737');screws(c,461,83+k*229,100,38);stripes(c,480,90+k*229,62,23,'#8499a9')}
    }
  }
})
function plaque(n,city,complete,remote){
  return texture('name'+n.id+city+complete+remote,1024,128,(c,w,h)=>{
    grad(c,0,0,w,h,'#182d40','#091621')
    const a=complete?mint:accents[city]
    rect(c,0,0,12,h,a);text(c,n.name,40,99,99,'#f0fcff','left','monospace')
    rect(c,254,22,2,84,'#536779')
    text(c,regions[city]+'   /   DC–0'+(city+1),292,50,29,a,'left','monospace')
    text(c,remote?'REMOTE   PANEL':n.cross?'FIBER   UPLINK':n.clip?'CABLE   GUIDE':'PATCH   PANEL',292,98,37)
    for(let j=0;j<n.count;j++)glow(c,797+j*43,54,24,16,complete?mint:'#465969')
    stripes(c,790,87,182,11,'#596977');screws(c,23,14,w-45,h-28)
  })
}
const tile=texture('floor',512,512,(c,w,h)=>{
  grad(c,0,0,w,h,'#778fa3','#59768c',true)
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    let x=i*128,y=j*128
    rect(c,x,y,128,128,'#293e50');rect(c,x+1,y+1,126,126,'#8a9daa')
    grad(c,x+2,y+2,125,125,'#7990a2','#6d879b')
    for(let a of [6,122])for(let b of [6,122])rect(c,x+a,y+b,2,2,'#435665')
  }
  for(let x of [64,447]){let g=c.createLinearGradient(x-60,0,x+60,0);g.addColorStop(0,'#cceeff00');g.addColorStop(.5,'#e3ffff3f');g.addColorStop(1,'#cceeff00');rect(c,x-60,0,120,h,g)}
})
const grid=texture('grid',256,512,(c,w,h)=>{
  grad(c,0,0,w,h,'#34495a','#142330')
  for(let i=0;i<8;i++){rect(c,0,i*64,w,5,'#04101a');rect(c,0,i*64+6,w,3,'#5b7285')}
  for(let i=0;i<2;i++){rect(c,i*128,0,7,h,'#182731');rect(c,i*128+7,0,3,h,'#5d7280')}
})
const baseVent=texture('base',1024,96,(c,w,h)=>{
  rect(c,0,0,w,h,'#314352')
  for(let i=0;i<4;i++)vent(c,24+i*249,12,232,72,10)
  rect(c,0,0,w,6,'#9eb1ba')
})
const ac=texture('ac',384,768,(c,w,h)=>{
  grad(c,0,0,w,h,'#a6b3be','#50687b')
  vent(c,22,19,340,476,11)
  for(let j of [145,367]){
    c.fillStyle='#090f19';c.beginPath();c.arc(192,j,100,0,7);c.fill()
    for(let i=0;i<9;i++){
      c.save();c.translate(192,j);c.rotate(i*.698);c.fillStyle='#394953';c.beginPath();c.ellipse(25,46,23,50,-.3,0,7);c.fill();c.restore()
    }
    for(let r=20;r<=103;r+=11){c.beginPath();c.arc(192,j,r,0,7);c.strokeStyle='#111e2b';c.lineWidth=4;c.stroke()}
  }
  rect(c,32,530,320,87,ink);text(c,'COOLING',59,590,45)
  for(let i=0;i<7;i++)rect(c,28,650+i*13,327,6,ink)
})
const side=texture('side',512,768,(c,w,h)=>{
  grad(c,0,0,w,h,'#617789','#233547');vent(c,23,30,464,138)
  grad(c,30,203,450,360,'#536879','#344557')
  text(c,'FC',256,437,170,'#abbdc7','center');stripes(c,109,465,299,22,'#b1c3cf');screws(c,46,220,414,326);vent(c,23,606,464,139)
})
function portTex(i,out){
  return texture('port'+i+out,384,188,(c,w,h)=>{
    let col=colors[i]
    grad(c,0,0,w,h,'#576c7c','#2b3e51')
    grad(c,4,5,w-8,h-10,'#263b4e','#101d2b')
    screws(c,13,15,w-26,h-30)
    if(!out){
      text(c,'0'+(i+1),306,111,55,col,'center','monospace')
      text(c,'RX',306,52,22,'#bed4de','center')
      for(let j=0;j<5;j++)rect(c,267+j*16,135,10,5,col)
    }else{rect(c,25,23,7,140,col);text(c,'TX  /  0'+(i+1),160,40,22);stripes(c,192,145,138,16,'#718290');grad(c,47,63,317,76,'#172434','#09121f')}
  })
}
const shadow=texture('ao',256,128,(c,w,h)=>{
  let g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#17212a');g.addColorStop(1,'#637c90');rect(c,0,0,w,h,g)
})
function socket(b,x,y,i,source){
  const col=colors[i]
  b.box(x+(source?.265:.16),y,.091,.998,.477,.105,'#293e4a')
  b.face(x+(source?.265:.16),y,.147,.996,.473,portTex(i,source))
  if(source){
    b.box(x,y,.186,.19,.245,.08,ink)
    b.box(x,y,.23,.135,.15,.036,col)
    return
  }
  b.box(x,y,.16,.424,.316,.042,'#0a121b')
  for(let d of [-1,1]){
    b.box(x+.194*d,y,.187,.037,.294,.058,col)
    b.box(x,y+.14*d,.187,.39,.035,.061,col)
  }
  b.box(x,y,.182,.337,.222,.024,'#010810')
  for(let a=0;a<8;a++)b.box(x-.128+a*.037,y+.077,.198,.018,.061,.01,'#edc581')
  b.box(x,y-.10,.193,.126,.04,.009,metal)
}
export function station(n,city,complete){
  let b=new Batch().at(n.origin)
  b.box(0,1.57,-.69,3.58,3.14,1.36,'#465c70')
  b.face(0,1.39,.003,3.46,2.47,panel)
  b.face(0,2.84,.027,3.36,.419,plaque(n,city,complete,false))
  b.face(0,.142,.01,3.46,.265,baseVent)
  b.box(0,3.134,-.57,3.66,.15,1.48,'#869aaa')
  b.box(0,3.056,.105,3.4,.033,.108,complete?mint:'#e2fbff')
  b.floor(0,.008,.37,3.6,.74,shadow)
  b.box(0,1.45,-1.38,3.5,2.83,.03,'#16283a')
  b.at(n.origin.clone().add(v(1.796,0,-.69)),1)
  b.face(0,1.5,0,-1.35,2.91,side)
  b.at(n.origin)
  for(let d of [-1,1]){
    b.box(d*1.737,1.58,.04,.105,3.01,.184,'#748b9d')
    b.box(d*1.707,1.5,.145,.025,2.36,.022,'#c6d8e0')
    b.box(d*1.656,1.45,.056,.025,2.27,.032,complete?mint:accents[city])
    b.box(d*.376,1.43,.057,.054,2.318,.085,metal)
    for(let y of [.32,2.52])b.box(d*.966,y,.094,1.11,.04,.077,edge)
  }
  for(let t of n.links){
    socket(b,-1.28,t.y,t.i,true)
    if(!n.cross)socket(b,.875,t.ty,t.i,false)
    else b.face(1.019,t.y,.084,1.11,.49,texture('trace'+t.i,384,170,(c,w,h)=>{
      rect(c,0,0,w,h,ink);text(c,'LINK  0'+(t.i+1),40,101,50,colors[t.i]);stripes(c,275,44,76,78,colors[t.i])
    }))
    if(t.guide){
      let y=t.guide.y,x=.07
      b.box(x,y,.157,.26,.264,.235,'#2f465a')
      b.box(x,y,.28,.245,.245,.035,ink)
      for(let d of [-1,1])b.box(x+d*.103,y,.318,.046,.24,.117,colors[t.i])
    }
  }
  if(n.cross){
    b.at(n.receiver,1)
    b.box(0,1.55,-.335,1.64,3.1,.66,metal)
    b.face(0,1.4,.01,1.61,2.49,rack)
    b.face(0,2.81,.019,1.57,.284,plaque(n,city,complete,true))
    for(let t of n.links)socket(b,0,t.ty,t.i,false)
    b.box(0,2.99,.04,1.63,.067,.145,complete?mint:yellow)
  }
  return b.seal()
}
export function room(l,city){
  const b=new Batch(),x=[0,-10,10][l],color=accents[city]
  b.at(v(x,0,0))
  for(let j=-1;j<6;j++){
    let z=-6*j-2
    for(let d of [-1,1]){
      b.floor(d*2.5,0,z,5,6,tile,d===-1?[.9,.95,1]:[1,1,1])
      b.floor(d*2.5,5.4,z,5,6,grid)
    }
    b.box(0,5.18,z,10,.3,.25,metal)
    for(let X of [-3.78,2.42,.58]){
      b.box(X,4.93,z,.47,.18,5.72,metal)
      b.box(X,4.823,z,.335,.062,5.25,'#eeffff')
    }
  }
  for(let j=0;j<6;j++){
    let z=-6*j
    b.box(0,5.01,z-1.4,9.45,.145,.34,'#657689')
    for(let k=0;k<4;k++){
      let h=3.39+.129*k
      b.tube([v(-3.75,h,z+.21),v(-3.36,h,z+.35),v(-2.37,h,z+.33),v(-1.7,h+.12,z+.25),v(-.96,h+.19,z+.05),v(-.52,h+.4,z-.06),v(-.44,h+.83,z-.1),v(-.44,4.95,z-.19)],.048,colors[k],9,6)
    }
    for(let i=0;i<5;i++){
      let a=z-1.04*i+.18
      b.at(v(x+4.57,0,a),1)
      b.box(0,1.75,-.11,1.04,3.5,.22,metal)
      b.face(0,1.72,.006,.998,3.14,i===4?ac:rack)
      b.box(0,3.345,.01,1,.046,.05,color)
      b.box(0,.115,.01,1,.043,.085,'#d6f3ff')
      b.box(.498,1.7,.025,.03,3.36,.034,edge)
    }
    b.at(v(x,0,0))
    b.box(-4.82,2.5,z-1.8,.18,5,5.98,metal)
    b.at(v(x-4.62,0,z+.33),1)
    for(let i=-3;i<=1;i++){
      b.box(i*1.1,1.74,0,1.09,3.48,.18,metal)
      b.face(i*1.1,1.71,-.101,-1.041,3.26,i%3===0?ac:rack)
      b.box(i*1.1,3.419,-.114,1.03,.051,.05,color)
      b.box(i*1.1,.065,-.104,1.03,.051,.05,'#ceefff')
    }
    b.at(v(x,0,0))
    for(let i=0;i<6;i++){
      let sx=-3.63-.055*i
      b.tube([v(sx,.14,z+.1),v(sx+.04,1.87,z+.13),v(sx,3.34,z+.1),v(sx-.06,3.84,z+.04),v(-4.33,4+i*.079,z-.02),v(-4.69,4+i*.079,z-.02)],.025,colors[i%4],11,5)
    }
    for(let k=0;k<4;k++)b.box(-3.78,.45+k*.84,z+.112,.42,.063,.105,metal)
    b.box(-4.46,2.5,z-1.65,.21,4.99,.23,'#384956')
    b.box(4.69,2.17,z-1.65,.21,4.3,.23,metal)
    for(let f=0;f<5;f++){
      b.tube([v(-2.72+.13*f,3.2,z-.37),v(-2.69+.13*f,3.8,z-.23),v(-1.93,4.11+.055*f,z),v(.5,4.125+.06*f,z),v(3.57,4.12+.06*f,z),v(4.12+.07*f,3.49,z)],.033,colors[(f+j)%4],13,5)
    }
    for(let X of [-2.88,-1.84,1.64,3.69]){
      b.box(X,4.58,z,.052,.96,.079,edge);b.box(X,4.03,z,.22,.061,.64,metal)
    }
    for(let p=0;p<2;p++){
      b.box(.87+p*2.76,.006,z-2,.047,.01,6,p?yellow:color)
      b.box(.78+p*2.94,.005,z-2,.055,.008,6,metal)
    }
    for(let i=0;i<8;i++)b.box(3.434,.006,z-i*.75,.12,.009,.4,'#c9d7de')
    for(let k=0;k<3;k++)for(let d of [-1,1])b.tube([v(2.22,.014,z+.5-k*.24),v(2.22+d*.3,.014,z+.71-k*.24)],.031,'#c1d1d7',1,4)
    if(j%2===1){
      b.box(2.18,3.63,z-.28,2.55,.626,.139,ink)
      b.face(2.18,3.63,z-.203,2.51,.61,texture('aisle'+l+city,512,128,(c,w,h)=>{
        rect(c,0,0,w,h,ink);text(c,'ABC'[l],24,102,105,color);text(c,regions[city],143,61,42)
        text(c,'FIBER   HALL',146,102,28,'#a8c8d9');stripes(c,420,23,59,83,color)
      }))
      b.box(2.18,3.294,z-.28,2.5,.049,.1,color)
    }
  }
  for(let z of [-34.01,6.95]){
    b.box(0,2.7,z,10,5.4,.2,'#475e74')
    for(let i=-2;i<=2;i++){
      b.box(i*2,2.47,z-Math.sign(z)*.155,1.89,4.7,.14,ink)
      b.box(i*2,2.36,z-Math.sign(z)*.24,1.76,4.43,.081,metal)
      b.box(i*2-.81,2.3,z-Math.sign(z)*.29,.05,4.36,.04,color)
    }
  }
  for(let d of [-1,1])if(x*d===10)b.box(d*4.99,2.6,-14,.14,5.2,41,metal)
  for(let i=0;i<6;i++)b.tube([v(3.5+i*.11,3.94,2),v(3.5+i*.11,3.94,-32)],.049,colors[i%4])
  return b.seal()
}
// Connectors, patch leads, retained overhead runs and the two mobile helpers.
export function plug(b,p,i){
  b.at(p)
  b.box(-.049,0,0,.233,.163,.155,colors[i])
  b.box(-.048,0,0,.205,.187,.127,colors[i])
  b.box(-.169,0,0,.122,.117,.114,ink)
  b.box(.056,.096,0,.07,.025,.093,tone(colors[i],.8))
  for(let j=0;j<4;j++)b.box(-.204+j*.031,0,0,.019,.117+.012*j,.114+.012*j,tone(colors[i],.91))
  b.box(.067,0,0,.032,.185,.172,ink)
  b.box(.15,0,0,.14,.135,.127,'#b4d2d9')
  b.box(.125,.081,0,.168,.026,.076,edge)
  for(let j=0;j<6;j++)b.box(.156,-.043+j*.018,.065,.106,.01,.011,'#ffca62')
  b.face(-.023,0,.083,.126,.105,texture('boot'+i,128,100,(c,w,h)=>{
    rect(c,0,0,w,h,ink);text(c,'0'+(i+1),64,76,78,'white','center','monospace')
  }))
}
export function wires(n,mask,skip=-1){
  let b=new Batch()
  for(let t of n.links){
    if(t.i===skip)continue
    let i=t.i,a=t.jack,d=t.dest,col=colors[i]
    b.at(v())
    if(mask&(1<<i)){
      b.box(n.origin.x+.974+i*.141,2.85,n.z+.037,.079,.052,.01,mint)
      b.tube(neat(n,t),.036,col,n.cross?34:n.clip?32:19,8)
      b.at(d,n.cross)
      b.box(0,0,.062,.248,.17,.106,col)
      b.box(0,.082,.116,.131,.027,.12,edge)
      b.box(0,0,.13,.135,.116,.097,tone(col,.74))
      b.box(.283,.075,0,.106,.025,.035,mint)
    }else{
      b.tube([a,a.clone().add(v(0,-.17,.146)),a.clone().add(v(.234,-.204,.22)),t.free.clone().add(v(-.345,-.038,.025)),t.free.clone().add(v(-.145,0,0))],.038,col,14,8)
      plug(b,t.free,i)
    }
  }
  return b.seal()
}
export function machine(i,p,active){
  let b=new Batch().at(p),a=active?mint:yellow
  if(i===0){
    b.box(0,0,0,.50,.245,.37,'#ccdae3')
    b.box(0,0,0,.548,.11,.405,ink)
    for(let d of [-1,1])for(let k of [-1,1]){
      b.box(.29*d,.04,.175*k,.26,.066,.096,metal)
      b.box(.438*d,.096,.217*k,.286,.086,.26,ink)
      b.box(.438*d,.139,.217*k,.24,.023,.218,edge)
      b.box(.438*d,.035,.217*k,.12,.014,.125,a)
    }
    for(let d of [-1,1]){b.box(0,0,.21*d,.24,.04,.03,a);b.box(.28*d,0,0,.02,.04,.16,a)}
    b.box(0,-.21,0,.17,.19,.128,metal)
  }else{
    b.box(0,0,0,.74,.47,.68,'#ff9839')
    b.box(0,.223,0,.76,.106,.74,metal)
    b.box(0,.414,0,.55,.29,.54,edge)
    b.box(0,.46,0,.56,.06,.56,ink)
    for(let d of [-1,1]){
      b.box(0,.05,d*.35,.61,.126,.046,ink);b.box(0,.06,d*.383,.39,.046,.022,a)
      for(let k of [-1,1])b.box(.34*d,-.177,k*.21,.148,.264,.247,ink)
    }
  }
  return b.seal()
}
