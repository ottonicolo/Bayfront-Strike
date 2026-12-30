import {test} from 'node:test'
import assert from 'node:assert/strict'
import {keyMap} from '../src/controls.js'

test('movement controls keep both shift and control keys while binding left option independently',()=>{
  const map=keyMap()
  assert.equal(map.resolve('ShiftRight'),'ShiftLeft')
  assert.equal(map.resolve('ControlRight'),'ControlLeft')
  assert.equal(map.resolve('AltLeft'),'AltLeft')
  assert.equal(map.resolve('AltRight'),'')
  map.bind('ShiftLeft','KeyI')
  assert.equal(map.resolve('ShiftLeft'),'')
  assert.equal(map.resolve('ShiftRight'),'')
  assert.equal(map.resolve('KeyI'),'ShiftLeft')
  map.bind('Space','ShiftRight')
  assert.equal(map.resolve('ShiftLeft'),'Space')
  assert.equal(map.resolve('ShiftRight'),'Space')
})
test('rebinding releases old keys, swaps conflicts and survives round trips',()=>{
  const map=keyMap()
  assert.equal(map.bind('KeyW','ArrowUp'),'')
  assert.equal(map.resolve('KeyW'),'')
  assert.equal(map.resolve('ArrowUp'),'KeyW')
  assert.equal(map.bind('Space','ArrowUp'),'KeyW')
  const saved=keyMap(JSON.parse(JSON.stringify(map.snapshot())))
  assert.equal(saved.resolve('Space'),'KeyW')
  assert.equal(saved.resolve('ArrowUp'),'Space')
  saved.reset()
  assert.deepEqual(saved.snapshot(),keyMap().snapshot())
})
test('reserved and unknown keys never displace a binding',()=>{
  const map=keyMap()
  const initial=map.snapshot()
  for(const code of ['Escape','Tab','MetaLeft','Unidentified','toString','__proto__']){
    assert.equal(map.bind('AltLeft',code),null)
  }
  assert.deepEqual(map.snapshot(),initial)
  assert.equal(map.resolve('Escape'),'Escape')
  for(const invalid of [{...initial,Space:'KeyW'},{...initial,Space:'Escape'},{KeyW:undefined},null]){
    assert.deepEqual(keyMap(invalid).snapshot(),initial)
  }
})
test('imported partial bindings preserve unused defaults and reject collisions',()=>{
  const map=keyMap({KeyW:'ArrowUp',KeyB:'KeyI'})
  assert.equal(map.resolve('KeyW'),'')
  assert.equal(map.resolve('ArrowUp'),'KeyW')
  assert.equal(map.resolve('KeyI'),'KeyB')
  assert.equal(map.resolve('KeyS'),'KeyS')
  assert.deepEqual(keyMap({KeyW:'KeyS'}).snapshot(),keyMap().snapshot())
})
