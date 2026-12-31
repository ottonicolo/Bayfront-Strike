import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,rules} from '../src/battle.js'
import {skipDrop} from '../src/drop.js'
import {refreshZone} from '../src/royale.js'
import {building,buildings} from '../src/places.js'
import {safeWindow,shelterTime,searchCampus} from '../src/patrol.js'
import {thinkRoyale} from '../src/royale-bots.js'
import {crossDoor,storey,validPlace} from '../src/storeys.js'

function match(mode='royale',seed=8921){
  const g=createGame({mode},seed)
  g.auto=true
  assert.ok(skipDrop(g))
  return g
}
function time(g,seconds){
  g.ticks=Math.round(seconds*120)
  g.time=g.ticks/120
  g.remaining=rules.royale.time-g.time
  refreshZone(g)
}
function bins(id=-1){
  return {heads:new Int16Array([id]),link:new Int16Array(100).fill(-1),col:()=>0,row:()=>0,columns:1}
}
const empty=bins()
function advance(g,a,seconds){
  for(let i=0;i<seconds*20;i++){
    thinkRoyale(g,a,empty,.05)
    for(let j=0;j<6;j++)g.move(a,1/120)
    time(g,g.time+.05)
    if(a.place)assert.ok(validPlace(g.arena,a))
    else assert.ok(g.arena.fits(a.position.x,a.position.z))
  }
}

test('Rotations use the current and announced circles including the remaining hold and shrink time',()=>{
  const zone={x:0,z:0,radius:100,nextX:30,nextZ:0,nextRadius:50,seconds:20,shrink:80,closing:false}
  assert.equal(safeWindow(zone,{x:0,z:0}),Infinity)
  assert.equal(safeWindow(zone,{x:-60,z:0}),60)
  assert.equal(safeWindow(zone,{x:-60,z:0},10),50)
  assert.equal(safeWindow(zone,{x:102,z:0}),0)
  Object.assign(zone,{closing:true,seconds:80})
  assert.equal(safeWindow(zone,{x:-60,z:0}),40)
  const g=match()
  time(g,250-1/120)
  const h=buildings(g.arena).find(h=>h.code==='U'),before=shelterTime(g.zone,h)
  time(g,250)
  assert.ok(Math.abs(before-shelterTime(g.zone,h)-1/120)<1e-7)
})

test('A scout at the campus edge climbs past the first landing and then commits to the full descent',()=>{
  const g=match(),a=g.actors[57],h=buildings(g.arena).find(h=>h.code==='U')
  a.bot.post=h.id
  a.position.set(h.door.x,h.door.y,h.door.z)
  assert.ok(crossDoor(g.arena,a))
  time(g,35)
  const lead=searchCampus(g,a,false)
  assert.equal(lead.place,h.id)
  assert.ok(storey(h,lead.position)>=3)
  advance(g,a,19)
  assert.equal(a.place,h.id)
  assert.equal(storey(h,a.position),storey(h,lead.position))
  time(g,260)
  assert.ok(shelterTime(g.zone,h)<17)
  advance(g,a,19)
  assert.notEqual(a.place,h.id)
  assert.notEqual(searchCampus(g,a,false)?.place,h.id)
})

test('Safe rotations replace stale destinations, split between approaches and keep a safe route in progress',()=>{
  const g=match(),a=g.actors[73],choices=new Set()
  time(g,975)
  Object.assign(g.zone,{stage:3,closing:true,x:0,z:0,radius:110,nextX:0,nextZ:0,nextRadius:85,seconds:20,shrink:130})
  for(const [x,z] of g.arena.starts.filter(([x,z])=>Math.hypot(x,z)>130).slice(0,7)){
    a.position.set(x,g.arena.elevation(x,z),z)
    a.bot.active=3
    a.bot.goal=g.arena.nearest(x,z)
    a.bot.route=[a.bot.goal]
    thinkRoyale(g,a,empty,.05)
    const node=g.arena.nodes[a.bot.goal]
    assert.ok(Math.hypot(node.x,node.z)<g.zone.nextRadius)
    assert.ok(Math.hypot(node.x,node.z)>g.zone.nextRadius*.4)
    assert.equal(a.bot.route.at(-1),node.id)
    choices.add(node.id)
    a.bot.active=0
    thinkRoyale(g,a,empty,.05)
    assert.equal(a.bot.goal,node.id)
  }
  assert.ok(choices.size>=4)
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
      assert.ok(shelterTime(g.zone,h)>=17)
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

test('The final shrink leaves a safe player free to fight while pulling an exposed player back in',()=>{
  const g=match(),a=g.actors[73]
  time(g,1690)
  g.loot=[]
  const z=g.zone
  assert.equal(z.stage,9)
  assert.ok(z.closing)
  const place=n=>a.position.set(n.x,g.arena.elevation(n.x,n.z),n.z)
  place({x:z.nextX,z:z.nextZ})
  a.bot.active=0
  thinkRoyale(g,a,empty,.05)
  assert.equal(a.sprint,false)
  const outside=g.arena.nodes.find(q=>{
    const d=Math.hypot(q.x-z.x,q.z-z.z)
    return d>z.radius&&d<z.radius+6
  })
  place(outside)
  a.bot.active=0
  thinkRoyale(g,a,empty,.05)
  assert.equal(a.sprint,true)
  const end=g.arena.nodes[a.bot.goal]
  assert.ok(Math.hypot(end.x-z.x,end.z-z.z)<z.radius)
})
