import test from 'node:test'
import assert from 'node:assert/strict'
import {getArena} from '../src/arena.js'
import {mapCache} from '../src/map-cache.js'

const royale={mode:'squad',arena:'canopy'}
const campaign={mode:'campaign',arena:'canopy'}
function fake(t){
  const workers=[],images=[]
  class Worker{
    constructor(url){
      assert.equal(url,'map-worker.js')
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
    Object.defineProperty(globalThis,key,{configurable:true,value})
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
  const canopy=workers[1].finish()
  await option
  const stale=prime(campaign,'highrise')
  await new Promise(setImmediate)
  assert.equal(workers.length,3)
  await prime(campaign)
  await stale
  assert.ok(workers.every(w=>w.done))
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
  const replacement=workers[1].finish()
  const latest=prime(royale)
  await next
  const campus=workers[2].finish()
  await latest
  assert.equal(replacement.closed,true)
  assert.equal(district.closed,false)
  assert.equal(take(getArena('campus')),campus)
  const back=prime(campaign)
  await new Promise(setImmediate)
  const canopy=workers[3].finish()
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
  assert.equal(workers[0].done,true)
  const target=workers[1]
  target.postMessage=(message,transfer)=>{
    assert.equal(message.texture,paper)
    assert.deepEqual(transfer,[paper])
    target.message=message
    target.finish()
  }
  paper.onload()
  await active
  assert.equal(workers[0].message,undefined)
  assert.equal(take(getArena('canopy')).id,'canopy')
  assert.equal(target.done,true)
  assert.equal(paper.closed,true)
})
