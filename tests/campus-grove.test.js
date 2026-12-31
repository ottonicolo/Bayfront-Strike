import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {grounds} from '../src/grounds.js'
import {trees} from '../src/polyu-outlines.js'
import {visibility} from '../src/visibility.js'

function planting(touch){
  const scene=new T.Scene(),campus=new T.Group(),camera=new T.PerspectiveCamera(72,16/9,.065,2200)
  scene.add(campus)
  const maps=Object.fromEntries(['bark','stone','gate','mulch','wood','ficus','leaf','banyan','hibiscus','lawn','concrete'].map(k=>[k,new T.Texture()]))
  const result=grounds(scene,campus,maps,touch)
  const shade=[],trunks=[]
  scene.traverseVisible(o=>{
    if(!o.isMesh)return
    if(o.castShadow)shade.push(o)
    if(o.name.endsWith(' trunks'))trunks.push(o)
  })
  return {scene,camera,shade,trunks,result}
}

for(const touch of [false,true])test('The '+(touch?'compact':'full')+' canopy keeps the surveyed tree locations and ground materials',()=>{
  const {trunks,shade,result}=planting(touch)
  assert.equal(result.trees,trees.length)
  assert.ok(trunks.length>6&&shade.length>25)
  for(const mesh of shade){
    const {attributes,index}=mesh.geometry
    assert.ok(mesh.receiveShadow)
    assert.ok(attributes.position.array.every(Number.isFinite))
    if(index)assert.ok(index.array.every(i=>i<attributes.position.count))
  }
  for(const [x,z] of trees){
    let distance=Infinity
    for(const mesh of trunks){
      const pos=mesh.geometry.attributes.position
      for(let i=0;i<pos.count;i++){
        const d=(pos.getX(i)-x)**2+(pos.getZ(i)-z)**2
        if(d<distance)distance=d
      }
    }
    assert.ok(distance<.48**2,x+', '+z)
  }
})

test('A complete shadow pass restores the surveyed canopy after repeated camera turns',()=>{
  const {scene,camera,shade}=planting(false)
  const before=shade.map(o=>({...o.geometry.drawRange}))
  const reset=visibility(scene,camera)
  let hidden=0
  for(let j=0;j<20;j++){
    camera.position.set(-29,13,41)
    camera.rotation.y=j*Math.PI*.1
    camera.updateMatrixWorld()
    scene.onBeforeRender(null,scene,camera)
    hidden+=shade.filter(o=>!o.visible).length
    reset()
    assert.ok(shade.every(o=>o.visible))
    assert.deepEqual(shade.map(o=>o.geometry.drawRange),before)
  }
  assert.ok(hidden>60)
})
