import {test} from 'node:test'
import assert from 'node:assert/strict'
import {keyMap,mouseCapture} from '../src/controls.js'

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

function fakeMouse(){
  const listeners={},jobs=new Map(),moves=[]
  let id=0,requests=0,exits=0,releases=0,time=0
  function listen(name,fn){listeners[name]=fn}
  function send(name,data={}){listeners[name](data)}
  const win={innerWidth:1280,innerHeight:720,addEventListener:listen,performance:{now:()=>time},clearTimeout:key=>jobs.delete(key),
    setTimeout(fn,ms){jobs.set(++id,{fn,at:time+ms});return id}}
  const doc={defaultView:win,addEventListener:listen,body:{dataset:{}},exitPointerLock(){exits++}}
  const canvas={ownerDocument:doc,requestPointerLock(){requests++}}
  const capture=mouseCapture(canvas,(x,y)=>moves.push([x,y]),()=>{releases++;capture.leave()})
  return {capture,moves,canvas,doc,send,
    state:()=>[doc.body.dataset.look,requests,exits,releases],
    lock(on){doc.pointerLockElement=on?canvas:null;send('pointerlockchange')},
    move(x,y,dx=0,dy=0){send('mousemove',{target:canvas,clientX:x,clientY:y,movementX:dx,movementY:dy})},
    steer(ticks){for(let n=0;n<ticks;n++)capture.steer()},
    still(){const before=moves.length;this.steer(90);assert.equal(moves.length,before)},
    wait(ms){
      time+=ms
      for(const [key,timer] of jobs)if(timer.at<=time){jobs.delete(key);timer.fn()}
    }}
}
test('desktop activation requests capture synchronously and native deltas do not depend on a button',()=>{
  const c=fakeMouse()
  c.capture.enter()
  assert.deepEqual(c.state(),['pending',1,0,0])
  c.lock(true)
  c.move(5,7,800,-87)
  c.move(5,7,800,114)
  assert.deepEqual(c.moves,[[800,-87],[800,114]])
  assert.deepEqual(c.state(),['locked',1,0,0])
  c.lock(false)
  c.move(110,300)
  c.send('focus')
  c.wait(700)
  assert.deepEqual(c.state(),[undefined,1,0,1])
  assert.equal(c.moves.length,2)
})
test('temporary release and rapid return wait for unlock without pausing or leaking a turn',()=>{
  const c=fakeMouse()
  c.capture.enter()
  c.lock(true)
  c.capture.leave()
  c.move(204,146,3,14)
  c.capture.enter()
  assert.deepEqual(c.state(),['pending',1,1,0])
  c.lock(false)
  c.lock(true)
  assert.deepEqual(c.state(),['locked',2,1,0])
  assert.deepEqual(c.moves,[])
})
test('Browser Escape never relocks by itself and a single click survives the browser cooldown',()=>{
  for(const native of [true,false]){
    const c=fakeMouse()
    c.capture.enter()
    c.lock(true)
    if(!native){c.capture.escape();c.capture.leave()}
    c.lock(false)
    c.send('focus')
    c.wait(50)
    assert.equal(c.capture.active,false)
    assert.equal(c.state()[1],1)
    c.capture.enter()
    c.send('pointerlockerror')
    c.send('webkitpointerlockerror')
    c.wait(1150)
    assert.equal(c.state()[1],2)
    c.wait(150)
    assert.equal(c.state()[1],3)
    c.lock(true)
    c.move(15,9,1900,200)
    c.wait(900)
    assert.deepEqual(c.moves,[[1900,200]])
    assert.deepEqual(c.state(),['locked',3,native?0:1,native?1:0])
  }
})
test('A cancelled cooldown cannot lock a menu or a tab that loses focus',()=>{
  const c=fakeMouse()
  c.capture.enter();c.lock(true);c.lock(false)
  c.capture.enter();c.send('pointerlockerror')
  c.capture.leave()
  c.wait(1800)
  c.send('focus')
  assert.deepEqual(c.state(),[undefined,2,0,1])
})
test('Only a bounded retry follows Escape if the browser permanently refuses capture',async()=>{
  const c=fakeMouse()
  c.capture.enter();c.lock(true);c.lock(false)
  let attempts=0
  c.canvas.requestPointerLock=()=>{attempts++;return Promise.reject(new Error('denied'))}
  c.capture.enter()
  await Promise.resolve()
  c.send('pointerlockerror')
  c.wait(1400)
  await Promise.resolve()
  c.wait(2500)
  assert.equal(c.capture.relative,true)
  assert.equal(attempts,2)
})
test('missing, rejected and silent capture let a moving mouse aim immediately',async()=>{
  for(const ask of [undefined,()=>{throw new Error('blocked')},()=>Promise.reject(new Error('no focus')),()=>{}]){
    const c=fakeMouse()
    c.canvas.requestPointerLock=ask
    c.send('pointerdown',{clientX:85,clientY:110})
    c.capture.enter()
    c.move(104,156)
    await Promise.resolve()
    c.wait(750)
    c.move(122,100)
    assert.deepEqual(c.moves,[[19,46],[18,-56]])
    assert.equal(c.capture.relative,true)
    c.capture.leave()
    c.move(125,102)
    assert.equal(c.moves.length,2)
    assert.equal(c.capture.relative,false)
  }
})
test('focus retries a failed capture, while a late success on the menu is released',()=>{
  const c=fakeMouse()
  c.capture.enter()
  c.send('pointerlockerror')
  assert.deepEqual(c.state(),['relative',1,0,0])
  c.send('focus')
  c.lock(true)
  assert.deepEqual(c.state(),['locked',2,0,0])
  c.capture.leave()
  c.lock(false)
  c.capture.enter()
  c.capture.leave()
  c.lock(true)
  c.lock(false)
  c.wait(1100)
  assert.deepEqual(c.state(),[undefined,3,2,0])
})
test('capture recovers when the browser skips an unlock event',()=>{
  const c=fakeMouse()
  c.capture.enter()
  c.lock(true)
  c.capture.leave()
  c.doc.pointerLockElement=null
  c.capture.enter()
  c.wait(650)
  c.lock(true)
  assert.deepEqual(c.state(),['locked',2,1,0])
})
test('a stale rejected request cannot interrupt a newer captured game',async()=>{
  const c=fakeMouse()
  let reject
  c.canvas.requestPointerLock=()=>new Promise((resolve,deny)=>{reject=deny})
  c.capture.enter()
  c.capture.leave()
  c.canvas.requestPointerLock=()=>{}
  c.capture.enter()
  c.lock(true)
  reject(new Error('old request'))
  await Promise.resolve()
  c.send('pointerlockerror')
  assert.equal(c.capture.relative,false)
  assert.equal(c.state()[0],'locked')
})
test('a pending relock is cancelled when a menu opens',()=>{
  const c=fakeMouse()
  for(let n=0;n<5;n++){
    c.capture.enter()
    c.capture.leave()
  }
  c.wait(900)
  assert.deepEqual(c.state(),[undefined,3,0,0])
})
test('edge continuation works only on an outward horizontal move without native capture',()=>{
  const c=fakeMouse()
  c.canvas.requestPointerLock=undefined
  c.capture.enter()
  c.move(718,341)
  c.move(1276,341)
  c.steer(12)
  const first=c.moves.length
  c.steer(406)
  const turn=c.moves.slice(first).reduce((sum,[x])=>sum+x,0)
  assert.ok(turn*.00224>Math.PI*2)
  assert.ok(c.moves.slice(first).every(([x,y])=>x>0&&y===0))
  c.move(1275,341)
  c.still()
  c.move(1278,713)
  c.still()
  c.move(2,8)
  c.still()
  c.move(1,362)
  const prior=c.moves.length
  c.steer(90)
  assert.ok(c.moves.length>prior)
  assert.ok(c.moves.slice(prior).every(([x,y])=>x<0&&y===0))
  c.capture.leave()
  c.still()
})
test('exit, resize, reentry, native lock and pause all cancel edge steering',()=>{
  const c=fakeMouse()
  c.capture.enter()
  c.send('pointerlockerror')
  for(const cancel of ['mouseleave','mouseout','resize']){
    c.move(320,256)
    c.move(1279,256)
    c.send(cancel,{target:c.canvas})
    c.still()
    const before=c.moves.length
    c.move(1278,256,600,-200)
    assert.equal(c.moves.length,before)
    c.still()
  }
  c.move(1279,256)
  c.lock(true)
  c.still()
  c.move(1279,256,-3,7)
  c.still()
  c.lock(false)
  c.still()
})
test('a click during an unresponsive browser request retries exactly once',()=>{
  const c=fakeMouse()
  c.capture.enter()
  c.capture.request(true)
  c.capture.request(true)
  c.wait(700)
  assert.deepEqual(c.state(),['relative',2,0,0])
  c.wait(700)
  assert.deepEqual(c.state(),['relative',2,0,0])
  c.capture.leave()
})
