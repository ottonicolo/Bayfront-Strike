import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {visibility,warmGeometry,warmPeripheral,prepareVisibility} from '../src/visibility.js'

const campus=new T.Matrix4().makeRotationY(-.27053)
const world=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(campus)
function room(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(84,2,.065,1800)
  function place(x,y,z,w=.45,h=.45,d=.45){
    const object=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial())
    object.position.copy(world(x,y,z));object.rotation.y=-.27053
    scene.add(object)
    return object
  }
  function look(eye,at){
    camera.position.copy(world(...eye))
    camera.lookAt(world(...at))
    camera.updateMatrixWorld()
    scene.onBeforeRender(null,scene,camera)
  }
  return {scene,camera,place,look}
}

test('The tower blocks concealed meshes but leaves its perimeter, podium and roofline visible',()=>{
  const {scene,camera,place,look}=room()
  const behind=place(0,25,17),near=place(0,25,27)
  const edge=place(24,25,17,5,3,1)
  const upper=place(0,58,18,3,51,2)
  const lower=place(0,13,17)
  const across=place(0,24,18,60,3,4)
  const reset=visibility(scene,camera)
  look([0,25,46],[0,25,0])
  assert.equal(behind.visible,false)
  for(const object of [near,edge,lower,across])assert.equal(object.visible,true,String(object.position.y))
  look([0,25,46],[0,74,19])
  assert.equal(upper.visible,true)
  look([0,25,24],[0,25,0])
  assert.equal(behind.visible,true)
  look([0,25,46],[0,25,0])
  assert.equal(behind.visible,false)
  reset()
  assert.equal(behind.visible,true)
})

test('The library foyer keeps its doorway and nearby objects visible when looking outside',()=>{
  const {scene,camera,place,look}=room()
  const inside=place(22,13,56),outside=place(11,13,56),corner=place(19.95,13,52.19,1,1,2)
  const behind=place(19,13,46),insideWall=place(27,13.5,59.76)
  visibility(scene,camera)
  look([28,13,56],[0,13,56])
  assert.ok(inside.visible&&outside.visible&&corner.visible)
  assert.equal(behind.visible,false)
  look([28,13,56],[27,13,62])
  assert.equal(outside.visible,false)
  assert.equal(insideWall.visible,true)
})

test('A secondary camera restores uncut geometry for shadows and reflections',()=>{
  const {scene,camera,place,look}=room()
  const hidden=place(0,25,16),far=place(0,25,72)
  visibility(scene,camera)
  look([0,25,46],[0,25,0])
  assert.ok(!hidden.visible&&!far.visible)
  scene.onBeforeRender(null,scene,new T.PerspectiveCamera())
  assert.ok(hidden.visible&&far.visible)
  look([0,25,46],[0,25,72])
  assert.equal(far.visible,true)
  assert.equal(hidden.visible,false)
})

test('Geometry uploads prime every view and restore shared draw ranges even after a failed upload',()=>{
  const {scene,place}=room()
  const a=place(10,12,-85),b=place(20,14,86),c=place(2,20,13),hidden=place(8,4,-5)
  b.geometry=a.geometry
  b.frustumCulled=false
  c.geometry.setDrawRange(9,15)
  hidden.visible=false
  for(const fail of [false,true]){
    const upload=()=>warmGeometry(scene,()=>{
      assert.ok(!a.frustumCulled&&!b.frustumCulled&&!c.frustumCulled)
      assert.deepEqual(a.geometry.drawRange,{start:0,count:3})
      assert.deepEqual(c.geometry.drawRange,{start:9,count:3})
      assert.ok(!hidden.visible&&hidden.frustumCulled)
      if(fail)throw Error('lost context')
    })
    if(fail)assert.throws(upload,/lost context/)
    else upload()
    assert.ok(a.frustumCulled&&!b.frustumCulled&&c.frustumCulled)
    assert.deepEqual(a.geometry.drawRange,{start:0,count:Infinity})
    assert.deepEqual(c.geometry.drawRange,{start:9,count:15})
    assert.ok(!hidden.visible&&hidden.frustumCulled)
  }
})

test('Software rendering reuses real mesh attributes, restores high detail up close and prevents threshold chatter',async()=>{
  const {scene,camera,place,look}=room()
  const source=place(-80,78,0)
  source.geometry=new T.SphereGeometry(1.4,64,48)
  const letters=place(-80,78,.14)
  letters.name='Letters · Eastern wings'
  const full=source.geometry
  let compact=true
  const reset=await prepareVisibility(scene,camera,async()=>{},()=>compact)
  const at=z=>look([-80,78,z],[-80,78,0])
  at(220)
  assert.ok(source.visible&&!letters.visible)
  const coarse=source.geometry
  assert.ok(coarse.index.count<full.index.count*.6)
  for(const name of Object.keys(full.attributes))assert.equal(coarse.attributes[name],full.attributes[name])
  for(let j=0;j<50;j++){
    at(53+Math.sin(j))
    assert.equal(letters.visible,false)
  }
  at(7)
  assert.ok(letters.visible)
  assert.equal(source.geometry,full)
  for(let j=0;j<50;j++){
    at(53+Math.sin(j))
    assert.equal(letters.visible,true)
  }
  at(220)
  assert.equal(source.geometry,coarse)
  compact=false
  at(220)
  assert.ok(letters.visible)
  assert.equal(source.geometry,full)
  compact=true
  at(220)
  reset()
  assert.ok(letters.visible)
  assert.equal(source.geometry,full)
  assert.equal(full.drawRange.count,Infinity)
})

for(const indexed of [true,false])test('Software culling preserves winding across separated '+(indexed?'indexed':'unindexed')+' batches',async()=>{
  const {scene,camera,place,look}=room()
  const solid=place(-80,78,0),glass=place(-80,78,-.1)
  const source=solid.geometry=new T.BufferGeometry()
  solid.name='Letters · West'
  solid.material.side=T.DoubleSide
  const points=[],indices=[],expected=[[],[]]
  for(let i=0;i<199;i++){
    const side=Math.floor(i/24)%2,x=side*160,k=3*i
    points.push(x,0,0,x+.5,0,0,x,.5,0)
    const ids=indexed&&i%2?[k,k+2,k+1]:[k,k+1,k+2]
    indices.push(...ids)
    expected[side].push(...ids)
  }
  source.setAttribute('position',new T.Float32BufferAttribute(points,3))
  if(indexed)source.setIndex(indices)
  const transparent=glass.geometry=source.clone()
  glass.material.transparent=true
  let reduced=true
  const reset=await prepareVisibility(scene,camera,async()=>{},()=>reduced)
  const face=side=>look([-80+160*side,78,8],[-80+160*side,78,0])
  let filtered
  for(const side of [0,1,0]){
    face(side)
    assert.ok(solid.visible&&glass.visible)
    filtered??=solid.geometry
    assert.equal(solid.geometry,filtered)
    assert.notEqual(filtered,source)
    assert.equal(filtered.attributes.position,source.attributes.position)
    assert.equal(solid.material.side,T.DoubleSide)
    assert.deepEqual(Array.from(filtered.index.array.subarray(0,filtered.drawRange.count)),expected[side])
    assert.equal(glass.geometry,transparent)
    assert.equal(transparent.drawRange.count,Infinity)
    const version=filtered.index.version
    warmGeometry(scene,()=>assert.equal(filtered.drawRange.count,3))
    face(side)
    assert.equal(filtered.index.version,version)
    assert.equal(filtered.drawRange.count,expected[side].length)
  }
  reduced=false
  face(0)
  assert.equal(solid.geometry,source)
  assert.equal(source.drawRange.count,indices.length)
  reduced=true
  face(0)
  assert.equal(solid.geometry,filtered)
  reset()
  assert.equal(solid.geometry,source)
  assert.equal(source.drawRange.count,Infinity)
})

test('A second distant mesh retains the source surface and uses hysteresis on approach and departure',async()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(72,16/9,.065,2000)
  const full=new T.SphereGeometry(7,128,96)
  const body=new T.Mesh(full,new T.MeshStandardMaterial())
  body.position.y=165
  scene.add(body)
  let reduced=true
  await prepareVisibility(scene,camera,async()=>{},()=>reduced)
  const at=z=>{
    camera.position.set(0,165,z)
    camera.updateMatrixWorld()
    scene.onBeforeRender({domElement:{height:120}},scene,camera)
    assert.ok(body.visible)
    assert.equal(body.geometry.attributes.position,full.attributes.position)
    return body.geometry
  }
  assert.equal(at(22),full)
  const medium=at(55)
  assert.equal(at(69),medium)
  const distant=at(210)
  assert.ok(distant.index.count<medium.index.count&&medium.index.count<full.index.count)
  assert.equal(at(69),distant)
  assert.equal(at(45),medium)
  assert.equal(at(22),full)
  assert.equal(at(210),distant)
  reduced=false
  assert.equal(at(210),full)
  reduced=true
  assert.equal(at(210),distant)
  scene.onBeforeRender(null,scene,new T.PerspectiveCamera())
  assert.equal(body.geometry,full)
  assert.equal(full.drawRange.count,Infinity)
})

test('A bounded warmup prioritizes large hidden surfaces and restores the previous selection',()=>{
  const {scene,place}=room()
  function surface(n){
    const o=place(0,0,0)
    o.visible=false
    o.geometry=new T.BufferGeometry()
    o.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(3*n),3))
    return o
  }
  const medium=surface(30000),large=surface(50000),tiny=surface(30),shown=surface(60000)
  shown.visible=true
  const budget=large.geometry.attributes.position.array.byteLength
  assert.throws(()=>warmPeripheral(scene,()=>{
    assert.ok(large.visible&&shown.visible)
    assert.ok(!tiny.visible&&!medium.visible)
    throw Error('lost context')
  },budget),/lost context/)
  assert.ok(shown.visible&&!large.visible&&!medium.visible&&!tiny.visible)
  warmPeripheral(scene,()=>assert.ok(!large.visible&&!medium.visible),0)
})

test('Software visibility keeps unchanged leading triangles on the GPU when later spans change',async()=>{
  const {scene,camera,place,look}=room()
  const o=place(-80,78,0)
  o.name='Letters · West'
  const source=o.geometry=new T.BufferGeometry()
  const cells=[0,160,0,22,0,160,0,-22,0],vertices=[]
  for(const x of cells)for(let i=0;i<24;i++)vertices.push(x,0,0,x+.2,0,0,x,.2,0)
  source.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  await prepareVisibility(scene,camera,async()=>{},true)
  assert.ok(source.boundingSphere)
  function face(x){
    look([x-80,78,8],[x-80,78,0])
    const expected=[]
    for(const [i,at] of cells.entries())if(Math.abs(at-x)<14){
      for(let j=0;j<72;j++)expected.push(i*72+j)
    }
    const g=o.geometry
    assert.equal(g.boundingSphere,source.boundingSphere)
    assert.deepEqual(Array.from(g.index.array.subarray(0,g.drawRange.count)),expected)
    return g.index
  }
  const index=face(0)
  index.clearUpdateRanges()
  assert.equal(face(-10),index)
  assert.deepEqual(index.updateRanges,[{start:4*72,count:2*72}])
  assert.equal(face(10),index)
  assert.deepEqual(index.updateRanges,[{start:2*72,count:4*72}])
  index.clearUpdateRanges()
  assert.equal(face(0),index)
  assert.deepEqual(index.updateRanges,[{start:2*72,count:3*72}])
})

test('A virtual foyer camera looking through the library exit keeps the square in sight',()=>{
  const {scene,camera,place,look}=room()
  const tree=place(3.8,13,56.75),nearby=place(-36,13,57),behind=place(44,13,56.75)
  visibility(scene,camera)
  look([20.75,13,56.75],[-20,13,56.75])
  const linked=camera.clone()
  linked.passageProjection=linked.projectionMatrix.elements[5]
  scene.onBeforeRender(null,scene,linked)
  assert.ok(tree.visible&&nearby.visible&&!behind.visible)
})
