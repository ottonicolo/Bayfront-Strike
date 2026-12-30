import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {grounds} from '../src/grounds.js'
import {borderTrees} from '../src/grounds-border.js'
import {routes} from './routes-layout.js'

async function build(touch){
  const loader=new GLTFLoader(),campus=new T.Group(),scene=new T.Scene()
  const maps=Object.fromEntries(['bark','stone','gate','mulch','wood','ficus','leaf','banyan','hibiscus','lawn','concrete'].map(k=>[k,new T.Texture()]))
  const models=new URL('../site/models/',import.meta.url)
  const files=JSON.parse(await fs.readFile(new URL('index.json',models)))
  for(const {id} of files){
    if(!/^(B3659318508|T3600018000)/.test(id))continue
    const f=await fs.readFile(new URL(id+'.glb',models))
    const model=await loader.parseAsync(f.buffer.slice(f.byteOffset,f.byteOffset+f.byteLength),'')
    model.scene.name=id
    campus.add(model.scene)
  }
  scene.add(campus)
  scene.updateMatrixWorld(true)
  grounds(scene,campus,maps,touch)
  scene.updateMatrixWorld(true)
  const list=[]
  scene.traverse(m=>{if(m.isMesh&&/^(xramp|swedge) /.test(m.name))list.push(m)})
  return {list,scene,campus}
}

for(const touch of [false,true])test('X and southwest planting, '+(touch?'touch':'desktop'),async t=>{
  const {list,scene,campus}=await build(touch)
  const down=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,1.2)
  let vertices=0,faces=0,checks=0
  for(const mesh of list){
    const {index,attributes}=mesh.geometry
    for(const attr of Object.values(attributes))assert.ok(attr.array.every(Number.isFinite))
    assert.ok(index.array.every(v=>v<attributes.position.count))
    vertices+=attributes.position.count
    faces+=index.count/3
  }
  const line=routes.X.map(([x,z])=>new T.Vector3(x,0,z))
  const path=line.slice(1).map((b,i)=>new T.Line3(line[i],b))
  let clearance=Infinity
  const walk=v=>Math.min(...path.map(l=>l.closestPointToPoint(v,true,new T.Vector3()).distanceTo(v)))
  for(const [zone,trees] of Object.entries(borderTrees)){
    const grass=scene.getObjectByName(zone+' beds'),trunks=campus.getObjectByName(zone+' trunks')
    const source=campus.children.find(c=>c.name.startsWith(zone==='xramp'?'B3659318508':'T3600018000'))
    for(const [x,z,h] of trees){
      const q=new T.Vector3(x,h+.5,z).applyMatrix4(grass.matrixWorld)
      down.ray.origin.copy(q)
      const contact=down.intersectObject(grass)[0]
      assert.ok(contact,'missing soil at '+[x,z])
      assert.ok(Math.abs(contact.point.y-h-.022)<.018,'root elevation '+[x,z,h,contact.point.y])
      if(zone==='swedge')assert.ok(z<=125||z>132)
    }
    const p=grass.geometry.attributes.position
    for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/37))){
      const q=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(grass.matrixWorld)
      down.ray.origin.copy(q)
      down.ray.origin.y+=.12
      const hit=down.intersectObject(source,true)
      if(hit.some(h=>Math.abs(h.point.y-q.y+.022)<.003))checks++
    }
    if(zone==='xramp'){
      const a=trunks.geometry.attributes.position
      for(let i=0;i<a.count;i++)clearance=Math.min(clearance,walk(new T.Vector3(a.getX(i),0,a.getZ(i))))
    }
  }
  const fence=campus.getObjectByName('swedge fence').geometry.attributes.position
  const rails=campus.getObjectByName('xramp rail').geometry.attributes.position
  for(let j=0;j<fence.count;j++)assert.ok(fence.getZ(j)<124)
  for(let j=0;j<rails.count;j++)assert.ok(walk(new T.Vector3(rails.getX(j),0,rails.getZ(j)))>1.4)
  assert.equal(list.length,14)
  assert.ok(vertices<31000&&faces<22000)
  assert.ok(clearance>1.4)
  assert.ok(checks>=70)
  t.diagnostic(JSON.stringify({vertices,faces,meshes:list.length,checks,clearance}))
})
