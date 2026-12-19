import {letters,lanes} from './layout.js'
import {v,paint,Batch,tone} from './render.js'
export const ink='#091421',metal='#526779',edge='#a4bdcd',mint='#5cffcf',yellow='#ffc051'
export const colors=['#19e5ff','#ffa12c','#ee4996','#95f556','#9777ff','#ff5944','#23ddba','#ffda44','#53a3ff','#ef62ed']
export const regions=['TIDE','ORBIT','EMBER','JADE'],accents=['#5af6ff','#caa6ff','#ff9858','#70ffc3']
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
const shadow=texture('ao',256,128,(c,w,h)=>{
  grad(c,0,0,w,h,'#10212e','#6b8499')
})
const black=texture('black',1,1,c=>rect(c,0,0,1,1,'#101c2a'))
const blankPanel=texture('backboard',1024,768,(c,w,h)=>{
  grad(c,0,0,w,h,'#34495c','#152632')
  grad(c,25,10,247,747,'#0a111d','#172c3c')
  for(let i=0;i<10;i++){
    const y=17+73*i
    rect(c,280,y,727,72,'#060e17')
    grad(c,283,y+2,720,67,'#455d71','#1b2937')
    rect(c,286,y+3,702,2,'#8296a9')
    for(let j=0;j<20;j++){
      const x=315+j*33.3
      rect(c,x,y+13,30,39,'#07121f')
      rect(c,x+2,y+15,26,35,'#647588')
      rect(c,x+4,y+18,22,30,'#030812')
      rect(c,x+10,y+17,10,5,'#667079')
      for(let k=0;k<5;k++)rect(c,x+6+4*k,y+40,2,7,'#ce9d55')
      rect(c,x+9,y+56,12,4,'#6d8394')
    }
    rect(c,292,y+15,6,39,colors[i]);rect(c,985,y+15,6,39,colors[i])
    text(c,String(i+1).padStart(2,'0'),215,y+48,35,colors[i],'center','monospace')
    screws(c,8,y+4,1007,60)
  }
})
function header(b,n){
  const col=accents[n.bay]
  b.face(0,2.875,.036,3.42,.42,black)
  b.box(-1.677,2.88,.051,.04,.4,.02,col)
  function label(id,x,w,str,size,color,t=0,align='left'){
    b.face(x,2.878,.06,w,.395,texture('h'+id,Math.round(w*256),102,(c,W,H)=>{
      rect(c,0,0,W,H,'#101c2a');text(c,str,align==='left'?3:W/2,51+size*.36+t,size,color,align,'monospace')
    }))
  }
  label('l'+n.l,-1.416,.28,letters[n.l],86,'white',0,'center')
  label('r'+n.j,-1.066,.43,n.name.slice(1),86,'white')
  b.box(-.772,2.88,.054,.008,.26,.022,'#718092')
  b.face(.427,2.88,.063,2.19,.397,texture('zone'+n.bay,612,114,(c,w,h)=>{
    rect(c,0,0,w,h,'#101c2a');text(c,regions[n.bay]+'   /   DATA HALL   0'+(n.bay+1),0,41,32,col,'left','monospace')
    text(c,'FIBER ARRAY',1,92,43,'#deeeff');text(c,'200',w-116,90,67,'#eefaff')
    stripes(c,337,66,82,23,col)
  }))
}
export const slotX=i=>-1.705+3.41*(330+33.3*(i%20))/1024
export const slotY=i=>1.446+2.365*(.5-(49+Math.floor(i/20)*73)/768)
export function portPos(n,i){return v(n.origin.x+slotX(i),slotY(i),n.z+.215)}
export const grabPos=n=>n.origin.clone().add(v(-1.256,1.377,.443))
export function station(n,done=false){
  const b=new Batch().at(n.origin),col=accents[n.bay]
  b.box(0,1.585,-.69,3.58,3.17,1.36,'#435971')
  b.face(0,1.446,.033,3.41,2.365,blankPanel)
  header(b,n)
  b.face(0,.14,.008,3.42,.241,baseVent)
  b.box(0,3.158,-.57,3.685,.15,1.48,'#90a6bc')
  b.box(0,3.074,.105,3.4,.03,.108,'#e1fbff')
  b.floor(0,.008,.64,3.6,1.28,shadow)
  b.box(0,1.47,-1.386,3.5,2.83,.031,'#152b3d')
  for(let d of [-1,1]){
    b.at(n.origin.clone().add(v(d*1.796,0,-.69)),1)
    b.face(0,1.51,0,-1.345*d,2.91,side)
    b.at(n.origin)
    b.box(d*1.737,1.58,.045,.105,3.01,.184,'#738c9f')
    b.box(d*1.703,1.49,.145,.027,2.39,.022,'#d5e3ed')
    b.box(d*1.649,1.45,.056,.024,2.31,.026,col)
  }
  b.box(-.811,1.452,.063,.034,2.355,.051,'#a5b6c5')
  // The colored drop cables converge at the handheld coupler.
  for(let i=0;i<10;i++){
    const y=slotY(i*20),x=-1.57+i*.042
    b.tube([v(x,2.629,.033),v(x,2.588,.152),v(x,2.503,.24),v(-1.52+i*.037,1.88,.235),v(-1.4+i*.03,1.46,.356)],.019,colors[i],8,5)
    if(done){
      const x=-1.55+.024*i
      b.tube([v(-1.42+i*.03,1.24,.39),v(x,1.15,.2),v(x,y,.196),v(-1.31,y,.11)],.016,colors[i],9,5)
      continue
    }
    const bend=Math.sin(2.3*i),radius=.365+.038*i
    const coil=[v(-1.42+i*.03,1.24,.39),v(-1.43+i*.026,.8,.414),v(-1.42+i*.031,.38,.55)]
    for(let k=0;k<=12;k++){
      const a=-1.25+k*.484+i*.033,dx=Math.cos(a)*radius,dz=Math.sin(a)*(.23+.014*i)
      coil.push(v(-1.23+dx+.16*bend,.071+i*.015+.043*Math.sin(a*2+i),.933+dz+.125*bend*dx))
    }
    coil.push(v(-1.701+.022*i,.434,.284),v(-1.541,y,.141),v(-1.31,y,.11))
    b.tube(coil,.0225,colors[i],31,6)
    b.box(-1.304,y,.09,.146,.084,.093,colors[i])
  }
  for(let y of [2.56,1.74,.88]){
    b.box(-1.32,y,.287,.568,.042,.08,'#27394e')
    b.box(-1.32,y,.33,.544,.013,.011,edge)
  }
  b.box(-1.287,1.377,.361,.53,.375,.174,ink)
  b.box(-1.287,1.393,.454,.456,.272,.055,done?mint:'#f3b132')
  b.face(-1.287,1.393,.487,.413,.228,texture('tx'+done,268,134,(c,w,h)=>{
    if(done){rect(c,0,0,w,h,mint);text(c,'OK',134,99,92,ink,'center');return}
    grad(c,0,0,w,h,'#ffcf62','#ffa235');text(c,'TX',24,97,85,ink)
    for(let i of [151,190]){
      c.beginPath();c.moveTo(i,24);c.lineTo(i+43,67);c.lineTo(i,110);c.lineWidth=17;c.lineJoin='round';c.strokeStyle=ink;c.stroke()
    }
  }))
  return b.seal()
}
function plugRow(row,fill){
  return texture('row'+row+fill,800,61,(c,w,h)=>{
    const col=colors[row],k=fill?20:1
    for(let i=0;i<k;i++){
      let x=i*w/k,scale=w/k/40
      c.save();c.translate(x,0);c.scale(scale,1)
      grad(c,0,0,40,h,'#37495d','#182737');rect(c,1,3,38,44,ink)
      grad(c,4,3,32,27,'#f1ffff',col)
      rect(c,5,9,30,22,col);rect(c,8,12,24,12,ink);rect(c,11,14,18,8,col)
      grad(c,12,21,16,27,col,'#0f2037',true);rect(c,2,44,36,6,col)
      rect(c,10,53,20,5,mint);c.restore()
    }
  })
}
export function wired(n,state){
  const b=new Batch().at(n.origin)
  let full=true
  for(let i=0;i<10;i++){
    const bits=state?.[i]||0,y=slotY(i*20),col=colors[i],complete=bits===1048575
    full&&=complete
    if(!bits)continue
    if(complete)b.face((slotX(0)+slotX(19))/2,y-.01,.062,2.219,.166,plugRow(i,true))
    else for(let j=0;j<20;j++)if(bits&(1<<j))b.face(slotX(j),y-.01,.062,.111,.166,plugRow(i,false))
    b.tube([v(-1.311,y,.126),v(-1.235,y-.02,.184),v(-1.082,y-.093,.209),v(-.927,y-.072,.135),v(-.739,y-.054,.073)],.0255,col,8,6)
    b.box(-.94,y-.06,.159,.051,.083,.059,metal)
    b.box(-.745,y-.044,.091,.055,.069,.056,col)
  }
  if(full)b.box(0,3.074,.161,3.4,.034,.016,mint)
  return b.seal()
}
// Fixed-detail aisle interiors are paged in around the camera.
export function segment(l,bay,j,detail){
  const x=l*10,z=-bay*42-6*j,b=new Batch(),color=accents[bay],o=v(x,0,z)
  b.at(o)
  for(let d of [-1,1]){
    b.floor(d*2.5,0,-2,5,6,tile,[[.96,.98,1],[.98,.87,1],[1.08,.97,.84],[.86,1,.96]][bay])
    b.floor(d*2.5,5.4,-2,5,6,grid)
  }
  b.box(0,5.13,-2,10,.29,.249,metal)
  for(let X of [-3.4,2.42,.58]){
    b.box(X,4.93,-2,.47,.18,5.72,metal)
    b.box(X,4.823,-2,.335,.065,5.25,['#efffff','#f9eaff','#fff5d7','#ddfff2'][bay])
  }
  for(let p=0;p<2;p++){
    b.box(.933+p*2.71,.012,-2,.049,.01,6,p?yellow:color)
    b.box(.842+p*2.9,.009,-2,.047,.008,6,metal)
  }
  if(l===0)b.box(-4.99,2.7,-2,.11,5.4,6,metal)
  if(l===lanes-1)b.box(4.99,2.7,-2,.11,5.4,6,metal)
  if(j===-1&&bay===0||j===5&&bay===3){
    let d=bay===0?1:-1
    b.box(0,2.7,-2+2.96*d,10,5.4,.13,'#4f6475')
    for(let i=-2;i<=2;i++){
      b.box(i*2,2.47,-2+2.82*d,1.89,4.7,.14,ink)
      b.box(i*2,2.36,-2+2.73*d,1.76,4.43,.081,metal)
      b.box(i*2-.81,2.3,-2+2.68*d,.05,4.36,.04,color)
    }
  }
  if(j===-1){
    for(let d of [-1,1])b.box(0,.01,-2+d*1.62,10,.009,.051,color)
    return b.seal()
  }
  let span=j===5?3:6,center=1-span/2
  for(let d of [-1,1]){
    b.at(o)
    b.box(4.81*d,2.56,center,.375,5.11,span,'#203546')
    b.box(4.575*d,3.475,center,.16,.073,span,color)
    b.box(4.55*d,.079,center,.21,.073,span,'#deeffa')
    b.at(v(x+4.54*d,0,z),1)
    for(let k=0;k<span;k++){
      const a=.5-k
      b.face(a,1.754,0,.98*d,3.32,k===4?ac:rack)
      if(detail)b.box(a+.488,1.76,.023*d,.032,3.35,.103,edge)
    }
  }
  b.at(o)
  for(let i=0;i<6;i++)b.box(3.2+i*.125,4.07,-2,.068,.076,6,colors[i])
  if(!detail){
    b.box(-1.28,1.58,-.7,3.58,3.16,1.4,metal)
    b.face(-1.28,1.54,.017,3.56,2.96,blankPanel)
    b.box(-1.28,3.1,.015,3.56,.048,.06,color)
  }else{
    for(let i=0;i<8;i++){
      const sx=-3.37-.066*i
      b.tube([v(sx,.192,.11),v(sx,2.41,.13),v(sx,3.36,.1),v(sx-.06,3.84,.04),v(-4.33,4+i*.079,-.02),v(-4.69,4+i*.079,-.02)],.031,colors[i],9,5)
    }
    for(let k=0;k<4;k++)b.box(-3.611,.45+k*.84,.128,.643,.067,.105,metal)
    for(let f=0;f<8;f++){
      const y=3.92+.071*f
      b.tube([v(-2.67+.127*f,3.2,-.29),v(-2.59+.127*f,y-.32,-.137),v(-1.83,y,.07),v(.5,y-.041,.07),v(3.38,y+.013,.07),v(4.09+.07*f,3.51,0)],.033,colors[(f+j+2*bay)%10],11,5)
    }
    for(let X of [-2.88,-1.84,1.64,3.69]){
      b.box(X,4.62,0,.052,1.04,.079,edge);b.box(X,3.844,0,.22,.061,.64,metal)
    }
    for(let i=0;i<8;i++)b.box(3.434,.012,-i*.75,.12,.009,.4,'#c9d7de')
    for(let k=0;k<3;k++)for(let d of [-1,1])b.tube([v(2.22,.021,.5-k*.24),v(2.22+d*.3,.021,.71-k*.24)],.031,'#deedf1',1,4)
  }
  if(j%2===0){
    b.box(2.32,3.35,-.26,2.279,.69,.17,ink)
    b.face(2.32,3.35,-.16,2.25,.68,texture('aisle'+l+'/'+bay,384,112,(c,w,h)=>{
      rect(c,0,0,w,h,ink);text(c,letters[l],23,90,91,color);text(c,regions[bay],123,53,41)
      text(c,'FIBER   HALL',126,89,23,'#b6d6e5');stripes(c,316,16,47,80,color)
    }))
    b.box(2.32,3,-.26,2.23,.045,.102,color)
    for(let d of [-1,1])b.box(2.32+d*.96,3.833,-.26,.048,.33,.073,edge)
  }
  return b.seal()
}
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
export function machine(i,p,active){
  let b=new Batch().at(p),a=active?mint:yellow
  if(i===0){
    b.box(0,0,0,.50,.245,.37,'#ccdae3')
    b.box(0,0,0,.548,.11,.405,ink)
    for(let d of [-1,1])for(let k of [-1,1]){
      b.box(.29*d,.04,.175*k,.26,.066,.096,metal)
      b.box(.438*d,.096,.217*k,.286,.086,.26,ink)
      b.box(.438*d,.139,.217*k,.24,.023,.218,edge)
      b.box(.438*d,.176,.217*k,.357,.02,.053,ink)
      b.box(.438*d,.185,.217*k,.047,.025,.363,ink)
      b.box(.438*d,.035,.217*k,.12,.014,.125,a)
    }
    for(let d of [-1,1]){b.box(0,0,.21*d,.24,.04,.03,a);b.box(.28*d,0,0,.02,.04,.16,a)}
    b.box(0,-.21,0,.17,.19,.128,metal)
    b.box(0,-.21,.065,.09,.077,.024,a)
  }else{
    b.box(0,0,0,.74,.47,.68,'#ff9839')
    b.box(0,.223,0,.76,.106,.74,metal)
    b.box(0,.414,0,.55,.29,.54,edge)
    b.box(0,.46,0,.56,.06,.56,ink)
    for(let k=-2;k<=2;k++)b.box(k*.076,.46,.281,.042,.04,.015,a)
    b.box(0,.601,0,.32,.066,.29,ink)
    for(let k=-2;k<=2;k++)b.box(k*.06,.688,0,.029,.116,.029,colors[k+2])
    for(let d of [-1,1]){
      b.box(0,.05,d*.35,.61,.126,.046,ink);b.box(0,.06,d*.383,.39,.046,.022,a)
      for(let k of [-1,1])b.box(.34*d,-.177,k*.21,.148,.264,.247,ink)
    }
  }
  return b.seal()
}
