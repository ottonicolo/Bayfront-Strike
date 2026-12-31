import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../src/battle.js'
import {skipDrop} from '../src/drop.js'
import {captureRoyale,restoreRoyale} from '../src/royale-save.js'
import {matchFrame,readFrame} from '../src/match-wire.js'
import {groundLevel,fallDamage} from '../src/terrain.js'
import {buildings,indoorPoint} from '../src/places.js'
import {furnishings} from '../src/floorplan.js'
import {validPlace} from '../src/storeys.js'
import {measure} from '../src/hud.js'

const dt=1/120
function arena(mode){
  const game=createGame({mode},13)
  if(game.drop)skipDrop(game)
  else game.ready()
  const a=game.hero
  a.shield=40
  a.grace=0
  game.drain()
  return game
}
function settle(game){
  const a=game.hero
  for(let j=0;j<600&&!a.grounded;j++)game.move(a,dt)
  assert.ok(a.grounded)
  assert.equal(a.vy,0)
}

test('A standing jump clears the 1.01 m campus ledge in both directions',()=>{
  const g=arena('squad'),a=g.hero
  a.position.set(23.25,11.31,-54.75)
  assert.equal(groundLevel(g.arena,23.75,-54.75),12.32)
  a.moveX=2
  for(let i=0;i<40;i++)g.move(a,dt)
  assert.ok(a.position.x<23.5)
  g.control(a,dt,{jump:true})
  a.moveX=1
  for(let i=0;i<45;i++)g.move(a,dt)
  a.moveX=0
  settle(g)
  assert.equal(a.position.y,12.32)
  assert.ok(captureRoyale(g))
  a.moveX=-2
  for(let i=0;i<40;i++)g.move(a,dt)
  a.moveX=0
  settle(g)
  assert.equal(a.position.y,11.31)
  assert.equal(a.hp,100)
})

test('Drop damage uses the distance to the landing, ignoring armor and never crediting a kill',()=>{
  for(const mode of ['royale','squad','campaign','coop']){
    for(const metres of [1,3,3.1,6,9,11.9,12,19]){
      const game=arena(mode),a=game.hero
      if(game.mode==='royale')a.position.set(23.25,11.31,-54.75)
      else a.position.set(-20.25,game.arena.elevation(-20.25,-41.75),-41.75)
      const floor=a.position.y
      a.position.y+=metres
      a.grounded=false
      settle(game)
      const label=mode+' '+metres
      assert.equal(a.hp,100-fallDamage(metres),label)
      assert.equal(a.alive,metres<12,label)
      assert.equal(a.deaths,Number(metres>=12))
      assert.equal(a.shield,40)
      assert.equal(a.position.y,floor)
      assert.equal(game.actors.reduce((n,q)=>n+q.kills,0),0)
      assert.equal(game.events.filter(e=>e.kind==='fall').length,Number(metres>3))
      if(metres>=12&&mode==='royale')assert.equal(game.placement,200)
    }
  }
})

test('Resuming a fall after three hours keeps the impact, damage and room clock',()=>{
  const game=arena('squad'),a=game.hero
  game.ticks=720012*2
  game.time=game.ticks/120
  a.position.set(23.25,17.31,-54.75)
  a.grounded=false
  for(const p of game.actors)p.grace=0
  for(let j=0;j<28;j++)game.move(a,dt)
  const resumed=restoreRoyale(captureRoyale(game))
  settle(game)
  settle(resumed)
  assert.equal(game.hero.hp,77)
  assert.deepEqual(resumed.hero,game.hero)
  assert.equal(measure(game.time),'3:20:01')
  const packet=readFrame(matchFrame(game,game.events),'squad',1)
  assert.equal(packet.actors[1].hp,77)
  assert.equal(packet.state.ticks,game.ticks)
  assert.equal(packet.events.find(e=>e.kind==='fall').amount,23)
})

test('The most crowded aircraft snapshot still fits the room channel and keeps essential events',()=>{
  const g=createGame({mode:'squad'},1)
  const p=g.hero.position
  const shots=Array.from({length:200},()=>({id:199,kind:'shot',weapon:'rifle',start:p,point:p}))
  shots.unshift({id:199,kind:'fall',amount:15})
  const frame=matchFrame(g,shots)
  assert.ok(frame.length<=16384)
  const data=readFrame(frame,'squad',2)
  assert.equal(data.actors.length,200)
  assert.equal(data.state.teams,50)
  assert.equal(data.events.length,150)
  assert.ok(data.events.some(e=>e.kind==='fall'&&e.id===199))
})
test('A jump onto a desk lands on its top without leaving the classroom',()=>{
  const g=arena('squad'),a=g.hero,h=buildings(g.arena).find(h=>h.code==='BC')
  const b=furnishings(h,0).find(b=>b.kind==='desk'&&Math.abs(b.x-4.12)<.05)
  const p=indoorPoint(h,b.x-1.75,b.z)
  Object.assign(a,{place:h.id,inside:true,grounded:true,vy:0})
  a.position.set(p.x,h.base,p.z)
  assert.ok(validPlace(g.arena,a))
  g.control(a,dt,{jump:true})
  for(let k=0;k<100;k++){
    a.moveX=k<48?3*h.plan.c:0
    a.moveZ=k<48?-3*h.plan.s:0
    g.move(a,dt)
    assert.ok(validPlace(g.arena,a))
  }
  assert.ok(a.grounded)
  assert.ok(Math.abs(a.position.y-h.base-b.h)<1e-6)
})
