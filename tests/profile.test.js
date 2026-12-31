import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isDeepStrictEqual} from 'node:util'
import {Vector3} from 'three'
import {createGame,modes,chapterArea,castSize,rules} from '../src/battle.js'
import {arenas} from '../src/arena.js'
import {createProfile} from '../src/profile.js'
import {reward} from '../src/wardrobe.js'
import {skipDrop} from '../src/drop.js'

function winRounds(game,team){
  for(let i=0;i<rules.relay.goal&&game.phase!=='end';i++){
    game.ready()
    game.finish(team,'eliminated')
    while(game.phase==='between')game.step()
  }
  assert.equal(game.phase,'end')
}

function environment(t,offline=true,storage=memory()){
  const api={POLYU_RELEASE:()=>offline,location:()=>({protocol:'file:'}),localStorage:()=>storage}
  for(const [key,get] of Object.entries(api))mock(t,key,get)
  return storage
}
function mock(t,key,get){
  const before=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{configurable:true,get})
  t.after(()=>{
    if(before)Object.defineProperty(globalThis,key,before)
    else delete globalThis[key]
  })
}
function memory(){
  const data=new Map()
  return {
    reads:0,writes:0,quota:false,
    getItem(k){this.reads++;return data.get(k)??null},
    setItem(k,v){
      this.writes++
      if(this.quota)throw new DOMException('Full','QuotaExceededError')
      data.set(k,v)
    }
  }
}

test('The web build never consults browser storage or exposes a saved match',t=>{
  let accesses=0,release,protocol
  const denied=()=>{accesses++;throw Error('Unexpected access')}
  for(const name of ['localStorage','indexedDB','sessionStorage'])mock(t,name,denied)
  mock(t,'POLYU_RELEASE',()=>release)
  const game=createGame({mode:'coop'},51)
  mock(t,'location',()=>({protocol}))
  for([release,protocol] of [[undefined,'file:'],[false,'file:'],['true','file:'],[1,'file:'],[true,'https:'],[true,'http:'],[true,'data:']]){
    const p=createProfile()
    assert.equal(p.offline,false)
    assert.equal(p.durable,false)
    p.configure({lang:'zh-Hant'})
    assert.equal(p.options.lang,'zh-Hant')
    assert.equal(p.save(game),false)
    assert.equal(p.finish(game),false)
    assert.equal(p.hasMatch(),false)
    assert.equal(p.resume(),null)
    p.discard()
    assert.equal(p.exportText(),'')
    assert.equal(p.importText('{"version":1}'),false)
  }
  assert.equal(accesses,0)
})

test('Only supported settings and unique key bindings survive a reload',t=>{
  const local=environment(t)
  const p=createProfile()
  assert.equal(p.durable,true)
  assert.deepEqual(p.options,{players:200,lang:'en',bindings:{},volume:.65,sensitivity:1,fov:72,quality:'auto',
    arena:'canopy',mode:'royale',level:'normal',weapon:'rifle'})
  const bindings={KeyW:'KeyZ',KeyS:'ArrowDown',KeyH:'F8'}
  p.configure({bindings,lang:'zh-Hans',quality:'ultra',sensitivity:.25,fov:94,volume:0,mode:'coop',level:'expert',
    arena:'switchyard',weapon:'marksman',unknown:'discard'})
  bindings.KeyW='KeyR'
  p.configure({lang:'zh',quality:'maximum',fov:95,volume:NaN,sensitivity:3,weapon:'pistol'})
  for(const map of [{Tab:'KeyZ'},{KeyE:'Escape'},{KeyQ:'Tab'},{KeyW:'KeyX',KeyS:'KeyX'},{KeyW:'KeyS'},{KeyQ:'<img>'}]){
    p.configure({bindings:map})
  }
  assert.equal(local.writes,2)
  assert.deepEqual(createProfile().options,{players:200,lang:'zh-Hans',quality:'ultra',sensitivity:.25,fov:94,volume:0,mode:'coop',
    level:'expert',arena:'switchyard',weapon:'marksman',bindings:{KeyW:'KeyZ',KeyS:'ArrowDown',KeyH:'F8'}})
})

test('Custom counts survive offline restarts and are independent of an existing save',t=>{
  environment(t)
  const profile=createProfile()
  const old=JSON.parse(profile.exportText())
  delete old.options.players
  assert.ok(profile.importText(JSON.stringify(old)))
  assert.equal(profile.options.players,200)
  for(const mode of ['royale','squad']){
    profile.configure({mode,players:137})
    const g=createGame(profile.options,234)
    assert.equal(g.actors.length,137)
    assert.equal(g.teams,mode==='squad'?35:137)
    assert.ok(profile.save(g))
    profile.configure({players:100})
    const fresh=createProfile()
    assert.equal(fresh.options.players,100)
    assert.equal(fresh.resume().actors.length,137)
    assert.equal(createGame(fresh.options,234).actors.length,100)
    const copy=JSON.parse(profile.exportText())
    copy.match.options.players=136
    assert.equal(profile.importText(JSON.stringify(copy)),false)
  }
})

test('Checkpoints round-trip every mode, map and random stream through storage and JSON',t=>{
  environment(t)
  const p=createProfile()
  for(const mode of modes)for(const arena of arenas){
    const game=createGame({mode,arena,level:'expert'},621)
    game.auto=true
    for(let i=0;i<1097;i++)game.step({ready:true})
    assert.equal(p.save(game),true)
    const backup=p.exportText()
    const reopened=createProfile()
    assert.ok(reopened.hasMatch())
    const a=reopened.resume()
    assert.deepEqual(a,game)
    assert.equal(a.hero,a.actors[0])
    assert.ok(a.actors.every(actor=>actor.position instanceof Vector3))
    for(const event of a.events)if(event.kind==='shot')assert.ok(event.start instanceof Vector3&&event.point instanceof Vector3)
    p.discard()
    assert.equal(p.resume(),null)
    assert.equal(p.importText(backup),true)
    const b=p.resume()
    assert.equal(b.options.mode,mode)
    assert.equal(b.arena.id,['squad','royale'].includes(mode)?'campus':arena)
    b.actors[1].ammo[0][1]=0
    b.actors.at(-1).bot.route.push(-1)
    assert.deepEqual(p.resume(),game)
    for(let j=0;j<363;j++){game.step();a.step()}
    assert.deepEqual(a,game)
  }
})

test('Manual players retain flight controls through aircraft, fall, chute and touchdown saves',t=>{
  environment(t)
  let profile=createProfile()
  for(const mode of ['royale','squad']){
    let game=createGame({mode},9356312)
    function checkpoint(){
      const label=mode+' at '+game.ticks
      assert.equal(game.auto,false)
      assert.ok(profile.save(game),label)
      const text=profile.exportText()
      assert.ok(text.length<=393216)
      assert.equal(JSON.parse(text).match.options.mode,mode)
      profile=createProfile()
      const copy=profile.resume()
      assert.ok(copy&&isDeepStrictEqual(copy,game),label)
      game=copy
    }
    for(let i=0;i<230;i++)game.step()
    assert.equal(game.hero.drop.stage,'plane')
    game.waypoint={x:23.75,z:101.75}
    checkpoint()
    game.step({jump:true})
    assert.equal(game.hero.drop.stage,'fall')
    checkpoint()
    game.step()
    game.step({jump:true})
    assert.equal(game.hero.drop.stage,'chute')
    checkpoint()
    const {y,z}=game.hero.position
    game.hero.yaw=0
    for(let i=0;i<130;i++)game.step({z:-1,boost:true})
    assert.ok(game.hero.position.z<z-4&&game.hero.position.y<y-6)
    const reference=game
    checkpoint()
    for(let i=0;i<125;i++){game.step({x:1});reference.step({x:1})}
    assert.ok(isDeepStrictEqual(game,reference))
    while(game.drop&&game.ticks<5500&&game.phase==='live')game.step()
    assert.equal(game.phase,'live')
    assert.ok(!game.drop&&game.hero.grounded&&game.hero.hp===100)
    checkpoint()
    game.step({jump:true})
    assert.ok(game.hero.vy>0)
    checkpoint()
  }
})

test('Preparation, air movement, pending shots, link progress and a round transition are resumable',t=>{
  environment(t)
  const p=createProfile(),game=createGame({mode:'coop'},77)
  const checkpoint=()=>{
    assert.ok(p.save(game))
    const copy=createProfile().resume()
    assert.deepEqual(copy,game)
    return copy
  }
  game.buy('smg')
  checkpoint()
  game.ready()
  for(let i=0;i<53;i++)game.step({x:1,jump:i===42,fire:i===50})
  assert.equal(game.hero.grounded,false)
  const copy=checkpoint()
  assert.ok(copy.events.some(e=>e.kind==='shot'&&e.start instanceof Vector3&&e.point instanceof Vector3))
  game.hero.grounded=true
  game.hero.vy=0
  const [x,z]=game.arena.goals[0]
  game.hero.position.set(x,game.arena.elevation(x,z),z)
  assert.ok(game.operate(game.hero,1,0))
  checkpoint()
  game.operate(game.hero,1.3,0)
  assert.equal(checkpoint().linked,0)
  game.finish(0,'uploaded')
  assert.equal(checkpoint().phase,'between')
})

test('Each completed battle contributes once to the selected mode and aggregate career',t=>{
  environment(t)
  const p=createProfile(),game=createGame({mode:'coop'},8)
  game.ready()
  const target=game.actors[5],health=target.hp+target.shield
  game.hit(game.hero,target,200,'head')
  assert.equal(p.finish(game),false)
  assert.ok(p.save(game))
  const stale=p.resume(),live=p.resume()
  winRounds(live,0)
  winRounds(stale,0)
  assert.ok(p.finish(live))
  assert.equal(p.finish(live),false)
  assert.equal(p.finish(stale),false)
  assert.equal(p.save(live),false)
  const next=createProfile()
  assert.equal(next.hasMatch(),false)
  assert.equal(next.finish(live),false)
  assert.equal(next.stats.matches,1)
  assert.equal(next.stats.kills,1)
  assert.equal(next.stats.heads,1)
  assert.equal(next.stats.best,1)
  assert.equal(next.stats.damage,health)
  for(const [mode,kills] of [['royale',3],['squad',1]]){
    const match=createGame({mode},44)
    assert.ok(skipDrop(match))
    for(const enemy of match.actors.slice(5,5+kills)){
      enemy.grace=0
      match.hit(match.hero,enemy,200,'body')
    }
    match.placement=2
    match.finish(1,'eliminated')
    assert.ok(next.save(match))
  }
  const campaign=createGame({mode:'campaign'},19)
  winRounds(campaign,1)
  assert.ok(next.finish(campaign))
  const stats=createProfile().stats
  assert.equal(stats.matches,4)
  assert.equal(stats.wins,1)
  assert.equal(stats.rounds,2*rules.relay.goal+2)
  assert.equal(stats.kills,5)
  assert.equal(stats.heads,1)
  assert.equal(stats.best,3)
  assert.equal(stats.byMode.coop.wins,1)
  assert.equal(stats.byMode.squad.kills,1)
  assert.equal(stats.byMode.royale.kills,3)
  for(const mode of modes)assert.equal(stats.byMode[mode].matches,1)
  assert.equal(stats.legacy.matches,0)
})

test('A multiplayer result cannot overwrite a single-player checkpoint',t=>{
  environment(t)
  const p=createProfile(),solo=createGame({mode:'campaign'},83)
  assert.ok(p.save(solo))
  const before=JSON.parse(p.exportText())
  for(const mode of ['squad','coop']){
    const game=createGame({mode},177)
    game.online=true
    assert.equal(p.save(game),false)
    if(mode==='coop')winRounds(game,0)
    else{game.placement=1;game.finish(0,'survived')}
    assert.equal(p.save(game),false)
    assert.equal(p.finish(game),false)
    assert.equal(p.settle(game),reward(game))
    assert.equal(p.settle(game),0)
    assert.equal(p.stats.byMode[mode].matches,1)
    const after=JSON.parse(p.exportText())
    assert.equal(after.serial,before.serial)
    assert.deepEqual(after.match,before.match)
    assert.deepEqual(createProfile().resume(),solo)
  }
  assert.equal(p.stats.matches,2)
  assert.equal(p.stats.wins,2)
})

test('Campaign saves retain the district, side switch, pending results and last-round draws',t=>{
  environment(t)
  const profile=createProfile()
  for(const mode of ['campaign','coop'])for(const arena of arenas){
    const game=createGame({arena,mode},1701)
    const checkpoint=()=>{
      assert.ok(profile.save(game))
      assert.deepEqual(createProfile().resume(),game)
      assert.deepEqual(profile.savedOptions,game.options)
    }
    const draw=mode==='coop'
    for(let round=0;round<rules.relay.rounds;round++){
      const team=!draw&&round===rules.relay.rounds-1?0:round%2
      const chapter=Math.floor((round%12)/4)
      assert.equal(game.round,round+1)
      assert.equal(game.chapter,chapter)
      assert.equal(game.attack,Number(round>=12))
      assert.equal(game.phase,'prepare')
      assert.equal(game.remaining,15)
      if(round===12)assert.deepEqual(game.roundLoss,[0,0])
      assert.equal(game.arena.id,chapterArea(game.options,chapter))
      assert.equal(game.actors.length,castSize(mode,chapter))
      checkpoint()
      game.ready();game.step({z:-1});checkpoint()
      game.finish(team,'eliminated')
      if(game.phase==='between'){
        checkpoint()
        while(game.phase==='between')game.step()
      }
    }
    assert.equal(game.phase,'end')
    assert.equal(game.winner,draw?2:0)
    assert.equal(game.reason,draw?'draw':'eliminated')
    assert.deepEqual(game.score,draw?[12,12]:[13,11])
    assert.ok(profile.finish(game))
    assert.equal(createProfile().hasMatch(),false)
  }
  assert.equal(profile.stats.matches,6)
  assert.equal(profile.stats.rounds,144)
  assert.equal(profile.stats.wins,3)
})

test('Malformed JSON, invalid routes and unknown fields leave the previous checkpoint intact',t=>{
  const store=environment(t)
  const p=createProfile(),game=createGame({mode:'coop'},33)
  game.ready()
  assert.ok(game.fire(game.hero))
  game.step()
  assert.ok(p.save(game))
  const original=p.exportText(),writes=store.writes
  for(const text of [null,'','[',42,'null','[]','{}','x'.repeat(262145),original.replace('"volume":0.65','"volume":1e999')]){
    assert.equal(p.importText(text),false)
  }
  const invalid=[
    d=>d.version=3,d=>d.serial=-1,d=>d.bad=1,d=>d.options.bindings={constructor:'KeyS'},
    d=>d.options.bindings={'KeyH':'Escape'},d=>d.options.volume='1',d=>d.options.sensitivity=0,
    d=>d.options.bindings=JSON.parse('{"__proto__":{"foreign":true}}'),
    d=>d.stats.byMode.campaign.wins++,d=>d.stats.heads++,d=>d.stats.byMode.coop.kills=-1,
    d=>d.match.mode='royale',d=>d.match.options.mode='campaign',d=>d.match.options.arena='missing',d=>d.match.score=[0,-1],
    d=>d.match.phase='end',d=>d.match.options.foo=0,d=>d.match.events.push({kind:'bad'}),
    d=>d.match.events.find(e=>e.kind==='shot').start.x=10000,d=>d.match.ticks=1.5,
    d=>d.match.actors.pop(),d=>d.match.actors[0].team=1,d=>d.match.actors[0].speed=null,
    d=>d.match.actors[0].position.x=999,d=>d.match.actors[0].position.y=2,
    d=>d.match.actors[0].position.z=-999,d=>d.match.actors[0].ammo[0][0]=25,
    d=>d.match.actors[0].position=JSON.parse('{"x":0,"y":0,"z":0,"__proto__":{"foreign":true}}'),
    d=>d.match.actors[1].bot.goal=99999,d=>d.match.actors[1].bot.route=[1,1],
    d=>d.match.actors[1].bot.route=['KeyQ'],d=>d.match.actors[1].bot.route=[-1],
    d=>d.match.actors[1].bot.route=[game.arena.nodes.length],
    d=>{const b=d.match.actors[1].bot;b.goal=game.arena.nodes.find(n=>n.id>0&&!game.arena.nav.hasEdge(0,n.id)).id;b.route=[0,b.goal]},
    d=>{const p=d.match.actors[0].position;p.x=-22.75;p.z=-11.25;p.y=0}
  ]
  for(const mutate of invalid){
    const changed=JSON.parse(original)
    mutate(changed)
    assert.equal(p.importText(JSON.stringify(changed)),false,mutate.toString())
  }
  assert.equal({}.foreign,undefined)
  assert.equal(store.writes,writes)
  assert.equal(p.exportText(),original)
  assert.deepEqual(p.resume(),game)
  game.hero.pitch=Infinity
  assert.equal(p.save(game),false)
  assert.equal(p.exportText(),original)
})

test('Storage exceptions and full disks preserve play, JSON backup and in-memory settlement',t=>{
  environment(t)
  let reads=0
  mock(t,'localStorage',()=>{reads++;throw new DOMException('Denied','SecurityError')})
  const restricted=createProfile(),game=createGame({mode:'coop'},304)
  assert.equal(restricted.offline,true)
  assert.equal(restricted.durable,false)
  assert.equal(restricted.status,'memory')
  assert.ok(restricted.save(game))
  assert.deepEqual(restricted.resume(),game)
  const backup=restricted.exportText()
  assert.equal(reads,1)
  const quota=memory()
  mock(t,'localStorage',()=>quota)
  const full=createProfile()
  quota.quota=true
  assert.ok(full.importText(backup))
  assert.equal(full.durable,false)
  assert.equal(full.status,'memory')
  const restored=full.resume()
  winRounds(restored,0)
  assert.ok(full.finish(restored))
  assert.equal(full.finish(restored),false)
  assert.equal(full.stats.wins,1)
  assert.equal(full.hasMatch(),false)
  full.configure({volume:.46})
  assert.equal(full.options.volume,.46)
  assert.ok(restricted.importText(full.exportText()))
  assert.deepEqual(restricted.stats,full.stats)
  assert.equal(quota.writes,2)
})

test('Corrupt local content is preserved until another valid checkpoint is supplied',t=>{
  const store=environment(t)
  const initial=createProfile()
  const good=initial.exportText()
  store.getItem=()=>'{'
  const recovered=createProfile()
  assert.equal(recovered.status,'invalid')
  assert.equal(recovered.hasMatch(),false)
  assert.equal(store.writes,1)
  assert.ok(recovered.importText(good))
  assert.equal(recovered.status,'saved')
  assert.equal(store.writes,2)
})

test('Rapid saves skip duplicate writes and never resurrect discarded or replaced sessions',t=>{
  const store=environment(t)
  const p=createProfile(),game=createGame({mode:'coop'},445)
  game.ready()
  for(let i=0;i<240;i++){
    game.step({fire:i%6===0,x:i%3===1?1:-1})
    game.drain()
    assert.ok(p.save(game))
    assert.ok(p.save(game))
  }
  assert.equal(store.writes,241)
  assert.deepEqual(createProfile().resume(),game)
  const stale=p.resume()
  p.discard()
  assert.equal(p.save(stale),false)
  assert.equal(p.save(game),false)
  const newer=createGame({mode:'campaign'},398)
  assert.ok(p.save(newer))
  const next=p.resume()
  assert.ok(p.importText(p.exportText()))
  assert.equal(p.save(next),false)
  assert.deepEqual(createProfile().resume(),newer)
})

test('A jump beneath the Innovation Tower walkway respects its ceiling on replay',t=>{
  environment(t)
  const game=createGame({arena:'switchyard',mode:'campaign'},38),p=createProfile()
  game.ready()
  const {arena,hero}=game,x=18.25,z=-13.75
  const floor=arena.elevation(x,z),upper=arena.ceiling[arena.indexOf(x,z)]*.01
  assert.ok(upper>floor+1.8&&upper<floor+2.5)
  hero.position.set(x,floor,z)
  for(let i=0;i<14;i++)game.step({jump:i===0})
  assert.equal(hero.grounded,false)
  assert.ok(hero.position.y>floor+.4)
  assert.ok(hero.position.y+1.76<=upper+.001)
  assert.ok(p.save(game))
  const resumed=createProfile().resume()
  assert.deepEqual(resumed,game)
  const bad=JSON.parse(p.exportText())
  bad.match.actors[0].position.y=upper+5
  assert.equal(p.importText(JSON.stringify(bad)),false)
  for(let j=0;j<75;j++){game.step();resumed.step()}
  assert.deepEqual(resumed,game)
  assert.equal(resumed.hero.grounded,true)
  assert.equal(resumed.hero.position.y,floor)
})

test('Saving over each stair tread and while airborne keeps height and momentum',t=>{
  environment(t)
  const profile=createProfile()
  const game=createGame({arena:'highrise',mode:'campaign'},1143)
  game.ready()
  const {hero,arena}=game,x=-26.25,z=-34.75,start=arena.elevation(x,z)
  hero.position.set(x,start,z)
  hero.yaw=0
  let air=0
  for(let i=0;i<125;i++){
    game.step({x:1,jump:i===5})
    assert.ok(profile.save(game),String(i))
    const {position,grounded,vy}=profile.resume().hero
    assert.deepEqual(position,hero.position)
    assert.equal(grounded,hero.grounded)
    assert.equal(vy,hero.vy)
    if(!grounded)air++
  }
  assert.ok(air>25)
  assert.ok(hero.position.y<start-1.8)
  assert.ok(hero.grounded)
  assert.equal(hero.position.y,arena.surface(hero.position))
})
test('The timed 100-player save keeps its profile when moving to untimed matches',t=>{
  environment(t)
  const profile=createProfile(),game=createGame({mode:'squad'},13)
  profile.configure({lang:'zh-Hans'})
  assert.ok(profile.save(game))
  const data=JSON.parse(profile.exportText())
  data.match.actors.length=100
  data.match.remaining=1730
  const imported=createProfile()
  assert.ok(imported.importText(JSON.stringify(data)))
  assert.equal(imported.hasMatch(),false)
  assert.equal(imported.options.lang,'zh-Hans')
  const result=JSON.parse(imported.exportText())
  assert.deepEqual(result.locker,data.locker)
  assert.deepEqual(result.stats,data.stats)
})
