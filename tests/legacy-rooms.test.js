import test from 'node:test'
import assert from 'node:assert/strict'
import {createProfile} from '../src/profile.js'
import {createGame} from '../src/battle.js'
import {getArena} from '../src/arena.js'
import {buildings,indoorPoint} from '../src/places.js'
import {storeyHeight} from '../src/floorplan.js'
import {validPlace,validPosition,storey} from '../src/storeys.js'
import {skipDrop,validDrop} from '../src/drop.js'

function storage(t){
  const records=new Map()
  const localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)}
  for(const [key,value] of Object.entries({POLYU_RELEASE:true,location:{protocol:'file:'},localStorage})){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>{
      if(previous)Object.defineProperty(globalThis,key,previous)
      else delete globalThis[key]
    })
  }
  return records
}
function checkpoint(mode='squad',arena='canopy'){
  const game=createGame({mode,arena},8001)
  if(game.mode==='royale'){
    skipDrop(game)
    for(const a of game.actors)if(a.bot.post>33)a.bot.post=0
    game.loot=game.loot.filter(q=>!q.place||q.place<=33)
  }
  const profile=createProfile()
  assert.ok(profile.save(game))
  return JSON.parse(profile.exportText())
}
function place(a,h,i,u,v,dy=0){
  a.place=h.id;a.inside=true
  a.position={...indoorPoint(h,u,v),y:h.base+i*storeyHeight(h)+dy}
}
const find=(arena,code)=>buildings(arena).find(b=>b.code===code)

test('A local room upgrade keeps the floor, jump, inventory, nearby actors and all supplies intact',t=>{
  const records=storage(t),data=checkpoint(),arena=getArena('campus')
  const {actors,loot}=data.match,h=find(arena,'S')
  place(actors[0],h,3,2.75,-8)
  place(actors[1],h,3,2.75,-8,.33)
  actors[1].grounded=false;actors[1].vy=2.4
  for(const actor of actors.slice(0,2)){
    assert.ok(validPosition({...h,legacy:true},actor))
    assert.equal(validPlace(arena,actor),false)
  }
  Object.assign(loot[0],actors[0].position,{place:h.id,inside:true})
  records.set('polyu-battleground.profile.v1',JSON.stringify(data))
  const loaded=createProfile(),game=loaded.resume()
  assert.ok(game)
  const [first,second]=game.actors,q=game.loot[0]
  assert.ok(Math.hypot(first.position.x-second.position.x,first.position.z-second.position.z)>=.75)
  assert.equal(second.position.y,actors[1].position.y)
  for(const a of [first,second,{position:q,grounded:true,place:q.place,inside:q.inside}]){
    assert.ok(validPlace(arena,a))
    assert.equal(storey(h,a.position),3)
    assert.equal(a.place,h.id)
  }
  actors[0].position={...first.position}
  actors[1].position={...second.position}
  Object.assign(loot[0],{x:q.x,y:q.y,z:q.z})
  assert.deepEqual(JSON.parse(loaded.exportText()),data)
  const fresh=loaded.exportText()
  assert.ok(loaded.importText(fresh))
  assert.equal(loaded.exportText(),fresh)
  game.step()
})

test('A campaign import relocates a former cabinet top to a valid point in the same tower',t=>{
  storage(t)
  const data=checkpoint('coop','highrise'),arena=getArena('highrise'),h=find(arena,'M')
  const a=data.match.actors[0]
  place(a,h,4,7.55,-8.43,1.26)
  assert.ok(validPosition({...h,legacy:true},a))
  assert.equal(validPlace(arena,a),false)
  const profile=createProfile()
  assert.ok(profile.importText(JSON.stringify(data)))
  const game=profile.resume()
  assert.equal(game.arena,arena)
  assert.ok(validPlace(arena,game.hero))
  assert.equal(storey(h,game.hero.position),4)
  assert.equal(game.hero.place,h.id)
})

test('A chute crossing the new C roof keeps its aim and velocity when restored above the hatch',t=>{
  storage(t)
  const game=createGame({mode:'royale',players:100},1)
  game.waypoint={x:-27.25,z:158.75}
  for(let i=1;i<=1707;i++){
    if(i===1448)game.waypoint={x:5,z:180.5}
    game.step({jump:i===120});game.drain()
  }
  const profile=createProfile()
  assert.ok(profile.save(game))
  const data=JSON.parse(profile.exportText()),m=data.match,hero=m.actors[0]
  for(const a of m.actors){
    if(a.bot.post>33)a.bot.post=0
    if(a===hero||a.drop.roof>33)Object.assign(a.drop,{x:5,y:36.41,z:180.5,roof:8})
  }
  m.loot=m.loot.filter(q=>!q.place||q.place<=33)
  Object.assign(hero,{pitch:-.17167857142857149,moveX:4.881331386578641,moveZ:3.2920607025763204,vy:0})
  hero.position={x:-1.6630173426798467,y:45.15,z:176.00633714098333}
  assert.equal(validDrop(m),false)
  for(const corrupt of [
    a=>{a.position.y=43.4},
    a=>{a.position.y='45.15'},
    a=>{a.vy=1},
    a=>{a.drop.stage='plane'},
    a=>{a.drop.exit=19},
    a=>{a.drop.roof=35}
  ]){
    const copy=structuredClone(data)
    corrupt(copy.match.actors[0])
    assert.equal(profile.importText(JSON.stringify(copy)),false)
  }
  assert.ok(profile.importText(JSON.stringify(data)))
  const resumed=profile.resume()
  assert.ok(Math.abs(resumed.hero.position.y-47.81)<1e-8)
  hero.position.y=resumed.hero.position.y
  assert.deepEqual(JSON.parse(profile.exportText()),data)
  assert.ok(validDrop(m))
  for(let i=0;i<1200&&!resumed.hero.place;i++)resumed.step()
  assert.equal(resumed.hero.place,8)
  assert.equal(resumed.hero.grounded,true)
})

test('Mixed layouts, future building ids and malformed fields cannot trigger a checkpoint repair',t=>{
  storage(t)
  const data=checkpoint(),arena=getArena('campus'),h=find(arena,'S')
  const profile=createProfile(),before=profile.exportText()
  place(data.match.actors[0],h,3,2.75,-8)
  for(const corrupt of [
    m=>place(m.actors[1],h,3,7,-8),
    m=>place(m.actors[0],h,3,-3.75,-8),
    m=>{m.actors[0].position.y+=.5},
    m=>{m.actors[0].position.x=String(m.actors[0].position.x)},
    m=>{m.actors[1].bot.post=34},
    m=>{m.actors[0].hp=101},
    m=>{m.actors[0].position.extra=0},
    m=>{m.actors[0].bot.route=[500000]},
    m=>{m.loot[0].extra=0},
    m=>{m.loot[1].x=999}
  ]){
    const copy=structuredClone(data)
    corrupt(copy.match)
    assert.equal(profile.importText(JSON.stringify(copy)),false,String(corrupt))
    assert.equal(profile.exportText(),before)
  }
  assert.ok(profile.importText(JSON.stringify(data)))
})
