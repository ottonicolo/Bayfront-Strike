import {rooms as seminarRooms} from './bay-plan.js'

const steel=0x63696e,charcoal=0x262932,graphite=0x41434a,orange=0xd3543a,black=0x16191f
const sides=[-1,1]
const slope=z=>-.96+.096*Math.max(0,Math.min(10,z-2.5))
const floorChair=0x252a33
const digits=['abcdef','bc','abgde','abgcd','fbgc','afgcd','afgcde','abc','abcdefg','abcdfg']
function digit(room,d,x,y,z,size,tint,layer='ink'){
  for(const segment of digits[d]){
    const k='abcdefg'.indexOf(segment)
    const i=[0,1,1,0,-1,-1,0][k],j=[2,1,-1,-2,-1,1,0][k]
    room.box(layer,x+i*size,y+j*size,z,(i?.32:1.79)*size,(i?1.78:.32)*size,.002,tint,'F')
  }
}

function plate(room,mat,x,y,z,width,height,thickness,radius,color,angle=0,edge=color,bow=0){
  const u=width*.5,v=height*.5,a=u-radius,b=v-radius
  const c=Math.cos(angle),s=Math.sin(angle),layer=room.zone.layer(mat)
  const here=room.at(x,y,z)
  const out=room.at(x,y-s,z+c).sub(here)
  const upholstery=mat==='fabric',soft=upholstery||mat==='chair'
  const curvature=upholstery?.23:soft?.12:.035
  const contour=[],rim=[],p=[],q=[]
  for(const [k,l,phase] of [[1,-1,-2],[1,1,0],[-1,1,2],[-1,-1,4]]){
    for(let j=0;j<=2;j++){
      const t=(phase+j)*Math.PI*.25,nx=Math.cos(t),ny=Math.sin(t)
      const i=k*a+radius*nx,r=l*b+radius*ny
      const mid=room.at(x+i,y+r*c,z+r*s).addScaledVector(out,-bow*(i/u)**2)
      contour.push(room.at(x+nx,y+ny*c,z+ny*s).sub(here))
      rim.push(upholstery?.83+.14*r/v:soft?.91+.072*r/v:.985)
      p.push(mid.clone().addScaledVector(out,thickness*.5))
      q.push(mid.addScaledVector(out,-thickness*.5))
    }
  }
  const adjust=(i,side,scale)=>{
    const n=contour[i].clone()
    if(side)n.multiplyScalar(curvature).addScaledVector(out,side).normalize()
    return [n,scale]
  }
  const shade=(...vertices)=>{
    for(let i=0;i<4;i++){
      const [n,k]=vertices[i],offset=layer.n.length-12+i*3
      n.toArray(layer.n,offset)
      for(let j=offset;j<offset+3;j++)layer.colors[j]=Math.min(1,layer.colors[j]*k)
    }
  }
  for(let i=0;i<12;i++){
    const j=(i+1)%12
    layer.face(q[i],q[j],p[j],p[i],edge)
    const aa=adjust(i,0,rim[i]),bb=adjust(j,0,rim[j])
    shade(aa,bb,bb,aa)
  }
  const centre=thickness*.5+(upholstery?.007:0)
  const front=here.clone().addScaledVector(out,centre),back=here.clone().addScaledVector(out,-centre)
  const bright=upholstery?1.14:soft?1.045:1
  for(let i=0;i<12;i+=2){
    const j=i+1,k=(i+2)%12
    if(!upholstery||angle<0){
      layer.face(front,p[i],p[j],p[k],color)
      shade([out,bright],adjust(i,1,rim[i]),adjust(j,1,rim[j]),adjust(k,1,rim[k]))
    }
    layer.face(back,q[k],q[j],q[i],color)
    shade([out.clone().negate(),bright],adjust(k,-1,rim[k]),adjust(j,-1,rim[j]),adjust(i,-1,rim[i]))
  }
}

function rod(room,mat,a,b,r,color,n=6){
  const p=room.at(...a),q=room.at(...b),d=q.clone().sub(p).normalize()
  const t=p.clone().set(0,Math.abs(d.y)<.9?1:0,Math.abs(d.y)<.9?0:1)
  const u=d.clone().cross(t).normalize().multiplyScalar(r),v=d.clone().cross(u)
  const layer=room.zone.layer(mat)
  let l=p.clone().add(u),h=q.clone().add(u)
  for(let j=1;j<=n;j++){
    const angle=Math.PI*2*j/n
    const d=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle))
    const low=p.clone().add(d),high=q.clone().add(d)
    layer.face(l,low,high,h,color)
    l=low;h=high
  }
}

function edgeLight(room,x,y,z,w,h,d){
  room.box('fixture',x,y,z,w,h,d,0x9a968c,'RLFB')
  room.box('glow',x,y-h*.5,z,w-.033,.008,d-.033,0xfff9e6,'D')
}

function screen(room,w,height,type){
  const lecture=type==='UG06',compact=type==='UG13',glass=type==='UG12'||compact
  const x=w*.5
  const board=lecture?5.85:glass?w-4.56:type==='109'?3.742:type==='110'?6.695:5.68
  const low=lecture?-.15:.87
  const boardHeight=lecture?2.5:1.22
  const middle=low+boardHeight*.5
  if(type==='105'){
    room.box('fixture',x,1.166,.054,5.784,2.326,.106,0xb1b5a9,'FRLT')
    for(let i=-1;i<=1;i++){
      room.box('plastic',x+i*1.897,1.172,.121,1.881,2.257,.017,0xd3d9cd,'F')
      room.box('steel',x+i*1.897,.037,.139,1.893,.063,.037,0x979286,'FT')
    }
  }else{
    room.box('fixture',x,middle,.062,board+.075,boardHeight+.073,.122,0x737678,'FRLT')
    room.box('plastic',x,middle,.128,board,boardHeight,.017,0xe6e4dc,'F')
    room.box('wood',x,low+boardHeight-.046,.144,board,.095,.028,0xb39269,'FD')
    room.box('fixture',x,low-.028,.16,board+.075,.057,.118,0x727578,'FRLT')
    for(const [i,color] of [0x2f4c7b,0x982629,0x161922].entries())room.box('plastic',x-board*.5+.16+.14*i,low+.014,.19,.119,.023,.019,color)
    room.box('plastic',x+board*.5-.21,low+.029,.181,.15,.052,.05,0x505460)
  }
  const pw=lecture?4.83:compact?2.031:3.00,ph=pw*.579
  const top=Math.min(height-.54,lecture?3.27:compact?2.84:3.05)
  const sy=top-ph*.5
  room.box('case',x,sy,.235,pw+.105,ph+.097,.035,0x25272b)
  room.box('fixture',x,top+.083,.226,pw+.34,.143,.19,0xcac9bd)
  room.box('fixture',x,top-ph-.052,.226,pw+.212,.045,.097,0x25282f)
  const title=type==='105'||type==='110'?'ink':type==='107'||type==='UG12'?'poster':'screen'
  const pt=(u,v)=>room.at(x+u*pw,sy+v*ph,.256)
  const inset=title==='poster'?.069:0
  const surface=room.zone.layer(title)
  surface.face(pt(-.5,-.5),pt(.5,-.5),pt(.5,.5),pt(-.5,.5),0xf5f9fc,[0,inset,1,inset,1,1-inset,0,1-inset])
  if(title==='ink'){
    const tint=[.547,.725,.803,.274,.528,.712,.294,.578,.847,.507,.764,.986]
    for(let j=0;j<tint.length;j++)surface.colors[surface.colors.length-12+j]=tint[j]
    profile(room,x,sy+.188,.267,4.55,1)
  }
}

function clock(room,x,y,z){
  const center=room.at(x,y,z)
  const bezel=room.zone.layer('plastic')
  const ring=(r,h,a)=>room.at(x+Math.cos(a)*r,y+Math.sin(a)*r,z+h)
  for(let j=0;j<32;j++){
    const a=Math.PI*j/16,b=Math.PI*(j+1)/16
    bezel.face(ring(.177,-.03,a),ring(.177,-.03,b),ring(.177,0,b),ring(.177,0,a),graphite)
    bezel.face(ring(.177,0,a),ring(.177,0,b),ring(.154,0,b),ring(.154,0,a),0x6e6963)
  }
  for(let j=0;j<16;j++){
    const a=Math.PI*j/8
    bezel.face(center,ring(.154,0,a),ring(.154,0,a+Math.PI/16),ring(.154,0,a+Math.PI/8),0xf2ecdc)
  }
  for(let j=0;j<12;j++){
    const a=Math.PI*j/6
    room.box('plastic',x+.135*Math.sin(a),y+.135*Math.cos(a),z+.003,.011,.013,.004,0x333433,'F')
  }
  for(const [a,r] of [[-.71,.082],[1.014,.123]])rod(room,'plastic',[x,y,z+.012],[x+Math.sin(a)*r,y+Math.cos(a)*r,z+.012],.007,0x303135)
}

function projector(room,w,h,d,lecture){
  const x=w*.5,z=d*(lecture?.54:.48),y=h-(lecture?.57:.83)
  rod(room,'steel',[x,y,z],[x,h,z],.03,charcoal,8)
  room.box('fixture',x,y+.126,z,.258,.077,.212,0x3f4248)
  room.box('fixture',x,y,z,.45,.173,.348,0xdbdad3)
  room.box('plastic',x,y-.073,z,.434,.045,.327,0xc7c8bf)
  for(const i of sides){
    for(let j=0;j<8;j++)room.box('steel',x+i*.226,y-.004,z-.1+j*.025,.006,.086,.012,steel,'RL')
    room.box('steel',x+i*.106,y+.091,z,.03,.112,.18,0x959695)
  }
  room.box('plastic',x-.088,y,z-.176,.18,.122,.022,0x262832)
  room.box('ink',x-.088,y,z-.19,.094,.084,.017,0x9bcdeb)
  for(let i=0;i<5;i++)room.box('plastic',x+.057+i*.029,y,z-.175,.013,.083,.004,0x8a8c87,'B')
  const vx=x+(lecture?1.89:.99),vz=d-.464
  room.post('fixture',vx,h-.166,vz,.032,.33,steel,8)
  room.post('fixture',vx,h-.329,vz,.105,.083,0xece9d8,12)
  room.post('plastic',vx,h-.418,vz,.068,.11,0x2c3139,12,.089)
  room.box('ink',vx,h-.404,vz-.071,.066,.048,.015,0x3a536c)
}

function profile(room,x,y,z,size,view){
  const sheet=room.zone.layer('ink')
  const at=(u,v)=>room.at(x+size*u,y+size*v,z)
  for(let j=0;j<8;j++){
    const a=Math.PI*j/4
    const ring=t=>at(.016*Math.cos(a-t),.016*Math.sin(a-t))
    sheet.face(at(0,0),ring(0),ring(Math.PI/8),ring(Math.PI/4),0xd8e6ee)
  }
  sheet.face(at(.023,-.035),at(-.023,-.035),at(-.013,-.02),at(.013,-.02),0xd8e6ee)
  const mark=(u,v,d,w,h,tint)=>room.box('ink',x+size*u,y+size*v,z+d*view,w*size,h*size,.002,tint,view>0?'F':'B')
  mark(0,-.054,.004,.093,.006,0xb8d1df)
  mark(0,-.078,.004,.141,.016,0xb8d1df)
  mark(0,-.078,.008,.138,.012,0x254e6d)
  for(let j=0;j<6;j++)mark(view*(-.052+j*.007),-.078,.011,.003,.003,0xe9f3f2)
}

function lectern(room,x,floor,z,lecture){
  const front=floor+.971
  const box=(m,u,v,h,w,d,t,c,mask)=>room.box(m,x+u,floor+h,z+v,w,t,d,c,mask)
  const led=(u,v,h,w,t,c)=>box('ink',u,v,h,w,.003,t,c,'B')
  box('case',0,0,.465,.836,.561,.928,0x232326)
  box('case',0,.28,.41,.788,.019,.71,0x2f2e30,'F')
  box('steel',0,0,.035,.902,.604,.066,black)
  box('steel',0,-.292,.461,.779,.027,.847,0x12141c)
  for(let j=0;j<5;j++){
    const k=.274+j*.113
    box('fixture',0,-.31,k,.755,.021,.101,j%2?0x26252c:0x161919,'FBLR')
    box('steel',-.084,-.326,k,.31,.021,.014,steel,'FBTL')
    led(.272,-.329,k,.014,.014,j===1?0x91d787:0x4380b9)
  }
  for(const i of sides)box('steel',i*.393,-.302,.482,.025,.029,.887,graphite)
  plate(room,'desk',x,front,z,1.54,.766,.053,.052,orange,-Math.PI*.5,0xb53925)
  plate(room,'plastic',x-.029,front-.141,z-.364,.784,.326,.042,.031,0x24272e,-Math.PI*.5)
  box('plastic',-.035,-.397,.859,.451,.156,.023,0x141820)
  for(let j=0;j<5;j++)for(let k=0;k<16;k++){
    if(j===0&&k>3&&k<9)continue
    box('plastic',-.244+.027*k+(j===0&&k===3?.067:0),-.451+j*.027,.879,j===0&&k===3?.156:.023,.023,.017,0x353940,'TLRF')
  }
  box('plastic',-.252,.15,1.026,.244,.172,.037,graphite)
  box('plastic',-.252,.182,1.181,.066,.061,.301,graphite)
  plate(room,'case',x-.252,floor+1.357,z+.108,.587,.349,.046,.018,0x202129,.052,black)
  box('plastic',-.252,.135,1.349,.308,.077,.172,0x181a21)
  const display=room.zone.layer(lecture?'screen':'ink')
  const face=(u,h)=>room.at(x-.252+u,floor+1.359+h,z+.077+h*.052)
  display.face(face(.281,-.157),face(-.281,-.157),face(-.281,.157),face(.281,.157),0xffffff,[0,0,1,0,1,1,0,1])
  if(lecture){
    led(-.252,.06,1.214,.559,.014,0x253945)
    for(let j=0;j<8;j++)led(-.505+j*.017,.057,1.214,.01,.01,j%2?0x50a5d7:0xe5f4e9)
  }else{
    const gradient=[.236,.519,.751,.15,.377,.609,.041,.154,.371,.047,.193,.441]
    for(let j=0;j<12;j++)display.colors[display.colors.length-12+j]=gradient[j]
    profile(room,x-.252,floor+1.376,z+.063,1,-1)
  }
  plate(room,'plastic',x-.383,floor+1.021,z-.213,.083,.13,.042,.034,0x24272a,-Math.PI*.5)
  box('plastic',-.383,-.181,1.042,.012,.037,.004,0x484b4b,'T')
  box('plastic',-.383,-.213,1.044,.003,.062,.003,black,'T')
  for(const [a,b,s,t] of [[-.252,.15,.282,.205],[.056,.098,.241,.197],[.239,.145,.268,.167],[-.389,-.216,.088,.141]]){
    plate(room,'plastic',x+a,floor+1,z+b,s,t,.003,.025,0x913726,-Math.PI*.5)
  }
  box('plastic',.236,.109,1.042,.231,.124,.092,black)
  const angle=.42
  const pad=(u,v,b,w,h,d,mat,tint)=>{
    const t=Math.sin(angle),c=Math.cos(angle)
    plate(room,mat,x+.236+u,floor+1.158+v*c-b*t,z+.073+v*t+b*c,w,h,d,Math.min(.008,h*.2),tint,angle)
  }
  pad(0,0,0,.255,.188,.04,'plastic',black)
  pad(0,.003,-.022,.226,.146,.005,'ink',0x2e567e)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)pad((j-1)*.07,(i-1)*.043,-.027,.064,.038,.004,'ink',[0x28bd9e,0xd9593b,0x359cca,0x239ace,0x37bbed][(j+2*i)%5])
  box('plastic',.018,.122,1.036,.15,.209,.067,black)
  box('plastic',-.04,.107,1.079,.041,.182,.043,0x292d33)
  box('ink',.039,.172,1.074,.083,.047,.012,0x5fabdf,'T')
  for(let i=0;i<3;i++)for(let j=0;j<4;j++)box('plastic',.009+.033*i,.041+.027*j,1.074,.022,.016,.011,0x5c6066,'T')
  for(const [a,b,lean] of [[.558,-.131,.071],[.538,.209,-.015],[.639,.21,-.018]]){
    const u=x+a,v=z+b
    room.post('plastic',u,front+.033,v,.079,.007,0x9d392c,12,.076)
    room.post('plastic',u,front+.044,v,.072,.03,black,12,.065)
    const end=[u,front+.307,v+lean]
    rod(room,'steel',[u,front+.05,v],end,.015,black,8)
    room.post('steel',u,end[1],end[2],.028,.035,0xb3b4b1,10,.031)
    room.post('steel',u,end[1]+.026,end[2],.031,.018,0xbfc0ba,10,.017)
    for(let i=0;i<2;i++)room.post('plastic',u,end[1]-.008+i*.016,end[2],.032,.003,0x525659,10)
  }
  for(let j=0;j<3;j++){
    const wire=[[-.385,-.158],[-.49,-.016],[-.435,.027],[-.211,.207],[.196,.29],[.32,.198],[.558,.209]]
    for(let i=0;i<wire.length-1;i++){
      const p=([a,b])=>[x+a,front+.035+.004*j,z+b+.016*j]
      rod(room,'plastic',p(wire[i]),p(wire[i+1]),.004,0x191e2c,4)
    }
  }
  const coil=t=>{
    const r=.093+.002*t
    return [x+.453+Math.cos(t)*r,front+.035+.0007*t,z-.12+Math.sin(t*.985)*r*.72]
  }
  let last=coil(0)
  for(let k=1;k<=42;k++){
    const next=coil(k*Math.PI/7)
    rod(room,'plastic',last,next,.0032,0x101822,4)
    last=next
  }
  const cord=[[.558,-.154],[.544,-.095],[.451,-.055],[.38,.017],[.443,.138],[.555,.174]]
  const at=([a,b])=>[x+a,front+.044,z+b]
  for(let i=1;i<cord.length;i++)rod(room,'plastic',at(cord[i-1]),at(cord[i]),.004,black,4)
  box('plastic',.629,-.305,1.001,.194,.104,.002,0xe8e2d0,'T')
  for(let j=0;j<4;j++)box('plastic',.612,-.269-j*.018,1.003,j===0?.144:.102,.007,.002,j===0?0xa95937:0x726a5c,'T')
  const u=x+(lecture?1.24:.088),v=z-(lecture?.08:.702)
  room.post('case',u,floor+.286,v,.047,.459,graphite,8)
  room.post('chair',u,floor+.534,v,.202,.071,orange,16)
  room.box('steel',u,floor+.607,v-.174,.055,.255,.051,black)
  plate(room,'chair',u,floor+.782,v-.196,.357,.214,.052,.034,orange,-.17,charcoal)
  for(let j=0;j<5;j++){
    const a=j*2*Math.PI/5
    const p=[u+.238*Math.sin(a),floor+.077,v+.238*Math.cos(a)]
    rod(room,'plastic',[u,floor+.101,v],p,.022,charcoal,6)
    room.box('plastic',p[0],floor+.036,p[2],.046,.067,.064,black)
  }
}

function studySeat(room,x,z){
  plate(room,'chair',x,.444,z,.427,.404,.038,.032,floorChair,-1.493,0x333942)
  plate(room,'chair',x,.721,z+.21,.444,.222,.041,.039,floorChair,.146,0x343944,.038)
  plate(room,'chair',x,.522,z+.181,.407,.073,.038,.022,floorChair,.145,0x2f3542,.027)
  for(const i of sides){
    const a=x+i*.18
    rod(room,'steel',[a,.435,z+.139],[a,.713,z+.184],.015,0x343944,5)
    for(const j of sides){
      const p=[x+i*.204,.012,z+j*.196]
      rod(room,'steel',p,[x+i*.159,.437,z+j*.123],.012,0x27292e,6)
      room.box('plastic',p[0],.021,p[2],.031,.04,.033,black,'LFRB')
    }
    room.box('steel',a,.632,z+.192,.015,.015,.007,0x979da1,'F')
  }
}

function studyDesk(room,x,z,width){
  plate(room,'desk',x,.742,z,width,.492,.036,.019,0xc9c5bb,-Math.PI*.5,0x9d9d98)
  const k=width*.5-.089
  room.box('fixture',x,.69,z,width-.106,.075,.381,graphite,'FLRBD')
  room.box('desk',x,.505,z-.188,width-.147,.33,.029,0x464950,'LFRBD')
  for(const side of sides){
    const u=x+k*side
    rod(room,'steel',[u,.099,z],[u,.704,z-.116],.027,charcoal,6)
    room.box('steel',u,.106,z,.046,.041,.467,graphite)
    for(const j of sides){
      rod(room,'steel',[u,.054,z+j*.195],[u,.094,z+j*.195],.016,steel,6)
      room.box('plastic',u,.037,z+j*.195,.044,.07,.064,black)
    }
    studySeat(room,x+side*width*.25,z+.474)
  }
}

function seminarSeats(room,w,d,type){
  if(type==='109'||type==='110'){
    const narrow=type==='109',count=narrow?2:4
    const inset=narrow?2.408:2.66,unit=(w-2*inset)/count
    for(let row=0;row<5;row++){
      const z=1.986+row*1.009
      for(const i of sides){
        if(narrow&&row===0&&i===1)continue
        studyDesk(room,w*.5+i*(w*.5-(narrow?.68:.708)),z,narrow?1.149:1.202)
      }
      for(let k=0;k<count;k++)studyDesk(room,inset+(k+.5)*unit,z,unit-.01)
    }
    return
  }
  if(type==='UG12'){
    for(let row=0;row<6;row++){
      const z=2.02+row*.916
      for(const i of sides){
        studyDesk(room,w*.5+i*(w*.5-.828),z,1.352)
        studyDesk(room,w*.5+i*.838,z,1.664)
      }
    }
    return
  }
  if(type==='UG13'){
    for(let row=0;row<5;row++){
      const z=1.99+row*1.142
      studyDesk(room,.702,z,1.174)
      studyDesk(room,w*.5,z,1.342)
      if(row!==0)studyDesk(room,w-.702,z,1.174)
    }
    return
  }
  for(let row=0;row<5;row++){
    const z=1.99+row*(d-4.06)*.25
    const unit=(w-5.32)*.25
    if(type!=='105'||row>0)studyDesk(room,.708,z,1.202)
    if(row>0)studyDesk(room,w-.708,z,1.202)
    for(let i=0;i<4;i++)studyDesk(room,2.66+unit*(i+.5),z,unit-.009)
  }
}

function upholstered(room,x,z,id){
  const y=slope(z)
  const choice=Math.imul((id+347)^0x23556d,Math.imul(0x276cc613,id^0x61ef))>>>0
  const shade=choice%100<29?[0x384465,0x344468,0x3f4e71][choice%3]:[0x873a34,0x9c4239,0x953b32,0xa04c43][(choice>>>8)%4]
  const dark=shade-0x130b08
  const timber=[0x7f4630,0x81402b,0x783922][id%3]
  room.post('steel',x,y+.012,z,.117,.063,0x363535,8,.105)
  rod(room,'chair',[x,y+.038,z],[x,y+.368,z],.047,charcoal,7)
  room.box('fixture',x,y+.337,z,.614,.072,.105,graphite,'TDFB')
  plate(room,'chair',x,y+.72,z+.176,.506,.69,.064,.066,timber,.134,0xac6b41)
  plate(room,'fabric',x,y+.743,z+.094,.492,.61,.113,.073,shade,.139,dark)
  for(let j=0;j<3;j++){
    const h=.593+j*.133
    room.box('fabric',x,y+h,z+.036+(h-.743)*.14,.241,.016,.016,dark,'B')
  }
  const v=z-.102,h=y+.516
  plate(room,'chair',x,h,v,.467,.451,.047,.065,timber,-.889,0xab6747)
  plate(room,'fabric',x,h+.052,v+.041,.467,.436,.092,.069,shade,-.889,dark)
  room.box('plastic',x,y+1.005,z+.253,.055,.031,.004,0xdcc7a5,'F')
  const label=id%20+1
  if(label>9)digit(room,Math.floor(label/10),x-.009,y+1.005,z+.26,.005,0x3e3225,'plastic')
  digit(room,label%10,x+(label>9?.009:0),y+1.005,z+.26,.005,0x3e3225,'plastic')
}

function theatreSeats(room,w,d){
  for(let row=0;row<10;row++){
    const z=3.01+(d-5.57)*row/9
    let index=row*20
    for(const [origin,count,span] of [[.231,5,3.104],[5.024,10,w-10.048],[w-3.335,5,3.104]]){
      const pitch=span/count
      for(let seat=0;seat<count;seat++)upholstered(room,origin+(seat+.5)*pitch,z,index++)
      for(let k=0;k<=count;k++){
        const x=origin+k*pitch,y=slope(z)
        room.box('steel',x,y+.408,z-.006,.064,.365,.118,graphite,'DFBLR')
        plate(room,'fabric',x,y+.45,z-.045,.075,.278,.333,.026,k%4===1?0x324469:0x813933,-.197)
        plate(room,'plastic',x,y+.615,z-.069,.106,.411,.059,.029,charcoal,-Math.PI*.5,0x181922)
        room.box('steel',x,y+.413,z-.224,.026,.032,.015,0xb4b1a5,'B')
      }
    }
  }
  for(const u of [4.16,w-4.16])for(const offset of [-.706,.706]){
    const x=u+offset
    for(const [a,b] of [[1.11,2.5],[2.5,12.5],[12.5,13.27]]){
      const t=z=>slope(z)+.008
      room.zone.layer('glow').face(room.at(x-.01,t(a),a),room.at(x-.01,t(b),b),room.at(x+.01,t(b),b),room.at(x+.01,t(a),a),0xbbe0ef)
    }
  }
}

function classroomRear(room,d,id){
  const {windows}=seminarRooms.find(plan=>plan.id===id)
  for(const [index,x] of windows.entries()){
    const bottom=id==='106'?(index===2?.822:1.42):id==='105'?1.631:1.57
    const frame=0x2f3236
    for(const i of sides){
      room.box('fixture',x+i*.509,2.17,d-.009,.062,2.8,.148,frame)
      room.box('fixture',x,2.17+i*1.37,d-.007,.972,.062,.148,frame)
      room.box('steel',x+i*.481,2.17,d-.025,.009,2.68,.13,0x616367)
    }
    room.box('fixture',x,.763,d-.072,1.188,.067,.316,0xa09c94)
    room.box('plastic',x,3.604,d-.093,1.113,.083,.122,0xd1c9bf)
    room.box('fabric',x,(3.567+bottom)*.5,d-.102,.988,3.567-bottom,.018,0xe6e4db,'LFRB')
    room.box('fixture',x,bottom,d-.101,1.012,.024,.036,0xa6a398)
    room.box('fixture',x,2.341,d-.114,.988,.041,.009,0xc6c4bd,'B')
    for(const j of sides)room.box('plastic',x+.507+j*.011,2.19,d-.134,.005,2.76,.006,0xd1ccbc,'BLR')
  }
  const pier=id==='105'?8.91:(windows.at(-2)+windows.at(-1))*.5
  room.box('case',pier,1.973,d-.102,.693,3.945,.2,0xdcd7cd,'LRBT')
  room.box('fixture',pier,.074,d-.105,.706,.148,.205,0x958f83,'LRBT')
}

function mobileBoard(room,x,z){
  room.box('fixture',x,1.407,z,1.238,.951,.055,0xbfbeb6)
  room.box('plastic',x,1.407,z+.029,1.201,.916,.013,0xe4e2dd,'F')
  room.box('fixture',x,.958,z+.061,1.239,.029,.077,0x827970)
  room.box('plastic',x+.364,.987,z+.065,.142,.028,.016,0x2d3442)
  for(const i of sides){
    const u=x+i*.619
    room.box('steel',u,.964,z,.033,1.813,.041,0xd8d5ce)
    room.box('steel',u,.072,z,.037,.048,.385,0xaeafa9)
    for(const side of sides)room.box('plastic',u,.031,z+side*.16,.041,.061,.041,0x30333a)
  }
  room.box('steel',x,.143,z,1.247,.029,.032,0xc9c6bc)
}

function seminarFinish(room,w,h,d,id){
  const mirrored=id==='105'
  const panel=[0x9b5b37,0x9c5e3b,0xa06139,0xa76a42,0xa36137,0x9b5c39]
  for(let i=0;i<5;i++)for(let j=0;j<6;j++){
    room.box('wood',mirrored?w-.022:.022,h*(j+.5)/6,d*(i+.5)/5,.043,h/6-.006,d/5-.005,panel[(j*3+i)%6],mirrored?'L':'R')
  }
  room.box('fixture',mirrored?.015:w-.015,.067,d*.5,.03,.134,d,0x9d988f,mirrored?'RT':'LT')
  room.box('fixture',w*.5,.068,d-.013,w,.136,.026,0x918a80,'BT')
  for(const i of sides){
    const side=i<0?.519:w-.519
    room.box('fixture',side,h*.5,.034,1.026,h,.065,0x969390,'RFL')
    room.box('fixture',side,1.453,.071,.256,.128,.021,0xcec8b8)
    for(const j of [-1,0,1])room.box('fixture',side+j*.071,1.453,.083,.044,.086,.014,0x777368,'FRL')
    room.box('fixture',w*.5+i*(w*.5-1.673),3.303,.046,1.241,1.833,.084,0x736f67,'FRLD')
    room.box('fixture',w*.5+i*2.922,1.443,.043,.111,2.873,.075,0x8c8881,'FRL')
  }
  room.box('fixture',w*.5,2.592,.026,5.754,.46,.038,0x759197,'F')
  for(let j=-3;j<=3;j++)room.box('fixture',w*.5+j*.94,2.592,.05,.032,.452,.032,0xaaaaa1,'FRL')
  room.box('fixture',w*.5,3.246,.055,5.741,.841,.097,0x696860,'FRLD')
  const clockPosition=mirrored?w-.746:.746
  clock(room,clockPosition,2.541,.091)
  room.box('plastic',clockPosition,2.108,.088,.107,.107,.052,0xac3723)
  if(mirrored){
    mobileBoard(room,7.627,.309)
    room.box('case',.202,1.931,.539,.404,3.862,.944,0xd8d3c9)
    room.box('fixture',.207,.068,.539,.414,.136,.959,0x8d8f8a)
    for(const i of sides)room.box('fixture',.061,1.332,2.209+i*.147,.098,.13,.278,0x888882)
  }
  classroomRear(room,d,id)
}

function seminarLighting(room,w,h,d){
  const cover=h-.59
  room.box('wood',w*.5,cover,.751,w,.14,1.482,0x936048,'DF')
  edgeLight(room,w*.5,cover-.11,.745,5.912,.087,.277)
  const count=w<8?3:w<10?4:5
  for(let j=0;j<count+2;j++){
    const x=w*(j+.5)/(count+2)
    room.box('fixture',x,h-.16,d*.5,.144,.285,d,0x47494a,'DLR')
    room.box('steel',x,h-.301,d*.5,.226,.025,d,0x3d4042,'DLR')
  }
  for(let j=0;j<4;j++){
    const z=2.026+j*1.737
    room.box('fixture',w*.5,h-.131,z,w,.191,.328,0x4a4b4b,'DFB')
    for(let i=0;i<count;i++){
      const x=w*(i+.5)/count
      for(const k of sides)rod(room,'steel',[x+k*.576,h-.684,z],[x+k*.576,h-.194,z],.008,0x282d34,4)
      edgeLight(room,x,h-.658,z,1.466,.113,.212)
      if(i===1||i===3){
        room.post('fixture',x+.835,h-.422,z+.353,.078,.247,0x222329,8)
        room.post('glow',x+.835,h-.547,z+.353,.06,.018,0xe8e3d3,8)
      }
    }
  }
}

function timber(room,x,y,a,b,h,color,vertical){
  const layer=room.zone.layer('wood')
  const u=(b-a)/.95,v=h/1.77
  const uv=vertical?[0,0,0,u,v,u,v,0]:[0,0,u,0,u,v,0,v]
  layer.face(room.at(x,y,a),room.at(x,y,b),room.at(x,y+h,b),room.at(x,y+h,a),color,uv)
  const start=layer.colors.length-12
  for(let j=0;j<12;j++)layer.colors[start+j]*=j<6?.84:1.075
}

function theatreDoor(room,u,side,z){
  const y=slope(z-.54),face=side<0?'R':'L'
  const box=(mat,x,h,v,w,height,d,color,mask=face+'FBT')=>room.box(mat,u-side*x,y+h,z+v,w,height,d,color,mask)
  box('fixture',.131,1.166,0,.039,2.332,1.078,0x3c3d3c)
  box('fixture',.157,1.137,0,.017,2.274,.941,0x68716e)
  box('steel',.168,.122,0,.009,.243,.906,0x8d9291)
  box('steel',.183,1.036,-.35,.035,.192,.064,0x9ca1a0)
  box('steel',.211,1.068,-.298,.038,.032,.148,0xc2c3bf)
  box('steel',.189,2.194,.275,.048,.048,.293,0x838785)
  box('plastic',.136,2.233,-.799,.044,.11,.11,0xa33021)
}

function theatreFinish(room,w,h,d){
  const wood=[0x89543a,0x90563c,0x7e492d,0x834a2e]
  for(let i=0;i<14;i++)room.box('wood',w*(i+.5)/14,(h-.96)*.5,.021,w/14-.004,h+.96,.04,wood[i%4],'F')
  for(const i of sides){
    const u=i<0?0:w,face=i<0?'R':'L'
    for(let k=0;k<9;k++)timber(room,u-i*.046,-.96,d*k/9,d*(k+1)/9,h+.96,[0xa2623b,0xa26039,0x955837][k%3],true)
    theatreDoor(room,u,i,1.561)
    theatreDoor(room,u,i,10.324)
    for(let j=0;j<9;j++){
      const a=d*j/9,b=d*(j+1)/9,top=j<4?1.395:2.533,t=top+.96
      const n=j<4?3:5
      for(let k=0;k<n;k++){
        const y=top-t*(k+.5)/n
        room.box('fixture',u-i*.083,y,(a+b)*.5,.068,t/n-.009,b-a-.01,[0xbdb9ac,0xbcb6ad,0xc4bdb1][(k+2*j)%3],face+'FB')
        if(y<slope(b)-.11)continue
        for(let l=0;l<2;l++)room.box('fixture',u-i*.12,y+.132,a+(l+.5)*(b-a)/2,.012,.026,.026,0x696866,face)
      }
      room.box('glow',u-i*.086,top+.043,(a+b)*.5,.061,.056,b-a,0xffeab7,face+'T')
      const x=u-i*.118,strip=room.zone.layer('fixture')
      strip.face(room.at(x,top-.352,a+.006),room.at(x,top-.352,b-.006),room.at(x,top,b-.006),room.at(x,top,a+.006),0xbeb9ac)
      const start=strip.colors.length-6
      for(let q=0;q<6;q++)strip.colors[start+q]*=[1.91,1.714,1.467][q%3]
    }
    for(const [z,y] of [[2.28,2.786],[4.59,3.39],[9.17,3.28]]){
      room.box('fixture',u-i*.057,y,z,.067,.357,2.217,0x573120,face)
      room.box('glow',u-i*.094,y+.119,z,.019,.033,2.177,0xe98e42,face+'D')
    }
    room.box('fixture',w*.5+i*4.335,3.177,.195,.339,.58,.318,black)
    room.box('plastic',w*.5+i*4.335,3.177,.358,.299,.502,.013,0x323338)
  }
  clock(room,w*.5-3.176,2.833,.097)
  room.box('fixture',w*.5-3.884,2.833,.103,.894,.376,.113,black)
  for(const [index,d] of [2,2,6].entries())digit(room,d,w*.5-4.168+index*.155,2.833,.169,.054,0xe5664e)
  room.box('ink',w*.5-3.936,2.702,.166,.021,.021,.006,0xe5664e,'F')
  for(const [x,y,dx,dy] of [[-.04,0,.014,.14],[.01,.066,.10,.014],[.01,-.066,.10,.014],[-.095,.086,.027,.027]])room.box('ink',w*.5-3.618+x,2.832+y,.166,dx,dy,.006,0xe5664e,'F')
  room.box('fixture',w*.5,1.85,d-.029,5.591,1.729,.052,graphite,'B')
  room.box('fixture',w*.5,1.85,d-.062,5.386,1.603,.022,0x656e73,'B')
  for(let j=0;j<4;j++){
    room.box('fixture',w*.5,1.541+j*.178,d-.08,5.311,.047,.017,0x7c888a,'B')
    room.box('fixture',w*.5+(j-1.5)*1.339,1.85,d-.097,.033,1.625,.021,0x45474a,'B')
  }
  room.box('fixture',w*.5,1.004,d-.126,5.642,.075,.247,0x4e4c4a)
  room.box('wood',w*.5,3.676,d-.113,w,1.271,.218,0x8a4e2c,'BD')
  for(const j of [4.16,w-4.16]){
    room.box('fixture',j,2.692,d-.098,.701,.228,.151,0x294543)
    room.box('glow',j,2.692,d-.177,.658,.204,.029,0x188975,'B')
    const white=0xf1f4ec
    const stroke=(x,y,u,v,r=.008)=>rod(room,'glow',[j-x,2.692+y,d-.194],[j-u,2.692+v,d-.194],r,white,4)
    for(const line of [[-.24,.055,-.24,-.055],[-.24,.055,-.177,.055],[-.24,0,-.19,0],[-.24,-.055,-.177,-.055],[-.156,.055,-.09,-.055],[-.156,-.055,-.09,.055],[-.063,.055,-.063,-.055],[-.03,.055,.04,.055],[.005,.055,.005,-.055],[.114,.055,.114,-.055],[.114,.055,.236,.055],[.236,.055,.236,-.055],[.114,-.055,.148,-.055],[.209,-.055,.236,-.055],[.178,.018,.178,-.072],[.147,-.03,.178,-.072],[.209,-.03,.178,-.072]])stroke(...line)
  }
  for(let j=0;j<6;j++){
    const z=d*(j+.5)/6
    room.box('wood',w*.5,h-.072,z,w,.14,d/6-.009,wood[(j+2)%4],'D')
    room.box('fixture',w*.5,h-.206,z-d/12+.119,w,.128,.238,0x3c3a3b,'DFB')
    room.box('glow',w*.5,h-.23,z-d/12+.242,w,.042,.013,0xffd399,'FB')
    if(j>0){
      for(const i of sides)room.box('glow',w*.5,h-.272,z-d/12+.119+i*.097,w,.009,.027,0xffeabf,'D')
      for(const i of [2,5,8]){
        const x=w*i/10
        room.box('fixture',x,h-.142,z-.62,.462,.041,.392,0x5d493b,'D')
        for(let k=0;k<6;k++)room.box('steel',x,h-.165,z-.744+.051*k,.406,.008,.027,0x332d2b,'D')
      }
    }
    for(let k=0;k<10;k++){
      const x=(k+.5)*w/10
      room.post('fixture',x,h-.166,z,.133,.052,0x72706e,10)
      room.post('glow',x,h-.194,z,.117,.014,0xfff8df,12)
    }
  }
}

function glassPartition(room,length,h,d,left=false,line=1.681){
  const point=(u,y,v)=>left?room.at(v,y,u):room.at(u,y,d-v)
  const box=(m,x,y,z,w,height,depth,c)=>left
    ?room.box(m,z,y,x,depth,height,w,c)
    :room.box(m,x,y,d-z,w,height,depth,c)
  const n=Math.ceil(length/1.41),head=h-.599
  box('fixture',length*.5,h-.292,0,length,.584,.111,0x514c45)
  box('steel',length*.5,head,.005,length,.061,.129,0x4e4d51)
  box('steel',length*.5,.042,0,length,.084,.089,0x69676a)
  for(let k=0;k<=n;k++){
    const a=length*k/n,b=length*(k+1)/n
    box('steel',Math.min(length-.007,Math.max(.007,a)),.5*head,0,.014,head,.043,0xa5a5a3)
    if(k===n)break
    const glass=room.zone.layer('glazing'),frost=room.zone.layer('frost')
    glass.face(point(a,line,0),point(a,head-.018,0),point(b,head-.018,0),point(b,line,0),0x87adb2)
    frost.face(point(a,.049,0),point(a,line,0),point(b,line,0),point(b,.049,0),0xa3b9b7)
  }
  if(line<1.5)return
  const dots=Math.floor(length/.218)
  for(let k=0;k<dots;k++){
    const x=length*(k+.5)/dots
    const ring=i=>point(x+.023*Math.sin(i*Math.PI/4),1.246+.023*Math.cos(i*Math.PI/4),.012)
    for(let i=1;i<7;i+=2)room.zone.layer('plastic').face(ring(0),ring(i),ring(i+1),ring(i+2),0xc06c49)
  }
}

function suiteFinish(room,w,h,d,type){
  const narrow=type==='109',pier=narrow?4.61:3.66
  const x=narrow?w-.026:.026
  const face=narrow?'L':'R'
  glassPartition(room,w,h,d,false,1.392)
  room.box('structure',pier,h*.5,d-.394,1.008,h,.74,0xc9beb1,'FBLR')
  room.box('fixture',pier,.055,d-.394,1.029,.11,.751,0x827c72,'FBLR')
  for(const side of sides){
    const face=side>0?'F':'B'
    const z=d-.394+side*.374
    for(let i=1;i<5;i++)room.box('fixture',pier,i*.894,z,1.008,.005,.009,0x847976,face)
    for(let i=0;i<8;i++){
      for(const j of [-1,0,1])room.box('fixture',pier+j*.314,.24+i*.448,z,.024,.024,.014,0x655e5a,face)
    }
  }
  for(let i=0;i<5;i++)for(let j=0;j<6;j++){
    room.box('wood',x,h*(j+.5)/6,d*(i+.5)/5,.05,h/6-.005,d/5-.005,[0x9d5b36,0xa35f39,0x9c5b35,0xac6c45][(i*3+j)%4],face)
  }
  for(const i of sides){
    const edge=i<0?.049:w-.049
    room.box('fixture',edge,1.8,d-.07,.094,3.60,.118,0x3a3534)
    const at=(u,y)=>room.at(edge+u,y+u,d-.132)
    for(let j=0;j<17;j++){
      const y=.08+j*.204
      room.zone.layer('plastic').face(at(-.043,y),at(.043,y),at(.043,y+.088),at(-.043,y+.088),0xedb734)
    }
    const u=i<0?1.02:w-1.02,wall=i<0?.199:w-.199
    room.box('fixture',wall,h*.5,.044,.392,h,.077,0x96928d,'FRL')
    room.box('fixture',u,(h+2.38)*.5,.044,1.223,h-2.38,.077,0x817e7a,'FRLD')
    room.box('fixture',wall,1.414,.094,.268,.132,.033,0xccc7bf,'FRL')
    for(let k=-1;k<=1;k++)room.box('plastic',wall+k*.078,1.414,.119,.056,.091,.019,0x696b6d,'F')
  }
  const across=w-3.254
  room.box('fixture',w*.5,2.548,.023,across,.422,.034,0x978365,'F')
  room.box('fixture',w*.5,3.487,.039,across,1.437,.066,0x847e75,'FD')
  for(let j=0;j<4;j++)room.box('fixture',w*.5+across*(j-1.5)/4,2.548,.049,across*.25-.034,.329,.018,j%2?0xcda367:0xd9b37b,'F')
  if(!narrow)room.box('structure',pier,h*.5,.053,1.008,h,.102,0xcac0b3,'FRL')
  const clockX=narrow?w-.215:.215
  clock(room,clockX,2.436,.134)
  room.box('plastic',clockX,2.022,.097,.107,.107,.059,0xad3121)
  room.box('fixture',narrow?.005:w-.005,h*.5,d*.5,.01,h,d,0xe9e5dd,narrow?'R':'L')
  room.box('fixture',narrow?.019:w-.019,.07,d*.5,.038,.14,d,0x867d73,narrow?'RT':'LT')
}

function lowerFinish(room,w,h,d,type){
  const split=type==='UG12'
  glassPartition(room,w,h,d)
  if(split){
    glassPartition(room,d,h,d,true)
    for(const z of [.142,d-.14]){
      room.box('structure',.089,h*.5,z,.178,h,.28,0x9c988f)
      for(const x of [.019,.143]){
        room.box('fixture',x,1.746,z,.047,3.492,.292,0x302f2d)
        for(let k=0;k<18;k++){
          const low=.055+k*.193,high=low+.087
          const p=(a,b)=>room.at(x+a,b+.044*a/.022,z+(z<1?.149:-.149))
          room.zone.layer('plastic').face(p(-.022,low),p(.022,low),p(.022,high),p(-.022,high),0xe4b139)
        }
      }
    }
  }else{
    for(let k=0;k<8;k++)timber(room,.046,0,d*k/8,d*(k+1)/8,h,k%2?0xbe6d3c:0xbf6d39,true)
  }
  for(let k=0;k<8;k++)timber(room,w-.046,0,d*k/8,d*(k+1)/8,h,k%2?0xb76b38:0xb56535,split)
  const side=split?w:0,i=split?-1:1
  for(let k=1;k<8;k++)room.box('steel',side+i*.05,h*.5,d*k/8,.01,h,.014,0xc9ab83,split?'L':'R')
  room.box('fixture',side+i*.062,h-.34,d*.5,.12,.68,d,0x564f48,(split?'L':'R')+'D')
  room.box('wood',side+i*.079,1.95,.489,.057,1.274,.732,0x61351c)
  for(const a of [.145,.84])room.box('wood',side+i*.182,1.95,a,.27,1.274,.032,0x8b4c2c)
  for(let k=0;k<4;k++)room.box('wood',side+i*.183,1.325+.415*k,.489,.276,.035,.733,0x984f24)
  if(!split){
    room.box('fixture',w-.056,2.011,.719,.059,4.022,1.433,0x97918b,'LFB')
    for(let j=0;j<2;j++){
      room.box('steel',w-.092,1.346+j*.17,.63,.023,.128,.354,0xb9b4a9,'LFB')
      for(let k=0;k<3;k++)room.box('fixture',w-.108,1.346+j*.17,.518+k*.112,.011,.078,.083,0x554e49,'L')
    }
    room.box('plastic',w-.101,2.066,.63,.043,.115,.115,0xa23022)
  }
  for(const j of sides){
    const wall=w*.5+j*(w*.5-.401)
    room.box('wood',wall,h*.5,.036,.797,h,.066,0x925332,'FRL')
    room.box('wood',w*.5+j*(w*.5-1.422),(h+2.38)*.5,.043,1.227,h-2.38,.073,0x995c3c,'FRLD')
    room.box('fixture',wall,1.43,.087,.352,.154,.068,0x484748)
    for(let k=-1;k<2;k++)room.box('plastic',wall+k*.093,1.43,.13,.073,.084,.033,0xc4bca9,'FRL')
  }
  room.box('wood',w*.5,h*.5,.023,w-4.076,h,.041,0x965a31,'F')
  room.box('fixture',w*.5,h-.633,.061,w-4.14,.68,.089,0x716d68,'FRLD')
  if(split)clock(room,w-2.505,2.488,.129)
}
export function classroom(room,w,h,depth,type){
  const lecture=type==='UG06'
  if(lecture){
    theatreFinish(room,w,h,depth)
    theatreSeats(room,w,depth)
  }else{
    if(type==='UG12'||type==='UG13')lowerFinish(room,w,h,depth,type)
    else if(type==='109'||type==='110')suiteFinish(room,w,h,depth,type)
    else seminarFinish(room,w,h,depth,type)
    seminarLighting(room,w,h,depth)
    seminarSeats(room,w,depth,type)
  }
  screen(room,w,h,type)
  projector(room,w,h,depth,lecture)
  const x={UG06:5.54,UG12:6.249,UG13:3.311,105:7.48,106:7.331,107:7.331,109:5.02,110:8.32}[type]
  lectern(room,x,lecture?-.96:0,lecture?1.42:1.203,lecture)
}
