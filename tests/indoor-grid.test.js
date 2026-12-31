import test from 'node:test'
import assert from 'node:assert/strict'
import {getArena} from '../src/arena.js'
import {buildings} from '../src/places.js'
import {canStand} from '../src/storeys.js'
import {storeyHeight,furnishings} from '../src/floorplan.js'
import {roomDirection} from '../src/indoor-ai.js'

test('Room sectors agree with full furniture scans at cell boundaries and jump heights',()=>{
  for(const h of buildings(getArena('campus'))){
    const height=storeyHeight(h),limit=Math.min(height-1.91,height*.5-.16)
    for(let i=0;i<h.floors;i++){
      const furniture=furnishings(h,i)
      for(const pad of [.415,.43,.63,.75])for(let x=-4;x<=8;x+=2)for(let z=-8;z<=8;z+=2){
        for(const shift of [-1e-6,0,1e-6]){
          const u=x+shift,v=z-shift,feet=shift<0?0:shift===0?.76:1.22
          const blocked=furniture.some(b=>Math.abs(u-b.x)<b.w*.5+pad&&Math.abs(v-b.z)<b.d*.5+pad&&(b.h>feet||b.h>limit))
          assert.equal(canStand(h,i,u,v,pad,feet),!blocked)
        }
      }
    }
  }
})

test('Shared route buffers preserve each destination across floors and evictions',()=>{
  const h=buildings(getArena('campus')).find(h=>h.code==='L')
  const targets=[-4,-2,0,2,4,6,8].map(u=>({u,v:-7.125}))
  const walk=(i,t)=>roomDirection(h,i,-6.125,4.25,t)
  const expected=targets.map(t=>walk(1,t))
  assert.ok(expected.some((q,i)=>q!==targets[i]))
  for(const k of [5,4,6,2,3,0,5,1,2,3,4,1,5,0,6]){
    walk(2,targets[k])
    assert.deepEqual(walk(1,targets[k]),expected[k])
  }
})
