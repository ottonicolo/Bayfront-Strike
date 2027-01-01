import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {starter} from '../src/wardrobe.js'
import {createParty} from '../src/party-link.js'
import {createSession} from '../src/session.js'
import {createGame} from '../src/battle.js'
import {matchFrame,readFrame,swap} from '../src/match-wire.js'
import {grantDivinity} from '../src/divinity.js'
import {skipDrop} from '../src/drop.js'

const names=['GPT','Gemini','Claude',undefined]
const members=names.map((divinity,id)=>({id,name:'Player'+id,look:{...starter},divinity,online:true}))
const options=mode=>({mode,level:'normal',arena:'canopy'})
const flush=()=>new Promise(resolve=>setImmediate(resolve))

function network(){
  const peers=new Map()
  const factory=id=>{
    const p=Object.assign(new EventEmitter(),{id,open:true,destroy(){peers.delete(id)}})
    peers.set(id,p)
    p.connect=(to,config)=>{
      const channel=peer=>Object.assign(new EventEmitter(),config,{peer,open:true,close(){this.open=false}})
      const a=channel(to),b=channel(id)
      a.send=data=>queueMicrotask(()=>b.emit('data',structuredClone(data)))
      b.send=data=>queueMicrotask(()=>a.emit('data',structuredClone(data)))
      peers.get(to).emit('connection',b)
      return a
    }
    return p
  }
  return ()=>createParty({peerFactory:factory})
}
function room(mode){
  const settings=options(mode)
  const sessions=members.map(({id:self})=>createSession({
    send(packet,to){
      if(self)assert.ok(sessions[0].data(packet,self))
      else for(let j=1;j<4;j++)if(to===null||to===j)assert.ok(sessions[j].data(packet,0))
      return true
    }
  },{self,settings,members},43))
  for(const s of sessions)s.start()
  sessions[0].step()
  return sessions
}

test('Room requests and roster updates retain each player’s chosen divinity independent of clothing',async()=>{
  const connect=network(),host=connect(),guests=[]
  assert.ok(!host.host({...members[0],divinity:'gpt'},options('coop')))
  assert.ok(host.host(members[0],options('coop')))
  for(const profile of members.slice(1)){
    const guest=connect()
    guests.push(guest)
    assert.ok(guest.join(host.state.room,profile))
    await flush()
    assert.equal(host.state.requests[0].divinity,profile.divinity)
    assert.ok(host.approve(host.state.requests[0].id))
    await flush()
    assert.ok(guest.ready(true))
    await flush()
  }
  assert.ok(host.start({seed:77}))
  await flush()
  for(const p of [host,...guests]){
    assert.equal(p.state.phase,'playing')
    assert.deepEqual(p.state.members.map(m=>m.divinity),names)
    assert.ok(!Object.hasOwn(p.state.settings,'divinity'))
    assert.ok(p.state.members.every(m=>Object.isFrozen(m)&&Object.isFrozen(m.look)))
    for(const m of p.state.members)assert.deepEqual(m.look,starter)
  }
  host.leave()
  await flush()
})

test('A mixed squad agrees on flight, independent attacks and health, including guest prediction and the host’s authoritative timers',()=>{
  for(const mode of ['squad','coop']){
    const sessions=room(mode),host=sessions[0],game=host.game,seen=sessions.map(()=>new Set())
    game.ready()
    skipDrop(game)
    for(let j=0;j<3;j++){
      const a=game.actors[j]
      a.hp-=123+j
      a.yaw=0
      a.pitch=-1.3
    }
    for(let n=0;n<192;n++){
      for(const [j,s] of sessions.entries()){
        s.step({ascend:n<90,jump:n===12||n===27,fire:n>=95&&n<165})
        for(const e of s.game.drain())if(e.kind==='divine')seen[j].add(e.divinity)
      }
    }
    for(const [j,s] of sessions.entries()){
      assert.equal(s.game.options.divinity,names[j])
      assert.deepEqual([...seen[j]].sort(),names.slice(0,3).sort())
      for(let k=0;k<4;k++){
        const from=game.actors[k],to=s.game.actors[swap(k,j)]
        assert.equal(to.divinity,names[k])
        assert.equal(to.hp,from.hp)
        if(k===3)continue
        assert.ok(to.flying&&!to.grounded)
        assert.ok(Math.abs(to.cooldown-from.cooldown)<.07)
        assert.equal(to.fired,from.fired)
        assert.ok(to.position.distanceTo(from.position)<.25)
      }
      assert.ok(s.game.actors.slice(4).every(a=>!a.divinity))
    }
    assert.ok(!host.data([2,'select','pistol'],1))
    assert.ok(!host.data([2,'reload',''],2))
    assert.ok(!host.data([1,0,0,0,0,128,null,null],3))
    const prior=game.actors[1].hp
    host.roster({members:members.map(m=>({...m,online:m.id!==1}))})
    assert.ok(!host.data([1,0,0,0,0,128,null,null],1))
    host.roster({members})
    assert.equal(game.actors[1].hp,prior)
    assert.equal(game.actors[1].divinity,'Gemini')
    for(const j of [0,2,3])sessions[j].roster({members:members.filter(m=>m.id!==1)})
    assert.ok(!game.actors[1].divinity&&!game.actors[1].flying)
    assert.ok(game.actors[1].hp<=100)
  }
})

test('The ordinary v1.5.1 frame remains usable and a full 200-player drop carries all four selected gods in the room limit',()=>{
  const g=createGame({mode:'squad'},147)
  const old=matchFrame(g,[])
  assert.equal(old[0],7)
  assert.ok(readFrame(old,'squad',1))
  for(let i=0;i<4;i++)grantDivinity(g.actors[i],names[i]||'GPT')
  const p=g.hero.position
  const shots=Array.from({length:200},()=>({id:199,kind:'shot',weapon:'rifle',start:p,point:p}))
  const bytes=matchFrame(g,shots)
  assert.equal(bytes[0],8)
  assert.ok(bytes.length<16384)
  for(let self=1;self<4;self++){
    const data=readFrame(bytes,'squad',self)
    assert.equal(data.events.length,150)
    assert.equal(data.actors[0].divinity,names[self]||'GPT')
    assert.ok(data.actors.slice(0,4).every(a=>a.hp===2000))
    assert.ok(data.actors.slice(4).every(a=>a.hp===100&&!a.divinity))
  }
  g.hero.hp=2001
  assert.equal(readFrame(matchFrame(g,[]),'squad',2),null)
  g.hero.hp=2000;g.hero.flying=true
  assert.equal(readFrame(matchFrame(g,[]),'squad',1),null)
  g.hero.flying=false;g.actors[1].channel=.2
  assert.equal(readFrame(matchFrame(g,[]),'squad',3),null)
})

test('A beam fired high into the sky retains its endpoints beyond the old signed centimetre limit',()=>{
  const g=createGame({mode:'coop',divinity:'GPT'},400)
  g.ready();g.drain()
  const a=g.hero
  a.position.set(0,145,0);a.pitch=1.5
  a.flying=true;a.grounded=false
  assert.ok(g.fire(a))
  const frame=readFrame(matchFrame(g,g.events),'coop',1)
  const e=frame.events[0]
  assert.equal(e.id,1)
  assert.equal(e.divinity,'GPT')
  assert.ok(e.point.y>390)
  assert.ok(e.point.distanceTo(g.events[0].point)<.02)
  assert.equal(frame.actors[1].hp,2000)
  assert.equal(frame.actors[1].channel,1.2)
})

test('Rejoining after launch restores a moving meteor without replaying its cast or applying speculative damage',()=>{
  const sessions=room('coop'),host=sessions[0],guest=sessions[1]
  const g=host.game,a=g.actors[1]
  g.ready()
  a.position.set(0,134,0)
  a.flying=true;a.grounded=false
  a.pitch=1.1
  assert.ok(g.fire(a))
  for(let n=0;n<12;n++)host.step()
  assert.ok(a.meteor)
  guest.game.drain()
  guest.game.hero.meteor=null
  assert.ok(host.data([0],1))
  const m=guest.game.hero.meteor
  assert.ok(m)
  assert.ok(!guest.game.events.some(e=>e.kind==='divine'))
  assert.ok(m.start.distanceTo(a.meteor.start)<.02)
  assert.ok(m.dir.distanceTo(a.meteor.dir)<.001)
  assert.ok(Math.abs(m.travel-a.meteor.travel)<.01)
  const before=m.travel,damage=guest.game.hero.damage
  guest.step()
  assert.ok(m.travel>before)
  assert.equal(guest.game.hero.damage,damage)
})

test('A paired flight command survives grouped deliveries and a delayed second packet',()=>{
  for(const gap of [0,1,42]){
    const [host,guest]=room('coop')
    host.game.ready()
    for(let i=0;i<10;i++){host.step();guest.step()}
    const actor=host.game.actors[1]
    guest.step({jump:true,flightTap:1})
    for(let n=0;n<gap;n++){
      host.step()
      guest.step()
    }
    guest.step({jump:true,flightTap:2,ascend:true})
    for(let n=0;n<10;n++){
      host.step()
      guest.step({ascend:true})
    }
    assert.ok(actor.flying)
    assert.ok(guest.game.hero.flying)
    for(const bad of [256,512,768,769])assert.ok(!host.data([1,0,0,0,0,bad,null,null],1))
    assert.ok(!host.data([1,0,0,0,0,257,null,null],3))
    guest.step({jump:true,flightTap:1})
    guest.step({jump:true,flightTap:2})
    for(let n=0;n<12;n++){
      host.step()
      guest.step()
    }
    assert.ok(!actor.flying&&!guest.game.hero.flying)
  }
})
