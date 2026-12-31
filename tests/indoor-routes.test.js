import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {getArena,arenas} from '../src/arena.js'
import {building,buildings} from '../src/places.js'
import {body,eye,trace} from '../src/ordnance.js'
import {Battle,createGame} from '../src/battle.js'
import {travelBuilding} from '../src/indoor-ai.js'
import {roomRay,entrance,validPlace,crossDoor,sameSpace,storey,stairProgress,deckRay} from '../src/storeys.js'
import {storeyHeight,furnishings} from '../src/floorplan.js'
import {skipDrop} from '../src/drop.js'
import {captureRoyale,restoreRoyale} from '../src/royale-save.js'
import {matchFrame,readFrame} from '../src/match-wire.js'
import {visible} from '../src/squad.js'

const step=1/120
const stage=id=>Object.assign(Object.create(Battle.prototype),{
  phase:'live',mode:'royale',arena:getArena(id),squadSize:1,remotes:new Map(),send(){}
})
function pilot(g,h,where){
  const a=body(0,0,'Walker')
  if(where==='roof'){
    a.position.set(h.x,h.y,h.z);a.place=h.id
  }else a.position.set(h.door.x,h.base,h.door.z)
  g.hero=a;g.actors=[a]
  return a
}
function check(g,h,a,note){
  if(!validPlace(g.arena,a))assert.fail([g.arena.id,h.code,note,'invalid',a.position.x-h.x,a.position.y,a.position.z-h.z,stairProgress(h,a.position)].join(' '))
}
function walk(g,h,a,u,v){
  const p=a.position
  for(let j=0;j<1350;j++){
    const x=h.x+u-p.x,z=h.z+v-p.z,d=Math.hypot(x,z)
    if(d<.075)return
    const y=p.y
    a.yaw=Math.atan2(-x,-z)
    g.control(a,step,{z:-1,boost:true})
    g.move(a,step)
    assert.ok(Math.abs(y-p.y)<.082)
    if(!(j%6))check(g,h,a,'walk')
  }
  assert.fail([g.arena.id,h.code,'stuck',p.x-h.x,p.y,p.z-h.z,'goal',u,v].join(' '))
}
function door(g,h,a,action){
  assert.equal(entrance(g.arena,a)?.action,action,g.arena.id+' '+h.code+' '+action)
  g.control(a,step,{use:true})
  const next=a.position.clone()
  for(let i=0;i<24;i++)g.control(a,step,{use:true})
  assert.ok(next.equals(a.position))
  g.control(a,step,{})
}
for(const id of ['campus',...arenas]){
  test(id+' · walk through every entrance, climb both flights at every storey, exit to roof and return to campus',()=>{
    const g=stage(id)
    assert.ok(buildings(g.arena).length>0)
    for(const h of buildings(g.arena)){
      const a=pilot(g,h)
      assert.ok(g.arena.safe(h.door.x,h.door.z,.36))
      door(g,h,a,'enter')
      assert.equal(a.place,h.id);assert.ok(a.inside)
      for(let j=0;j<h.floors;j++){
        walk(g,h,a,-8.9,3.85)
        walk(g,h,a,-8.9,-3.75)
        assert.ok(Math.abs(stairProgress(h,a.position)-j-.5)<.002)
        walk(g,h,a,-6.7,-3.75)
        walk(g,h,a,-6.7,3.85)
        assert.ok(Math.abs(stairProgress(h,a.position)-j-1)<.002)
        assert.equal(storey(h,a.position),j+1)
      }
      walk(g,h,a,-6.7,5.41)
      door(g,h,a,'roof')
      assert.ok(!a.inside&&a.place===h.id)
      walk(g,h,a,0,0)
      walk(g,h,a,0,h.depth*.5-1.75)
      door(g,h,a,'down')
      for(let j=h.floors;j>0;j--){
        walk(g,h,a,-6.7,3.85)
        walk(g,h,a,-6.7,-3.75)
        assert.ok(Math.abs(stairProgress(h,a.position)-j+.5)<.002)
        walk(g,h,a,-8.9,-3.75)
        walk(g,h,a,-8.9,3.85)
        assert.ok(Math.abs(stairProgress(h,a.position)-j+1)<.002)
        walk(g,h,a,1.38,4.36)
        walk(g,h,a,-8.9,3.85)
      }
      walk(g,h,a,-7.8,7.55)
      door(g,h,a,'out')
      assert.ok(!a.place&&!a.inside)
      assert.equal(g.arena.elevation(a.position.x,a.position.z),a.position.y)
      const n=g.arena.nearest(a.position.x,a.position.z)
      assert.ok(g.arena.path(a.position.x,a.position.z,n===0?1:0).length)
    }
  })

  test(id+' · bots clear every roof corner under normal movement without skipping levels',()=>{
    const g=stage(id)
    for(const h of buildings(g.arena)){
      for(const side of [-1,1])for(const edge of [-1,1]){
        const a=pilot(g,h,'roof'),p=a.position
        p.x+=side*(h.width*.5-.6);p.z+=edge*(h.depth*.5-.6)
        const walked=new Set()
        for(let j=0;a.place&&j<120*(12+5*h.floors);j++){
          if(j%6===0)travelBuilding(g,a,step*6)
          if(!a.place)break
          if(a.inside)walked.add(storey(h,p))
          g.move(a,step)
          if(!(j%6))check(g,h,a,'bot')
        }
        assert.equal(a.place,0,h.code+' '+[side,edge,p.x-h.x,p.z-h.z,p.y,a.inside])
        assert.equal(walked.size,h.floors+1)
        assert.equal(p.x,h.door.x)
        assert.equal(p.z,h.door.z)
      }
    }
  })
}

test('Indoor floors, ceilings, desks, exterior doors and railings occlude shots while an open corridor stays clear',()=>{
  const g=stage('campus')
  for(const h of buildings(g.arena)){
    const a=pilot(g,h),b=body(1,1,'Other')
    b.position.copy(a.position)
    assert.ok(crossDoor(g.arena,a))
    b.position.copy(a.position)
    assert.equal(sameSpace(a,b),false)
    assert.equal(visible(g.arena,a,b),false)
    b.place=a.place;b.inside=true
    a.position.set(h.x-4,h.base,h.z+4.25)
    b.position.set(h.x+6,h.base,h.z+4.25)
    const origin=a.position.clone();origin.y+=eye(a)
    assert.ok(visible(g.arena,a,b))
    assert.equal(trace(g.arena,[a,b],a,origin,new Vector3(1,0,0)).target,b)
    b.position.y+=storeyHeight(h)
    assert.equal(visible(g.arena,a,b),false)
    const cap=roomRay(h,origin.x,origin.y,origin.z,0,1,0)
    assert.ok(cap>1&&cap<storeyHeight(h))
    const desk=furnishings(h,0).find(o=>o.h>.3)
    assert.ok(desk)
    const y=roomRay(h,h.x+desk.x,h.base+.15,h.z+desk.z,1,0,0)
    assert.equal(y,0)
    assert.ok(deckRay(g.arena,h.x,h.y+.68,h.z,1,0,0)<h.width*.5)
    assert.ok(deckRay(g.arena,h.x,h.y+eye(a),h.z,0,0,1)<h.depth*.5)
  }
})
test('Offline checkpoints and online frames preserve building, layer, supplies and map marks',()=>{
  const g=createGame({mode:'squad'},51)
  skipDrop(g)
  const h=building(g.arena,2)
  g.waypoint={x:h.x,z:h.z}
  g.hero.position.set(h.x,h.y,h.z+h.depth*.5-2);g.hero.place=h.id
  assert.ok(crossDoor(g.arena,g.hero))
  for(let j=0;j<80;j++){
    g.control(g.hero,step,{z:-1})
    g.move(g.hero,step)
  }
  const a=g.hero
  assert.ok(a.inside&&stairProgress(h,a.position)<h.floors)
  const save=captureRoyale(g)
  assert.ok(save)
  const back=restoreRoyale(save)
  assert.ok(back.hero.inside)
  assert.equal(back.hero.place,h.id)
  assert.ok(back.hero.position.equals(a.position))
  assert.deepEqual(back.waypoint,g.waypoint)
  const wire=matchFrame(g,[]),copy=readFrame(wire,'squad',1)
  assert.ok(wire.byteLength<16384)
  assert.ok(copy&&copy.actors[1].inside&&copy.actors[1].place===h.id)
  assert.ok(copy.actors[1].position.distanceTo(a.position)<.01)
  assert.deepEqual(copy.pings,[{id:1,...g.waypoint}])
  assert.equal(copy.loot.filter(q=>q.inside).length,g.loot.filter(q=>q.inside).length)
  assert.ok(copy.loot.some(q=>q.place===h.id))
})
test('Nearby teammates enter with a connected player and ignore a disconnected one',()=>{
  const game=createGame({mode:'coop',arena:'canopy'},311)
  const h=buildings(game.arena)[0]
  const [,guide,ally]=game.actors
  guide.place=h.id
  guide.inside=true
  guide.position.set(h.x,h.base,h.z)
  ally.position.set(h.door.x,h.base,h.door.z)
  const slot={connected:false}
  game.remotes.set(guide.id,slot)
  assert.equal(travelBuilding(game,ally,step),false)
  assert.equal(ally.place,0)
  slot.connected=true
  assert.equal(travelBuilding(game,ally,step),true)
  assert.equal(ally.place,h.id)
  assert.equal(ally.inside,true)
})
