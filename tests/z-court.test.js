import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {blockZ} from '../src/block-z.js'

test('Z grove follows the terrain and clears the X–Z footbridge',async t=>{
  const campus=new T.Group(),scene=new T.Scene(),loader=new GLTFLoader()
  const maps=Object.fromEntries(['bark','banyan','concrete','lawn','wood','sky','mulch'].map(name=>[name,new T.Texture()]))
  const models=new URL('../site/models/',import.meta.url)
  const files=JSON.parse(await fs.readFile(new URL('index.json',models)))
  const terrain=[]
  for(const {id} of files){
    if(!/^(B36529|B36530|T36000)/.test(id))continue
    const f=await fs.readFile(new URL(id+'.glb',models))
    const model=await loader.parseAsync(f.buffer.slice(f.byteOffset,f.byteOffset+f.byteLength),'')
    model.scene.name=id
    campus.add(model.scene)
    if(id.startsWith('T'))terrain.push(model.scene)
  }
  campus.updateMatrixWorld(true)
  blockZ(scene,campus,maps)
  scene.updateMatrixWorld(true)
  const grove=scene.getObjectByName('Z · south grove')
  assert.ok(grove)
  assert.deepEqual(new Set(grove.children.map(m=>m.material.map)),new Set([maps.bark,maps.banyan,maps.mulch]))
  let faces=0,vertices=0,area=0,clearance=Infinity,checks=0
  scene.traverse(o=>{
    if(!o.isMesh)return
    const {attributes:a,index}=o.geometry
    const p=a.position
    faces+=(index?.count??p.count)/3
    vertices+=p.count
    for(const attr of Object.values(a))assert.ok(attr.array.every(Number.isFinite))
    if(o.parent!==grove)return
    for(let i=0;i<p.count;i++){
      const q=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
      const x=q.x-15.27,z=q.z+170.97
      const d=-.3810053*x-.92457285*z,u=.92457285*x-.3810053*z-2.34
      if(d>50&&d<99&&q.y>15.65){
        clearance=Math.min(clearance,Math.abs(u))
        checks++
      }
    }
    if(o.material.map!==maps.mulch)return
    for(let i=0;i<p.count;i+=3){
      const read=k=>new T.Vector3().fromBufferAttribute(p,i+k)
      area+=new T.Triangle(read(0),read(1),read(2)).getArea()
    }
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,30)
    for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/24))){
      const q=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
      ray.ray.origin.set(q.x,15,q.z)
      const hit=ray.intersectObjects(terrain,true)[0]
      assert.ok(hit&&Math.abs(q.y-hit.point.y-.024)<.012)
    }
  })
  t.diagnostic(JSON.stringify({faces,vertices,area,checks,clearance}))
  assert.ok(area>630&&area<1200)
  assert.ok(checks>100&&clearance>3.8)
})
