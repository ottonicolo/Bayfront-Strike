import assert from 'node:assert/strict'
import test from 'node:test'
import {arenas,radius} from '../src/arena.js'
import {createGame,duration,rules} from '../src/battle.js'
import {chamber,eye,gear,service} from '../src/ordnance.js'
import {levels,think,visible} from '../src/squad.js'

const tick=1/120
function play(g,n,input={}){
  for(let i=0;i<n;i++)g.step(input)
}
function arenaPair(arena='switchyard',level='normal'){
  const game=createGame({mode:'clash',arena,level},53)
  const player=game.hero,bot=game.actors[5]
  for(const a of game.actors)a.alive=a===player||a===bot
  for(const a of [player,bot])a.weapon=a.primary='rifle'
  game.drain()
  return {game,player,bot}
}
function atSite(g,a,node){
  const [x,z]=g.arena.goals[node]
  a.position.set(x,g.arena.elevation(x,z),z)
}
function nextRound(g,winner){
  g.ready()
  g.finish(winner,'eliminated')
  play(g,Math.round(g.remaining/tick))
  assert.equal(g.phase,'prepare')
}

test('Relay loss bonuses fund an affordable fallback and a win clears the streak',()=>{
  const g=createGame({weapon:'marksman'},123)
  assert.equal(g.value(),2900)
  for(const [i,amount] of [1990,2230,2470].entries()){
    g.hero.credits=0
    nextRound(g,1)
    assert.equal(g.roundLoss[0],i+1)
    assert.equal(g.value(),amount)
    assert.equal(g.hero.primary,amount>=gear.marksman.price?'marksman':'smg')
    assert.equal(g.hero.shield,amount-gear[g.hero.primary].price>=550?45:0)
    assert.equal(g.options.weapon,'marksman')
  }
  g.hero.credits=0
  nextRound(g,0)
  assert.equal(g.roundLoss[0],0)
  assert.equal(g.value(),2550)
  g.hero.credits=7900
  nextRound(g,0)
  assert.equal(g.value(),8000)
})

test('Shield absorption, overkill, assists and credits use actual damage',()=>{
  const g=createGame({},622)
  const [a,helper,below]=g.actors,b=g.actors[5]
  g.ready()
  a.credits=7901
  b.shield=45
  g.hit(a,b,30,'body')
  assert.deepEqual([b.hp,b.shield],[86,29])
  g.hit(below,b,17,'body')
  g.hit(helper,b,18,'body')
  g.hit(a,b,200,'head')
  assert.deepEqual([b.hp,b.shield,b.alive],[0,0,false])
  assert.equal(a.damage+below.damage+helper.damage,145)
  assert.equal(b.attackers.reduce((x,y)=>x+y,0),145)
  assert.deepEqual([a.assists,helper.assists,below.assists],[0,1,0])
  assert.deepEqual([a.credits,a.hits,a.kills,a.heads],[8000,2,1,1])
  const hits=g.drain().filter(e=>e.kind==='hit')
  assert.deepEqual(hits.map(e=>e.amount),[30,17,18,80])
})

test('Clash remembers the ammunition of each primary and locks shots during the draw',()=>{
  const {game:g,player:p}=arenaPair()
  const rifle=chamber(p)
  assert.ok(g.fire(p,0,.8))
  assert.deepEqual(rifle,[23,72])
  assert.ok(g.select('smg'))
  const swift=chamber(p)
  assert.deepEqual(swift,[32,96])
  service(p,.22)
  assert.equal(g.fire(p,0,.8),false)
  service(p,.12)
  assert.ok(g.fire(p,0,.8))
  assert.ok(g.select('pistol'))
  service(p,.34)
  assert.ok(g.fire(p,0,.8))
  assert.ok(g.select('rifle'))
  service(p,.34)
  assert.equal(chamber(p),rifle)
  assert.deepEqual(rifle,[23,72])
  assert.ok(g.reload())
  service(p,gear.rifle.reload+.04)
  assert.deepEqual(rifle,[24,71])
  assert.deepEqual(swift,[31,96])
  assert.deepEqual(p.ammo[3],[11,36])
})

test('A crouched target drops below low cover and reappears on standing',()=>{
  const {game:g,player:p,bot:b}=arenaPair()
  p.position.set(0,0,2.1)
  b.position.set(0,0,-2.1)
  b.crouch=1
  assert.equal(visible(g.arena,p,b),false)
  assert.ok(g.fire(p,0,Math.atan2(eye(b)-eye(p),4.2)))
  const [wall]=g.drain()
  assert.ok(wall.solid&&wall.target===-1)
  assert.ok(Math.abs(wall.point.y-1.32)<1e-5)
  assert.equal(b.hp,100)
  b.crouch=0
  service(p,.13)
  assert.ok(visible(g.arena,p,b))
  assert.ok(g.fire(p,0,0))
  const [shot,hit]=g.drain()
  assert.equal(shot.target,b.id)
  assert.ok(hit.head)
  assert.equal(hit.amount,100-b.hp)
})

test('A narrow corner peek changes the same close-range shot from blocked to clear',()=>{
  const {game:g,player:p,bot:b}=arenaPair('canopy')
  const tower=g.arena.blocks.find(o=>o.style==='tower')
  for(const delta of [-.018,.018]){
    const x=tower.x1+delta
    p.position.set(x,0,tower.z1+.52)
    b.position.set(x,0,tower.z0-.52)
    for(const a of [p,b])assert.ok(g.arena.safe(a.position.x,a.position.z))
    service(p,.16)
    assert.ok(g.fire(p,0,0))
    const [shot]=g.drain()
    assert.equal(shot.solid,delta<0)
    assert.equal(shot.target,delta<0?-1:b.id)
  }
  assert.equal(p.hits,1)
})

test('Competing uploads settle once and clear both teams’ partial interactions and paths',()=>{
  const g=createGame({},98),[a,ally]=g.actors
  g.ready()
  atSite(g,a,0);atSite(g,ally,1)
  const credits=a.credits
  const side=ally.credits
  const d=duration(g)
  assert.ok(g.operate(a,d-.01,0)&&g.operate(ally,d-.01,1))
  for(const p of g.actors)p.bot.route.push(g.arena.markers[1])
  assert.ok(g.operate(a,.011,0))
  assert.equal(g.operate(ally,.011,1),false)
  assert.equal(g.remaining,25)
  assert.deepEqual([g.linked,g.linker],[0,a.id])
  assert.deepEqual([a.credits,ally.credits],[credits+300,side])
  assert.ok(g.actors.every(p=>p.progress===0&&p.interact===-1&&!p.bot.route.length))
  assert.equal(g.drain().filter(e=>e.kind==='link').length,1)
})

test('Leaving a terminal cancels a cut and the final upload tick wins before a late cut',()=>{
  const g=createGame({},802)
  g.ready()
  const [runner,defender]=[g.hero,g.actors[5]]
  atSite(g,runner,0);g.operate(runner,duration(g)+tick,0)
  atSite(g,defender,0)
  assert.ok(g.operate(defender,duration(g)-tick,0))
  atSite(g,defender,1)
  assert.equal(g.operate(defender,tick,0),false)
  assert.equal(defender.progress,0)
  atSite(g,defender,0)
  assert.ok(g.operate(defender,duration(g)-tick/2,0))
  g.remaining=tick
  g.step()
  assert.equal(g.reason,'uploaded')
  assert.equal(g.winner,runner.team)
  assert.equal(defender.objectives,0)
  assert.equal(g.drain().filter(e=>e.kind==='break').length,0)
})

test('Clash overtime keeps respawns running and decides a tied match below the score limit',()=>{
  const {game:g,player:p,bot:b}=arenaPair()
  g.score=[11,11]
  g.remaining=tick
  b.alive=false
  b.respawn=2.5*tick
  play(g,4)
  assert.ok(g.overtime&&b.alive&&b.grace>0)
  assert.equal(g.remaining,0)
  assert.equal(g.phase,'live')
  assert.ok(g.fire(b,0,1.1))
  g.hit(p,b,200,'body')
  assert.deepEqual(g.score,[12,11])
  assert.equal(g.phase,'end')
  assert.equal(g.winner,0)
  assert.ok(g.score[0]<rules.clash.goal)
  assert.deepEqual(g.drain().map(e=>e.kind),['spawn','shot','hit','kill','result'])
})

test('Range replacements keep moving without firing, shielding or reviving allied practice slots',()=>{
  for(const arena of arenas){
    const g=createGame({mode:'range',arena},294)
    const b=g.actors[5]
    g.hit(g.hero,b,200,'head')
    play(g,Math.ceil(.9/tick))
    assert.ok(b.alive&&b.grace===0&&b.hp===100)
    assert.ok(g.arena.safe(b.position.x,b.position.z,radius-.002))
    const start=b.position.clone()
    play(g,240)
    assert.ok(b.position.distanceTo(start)>.4)
    assert.equal(g.count(0),1)
    assert.equal(g.count(1),5)
    assert.ok(g.actors.every(a=>a.fired===0&&a.shield===0))
    assert.deepEqual(g.score,[1,0])
  }
})

test('Both sides physically reach each terminal and complete either task from every spawn',()=>{
  for(const arena of arenas)for(const attack of [0,1])for(const defending of [true,false]){
    for(const node of [0,1])for(let lane=0;lane<5;lane++){
      const g=createGame({arena},7743)
      if(attack)nextRound(g,0)
      g.ready()
      const a=g.actors[(defending?1-attack:attack)*5+lane]
      const [x,z]=g.arena.spawns[defending?1:0][lane]
      assert.equal(a.position.x,x)
      assert.equal(a.position.z,z)
      for(const unit of g.actors)unit.alive=unit===a
      a.bot.lane=node
      if(defending){g.linked=node;g.linker=g.attack*5;g.remaining=25}
      const label=[arena,attack,defending,node,lane].join('/')
      for(let i=0;i<3000&&!a.objectives;i++){
        if(i%2===0)think(g,a,tick*2)
        g.move(a,tick)
        if(i%12===0)assert.ok(g.arena.safe(a.position.x,a.position.z,radius-.002),label)
      }
      assert.equal(a.objectives,1,label)
      assert.equal(g.linked,node,label)
      if(defending)assert.equal(g.reason,'cut',label)
    }
  }
})

test('A silent rear approach stays hidden until noise turns the observer toward it',()=>{
  for(const level of levels){
    const {game:g,player:p,bot:b}=arenaPair('switchyard',level)
    b.yaw=Math.PI
    b.position.set(0,0,28)
    p.position.set(0,0,19.81)
    b.bot.scan=0
    assert.ok(visible(g.arena,b,p))
    think(g,b,1/60)
    assert.equal(b.bot.focus,-1)
    assert.equal(b.bot.hearing,0)
    p.fire=0
    b.bot.scan=0
    think(g,b,1/60)
    assert.equal(b.bot.focus,-1)
    assert.ok(b.bot.hearing>0)
    assert.equal(b.fired,0)
    let loops=0
    while(b.bot.focus===-1&&loops++<90){
      service(p,1/60);service(b,1/60)
      think(g,b,1/60)
    }
    assert.ok(loops>8)
    assert.equal(b.bot.focus,p.id)
    assert.ok(b.bot.fireDelay>0)
    assert.equal(b.fired,0)
  }
})

test('A target that ducks behind a wall is lost before the next scheduled scan',()=>{
  const {game:g,player:p,bot:b}=arenaPair('canopy')
  b.position.set(2.6,0,2)
  p.position.set(2.6,0,-2)
  b.yaw=0;b.bot.scan=0
  think(g,b,1/60)
  assert.equal(b.bot.focus,p.id)
  b.bot.scan=.163
  b.bot.fireDelay=0
  p.position.x=.93
  think(g,b,1/60)
  assert.equal(b.bot.focus,-1)
  assert.equal(b.fired,0)
  assert.equal(g.drain().filter(e=>e.kind==='shot').length,0)
})

test('Equipment draws are independent of difficulty while visible reaction times are ordered',()=>{
  for(const mode of ['clash','relay']){
    const teams=levels.map(level=>createGame({level,mode},362).actors.map(a=>a.primary))
    assert.deepEqual(teams[0],teams[1])
    assert.deepEqual(teams[2],teams[1])
    assert.ok(new Set(teams[0].slice(5)).size>1)
  }
  const delays=levels.map(level=>{
    const {game:g,player:p,bot:b}=arenaPair('switchyard',level)
    b.position.set(0,0,28)
    p.position.set(0,0,21)
    b.yaw=0;b.bot.scan=0
    think(g,b,1/60)
    assert.equal(b.bot.focus,p.id)
    return b.bot.fireDelay
  })
  assert.ok(delays[0]>delays[1]&&delays[1]>delays[2]&&delays[2]>0)
})

test('An audible sprint leaves a coarse search point while a quiet approach stays hidden',()=>{
  const {game:g,player:p,bot:b}=arenaPair()
  b.yaw=Math.PI
  b.position.set(0,0,28)
  p.position.set(-.23,0,19.81)
  for(const [speed,crouch,sprint] of [[2.45,1,false],[4.89,0,false],[7.1,0,true]]){
    Object.assign(p,{speed,crouch,sprint})
    b.bot.scan=0
    think(g,b,1/60)
    assert.equal(b.bot.focus,-1)
    assert.equal(b.bot.hearing>0,sprint)
  }
  const {searchX,searchZ}=b.bot
  assert.equal(searchX,0)
  assert.notEqual(searchZ,p.position.z)
  assert.ok(Math.abs(searchZ-p.position.z)<1)
  p.position.set(4.3,0,22.75)
  p.sprint=false;p.speed=0
  b.bot.scan=0
  think(g,b,1/60)
  assert.deepEqual([b.bot.searchX,b.bot.searchZ],[searchX,searchZ])
  assert.equal(b.bot.focus,-1)
})

test('A bot turns toward a tracked target before firing even after the reaction delay ends',()=>{
  const {game:g,player:p,bot:b}=arenaPair()
  b.position.set(0,0,28)
  p.position.set(0,0,21)
  b.yaw=1.2
  b.bot.scan=.09
  b.bot.focus=p.id
  b.bot.fireDelay=0
  for(let i=0;i<9;i++)think(g,b,1/60)
  assert.equal(b.fired,0)
  for(let i=0;i<8&&!b.fired;i++)think(g,b,1/60)
  assert.equal(b.fired,1)
  assert.ok(Math.abs(b.yaw)<.1)
})

test('Teammates and opponents use equal reaction delays on normal and expert',()=>{
  for(const level of ['normal','expert']){
    const delays=[1,5].map(id=>{
      const g=createGame({mode:'clash',arena:'switchyard',level},617)
      const a=g.actors[id],enemy=g.actors[id===1?5:1]
      for(const actor of g.actors)actor.alive=actor===a||actor===enemy
      a.position.set(0,0,28)
      enemy.position.set(0,0,21)
      a.yaw=0;a.bot.scan=0
      think(g,a,1/60)
      assert.equal(a.bot.focus,enemy.id)
      return a.bot.fireDelay
    })
    assert.equal(delays[0],delays[1])
  }
})
