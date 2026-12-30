import * as T from 'three'
import {layer} from './bridges.js'
import {Batch,satin} from './fabric.js'
import {leafLight} from './botany.js'
import {windows} from './glazing.js'

const c=.66013171,s=.75114987
const at=(d,t,h)=>new T.Vector3(16.677+c*d+s*t,h,-152.536-s*d+c*t)
const up=(p,h)=>p.clone().setY(p.y+h)
const mix=(p,q,f)=>p.clone().lerp(q,f)
const front=[
  [-20.60,17.94,18.23],[-10.44,17.43,19.01],[-10.05,17.42,19.01],[-7.97,17.47,19.19],
  [-6.59,17.50,19.30],[-3.67,17.69,19.30],[-1,18.05,19.37],[2.11,18.64,19.47],[5.49,19.45,19.40],
  [8.22,20.27,19.32],[9.22,20.57,19.29],[10.22,20.87,19.22],[13.18,21.75,19.01],[16.36,22.74,18.82],
  [18.65,23.41,18.66],[20.66,24.02,18.52]
]
const rear=[
  [-19.71,25.65,18.39],[-16.3,25.69,18.59],[-12.71,25.71,18.91],[-9.74,25.75,19.09],
  [-8.54,25.77,19.16],[-5.39,25.85,19.34],[-2.93,25.92,19.39],[-.48,26.13,19.46],
  [2.56,26.46,19.41],[6.14,26.64,19.26],[8.2,26.96,19.15],[12.02,27.60,19.04],
  [16.19,28.55,18.8],[19.20,29.33,18.55]
]
const silver=0xc4c6c3,charcoal=0x485257,steel=0x89969a
function glazing(edge,side,frame,panes,guard){
  const isFront=side===-1
  const node=(i,push=.115)=>{
    const [d,t,h]=edge[i]
    const H=isFront?14.51:12.96
    const floor=isFront?H-.66*T.MathUtils.clamp((-8-d)/6,0,1)-.36*T.MathUtils.clamp((d-16)/5,0,1):H
    return [at(d,t+side*push,floor),at(d,t+side*push,h)]
  }
  let module=0
  for(let i=1;i<edge.length;i++){
    const [a,p]=node(i-1),[b,q]=node(i)
    const [d]=edge[i]
    const shift=(pt,delta)=>pt.clone().addScaledVector(at(0,1,0).sub(at(0,0,0)),side*delta)
    const top=pt=>up(pt,-1.13)
    const door=isFront&&(i===10||i===11)
    const glazed=isFront?d>5.5:d> -2.93
    const n=Math.max(1,Math.round(a.distanceTo(b)/1.47))
    frame.beam(up(p,-.48),up(q,-.48),.31,1.055,0xc6c6bf)
    frame.beam(up(p,-.985),up(q,-.985),.335,.057,0x969a99)
    frame.beam(up(p,.016),up(q,.016),.347,.078,silver)
    frame.beam(top(p),top(q),.172,.29,charcoal)
    frame.beam(up(a,-.117),up(b,-.117),.161,.225,0x535f61)
    for(const h of [.066,.49,.886])frame.beam(shift(up(p,-h),.158),shift(up(q,-h),.158),.011,.012,0x858987)
    for(let j=0;j<n;j++,module++){
      const L=j/n,R=(j+1)/n
      const l=mix(a,b,L),r=mix(a,b,R),u=mix(p,q,L),v=mix(p,q,R)
      const lt=top(u),rt=top(v)
      const l0=up(l,-.036),r0=up(r,-.036)
      frame.beam(shift(up(u,-.04),.158),shift(up(u,-.976),.158),.011,.012,0x777e7b)
      guard.beam(l0,lt,.065,.127,glazed?charcoal:0x647176)
      if(i===edge.length-1&&j===n-1)guard.beam(r0,rt,.078,.141,charcoal)
      if(glazed){
        const [A,B,U,V]=isFront?[r0,l0,rt,lt]:[l0,r0,lt,rt]
        const tint=door?0xa8ccd6:[0x90b0bd,0x98b9c1,0x87aaba][module%3]
        const x=module*.5
        panes.face(A,B,V,U,tint,[x,0,x+.5,0,x+.5,1,x,1])
        const h=door?2.49:2.52
        frame.beam(up(l,h),up(r,h),.119,.052,charcoal)
        frame.beam(l,r,.134,.138,steel)
        if(isFront){
          for(const y of [.987,1.032])frame.beam(shift(up(l,y),.029),shift(up(r,y),.029),.009,.017,0xc6d4d4)
          if(door){
            const leaf=i===10?r:l
            const edge=mix(leaf,i===10?l:r,.096)
            guard.beam(shift(l,.066),shift(up(l,h),.066),.053,.055,silver)
            guard.beam(shift(r,.066),shift(up(r,h),.066),.053,.055,silver)
            frame.beam(shift(up(l,h),.066),shift(up(r,h),.066),.065,.096,silver)
            for(const y of [.84,1.53])guard.pipe(up(edge,y),shift(up(edge,y),.16),.023,steel)
            guard.pipe(shift(up(edge,.717),.157),shift(up(edge,1.649),.157),.022,silver,10,true)
          }
        }
      }else{
        const shade=[0x4e5d62,0x546268,0x515e63][module%3]
        guard.panel(l0,r0,rt,lt,shade)
        frame.beam(up(l,.12),up(r,.12),.11,.24,charcoal)
        for(const height of [1.21,2.48])frame.beam(up(l,height),up(r,height),.05,.02,0x343f40)
        if(isFront&&d>=-7.97){
          for(const y of [.33,1.08,1.39,2.32,2.66]){
            const p=shift(up(l,y),.062)
            frame.pipe(p,shift(p,.019),.018,silver,6,'top')
          }
        }
        if(!isFront||d< -7.95)for(let row=0;row<13;row++){
          const y=.315+.059*row
          frame.beam(shift(up(l,y),.041),shift(up(r,y),.041),.086,.025,0x677578)
        }
      }
      const root=shift(u,-.32),end=shift(v,-.32)
      guard.beam(up(root,-.04),up(root,.79),.036,.042,steel)
      frame.beam(up(root,.029),up(end,.029),.483,.12,0xc5c5ba)
      frame.beam(up(root,.074),up(root,.135),.112,.117,charcoal)
      if(i===edge.length-1&&j===n-1)guard.beam(up(end,-.04),up(end,.79),.036,.042,steel)
      for(const height of [.36,.77])guard.pipe(up(root,height),up(end,height),.023,silver,6)
    }
  }
}

function roof(model,scene,frame,guard,maps){
  const p=[],uv=[],indices=[]
  model.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry,index=g.index.array
    const read=i=>new T.Vector3().fromBufferAttribute(g.attributes.position,index[i]).applyMatrix4(o.matrixWorld)
    for(let i=0;i<index.length;i+=3){
      const a=read(i),b=read(i+1),d=read(i+2)
      if(Math.min(a.y,b.y,d.y)<18.15||Math.abs(T.Triangle.getNormal(a,b,d,new T.Vector3()).y)<.93)continue
      for(const point of [a,b,d]){
        indices.push(p.length/3)
        p.push(point.x,point.y+.018,point.z)
        uv.push(point.x/3.72,point.z/3.72)
      }
    }
  })
  if(indices.length){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const turf=new T.Mesh(geometry,new T.MeshLambertMaterial({map:maps.lawn,color:0xa2b37b,side:T.DoubleSide}))
    turf.name='Terraces · green roof'
    turf.receiveShadow=true
    scene.add(turf)
  }
  const ends=[
    [front[0],[-20,19.8,18.29],[-21.4,20.29,18.17],rear[0]],
    [front.at(-1),[21.82,24.37,18.43],[20.3,29.62,18.46],rear.at(-1)]
  ]
  for(const path of ends)for(let i=1;i<path.length;i++){
    const a=at(...path[i-1]),b=at(...path[i])
    guard.beam(up(a,-.458),up(b,-.458),.39,1.02,silver)
    if(i===1||i===path.length-1){
      const pt=i===1?a:b
      for(const height of [.36,.77]){
        const tip=up(pt,height)
        guard.pipe(tip,tip.clone().addScaledVector(at(0,1,0).sub(at(0,0,0)),i===1?.205:-.205),.023,silver,6)
      }
    }
    frame.beam(up(a,.026),up(b,.026),.414,.055,steel)
    const n=Math.ceil(a.distanceTo(b)/1.5)
    for(let j=0;j<=n;j++){
      const p=mix(a,b,j/n)
      guard.beam(p,up(p,.78),.038,.041,steel)
    }
    for(const h of [.36,.77])guard.pipe(up(a,h),up(b,h),.023,silver,6)
  }
}

const planter=[
  [-12.624,10.803,-10.537,10.74,-9.843,10.87],
  [-10.735,1.234,-9.138,1.481,-8.43,1.644],
  [-9.793,-.705,-8.551,-.151,-7.92,.2],
  [-7.99,-2.29,-7.39,-1.58,-6.86,-1.09]
]
function garden(scene,frame,guard,maps){
  const mulch=layer(),leaves=new Batch(),low=new Batch()
  let seed=47
  const random=()=>(seed=Math.imul(seed,16807)>>>0)/4294967296
  const rows=planter.map(([d,t,e,u,f,v])=>[at(d,t,14.837),at(e,u,14.837),at(f,v,15.104)])
  for(let i=1;i<rows.length;i++){
    const [a,b,c]=rows[i-1],[p,q,r]=rows[i]
    mulch.panel(a,p,q,b,0xab8e76)
    frame.beam(a,p,.106,.092,0xc4c3bb)
    frame.beam(up(b,.253),up(q,.253),.067,.044,charcoal)
    frame.beam(c,r,.08,.052,steel)
    const n=Math.ceil(a.distanceTo(p)/1.42)
    for(let j=0;j<n;j++){
      const root=mix(c,r,j/n)
      guard.pipe(root,up(root,.628),.024,steel)
      guard.pipe(root,up(root,.041),.05,charcoal,8,'top')
    }
    guard.pipe(up(c,.624),up(r,.624),.035,silver,10)
    for(let j=0,count=a.distanceTo(p)*33;j<count;j++){
      const root=mix(mix(a,b,.12+random()*.74),mix(p,q,.12+random()*.74),random())
      const small=j%3===0
      const size=small?.27+random()*.19:.52+random()*.51
      const phase=random()*Math.PI
      for(let k=0;k<3;k++){
        const angle=phase+k*Math.PI/3
        const across=new T.Vector3(Math.cos(angle),0,Math.sin(angle)).multiplyScalar(size*.49)
        const top=up(root,size*(.58+.28*random())).add(new T.Vector3(-across.z,0,across.x).multiplyScalar(.38+random()*.58))
        const lo=up(root,-.08)
        const tone=[0x92ac77,0xcad997,0x94b78a,0xf1f8ca,0xe0edb3][j%5]
        const group=small?low:leaves
        group.face(lo.clone().sub(across),lo.clone().add(across),top.clone().add(across),top.clone().sub(across),tone,[0,0,1,0,1,1,0,1])
      }
    }
  }
  for(const [a,b] of [rows[0],rows.at(-1)])frame.beam(a,b,.1,.088,0xc4c3bb)
  const end=rows.at(-1)[2]
  guard.pipe(end,up(end,.628),.024,steel)
  guard.pipe(end,up(end,.041),.05,charcoal,8,'top')
  mulch.mesh(scene,new T.MeshLambertMaterial({map:maps.mulch,vertexColors:true,side:T.DoubleSide}),'Terraces · soil')
  for(const [batch,map,name] of [[low,maps.ficus,'ground cover'],[leaves,maps.banyan,'planting']]){
    const branches=new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:.42,side:T.DoubleSide})
    leafLight(branches,.69)
    batch.flush(scene,branches,'Terraces · '+name)
  }
}

export function terraces(scene,campus,maps){
  const probe=windows(maps,at(3.6,16.17,16.123),new T.Vector3(21,8,20))
  probe.resolution=512
  const model=campus.children.find(o=>o.name.startsWith('B3659518489'))
  if(!model)return probe
  model.updateWorldMatrix(true,true)
  const frame=layer(),guard=layer(true),panes=new Batch()
  glazing(front,-1,frame,panes,guard)
  glazing(rear,1,frame,panes,guard)
  roof(model,scene,frame,guard,maps)
  garden(scene,frame,guard,maps)
  const metal=satin(maps)
  metal.side=T.DoubleSide
  frame.mesh(scene,metal,'Terraces · frames')
  guard.mesh(campus,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.37,metalness:.26}),'Terraces · rails')
  panes.flush(campus,probe.glass,'Terraces · glass')
  return probe
}
