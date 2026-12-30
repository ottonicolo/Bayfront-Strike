import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createGame,modes} from '../src/battle.js'
import {arenas} from '../src/arena.js'
import {createProfile} from '../src/profile.js'

function environment(t,offline=true,storage=memory()){
  const api={BAYFRONT_RELEASE:()=>offline,location:()=>({protocol:'file:'}),localStorage:()=>storage}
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
  mock(t,'BAYFRONT_RELEASE',()=>release)
  const game=createGame({mode:'clash'},51)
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
  assert.deepEqual(p.options,{lang:'en',bindings:{},volume:.65,sensitivity:1,fov:72,quality:'auto',
    arena:'canopy',mode:'relay',level:'normal',weapon:'rifle'})
  const bindings={KeyW:'KeyZ',KeyS:'ArrowDown',KeyH:'F8'}
  p.configure({bindings,lang:'zh-Hans',quality:'ultra',sensitivity:.25,fov:94,volume:0,mode:'clash',level:'expert',
    arena:'switchyard',weapon:'marksman',unknown:'discard'})
  bindings.KeyW='KeyR'
  p.configure({lang:'zh',quality:'maximum',fov:95,volume:NaN,sensitivity:3,weapon:'pistol'})
  for(const map of [{Tab:'KeyZ'},{KeyE:'Escape'},{KeyQ:'Tab'},{KeyW:'KeyX',KeyS:'KeyX'},{KeyW:'KeyS'},{KeyQ:'<img>'}]){
    p.configure({bindings:map})
  }
  assert.equal(local.writes,2)
  assert.deepEqual(createProfile().options,{lang:'zh-Hans',quality:'ultra',sensitivity:.25,fov:94,volume:0,mode:'clash',
    level:'expert',arena:'switchyard',weapon:'marksman',bindings:{KeyW:'KeyZ',KeyS:'ArrowDown',KeyH:'F8'}})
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
    b.actors[3].ammo[0][1]=0
    b.actors[8].bot.route.length=0
    assert.deepEqual(p.resume(),game)
    for(let j=0;j<363;j++){game.step();a.step()}
    assert.deepEqual(a,game)
  }
})

test('Preparation, air movement, pending shots, link progress and a round transition are resumable',t=>{
  environment(t)
  const p=createProfile(),game=createGame({},77)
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

test('Each completed battle contributes once, with separate training records',t=>{
  environment(t)
  const p=createProfile(),game=createGame({mode:'clash'},8)
  game.hit(game.hero,game.actors[5],200,'head')
  assert.equal(p.finish(game),false)
  assert.ok(p.save(game))
  const stale=p.resume(),live=p.resume()
  live.finish(0,'limit')
  stale.finish(0,'limit')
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
  assert.equal(next.stats.damage,100)
  for(const kills of [3,1]){
    const range=createGame({mode:'range'},44)
    for(let n=0;n<kills;n++)range.hit(range.hero,range.actors[5+n],200,'body')
    range.finish(0,'training')
    assert.ok(next.save(range))
  }
  const relay=createGame({mode:'relay'},19)
  for(let i=0;i<4;i++){
    relay.ready()
    relay.finish(1,'eliminated')
    while(relay.phase==='between')relay.step()
  }
  assert.ok(next.finish(relay))
  const stats=createProfile().stats
  assert.equal(stats.matches,2)
  assert.equal(stats.wins,1)
  assert.equal(stats.rounds,5)
  assert.equal(stats.kills,1)
  assert.equal(stats.byMode.relay.matches,1)
  assert.equal(stats.byMode.clash.wins,1)
  assert.equal(stats.byMode.range.kills,4)
  assert.equal(stats.byMode.range.matches,2)
  assert.equal(stats.byMode.range.wins,0)
  assert.equal(stats.rangeBest,3)
})

test('Malformed JSON, invalid routes and unknown fields leave the previous checkpoint intact',t=>{
  const store=environment(t)
  const p=createProfile(),game=createGame({mode:'clash'},33)
  game.fire(game.hero)
  game.step()
  assert.ok(p.save(game))
  const original=p.exportText(),writes=store.writes
  for(const text of [null,'','[',42,'null','[]','{}','x'.repeat(262145),original.replace('"volume":0.65','"volume":1e999')]){
    assert.equal(p.importText(text),false)
  }
  const invalid=[
    d=>d.version=2,d=>d.serial=-1,d=>d.bad=1,d=>d.options.bindings={constructor:'KeyS'},
    d=>d.options.bindings={'KeyH':'Escape'},d=>d.options.volume='1',d=>d.options.sensitivity=0,
    d=>d.options.bindings=JSON.parse('{"__proto__":{"foreign":true}}'),
    d=>d.stats.byMode.range.wins++,d=>d.stats.heads++,d=>d.stats.byMode.clash.kills=-1,
    d=>d.match.mode='relay',d=>d.match.options.arena='missing',d=>d.match.score=[0,-1],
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
    d=>{const b=game.arena.blocks[0];d.match.actors[0].position={x:(b.x0+b.x1)/2,y:0,z:(b.z0+b.z1)/2}}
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
  const restricted=createProfile(),game=createGame({mode:'clash'},304)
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
  restored.finish(0,'limit')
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
  const p=createProfile(),game=createGame({mode:'clash'},445)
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
  const newer=createGame({mode:'range'},398)
  assert.ok(p.save(newer))
  const next=p.resume()
  assert.ok(p.importText(p.exportText()))
  assert.equal(p.save(next),false)
  assert.deepEqual(createProfile().resume(),newer)
})

test('Highrise allows a second jump off a raised fin and rejects an impossible ceiling',t=>{
  environment(t)
  const game=createGame({arena:'highrise',mode:'clash'},38),p=createProfile()
  const fin=game.arena.blocks.find(b=>b.style==='fin'&&b.y1===2.79)
  game.hero.position.set(fin.x,fin.y1,fin.z)
  game.arena.resolve(game.hero.position)
  assert.equal(game.arena.surface(game.hero.position),fin.y1)
  for(let j=0;j<32;j++)game.step({jump:j===0})
  assert.ok(game.hero.position.y>3.58)
  assert.equal(game.hero.grounded,false)
  assert.ok(p.save(game))
  const resumed=createProfile().resume()
  assert.deepEqual(resumed,game)
  const bad=JSON.parse(p.exportText())
  bad.match.actors[0].position.y=Math.max(...game.arena.blocks.map(b=>b.y1))+.9
  assert.equal(p.importText(JSON.stringify(bad)),false)
  for(let j=0;j<53;j++){game.step();resumed.step()}
  assert.deepEqual(resumed,game)
  assert.equal(resumed.hero.grounded,true)
})
test('saving on each side of a rooftop drop keeps height and momentum',t=>{
  environment(t)
  const profile=createProfile()
  const game=createGame({arena:'highrise',mode:'range'},1143)
  const hero=game.hero
  hero.position.set(16.3,2.32,0)
  hero.yaw=0
  for(let i=0;i<120;i++){
    game.step({x:-1})
    assert.ok(profile.save(game),String(i))
    const {position,grounded,vy}=profile.resume().hero
    assert.deepEqual(position,hero.position)
    assert.equal(grounded,hero.grounded)
    assert.equal(vy,hero.vy)
  }
  assert.equal(hero.position.y,0)
})
