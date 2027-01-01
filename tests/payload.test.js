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

test('Campus byte progress is monotonic and completes only after successful decoding',async t=>{
  const bytes=gzipSync('one campus')
  const chunks=()=>new ReadableStream({
    start(controller){
      for(let i=0;i<bytes.length;i+=5)controller.enqueue(bytes.subarray(i,i+5))
      controller.close()
    }
  })
  const headers={'Content-Length':String(bytes.length)}
  const load=t.mock.method(globalThis,'fetch',async()=>new Response(chunks(),{headers}))
  const progress=[]
  const data=await payload('city',ratio=>progress.push(ratio))
  assert.equal(new TextDecoder().decode(data),'one campus')
  assert.equal(load.mock.callCount(),1)
  assert.ok(progress.length>2&&progress.every((v,i)=>v>(progress[i-1]||0)&&v<=1))
  assert.equal(progress.at(-1),1)
  for(const metadata of [{},{...headers,'Content-Encoding':'br'}]){
    load.mock.mockImplementation(async()=>new Response(chunks(),{headers:metadata}))
    const values=[]
    await payload('city',value=>values.push(value))
    assert.deepEqual(values,[1])
  }
  const invalid=[]
  load.mock.mockImplementation(async()=>new Response(bytes.subarray(0,10),{headers}))
  await assert.rejects(payload('city',value=>invalid.push(value)))
  assert.ok(invalid.every(value=>value<1))
})
