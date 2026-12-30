import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {streetTrees} from '../src/street-trees.js'
import {at,west,centerline,westWidth,frontage} from '../src/streets.js'
import {World} from '../src/physics.js'
import {sharedNodes} from '../tools/shared-nodes.js'

function build(){
  const scene=new T.Scene(),campus=new T.Group()
  const maps=Object.fromEntries(['bark','banyan','sprig','stone','mulch'].map(k=>[k,new T.Texture()]))
  streetTrees(scene,campus,maps)
  return {scene,campus,maps}
}

test('Street trees and wells meet the surveyed terrain and leave the tactile strips clear',async t=>{
  const loader=new GLTFLoader(),source=new T.Group()
  const models=new URL('../site/models/',import.meta.url)
  const files=JSON.parse(await fs.readFile(new URL('index.json',models)))
  for(const {id} of files.filter(f=>f.id.startsWith('T'))){
    const f=await fs.readFile(new URL(id+'.glb',models))
    const model=await loader.parseAsync(f.buffer.slice(f.byteOffset,f.byteOffset+f.byteLength),'')
    source.add(model.scene)
  }
  const {scene,campus,maps}=build()
  const ground=new World(source),trunks=new World(campus)
  const matrix=new T.Matrix4(),right=new T.Vector3(1,0,0)
  const solid=campus.children[0]
  assert.equal(solid.material.visible,false)
  let trees=0,pits=0,maxError=0,minClearance=Infinity
  for(const m of scene.children){
    const stem=m.material.map===maps.bark
    if(!stem&&m.material.map!==maps.stone)continue
    for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,matrix)
      const root=new T.Vector3().setFromMatrixPosition(matrix)
      const level=p=>ground.floor(new T.Vector3(p.x,p.y+1,p.z),2)
      if(stem){
        const error=Math.abs(level(root)-root.y)
        assert.ok(error<.003,[m.name,root.toArray(),error])
        maxError=Math.max(maxError,error)
        const hit=trunks.bvh.raycastFirst(new T.Ray(root.clone().add(new T.Vector3(-1,1.2,0)),right),T.DoubleSide,0,1.25)
        assert.ok(hit&&hit.distance<1,[m.name,root.toArray(),hit?.distance])
        if(m.name.startsWith('South garden')){
          const clearance=at(frontage,root.x)-root.z-2.46-.91*T.MathUtils.smoothstep(root.x,-54,-18)
          assert.ok(clearance>3.65,[root.toArray(),clearance])
        }
        trees++
      }else{
        for(let k=0;k<16;k+=4){
          const p=new T.Vector3().fromBufferAttribute(m.geometry.attributes.position,k).applyMatrix4(matrix)
          const depth=level(p)-p.y
          assert.ok(depth>.017&&depth<.24,[p.toArray(),depth])
          if(m.name.startsWith('Pool avenue')){
            const clearance=p.x-centerline(west,p.z)-at(westWidth,p.z)-2.3
            minClearance=Math.min(minClearance,clearance)
            assert.ok(clearance>.172,[p.toArray(),clearance])
          }
        }
        pits++
      }
    }
  }
  assert.equal(trees,136)
  assert.equal(pits,24)
  assert.equal(solid.geometry.index.count,trees*36)
  t.diagnostic(JSON.stringify({trees,pits,maxError,minClearance}))
})

test('Street tree archive nodes reuse meshes and retain each world transform',t=>{
  const {scene}=build()
  scene.position.set(1.7,.22,-4)
  scene.rotation.y=.314
  scene.updateMatrixWorld(true)
  const unique=new Set()
  let triangles=0,count=0
  for(const m of scene.children){
    const g=m.geometry
    assert.ok(m.isInstancedMesh&&m.userData.shared&&!m.instanceColor)
    assert.ok(m.count>1)
    unique.add(g)
    triangles+=g.index.count/3*m.count
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
    assert.ok(g.index.array.every(x=>x<g.attributes.position.count))
    const rec={geo:g.uuid,shared:true,instances:m.instanceMatrix.array,colors:null,matrix:m.matrixWorld.toArray(),surface:'tree'}
    const result=Array.from(sharedNodes([rec],x=>x))
    assert.equal(result.length,m.count)
    for(const [i,node] of result.entries()){
      assert.equal(node.geo,rec.geo)
      assert.equal(node.instances,null)
      assert.equal(node.surface,null)
      const local=new T.Matrix4()
      m.getMatrixAt(i,local)
      const q=new T.Vector3(.923,1.114,-.157)
      const expected=q.clone().applyMatrix4(local).applyMatrix4(m.matrixWorld)
      assert.ok(expected.distanceTo(q.applyMatrix4(new T.Matrix4().fromArray(node.matrix)))<1e-7)
      count++
    }
    const colored={...rec,colors:new Float32Array(m.count*3)}
    assert.equal(Array.from(sharedNodes([colored],x=>x))[0],colored)
  }
  assert.equal(count,456)
  assert.ok(scene.children.length<=34&&unique.size<=11&&triangles<=115000)
  t.diagnostic(JSON.stringify({batches:scene.children.length,unique:unique.size,count,triangles}))
})
