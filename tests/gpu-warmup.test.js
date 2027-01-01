import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {compileWorld,stageBuffers,trackDraws,sceneTextures,primePrograms} from '../src/gpu-warmup.js'

test('World compilation covers nested shapes once, keeps scene parents and reports completed batches',async()=>{
  const world=new T.Scene(),group=new T.Group(),camera=new T.Camera()
  const sky=new T.Mesh(),lamp=new T.DirectionalLight(),child=new T.Points()
  const progress=[],compiled=[],sizes=[]
  world.add(group,sky)
  sky.add(child,lamp)
  group.visible=false
  for(let i=0;i<58;i++)group.add(i%2?new T.Mesh():new T.Line())
  const renderer={
    compileAsync(batch,eye,scene){
      assert.equal(scene,world)
      assert.equal(eye,camera)
      sizes.push(batch.children.length)
      batch.traverse(o=>{if(o.material)compiled.push(o)})
      batch.traverseVisible(o=>assert.ok(!o.isLight))
      return Promise.resolve()
    }
  }
  await compileWorld(renderer,camera,world,()=>{},k=>progress.push(k))
  assert.deepEqual(progress,[28/59,56/59,1])
  assert.deepEqual(sizes,[28,28,3])
  assert.deepEqual(compiled.map(o=>o.uuid),[...group.children,sky,child].map(o=>o.uuid))
  assert.ok(group.children.every(o=>o.parent===group)&&sky.parent===world&&child.parent===sky)
  renderer.compileAsync=()=>{throw Error('lost')}
  await assert.rejects(compileWorld(renderer,camera,world,()=>{},()=>{}),/lost/)
})

function large(){
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(36864),3))
  geometry.setDrawRange(6,1180)
  return geometry
}
test('Geometry is uploaded once in bounded batches and draw ranges and materials survive failures',async()=>{
  const camera=new T.Camera(),scene=new T.Scene(),shared=large(),skin=large()
  skin.morphAttributes.position=[skin.attributes.position]
  const shapes=[shared,shared,large(),large(),large(),large(),skin,new T.BoxGeometry()]
  const meshes=shapes.map(g=>new T.Mesh(g))
  scene.add(...meshes)
  const groups=[],items=[]
  let pauses=0,disposed=0
  function draw(batch,eye){
    assert.equal(eye,camera)
    groups.push(batch.children.length)
    if(groups.length===1)batch.children[0].material.addEventListener('dispose',()=>disposed++)
    for(const mesh of batch.children){
      assert.deepEqual(mesh.geometry.drawRange,{start:6,count:3})
      assert.equal(mesh.frustumCulled,false)
      assert.equal(mesh.material.colorWrite,false)
      items.push(mesh.geometry)
    }
  }
  await stageBuffers({render:draw},scene,camera,()=>pauses++,300000)
  assert.equal(pauses,3)
  assert.equal(disposed,1)
  assert.deepEqual(groups,[2,2,1])
  assert.equal(new Set(items).size,items.length)
  assert.deepEqual(items.map(g=>g.uuid),[...new Set(shapes.slice(0,6))].map(g=>g.uuid))
  await assert.rejects(stageBuffers({render(batch){
    batch.children[0].material.addEventListener('dispose',()=>disposed++)
    throw Error('upload interrupted')
  }},scene,camera,()=>{}),/upload interrupted/)
  assert.equal(disposed,2)
  assert.ok(meshes.every(m=>m.parent===scene&&m.frustumCulled))
  for(const g of shapes.slice(0,7))assert.deepEqual(g.drawRange,{start:6,count:1180})
})

test('Only independent textures are initialized and lazy uniforms are resolved before use',async()=>{
  const scene=new T.Scene(),a=new T.Texture(),b=new T.Texture(),target=new T.WebGLRenderTarget(2,2)
  for(const map of [a,a,b,target.texture])scene.add(new T.Mesh(undefined,new T.MeshBasicMaterial({map})))
  assert.deepEqual([...sceneTextures(scene,[a])],[a,b])
  const records=[]
  const programs=[1,2,3].map(n=>({getUniforms(){records.push(n)}}))
  await primePrograms({info:{programs}},()=>{})
  assert.deepEqual(records,[1,2,3])
  await primePrograms({},()=>assert.fail())
  target.dispose()
})

test('Loading markers follow completed GPU work and never replace or leak custom render hooks',async()=>{
  const scene=new T.Scene(),source=new T.Mesh(),other=new T.Mesh()
  const callback=other.onAfterRender=()=>{}
  scene.add(source,other)
  const renderer={properties:{get:m=>({currentProgram:m})}}
  const progress=[],released=[]
  let index=0,ready=0
  const gl={SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,
    fenceSync:()=>++index,clientWaitSync:i=>i<=ready?1:2,deleteSync:i=>released.push(i)}
  function draw(){
    const groups=Array.from({length:12},()=>({}))
    for(let i=0;i<48;i++)source.onAfterRender(renderer,scene,null,null,groups[i%12])
    assert.equal(other.onAfterRender,callback)
  }
  await trackDraws(gl,scene,draw,async poll=>{
    assert.equal(Object.hasOwn(source,'onAfterRender'),false)
    poll()
    ready=1;poll();poll()
    ready=2;poll()
  },p=>progress.push(p))
  assert.deepEqual(progress,[1/3,2/3])
  assert.deepEqual(released,[1,2])
  await assert.rejects(trackDraws(gl,scene,()=>{draw();throw Error('lost')},()=>{},()=>{}),/lost/)
  assert.deepEqual(released,[1,2,3,4])
  assert.equal(Object.hasOwn(source,'onAfterRender'),false)
  assert.equal(other.onAfterRender,callback)
})
