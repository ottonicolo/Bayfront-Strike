import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,rules} from '../src/battle.js'
import {skipDrop} from '../src/drop.js'
import {groundLevel,validGround} from '../src/terrain.js'
import {building,buildings} from '../src/places.js'
import {searchCampus} from '../src/patrol.js'
import {thinkRoyale} from '../src/royale-bots.js'
import {storey,validPlace} from '../src/storeys.js'

function match(mode='royale',seed=8921){
  const g=createGame({mode},seed)
  g.auto=true
  assert.ok(skipDrop(g))
  return g
}
function time(g,seconds){
  g.ticks=Math.round(seconds*120)
  g.time=g.ticks/120
  assert.equal(g.remaining,0)
}
function bins(id=-1){
  return {heads:new Int16Array([id]),link:new Int16Array(rules.royale.players).fill(-1),col:()=>0,row:()=>0,columns:1}
}
const empty=bins()
function advance(g,a,seconds){
  for(let i=0;i<seconds*20;i++){
    thinkRoyale(g,a,empty,.05)
    for(let j=0;j<6;j++)g.move(a,1/120)
    time(g,g.time+.05)
    if(a.place)assert.ok(validPlace(g.arena,a))
    else assert.ok(validGround(g.arena,a))
  }
}

test('Scouts enter from the street, climb stairs, finish their search and walk back out',()=>{
  const g=match(),a=g.actors[57],h=buildings(g.arena).find(h=>h.code==='U')
  a.bot.post=h.id
  a.position.set(h.door.x,h.door.y,h.door.z)
  a.moveX=-h.plan.s*3;a.moveZ=-h.plan.c*3
  g.move(a,1/120)
  assert.equal(a.place,h.id)
  assert.ok(a.inside)
  time(g,35)
  const lead=searchCampus(g,a,false)
  assert.equal(lead.place,h.id)
  assert.ok(storey(h,lead.position)>=3)
  advance(g,a,19)
  assert.equal(a.place,h.id)
  assert.ok(storey(h,a.position)>=3)
  time(g,163)
  assert.equal(searchCampus(g,a,false),null)
  advance(g,a,26)
  assert.equal(a.place,0)
})

test('Free exploration still reaches many campus districts after several hours and with only two rivals left',()=>{
  const choices=new Set()
  const choicesFor=teams=>{
    const g=match()
    g.loot=[]
    time(g,3*3600+180)
    g.teams=teams
    const paths=[]
    for(const a of g.actors.slice(42,78)){
      Object.assign(a.bot,{active:0,goal:-1,route:[],focus:-1})
      thinkRoyale(g,a,empty,.05)
      const node=g.arena.nodes[a.bot.goal]
      assert.ok(node)
      paths.push(node.id)
      choices.add(node.id)
    }
    return paths
  }
  assert.deepEqual(choicesFor(200),choicesFor(2))
  assert.ok(choices.size>=20)
  const arena=match().arena
  assert.ok([...choices].some(id=>Math.abs(arena.nodes[id].z)>118))
})

test('A scout turns back from rooftop edges before stepping off',()=>{
  const g=match(),a=g.actors[73]
  for(const h of buildings(g.arena)){
    a.place=h.id
    for(const sign of [-1,1]){
      a.position.set(h.x+sign*(h.width*.5-.17),h.y,h.z)
      time(g,35)
      thinkRoyale(g,a,empty,.05)
      assert.ok(a.moveX*sign<0,h.code)
      a.position.set(h.x,h.y,h.z+sign*(h.depth*.5-.17))
      thinkRoyale(g,a,empty,.05)
      assert.ok(a.moveZ*sign<0,h.code)
    }
  }
})

test('A squad following a player at the edge cannot push the player over the parapet',()=>{
  const g=match('squad'),h=buildings(g.arena).find(h=>h.code==='AG')
  g.auto=false
  const x=h.x+h.width*.5-.02
  for(const a of g.actors.slice(0,4)){
    a.place=h.id;a.inside=false
    a.position.set(x-a.id*.13,h.y,h.z)
  }
  for(let i=0;i<16;i++)g.step()
  assert.equal(g.hero.position.x,x)
  assert.equal(g.hero.place,h.id)
  assert.equal(g.hero.grounded,true)
})

test('Bots recover from narrow steps and clear a doorway without looping through the threshold',()=>{
  const g=match(),a=g.actors[33],h=buildings(g.arena).find(h=>h.code==='VS')
  g.loot=[]
  a.bot.post=0
  const [x,z]=[-82.01,-93.25]
  a.position.set(x,groundLevel(g.arena,x,z),z)
  assert.ok(validGround(g.arena,a))
  assert.equal(g.arena.fits(x,z),false)
  advance(g,a,1)
  assert.ok(g.arena.fits(a.position.x,a.position.z))
  a.position.set(h.door.x+h.plan.s*.14,h.door.y,h.door.z+h.plan.c*.14)
  const goal=g.arena.nearest(-69.25,-.25)
  Object.assign(a.bot,{goal,active:5,route:g.arena.path(a.position.x,a.position.z,goal)})
  for(let i=0;i<25;i++){
    advance(g,a,.05)
    assert.equal(a.place,0)
  }
  assert.ok(Math.hypot(a.position.x-h.door.x,a.position.z-h.door.z)>1.1)
})

test('A quiet rival behind a player stays undetected until making audible movement',()=>{
  const g=match(),a=g.actors[57],other=g.actors[10],near=bins(other.id)
  time(g,35)
  a.yaw=0
  other.position.copy(a.position)
  other.position.z+=.92
  other.grace=0
  a.bot.scan=0
  thinkRoyale(g,a,near,.05)
  assert.equal(a.bot.focus,-1)
  assert.equal(a.bot.hearing,0)
  assert.equal(a.bot.memory,0)
  a.yaw=0
  a.bot.scan=0
  other.speed=5
  thinkRoyale(g,a,near,.05)
  assert.equal(a.bot.focus,-1)
  assert.ok(a.bot.hearing>0)
  assert.ok(a.bot.memory>0)
})

test('Squads use their own roof assignment and every selected patrol point belongs to a real floor or deck',()=>{
  const g=match('squad')
  const leader=g.actors[12],roof=buildings(g.arena).find(h=>h.id!==leader.bot.post)
  leader.drop={stage:'landed',roof:roof.id}
  time(g,26)
  thinkRoyale(g,leader,empty,.05)
  assert.ok(g.actors.slice(12,16).every(a=>a.bot.post===roof.id))
  delete leader.drop
  const seen=new Set()
  for(const t of [35,170,283,439,594,732,860,987,1030,1163,1191,1270,1360,1450,1510,1610]){
    time(g,t)
    for(const a of g.actors){
      const q=searchCampus(g,a,false)
      if(!q)continue
      const h=building(g.arena,q.place)
      assert.ok(h)
      assert.ok(validPlace(g.arena,{...q,grounded:true}))
      seen.add(h.id)
    }
  }
  assert.ok(seen.size>=16)
  g.auto=false
  time(g,72)
  assert.equal(searchCampus(g,g.actors[1],false),null)
})

test('A surviving online teammate can redirect an escort after the host is eliminated',()=>{
  const g=match('squad'),a=g.actors[1],mate=g.actors[3]
  time(g,80)
  g.auto=false
  g.hero.alive=false
  g.remotes.set(2,{connected:false})
  g.remotes.set(3,{connected:true})
  const [origin,goal,old]=g.arena.starts
  const place=(u,[x,z])=>u.position.set(x,g.arena.elevation(x,z),z)
  place(a,origin)
  const destination=g.arena.starts.find(([x,z])=>Math.hypot(x-origin[0],z-origin[1])>70)
  place(mate,destination)
  mate.yaw=0
  g.waypoint={x:old[0],z:old[1]}
  const pin=g.arena.starts.find(([x,z])=>Math.hypot(x-origin[0],z-origin[1])>30&&Math.hypot(x-destination[0],z-destination[1])>30)
  g.pings=[{id:2,x:goal[0],z:goal[1]},{id:3,x:pin[0],z:pin[1]}]
  a.bot.active=0
  thinkRoyale(g,a,empty,.05)
  assert.equal(a.bot.goal,g.arena.nearest(pin[0]+3,pin[1]))
  assert.equal(a.sprint,true)
  g.pings=[]
  a.bot.active=0
  thinkRoyale(g,a,empty,.05)
  assert.equal(a.bot.goal,g.arena.nearest(destination[0]+4.5,destination[1]))
})

test('An empty weapon switches to a loaded backup without cancelling player input',()=>{
  const g=match(),a=g.actors.at(-1)
  g.held=true
  a.weapon=a.primary='rifle'
  a.ammo[0]=[0,0]
  thinkRoyale(g,a,empty,.05)
  assert.notEqual(a.weapon,'rifle')
  assert.equal(a.weapon,a.primary)
  assert.equal(g.held,true)
})
