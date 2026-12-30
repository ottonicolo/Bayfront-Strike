import * as T from 'three'
import {leafLight} from './botany.js'

const {cos,sin,PI}=Math
const point=(x,h,z)=>new T.Vector3(-x,h,-z)
const axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1)
const trees=[
  [96,195.4,5.192,3.23,10.72],[93.12,201.2,5.054,4.47,12.45],[97.15,207.8,5.033,3.93,10.12],
  [86.22,208.91,5.176,4.67,12.86],[80.47,213.82,5.351,4.02,10.35],[91.35,214.31,5.27,5.68,13.32],
  [97.14,219.17,5.163,3.95,10.55],[84.38,220.32,5.228,4.26,11.91],[91.52,224.72,5.078,4.79,12.73],
  [98.19,228,4.983,4.64,13.03],[88.47,229.91,5.071,3.37,9.02],[94.33,235.04,4.954,4.04,10.01],
  [67.44,230.74,5.412,3.57,11.74],[70.77,234.44,5.326,3.51,10.72],[65.11,223.71,6.26,2.68,8.1]
]
const beds=[
  [[100.63,190.21],[101.89,235.4],[90.4,242.6],[73.68,214.8]],
  [[63.2,221],[76.6,236.6],[64.1,236.8]]
]

function soil(campus,group,map){
  const pos=[],uv=[],tint=[],matrix=new T.Matrix4().makeRotationY(.2817)
  function bed(poly,edges){
    for(let i=0;i<edges.length;i++){
      const [x,z]=edges[i],[X,Z]=edges[(i+1)%edges.length]
      const dist=p=>(Z-z)*(p.x+x)-(X-x)*(p.z+z)
      let a=poly[poly.length-1],da=dist(a)
      const keep=[]
      for(const b of poly){
        const db=dist(b)
        if((db>=0)!==(da>=0))keep.push(a.clone().lerp(b,da/(da-db)))
        if(db>=0)keep.push(b)
        a=b;da=db
      }
      if(keep.length<3)return
      poly=keep
    }
    for(let i=1;i<poly.length-1;i++){
      const a=poly[0],b=poly[i],c=poly[i+1]
      const area=(c.x-a.x)*(b.z-a.z)-(b.x-a.x)*(c.z-a.z)
      if(Math.abs(area)<.0002)continue
      for(const p of area>0?[a,b,c]:[a,c,b]){
        pos.push(p.x,p.y+.024,p.z)
        uv.push(p.x*.68,p.z*.68)
        let light=.86
        for(const [x,z] of trees)light=Math.min(light,.48+.051*((p.x+x)**2+(p.z+z)**2))
        tint.push(light*.72,light*.89,light*.54)
      }
    }
  }
  campus.traverse(o=>{
    if(!o.isMesh||!o.material.userData.detail?.startsWith('T36000'))return
    const {index,attributes:{position:p}}=o.geometry
    const transform=matrix.clone().multiply(o.matrixWorld)
    const q=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
    const read=(vec,j)=>vec.fromBufferAttribute(p,index?index.getX(j):j).applyMatrix4(transform)
    for(let i=0;i<(index?.count??p.count);i+=3){
      read(a,i);read(b,i+1);read(c,i+2)
      q.copy(a).min(b).min(c)
      if(q.x>-63||q.z> -192||q.y>9)continue
      q.copy(a).max(b).max(c)
      if(q.x< -102||q.z< -243)continue
      for(const edges of beds)bed([a,b,c],edges)
    }
  })
  if(!pos.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  g.computeVertexNormals()
  const mat=new T.MeshLambertMaterial({map,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  const mesh=new T.Mesh(g,mat)
  mesh.name='Z · forest floor'
  mesh.receiveShadow=true
  group.add(mesh)
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
  return p=>{
    ray.ray.origin.set(p.x,12,p.z)
    return ray.intersectObject(mesh,false)[0]?.point.y
  }
}

function grove(campus,group,maps,batch){
  const ground=soil(campus,group,maps.mulch)
  const bark=batch(new T.MeshLambertMaterial({map:maps.bark||null,vertexColors:true,side:T.DoubleSide}))
  const leaves=batch(leafLight(new T.MeshLambertMaterial({map:maps.banyan,vertexColors:true,side:T.DoubleSide,alphaTest:.432}),.59))
  let seed=430
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const offset=(a,t,r,h)=>a.clone().add(new T.Vector3(r*cos(t),h,r*sin(t)))
  const tones=[0xd2daaa,0xc5c676,0xc1daac,0xb6c4ae,0xbdd298,0x86a274]
  function limb(a,b,r,s,n){
    const dir=b.clone().sub(a).normalize()
    const u=dir.clone().cross(Math.abs(dir.y)>.924?axisZ:axisY).normalize()
    const w=dir.clone().cross(u)
    const at=(p,i,d)=>p.clone().addScaledVector(u,d*cos(i*2*PI/n)).addScaledVector(w,d*sin(i*2*PI/n))
    for(let j=0;j<n;j++)bark.put(at(a,j,r),at(a,j+1,r),at(b,j+1,s),at(b,j,s),0xb4a692,.74)
  }
  function spray(p,r,t,tilt,roll,color){
    const u=new T.Vector3(cos(t),0,sin(t))
    const v=new T.Vector3(-sin(t)*sin(tilt),cos(tilt),cos(t)*sin(tilt))
    const corner=(a,b)=>p.clone().addScaledVector(u,r*(a*cos(roll)-b*sin(roll))).addScaledVector(v,r*(a*sin(roll)+b*cos(roll)))
    leaves.put(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),color,r*2)
  }
  function canopy(p,r,id){
    for(let i=0;i<13;i++){
      const t=i*2.39996+random()*.51,a=(i-6)*.156
      const center=offset(p,t,r*.422*Math.sqrt(1-a*a),r*a*.45)
      spray(center,(.67+.18*random())*r,t+PI*.5,a*1.43+random()*.45,random()*PI*2,tones[i<4?5:(id+i%3)%5])
    }
  }
  for(const [x,z,y,r,h] of trees){
    const id=Math.floor(random()*5),base=point(x,y,z),start=offset(base,0,0,-.51)
    const shoulder=offset(base,random()*6,.164,h*.286)
    const fork=offset(shoulder,random()*6,.361,h*.259)
    const tip=offset(fork,random()*6,.213,h*.26)
    limb(start,shoulder,r*.069,r*.048,9)
    limb(shoulder,fork,r*.048,r*.037,7)
    limb(fork,tip,r*.037,r*.014,6)
    for(let i=0;i<7;i++){
      const t=i*2.39996+.4*random()
      const from=shoulder.clone().lerp(fork,i*.164)
      const elbow=offset(from,t,r*.31,h*(.134+.035*random()))
      const head=offset(elbow,t+.54*(random()-.5),r*(.21+.103*random()),h*(.119+.09*random()))
      limb(from,elbow,r*.038,r*.023,5)
      limb(elbow,head,r*.023,r*.009,4)
      canopy(head,r*(.33+.081*random()),id)
    }
    canopy(tip,r*.438,id)
    for(let i=0;i<39;i++){
      const t=i*2.39996,d=.34+random()*2.30
      const p=offset(base,t,d,0)
      const scale=.52+.43*random(),tilt=random()*.49,roll=random()*.58-.29
      const height=ground?.(p)
      if(ground&&height==null)continue
      p.y=(height??y)+scale*.51
      spray(p,scale,t+PI*.5,tilt,roll,tones[3+i%3])
    }
  }
  bark.addTo(group)
  leaves.addTo(group)
}

export function zCourt(campus,root,maps,{batch,front,east,wall,layers}){
  const group=new T.Group()
  group.name='Z · south grove'
  root.add(group)
  grove(campus,group,maps,batch)
  const metal=0,stone=2
  const ash=0x899193,zinc=0xb6bab9,steel=0x51595c,shadow=0x2e3437
  function cladding(side,lo,hi){
    const n=Math.max(1,Math.round(side.width/1.68)),w=side.width/n
    side.rect(0,side.width,lo,hi,0,steel)
    for(let i=0;i<n;i++)for(let j=0;j<2;j++){
      const h=(hi-lo-.058)/2
      side.rect(i*w+.007,w-.014,lo+.033+h*j,lo+.019+h*(j+1),.014,i%4?0xb8baba:0xb3b6b8)
    }
    side.rect(0,side.width,lo-.044,lo+.036,.053,ash,metal,-.121)
    side.rect(0,side.width,hi-.094,hi-.023,.052,0x646b70,metal,-.075)
  }
  cladding(front(117.11,100.556,189.02,.036),15.82,16.516)
  cladding(front(117.08,101.002,189.58,.055),14.49,15.807)
  cladding(east(188.983,215.39,100.63,.049),15.82,16.517)
  cladding(east(189.517,215.39,101.09,.075),14.49,15.806)
  cladding(front(135.18,117.07,181.2,.043),14.55,16.424)
  cladding(east(181.20,184.68,117.07,.052),14.55,16.425)
  const side=east(189.719,209.27,103.26,.065)
  side.rect(0,side.width,4.81,14.427,.009,0x86877f,stone)
  for(let i=0;i<8;i++)side.rect(i*side.width/8+.008,side.width/8-.016,4.81,14.427,.027,0xc8c6bf,stone)
  side.rect(0,side.width,5.11,5.68,.052,0x8f8c82,stone,-.025)
  for(let i=0;i<3;i++){
    const u=2.05+i*4.936
    side.rect(u,3.31,8.53,13.16,.058,shadow,metal,.021)
    for(let j=0;j<18;j++)side.rect(u,3.31,8.55+j*.256,8.624+j*.256,.091,steel)
  }
  const column=front(105.36,103.176,189.818,.069)
  column.rect(0,column.width,4.81,14.48,.018,0xcaccc8,stone)
  column.rect(0,column.width,5.043,5.68,.038,0x8f8c82,stone,-.025)
  const bay=front(110.19,105.11,189.824,.056)
  bay.rect(0,bay.width,11.167,14.442,.012,0x20272b)
  for(let i=0;i<14;i++)bay.rect(0,bay.width,11.19+i*.224,11.257+i*.224,.035,0x484c4c)
  for(let i=0;i<5;i++){
    const u=.159+.984*i
    bay.rect(u,.708,13.623,14.339,.152,zinc,metal,-.003)
    for(let j=0;j<6;j++)bay.rect(u+.04,.628,13.681+.103*j,13.729+.103*j,.163,steel)
    bay.rect(u+.016,.666,11.183,12.295,.246,0x292f32)
    bay.rect(u+.01,.056,11.19,12.41,.274,ash,metal,.11)
  }
  for(const y of [11.34,11.93,12.34])bay.rect(.124,4.834,y,y+.069,.289,ash,metal,.178)
  const doors=front(109.35,105.38,193.005,.112)
  doors.rect(0,doors.width,6.84,11.178,.04,steel)
  for(let i=0;i<30;i++)doors.rect(i*.132,.056,6.866,11.15,.11,0xcfc8b8,metal,.038)
  for(const h of [7.02,8.77,10.89])doors.rect(0,doors.width,h,h+.078,.136,zinc)
  front(109.35,104.885,188.783,.018).rect(0,4.465,4.81,8.039,.047,0xada799,stone)
  east(188.71,189.83,104.932,.027).rect(0,1.12,4.81,8.039,.014,0xbdb7b0,stone)
  east(189.817,192.98,105.318,.06).rect(0,3.163,6.841,11.17,.017,0xb4aea7,stone)
  const inner=front(110.91,110.19,189.777,.042)
  inner.rect(0,.72,10.864,14.421,.018,0xbeb7b3,stone)
  const cap=east(184.45,189.02,114.49,.068)
  cap.rect(0,cap.width,13.799,17.01,.021,0xb8b9ae,stone)
  const innerRail=front(109.32,105.43,189.43,.063)
  innerRail.fence(8.037,.945)
  east(183.84,189.14,109.25,.062).rect(0,5.3,5.113,9.808,.063,0xc2bfb4,stone)
  const block=front(114.49,110.71,192.919,.137)
  block.rect(0,block.width,8.729,14.424,.085,0xbab7a9,stone)
  const pipes=east(185.12,189.85,114.091,.048)
  pipes.rect(0,pipes.width,8.77,14.433,.086,0xb0aca4,stone)
  const parapet=front(117.55,114.395,184.57,.061)
  parapet.rect(0,parapet.width,13.747,17.01,.028,0xc5beab,stone)
  function duct(a,b,r,c){
    const d=b.clone().sub(a).normalize()
    const u=d.clone().cross(Math.abs(d.y)>.95?axisZ:axisY).normalize(),w=d.clone().cross(u)
    const pp=(o,k)=>o.clone().addScaledVector(u,r*cos(k*PI/4)).addScaledVector(w,r*sin(k*PI/4))
    for(let i=0;i<8;i++)layers[metal].put(pp(a,i),pp(a,i+1),pp(b,i+1),pp(b,i),c)
  }
  function manifold(path,r){
    let prev=null
    for(let i=0;i<path.length;i++){
      const a=path[Math.max(0,i-1)],p=path[i],b=path[Math.min(path.length-1,i+1)]
      const incoming=p.clone().sub(a).normalize(),outgoing=b.clone().sub(p).normalize()
      const axis=incoming.add(outgoing).normalize()
      const scale=1/Math.max(.69,axis.dot(i?p.clone().sub(a).normalize():outgoing))
      const u=axis.cross(axisY).multiplyScalar(scale*r)
      const ring=Array.from({length:8},(_,k)=>p.clone().addScaledVector(u,cos(k*PI/4)).addScaledVector(axisY,r*sin(k*PI/4)))
      if(prev)for(let j=0;j<8;j++)layers[metal].put(prev[j],prev[(j+1)%8],ring[(j+1)%8],ring[j],zinc)
      prev=ring
    }
  }
  for(const [y,r] of [[10.42,.076],[10.81,.092],[11.03,.081],[12.35,.176],[12.85,.115],[13.19,.106]]){
    const a=point(117.36,y,184.869),b=point(113.47,y,184.869)
    const c=point(113.15,y,185.189),d=point(113.15,y,188.94),e=point(112.89,y,189.2)
    const f=point(111.17,y,189.2),g=point(110.91,y,189.46)
    manifold([point(117.63,y,185.4),point(117.63,y,185.139),a,b,c,d,e,f,g,point(110.91,y,190.1)],r)
    for(const x of [116.44,114.58])duct(point(x,y,184.869),point(x-.107,y,184.869),r+.027,steel)
    for(const z of [185.44,187.34,188.62])duct(point(113.15,y,z),point(113.15,y,z+.104),r+.027,steel)
  }
  for(const z of [.31,2.21,3.46]){
    pipes.rect(z,.091,10.266,13.456,1.19,steel,metal,1.13)
    for(const y of [10.24,12.065,13.45])pipes.rect(z,.095,y,y+.084,1.269,steel,metal,-.154)
  }
  const rail=wall(-117.47,-180.42,-109.75,-184.4,.054)
  rail.rect(0,rail.width,6.94,8.751,.083,0xa5a59d,stone,-.091)
  rail.rect(0,rail.width,8.608,8.753,.11,ash,metal,-.18)
  const edge=[[134.75,173.05],[126.54,175.85],[121.58,177.84],[117.47,179.66]]
  for(let i=1;i<edge.length;i++){
    const [a,b]=edge[i-1],[c,d]=edge[i]
    const panel=wall(-a,-b,-c,-d,.09)
    const n=Math.round(panel.width/1.59)
    panel.rect(0,panel.width,6.44,11.873,.009,0xb5b4af,stone,-.16)
    panel.rect(0,panel.width,8.698,11.863,.026,0x787978)
    for(let j=0;j<n;j++){
      const u=j*panel.width/n
      panel.rect(u,.031,8.697,11.885,.052,0xb3b5b9,metal,-.094)
      for(let k=1;k<13;k++)panel.rect(u+panel.width*k/(13*n),.014,8.719,11.848,.033,0x999a98)
      panel.rect(u,panel.width/n,10.25,10.296,.052,0xb2b3ae,metal,-.038)
    }
    for(const h of [8.74,11.82])panel.rect(0,panel.width,h,h+.061,.072,zinc,metal,-.171)
  }
  const back=wall(-117.47,-179.66,-117.47,-180.45,.056)
  back.rect(0,back.width,7.48,11.87,.029,0xb5b4af,stone,-.084)
  const pole=wall(-109.645,-184.98,-109.473,-184.98,.048)
  pole.rect(0,.172,9.693,13.08,.094,ash,metal,-.088)
  pole.rect(-.18,.532,12.74,13.12,.154,steel,metal,-.113)
  pole.rect(-.136,.444,12.803,13.06,.167,0xe9e6d9)
}
