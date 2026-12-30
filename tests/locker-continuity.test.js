import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createProfile} from '../src/profile.js'
import {createGame} from '../src/battle.js'
import {keyMap} from '../src/controls.js'
import {eliminateRoyale} from '../src/royale.js'
import {looks,matchLooks,starter,freshLocker,quote,reward} from '../src/wardrobe.js'

function disk(t,record=null){
  const storage={record,writes:0,getItem(){return this.record},setItem(k,text){this.record=text;this.writes++}}
  for(const [k,value] of Object.entries({localStorage:storage,location:{protocol:'file:'},BAYFRONT_RELEASE:true})){
    const prior=Object.getOwnPropertyDescriptor(globalThis,k)
    Object.defineProperty(globalThis,k,{value,configurable:true})
    t.after(()=>prior?Object.defineProperty(globalThis,k,prior):delete globalThis[k])
  }
  return storage
}
function checkpoint(profile,seed=901){
  const g=createGame({mode:'royale'},seed)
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
  for(let i=0;i<99;i++){
    if(original[i]===updated[i])continue
    assert.ok(gear(original[i])===gear(looks[51])||gear(updated[i])===gear(starter))
  }
  assert.ok(next.dress(starter))
  assert.deepEqual(roster(createProfile()),original)
  for(const seed of [1,3,79,2135,4294967295]){
    const initial=matchLooks(seed)
    for(const look of looks){
      const line=matchLooks(seed,look)
      assert.equal(new Set(line.map(gear)).size,100)
      assert.ok(line.slice(0,99).filter((item,i)=>item!==initial[i]).length<=2)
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
    for(const actor of round.actors.slice(1,13))eliminateRoyale(round,actor)
    eliminateRoyale(round,round.hero)
  }
  assert.equal(a.placement,88)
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
  for(const value of [-1,0,2.1,101,NaN,Infinity,'invalid',null]){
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
  const second=createGame({mode:'clash'},88)
  second.finish(0,'limit')
  assert.equal(p.settle(second),0)
  assert.equal(createProfile().stats.matches,2)
  assert.ok(p.dress({...starter,head:1}))
  assert.equal(p.settle(second),0)
  assert.equal(createProfile().locker.balance,9999909)
})

test('Legacy full key maps, previous scores and paused games survive the new actions and wardrobe',t=>{
  const storage=disk(t)
  const p=createProfile()
  const prior=createGame({mode:'clash'},3)
  prior.finish(0,'limit')
  assert.ok(p.finish(prior))
  const old=createGame({mode:'relay',arena:'highrise'},62)
  old.ready()
  for(let i=0;i<330;i++)old.step()
  assert.ok(p.save(old))
  const data=JSON.parse(p.exportText())
  delete data.locker
  delete data.stats.byMode.royale
  const bindings=keyMap({}).snapshot()
  delete bindings.KeyM
  delete bindings.KeyV
  Object.assign(bindings,{KeyA:'KeyV',KeyB:'KeyM',KeyR:'KeyP',KeyH:'KeyO'})
  data.options.bindings=bindings
  storage.record=JSON.stringify(data)
  const upgraded=createProfile(),actions=keyMap(upgraded.options.bindings)
  assert.equal(upgraded.status,'saved')
  assert.deepEqual(upgraded.locker,freshLocker())
  assert.equal(upgraded.stats.byMode.clash.wins,1)
  assert.equal(upgraded.stats.byMode.royale.matches,0)
  for(const [action,key] of Object.entries(bindings))assert.equal(actions.resolve(key),action)
  for(const action of ['KeyM','KeyV'])assert.equal(actions.resolve(actions.get(action)),action)
  const resume=upgraded.resume()
  assert.deepEqual(resume.hero.position,old.hero.position)
  assert.equal(resume.seed,old.seed)
  assert.equal(resume.ticks,old.ticks)
  assert.ok(resume.actors.every(a=>a.bot.route.length===0))
  for(let i=0;i<120;i++)resume.step()
  assert.ok(upgraded.save(resume))
  assert.deepEqual(createProfile().resume(),resume)
})
