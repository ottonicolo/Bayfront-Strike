import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {grounds} from '../src/grounds.js'

test('G patio supports, parasol clearance and south aisle',async t=>{
  const loader=new GLTFLoader(),campus=new T.Group(),scene=new T.Scene()
  const models=new URL('../site/models/',import.meta.url)
  const files=JSON.parse(await fs.readFile(new URL('index.json',models)))
  const roofs=[]
  for(const {id} of files){
    if(!/^(B3655618355|B3642718292)/.test(id))continue
    const f=await fs.readFile(new URL(id+'.glb',models))
    const model=await loader.parseAsync(f.buffer.slice(f.byteOffset,f.byteOffset+f.byteLength),'')
    model.scene.name=id
    model.scene.traverse(o=>{if(o.isMesh)o.material.side=T.DoubleSide})
    campus.add(model.scene)
    roofs.push(model.scene)
  }
  assert.equal(roofs.length,2)
  scene.add(campus)
  scene.updateMatrixWorld(true)
  grounds(scene,campus,new Proxy({},{get:()=>new T.Texture()}),false)
  scene.updateMatrixWorld(true)
  const supports=campus.getObjectByName('G · patio furniture')
  const canvas=scene.getObjectByName('G · canvas')
  assert.ok(supports&&canvas)
  let basePoints=0,minimum=Infinity,maximum=-Infinity,triangles=0,headroom=Infinity
  const seats=[...supports.children,canvas]
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,1)
  const legs=new Set()
  for(const m of seats){
    const {attributes:{position:p},index}=m.geometry
    triangles+=index.count/3
    for(let i=0;i<p.count;i++){
      const v=new T.Vector3().fromBufferAttribute(p,i)
      minimum=Math.min(minimum,v.y)
      maximum=Math.max(maximum,v.y)
      if(v.x> -121.4){
        if(v.y<13.4)assert.ok(v.z<117.81,'aisle intrusion')
        assert.ok(v.z>115.81,'G wall overlap at '+v.toArray())
      }
      if(v.y<11.392){
        if(m.name==='G · tubing')legs.add(v.x.toFixed(1)+'/'+v.z.toFixed(1))
        if(i%3===0){
          const q=v.clone().applyMatrix4(m.matrixWorld)
          ray.ray.origin.copy(q).y+=.2
          const hit=ray.intersectObjects(roofs,true)[0]
          assert.ok(hit&&Math.abs(hit.point.y-v.y)<.009,m.name+' contact at '+v.toArray())
          basePoints++
        }
      }
      if(m===canvas)headroom=Math.min(headroom,v.y-11.383)
    }
  }
  assert.ok(legs.size>=80&&basePoints>100)
  assert.ok(headroom>2.06&&minimum>=11.38&&maximum<16.18)
  assert.ok(triangles<=9000)
  t.diagnostic(JSON.stringify({basePoints,minimum,maximum,headroom,triangles}))
})
