import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {innovation} from '../src/innovation.js'
import {World} from '../src/physics.js'

function load(){
  const bytes=readFileSync(new URL('../site/models/B365321848401063A0.glb',import.meta.url))
  const end=20+bytes.readUInt32LE(12)
  const file=JSON.parse(bytes.subarray(20,end))
  const group=new T.Group()
  group.matrix.fromArray(file.nodes[0].matrix)
  group.matrixAutoUpdate=false
  function attr(id,size){
    const a=file.accessors[id],v=file.bufferViews[a.bufferView]
    const ArrayType={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType]
    const offset=bytes.byteOffset+end+8+(a.byteOffset||0)+(v.byteOffset||0)
    return new T.BufferAttribute(new ArrayType(bytes.buffer,offset,size*a.count),size)
  }
  for(const primitive of file.meshes[0].primitives){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',attr(primitive.attributes.POSITION,3))
    geo.setIndex(attr(primitive.indices,1))
    const mesh=new T.Mesh(geo)
    const m=file.materials[primitive.material]
    mesh.material.name=m.name
    mesh.material.userData=m.extras||{}
    group.add(mesh)
  }
  return group
}

test('Innovation Tower preserves the surveyed shell and the entrance collision',()=>{
  const scene=new T.Scene(),solid=load(),probe=new T.CubeTexture()
  scene.add(solid)
  const surveyed=[...solid.children]
  const original=surveyed.map(o=>o.geometry)
  const reflect=innovation(scene,solid,{})
  reflect(probe)
  assert.equal(surveyed.length,13)
  const hall=solid.getObjectByName('JCIT · entrance')
  assert.ok(hall?.visible&&hall.material.visible)
  surveyed.forEach((o,i)=>{
    assert.equal(o.geometry,original[i])
    assert(o.visible&&!o.material.visible)
    assert(!o.material.userData.detail)
  })
  const world=new World(solid)
  const ray=new T.Ray(new T.Vector3(-14,14.2,-81.4),new T.Vector3(-.8,0,-.6))
  const door=world.bvh.raycastFirst(ray,T.DoubleSide,0,9)
  assert(door&&Math.abs(door.distance-5.03)<.1)
  const tower=scene.getObjectByName('Jockey Club Innovation Tower')
  const bounds=new T.Box3().setFromObject(tower)
  assert(Math.abs(bounds.max.y-75.65)<.1)
  assert(bounds.min.z> -174&&bounds.min.z< -171)
  assert(bounds.min.x> -71&&bounds.min.x< -68)
  assert(bounds.max.x>13&&bounds.max.x<16)
  tower.traverse(o=>{
    if(!o.geometry)return
    for(const a of Object.values(o.geometry.attributes))assert(a.array.every(Number.isFinite))
    assert(o.geometry.index.array.every(i=>i<o.geometry.attributes.position.count))
  })
  let triangles=hall.geometry.index.count/3
  tower.traverseVisible(o=>{
    assert(!o.isLOD)
    if(o.isMesh)triangles+=o.geometry.index.count/3
  })
  console.log({triangles})
  assert(triangles>20000&&triangles<90000)
})

test('Innovation Tower can be omitted outside the main campus',()=>{
  const scene=new T.Scene()
  innovation(scene,new T.Group(),{})(null)
  assert.equal(scene.children.length,0)
})

test('Innovation podium recesses follow the east façade and keep the original collision surface',()=>{
  const scene=new T.Scene(),solid=load()
  scene.add(solid)
  innovation(scene,solid,{})
  const world=new World(solid)
  const tower=scene.getObjectByName('Jockey Club Innovation Tower')
  const shell=tower.children.find(m=>m.isMesh&&m.geometry.hasAttribute('panel'))
  const ray=new T.Raycaster()
  const out=new T.Vector3(Math.sin(62*Math.PI/180),0,Math.cos(62*Math.PI/180))
  const tangent=new T.Vector3(out.z,0,-out.x)
  const panel=shell.geometry.attributes.panel
  for(const [u,h,kind,recess] of [
    [9.12,21.114,12,.171],[10.23,23.235,12,.171],[11.57,25.409,12,.171],
    [-14.09,19.51,8,.094],[-13.11,21.653,8,.094],[-16.6,23.648,8,.094],[-18.13,24.681,8,.094],
    [-4.323,14.26,12,.111],[.045,22.591,2,0],[29.63,18.12,11,0],[29.72,23.49,2,0]
  ]){
    ray.ray.origin.set(-24,h,-121).addScaledVector(tangent,u).addScaledVector(out,13)
    ray.ray.direction.copy(out).negate()
    const hit=ray.intersectObject(shell,false)[0]
    const original=world.bvh.raycastFirst(ray.ray,T.DoubleSide,0,32)
    assert.ok(hit&&original,'façade at '+[u,h])
    assert.equal(panel.getZ(hit.face.a),kind,'surface at '+[u,h])
    assert.ok(Math.abs(hit.distance-original.distance-recess)<.001,'depth at '+[u,h])
  }
})

test('JCIT canopy diffuser follows the sloping soffit and clears the entrance',()=>{
  const solid=load(),scene=new T.Scene()
  scene.add(solid)
  innovation(scene,solid,{})
  const world=new World(solid)
  const p=(u,h,d)=>new T.Vector3(-19.89746+.599668*u+.800249*d,12.78974+h,-81.92383-.800249*u+.599668*d)
  const tower=scene.getObjectByName('Jockey Club Innovation Tower')
  const panels=[]
  tower.traverse(o=>{if(o.material?.isMeshBasicMaterial)panels.push(o)})
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,1,0)
  const samples=[]
  for(const u of [2.497,4.922])for(let i=0;i<=52;i++)samples.push([u,.12+.1*i])
  for(let i=0;i<=12;i++)samples.push([3.00+i*.116,5.936])
  for(const side of [-1,1])for(let i=0;i<=12;i++){
    const a=i*Math.PI/24
    samples.push([3.7095+side*(.7225+.49*Math.cos(a)),5.446+.49*Math.sin(a)])
  }
  for(const [u,d] of samples){
    ray.ray.origin.copy(p(u,1.93,d))
    const fixture=ray.intersectObjects(panels,false)[0]
    const soffit=world.bvh.raycastFirst(ray.ray,T.DoubleSide,0,2)
    assert.ok(fixture&&soffit,'diffuser at '+[u,d])
    const gap=soffit.distance-fixture.distance
    assert.ok(gap>.003&&gap<.026,'soffit offset '+gap+' at '+[u,d])
    assert.ok(fixture.distance>.71)
  }
  for(let i=0;i<20;i++){
    ray.ray.origin.copy(p(3.67,1.93,.2+i*.25))
    assert.equal(ray.intersectObjects(panels,false).length,0)
  }
})

test('JCIT rear wall and staircase block passage from inside the hall',()=>{
  const scene=new T.Scene(),solid=load()
  scene.add(solid)
  innovation(scene,solid,{})
  const world=new World(solid)
  const start=new T.Vector3(-20.25539,12.851,-87.56592)
  const heading=new T.Vector3(-.800249,0,-.599668)
  for(const dy of [.38,.92,1.62]){
    const ray=new T.Ray(start.clone().add(new T.Vector3(0,dy,0)),heading)
    const hit=world.bvh.raycastFirst(ray,T.DoubleSide,0,1.765)
    assert.ok(hit&&Math.abs(hit.distance-1.3302)<.002)
  }
  const actor={vx:heading.x*3.2,vy:0,vz:heading.z*3.2,flying:true,grounded:false}
  const feet=start.clone()
  for(let i=0;i<90;i++){
    actor.vx=heading.x*3.2
    actor.vz=heading.z*3.2
    world.move(feet,actor,1/120)
  }
  const travel=feet.sub(start).dot(heading)
  assert.ok(travel>1.03&&travel<1.05)
  for(const [u,d,y,expected] of [[.38,-3.6,.8,.4],[.38,-3.51,1.53,.4],[2.668,-3.318,1.018,1.098]]){
    const ray=new T.Ray(new T.Vector3(-19.89746+.599668*u+.800249*d,12.78974+y,-81.92383-.800249*u+.599668*d),new T.Vector3(-.599668,0,.800249))
    const hit=world.bvh.raycastFirst(ray,T.DoubleSide,0,2)
    assert.ok(hit&&Math.abs(hit.distance-expected)<.003)
  }
})
