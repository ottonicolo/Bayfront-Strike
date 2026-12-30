import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {cityLayers,payload} from '../src/payload.js'

test('City layers start together and retain their identities when replies arrive out of order',async t=>{
  const requests=[],replies=new Map()
  t.mock.method(globalThis,'fetch',url=>new Promise(resolve=>{
    requests.push(url)
    replies.set(url,resolve)
  }))
  let arrivals=0
  const result=cityLayers(()=>arrivals++)
  const names=['timber','district','skyline','shore']
  assert.deepEqual(requests.slice().sort(),names.map(n=>n+'.bin').sort())
  assert.equal(arrivals,0)
  for(const id of [2,0,3,1]){
    const bytes=new Uint8Array([id,42,255,0])
    replies.get(names[id]+'.bin')(new Response(id%2?bytes:gzipSync(bytes)))
  }
  const data=await result
  assert.equal(arrivals,4)
  for(const [id,name] of names.entries()){
    assert.deepEqual(new Uint8Array(data[name]),new Uint8Array([id,42,255,0]))
  }
  assert.equal(requests.length,4)
})

test('A missing or corrupt layer fails loading and can be requested again',async t=>{
  const load=t.mock.method(globalThis,'fetch',async()=>new Response('Unavailable',{status:503}))
  await assert.rejects(payload('district'),/district 503/)
  load.mock.mockImplementation(async()=>new Response(new Uint8Array([31,139,8,0])))
  await assert.rejects(payload('district'))
  load.mock.mockImplementation(async()=>new Response(gzipSync('restored')))
  assert.equal(new TextDecoder().decode(await payload('district')),'restored')
  assert.equal(load.mock.callCount(),3)
})
