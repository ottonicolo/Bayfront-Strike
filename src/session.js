import {building} from './places.js'
import {createGame} from './battle.js'
import {refreshZone} from './royale.js'
import {loadout,angular,service} from './ordnance.js'
import {matchFrame,readFrame,swap} from './match-wire.js'
import {grantDivinity,powers} from './divinity.js'
import {releaseDivinity} from './divine-flight.js'

const dt=1/120
const verbs=['jump','trigger','fire','crouch','boost','use','aim','ascend']
const finite=(x,n)=>Number.isFinite(x)&&Math.abs(x)<=n
const valid=(x,n)=>Number.isInteger(x)&&x>=0&&x<n
const sendRate=6
function remote(){
  return {input:{},held:false,pin:null,timeout:0,cost:0,ready:false}
}
function control(slot,actor,game,packet){
  if(!Array.isArray(packet)||packet.length>8||!slot||!slot.connected)return false
  const [id,yaw,pitch,x,z,flags,mx,mz]=packet
  if(id===0&&packet.length===1){slot.ready=true;return true}
  if(!slot.ready||game.phase==='end'||++slot.cost>80)return false
  if(id===1&&packet.length===8){
    const mark=mx!==null||mz!==null
    if(!finite(yaw,3.15)||!finite(pitch,1.5)||!finite(x,1)||!finite(z,1)||!valid(flags,actor.divinity?768:128)||flags>=256&&!(flags&1)||
       mark&&(!finite(mx,game.arena.width)||!finite(mz,game.arena.depth)))return false
    slot.timeout=0
    const p=slot.input
    p.x=x;p.z=z
    if(flags&32&&!p.use)p.pendingUse=true
    if(flags&1&&actor.divinity&&(!actor.drop||actor.drop.stage==='landed')){
      if(p.jump){
        p.nextJump=true
        p.nextTap=flags>>8
      }else p.flightTap=flags>>8
    }
    for(let i=0;i<verbs.length;i++){
      if(i<2&&p[verbs[i]])continue
      p[verbs[i]]=!!(flags&(1<<i))
    }
    if(p.trigger)p.fire=true
    if(actor.alive){actor.yaw=yaw;actor.pitch=pitch}
    if(mark!==!!slot.pin||mark&&(mx!==slot.pin.x||mz!==slot.pin.z)){
      slot.pin=mark?{id:actor.id,x:mx,z:mz}:null
      game.pings=Array.from(game.remotes.values(),r=>r.pin).filter(Boolean)
    }
    return true
  }
  if(id!==2||packet.length!==3||!actor.alive)return false
  if(yaw==='ready'&&game.phase==='prepare'){game.ready();return true}
  if(yaw==='reload')return game.reload(actor)
  if(yaw==='select'&&loadout.includes(pitch))return game.select(pitch,actor)
  if(yaw==='buy'&&(loadout.includes(pitch)||pitch==='shield'))return game.buy(pitch,actor)
  return false
}
function install(game,frame,targets,reset){
  const {actors,events,state,loot,pings,zone}=frame
  const next=state.round!==game.round
  if(next||state.chapter!==game.chapter&&game.mode==='relay')game.setChapter(state.chapter)
  if(actors.some(a=>a.place&&!building(game.arena,a.place)))return
  const first=next||reset
  Object.assign(game,state)
  if(zone){
    game.loot=loot
    refreshZone(game,zone.stage,zone.start)
  }
  game.pings=pings
  if(next){game.watching=0;game.events.length=0}
  for(let j=0;j<actors.length;j++){
    const a=game.actors[j],s=actors[j],pos=a.position
    const moved=a.place!==s.place||a.inside!==s.inside
    const snap=moved||first||a.drop?.stage!==s.drop?.stage||!a.alive||!s.alive||pos.distanceToSquared(s.position)>9
    const yaw=a.yaw,pitch=a.pitch,prevWeapon=a.weapon
    const aim=!moved&&s.alive&&a.alive&&!first&&!(a.drop?.stage&&a.drop.stage!=='landed'&&s.drop?.stage==='landed')&&game.phase!=='between'&&game.phase!=='end'
    targets[j]={position:s.position,yaw:s.yaw,pitch:s.pitch}
    if(snap)pos.copy(s.position)
    s.position=pos
    Object.assign(a,s)
    if(!j&&aim){
      a.yaw=yaw;a.pitch=pitch
      if(prevWeapon!==s.weapon)a.draw=0
    }else if(!snap){
      a.yaw=yaw;a.pitch=pitch
    }
  }
  if(game.hero.alive)game.watching=0
  if(!game.view.alive&&game.view.death>.82)game.spectate()
  for(const event of events)if(game.events.length<180)game.events.push(event)
}
function predict(game,input,targets,age){
  const a=game.hero
  if(a.alive&&game.phase==='live'&&(!a.drop||a.drop.stage==='landed')){
    service(a,dt)
    game.control(a,dt,input,game,true)
    game.move(a,dt)
  }
  for(let i=0;i<game.actors.length;i++){
    const q=game.actors[i],t=targets[i]
    if(q.meteor)q.meteor.travel=Math.min(q.meteor.length,q.meteor.travel+powers.Gemini.speed*dt)
    if(!q.alive||!t)continue
    const p=q.position,w=t.position,lead=Math.min(.08,age*dt)
    const k=i?.23:.13
    const ox=p.x,oz=p.z
    p.x+=(w.x+q.moveX*lead-p.x)*k
    p.z+=(w.z+q.moveZ*lead-p.z)*k
    p.y+=(w.y+q.vy*lead-p.y)*k
    if(!q.drop||q.drop.stage==='landed'){
      game.separate(q,ox,oz)
    }else{
      p.y=Math.max(q.drop.y,p.y)
      q.drop.elapsed+=dt
    }
    if(i){
      q.yaw+=angular(t.yaw-q.yaw)*.28
      q.pitch+=(t.pitch-q.pitch)*.28
      q.fire+=dt
    }
  }
}

export function createSession(link,state,seed){
  const {self,settings}=state
  const game=createGame({...settings,divinity:state.members.find(m=>m.id===self)?.divinity},seed)
  game.online=true
  game.outfits={}
  let loaded=false,started=false,closed=false,age=0,elapsed=0,flags=0
  let lastPin=game.waypoint,lastRound=game.round
  const pending=[],targets=[]
  let lastSequence=-1,lastSend=-1,lastWorld=-sendRate
  if(self)game.command=(name,arg='')=>link.send([2,name,arg],0,true)
  function roster({members}){
    const seats=new Set()
    for(const member of members){
      const j=swap(member.id,self)
      const actor=game.actors[j]
      if(!actor)continue
      actor.name=member.name
      if(member.divinity&&member.divinity!==actor.divinity)grantDivinity(actor,member.divinity)
      game.outfits[j]=member.look
      seats.add(j)
      if(self||!j)continue
      let slot=game.remotes.get(j)
      if(!slot){slot=remote();game.remotes.set(j,slot)}
      const restored=slot.connected===false&&member.online
      slot.connected=member.online
      if(!slot.connected){slot.input={};slot.held=false;slot.timeout=slot.cost=0}
      else if(restored&&started&&slot.ready)resync(j)
    }
    for(let j=1;j<4;j++){
      if(seats.has(j))continue
      game.actors[j].name=game.names[swap(j,self)]
      if(game.actors[j].divinity){
        releaseDivinity(game.arena,game.actors[j])
        for(let k=pending.length-1;k>=0;k--)if(pending[k].kind==='divine'&&pending[k].id===j)pending.splice(k,1)
      }
      delete game.outfits[j]
      if(game.remotes.delete(j))game.pings=game.pings.filter(p=>p.id!==j)
    }
  }
  roster(state)
  function resync(to){
    link.send(matchFrame(game,[]),to,true)
  }
  function broadcast(critical=false){
    if(!game.remotes.size){pending.length=0;return}
    if(link.send(matchFrame(game,pending),null,critical))pending.length=0
  }
  function data(packet,from){
    if(closed)return false
    if(!self){
      const slot=game.remotes.get(from)
      if(!slot||!control(slot,game.actors[from],game,packet))return false
      if(packet[0]===0&&started)resync(from)
      return true
    }
    if(from!==0||!loaded)return false
    const frame=readFrame(packet,settings.mode,self,settings.players)
    if(!frame||frame.state.ticks<lastSequence)return false
    for(let j=0;j<4;j++)if(frame.actors[j].divinity!==game.actors[j].divinity)return false
    install(game,frame,targets,!started)
    lastSequence=frame.state.ticks
    started=true
    age=0
    return true
  }
  function start(){
    loaded=true
    if(self)link.send([0],0,true)
    else if(!game.remotes.size)started=true
  }
  function step(input={},last=true){
    if(!loaded||closed||game.phase==='end')return
    elapsed++
    if(!started){
      if(self){
        if(elapsed%60===0)link.send([0],0,true)
        return
      }
      if(elapsed<120*20&&Array.from(game.remotes.values()).some(s=>s.connected&&!s.ready))return
      started=true
      broadcast(true)
    }
    if(self){
      age++
      if(game.drop&&age<=9)game.drop.time+=dt
      if(age>120&&age%60===0)link.send([0],0,true)
      if(age>60)return
      const hero=game.hero,mark=game.waypoint
      let bits=0
      for(let j=0;j<verbs.length;j++)if(input[verbs[j]])bits|=1<<j
      if(!hero.divinity)bits&=127
      else if(input.jump&&input.flightTap)bits|=input.flightTap<<8
      const fresh=!!(bits&3)||bits!==flags||mark!==lastPin
      if(fresh||last&&elapsed-lastSend>=4){
        const packet=[1,angular(hero.yaw),hero.pitch,input.x||0,input.z||0,bits,mark?.x??null,mark?.z??null]
        if(link.send(packet,0,fresh)){lastSend=elapsed;flags=bits;lastPin=mark}
      }
      predict(game,input,targets,age)
      return
    }
    for(const slot of game.remotes.values()){
      if(++slot.timeout===60){slot.input={};slot.held=false}
      if(elapsed%120===0)slot.cost=0
    }
    const first=game.events.length
    game.step(input)
    for(let j=first;j<game.events.length;j++)pending.push(game.events[j])
    if(pending.length>300)pending.splice(0,pending.length-300)
    if(game.round!==lastRound){
      for(const s of game.remotes.values())s.pin=null
      lastRound=game.round
      pending.length=0
    }
    const end=game.phase==='end'
    if(end||last&&game.ticks-lastWorld>=sendRate){broadcast(end);lastWorld=game.ticks}
  }
  return {game,data,step,start,roster,close(){closed=true},get waiting(){return !started},get stale(){return self!==0&&age>120}}
}
