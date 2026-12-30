import {cutVolume} from './stair-fit.js'
import {District} from './fabric.js'
import {screens,colonnade} from './wings.js'

export function openBay(campus,id,x0,x1,z0,z1,h0,h1){
  const c=Math.cos(.27053),s=Math.sin(.27053)
  const group=campus.children.find(t=>t.name.startsWith(id))
  if(!group)return
  group.traverse(node=>{
    if(!node.isMesh||!node.geometry?.index?.count)return
    cutVolume(node,p=>{
      const x=c*p.x+s*p.z,z=c*p.z-s*p.x
      return [p.y-h0,h1-p.y,x-x0,x1-x,z-z0,z1-z]
    })
    node.geometry.computeBoundingSphere()
    node.geometry.computeBoundingBox()
  })
}

function coreF(solid,d){
  for(const id of ['B36521','B36502','B36459'])openBay(solid,id,-55.2,-21.38,110.64,116.48,10.94,15.995)
  openBay(solid,'B36459',-59.92,-55.1,107.33,119.78,10.94,15.995)
  const span=d.axis(0,0,1,0)
  const wall=(x,z,u,v)=>{
    const b=d.axis(x,z,u,v),length=b.length
    b.box('brick/solid',length/2,13.535,-.137,length,5.025,.274,0xfff2eb)
    b.box('stone',length/2,11.384,.014,length,.278,.047,0xaca297)
    b.box('frame',length/2,15.747,.025,length,.093,.069,0x745740)
    const n=Math.max(1,Math.round(length/6.24))
    for(let j=0;j<=n;j++){
      const at=.116+(length-.232)*j/n
      b.box('brick/solid',at,13.532,.055,.279,5.006,.257,0xfcf4ed)
      b.box('stone',at,11.383,.116,.305,.287,.183,0xa89887)
      b.box('frame',at,13.751,.223,.143,.561,.096,0x58524b)
      b.box('lamps',at,13.75,.276,.095,.413,.027,0xfff6dc)
      if(j>=n||length<25)continue
      const width=(length-.232)/n-.97,mid=at+(width+.97)/2
      if(j===2){
        b.box('frame',mid,13.45,.041,1.16,1.35,.072,0x76243e)
        b.title('F',mid,13.45,.086,.621,1.143)
        continue
      }
      b.box('frame/solid',mid,13.42,.054,width,2.71,.121,0x3b332f)
      for(let k=0;k<4;k++){
        const pos=mid+width*((k+.5)/4-.5)
        b.glass(pos,13.42,.127,width*.25-.05,2.588,0x94a1a6,k*.25,(k+1)*.25,.08,.96,true)
        b.box('frame',pos,14.253,.143,width*.25,.053,.054,0x60514b)
        b.box('frame/solid',pos-width*.125,13.42,.138,.046,2.71,.093,0x58423b)
      }
      b.box('stone',mid,12.052,.11,width+.072,.075,.273,0xbbb2a8)
    }
  }
  wall(-55.1,110.64,-21.62,110.64)
  wall(-21.62,116.48,-55.1,116.48)
  wall(-59.92,119.47,-59.92,107.7)
  wall(-55.1,107.68,-55.1,110.64)
  wall(-55.1,116.48,-55.1,119.44)
  const guide=d.axis(-59.92,116.48,-59.92,110.64)
  guide.box('frame',2.92,13.584,.284,4.636,.762,.138,0x74203a)
  for(const k of [-1,1]){
    const x=2.92+k*1.78
    guide.title(k<0?'A   B':'G   H',2.92+k*.985,13.584,.366,1.021,.474)
    guide.box('lamps',x,13.584,.362,.355,.044,.015,0xf8ede7)
    for(const dir of [-1,1]){
      const tip=x+.208*k
      const points=[guide.at(tip,13.601,.37),guide.at(tip,13.567,.37),
        guide.at(x,13.535+.178*dir,.37),guide.at(x,13.611+.178*dir,.37)]
      d.layer('lamps').face(...(k===1?points.reverse():points),0xf8ede7)
    }
  }
  function soffit(x0,x1,z0,z1){
    const w=x1-x0,h=z1-z0,x=(x0+x1)/2,z=(z0+z1)/2
    span.box('plaster/solid',x,15.969,z,w,.133,h,0xe7e2dc)
    const nx=Math.round(w/.98),nz=Math.round(h/.98)
    for(let i=0;i<nx;i++)span.box('plaster',x0+i*w/nx,15.841,z,.083,.127,h,0xebebe6,'DLR')
    for(let i=1;i<nz;i++)span.box('plaster',x,15.841,z0+i*h/nz,w,.119,.082,0xf2eeea,'FDB')
    for(let i=1;i<nx;i+=3)for(const f of [.247,.747]){
      const u=x0+(i+.5)*w/nx,v=z0+f*h
      span.box('frame',u,15.855,v,.747,.107,.312,0x8d8884)
      span.box('lamps',u,15.798,v,.692,.033,.24,0xfff4d6)
    }
  }
  soffit(-55.1,-21.62,110.64,116.48)
  soffit(-59.92,-55.1,107.68,119.48)
}

export function arcade(scene,solid,maps){
  openBay(solid,'B36556',-24.41,-22.48,42.28,43.81,11.38,17)
  openBay(solid,'B36521',-21.62,4.58,106.65,120.79,10.8,15.99)
  const d=new District('Chan Sui Wai Building · covered walk',maps,[-28,13,114],[36,6,13])
  coreF(solid,d)
  const hall=d.axis(-21.62,120.31,4.58,120.31)
  hall.box('plaster/solid',13.1,15.978,-6.91,26.2,.13,13.82,0xf1ebe6)
  for(let i=0;i<15;i++)hall.box('plaster',13.1,15.841,-.08-i*.975,26.27,.118,.124,0xf7f4f3,'FDB')
  for(let i=0;i<28;i++)hall.box('plaster',.09+i*.966,15.836,-6.91,.124,.125,13.84,0xe6ded5,'DLR')
  for(const j of [0,1]){
    const x=j===0?-21.63:4.59
    const b=d.axis(x,j===0?120.29:107.33,x,j===0?107.33:120.29)
    for(const [lo,hi] of j===0?[[0,3.83],[9.67,13.04]]:[[0,13.04]]){
      b.box('brick/solid',(lo+hi)/2,13.57,-.072,hi-lo,4.86,.255,0xf5e8e3)
    }
    for(const k of [.22,12.76])b.box('brick/solid',k,13.58,.106,.396,4.7,.56,0xfdf4ee)
  }
  for(const [a,b] of [[-29.65,-21.63],[4.59,11.6]]){
    screens(d.axis(b,107.43,a,107.51),11.29,16,{closed:true})
    screens(d.axis(a,120.2,b,120.12),11.29,16)
  }
  for(const z of [109.43,117.47]){
    colonnade(d.axis(-21.62,z,4.58,z),11.28,15.8,{radius:.331,offset:4.46,count:3,inset:0})
  }
  return d.finish(scene,solid)
}
