import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createFrames,preheatFrames} from '../src/frames.js'

test('Interrupted preheating resumes in slices, coalesces simultaneous requests and shares only geometry',async()=>{
  const stop=new Error('interrupted')
  await assert.rejects(preheatFrames(async()=>{throw stop},0),stop)
  let slices=0
  const active=preheatFrames(async()=>{
    slices++
    assert.equal(preheatFrames(),active)
    await Promise.resolve()
  },0)
  assert.equal(active,preheatFrames())
  await active
  assert.ok(slices>200)
  assert.equal(active,preheatFrames())
  const crowd=createFrames(200),preview=createFrames(1)
  try{
    assert.equal(crowd.group.children.length,preview.group.children.length)
    for(const mesh of crowd.group.children){
      if(!mesh.receiveShadow)continue
      const other=preview.group.getObjectByName(mesh.name)
      assert.equal(mesh.geometry.index,other.geometry.index,mesh.name)
      assert.equal(mesh.geometry.attributes.position,other.geometry.attributes.position,mesh.name)
      assert.notEqual(mesh.geometry.attributes.pulse,other.geometry.attributes.pulse,mesh.name)
      assert.notEqual(mesh.instanceMatrix,other.instanceMatrix,mesh.name)
      if(mesh.geometry.attributes.groom){
        assert.notEqual(mesh.geometry.attributes.earPose.data,other.geometry.attributes.earPose.data)
      }
    }
  }finally{
    crowd.dispose()
    preview.dispose()
  }
})
