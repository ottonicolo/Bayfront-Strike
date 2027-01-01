import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {setImmediate} from 'node:timers/promises'
import * as T from 'three'
import {cityMeshes,sharedTextures,cityTextures} from '../src/city.js'
import {buildInSlices} from '../src/assembly.js'
import {cutVolume} from '../src/stair-fit.js'
import {stairs,stairBatches} from '../src/stairs.js'
import {forum,forumBatches} from '../src/forum.js'

function fingerprint(scene){
  const hash=createHash('sha256')
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
    hash.update(JSON.stringify([o.name,o.children.length,o.visible,o.castShadow,o.receiveShadow,o.matrixWorld.elements]))
    if(!o.isMesh)return
    const {geometry:g,material:m}=o
    hash.update(JSON.stringify([m.type,m.name,m.color,m.emissive,m.roughness,m.metalness,m.side,m.opacity,
      m.map?.name,m.vertexColors,m.customProgramCacheKey(),g.boundingBox,g.boundingSphere]))
    for(const [name,a] of Object.entries({...g.attributes,index:g.index}))if(a){
      hash.update(JSON.stringify([name,a.itemSize,a.normalized,a.array.constructor.name]))
      hash.update(new Uint8Array(a.array.buffer,a.array.byteOffset,a.array.byteLength))
    }
  })
  return hash.digest('hex')
}

test('Staged stairs and forum yield in order and reproduce synchronous campus geometry and materials',async t=>{
  const source=readFileSync(new URL('../site/city.bin',import.meta.url))
  const bytes=source[0]===31?gunzipSync(source):source
  const maps=Object.fromEntries([...sharedTextures,...cityTextures].map(k=>[k,Object.assign(new T.Texture(),{name:k})]))
  function campus(){
    const scene=new T.Scene(),solid=new T.Group()
    scene.add(solid)
    solid.add(...cityMeshes(bytes))
    return [scene,solid,maps]
  }
  const model=campus()
  assert.equal(stairs(...model),undefined)
  const expectedSteps=fingerprint(model[0])
  const probe=forum(...model)
  const expectedCourt=fingerprint(model[0])
  const staged=campus()
  let ticks=0,pauses=0,waiting=false
  t.mock.method(performance,'now',()=>++ticks)
  const pause=async()=>{
    assert.equal(waiting,false)
    waiting=true
    await setImmediate()
    pauses++
    waiting=false
  }
  assert.equal(await buildInSlices(stairBatches(...staged),pause),undefined)
  assert.ok(pauses>1)
  assert.equal(fingerprint(staged[0]),expectedSteps)
  pauses=0
  const result=await buildInSlices(forumBatches(...staged),pause)
  assert.ok(pauses>1)
  assert.equal(result.resolution,probe.resolution)
  assert.equal(typeof result.activate,'function')
  assert.equal(fingerprint(staged[0]),expectedCourt)
})

test('Repeated plane cuts interpolate new vertices before quantizing normalized attributes',()=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-2,0,0,2,0,0,0,2,0],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2))
  g.setAttribute('tint',new T.Uint8BufferAttribute([0,255,32],1,true))
  g.setIndex([0,1,2])
  cutVolume(new T.Mesh(g),p=>[p.x+.5,.5-p.x,p.y-.5,1-p.y])
  assert.deepEqual([...g.index.array],[3,0,4,5,1,6,7,4,5,7,5,8,3,9,10,3,10,6,3,6,2])
  assert.deepEqual([...g.attributes.uv.array],[0,0,1,0,.5,1,.375,.75,.375,0,.625,0,.625,.75,.375,.25,.625,.25,.375,.5,.625,.5])
  assert.deepEqual([...g.attributes.tint.array],[0,255,32,24,95,159,87,71,135,47,111])
  assert.equal(g.attributes.tint.normalized,true)
})
