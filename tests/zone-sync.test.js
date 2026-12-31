import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../src/battle.js'
import {skipDrop} from '../src/drop.js'
import {eliminateRoyale,phases,refreshZone} from '../src/royale.js'
import {captureRoyale,restoreRoyale,validRoyale} from '../src/royale-save.js'
import {matchFrame,readFrame} from '../src/match-wire.js'
import {createSession} from '../src/session.js'

function landed(mode){
  const g=createGame({mode},17344)
  skipDrop(g)
  g.ticks=180*120+53
  g.time=g.ticks/120
  for(const a of g.actors)a.grace=0
  g.drain()
  return g
}

test('A save restores the current circle during a warning or a contraction, including storm damage',()=>{
  for(const mode of ['royale','squad']){
    const g=landed(mode)
    g.send('storm',g.hero,{amount:4})
    for(const delta of [325,-615]){
      refreshZone(g,1,g.ticks+delta)
      const save=captureRoyale(g)
      assert.deepEqual(save.zone,{stage:1,start:g.ticks+delta})
      assert.equal(save.events.at(-1).amount,4)
      const resumed=restoreRoyale(save)
      assert.deepEqual(resumed.zone,g.zone)
      assert.deepEqual(resumed.circles,g.circles)
      assert.deepEqual(captureRoyale(resumed),save)
    }
  }
})

test('A save on the exact elimination tick preserves the warning until the next simulation step',()=>{
  const g=landed('royale')
  refreshZone(g,1,g.ticks+30*120)
  for(const a of g.actors.slice(phases[1].players))eliminateRoyale(g,a)
  const resumed=restoreRoyale(captureRoyale(g))
  assert.deepEqual(resumed.zone,g.zone)
  const previous=g.zone.start
  g.step();resumed.step()
  assert.ok(g.zone.start<previous)
  assert.deepEqual(resumed.zone,g.zone)
})

test('Older campus saves get a fresh warning and invalid circle states are rejected',()=>{
  const g=landed('royale')
  refreshZone(g,1,g.ticks-479)
  const save=captureRoyale(g)
  for(const zone of [null,{stage:0,start:-1},{stage:-1,start:0},{stage:phases.length,start:0},
    {stage:1,start:1.25},{stage:1,start:g.ticks+90*120+1},{stage:1,start:0,r:45}]){
    assert.equal(validRoyale({...save,zone}),false)
  }
  delete save.zone
  const copy=restoreRoyale(save)
  assert.equal(copy.zone.stage,0)
  assert.equal(copy.zone.start,copy.ticks+90*120)
  assert.ok(captureRoyale(copy))
})

test('A guest joining during a contraction receives the host circle and personal storm event',()=>{
  const g=landed('squad')
  const guest=createSession({send:()=>true},{self:2,settings:g.options,members:[]},g.startingSeed)
  guest.start()
  for(const delta of [1620,-124]){
    g.ticks+=1800
    g.time=g.ticks/120
    refreshZone(g,1,g.ticks+delta)
    const frame=matchFrame(g,[{id:2,kind:'storm',amount:7}])
    assert.ok(guest.data(frame,0))
    assert.deepEqual(guest.game.zone,g.zone)
    assert.deepEqual(guest.game.circles,g.circles)
    const e=guest.game.drain().at(-1)
    assert.deepEqual([e.kind,e.id,e.amount],['storm',0,7])
  }
  assert.equal(readFrame(matchFrame(g,[{id:2,kind:'storm',amount:101}]),'squad',2),null)
  g.zone={stage:phases.length,start:0}
  assert.equal(readFrame(matchFrame(g,[]),'squad',2),null)
  g.zone={stage:1,start:g.ticks+90*120+1}
  assert.equal(readFrame(matchFrame(g,[]),'squad',2),null)
})
