import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import {loadCouture,decodeCouture} from '../src/couture.js'
import {createCelestialModel} from '../src/celestial-model.js'

const actors=['GPT','Gemini','Claude']
const asset=id=>new URL('../site/couture-'+id.toLowerCase()+'.bin',import.meta.url)
test('Invalid, truncated and mislabeled geometry never starts a draw',async()=>{
  const src=gunzipSync(await readFile(asset('GPT')))
  const data=src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength)
  assert.throws(()=>decodeCouture(data.slice(0,-4)))
  new DataView(data).setUint32(0,0)
  assert.throws(()=>decodeCouture(data))
})

for(const id of actors)test(id+' full mesh uses stable weights, animated joints and independent lighting',async t=>{
  let requests=0
  t.mock.method(globalThis,'fetch',async file=>{
    requests++
    assert.equal(file,'couture-'+id.toLowerCase()+'.bin')
    return new Response(await readFile(asset(id)))
  })
  await Promise.all([loadCouture(id),loadCouture(id)])
  const model=createCelestialModel(id),other=createCelestialModel(id)
  assert.equal(requests,1)
  const mesh=model.group.children[0],geo=mesh.geometry,attrs=geo.attributes
  assert.equal(geo,other.group.children[0].geometry)
  assert.notEqual(mesh.skeleton,other.group.children[0].skeleton)
  assert.equal(model.castingHand,id==='Claude'?'right':'left')
  assert.ok(geo.index.count>900000&&geo.index.count<1600000)
  assert.ok(geo.index.array.every(i=>i<attrs.position.count))
  assert.ok(attrs.skinIndex.array.every(i=>i<mesh.skeleton.bones.length))
  assert.ok(attrs.trim.array.some((a,i)=>i%2&&a===5))
  for(let i=0;i<attrs.position.count;i++)assert.equal(attrs.skinWeight.getX(i)+attrs.skinWeight.getY(i),1)
  const point=new Vector3()
  let time=0
  for(const state of [{},{crouch:1},{speed:6,moveZ:1},{channel:1,pitch:.7},{flying:true},{drop:{stage:'chute',elapsed:1}},{drop:{stage:'fall',elapsed:2}}]){
    model.update({id:1,grounded:true,alive:true,...state},time+=2,1/60)
    model.group.updateMatrixWorld(true)
    mesh.skeleton.update()
    assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite))
    let floor=10
    for(let j=0;j<attrs.position.count;j+=11){
      mesh.getVertexPosition(j,point)
      assert.ok(mesh.boundingSphere.containsPoint(point))
      floor=Math.min(floor,point.y)
    }
    if(!state.flying&&!state.drop)assert.ok(floor>-.03&&floor<.032,id+' foot height '+floor)
    assert.ok(model.mount(model.castingHand).length()<2.35)
  }
  model.dispose()
  assert.equal(model.mount('left'),null)
  assert.ok(other.mount(other.castingHand))
  other.dispose()
})
