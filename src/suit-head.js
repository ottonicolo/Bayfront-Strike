import {Vector3} from 'three'
import {SuitPart,cloth,panel,weave,patch,strap,rubber,pip,skin,portrait,hair,carbon,nickel,steel,amber,white,tone,thread,fold} from './suit-geometry.js'
import {scalp} from './suit-hair.js'
export {makeHaircut,makeBun,haircutId} from './suit-hair.js'

const nose=(x,y)=>Math.exp(-x*x-y*y)
const sides=[-1,1]
const foam=tone(0x3d4648),curled=tone(0xa5998f,8,.05,.716),nape=tone(0xf9f6f3,13,.017,.731)
const rescue=tone(0xe66d2b,0,.047,.695),hazmat=tone(0xf47632,11,.037,.698),tape=tone(0xe5e4d3,0,.281,.412)
const sandy=tone(0xdec58f,4),khaki=tone(0xbaa276,4),clay=tone(0x9e8863,4)
const coast=tone(0xe0e6dc,0,.15,.383),flight=tone(0xb2bdbc,0,.39,.342)
const cockpit=tone(0x111923,9,.251,.148)
function pinna(q,s){
  const count=q.high?15:8
  const layers=q.high?[[-10,11,23,.65],[-2,17,30,.84],[4,18,31,.96],[8,16,28,1.1],[9,13,24,1.07],[5,10,19,.77],[.8,7,14,.5],[.4,3,6,.45]]:
    [[-10,11,22,.7],[0,17,30,.94],[8,15,28,1.07],[6,10,20,.84],[.6,5,13,.51]]
  for(let i=0;i<layers.length;i++){
    const [d,w,h,light]=layers[i],pts=[]
    for(let j=0;j<count;j++){
      const a=s*2*Math.PI*j/count,y=Math.sin(a)*h,u=w*Math.cos(a)*(1+y*.006)+y*.076
      const z=d+.0032*y*y
      pts.push(new Vector3((95+.76*u+.65*z)*s,y-23,-6+.65*u-.76*z))
    }
    q.grid(skin,pts,light,i!==0)
    if(i===layers.length-1)q.face(skin,pts.reverse(),.42)
  }
}
function skull(q,style){
  if(q.far){
    q.loft(portrait,[[-123,70,85,-42],[-89,144,153,-17],[-61,171,179,-4],[-21,190,201,6],
      [5,186,194,8],[40,188,207,5],[77,180,198,9],[122,134,151,14]],12,.88,(p,t,i,u,v)=>{
      p.blend=Math.max(0,Math.min(1,(v-.29)*2.7,(p.y+123)*.08,(103-p.y)*.08))
    })
    if(style)q.loft(hair,[[-32,188,128,42],[58,205,191,16],[137,163,165]],8)
    return
  }
  const sections=[
    [-126,55,79,-47,.83],[-117,92,122,-31,.86],[-105,119,140,-27,.88],[-95,137,153,-20,.885],
    [-83,153,163,-15,.904],[-75,157,167,-12,.934],[-70,162,169,-11,.936],[-64,166,173,-8,.95],
    [-55,173,181,-3,.954],[-50,177,184,0,.96],[-46,179,187,1,.978],[-39,183,192,3,.986],
    [-30,188,197,4,.999],[-21,190,201,6,1],[-12,189,199,7,.981],[-5,186,195,8,.949],
    [1,185,194,9,.948],[8,185,197,8,.94],[16,186,203,6,.985],[24,186,206,4,.999],
    [38,187,207,5,1],[60,184,201,7,1],[84,178,195,10,.99],[108,144,168,13,.95],
    [125,112,129,14,.92],[140,48,63,14,.92]
  ]
  const rings=q.high?sections:sections.filter((_,i)=>[0,2,4,6,8,10,11,13,16,18,20,22,24,25].includes(i))
  const start=q.tex.length
  q.loft(portrait,rings.map(([y,w,d,z,light])=>[y,w,d,z,0,light]),q.high?52:24,.81,(p,t,i)=>{
    const [,w,d,z]=rings[i],angle=t-.49*Math.sin(t),v=Math.cos(angle)
    p.x=w*.5*Math.sin(angle)
    p.z=z-d*.5*Math.sign(v)*Math.abs(v)**.708
    p.blend=0
    if(v<.09)return
    const x=Math.abs(p.x),y=p.y
    const smile=y+73-7*(x/34)**2
    const lip=2.2*nose(x/33,smile/11)+2*nose(x/24,(smile+6)/4)-1.7*nose((x-32)/6,smile/6)
    const bridge=nose(x/15,(y+20)/31)
    const tip=nose(x/15,(y+42)/11)
    const wing=3*nose((x-12)/6,(y+44)/6)-1.8*nose((x-11)/4,(y+49)/3)
    const brow=nose((x-37)/27,(y-29)/14),socket=nose((x-36)/28,(y-1)/19)
    const globe=nose((x-35)/21,y/15),cheek=nose((x-52)/28,(y+33)/22)
    p.z+=-7*bridge-12*tip-wing-lip-4*brow-6*cheek+2.8*socket-5.4*globe
    p.shade=.858+.142*v-.061*socket+.052*globe
    const temple=(86-13*nose(0,(y-11)/12)-x)/16
    p.blend=Math.max(0,Math.min(1,(v-.27)*3.5,(y+123)*.077,(101-y)*.098,temple))
  })
  for(let i=start;i<q.tex.length;i+=4){
    const x=Math.abs(q.tex[i]),y=q.tex[i+1]
    q.tex[i]-=Math.sign(q.tex[i])*.96*nose((x-29)/8,y/17)
    q.tex[i+1]=y*(1-.088*nose((x-36)/30,y/22))
  }
  if(style)q.loft(hair,[[11,193,119,51],[63,196,181,20],[91,193,204,11],[125,152,163,12],[145,91,118,15],[152,29,40,17]],q.size,.82,(p,t,i,u,v)=>{
    p.y+=i===0?-45*Math.pow(1-v*.41,1.56)+49*Math.max(v,0)+8*Math.sin(7*t):i<3?18*Math.cos(2*t)+7*u:0
  })
  q.loft(nape,[[-88,112,71,43],[-72,138,79,47],[-49,158,94,50],[-37,164,103,51],[5,174,119,52]],q.size,.913,(p,t,i,u,v)=>{
    p.y+=Math.sin(7*t)*2.9+u*u*23
  })
  if(q.high&&style&&style!==2&&style!==6)for(let j=-6;j<=6;j++){
    const u=j/6,x=75*u,z=1-u*u
    const end=-76+19*u*u+Math.sin(j*3.19)*5
    q.pipe(j%3?nape:curled,[[x,-3,65+42*z,4],[x+5,-37,63+38*z,3.6],[x*.94+3,-49+8*u*u,59+36*z,3.4],[x*.83,end,52+29*z,.88]],4,4)
  }
  for(const s of sides){
    if(!style||style===1||style===4)pinna(q,s)
    else q.oval(skin,92*s,-19,13,25,64,39,6)
    if(style)q.pipe(hair,[[87*s,56,-12,14],[90*s,26,-18,11],[88*s,4,-24,7],[85*s,-26,-28,1]],7,q.high?8:5)
  }
  if(q.high&&(style===1||style===4)){
    for(const s of sides){
      q.pipe(hair,[[86*s,64,31,23],[83*s,33,51,23],[82*s,0,67,19],[64*s,-55,61,17],[45*s,-92,50,9]],18,10)
    }
    q.oval(hair,0,-7,79,148,147,86,14)
  }
}

function ear(q,s,small=false){
  const x=(small?100:111)*s
  q.oval(rubber,x,-11,6,small?29:45,106,86)
  q.pouch(weave,x+s*13,-9,2,32,91,72)
  q.block(carbon,x+s*29,-9,7,13,64,53)
  q.block(patch,x+s*36,-2,6,4,17,43)
  if(q.high){
    q.pipe(nickel,[[x,-8,-28],[x+14*s,28,-34],[x+13*s,77,-10],[x+14*s,24,36],[x+8*s,4,39]],3.8)
    for(let i=0;i<3;i++)q.block(steel,x+s*37,-21+5*i,9,5,2,32)
  }
}
function microphone(q){
  const x=-133
  q.pipe(carbon,[[x,-14,-11],[x,-52,-28],[-119,-66,-77],[-94,-72,-113],[-56,-77,-127]],4,6)
  q.oval(foam,-50,-77,-128,33,21,19,8)
}
function crest(q,k){
  const height=k===3?192:k===7?179:k===5?190:188
  q.loft(rubber,[[35,252,273,8],[63,257,286,3],[128,234,250,17]],q.size,.817,(p,t,i,u,v)=>{
    if(i<2)p.y+=24*v-14*u*u
  })
  q.loft(k===7?coast:k===5?flight:panel,[[49,253,280,11],[68,269,287,9],[122,251,265,11],[height-26,194,202,14],[height-8,133,138,16],[height,69,68,16]],q.size,.788,(p,t,i,u,v)=>{
    if(i<2)p.y+=26*v-22*u*u
  })
  q.pouch(weave,0,99,146,137,74,25)
  q.block(patch,0,108,160,104,15,7)
  q.block(pip,0,90,161,82,6,5)
  if(q.high){
    q.stitch(thread,[[-52,127,161],[52,127,161]])
    q.stitch(thread,[[-52,76,161],[52,76,161]])
    for(const s of sides){
      q.strap(strap,[[s*79,69,130],[s*71,114,124],[s*53,166,85],[s*43,187,19]],17)
      for(let j=0;j<3;j++)q.block(rubber,s*(83+j*13),79,121-j*9,7,24,11,0,38*s)
      for(const y of [83,113])q.pipe(nickel,[[s*58,y,155],[s*58,y,163]],4,7)
    }
  }
  for(const s of sides){
    q.block(foam,123*s,71,-3,21,23,149,7)
    if(q.detail)q.block(pip,135*s,75,-3,5,5,111,7)
    if(q.high){
      for(let i=0;i<5;i++)q.block(carbon,133*s,74,-49+24*i,6,11,13,7)
      q.pipe(weave,[[131*s,30,13],[136*s,64,16],[131*s,104,11],[109*s,141,9],[72*s,177,11],[49*s,183,11]],5)
      for(let l=0;l<3;l++)q.block(rubber,(52+l*12)*s,165-l*6,-62,6,5,27,23,0,-30*s)
    }
  }
}
export const shieldLine=(a,bottom)=>[143*Math.sin(a),bottom?-129+24*a*a:66-14*a*a,-165*Math.cos(a)]
function shield(q){
  const path=Array.from({length:q.high?31:15},(_,i)=>1.36*(i/(q.high?15:7)-1))
  q.pipe(steel,path.map(a=>shieldLine(a,false)),6.1,7)
  q.pipe(rubber,path.map(a=>shieldLine(a,true)),2.4,5)
  q.pouch(carbon,0,114,-122,88,83,31)
  q.block(panel,0,117,-142,68,62,12,7)
  q.block(patch,0,106,-151,55,11,8,7)
  q.block(pip,0,118,-151,38,6,8,7)
  for(const s of sides){
    q.pipe(carbon,[shieldLine(s*1.36,true),shieldLine(s*1.36,false)],3,6)
    q.pipe(steel,[[s*139,54,-37],[s*140,63,-21],[s*135,65,-3]],13)
    q.pipe(carbon,[[s*126,61,-23],[s*149,61,-23]],16,10)
    if(q.high){
      q.pipe(nickel,[[s*148,61,-23],[s*153,61,-23]],8,8)
      q.pipe(steel,[[s*44,68,-146],[s*43,118,-129],[s*41,157,-90],[s*39,185,-46],[s*35,193,6]],3)
      for(const y of [81,148])q.pipe(nickel,[[s*34,y,-131],[s*34,y,-143]],4,8)
    }
  }
}
function breather(q){
  const shape=(p,t,i,u,v)=>{
    const f=Math.abs(u)
    p.y+=i===0?42*(1-f)**4:9*f
    p.z+=13*(1-v)
  }
  q.loft(rubber,[[-59,218,140,-85],[-17,247,140,-81],[31,251,136,-81],[69,214,116,-86],[87,158,89,-83]],q.size,.764,shape)
  q.loft(cockpit,[[-51,201,127,-95],[-22,235,145,-90],[17,244,140,-89],[59,213,117,-93],[79,155,79,-91]],q.size,.784,shape)
  q.pouch(carbon,0,106,-126,63,58,32)
  q.block(steel,0,112,-144,41,26,8,12)
  q.block(patch,0,111,-149,27,11,5,12)
  q.loft(steel,[[-143,79,97,-48],[-113,117,117,-71],[-72,147,105,-87],[-47,103,87,-90],[-24,63,52,-107]],q.size,.662)
  q.pipe(rubber,[[0,-91,-114],[0,-91,-161]],32,q.tiny)
  q.pipe(nickel,[[0,-91,-151],[0,-91,-165]],26,q.tiny)
  for(const s of sides){
    q.block(carbon,s*54,-83,-123,18,53,46,22,32*s)
    q.pipe(strap,[[s*52,-97,-116],[s*87,-85,-88],[s*112,-59,-38]],12)
    q.block(flight,s*89,-79,-86,21,28,26,21,49*s)
    if(q.high){
      for(let j=0;j<3;j++)q.block(carbon,s*29,-63-j*6,-143,13,2.9,11,17,15*s)
      q.pipe(pip,[[s*16,78,-128],[s*48,77,-122],[s*73,69,-104]],3.7)
    }
  }
  if(q.far)return
  q.strap(carbon,[[0,192,61],[0,196,-4],[0,181,-62],[0,151,-108],[0,97,-133]],35)
  const curve=t=>[111*(1-Math.cos(t*.5*Math.PI)),-95-79*Math.sin(Math.PI*t),-161-41*Math.sin(Math.PI*t)+118*t*t]
  q.pipe(rubber,Array.from({length:19},(_,i)=>curve(i/18)),20,q.tiny)
  if(q.high)for(let j=0;j<27;j++)q.pipe(j===1||j===24?nickel:foam,[curve(j/27),curve((j+.52)/27)],22,9)
}
function cap(q,style){
  const snow=style===4
  q.loft(snow?cloth:weave,[[39,207,223,9],[64,227,244,9],[107,215,229,11],[144,176,184,13],[165,112,132,17],[178,45,68,21]],q.size,.883,(p,t,i,u,v)=>{
    p.y+=i<2?23*v:5*u
  })
  if(snow){
    q.loft(folded,[[17,221,238,11],[29,238,255,8],[79,235,254,9],[94,216,238,10]],q.size,.87,(p,t,i,u,v)=>{p.y+=20*v+(i<2?16:0)*Math.max(0,v)})
    q.block(weave,0,90,-122,73,34,7)
    q.block(patch,0,90,-127,59,12,5)
    q.block(pip,0,92,139,102,8,5,-7)
    if(q.high)for(let i=0;i<54;i++){
      const a=i*Math.PI/27,u=Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.87),v=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.87)
      const lift=16*Math.max(0,v)
      q.pipe(fold,[[118*u,27+20*v+lift,8-126*v],[119*u,42+20*v+.75*lift,8-127*v],[117*u,80+20*v,9-127*v],[110*u,90+20*v,9-121*v]],2.9,5)
    }
  }else{
    q.loft(panel,[[60,174,107,-116],[66,193,108,-119],[73,184,110,-115]],q.size,.641,(p,t,i,u,v)=>{p.y-=u*u*12+6*v})
    q.block(patch,0,94,-107,70,35,8,20)
    q.block(weave,0,97,-112,53,20,7,20)
    q.block(pip,0,100,-117,28,7,2,20)
    q.block(weave,0,51,124,137,41,12,-6)
    q.block(patch,0,53,133,92,16,5)
    if(q.high){
      q.pipe(steel,[[0,180,11],[0,174,-2],[0,160,-56],[0,117,-99]],2.5)
      q.pipe(foam,[[-121,28,17],[-120,96,16],[-87,144,21],[-50,171,22],[0,181,21],[50,171,22],[87,144,21],[120,96,16],[121,28,17]],11,9)
      q.stitch(thread,[[-44,81,-114],[44,81,-114]])
    }
  }
}
const folded=tone(0xeff2e8,1,.01,.84)
function wrap(q,color,height,width,depth,tilt,fall){
  const count=q.high?30:q.far?8:14
  const hem=q.high?[[22,-17,.76],[22,-3,.87],[19,1,1],[-9,2,.95],[-19,4,1],[-22,2,.83],[-22,-17,.66]]:
    [[22,-17,.96],[19,1,1],[-21,2,.94],[-22,-17,.7]]
  const first=q.p.length/3
  for(let i=0;i<count;i++){
    const a=i/count*Math.PI*2,u=Math.sin(a),v=Math.cos(a)
    const y=height+u*tilt-(1-v)*fall+3.8*Math.sin(3*a+height)
    const r=1.8*Math.sin(5*a+height)
    const points=hem.map(([h,d,shade])=>{
      const offset=r+d-.014*Math.max(0,y+h-103)**2
      const p=new Vector3((width+offset)*u,y+h,11-(depth+offset)*v)
      p.shade=shade
      return p
    })
    q.grid(color,points,1,i>0)
  }
  const end=q.p.length/3-hem.length
  for(let i=0;i<hem.length;i++){
    const j=(i+1)%hem.length
    q.ids.push(end+i,first+i,first+j,end+i,first+j,end+j)
  }
}
function hood(q,wrapped){
  const drape=wrapped?khaki:hazmat
  q.loft(drape,[[-175,265,237,11],[-136,281,261,24],[-109,259,230,36],[-71,244,223,39],[-17,246,241,38],[48,251,251,26],[78,244,233,12],[104,230,229,16],[143,187,201,13],[166,134,157,17],[178,72,81,19]],q.size,.87,(p,t,i,u,v)=>{
    if(i>=6)p.z-=19*Math.max(0,v)
    else if(i>=1)p.z+=14*Math.max(0,v)
    const r=Math.sin(t*7+i*.67)
    p.x+=3*r*u
    p.z-=4*v*r
    if(wrapped&&i>=6){
      p.x*=.9
      p.z=13+(p.z-13)*.9
    }
    p.y+=(i>8?2:7)*r
    p.shade=.962+.066*r
  })
  for(const s of sides){
    const path=[[0,72,-118,16],[s*35,69,-112,17],[s*63,57,-99,19],[s*85,35,-76,19],[s*94,-4,-63,18],[s*94,-51,-53,20],[s*87,-97,-55,27],[s*53,-137,-77,33]]
    q.pipe(wrapped?sandy:rescue,path,21,q.tiny)
    if(q.high)q.pipe(wrapped?clay:amber,path.map(([x,y,z])=>[x,y,z-16]),2.1)
  }
  if(wrapped){
    for(let i=0;i<4;i++){
      const y=-153+i*32,w=256-15*i,d=257-7*i
      q.loft([clay,khaki,sandy,khaki][i],[[y-31,w-19,d-22,-13],[y-22,w,d,-13],[y-4,w+5,d,-15],[y+18,w-3,d-9,-15]],q.size,.79,(p,t,j,u,v)=>{
        p.y+=u*(i%2?-17:16)+7*Math.sin(3*t+i)-Math.max(0,v)*(8-i*1.7)
        if(i===3)p.y+=11*Math.max(v,0)**3
        p.z-=(4+3*Math.sin(4*t+i))*Math.max(0,v)
      })
    }
    wrap(q,khaki,82,133,149,-19,23)
    wrap(q,sandy,96,138,153,13,18)
    wrap(q,clay,123,130,143,-9,16)
    wrap(q,khaki,146,124,139,8,12)
    for(const s of sides){
      if(q.high)for(let j=0;j<4;j++)q.pipe(clay,[[s*(86-j*6),-143,-102],[s*(77-j*6),-166,-119],[s*(93-j*6),-190+6*j,-125]],1.85,4)
    }
    q.pipe(khaki,[[-89,59,101,15],[-100,5,116,21],[-119,-74,75,27],[-133,-154,71,21],[-124,-207,91,11]],21,q.tiny)
    q.block(pip,-103,-69,101,9,56,27,0,32,-21)
  }else{
    q.loft(rescue,[[-178,256,264,-11],[-154,289,278,-9],[-123,251,246,-12],[-109,207,214,-7]],q.size,.778,(p,t,i,u,v)=>{
      p.y+=7*Math.sin(5*t+i*.3)
      p.shade=.97+.14*Math.sin(7*t+i*.65)
    })
    for(const s of sides){
      q.pipe(carbon,[[s*65,-105,-72],[s*65,-105,-93]],11)
      if(q.high){
        q.pipe(rubber,[[s*61,-106,-91],[s*73,-126,-134],[s*99,-159,-151],[s*106,-187,-153]],3.5)
        q.pipe(carbon,[[s*103,-177,-149],[s*109,-191,-154]],7)
        q.pipe(weave,[[s*94,117,51],[s*119,64,39],[s*124,14,41],[s*120,-29,43],[s*129,-88,48],[s*131,-128,34]],2.3)
      }
    }
    q.block(pip,0,34,157,93,10,11,-4)
  }
  q.block(weave,0,-29,159,124,42,12,-3)
  q.block(patch,0,-27,167,101,20,7,-4)
  q.block(pip,0,-41,168,71,5,5)
}
function coastHelmet(q){
  q.loft(coast,[[67,253,296,3],[82,274,303,6],[93,251,284,11]],q.size,.71,(p,t,i,u,v)=>{p.y-=20*u*u})
  q.strap(rescue,[[0,81,-145],[0,117,-125],[0,154,-93],[0,175,-54],[0,184,6],[0,174,73],[0,138,116],[0,95,145]],43)
  for(const s of sides){
    q.block(rescue,s*65,112,-111,54,27,11,17,-s*28)
    q.oval(rescue,s*141,-5,13,38,84,71)
    q.block(weave,s*161,0,11,6,42,51)
    q.block(patch,s*165,2,9,3,15,42)
  }
  q.block(steel,0,93,-141,31,24,12,13)
  q.block(pip,0,100,-149,19,6,8,13)
  q.pipe(carbon,[[128,93,33],[127,97,-95]],23,q.tiny)
  q.pipe(steel,[[127,97,-74],[127,99,-109]],27,q.tiny)
  q.pipe(rubber,[[127,99,-107],[127,99,-113]],24,q.tiny)
  q.pipe(tape,[[127,99,-112],[127,99,-116]],17,q.tiny)
  if(q.high){
    for(let j=0;j<6;j++)q.pipe(foam,[[128,96,-68+j*12],[128,96,-64+j*12]],24,8)
    q.pipe(white,[[127,99,-115],[127,99,-119]],10,9)
    for(const s of sides)q.pipe(carbon,[[s*59,163,-16],[s*67,167,-28]],8,7)
  }
}
export function makeHead(quality,style){
  const q=new SuitPart(quality)
  skull(q,style)
  if(!style){
    scalp(q)
    return q.finish()
  }
  if(style===1||style===4)cap(q,style)
  else if(style===2||style===6)hood(q,style===6)
  else crest(q,style)
  if(style===3)shield(q)
  if(style===5)breather(q)
  if(style===7)coastHelmet(q)
  if(![2,4,6].includes(style)&&q.detail){
    for(const s of sides)ear(q,s,style===1)
    if(style!==3&&style!==5)microphone(q)
    if(style!==1)for(const s of sides){
      q.pipe(weave,[[s*99,-25,-19],[s*96,-57,-26],[s*78,-92,-44],[s*55,-118,-50],[s*23,-128,-64],[0,-129,-68]],8,q.high?8:4)
      q.block(rubber,s*89,-71,-34,21,26,20,15,0,-22*s)
      if(q.high){
        q.block(steel,s*91,-71,-45,15,7,5,15,0,-22*s)
        q.pipe(strap,[[s*107,-24,16],[s*91,-73,1],[s*76,-91,-29],[s*69,-104,-45]],6)
      }
    }
  }
  return q.finish()
}
