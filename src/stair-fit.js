import * as T from 'three'
import {flights,replacedFaces,zFaces} from './stair-layout.js'

const cos=.8697638,sin=.4934683
export function gatePoint(u,v,h){
  return new T.Vector3(-133.155+u*sin+v*cos,h,138.375+u*cos-v*sin)
}
function openEntrance(mesh){
  cutVolume(mesh,point=>{
    const x=point.x+133.155,z=point.z-138.375
    return [x*sin+z*cos+6.55,6.55-x*sin-z*cos,x*cos-z*sin-.18,17.48-x*cos+z*sin,11.30-point.y]
  })
}
export function cutVolume(mesh,planes){
  const g=mesh.geometry
  const attrs=Object.entries(g.attributes)
  const extra=attrs.map(()=>[])
  const point=new T.Vector3()
  const count=g.attributes.position.count,distances=new Array(count)
  for(let i=0;i<count;i++){
    point.fromBufferAttribute(g.attributes.position,i).applyMatrix4(mesh.matrixWorld)
    distances[i]=planes(point)
  }
  const index=[]
  function split(a,b,axis){
    const u=distances[a],v=distances[b],f=u[axis]/(u[axis]-v[axis])
    const next=distances.length
    distances.push(u.map((x,k)=>x+f*(v[k]-x)))
    attrs.forEach(([,attr],i)=>{
      const size=attr.itemSize,values=extra[i]
      for(let j=0;j<size;j++){
        const x=a<count?attr.array[a*size+j]:values[(a-count)*size+j]
        const y=b<count?attr.array[b*size+j]:values[(b-count)*size+j]
        values.push(x+(y-x)*f)
      }
    })
    return next
  }
  function emit(poly){
    for(let k=2;k<poly.length;k++)index.push(poly[0],poly[k-1],poly[k])
  }
  const faces=g.index.array
  face:for(let i=0;i<faces.length;i+=3){
    const a=faces[i],b=faces[i+1],c=faces[i+2]
    const u=distances[a],v=distances[b],w=distances[c]
    for(let k=0;k<u.length;k++){
      if(u[k]<0&&v[k]<0&&w[k]<0){
        index.push(a,b,c)
        continue face
      }
    }
    let poly=[a,b,c]
    for(let k=0;poly.length>=3&&k<u.length;k++){
      const outside=[],inside=[]
      let prev=poly[poly.length-1]
      for(const v of poly){
        if((distances[prev][k]<0)!==(distances[v][k]<0)){
          const cut=split(prev,v,k)
          outside.push(cut)
          inside.push(cut)
        }
        if(distances[v][k]<0)outside.push(v)
        else inside.push(v)
        prev=v
      }
      emit(outside)
      poly=inside
    }
  }
  if(distances.length>count)attrs.forEach(([key,a],i)=>{
    const values=new a.array.constructor(a.array.length+extra[i].length)
    values.set(a.array)
    values.set(extra[i],a.array.length)
    g.setAttribute(key,new T.BufferAttribute(values,a.itemSize,a.normalized))
  })
  g.setIndex(index)
}

const roofIds=new Set([165,184,186,192,201,211,266,281,299])
function adjustCanopy(mesh){
  const pos=mesh.geometry.attributes.position
  const inv=mesh.matrixWorld.clone().invert(),p=new T.Vector3()
  const routes=flights.filter(([id])=>roofIds.has(id)).map(([,n,y0,y1,x0,z0,x1,z1,x2,z2,x3,z3])=>{
    const x=(x0+x1)*.5,z=(z0+z1)*.5
    const dx=(x2+x3)*.5-x,dz=(z2+z3)*.5-z
    const len=Math.hypot(dx,dz)
    return {x,z,dx:dx/len,dz:dz/len,len,y0,y1,width:.5*Math.max(Math.hypot(x1-x0,z1-z0),Math.hypot(x3-x2,z3-z2))}
  })
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
    let gap=Infinity,dist=2.6
    for(const r of routes){
      const dx=p.x-r.x,dz=p.z-r.z
      const f=dx*r.dx+dz*r.dz
      const s=Math.abs(dx*r.dz-dz*r.dx)
      const d=Math.hypot(Math.max(f-r.len,-f,0),Math.max(0,s-r.width))
      if(d>=dist)continue
      dist=d
      gap=p.y-T.MathUtils.lerp(r.y0,r.y1,T.MathUtils.clamp(f/r.len,0,1))
    }
    if(gap>1.34&&gap<2.34){
      p.y+=Math.min(.67,2.45-gap)
      p.applyMatrix4(inv)
      pos.setXYZ(i,p.x,p.y,p.z)
    }
  }
  pos.needsUpdate=true
  mesh.geometry.computeBoundingSphere()
  mesh.geometry.computeBoundingBox()
}

function* adjustVertices(mesh,transform){
  const geometry=mesh.geometry
  const pos=geometry.attributes.position
  const inv=mesh.matrixWorld.clone().invert()
  const p=new T.Vector3()
  for(let i=0;i<pos.count;i++){
    if(i&&i%32768===0)yield
    p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
    if(!transform(p))continue
    p.applyMatrix4(inv)
    pos.setXYZ(i,p.x,p.y,p.z)
  }
  pos.needsUpdate=true
  yield
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}

const overlaps={
  B36556:{'030':[155],'053':[194],'056':[187],'059':[226]},
  B36593:{'001':[406],'002':[406],'004':[406],'005':[73,406]},
  I36401:{'005':[163]},
  I36630:{'007':[421],'014':[192,201],'017':[184],'018':[186,211]}
}
export function clearRamp(mesh,id){
  const [,,lo,hi,x0,z0,x1,z1,x2,z2,x3,z3]=flights.find(f=>f[0]===id)
  const corners=[[x0,z0],[x1,z1],[x3,z3],[x2,z2]]
  const sign=Math.sign((x1-x0)*(z2-z0)-(x2-x0)*(z1-z0))
  const edges=corners.map(([x,z],i)=>{
    const [u,v]=corners[(i+1)%4],k=sign/Math.hypot(u-x,v-z)
    return p=>k*((u-x)*(p.z-z)-(v-z)*(p.x-x))
  })
  cutVolume(mesh,p=>[...edges.map((dist,i)=>dist(p)+(id===406&&i%2?.205:-.002)),p.y-lo-.003,hi+.18-p.y])
}

export function fitStairs(solid){
  const batches=fitStairBatches(solid)
  while(!batches.next().done){}
}

export function* fitStairBatches(solid){
  solid.updateMatrixWorld(true)
  const meshes=[]
  solid.traverse(o=>{if(o.isMesh&&o.material.userData.detail)meshes.push(o)})
  for(const o of meshes){
    const source=o.material.userData.detail
    const match=/^B365561835502063A0_(\d{3})\./.exec(source)
    const z=/^B365291865802063A0_(\d{3})\./.exec(source)
    const faces=match?replacedFaces[match[1]]:z&&zFaces[z[1]]
    if(faces){
      const removed=new Set(faces)
      const original=o.geometry.index.array
      const updated=[]
      for(let j=0;j<original.length;j+=3){
        if(!removed.has(j/3))updated.push(original[j],original[j+1],original[j+2])
      }
      o.geometry.setIndex(updated)
    }
    if(/^B365561835502063A0_0(11|32|34)\./.test(source))openEntrance(o)
    if(/^B365561835502063A0_0(10|11|15)\./.test(source)){
      cutVolume(o,p=>{
        const dx=p.x-68.55,dz=p.z-64
        const d=-.866*dx+.5*dz,u=-.5*dx-.866*dz
        return [d-12.40,16.23-d,u+.43,1.55-u,p.y-12.135,13.01-p.y]
      })
    }
    if(source.startsWith('B365931850802063A0_001.')){
      yield* adjustVertices(o,p=>{
        const x=p.x+11.1865,z=p.z+125.6509
        const d=-.617*x-.787*z,u=.787*x-.617*z
        if(d<-.51||d>2.91||u>-.29||u<-.63||p.y<7.4||p.y>10.8)return false
        p.x-=.045
        p.z+=.036
        return true
      })
    }
    if(match&&/^(002|009|010|011|014|031)$/.test(match[1])){
      const c=Math.cos(.27053),s=Math.sin(.27053)
      cutVolume(o,p=>{
        const u=c*p.x+s*p.z,v=c*p.z-s*p.x
        return [u-72.57,75.115-u,v-28.13,32.42-v,p.y-10.51,12.4-p.y]
      })
    }
    if(match&&match[1]==='004'){
      const c=Math.cos(.27053),s=Math.sin(.27053)
      yield* adjustVertices(o,p=>{
        const u=c*p.x+s*p.z,v=c*p.z-s*p.x
        if(u<20.23||u>20.84||p.y<4.69||p.y>8.58)return false
        const delta=Math.abs(v+143.32)<.26?-.53:Math.abs(v+139.93)<.26?.32:0
        if(!delta)return false
        p.x-=s*delta
        p.z+=c*delta
        return true
      })
    }
    if(match&&match[1]==='030'){
      const c=Math.cos(.27053),s=Math.sin(.27053)
      for(const axis of [-143.015,-140.46]){
        cutVolume(o,p=>{
          const u=c*p.x+s*p.z,v=c*p.z-s*p.x
          return [u-20.83,35.63-u,v-axis+.617,axis+.617-v,p.y-4.71,12.18-p.y]
        })
      }
    }
    if(match&&(match[1]==='014'||match[1]==='015')){
      const c=Math.cos(.27053),s=Math.sin(.27053)
      cutVolume(o,p=>{
        const u=c*p.x+s*p.z,v=c*p.z-s*p.x
        return [u-38.87,42.73-u,v+144.95,-133.59-v,p.y-12.3,15.92-p.y]
      })
    }
    if(z&&['001','004','007'].includes(z[1])){
      yield* adjustVertices(o,p=>{
        const x=p.x+79.800,z=p.z+211.413
        const d=.278*x-.9606*z,u=.9606*x+.278*z
        if(d<.21||d>3.86||u<.12||u>.54||p.y<14.51)return false
        p.x+=.9606*(.649-u)
        p.z+=.278*(.649-u)
        return true
      })
    }
    if(z&&['001','002','004','005'].includes(z[1])){
      cutVolume(o,p=>{
        const x=p.x+20.2982,z=p.z+271.1329
        const d=.28074*x-.95979*z,u=.95979*x+.28074*z
        return [u-1.732,3.544-u,d+1.11,14.42-d,p.y-16.798,24.25-p.y]
      })
      cutVolume(o,p=>{
        const x=p.x+23.24,z=p.z+270.573
        const d=.278*x-.9606*z,u=.9606*x+.278*z
        return [1.19+u,1.19-u,d+1.27,.1-d,p.y-12.116,14.49-p.y]
      })
    }
    const group=overlaps[source.slice(0,6)]?.[source.split('_')[1]?.slice(0,3)]
    if(group?.includes(406))yield* adjustVertices(o,p=>{
      if(p.x<60.5||p.x>63.35||p.y<15.8||p.y>17.25||p.z< -177.62||p.z> -173.17)return false
      const level=15.89+.52*(63-p.x)
      if(p.y<level)return false
      p.y=level
      return true
    })
    if(group)for(const id of group)clearRamp(o,id)
    if(source.startsWith('T36000180000106E12_001.')){
      yield* adjustVertices(o,p=>{
        if(Math.abs(p.x+75.524)<.02&&Math.abs(p.z-162.987)<.02){
          p.y=10.134
          return true
        }
        if(p.x>-77&&p.x< -73&&p.z>165.3&&p.z<167.21&&p.y>9.398&&p.y<10.2){
          p.y=9.398
          return true
        }
        if(p.x>=98.4&&p.x<100.3&&p.z>=-233.3&&p.z< -229.1&&p.y>4.08&&p.y<4.23){
          p.y=4.08
          return true
        }
        const x=p.x+78.624,z=p.z+212.642
        const d=.9668*x+.255*z,u=-.255*x+.9668*z
        if(d<-2.2||d>20||u<-3.55||u>7.01)return false
        p.y=Math.min(p.y,5.96+T.MathUtils.clamp((d-1.6)/2.38,0,1)*1.56)
        return true
      })
    }
    if(source.startsWith('I366301824103063A0_'))adjustCanopy(o)
    yield
  }
}
