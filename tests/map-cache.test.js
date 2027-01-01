import test from 'node:test'
import assert from 'node:assert/strict'
import {getArena} from '../src/arena.js'
import {mapCache} from '../src/map-cache.js'

const royale={mode:'squad',arena:'canopy'}
const campaign={mode:'campaign',arena:'canopy'}
function fake(t,urlExpected='map-worker.js'){
  const workers=[],images=[]
  class Worker{
    constructor(url){
      assert.equal(url,urlExpected)
      workers.push(this)
    }
    postMessage(message,transfer){
      this.message=message
      assert.deepEqual(transfer,[])
      assert.ok(Array.isArray(message.paths)&&message.paths.length)
      assert.ok(Array.isArray(message.edges))
    }
    finish(){
      const image={id:this.message.arena.id,closed:false,close(){this.closed=true}}
      images.push(image)
      this.onmessage({data:image})
      return image
    }
    terminate(){this.done=true}
  }
  for(const [key,value] of Object.entries({
    location:{protocol:'https:'},OffscreenCanvas:class{},Worker,createImageBitmap:async image=>image
  })){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,writable:true,value})
    t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key]})
  }
  return {workers,images}
}
test('Map preparation shares requests and leaves the displayed arena alive through rapid reversals',async t=>{
  const {workers}=fake(t)
  const {prime,take}=mapCache()
  const flight=prime(royale)
  assert.equal(flight,prime({mode:'royale'}))
  await new Promise(setImmediate)
  const campus=workers[0].finish()
  await flight
  assert.equal(campus.id,'campus')
  assert.equal(take(getArena('campus')),campus)
  const option=prime(campaign)
  await new Promise(setImmediate)
  const canopy=workers[0].finish()
  await option
  const stale=prime(campaign,'highrise')
  await new Promise(setImmediate)
  assert.equal(workers.length,1)
  assert.equal(workers[0].message.arena.id,'highrise')
  await prime(campaign)
  const discarded=workers[0].finish()
  await stale
  assert.equal(discarded.closed,true)
  assert.ok(!workers[0].done)
  assert.equal(take(getArena('canopy')),canopy)
  assert.equal(take(getArena('campus')),campus)
  assert.equal(campus.closed,false)
  assert.equal(canopy.closed,false)
})
test('Loading a later saved chapter uses its current district and discards superseded maps',async t=>{
  const {workers}=fake(t)
  const {prime,take}=mapCache()
  const stale=prime(royale)
  const active=prime(campaign,'switchyard')
  await new Promise(setImmediate)
  assert.equal(workers.length,1)
  const district=workers[0].finish()
  await Promise.all([active,stale])
  assert.equal(district.id,'switchyard')
  assert.equal(take(getArena('switchyard')),district)
  const next=prime(campaign,'highrise')
  await new Promise(setImmediate)
  const replacement=workers[0].finish()
  const latest=prime(royale)
  await next
  await new Promise(setImmediate)
  const campus=workers[0].finish()
  await latest
  assert.equal(replacement.closed,true)
  assert.equal(district.closed,false)
  assert.equal(take(getArena('campus')),campus)
  const back=prime(campaign)
  await new Promise(setImmediate)
  assert.equal(workers.length,1)
  const canopy=workers[0].finish()
  await back
  assert.equal(district.closed,true)
  assert.equal(campus.closed,false)
  assert.equal(take(getArena('canopy')),canopy)
})

test('The worker starts while the atlas is loading and only the latest arena receives a texture',async t=>{
  const {workers}=fake(t)
  const previous=Object.getOwnPropertyDescriptor(globalThis,'Image')
  let paper
  globalThis.Image=class{constructor(){paper=this} close(){this.closed=true}}
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'Image',previous);else delete globalThis.Image})
  const {prime,take}=mapCache()
  const first=prime(royale)
  await Promise.resolve()
  assert.equal(workers.length,1)
  assert.equal(paper.fetchPriority,'high')
  assert.equal(workers[0].message,undefined)
  const active=prime(campaign)
  await first
  assert.equal(workers.length,1)
  const target=workers[0]
  target.postMessage=(message,transfer)=>{
    assert.equal(message.texture,paper)
    assert.deepEqual(transfer,[paper])
    target.message=message
    target.finish()
  }
  paper.onload()
  await active
  assert.equal(target.message.arena.id,'canopy')
  assert.equal(take(getArena('canopy')).id,'canopy')
  assert.ok(!target.done)
  assert.equal(paper.closed,true)
})

test('A busy painter skips intermediate maps and never applies an older response to a new request',async t=>{
  const {workers}=fake(t)
  const {prime,take}=mapCache()
  const first=prime(royale)
  await new Promise(setImmediate)
  const middle=prime(campaign,'highrise')
  await new Promise(setImmediate)
  const last=prime(campaign,'switchyard')
  await new Promise(setImmediate)
  assert.equal(workers.length,1)
  assert.equal(workers[0].message.arena.id,'campus')
  const stale=workers[0].finish()
  await Promise.all([first,middle])
  await new Promise(setImmediate)
  assert.equal(stale.closed,true)
  assert.equal(workers[0].message.arena.id,'switchyard')
  const result=workers[0].finish()
  await last
  assert.equal(take(getArena('switchyard')),result)
  assert.equal(workers.length,1)
})

test('The offline painter keeps one script alive across modes and replaces a failed worker',async t=>{
  const {workers}=fake(t,'blob:map')
  globalThis.location.protocol='file:'
  let loads=0,created=0,revoked=0
  t.mock.method(globalThis,'fetch',async path=>{
    assert.equal(path,'map-worker.js')
    loads++
    return new Response('script')
  })
  t.mock.method(URL,'createObjectURL',()=>{created++;return 'blob:map'})
  t.mock.method(URL,'revokeObjectURL',url=>{assert.equal(url,'blob:map');revoked++})
  const {prime,take}=mapCache()
  const first=prime(royale)
  await new Promise(setImmediate)
  const campus=workers[0].finish()
  await first
  assert.equal(take(getArena('campus')),campus)
  const next=prime(campaign)
  await new Promise(setImmediate)
  const canopy=workers[0].finish()
  await next
  assert.equal(take(getArena('canopy')),canopy)
  assert.deepEqual([loads,created,revoked,workers.length],[1,1,0,1])
  const broken=prime(campaign,'highrise')
  await new Promise(setImmediate)
  const skip=prime(royale)
  workers[0].onerror({preventDefault(){}})
  await Promise.all([broken,skip])
  assert.ok(workers[0].done)
  assert.deepEqual([loads,created,revoked],[1,1,1])
  const fresh=prime(campaign,'switchyard')
  await new Promise(setImmediate)
  assert.equal(workers.length,2)
  const target=workers[1].finish()
  await fresh
  assert.equal(take(getArena('switchyard')),target)
  assert.deepEqual([loads,created,revoked],[2,2,1])
})

test('A late bitmap from a cancelled transfer closes before it reaches the worker',async t=>{
  const {workers}=fake(t)
  const previous=Object.getOwnPropertyDescriptor(globalThis,'Image')
  let paper,resolve
  globalThis.Image=class{constructor(){paper=this}}
  t.after(()=>{if(previous)Object.defineProperty(globalThis,'Image',previous);else delete globalThis.Image})
  let calls=0
  globalThis.createImageBitmap=()=>++calls===1?new Promise(done=>{resolve=done}):undefined
  const {prime,take}=mapCache()
  const first=prime(royale)
  paper.onload()
  await new Promise(setImmediate)
  const next=prime(campaign)
  await first
  let closed=0
  resolve({close(){closed++}})
  await new Promise(setImmediate)
  assert.equal(closed,1)
  assert.equal(workers.length,1)
  assert.equal(workers[0].message.arena.id,'canopy')
  const image=workers[0].finish()
  await next
  assert.equal(take(getArena('canopy')),image)
})
