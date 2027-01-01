import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../src/battle.js'
import {radius} from '../src/arena.js'
import {skipDrop,dropRules} from '../src/drop.js'
import {service} from '../src/ordnance.js'
import {flightLimit,flightSpeed,liftSpeed} from '../src/divinity.js'
import {validDivinePosition} from '../src/divine-flight.js'
import {building,buildings,indoorPoint,deckLanding} from '../src/places.js'
import {validPlace} from '../src/storeys.js'
import {captureRoyale} from '../src/royale-save.js'

const dt=1/120
function play(g,input={},frames=1){
  const a=g.hero
  for(let j=0;j<frames;j++){
    service(a,dt)
    g.control(a,dt,input)
    g.move(a,dt)
    assert.ok(validDivinePosition(g.arena,a),JSON.stringify([g.arena.id,a.position,a.place,a.flying,a.grounded]))
  }
}
function world(arena='campus'){
  const g=createGame(arena==='campus'?{mode:'squad',players:100,divinity:'GPT'}:{mode:'coop',arena,divinity:'GPT'},342)
  g.ready()
  skipDrop(g)
  return g
}
function airborne(g,x,y,z){
  const a=g.hero
  Object.assign(a,{grounded:false,flying:true,inside:false,place:0,vy:0,moveX:0,moveZ:0,jumpWindow:0,yaw:0})
  a.position.set(x,y,z)
}
function twice(g,ascend=true){
  play(g,{jump:true,ascend})
  play(g,{},12)
  play(g,{jump:true,ascend})
}

test('One jump never enters flight, a second tap enables hover and held vertical controls respect the altitude limit',()=>{
  const g=world(),a=g.hero,y=a.position.y
  play(g,{jump:true,ascend:true})
  play(g,{ascend:true},100)
  assert.ok(a.grounded&&!a.flying)
  assert.equal(a.position.y,y)
  twice(g)
  assert.ok(a.flying&&!a.grounded)
  play(g,{ascend:true},1800)
  assert.equal(a.position.y,flightLimit)
  assert.equal(a.vy,0)
  play(g,{crouch:true},80)
  assert.equal(a.vy,-liftSpeed)
  assert.ok(a.position.y<flightLimit)
  const hover=a.position.y
  play(g,{},80)
  assert.equal(a.position.y,hover)
  twice(g,false)
  assert.ok(!a.flying&&!a.grounded)
  play(g,{},600)
  assert.ok(a.grounded)
  assert.equal(a.position.y,y)
  assert.equal(a.hp,2000)
  assert.ok(!g.events.some(e=>e.kind==='fall'))
})

test('A god descending onto every campus and campaign roof can land safely, walk, and take off again',()=>{
  let count=0
  for(const arena of ['campus','canopy','switchyard','highrise']){
    const g=world(arena),a=g.hero
    for(const h of buildings(g.arena)){
      const {x,z}=deckLanding(h,h.x,h.z)
      airborne(g,x,h.y+2,z)
      play(g,{crouch:true},25)
      assert.ok(a.grounded&&!a.flying)
      assert.equal(a.place,h.id)
      assert.equal(a.position.y,h.y)
      assert.ok(validPlace(g.arena,a))
      assert.equal(a.hp,2000)
      play(g,{x:1},10)
      twice(g)
      play(g,{ascend:true},12)
      assert.ok(a.flying&&a.position.y>h.y+1)
      count++
    }
  }
  assert.equal(count,57)
})

test('Flight slides against the outside of towers and cannot climb through a ceiling or a classroom floor',()=>{
  const g=world('highrise'),a=g.hero,arena=g.arena,h=building(arena,2)
  const z=h.z+h.depth*.5
  airborne(g,h.x,h.y-2.25,z+6)
  play(g,{z:-1},140)
  assert.ok(a.position.z>=z+radius)
  play(g,{ascend:true},135)
  play(g,{z:-1},60)
  assert.ok(a.position.z<z&&a.position.y>h.y)
  const canopy=world('canopy'),pilot=canopy.hero
  const k=canopy.arena.indexOf(pilot.position.x,pilot.position.z)
  const cap=canopy.arena.ceiling[k]/100
  twice(canopy)
  play(canopy,{ascend:true},120)
  assert.ok(pilot.flying)
  assert.ok(Math.abs(pilot.position.y+1.76-cap)<1e-6)
  const room=indoorPoint(h,-3.58,4.32)
  a.position.set(room.x,h.base,room.z)
  Object.assign(a,{place:h.id,inside:true,grounded:true,flying:false,moveX:0,moveZ:0,vy:0})
  twice(g)
  play(g,{ascend:true},100)
  assert.ok(a.flying&&a.inside&&a.place===h.id&&a.position.y>h.base&&a.position.y<h.base+1.7)
  play(g,{crouch:true},60)
  assert.equal(a.position.y,h.base)
  assert.ok(a.grounded&&!a.flying&&a.inside)
})

test('The flight boundary holds at all four corners and releasing flight never drops the actor below the scene',()=>{
  for(const arena of ['campus','canopy','switchyard','highrise']){
    const g=world(arena),a=g.hero,{width,depth}=g.arena
    for(const x of [-1,1])for(const z of [-1,1]){
      airborne(g,(width-4)*x,flightLimit,(depth-4)*z)
      play(g,{x,z,boost:true},90)
      assert.ok(a.speed<=flightSpeed+.001&&a.speed>flightSpeed-.2)
      assert.ok(Math.abs(a.position.x)<=width-.36&&Math.abs(a.position.z)<=depth-.36)
      twice(g,false)
      play(g,{},650)
      assert.ok(a.grounded&&!a.flying&&a.position.y>0)
      assert.equal(a.hp,2000)
    }
  }
})

test('Jump and fire are reserved for the aircraft and parachute until landing, then flight becomes available',()=>{
  const g=createGame({mode:'squad',players:100,divinity:'Gemini'},95)
  const a=g.hero
  assert.equal(a.drop.stage,'plane')
  for(let n=0;n<dropRules.duration*120&&a.drop&&a.drop.stage!=='landed';n++){
    const jump=n===0||n===15||n===25
    g.step({jump,ascend:true,fire:n<100})
    if(n===0)assert.equal(a.drop.stage,'fall')
    if(n===15)assert.equal(a.drop.stage,'chute')
    assert.ok(!a.flying&&!a.meteor&&!a.fired&&!a.channel)
    if(n%420===0)assert.ok(captureRoyale(g))
    g.drain()
  }
  assert.ok(a.grounded&&(!a.drop||a.drop.stage==='landed'))
  for(let n=0;n<28;n++)g.step({jump:n===0||n===14,ascend:true,fire:n===27})
  assert.ok(a.flying&&!a.grounded&&a.fired===1)
  assert.ok(captureRoyale(g))
})

test('Repeated airborne transitions across roof edges and low obstructions remain valid in every layout',()=>{
  for(const arena of ['campus','canopy','switchyard','highrise']){
    const g=world(arena),a=g.hero,{width,depth}=g.arena
    for(let n=0;n<80;n++){
      airborne(g,(g.random()*2-1)*(width-.36),flightLimit,(g.random()*2-1)*(depth-.36))
      a.flying=false;a.vy=-76
      play(g,{},240)
      assert.ok(a.grounded&&a.position.y>0)
      a.yaw=g.random()*Math.PI*2
      play(g,{z:-1,boost:true},64)
      twice(g)
      play(g,{ascend:true,x:1,z:-1,boost:true},120)
    }
  }
})
