import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,modes} from '../src/battle.js'
import {divinities} from '../src/divinity.js'
import {createProfile} from '../src/profile.js'
import {skipDrop} from '../src/drop.js'
import {captureRoyale,restoreRoyale,validRoyale} from '../src/royale-save.js'

function offline(t){
  const files=new Map()
  const store={getItem:k=>files.get(k)??null,setItem:(k,v)=>files.set(k,v)}
  for(const [key,value] of Object.entries({POLYU_RELEASE:true,location:{protocol:'file:'},localStorage:store})){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value})
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  }
  return createProfile()
}
function live(mode,divinity){
  const game=createGame({mode,divinity,players:100},49)
  game.ready()
  skipDrop(game)
  game.drain()
  const a=game.hero
  a.position.set(0,108,0)
  a.flying=true;a.grounded=false
  a.pitch=.1;a.yaw=0
  game.step({fire:true,ascend:true})
  return game
}

test('A v1.5.1 save, ordinary locker and original match can be restored after choosing a god',t=>{
  const p=offline(t)
  const g=createGame({mode:'coop'},71)
  assert.ok(p.save(g))
  const old=p.exportText(),locker=structuredClone(p.locker)
  assert.ok(!old.includes('divinity'))
  p.configure({divinity:'Claude'})
  assert.equal(p.options.divinity,'Claude')
  assert.deepEqual(p.locker,locker)
  assert.ok(!p.resume().hero.divinity)
  p.configure({divinity:'Gemini'})
  assert.equal(p.options.divinity,'Gemini')
  p.configure({divinity:'gemini'})
  assert.equal(p.options.divinity,'Gemini')
  p.configure({divinity:''})
  assert.ok(!Object.hasOwn(p.options,'divinity'))
  assert.ok(p.importText(old))
  assert.deepEqual(p.resume().hero,g.hero)
})

test('All modes restore a cast, hover and damage precisely and continue with the same subsequent simulation',t=>{
  const p=offline(t)
  for(const mode of modes)for(const divinity of divinities){
    p.configure({mode,divinity})
    const g=live(mode,divinity)
    const rival=g.actors[g.squadSize]
    rival.fired++
    g.hit(rival,g.hero,198,'head')
    if(g.mode==='relay'){
      rival.fired++
      g.hit(rival,g.hero,198,'head')
      assert.equal(g.hero.attackers[rival.id],396)
    }
    if(divinity==='Gemini')assert.ok(g.hero.meteor)
    if(divinity==='GPT')assert.ok(g.hero.channel>0)
    assert.ok(p.save(g),mode+' '+divinity)
    const exported=p.exportText()
    const read=createProfile()
    assert.ok(read.importText(exported))
    assert.equal(read.options.divinity,divinity)
    assert.deepEqual(read.savedOptions,g.options)
    const copy=read.resume()
    assert.deepEqual(copy.hero,g.hero)
    assert.deepEqual(copy.events,g.events)
    for(let n=0;n<245;n++){
      const input={x:1,fire:n<144,boost:n>=160,crouch:n<45}
      copy.step(input);g.step(input)
      if(n%30===0){
        assert.deepEqual(copy.drain(),g.drain())
        assert.deepEqual(copy.hero,g.hero)
      }
    }
    assert.deepEqual(copy.actors,g.actors)
    assert.equal(copy.hero.meteor,null)
    assert.ok(read.save(copy))
  }
})

test('Malformed class, movement, projectile, event or health data cannot replace a valid campaign or campus save',t=>{
  const p=offline(t)
  for(const mode of ['campaign','squad']){
    const g=live(mode,'Gemini')
    assert.ok(p.save(g))
    const saved=p.exportText()
    for(const change of [
      m=>m.options.divinity='GPT',
      m=>m.actors[1].divinity='GPT',
      m=>m.actors[0].hp=2001,
      m=>m.actors[0].shield=1,
      m=>m.actors[0].position.y=146,
      m=>m.actors[0].flying='true',
      m=>m.actors[0].grounded=true,
      m=>m.actors[0].moveX=18,
      m=>m.actors[0].cooldown=4,
      m=>m.actors[0].channel=1,
      m=>m.actors[0].jumpWindow=.5,
      m=>m.actors[0].meteor.dir.x=3,
      m=>m.actors[0].meteor.travel=180,
      m=>m.actors[0].meteor.length=1,
      m=>m.actors[0].meteor.place=245,
      m=>m.actors[0].meteor.start.z=-500,
      m=>m.actors[0].meteor.extra=true,
      m=>m.events.find(e=>e.kind==='divine').divinity='Claude',
      m=>m.events.find(e=>e.kind==='divine').duration=2,
      m=>m.events.find(e=>e.kind==='divine').point.y=600,
      m=>m.events.find(e=>e.kind==='divine').inside=true,
      m=>m.events.find(e=>e.kind==='divine').inside=1,
      m=>m.events.find(e=>e.kind==='divine').place=255,
      m=>delete m.events.find(e=>e.kind==='divine').place,
      m=>m.events.find(e=>e.kind==='hit').target=1
    ]){
      const data=JSON.parse(saved)
      if(!data.match.events.some(e=>e.kind==='hit'))data.match.events.push({kind:'hit',id:g.squadSize,t:0,target:0,head:true,amount:198})
      change(data.match)
      assert.equal(p.importText(JSON.stringify(data)),false,mode+' '+String(change))
      assert.equal(p.exportText(),saved)
    }
  }
})

test('Drop saves cannot grant flight, spells or an alternate class before the selected player lands',()=>{
  const g=createGame({mode:'squad',divinity:'GPT'},332)
  const original=captureRoyale(g)
  assert.ok(original)
  assert.deepEqual(restoreRoyale(original),g)
  for(const edit of [{cooldown:1},{flying:true},{jumpWindow:.1},{divinity:'Gemini'},{channel:.2}]){
    const modified=structuredClone(original)
    Object.assign(modified.actors[0],edit)
    assert.ok(!validRoyale(modified))
  }
})
