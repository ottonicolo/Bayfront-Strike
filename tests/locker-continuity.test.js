import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createProfile} from '../src/profile.js'
import {createGame} from '../src/battle.js'
import {keyMap} from '../src/controls.js'
import {eliminateRoyale} from '../src/royale.js'
import {skipDrop} from '../src/drop.js'
import {looks,matchLooks,starter,freshLocker,quote,reward} from '../src/wardrobe.js'

const primaryKey='polyu-battleground.profile.v1'
const legacyKey='bayfront-strike.profile.v1'

function disk(t,record=null,legacy=null){
  const storage={
    record,legacy,writes:0,changes:[],
    getItem(k){return k===primaryKey?this.record:k===legacyKey?this.legacy:null},
    setItem(k,text){
      this.changes.push(k)
      if(k===primaryKey)this.record=text
      if(k===legacyKey)this.legacy=text
      this.writes++
    }
  }
  for(const [k,value] of Object.entries({localStorage:storage,location:{protocol:'file:'},POLYU_RELEASE:true})){
    const prior=Object.getOwnPropertyDescriptor(globalThis,k)
    Object.defineProperty(globalThis,k,{value,configurable:true})
    t.after(()=>prior?Object.defineProperty(globalThis,k,prior):delete globalThis[k])
  }
  return storage
}
function checkpoint(profile,seed=901){
  const g=createGame({mode:'royale'},seed)
  assert.ok(skipDrop(g))
  profile.lineup(g.seed)
  for(let i=0;i<231;i++)g.step()
  assert.ok(profile.save(g))
  return g
}
const gear=look=>[look.head,look.body,look.pants,look.pack].join('.')
const roster=profile=>matchLooks(profile.locker.roll,profile.locker.worn)

test('Re-equipping in the lobby preserves every unrelated opponent in a suspended battle',t=>{
  disk(t)
  const p=createProfile(),match=checkpoint(p,3)
  const original=roster(p)
  assert.ok(p.dress(looks[51]))
  p.viewpoint(true)
  const next=createProfile()
  assert.deepEqual(next.resume(),match)
  assert.equal(next.locker.third,true)
  assert.deepEqual(next.locker.worn,looks[51])
  const updated=roster(next)
  for(let i=0;i<199;i++){
    if(original[i]===updated[i])continue
    assert.ok(gear(original[i])===gear(looks[51])||gear(updated[i])===gear(starter))
  }
  assert.ok(next.dress(original[199]))
  assert.deepEqual(roster(createProfile()),original)
  for(const seed of [1,3,79,2135,4294967295]){
    const initial=matchLooks(seed)
    for(const look of looks){
      const line=matchLooks(seed,look)
      assert.equal(new Set(line.map(gear)).size,200)
      assert.ok(line.slice(0,199).filter((item,i)=>item!==initial[i]).length<=2)
    }
  }
})

test('An exact-balance custom purchase, free changes and a resumed match share one wallet',t=>{
  const storage=disk(t)
  const p=createProfile()
  const outfit={head:3,body:3,pants:3,pack:3,face:2,dye:4,fx:5}
  assert.equal(quote(p.locker,outfit),1200)
  assert.ok(p.dress(outfit))
  assert.equal(p.locker.balance,0)
  const before=storage.record,writes=storage.writes
  assert.equal(p.dress({...outfit,dye:15}),false)
  assert.ok(p.dress({...outfit}))
  assert.equal(storage.record,before)
  assert.equal(storage.writes,writes)
  assert.ok(p.dress({...outfit,face:7}))
  const game=checkpoint(p)
  const active=createProfile(),a=active.resume(),old=active.resume()
  assert.equal(a.startingSeed,game.startingSeed)
  assert.equal(active.locker.balance,0)
  assert.equal(active.locker.worn.face,7)
  for(const round of [a,old]){
    for(const actor of round.actors.slice(1,25))eliminateRoyale(round,actor)
    eliminateRoyale(round,round.hero)
  }
  assert.equal(a.placement,176)
  assert.equal(active.settle(a),120)
  assert.equal(active.settle(a),0)
  assert.equal(active.settle(old),0)
  assert.equal(active.save(old),false)
  const resumed=createProfile()
  assert.equal(resumed.stats.matches,1)
  assert.equal(resumed.locker.balance,120)
  assert.equal(resumed.hasMatch(),false)
  assert.ok(resumed.dress({...outfit,dye:15}))
  assert.equal(createProfile().locker.balance,10)
})

test('Invalid live snapshots and invalid placements cannot replace an intact checkpoint or earn credits',t=>{
  const storage=disk(t),p=createProfile()
  const g=checkpoint(p)
  const before=p.exportText(),writes=storage.writes
  const actor=g.actors[15],x=actor.position.x
  actor.position.x=Infinity
  assert.equal(p.save(g),false)
  actor.position.x=x
  eliminateRoyale(g,g.hero)
  const actual=g.placement
  for(const value of [-1,0,2.1,201,NaN,Infinity,'invalid',null]){
    g.placement=value
    assert.equal(p.settle(g),0)
    assert.equal(p.save(g),false)
    assert.equal(p.exportText(),before)
  }
  assert.equal(storage.record,before)
  assert.equal(storage.writes,writes)
  assert.equal(createProfile().status,'saved')
  g.placement=actual
  assert.equal(p.settle(g),reward(g))
  assert.equal(createProfile().stats.matches,1)
})

test('Unreadable disk data survives purchases and settlement until a valid backup is explicitly imported',t=>{
  const broken='{"version":1,"locker":{'
  const storage=disk(t,broken),p=createProfile()
  assert.equal(p.status,'invalid')
  assert.equal(p.durable,false)
  p.configure({lang:'zh-Hant'})
  assert.ok(p.dress(looks[13]))
  p.viewpoint(true)
  const g=checkpoint(p)
  const backup=p.exportText()
  assert.equal(p.importText('{'),false)
  eliminateRoyale(g,g.hero)
  assert.ok(p.settle(g)>0)
  assert.equal(storage.record,broken)
  assert.equal(storage.writes,0)
  assert.ok(p.importText(backup))
  assert.equal(p.status,'saved')
  assert.ok(p.durable)
  assert.equal(storage.record,backup)
  assert.equal(storage.writes,1)
  const copy=createProfile()
  assert.equal(copy.exportText(),backup)
  assert.equal(copy.resume().startingSeed,901)
})

test('A stale second window keeps a portable backup without undoing a newer purchase or match',t=>{
  const storage=disk(t)
  const owner=createProfile(),other=createProfile()
  assert.ok(owner.dress(looks[4]))
  checkpoint(owner)
  const current=storage.record
  other.configure({lang:'zh-Hans'})
  assert.equal(other.status,'memory')
  assert.equal(other.durable,false)
  assert.ok(other.dress(looks[13]))
  checkpoint(other,28)
  assert.equal(storage.record,current)
  const official=createProfile()
  assert.equal(official.locker.balance,290)
  assert.equal(official.resume().startingSeed,901)
  assert.ok(official.importText(other.exportText()))
  assert.equal(official.options.lang,'zh-Hans')
  assert.equal(official.locker.balance,540)
  assert.equal(createProfile().resume().startingSeed,28)
})

test('Importing a backup invalidates old rounds and rewards stop at the wallet limit',t=>{
  disk(t)
  const p=createProfile()
  checkpoint(p)
  const stale=p.resume(),data=JSON.parse(p.exportText())
  data.locker.balance=9999990
  assert.ok(p.importText(JSON.stringify(data)))
  eliminateRoyale(stale,stale.hero)
  assert.equal(p.settle(stale),0)
  assert.equal(p.stats.matches,0)
  const current=p.resume()
  eliminateRoyale(current,current.hero)
  assert.equal(p.settle(current),9)
  assert.equal(createProfile().locker.balance,9999999)
  const second=createGame({mode:'squad'},88)
  assert.ok(skipDrop(second))
  for(const actor of second.actors.slice(0,4))eliminateRoyale(second,actor)
  assert.equal(second.phase,'end')
  assert.equal(second.placement,50)
  assert.equal(p.settle(second),0)
  assert.equal(createProfile().stats.matches,2)
  assert.ok(p.dress({...starter,head:1}))
  assert.equal(p.settle(second),0)
  assert.equal(createProfile().locker.balance,9999909)
})

function legacyProfile(mode,locker){
  const empty={matches:0,wins:0,rounds:0,kills:0,deaths:0,heads:0,best:0,objectives:0,assists:0,damage:0}
  const byMode={
    relay:{...empty,matches:1,wins:1,rounds:6,kills:8,deaths:3,heads:2,best:4,objectives:2,damage:960},
    clash:{...empty,matches:2,wins:1,rounds:2,kills:6,deaths:4,heads:1,best:2,assists:3,damage:710},
    range:{...empty,matches:2,rounds:2,kills:25,heads:9,best:12,damage:2500}
  }
  if(locker)byMode.royale={...empty,matches:1,wins:1,rounds:1,kills:7,deaths:0,heads:3,best:7,damage:720}
  const stats={...empty,byMode,rangeBest:17}
  for(const [kind,row] of Object.entries(byMode))if(kind!=='range'){
    for(const k of Object.keys(empty))stats[k]=k==='best'?Math.max(stats[k],row[k]):stats[k]+row[k]
  }
  const options={mode,arena:'highrise',level:'expert',weapon:'smg'}
  const actors=Array.from({length:mode==='royale'?100:10},(_,id)=>({
    id,position:{x:id-8,y:0,z:11-id},hp:99,bot:{route:[8,2,15]}
  }))
  const data={
    version:1,serial:17,
    options:{...options,lang:'zh-Hant',bindings:{},volume:.42,sensitivity:1.18,fov:84,quality:'ultra'},
    stats,match:{mode,options,actors,startingSeed:309,phase:'live',ticks:330,seed:62}
  }
  if(locker)data.locker=locker
  return data
}

test('A legacy installation retains the original save, career and controls without reusing old coordinates',t=>{
  const bindings=keyMap({}).snapshot()
  delete bindings.KeyM
  delete bindings.KeyV
  Object.assign(bindings,{KeyA:'KeyV',KeyB:'KeyM',KeyR:'KeyP',KeyH:'KeyO'})
  const data=legacyProfile('relay')
  data.options.bindings=bindings
  const original=JSON.stringify(data),storage=disk(t,null,original)
  const upgraded=createProfile(),actions=keyMap(upgraded.options.bindings)
  assert.equal(upgraded.status,'saved')
  assert.equal(upgraded.hasMatch(),false)
  assert.equal(upgraded.resume(),null)
  assert.equal(upgraded.savedOptions,null)
  assert.equal(upgraded.options.mode,'coop')
  assert.equal(upgraded.options.arena,'highrise')
  assert.equal(upgraded.options.lang,'zh-Hant')
  assert.deepEqual(upgraded.locker,freshLocker(upgraded.locker.worn.face))
  assert.deepEqual(upgraded.stats.legacy,{matches:3,wins:2,rounds:8,kills:14,deaths:7,heads:3,best:4,objectives:2,assists:3,damage:1670})
  assert.equal(upgraded.stats.byMode.coop.matches,0)
  assert.equal(upgraded.stats.byMode.royale.matches,0)
  assert.equal(upgraded.stats.kills,14)
  for(const [action,key] of Object.entries(bindings))assert.equal(actions.resolve(key),action)
  for(const action of ['KeyM','KeyV'])assert.equal(actions.resolve(actions.get(action)),action)
  const upgradedData=JSON.parse(storage.record)
  assert.equal(upgradedData.version,2)
  assert.equal(upgradedData.serial,17)
  assert.equal(upgradedData.match,null)
  assert.equal(storage.legacy,original)
  assert.deepEqual(storage.changes,[primaryKey])
  const fresh=createGame(upgraded.options,62)
  assert.notDeepEqual(fresh.hero.position.toArray(),Object.values(data.match.actors[0].position))
  assert.ok(fresh.arena.walkable(fresh.hero.position.x,fresh.hero.position.z))
  fresh.ready()
  for(let i=0;i<120;i++)fresh.step()
  assert.ok(upgraded.save(fresh))
  assert.equal(JSON.parse(storage.record).serial,18)
  const reopened=createProfile()
  assert.deepEqual(reopened.resume(),fresh)
  assert.deepEqual(reopened.stats,upgraded.stats)
  assert.equal(storage.legacy,original)
  assert.deepEqual(storage.changes,[primaryKey,primaryKey])
})

test('Importing a v1 locker preserves outfits and royale wins, separating incompatible mode records',t=>{
  const store=disk(t)
  const p=createProfile()
  assert.ok(p.dress(looks[13]))
  p.lineup(1509);p.viewpoint(true)
  const locker=p.locker
  for(const [mode,target] of [['royale','royale'],['clash','coop'],['range','campaign'],['relay','coop']]){
    const old=legacyProfile(mode,locker)
    old.options.bindings={KeyW:'KeyZ',KeyM:'KeyP'}
    assert.ok(p.importText(JSON.stringify(old)),mode)
    assert.deepEqual(p.locker,locker)
    assert.equal(p.options.mode,target)
    assert.equal(p.resume(),null)
    assert.deepEqual(p.options,{...old.options,mode:target,players:200})
    assert.deepEqual(p.stats.byMode.royale,old.stats.byMode.royale)
    assert.equal(p.stats.legacy.matches,3)
    assert.equal(p.stats.matches,4)
    assert.equal(p.stats.wins,3)
    assert.equal(p.stats.rounds,9)
    assert.equal(p.stats.kills,21)
    assert.equal(p.stats.best,7)
    assert.ok(Object.isFrozen(p.stats.legacy))
    assert.deepEqual(createProfile().locker,locker)
    assert.ok(store.changes.every(k=>k===primaryKey))
  }
})

test('Legacy royale checkpoints at the campus edge migrate both from disk and from a backup',t=>{
  const locker=freshLocker(0)
  delete locker.other
  Object.assign(locker,{balance:860,roll:91827,third:true})
  Object.assign(locker.worn,{head:3,dye:15})
  locker.owned.head|=1<<3
  locker.owned.dye|=1<<15
  const old=legacyProfile('royale',locker)
  old.match.actors[0].position={x:-215.641,y:0,z:210}
  old.match.actors[99].position={x:210,y:80,z:215.641}
  old.options.mode='relay'
  const raw=JSON.stringify(old),storage=disk(t,null,raw)
  function verify(profile){
    const {other,...retained}=profile.locker
    assert.deepEqual(retained,locker)
    assert.ok(other.face>=8)
    assert.equal(profile.options.mode,'coop')
    assert.equal(profile.stats.matches,4)
    assert.deepEqual(profile.stats.byMode.royale,old.stats.byMode.royale)
    assert.equal(profile.hasMatch(),false)
    assert.equal(JSON.parse(profile.exportText()).serial,old.serial)
    assert.equal(storage.legacy,raw)
  }
  const p=createProfile()
  verify(p)
  assert.ok(p.dress(starter))
  assert.ok(p.importText(raw))
  verify(createProfile())
  assert.ok(storage.changes.every(k=>k===primaryKey))
})

test('Legacy coordinate checks reject out-of-bounds actors without replacing the current profile',t=>{
  const storage=disk(t),p=createProfile()
  assert.ok(p.dress(looks[13]))
  const before=p.exportText(),writes=storage.writes
  for(const [mode,axis,value] of [
    ['royale','x',215.642],['royale','z',-217],['royale','y',-.01],['royale','y',81],
    ['royale','x','210'],['royale','z',null],['relay','x',210],['range','z',-210],['clash','x',201]
  ]){
    const old=legacyProfile(mode,freshLocker(0))
    old.match.actors.at(-1).position[axis]=value
    assert.equal(p.importText(JSON.stringify(old)),false)
    assert.equal(p.exportText(),before)
  }
  assert.equal(storage.writes,writes)
})

test('Invalid legacy records cannot displace a current checkpoint or alter an old disk key',t=>{
  const old=legacyProfile('royale',freshLocker())
  const bytes=JSON.stringify(old),store=disk(t,null,bytes),p=createProfile()
  checkpoint(p)
  const saved=p.exportText(),writes=store.writes
  for(const change of [
    d=>d.serial=0,d=>d.version=3,d=>d.stats.wins++,d=>d.stats.byMode.relay.rounds=9,
    d=>d.stats.byMode.range.wins=1,d=>d.stats.rangeBest=26,d=>d.stats.byMode.extra={},
    d=>d.options.mode='other',d=>d.match.actors.pop(),d=>d.match.actors[2].id=0,
    d=>d.match.actors[1].position.z=888,d=>d.match.actors[5].hp=102,
    d=>d.match.mode='clash',d=>d.locker.owned.dye=0,d=>d.locker.balance=-7
  ]){
    const bad=JSON.parse(bytes)
    change(bad)
    assert.equal(p.importText(JSON.stringify(bad)),false,change.toString())
    assert.equal(p.exportText(),saved)
    assert.equal(store.record,saved)
    assert.equal(store.legacy,bytes)
    assert.equal(store.writes,writes)
  }
  assert.ok(createProfile().hasMatch())
  store.record='{"version":2,"match":'
  const invalid=createProfile()
  assert.equal(invalid.status,'invalid')
  assert.equal(invalid.hasMatch(),false)
  assert.equal(store.writes,writes)
  assert.equal(store.legacy,bytes)
  assert.ok(invalid.importText(saved))
  assert.ok(createProfile().hasMatch())
})
