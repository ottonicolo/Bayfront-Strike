import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {District,location3} from './fabric.js'
import {lettering} from './lettering.js'
import {crest} from './gate.js'

export const cells=[
  ['A',-108.795,158.935,6.097,11.214,43.49,.12],
  ['B',-81.184,186.37,6.088,5.08,43.61,.168],
  ['C',-35.869,167.439,6.104,5.16,43.93,.031],
  ['D',18.042,167.338,6.059,6.65,43.86,.779],
  ['E',17.963,113.372,6.069,8.79,43.86,1.04],
  ['F',-36.026,113.473,6.046,36.08,43.86,null],
  ['G',-90.019,113.538,6.098,11.31,47.27,-1.501],
  ['H',-90.162,59.589,6.096,11.31,47.37,-1.791],
  ['J',-36.183,59.562,6.139,11.31,44.,1.51],
  ['P',83.928,-6.787,6.097,12.18,48.35,-1.422],
  ['Q',83.665,-60.823,6.12,12.18,48.3,1.6],
  ['R',29.623,-60.695,6.18,12.17,62.16,-2.92],
  ['S',29.621,-114.754,6.136,12.17,48.25,.019],
  ['T',83.542,-114.877,6.089,12.18,48.23,1.543],
  ['U',83.476,-168.969,6.073,12.18,48.34,null]
]
function enamel(d,core,a,text,width,height,y,color='#f5f2df',space=36){
  const [,u,v,r]=core
  lettering(d.buildings,text,width,height,(x,h,t)=>{
    const angle=a+x/(r+.032)
    return location3(u+(r+.047+t)*Math.sin(angle),y+h,v+(r+.047+t)*Math.cos(angle))
  },color,space)
}
function bay(d,core,a,rise=0){
  const [,x,z,r]=core
  const u=x+Math.sin(a)*(r+rise),v=z+Math.cos(a)*(r+rise)
  return d.axis(u,v,u+Math.cos(a),v-Math.sin(a))
}
function band(d,x,z,r,low,high,material,color,n=64){
  const p=(a,h,rad)=>location3(x+Math.sin(a)*rad,h,z+Math.cos(a)*rad)
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n
    const t=p(a,high,r),v=p(b,high,r),l=p(a,low,r),q=p(b,low,r)
    const layer=d.layer(material)
    layer.face(l,q,v,t,color)
    layer.face(t,v,p(b,high,r-.23),p(a,high,r-.23),color)
  }
}
function emblem(d,core){
  const [,x,z,r]=core,a=.796
  const offset=location3(x,39.904,z)
  const parts=[]
  for(let i=0;i<4;i++){
    const g=crest()
    g.rotateZ(i*Math.PI/2)
    g.scale(3.277,3.277,1.81)
    const pos=g.attributes.position
    for(let j=0;j<pos.count;j++){
      const azimuth=a+pos.getX(j)/r
      const radius=r+.061+pos.getZ(j)
      const q=location3(radius*Math.sin(azimuth),pos.getY(j),radius*Math.cos(azimuth)).add(offset)
      pos.setXYZ(j,q.x,q.y,q.z)
    }
    g.computeVertexNormals()
    parts.push(g)
  }
  const m=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({color:0xf4f3e9,metalness:.275,roughness:.431}))
  m.name='Core D · crest'
  m.receiveShadow=m.castShadow=true
  d.buildings.add(m)
  for(const g of parts)g.dispose()
  Array.from('香港理工大學').forEach((t,i)=>enamel(d,core,a,t,1.024,.883,37.103-i*1.056))
  const lines=[['THE',2.355],['HONG KONG',6.481],['POLYTECHNIC',6.915],['UNIVERSITY',6.693]]
  lines.forEach(([text,w],i)=>enamel(d,core,a,text,w,.896,29.915-i*1.149,'#f4f3e9',29))
}

function stairWindows(d,core,angle){
  const b=bay(d,core,angle)
  for(let i=0;i<7;i++){
    const h=13.978+i*3.803
    b.box('frame',0,h,-.046,1.143,2.032,.298,0x382b25)
    b.box('frame',0,h,.083,.954,1.794,.055,0x1c2427,'FRLTD')
    const stroke=0x948272
    for(const k of [-1,1]){
      b.box('frame',k*.503,h,.11,.071,1.87,.124,stroke)
      b.box('frame',0,h+k*.921,.114,.941,.061,.105,stroke)
    }
    b.box('frame',0,h+.379,.113,1.005,.057,.106,stroke)
    b.box('frame',0,h-.986,.148,1.175,.104,.371,0xbfae91)
    for(let j=0;j<9;j++)b.box('frame',0,h+.414+.056*j,.152,.92,.017,.061,0x644e40,'FTD')
  }
}
function hydrants(d,core,a,h){
  for(const side of [-1,1]){
    const b=bay(d,core,a+side*.265,-.034)
    b.box('frame/solid',0,h+.966,.117,2.054,1.929,.441,0x5b4035)
    b.box('frame/solid',0,h+.953,.335,1.964,1.844,.11,0xbb3037)
    for(let j=0;j<2;j++){
      b.box('frame',j-.5,h+.98,.389,.927,1.724,.042,0xab1d26)
      b.box('frame',j-.5,h+1.739,.416,.883,.014,.031,0xdf8983)
      for(let i=0;i<6;i++)b.box('frame',j-.5,h+.223+i*.058,.425,.763,.022,.055,0x72242a,'FTD')
      b.post('frame',j?.083:-.083,h+1.117,.471,.019,.191,0xf3e3c2,9)
    }
    b.box('frame/solid',0,h+1.991,.149,2.138,.058,.608,0xb4afa4)
    b.box('frame',0,h+.083,.205,2.051,.163,.459,0x49423e)
    b.box('frame',0,h+1.425,.424,.649,.183,.034,0xf4eee2)
    b.title('FIRE',0,h+1.424,.447,.497,.178,'#9a1d27')
  }
}
export function cores(scene,campus,maps){
  for(const [group,values] of [['South',cells.slice(0,6)],['Central',cells.slice(6,9)],['North',cells.slice(9)]]){
    const d=new District(group+' · circular cores',maps,[0,16,0],[130,60,200])
    for(const core of values){
      const [letter,x,z,r,base,top,a]=core
      band(d,x,z,r+.052,top-.083,top+.013,'frame',0x837a6f)
      if(letter==='D')emblem(d,core)
      if(letter==='A'||letter==='B')stairWindows(d,core,letter==='A'?1.232:.588)
      if(a==null)continue
      const y=['A','C','D','E'].includes(letter)?11.3:base
      if(letter!=='D')enamel(d,core,a,letter,1.792,1.581,y+3.692)
      for(let j=0;j<2;j++){
        const heading=a+(j?1:-1)*.617
        const axis=bay(d,core,heading)
        axis.box('frame/solid',0,(base+top)/2,.006,.023,top-base-.137,.033,0x473a34,'FRL')
      }
      if(['S','R'].includes(letter))hydrants(d,core,a,y)
    }
    d.finish(scene,campus)
  }
}
