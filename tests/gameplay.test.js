import assert from 'node:assert/strict'
import test from 'node:test'
import {arenas} from '../src/arena.js'
import {createGame,duration,rules} from '../src/battle.js'
import {chamber,gear,service} from '../src/ordnance.js'
import {levels,think} from '../src/squad.js'

const tick=1/120
const {relay}=rules
const modes=['campaign','coop']
function play(g,n,input={}){
  for(let i=0;i<n;i++)g.step(input)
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

test('Campaign keeps all four clocks, allows purchase skips and closes after thirteen wins',()=>{
  assert.deepEqual(relay,{goal:13,rounds:24,half:12,buy:15,time:115,upload:40,interval:5})
  for(const mode of modes){
    const g=createGame({mode},404)
    play(g,15*120-1)
    assert.equal(g.phase,'prepare')
    g.step()
    assert.equal(g.phase,'live')
    assert.equal(g.remaining,115)
    g.remaining=tick
    g.step()
    assert.equal(g.reason,'held')
    assert.equal(g.remaining,5)
    play(g,5*120)
    assert.equal(g.phase,'prepare')
    g.step({ready:true})
    assert.equal(g.phase,'live')
    assert.equal(g.remaining,115)
    for(let i=1;i<12;i++)nextRound(g,1)
    assert.equal(g.round,13)
    assert.equal(g.attack,1)
    g.ready();g.finish(1,'eliminated')
    assert.deepEqual(g.score,[0,13])
    assert.equal(g.phase,'end')
    assert.equal(g.winner,1)
    const ticks=g.ticks
    g.step()
    assert.equal(g.ticks,ticks)
  }
})

test('Three locations recur in order on both sides of halftime and a level match ends at 12–12',()=>{
  for(const mode of modes)for(const [first,arena] of arenas.entries()){
    const g=createGame({mode,arena},9051)
    const squad=mode==='coop'?4:1
    for(let round=1;round<=24;round++){
      assert.equal(g.round,round)
      const chapter=Math.floor((round-1)%12/4)
      assert.equal(g.chapter,chapter)
      assert.equal(g.arena.id,arenas[(first+chapter)%3])
      assert.equal(g.attack,Number(round>12))
      assert.equal(g.count(0),squad)
      assert.equal(g.count(1),mode==='coop'?Math.min(5,4+chapter):2+chapter)
      if(round===1||round===13){
        assert.equal(g.value(),2900)
        assert.deepEqual(g.roundLoss,[0,0])
      }
      for(const a of g.actors){
        const lane=a.team?a.id-squad:a.id
        const [x,z]=g.arena.spawns[a.team^g.attack][lane]
        assert.deepEqual(a.position.toArray(),[x,g.arena.elevation(x,z),z])
        assert.ok(g.arena.safe(x,z))
        assert.equal(a.bot.focus,-1)
        assert.deepEqual(a.bot.route,[])
      }
      g.ready()
      g.finish(round%2,'eliminated')
      if(round<24){
        assert.equal(g.phase,'between')
        play(g,600)
      }
    }
    assert.deepEqual(g.score,[12,12])
    assert.equal(g.phase,'end')
    assert.equal(g.winner,2)
    assert.equal(g.reason,'draw')
  }
})

test('Purchase funds follow losses and wins and retain the requested loadout',()=>{
  const g=createGame({mode:'campaign',weapon:'marksman'},123)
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

test('Shield absorption, assists, overkill and credits use damage actually dealt',()=>{
  const g=createGame({mode:'coop'},622)
  const [a,helper,below]=g.actors,b=g.actors[5]
  g.ready()
  a.credits=7901;b.shield=45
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
  assert.deepEqual(g.drain().filter(e=>e.kind==='hit').map(e=>e.amount),[30,17,18,80])
})

test('Buying, drawing, using the sidearm and reloading preserve separate magazines',()=>{
  const g=createGame({mode:'campaign'},53),p=g.hero
  assert.ok(g.buy('smg'))
  g.ready()
  assert.equal(g.buy('rifle'),false)
  assert.equal(g.select('rifle'),false)
  assert.equal(g.fire(p,0,.86),false)
  service(p,.34)
  const swift=chamber(p)
  assert.ok(g.fire(p,0,.86))
  assert.deepEqual(swift,[31,96])
  assert.ok(g.select('pistol'))
  service(p,.22)
  assert.equal(g.fire(p,0,.86),false)
  service(p,.12)
  assert.ok(g.fire(p,0,.86))
  assert.ok(g.select('smg'))
  service(p,.34)
  assert.equal(chamber(p),swift)
  assert.ok(g.reload())
  service(p,gear.smg.reload+.04)
  assert.deepEqual(swift,[32,95])
  assert.deepEqual(p.ammo[3],[11,36])
})

test('Competing uploads settle once and clear both teams’ partial interactions and routes',()=>{
  const g=createGame({mode:'coop'},98),[a,ally]=g.actors
  g.ready()
  atSite(g,a,0);atSite(g,ally,1)
  const credits=a.credits,side=ally.credits
  const d=duration(g)
  assert.ok(g.operate(a,d-.01,0)&&g.operate(ally,d-.01,1))
  for(const p of g.actors)p.bot.route.push(g.arena.markers[1])
  assert.ok(g.operate(a,.011,0))
  assert.equal(g.operate(ally,.011,1),false)
  assert.equal(g.remaining,40)
  assert.deepEqual([g.linked,g.linker],[0,a.id])
  assert.deepEqual([a.credits,ally.credits],[credits+300,side])
  assert.ok(g.actors.every(p=>p.progress===0&&p.interact===-1&&!p.bot.route.length))
  assert.equal(g.drain().filter(e=>e.kind==='link').length,1)
})

test('Leaving a terminal cancels a cut and the last upload tick wins before an overdue cut',()=>{
  const g=createGame({mode:'campaign'},802)
  g.ready()
  const [runner,defender]=g.actors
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

test('Both teams reach either live objective from every available spawn without crossing a solid cell',()=>{
  let checks=0
  for(const arena of arenas)for(const attack of [0,1])for(const defending of [true,false])for(const node of [0,1]){
    for(let lane=0;lane<5;lane++){
      const g=createGame({arena,mode:'coop'},7743)
      g.round=4+attack*12
      g.roundStart()
      g.ready()
      const team=defending?1-attack:attack
      if(!team&&lane===4)continue
      const a=g.actors[team*4+lane]
      assert.equal(a.team,team)
      const [x,z]=g.arena.spawns[Number(defending)][lane]
      assert.equal(a.position.x,x)
      assert.equal(a.position.z,z)
      for(const unit of g.actors)unit.alive=unit===a
      g.route=a.bot.lane=node
      if(defending){g.linked=node;g.linker=g.attack*4}
      const limit=defending?relay.upload:24
      const label=[g.arena.id,attack,defending,node,lane].join('/')
      for(let i=0;i<limit*120&&!a.objectives;i++){
        g.time=i*tick;g.remaining=limit-g.time
        if(i%2===0)think(g,a,2*tick)
        g.move(a,tick)
        if(i%12===0)assert.ok(g.arena.fits(a.position.x,a.position.z),label)
      }
      assert.equal(a.objectives,1,label)
      assert.equal(g.linked,node,label)
      if(defending)assert.equal(g.reason,'cut',label)
      checks++
    }
  }
  assert.equal(checks,108)
})

test('Changing difficulty preserves equipment rolls and the opening economy',()=>{
  for(const mode of modes)for(const arena of arenas){
    const teams=levels.map(level=>createGame({level,mode,arena},362).actors.map(a=>[a.primary,a.shield,a.credits]))
    for(const kit of teams)assert.deepEqual(kit,teams[0])
    assert.ok(new Set(teams[0].map(a=>a[0])).size>1)
  }
})
