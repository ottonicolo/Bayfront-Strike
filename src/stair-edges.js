import {layer} from './bridges.js'
import {Color,Vector3,DoubleSide,MeshPhongMaterial,MeshStandardMaterial} from 'three'
import {location3 as point} from './fabric.js'
import {flights} from './stair-layout.js'

const shift=(p,y)=>p.clone().setY(p.y+y)
const level=(p,y)=>p.clone().setY(y)
const up=new Vector3(0,1,0)

export function stairEdges(solid,tread,metal,fittings){
  shelter(solid)
  const pale=new Color(0xd1cdc5),paving=new Color(0xccc0ac),rim=new Color(0x868888)
  const grout=new Color(0x4e5356),fascia=new Color(0xa1a6a2),trim=new Color(0xc8c9c4)
  function ends(id,high=false){
    const row=flights.find(f=>f[0]===id),i=high?8:4,h=high?row[3]+.011:row[2]+.009
    return [new Vector3(row[i],h,row[i+1]),new Vector3(row[i+2],h,row[i+3])]
  }
  function skirt(a,b,h,c){
    tread.face(level(a,h),level(b,h),b,a,grout,c,0,-.89,.85)
  }
  function beam(x0,x1,v0,v1,lo,hi,tone){
    const a=point(x0,hi,v0),b=point(x1,hi,v0),c=point(x1,hi,v1),d=point(x0,hi,v1)
    const foot=[a,b,c,d].map(p=>level(p,lo))
    tread.face(a,d,c,b,tone)
    tread.face(...foot,tone)
    for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]])tread.face(level(p,lo),p,q,level(q,lo),tone,tone,0,-.87,.78)
  }
  function link(a,b,corner=false){
    const axis=b.clone().sub(a).normalize()
    for(const h of [.3,.59,.972])metal.tube(shift(a,h),shift(b,h),h>.9?.025:.014,trim,8)
    const count=Math.ceil(a.distanceTo(b)/1.25)
    for(let i=corner?1:0;i<=count;i++){
      const base=a.clone().lerp(b,i/count)
      metal.tube(base,shift(base,.976),.023,trim,8)
      fittings.region(base).plate(base,axis,true)
    }
  }
  lawnHandrail(tread,metal,fittings,ends(78)[1],ends(78,true)[1])
  streetside(tread)
  const [left,right]=ends(135,true)
  const farL=point(38.54,left.y,-138.65),farR=point(38.54,right.y,-133.44)
  tread.face(left,right,farR,farL,paving,pale,.08,-2.76)
  skirt(left,farL,11.95,rim)
  skirt(right,farR,11.95,rim)
  for(const u of [38.94,42.63]){
    for(const v of [-144.81,-138.65,-133.58]){
      beam(u-.111,u+.111,v-.11,v+.11,12.15,16.02,fascia)
      beam(u-.136,u+.136,v-.136,v+.136,12.16,12.32,rim)
      beam(u-.134,u+.134,v-.134,v+.134,12.322,12.34,pale)
      beam(u-.135,u+.135,v-.135,v+.135,15.77,15.86,trim)
    }
    beam(u-.132,u+.132,-144.96,-133.45,15.84,15.94,grout)
    beam(u-.137,u+.137,-144.96,-133.45,15.86,15.91,trim)
  }
  beam(38.91,42.66,-144.91,-133.53,15.934,16.06,pale)
  for(let i=0;i<=20;i++){
    const v=-144.78+i*.56
    beam(39.02,42.55,v-.009,v+.009,15.928,15.943,rim)
  }
  for(const v of [-143.02,-140.46,-137.5,-134.7]){
    beam(40.66,40.94,v-.56,v+.56,15.876,15.94,rim)
    beam(40.69,40.91,v-.52,v+.52,15.867,15.882,new Color(0xfff8e2))
  }
  const [a,b]=ends(157),[c,d]=ends(2157,true),[e,f]=ends(2157)
  tread.face(c,d,b,a,paving,pale,.12,-3.36)
  for(const [start,middle,end,sign] of [[a,c,e,1],[b,d,f,-1]]){
    skirt(start,middle,4.32,rim)
    skirt(shift(middle,-.084),shift(end,.06),4.32,rim)
    const axis=middle.clone().sub(start).normalize()
    const delta=up.clone().cross(axis).multiplyScalar(sign*.095)
    link(start.clone().add(delta).addScaledVector(axis,.11),middle.clone().add(delta).addScaledVector(axis,-.12))
  }
  const [g,h]=ends(581),[i,j]=ends(2581,true),[k,l]=ends(2581)
  tread.face(i,j,h,g,pale,paving,.08,-3.5)
  skirt(h,j,6.01,rim)
  skirt(shift(j,-.086),shift(l,.06),6.01,rim)
  skirt(shift(i,-.083),shift(k,.05),6.01,rim)
  const axis=j.clone().sub(h).normalize()
  const delta=up.clone().cross(axis).multiplyScalar(-.05)
  link(h.clone().add(delta).addScaledVector(axis,.11),j.clone().add(delta).addScaledVector(axis,-.11))
  const outer=point(-83.275,11.765,229.45),end=point(-84.34,11.765,230.578)
  link(point(-77.76,11.765,229.526),outer)
  link(outer,end,true)
  tread.face(level(i,6.01),level(j,6.01),j,i,rim,rim,0,-.87,.75)
}

function shelter(solid){
  const frame=layer(true),glass=layer(true)
  const at=(u,v,h)=>point(22.337+12.416*u+.015*v,8.778+7.48*u+h,-144.201-.041*u+4.87*v)
  const aluminium=0xd4d5d0,gasket=0x545e62,rail=0x959a99
  glass.panel(at(0,0,-.029),at(0,1,-.029),at(1,1,-.029),at(1,0,-.029),0x91aebb)
  for(let j=0;j<=4;j++){
    const side=j===0||j===4
    const v=j/4
    frame.beam(at(0,v,side?-.219:-.129),at(1,v,side?-.219:-.129),side?.118:.074,side?.345:.146,aluminium)
    frame.beam(at(0,v,-.016),at(1,v,-.016),.075,.031,gasket)
    frame.beam(at(0,v,.006),at(1,v,.006),.056,.019,rail)
    if(side){
      frame.beam(at(0,v,-.41),at(1,v,-.41),.14,.045,rail)
      frame.beam(at(0,v,-.083),at(1,v,-.083),.14,.055,rail)
    }
  }
  for(let j=0;j<=11;j++){
    const u=j/11,heavy=j===0||j===11
    frame.beam(at(u,0,heavy?-.215:-.166),at(u,1,heavy?-.215:-.166),heavy?.14:.072,heavy?.422:.247,aluminium)
    frame.beam(at(u,0,-.021),at(u,1,-.021),.058,.028,gasket)
    frame.beam(at(u,0,.002),at(u,1,.002),.043,.022,rail)
    if(j%3===1){
      for(const v of [.25,.75]){
        frame.beam(at(u,v-.091,-.302),at(u,v+.091,-.302),.105,.04,gasket)
        frame.beam(at(u,v-.084,-.326),at(u,v+.084,-.326),.069,.016,0xfff8e8)
      }
    }
  }
  frame.mesh(solid,new MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.34,side:DoubleSide}),'U / escalator skylight bars')
  glass.mesh(solid,new MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.38,depthWrite:false,side:DoubleSide,shininess:76}),'U / escalator skylight glass',false)
}

function lawnHandrail(tread,metal,fittings,lower,upper){
  const along=upper.clone().sub(lower).setY(0)
  const run=along.length(),rise=upper.y-lower.y
  along.normalize()
  const side=up.clone().cross(along)
  const at=(d,z,h)=>lower.clone().addScaledVector(along,d).addScaledVector(side,z).addScaledVector(up,d*rise/run+h)
  const steel=new Color(0xb8bcb7),dark=new Color(0x545854),tile=new Color(0xb16952),cap=new Color(0xc99072)
  const start=.144,end=run-.135
  for(let i=0;i<12;i++){
    const a=i*run/12,b=(i+1)*run/12
    tread.face(at(a,.034,-.062),at(b,.034,-.062),at(b,.034,.214),at(a,.034,.214),tile,cap,.08,-.94,.23)
    tread.face(at(a,.034,.214),at(b,.034,.214),at(b,-.042,.214),at(a,-.042,.214),cap)
  }
  const grip=at(start,.139,.992),head=at(end,.139,.992)
  metal.tube(grip,head,.023,steel,12)
  const bottom=level(grip,grip.y-.091)
  const axle=fittings.region(grip)
  const rows=[]
  for(let i=0;i<=7;i++){
    const a=i*Math.PI/14
    const n=up.clone().multiplyScalar(Math.cos(a)).addScaledVector(along,-Math.sin(a))
    rows.push([bottom.clone().addScaledVector(n,.091),n,side,.023,steel])
  }
  axle.rings(rows,10)
  const returnEnd=shift(grip,-.18).addScaledVector(along,-.091)
  metal.tube(rows.at(-1)[0],returnEnd,.023,steel,10)
  metal.tube(returnEnd,returnEnd.clone().addScaledVector(side,-.16),.023,steel,10)
  for(const distance of [.31,1.46,2.61,3.76,4.91]){
    const shoe=at(distance,.008,.859),neck=at(distance,.139,.859)
    metal.tube(shoe,neck,.015,steel)
    metal.tube(neck,at(distance,.139,.996),.016,steel)
    fittings.tube(at(distance,-.045,.859),shoe,.057,dark,12)
    fittings.tube(shoe,at(distance,.024,.859),.053,steel,12)
    for(const sign of [-1,1]){
      const bolt=shoe.clone().addScaledVector(along,.035*sign)
      fittings.tube(bolt,bolt.clone().addScaledVector(side,.022),.006,dark,6)
    }
  }
  for(const i of [20,23]){
    const d=run*(i+.5)/24,foot=level(at(d,.139,0),lower.y+rise*(i+1)/24)
    metal.tube(foot,at(d,.139,.996),.024,steel,10)
    fittings.region(foot).plate(foot,along,true)
  }
  metal.region(head).hook(head,along,steel)
}

function streetside(tread){
  const a=new Vector3(-127.6846,7.5144,204.0498),b=new Vector3(-136.2646,12.5326,201.5674)
  const side=up.clone().cross(b.clone().sub(a)).normalize()
  const dark=new Color(0x454b4c),brass=new Color(0xe0b467),alloy=new Color(0xa2a5a4)
  const at=(u,d,h)=>shift(a.clone().lerp(b,u).addScaledVector(side,d),h)
  for(let i=0;i<9;i++){
    const l=i/9,r=(i+1)/9
    for(const [u,v,h,k,tone] of [[-.029,-.029,-.16,-.122,dark],[-.028,-.028,-.122,-.039,brass],[-.024,-.024,-.039,.033,dark],[-.024,.501,.033,.033,alloy],[.501,.501,.033,-.052,dark]]){
      tread.face(at(l,u,h),at(r,u,h),at(r,v,k),at(l,v,k),tone)
    }
    if(i)tread.face(at(l-.00046,-.025,.034),at(l+.00046,-.025,.034),at(l+.00046,.5,.034),at(l-.00046,.5,.034),dark)
  }
  for(const u of [0,1])tread.face(at(u,-.028,-.149),at(u,.501,-.149),at(u,.501,.033),at(u,-.028,.033),dark)
}
