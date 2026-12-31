import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {visibility,prepareVisibility} from '../src/visibility.js'

const point=(x,y,z)=>new T.Vector3(x,y,z)
const basis=new T.Matrix4().makeRotationY(-.27053)
function fixture(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(64,1.74,.065,2200)
  const group=new T.Group()
  group.rotation.y=-.27053
  scene.add(group)
  const geometry=new T.PlaneGeometry(340,12,280,8)
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const mesh=new T.Mesh(geometry,material)
  mesh.position.set(-10,100,-62)
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
  function look(x,y,z,tx,ty,tz){
    camera.position.copy(point(x,y,z).applyMatrix4(basis))
    camera.lookAt(point(tx,ty,tz).applyMatrix4(basis))
    camera.updateMatrixWorld()
    scene.onBeforeRender(null,scene,camera)
    const matrix=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    return new T.Frustum().setFromProjectionMatrix(matrix)
  }
  return {scene,camera,mesh,group,look}
}

for(const async of [true,false])test((async?'Incremental':'Immediate')+' visibility preserves every on-screen vertex and all material assignments',async()=>{
  const {scene,camera,mesh,look}=fixture()
  const reset=async?await prepareVisibility(scene,camera,()=>Promise.resolve()):visibility(scene,camera)
  const {geometry:g,material}=mesh,index=g.index.array,vertices=g.attributes.position
  const reference=index.slice(),p=new T.Vector3()
  let visible=0,clipped=0
  for(let j=0;j<95;j++){
    const x=-112+j*2.25
    const frustum=look(x,97,-44,x+18*Math.sin(j*.2),99,-61)
    const {start,count}=g.drawRange
    if(count<index.length)clipped++
    assert.equal(mesh.material,material)
    for(let i=0;i<index.length;i++){
      p.fromBufferAttribute(vertices,index[i]).applyMatrix4(mesh.matrixWorld)
      if(!frustum.containsPoint(p))continue
      visible++
      assert.ok(mesh.visible&&i>=start&&i<start+count)
    }
  }
  assert.ok(visible>10000)
  assert.ok(clipped>10)
  assert.deepEqual(index,reference)
  look(0,98,-52,0,99,45)
  assert.equal(mesh.visible,false)
  reset()
  assert.equal(mesh.visible,true)
  assert.deepEqual(g.drawRange,{start:0,count:Infinity})
})

test('Shared, transparent, instanced and already partitioned geometry preserve their draw ranges',()=>{
  const {scene,camera,group,look}=fixture()
  const grid=()=>new T.PlaneGeometry(340,12,180,8)
  const shared=grid(),mat=new T.MeshBasicMaterial()
  const objects=[
    new T.Mesh(shared,mat),new T.Mesh(shared,mat),new T.InstancedMesh(grid(),mat,2),
    new T.Mesh(grid(),new T.MeshBasicMaterial({transparent:true})),new T.Mesh(grid(),mat)
  ]
  objects[4].geometry.setDrawRange(600,2400)
  for(const mesh of objects){mesh.position.set(0,100,-62);group.add(mesh)}
  const ranges=objects.map(o=>({...o.geometry.drawRange}))
  const reset=visibility(scene,camera)
  for(const x of [-102,15,138,40]){
    look(x,102,-47,x,101,-62)
    for(const [i,mesh] of objects.entries()){
      assert.equal(mesh.visible,true)
      assert.deepEqual(mesh.geometry.drawRange,ranges[i])
    }
  }
  reset()
  assert.deepEqual(objects.map(o=>o.geometry.drawRange),ranges)
})
