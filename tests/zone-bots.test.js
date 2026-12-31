import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../src/battle.js'
import {skipDrop} from '../src/drop.js'
import {thinkRoyale} from '../src/royale-bots.js'
import {buildings,deckLanding} from '../src/places.js'
import {validGround} from '../src/terrain.js'
import {validPlace} from '../src/storeys.js'
import {near} from '../src/ordnance.js'

const empty={heads:new Int16Array([-1]),col:()=>0,row:()=>0,columns:1}

function field(mode){
  const g=createGame({mode},8921)
  skipDrop(g)
  g.auto=true
  g.loot=[]
  const {x,z}=g.arena.nodes[g.arena.nearest(0,50)]
  g.zone={x,z,r:200,stage:2,closing:true,seconds:24,next:{x,z,r:12}}
  return g
}

function escape(g,a){
  const target=g.zone.next
  for(let i=0;i<2000;i++){
    g.time=95+i*.05
    thinkRoyale(g,a,empty,.05)
    for(let j=0;j<6;j++)g.move(a,1/120)
    if(a.place)assert.ok(validPlace(g.arena,a))
    else{
      assert.ok(validGround(g.arena,a))
      if(near(a.position,target)<target.r)return
    }
  }
  assert.fail('No path to safety for '+g.options.mode+' bot '+a.id)
}

for(const mode of ['royale','squad']){
  test(mode+' · scouts leave every exposed roof through the stairs and reach a small outdoor circle',()=>{
    const g=field(mode)
    for(const h of buildings(g.arena)){
      const a=g.actors[h.id],pt=deckLanding(h,h.x,h.z)
      a.position.set(pt.x,h.y,pt.z)
      a.bot.post=a.place=h.id
      escape(g,a)
    }
  })

  test(mode+' · exposed runners redirect from stale destinations without waiting for the next patrol',()=>{
    const g=field(mode)
    const {arena,zone}=g
    const goals=new Set()
    zone.next.r=60
    for(const a of g.actors.slice(1)){
      const p=a.position,b=a.bot
      if(near(p,zone.next)<100)continue
      b.goal=arena.nearest(p.x,p.z)
      b.route=[b.goal]
      b.active=4
      for(let j=0;j<12;j++)thinkRoyale(g,a,empty,.05)
      assert.equal(a.sprint,true)
      assert.ok(near(arena.nodes[b.goal],zone.next)<zone.next.r)
      goals.add(b.goal)
    }
    assert.ok(goals.size>10)
  })
}

test('Squad escorts keep safe orders and ignore a marker beyond the new boundary',()=>{
  const g=field('squad'),a=g.actors[1],{arena,zone}=g
  g.auto=false
  zone.next.r=36
  const {x,z}=zone.next
  a.position.set(x,arena.elevation(x,z),z)
  g.waypoint={x:x+15,z}
  g.hero.yaw=0
  a.bot.active=0
  thinkRoyale(g,a,empty,.05)
  assert.equal(a.bot.goal,arena.nearest(x+18,z))
  g.waypoint={x:x+80,z}
  a.bot.active=0
  thinkRoyale(g,a,empty,.05)
  assert.ok(near(arena.nodes[a.bot.goal],zone.next)<zone.next.r)
  zone.next.r=0
  a.bot.active=0
  thinkRoyale(g,a,empty,.05)
  assert.equal(a.bot.goal,arena.nearest(x,z))
})

test('The last squad can change its patrol and run for the circle with one to three members',()=>{
  for(const players of [101,146,199]){
    const g=createGame({mode:'squad',players},31)
    skipDrop(g)
    const team=Math.floor((players-1)/4)
    const members=g.actors.slice(team*4),lead=members[0]
    assert.equal(members.length,players%4)
    const post=buildings(g.arena).find(h=>h.id!==lead.bot.post)
    lead.drop={stage:'landed',roof:post.id}
    g.zone={x:0,z:50,r:80,stage:4,closing:true,seconds:8,next:{x:0,z:50,r:10}}
    for(const a of members){
      a.bot.active=0
      thinkRoyale(g,a,empty,.05)
      assert.equal(a.bot.post,post.id)
      assert.ok(near(g.arena.nodes[a.bot.goal],g.zone.next)<g.zone.next.r)
    }
  }
})
