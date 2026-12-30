import {test} from 'node:test'
import assert from 'node:assert/strict'
import {followTile} from '../src/store.js'

function shelf(t){
  const hand=new Map(),watched=new Set()
  let resize,ready,selected=127
  const old=globalThis.ResizeObserver
  globalThis.ResizeObserver=class{
    constructor(cb){resize=cb}
    disconnect(){watched.clear()}
    observe(el){watched.add(el)}
  }
  t.after(()=>{
    if(old)globalThis.ResizeObserver=old
    else delete globalThis.ResizeObserver
  })
  const tiles=Array.from({length:128},(_,i)=>({
    getBoundingClientRect(){
      const top=48+Math.floor(i/grid.columns)*grid.height-grid.scrollTop
      return {top,bottom:top+grid.height-6}
    }
  }))
  const grid={
    columns:4,height:200,clientHeight:490,scrollTop:0,
    getBoundingClientRect(){return {top:48,bottom:48+grid.clientHeight}},
    ownerDocument:{fonts:{ready:new Promise(resolve=>{ready=resolve})}},
    addEventListener:(event,cb)=>hand.set(event,cb),
    querySelector:()=>tiles[selected]
  }
  const follow=followTile(grid)
  return {grid,follow,ready,resize,watched,user:key=>hand.get(key)(),pick:n=>{selected=n;follow.track()},
    visible:()=>{
      const tile=tiles[selected].getBoundingClientRect(),box=grid.getBoundingClientRect()
      return tile.top>=box.top&&tile.bottom<=box.bottom
    }}
}

test('Deep-linked outfits stay visible when font metrics and column counts change',async t=>{
  const s=shelf(t)
  s.follow.track()
  assert.ok(s.visible())
  assert.equal(s.watched.size,2)
  s.grid.height+=9
  assert.ok(!s.visible())
  s.ready()
  await Promise.resolve()
  assert.ok(s.visible())
  for(const n of [0,2,96,127]){
    s.pick(n)
    for(const columns of [3,4,5]){
      s.grid.columns=columns
      s.resize()
      assert.ok(s.visible())
    }
  }
  s.follow.stop()
  assert.equal(s.watched.size,0)
})

for(const action of ['pointerdown','wheel','keydown'])test('Manual '+action+' wins over late store layout changes',async t=>{
  const s=shelf(t)
  s.follow.track()
  s.user(action)
  s.grid.scrollTop=17
  s.grid.height=246
  s.ready()
  await Promise.resolve()
  s.resize()
  assert.equal(s.watched.size,0)
  assert.equal(s.grid.scrollTop,17)
  s.pick(101)
  assert.ok(s.visible())
})

test('Closing the store or hiding a selected outfit stops automatic scrolling',async t=>{
  const s=shelf(t)
  s.pick(67)
  s.pick(-1)
  assert.equal(s.watched.size,0)
  s.pick(56)
  s.follow.stop()
  s.grid.scrollTop=0
  s.ready()
  s.resize()
  await Promise.resolve()
  assert.equal(s.grid.scrollTop,0)
})
