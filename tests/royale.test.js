import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,rules} from '../src/battle.js'
import {arenas,getArena} from '../src/arena.js'
import {gear} from '../src/ordnance.js'
import {captureRoyale,restoreRoyale,validRoyale} from '../src/royale-save.js'
import {phases,refreshZone} from '../src/royale.js'
import {skipDrop} from '../src/drop.js'
import {buildings,building,indoorPoint} from '../src/places.js'
import {validPlace} from '../src/storeys.js'
import {storeyHeight} from '../src/floorplan.js'

const match=(seed=27,options={})=>createGame({mode:'royale',...options},seed)
const onFoot=(seed,options)=>{
  const game=match(seed,options)
  assert.ok(skipDrop(game))
  return game
}
const step=(game,n,actions={})=>{for(let i=0;i<n;i++)game.step(actions)}
const setTime=(game,s)=>{
  game.ticks=Math.round(s*120)
  game.time=game.ticks/120
  game.remaining=0
  refreshZone(game,0,phases[0].wait*120)
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function leaveFinalists(game,n){
  for(let i=n;i<game.actors.length;i++){
    const b=game.actors[i]
    b.grace=0
    game.hero.fired++
    game.hit(game.hero,b,160,'body')
  }
  game.drain()
}

test('Every district choice launches one player and 199 independent rivals over the full campus',()=>{
  const origins=[]
  for(const arena of arenas){
    const g=match(2578,{arena,weapon:'marksman'})
    assert.equal(g.arena.id,'campus')
    assert.equal(g.options.arena,arena)
    assert.equal(g.phase,'live')
    assert.equal(g.round,1)
    assert.equal(g.actors.length,200)
    assert.equal(g.hero,g.actors[0])
    assert.equal(g.hero.weapon,'marksman')
    assert.equal(g.placement,0)
    assert.equal(g.alive,200)
    assert.equal(new Set(g.actors.map(a=>a.name)).size,200)
    assert.equal(g.loot.length,rules.royale.supplies)
    assert.equal(g.teams,200)
    assert.equal(g.drop.time,0)
    assert.ok(g.actors.every(a=>a.drop.stage==='plane'&&!a.grounded&&a.position.equals(g.hero.position)))
    assert.equal(g.fire(g.hero),false)
    assert.equal(g.select('pistol'),false)
    const entries=g.actors.map(a=>[a.drop.x,a.drop.y,a.drop.z,a.drop.roof])
    origins.push(entries)
    assert.equal(new Set(entries.map(q=>q.join(','))).size,200)
    assert.ok(skipDrop(g))
    const base=getArena(arena)
    assert.ok(g.arena.width*g.arena.depth>base.width*base.depth*10)
    let supplies=0,clear=0
    for(const [i,a] of g.actors.entries()){
      assert.equal(a.team,i)
      assert.equal(a.id,i)
      assert.ok(a.alive&&a.hp===100&&a.shield===15&&a.grace===rules.royale.grace)
      const {x,z}=a.position
      assert.ok(g.arena.safe(x,z,1.1))
      assert.equal(a.position.y,g.arena.elevation(x,z))
      if(g.arena.clear(x,z,x-7*Math.sin(a.yaw),z-7*Math.cos(a.yaw)))clear++
      if(g.loot.some(q=>!q.place&&dist(q,a.position)<=14&&g.arena.clear(x,z,q.x,q.z)))supplies++
      for(let j=0;j<i;j++)assert.ok(dist(a.position,g.actors[j].position)>=9)
    }
    assert.ok(clear>=150&&supplies>=150)
  }
  assert.deepEqual(origins[0],origins[1])
  assert.deepEqual(origins[1],origins[2])
  assert.notDeepEqual(origins[0],match(2579).actors.map(a=>[a.drop.x,a.drop.y,a.drop.z,a.drop.roof]))
})

test('Every squad deploys with four teammates per group and independently reserved landing spots',()=>{
  for(const seed of [1,704,1775,41346,0xffffffff]){
    const g=match(seed,{mode:'squad'})
    assert.equal(g.actors.length,200)
    assert.equal(g.alive,200)
    assert.equal(g.teams,50)
    assert.equal(g.squadSize,4)
    assert.equal(new Set(g.actors.map(a=>a.name)).size,200)
    assert.equal(new Set(g.actors.map(a=>[a.drop.x,a.drop.z].join(','))).size,200)
    for(let i=0;i<g.teams;i++)assert.equal(g.count(i),4)
    assert.ok(g.actors.every((a,i)=>a.id===i&&a.team===Math.floor(i/4)))
  }
})

test('The lobby accepts exact integer populations and the last squad retains only its real members',()=>{
  for(const players of [0,99,100.5,'120',201,NaN,null]){
    assert.throws(()=>match(242,{players}),/Invalid match/)
  }
  for(const mode of ['royale','squad']){
    for(const players of [100,101,126,137,155,199,200]){
      const g=onFoot(773,{mode,players})
      assert.equal(g.alive,players)
      assert.equal(g.actors.length,players)
      assert.equal(g.teams,Math.ceil(players/g.squadSize))
      assert.equal(g.count(g.teams-1),players%g.squadSize||g.squadSize)
      const save=captureRoyale(g)
      assert.equal(restoreRoyale(save).actors.length,players)
      save.actors[0].bot.focus=players
      assert.equal(validRoyale(save),false)
      step(g,1)
      assert.equal(g.zone.start,90*120)
    }
  }
})

test('The opening protects the drop, then population or elapsed time triggers a continuous contraction',()=>{
  assert.equal(rules.royale.time,0)
  assert.equal(rules.royale.stages,phases.length)
  for(const mode of ['royale','squad']){
    const g=onFoot(516,{mode})
    assert.equal(g.zone.seconds,90)
    setTime(g,89)
    assert.ok(!g.zone.closing)
    setTime(g,90)
    assert.ok(g.zone.closing)
    const radius=g.zone.r
    step(g,1)
    assert.ok(g.zone.r<radius)
    setTime(g,132)
    assert.equal(g.zone.r,phases[0].r)
    assert.equal(g.zone.stage,1)
    assert.equal(g.remaining,0)
    const fast=onFoot(516,{mode})
    leaveFinalists(fast,120)
    step(fast,1)
    assert.equal(fast.zone.start,60*120)
    assert.equal(fast.zone.r,fast.circles[0].r)
    fast.ticks=fast.zone.start-1
    step(fast,1)
    assert.ok(fast.zone.closing)
    fast.ticks+=42*120-1
    step(fast,1)
    assert.equal(fast.zone.stage,1)
    assert.equal(fast.zone.seconds,34)
    leaveFinalists(fast,40)
    step(fast,1)
    assert.equal(fast.zone.seconds,8)
    const scheduled=fast.zone.start
    step(fast,120)
    assert.equal(fast.zone.start,scheduled)
  }
})

test('Every target is nested with a reachable centre and the last ten metres exclude all buildings',()=>{
  const sites=new Set()
  for(let seed=391;seed<435;seed++){
    const g=onFoot(seed)
    for(let i=1;i<g.circles.length;i++){
      const q=g.circles[i],p=g.circles[i-1]
      assert.ok(dist(q,p)+q.r<=p.r+1e-6)
      assert.ok(g.arena.nodes.some(n=>n.x===q.x&&n.z===q.z))
    }
    const end=g.circles.at(-1)
    sites.add(end.x+','+end.z)
    assert.equal(end.r,0)
    assert.ok(g.arena.safe(end.x,end.z,4))
    for(const h of buildings(g.arena)){
      assert.ok(Math.hypot(Math.max(Math.abs(h.x-end.x)-h.width*.5,0),Math.max(Math.abs(h.z-end.z)-h.depth*.5,0))>=17)
    }
  }
  assert.ok(sites.size>24)
})

test('Spawn protection expires on firing, each primary has separate ammunition, and supplies replenish a hurt player',()=>{
  const g=onFoot(),a=g.hero,b=g.actors[76]
  g.hit(b,a,65,'body')
  assert.equal(a.hp,100)
  assert.equal(g.fire(a),true)
  assert.equal(a.grace,0)
  g.hit(b,a,60,'body')
  assert.equal(a.hp,55)
  assert.equal(a.shield,0)
  assert.equal(g.select('smg'),true)
  assert.equal(a.primary,'smg')
  assert.equal(g.select('pistol'),true)
  assert.equal(g.select('rifle'),true)
  assert.equal(a.ammo[0][0],gear.rifle.mag-1)
  a.ammo[0][1]=1
  const item=g.loot.find(q=>!q.place)
  a.position.set(item.x,item.y,item.z)
  step(g,8)
  assert.equal(a.hp,91)
  assert.equal(a.shield,30)
  assert.equal(a.ammo[0][1],1+gear.rifle.mag)
  assert.ok(!g.loot.includes(item))
  const event=g.drain().find(e=>e.kind==='loot')
  assert.deepEqual([event.id,event.hp,event.shield,event.ammo],[0,36,30,gear.rifle.mag])
  const full=onFoot()
  assert.equal(rules.royale.grace,6)
  step(full,Math.round(rules.royale.grace*120)+1)
  assert.ok(full.actors.every(a=>a.grace===0))
})

test('A fatal fall onto supplies cannot restore health on the same pickup tick',()=>{
  const g=onFoot(125),a=g.actors[199]
  const item=g.loot.find(q=>!q.place)
  a.position.set(item.x,item.y+.05,item.z)
  a.vy=-24
  a.grounded=false
  a.grace=0
  g.step()
  const events=g.drain().filter(e=>e.id===a.id)
  assert.equal(a.alive,false)
  assert.equal(a.hp,0)
  assert.equal(g.alive,199)
  assert.ok(g.loot.includes(item))
  assert.ok(events.some(e=>e.kind==='out'))
  assert.equal(events.some(e=>e.kind==='loot'),false)
})

test('Every building carries indoor supplies that can only be picked up on the matching level',()=>{
  for(const mode of ['royale','squad']){
    const g=onFoot(917,{mode}),{arena,hero}=g
    const campus=buildings(arena)
    assert.equal(campus.length,33)
    assert.equal(g.loot.length,rules.royale.supplies)
    assert.ok(g.loot.filter(q=>!q.place).length>=200)
    for(const h of campus){
      const items=g.loot.filter(q=>q.place===h.id)
      assert.equal(items.length,h.floors>=8?2:1)
      assert.equal(new Set(items.map(q=>q.y)).size,items.length)
    }
    for(const item of g.loot){
      assert.equal(item.drop,false)
      if(item.place)assert.ok(item.inside&&validPlace(arena,{...item,position:item,grounded:true}))
      else assert.ok(arena.walkable(item.x,item.z)&&item.y===arena.elevation(item.x,item.z))
    }
    const item=g.loot.find(q=>q.place&&building(arena,q.place).code==='M')
    const h=building(arena,item.place),height=storeyHeight(h)
    hero.hp=51
    hero.place=h.id;hero.inside=true
    hero.position.set(item.x,item.y+(item.y>h.base?-height:height),item.z)
    step(g,8)
    assert.ok(g.loot.includes(item))
    assert.equal(hero.hp,51)
    hero.position.set(item.x,item.y,item.z)
    step(g,8)
    assert.ok(!g.loot.includes(item))
    assert.equal(hero.hp,87)
    const saved=captureRoyale(g)
    assert.ok(saved)
    assert.deepEqual(restoreRoyale(saved),g)
    const bad=structuredClone(saved)
    bad.loot.find(q=>q.place).place=254
    assert.equal(validRoyale(bad),false)
  }
})

test('Rivals eliminate each other, leave supplies and cannot respawn or receive team assists',()=>{
  const g=onFoot(),a=g.actors[77],b=g.actors[88],c=g.actors[99]
  b.grace=0
  g.hit(c,b,25,'body')
  g.hit(a,b,155,'head')
  assert.equal(g.alive,199)
  assert.equal(g.loot.filter(q=>q.drop).length,1)
  assert.equal(a.kills,1)
  assert.equal(a.heads,1)
  assert.equal(c.assists,0)
  assert.equal(b.deaths,1)
  assert.equal(b.respawn,0)
  g.spawn(b,true)
  step(g,419)
  assert.ok(!b.alive)
  assert.equal(g.alive,199)
  assert.ok(g.drain().some(e=>e.kind==='kill'&&e.id===77&&e.target===88))
})

test('The player can win or place exactly once and the final state stays still',()=>{
  for(const win of [false,true]){
    const g=onFoot()
    leaveFinalists(g,win?2:42)
    const final=win?g.actors[1]:g.hero
    final.grace=0
    g.hit(win?g.hero:g.actors[1],final,180,'body')
    assert.equal(g.phase,'end')
    assert.equal(g.winner,win?0:1)
    assert.equal(g.placement,win?1:42)
    assert.equal(g.alive,win?1:41)
    assert.equal(g.reason,win?'survived':'eliminated')
    assert.equal(g.drain().filter(e=>e.kind==='result'&&e.final).length,1)
    const state=[g.ticks,g.alive,g.placement]
    step(g,600,{fire:true})
    assert.deepEqual([g.ticks,g.alive,g.placement],state)
    assert.equal(g.events.length,0)
  }
})

test('Remaining on different floors or the roof cannot stall a final circle, even with armour',()=>{
  const g=onFoot(754)
  leaveFinalists(g,3)
  const h=buildings(g.arena).find(b=>b.code==='L')
  const at=indoorPoint(h,2.2,1.82)
  g.loot=[]
  g.drive=()=>true
  for(const [i,a] of g.actors.slice(0,3).entries()){
    a.place=h.id;a.inside=i<2;a.grace=0
    if(a.inside)a.position.set(at.x,h.base+storeyHeight(h)*i,at.z)
    else a.position.set(h.x,h.y,h.z)
  }
  g.hero.hp=81
  g.actors[1].hp=71
  g.ticks=300*120
  refreshZone(g,phases.length-1,g.ticks)
  step(g,120)
  assert.deepEqual(g.actors.slice(0,3).map(a=>a.hp),[61,51,80])
  assert.equal(g.hero.shield,15)
  assert.ok(g.drain().some(e=>e.kind==='storm'&&e.amount===20))
  step(g,600)
  assert.equal(g.phase,'end')
  assert.equal(g.placement,2)
  assert.equal(g.alive,1)
})

test('The fully closed circle also damages the centre, with one winner when a pulse is lethal to both',()=>{
  const g=onFoot(2074)
  leaveFinalists(g,2)
  g.loot=[]
  g.drive=()=>true
  g.ticks=360*120
  refreshZone(g,phases.length-1,g.ticks-14*120)
  const {x,z,r}=g.zone
  assert.equal(r,0)
  for(const a of g.actors.slice(0,2)){
    a.grace=0
    const u=x+1.2*a.id
    a.position.set(u,g.arena.elevation(u,z),z)
  }
  step(g,120)
  assert.equal(g.hero.hp,80)
  step(g,480)
  assert.equal(g.phase,'end')
  assert.equal(g.alive,1)
  assert.equal(g.placement,1)
  assert.equal(g.drain().filter(e=>e.kind==='result').length,1)
})

test('A live 200-player save restores the exact simulation and rejects invalid actors, item counts and paths',()=>{
  const game=match(741)
  game.auto=true
  step(game,1502)
  const snapshot=captureRoyale(game)
  assert.ok(validRoyale(snapshot))
  const text=JSON.stringify(snapshot)
  assert.ok(text.length<310000)
  const copy=restoreRoyale(JSON.parse(text))
  assert.deepEqual(copy,game)
  step(copy,752);step(game,752)
  assert.deepEqual(copy,game)
  for(const mutate of [
    m=>m.actors.pop(),m=>m.actors[99].team=1,m=>m.actors[29].bot.route=[999999],
    m=>m.actors[36].hp=200,m=>m.actors[77].position.x=990,m=>m.alive++,
    m=>m.actors[66].bot.focus=66,m=>m.actors[14].ammo[0][1]=-1,m=>m.actors[33].bot.post=254,
    m=>m.actors[18].name='<script>',m=>m.options.arena='campus',
    m=>m.events.push({kind:'spawn',id:200,t:0}),m=>m.mode='relay',
    m=>m.loot[0].x=900,m=>m.loot=Array(270).fill(m.loot[0]),
    m=>m.startingSeed=-1,m=>m.remaining=1
  ]){
    const forged=JSON.parse(text)
    mutate(forged)
    assert.equal(validRoyale(forged),false,String(mutate))
  }
})

test('A complete automated royale has 199 unique eliminations and a single survivor',()=>{
  const g=match(71253)
  g.auto=true
  const dead=new Set()
  for(let n=0;n<120*5400&&g.phase!=='end';n++){
    g.step()
    for(const e of g.drain()){
      if(e.kind!=='kill'&&e.kind!=='out')continue
      const id=e.kind==='out'?e.id:e.target
      assert.ok(!dead.has(id))
      dead.add(id)
    }
  }
  assert.equal(g.phase,'end')
  assert.equal(g.alive,1)
  assert.equal(dead.size,199)
  assert.ok(g.placement>=1&&g.placement<=200)
  assert.ok(g.actors.every(a=>dead.has(a.id)!==a.alive))
})
