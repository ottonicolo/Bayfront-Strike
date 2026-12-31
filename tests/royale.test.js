import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,rules} from '../src/battle.js'
import {arenas,getArena} from '../src/arena.js'
import {gear} from '../src/ordnance.js'
import {captureRoyale,restoreRoyale,validRoyale} from '../src/royale-save.js'
import {phases,refreshZone} from '../src/royale.js'
import {dropRules,skipDrop} from '../src/drop.js'
import {buildings,building} from '../src/places.js'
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
  game.remaining=rules.royale.time-game.time
  refreshZone(game)
}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' vs '+y)
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function leaveFinalists(game,n){
  for(let i=n;i<100;i++){
    const b=game.actors[i]
    b.grace=0
    game.hero.fired++
    game.hit(game.hero,b,160,'body')
  }
  game.drain()
}

test('Every district choice launches one player and 99 independent rivals over the full campus',()=>{
  const origins=[]
  for(const arena of arenas){
    const g=match(2578,{arena,weapon:'marksman'})
    assert.equal(g.arena.id,'campus')
    assert.equal(g.options.arena,arena)
    assert.equal(g.phase,'live')
    assert.equal(g.round,1)
    assert.equal(g.actors.length,100)
    assert.equal(g.hero,g.actors[0])
    assert.equal(g.hero.weapon,'marksman')
    assert.equal(g.placement,0)
    assert.equal(g.alive,100)
    assert.equal(new Set(g.actors.map(a=>a.name)).size,100)
    assert.equal(g.loot.length,rules.royale.supplies)
    assert.equal(g.teams,100)
    assert.equal(g.drop.time,0)
    assert.ok(g.actors.every(a=>a.drop.stage==='plane'&&!a.grounded&&a.position.equals(g.hero.position)))
    assert.equal(g.fire(g.hero),false)
    assert.equal(g.select('pistol'),false)
    const entries=g.actors.map(a=>[a.drop.x,a.drop.y,a.drop.z,a.drop.roof])
    origins.push(entries)
    assert.equal(new Set(entries.map(q=>q.join(','))).size,100)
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
      for(let j=0;j<i;j++)assert.ok(dist(a.position,g.actors[j].position)>=10)
    }
    assert.ok(clear>=85&&supplies>=85)
  }
  assert.deepEqual(origins[0],origins[1])
  assert.deepEqual(origins[1],origins[2])
  assert.notDeepEqual(origins[0],match(2579).actors.map(a=>[a.drop.x,a.drop.y,a.drop.z,a.drop.roof]))
})

test('The 28 minute 50 second round reserves flight time before nine nested safe zones',()=>{
  assert.equal(rules.royale.time,28*60+50)
  assert.equal(rules.royale.stages,9)
  assert.equal(phases.reduce((n,[wait,shrink])=>n+wait+shrink,dropRules.duration),rules.royale.time)
  const finals=new Set()
  for(let k=0;k<48;k++){
    const g=onFoot(9147+3187*k)
    assert.equal(g.circles.length,1+rules.royale.stages)
    assert.ok(g.actors.every(a=>dist(a.position,g.zone)<g.zone.radius))
    const first=g.circles[0]
    assert.equal(g.zone.seconds,dropRules.duration+phases[0][0])
    setTime(g,dropRules.duration)
    assert.equal(g.zone.radius,first.radius)
    assert.equal(g.zone.seconds,phases[0][0])
    let start=dropRules.duration
    for(let j=1;j<g.circles.length;j++){
      const from=g.circles[j-1],to=g.circles[j]
      const [wait,shrink,radius,damage]=phases[j-1]
      assert.ok(g.arena.safe(to.x,to.z))
      const target=g.arena.nearest(to.x,to.z)
      assert.equal(g.arena.path(g.hero.position.x,g.hero.position.z,target).at(-1),target)
      assert.ok(dist(from,to)+to.radius<=from.radius+1e-8)
      assert.ok(Math.abs(to.x)+to.radius<=g.arena.width,'stage '+j+' exceeds campus width for seed '+g.startingSeed)
      assert.ok(Math.abs(to.z)+to.radius<=g.arena.depth)
      assert.equal(to.radius,radius)
      setTime(g,start+wait-1/120)
      assert.equal(g.zone.closing,false)
      near(g.zone.seconds,1/120)
      near(g.zone.radius,from.radius)
      setTime(g,start+wait)
      assert.equal(g.zone.stage,j)
      assert.equal(g.zone.damage,damage)
      assert.equal(g.zone.seconds,shrink)
      assert.equal(g.zone.closing,true)
      setTime(g,start+wait+shrink*.5)
      for(const key of ['x','z','radius'])near(g.zone[key],(from[key]+to[key])*.5)
      start+=wait+shrink
    }
    let prior=first.radius
    const stages=new Set()
    for(let s=1;s<rules.royale.time;s++){
      setTime(g,s)
      stages.add(g.zone.stage)
      assert.ok(g.zone.radius>=0&&g.zone.radius<=prior)
      assert.ok(g.zone.radius>=g.zone.nextRadius)
      assert.ok(g.zone.seconds>0)
      prior=g.zone.radius
    }
    assert.equal(stages.size,rules.royale.stages)
    assert.ok(prior>0)
    setTime(g,rules.royale.time)
    assert.equal(g.zone.radius,0)
    assert.equal(g.zone.seconds,0)
    finals.add(g.zone.x+' '+g.zone.z)
  }
  assert.ok(finals.size>20)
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

test('Every building carries indoor supplies that can only be picked up on the matching level',()=>{
  for(const mode of ['royale','squad']){
    const g=onFoot(917,{mode}),{arena,hero}=g
    const campus=buildings(arena)
    assert.equal(campus.length,33)
    assert.equal(g.loot.length,rules.royale.supplies)
    assert.ok(g.loot.filter(q=>!q.place).length>=100)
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
  assert.equal(g.alive,99)
  assert.equal(g.loot.filter(q=>q.drop).length,1)
  assert.equal(a.kills,1)
  assert.equal(a.heads,1)
  assert.equal(c.assists,0)
  assert.equal(b.deaths,1)
  assert.equal(b.respawn,0)
  g.spawn(b,true)
  step(g,419)
  assert.ok(!b.alive)
  assert.equal(g.alive,99)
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

test('Circle damage bypasses armour and the final collapse resolves simultaneous knockouts fairly',()=>{
  const g=onFoot()
  leaveFinalists(g,2)
  g.loot=[]
  setTime(g,dropRules.duration+phases[0][0]+phases[0][1]-1-1/120)
  const hero=g.hero,last=g.actors[1],point=g.arena.starts.find(([x,z])=>Math.hypot(x-g.zone.nextX,z-g.zone.nextZ)>g.zone.radius+16)
  hero.position.set(point[0],g.arena.elevation(...point),point[1])
  last.position.set(g.zone.nextX,g.arena.elevation(g.zone.nextX,g.zone.nextZ),g.zone.nextZ)
  g.step()
  assert.equal(hero.hp,100-g.zone.damage)
  assert.equal(hero.shield,15)
  assert.ok(g.drain().some(e=>e.kind==='storm'&&!e.id))
  setTime(g,rules.royale.time-1/120)
  hero.hp=1;last.hp=10
  g.step()
  assert.equal(g.phase,'end')
  assert.equal(g.placement,2)
  assert.equal(g.alive,1)
  assert.ok(last.alive)
})

test('A live 100-player save restores the exact simulation and rejects invalid actors, item counts and paths',()=>{
  const game=match(741)
  game.auto=true
  step(game,1502)
  const snapshot=captureRoyale(game)
  assert.ok(validRoyale(snapshot))
  const text=JSON.stringify(snapshot)
  assert.ok(text.length<230000)
  const copy=restoreRoyale(JSON.parse(text))
  assert.deepEqual(copy,game)
  step(copy,752);step(game,752)
  assert.deepEqual(copy,game)
  for(const mutate of [
    m=>m.actors.pop(),m=>m.actors[99].team=1,m=>m.actors[29].bot.route=[999999],
    m=>m.actors[36].hp=200,m=>m.actors[77].position.x=990,m=>m.alive++,
    m=>m.actors[66].bot.focus=66,m=>m.actors[14].ammo[0][1]=-1,m=>m.actors[33].bot.post=254,
    m=>m.actors[18].name='<script>',m=>m.options.arena='campus',
    m=>m.events.push({kind:'spawn',id:100,t:0}),m=>m.mode='relay',
    m=>m.loot[0].x=900,m=>m.loot=Array(270).fill(m.loot[0]),
    m=>m.startingSeed=-1,m=>m.remaining=1
  ]){
    const forged=JSON.parse(text)
    mutate(forged)
    assert.equal(validRoyale(forged),false,String(mutate))
  }
})

test('A complete automated royale has 99 unique eliminations and a single survivor',()=>{
  const g=match(71253)
  g.auto=true
  const dead=new Set()
  for(let n=0;n<120*rules.royale.time&&g.phase!=='end';n++){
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
  assert.equal(dead.size,99)
  assert.ok(g.placement>=1&&g.placement<=100)
  assert.ok(g.actors.every(a=>dead.has(a.id)!==a.alive))
})
