import {BufferGeometry,DoubleSide,Float32BufferAttribute,Line3,Matrix4,Ray,Triangle} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {checkClearance} from './routes-clearance.js'
import {checkStation} from './routes-station.js'
import {Motion} from '../src/motion.js'

export function routeSurfaces(scene,campus){
  const vertices=[],names=[],face=new Triangle(),m=new Matrix4(),instance=new Matrix4()
  for(const group of scene.children){
    if(group===campus)continue
    group.traverseVisible(o=>{
      if(!o.isMesh||o.material.visible===false||o.material.alphaTest>0)return
      const name=[group===o?null:group.name,o.name,o.material.name].filter(Boolean).join(' / ')
      if(/leaves|trees|ferns|foliage|planting|grass/i.test(name))return
      const minArea=name.includes('Hung Hom')?0:.08
      const g=o.geometry,pos=g.attributes.position,index=g.index?.array
      for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
        m.copy(o.matrixWorld)
        if(o.isInstancedMesh){o.getMatrixAt(i,instance);m.multiply(instance)}
        for(let j=0;j<(index?.length??pos.count);j+=3){
          face.a.fromBufferAttribute(pos,index?index[j]:j).applyMatrix4(m)
          face.b.fromBufferAttribute(pos,index?index[j+1]:j+1).applyMatrix4(m)
          face.c.fromBufferAttribute(pos,index?index[j+2]:j+2).applyMatrix4(m)
          const {a,b,c}=face
          if(Math.min(a.y,b.y,c.y)>30||Math.max(a.y,b.y,c.y)<4||face.getArea()<minArea)continue
          if(name.includes('Skyline')&&(Math.max(a.x,b.x,c.x)<350||Math.min(a.x,b.x,c.x)>650||Math.min(a.z,b.z,c.z)>126||Math.max(a.z,b.z,c.z)<-200))continue
          vertices.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
          names.push(name)
        }
      }
    })
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3))
  const tree=names.length?new MeshBVH(geometry,{indirect:true}):null
  const ray=new Ray()
  function check(a,b,level,height=0){
    const distance=a.distanceTo(b)
    if(!tree||distance<.000001)return
    ray.origin.copy(a).y+=height
    ray.direction.subVectors(b,a).divideScalar(distance)
    const hit=tree.raycastFirst(ray,DoubleSide,0,distance)
    if(hit)return {object:names[hit.faceIndex],level,point:hit.point}
  }
  function cross(before,after,eyes){
    return check(eyes.start,eyes.end,'eye')||check(before,after,'chest',1.17)||check(before,after,'knee',.69)
  }
  function probe(world,anchors){
    const failed=[],targets=new Set(),eyes=new Line3(),beam=new Ray()
    let sideRays=0
    for(const {route,start} of anchors.values()){
      for(let i=0;i<12;i++){
        const d=beam.direction.set(Math.cos(i*Math.PI/6),0,Math.sin(i*Math.PI/6))
        for(const h of [1.62,1.12]){
          beam.origin.copy(start).y+=h
          sideRays++
          const pane=tree?.raycastFirst(beam,DoubleSide,0,6)
          if(!pane||Math.abs(pane.face.normal.dot(d))<.625)continue
          if(world.bvh.raycastFirst(beam,DoubleSide,0,pane.distance+.29))continue
          const name=names[pane.faceIndex]
          const key=[name,Math.round(pane.point.x*1.3),Math.round(pane.point.z*1.3),Math.round(pane.point.y)].join('/')
          if(targets.has(key))continue
          targets.add(key)
          const feet=start.clone(),prev=start.clone(),actor=new Motion()
          const yaw=Math.atan2(-d.x,-d.z)
          actor.grounded=true
          actor.keys.add('KeyW')
          for(let j=0;j<40+pane.distance*32;j++){
            prev.copy(feet)
            eyes.start.copy(feet).y+=actor.viewHeight()
            world.step(feet,actor,1/120,yaw)
            eyes.end.copy(feet).y+=actor.viewHeight()
            const hit=cross(prev,feet,eyes)
            if(hit){
              failed.push({issue:'side approach',route,start,hit})
              break
            }
            if(Math.abs(feet.y-start.y)>.42)break
          }
        }
      }
    }
    return {failed,sideRays,sideWalks:targets.size,sideOrigins:anchors.size}
  }
  return {cross,probe,facades:world=>checkClearance(world,tree),station:world=>checkStation(world,tree),faces:names.length}
}
