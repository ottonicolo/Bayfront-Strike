import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createImpact} from '../src/impact.js'
import {createGame} from '../src/battle.js'

function fixture(mode='clash',arena='switchyard'){
  const game=createGame({mode,arena},420),fx=createImpact()
  game.ready()
  game.drain()
  const [mesh]=fx.group.children
  return {game,fx,mesh,geo:mesh.geometry}
}

test('Impact prewarming and clearing preserve a single depth-tested pass',()=>{
  const {game,fx,mesh,geo}=fixture()
  assert.equal(fx.group.children.length,1)
  assert.ok(mesh.material.depthTest&&!mesh.material.depthWrite)
  assert.equal(mesh.visible,false)
  fx.group.visible=false
  assert.throws(()=>fx.warm(()=>{
    assert.ok(fx.group.visible&&mesh.visible&&geo.instanceCount)
    throw Error('cancel')
  }),/cancel/)
  assert.equal(fx.group.visible,false)
  assert.equal(mesh.visible,false)
  fx.group.visible=true
  fx.update(game,[{kind:'land',id:6}],.01)
  const active=geo.instanceCount
  assert.ok(active>1)
  assert.equal(fx.warm(()=>7),7)
  assert.equal(geo.instanceCount,active)
  fx.reset()
  assert.equal(mesh.visible,false)
  assert.equal(geo.instanceCount,0)
})

test('Remote streaks use the frame muzzle, observed streaks start below the eye',()=>{
  const {game,fx,geo}=fixture()
  const start=new Vector3(1,1.61,2),point=new Vector3(1,1.61,-9),tip=new Vector3(1.25,1.35,1.22)
  const shot={kind:'shot',start,point,id:5,weapon:'rifle',target:-1,solid:false}
  const frames={muzzle:(idx,out)=>{assert.equal(idx,4);return out.copy(tip)}}
  fx.update(game,[shot],.008,frames)
  const {origin,axis}=geo.attributes
  assert.equal(geo.instanceCount,1)
  assert.ok(tip.distanceTo(new Vector3().fromBufferAttribute(origin,0))<.0001)
  assert.ok(point.distanceTo(new Vector3().fromBufferAttribute(axis,0))<.0001)
  game.watching=5
  game.view.yaw=0
  fx.reset()
  fx.update(game,[shot],.008,{muzzle:()=>assert.fail('view model muzzle requested')})
  assert.ok(origin.getX(0)>start.x&&origin.getY(0)<start.y&&origin.getZ(0)<start.z)
  assert.equal(start.y,1.61)
  fx.update(game,[],.25)
  assert.equal(geo.instanceCount,0)
})

test('Shield, delayed fragments and relay pulses expire and reset between rounds',()=>{
  const {game,fx,geo}=fixture('relay')
  game.hit(game.hero,game.actors[5],200,'head')
  fx.update(game,game.drain(),0)
  assert.ok(geo.instanceCount>=2)
  fx.update(game,[],.955)
  assert.ok(geo.instanceCount>2)
  fx.update(game,[],.7)
  assert.equal(geo.instanceCount,0)
  for(const kind of ['link','pulse','break']){
    game.linked=0
    fx.update(game,[{kind,id:1,node:0}],0)
    assert.ok(geo.instanceCount>0)
    fx.update(game,[{kind:'prepare'}],0)
    assert.equal(geo.instanceCount,0)
  }
})

test('All modes retain bounded finite buffers through rapid events',()=>{
  for(const [mode,arena] of [['clash','switchyard'],['relay','canopy'],['range','highrise']]){
    const {game,fx,geo,mesh}=fixture(mode,arena)
    const {data}=geo.attributes.origin
    const stress=Array.from({length:150},(_,i)=>({kind:'shot',id:1,weapon:'marksman',
      start:new Vector3(0,1.63,5),point:new Vector3(i*.1,0,-6),solid:true,target:-1}))
    fx.update(game,stress,.012)
    assert.ok(geo.instanceCount<=data.count)
    assert.ok(data.array.every(Number.isFinite))
    game.auto=true
    for(let i=0;i<600;i++){
      game.step()
      fx.update(game,game.drain(),1/120)
      assert.equal(mesh.visible,geo.instanceCount>0)
      assert.equal(geo.attributes.origin.data,data)
      assert.ok(geo.instanceCount<=data.count)
    }
    assert.ok(data.array.every(Number.isFinite))
    fx.update(game,[],2)
    assert.equal(geo.instanceCount,0)
  }
})
