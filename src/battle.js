import {fallDamage,gravity,jumpSpeed} from './terrain.js'
import {resolvePlace,limitJump,sameSpace} from './storeys.js'
import {getArena,arenas,clamp,radius} from './arena.js'
import {body,gear,loadout,mains,chamber,reload,equip,supply,service,look,eye,lerp,ease,trace,damage,deviation} from './ordnance.js'
import {think,levels} from './squad.js'
import {royaleRules,startRoyale,stepRoyale,eliminateRoyale,evaluateRoyale,audible} from './royale.js'

import {isRoyale,lobbyModes,validPlayers} from './lobby-menu.js'
import {callSigns} from './roster.js'
import {validDivinity,grantDivinity,toggleFlight,endFlight,flightSpeed} from './divinity.js'
import {castDivinity,advanceMeteors} from './divine-combat.js'
import {flightSurface} from './divine-flight.js'

export const modes=lobbyModes
export const normalMatch={arena:'canopy',mode:'royale',level:'normal',weapon:'rifle'}
export const rules={relay:Object.freeze({goal:13,rounds:24,half:12,buy:15,time:115,upload:40,interval:5}),royale:royaleRules}
export const chapterOf=state=>Math.floor((state.round-1)%rules.relay.half/(rules.relay.half/arenas.length))
export const chapterArea=(options,index)=>arenas[(arenas.indexOf(options.arena)+index)%arenas.length]
export const partySize=mode=>mode==='squad'||mode==='coop'?4:1
export const castSize=(mode,index,players=royaleRules.players)=>isRoyale(mode)?players:mode==='coop'?Math.min(9,8+index):3+index
const TAU=2*Math.PI
export function checkChoice(options){
  return options&&(options.divinity===undefined||options.divinity===''||validDivinity(options.divinity))&&
    (options.players===undefined||validPlayers(options.players))&&arenas.includes(options.arena)&&modes.includes(options.mode)&&levels.includes(options.level)&&mains.includes(options.weapon)
}
export const duration=game=>game.linked>=0?3.12:2.07
export function openingYaw(arena,p,yaw){
  const origin={x:p.x,y:p.y+1.56,z:p.z}
  const path=angle=>arena.wallDistance(origin,look(angle,0),22)
  if(path(yaw)>=9)return yaw
  let best=yaw,score=-Infinity
  for(let i=-15;i<=15;i++){
    const a=yaw+i*Math.PI/36
    const view=path(a)+.35*(path(a-.22)+path(a+.22))
    const lane=arena.clear(p.x,p.z,p.x-Math.sin(a)*5,p.z-Math.cos(a)*5,.39)?9:0
    const value=view+lane-Math.abs(i)*.89
    if(value>score){best=a;score=value}
  }
  return best
}
export function createGame(options={},seed=Math.floor(Math.random()*4294967295)){
  return new Battle({...normalMatch,...options},seed)
}
export class Battle {
  constructor(options,seed){
    if(!checkChoice(options))throw Error('Invalid match')
    const {arena,mode,level,weapon}=options
    this.options={arena,mode,level,weapon}
    if(options.divinity)this.options.divinity=options.divinity
    this.mode=isRoyale(mode)?'royale':'relay'
    if(this.mode==='royale'&&options.players!==undefined)this.options.players=options.players
    this.level=level
    this.seed=seed>>>0||1703068
    this.startingSeed=this.seed
    this.names=callSigns(this.seed)
    this.ticks=0;this.time=0;this.auto=false
    this.round=0;this.score=[0,0];this.winner=-1
    this.squadSize=partySize(mode)
    this.remotes=new Map()
    this.online=false
    this.waypoint=null;this.pings=[]
    this.actors=Array.from({length:castSize(mode,0,options.players)},(_,i)=>body(i,this.mode==='royale'?Math.floor(i/this.squadSize):Number(i>=this.squadSize),this.names[i]))
    this.hero=this.actors[0]
    if(options.divinity)grantDivinity(this.hero,options.divinity)
    this.events=[]
    this.held=false
    this.attack=0
    this.watching=0
    this.roundLoss=[0,0]
    if(this.mode==='royale'){
      this.arena=getArena('campus')
      startRoyale(this)
    }
    else this.roundStart()
  }
  random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
    return this.seed/4294967296
  }
  send(kind,actor,extra={}){
    if(!this.online&&this.mode==='royale'&&actor?.id&&extra.target!==0&&!audible(this.hero,actor,kind))return
    if(this.events.length>=150)this.events.shift()
    this.events.push({kind,id:actor?.id??0,t:this.time,...extra})
  }
  drain(){return this.events.splice(0)}
  spawn(a){
    if(this.mode==='royale')return
    const {id,team}=a
    const index=team?id-this.squadSize:id
    const spot=this.arena.spawns[team^this.attack][index]
    const at=a.position
    at.set(spot[0],this.arena.elevation(...spot),spot[1])
    const pilot=id===0
    const start=this.round===1||this.round===rules.relay.half+1
    const bonus=start?2900:this.winner===team?2550:1750+Math.min(3,this.roundLoss[team])*240
    const credits=Math.min(8000,(start?0:a.credits)+bonus)
    const desired=pilot?this.options.weapon:mains[Math.floor(this.random()*mains.length)]
    const primary=gear[desired].price<=credits?desired:credits>=1100?'smg':'pistol'
    const price=gear[primary].price
    const shield=credits-price>=550?45:0
    const kit=body(id,team,a.name)
    const [tx,tz]=this.arena.goals[pilot?0:(index%2)^this.route]
    const facing=Math.atan2(at.x-tx,at.z-tz)
    Object.assign(a,{
      alive:true,place:0,inside:false,useHeld:false,hp:100,shield,credits:credits-price-(shield?550:0),
      yaw:team===0?openingYaw(this.arena,at,facing):facing,pitch:0,speed:0,crouch:0,grounded:true,sprint:false,moveX:0,moveZ:0,vy:0,
      fire:10,hit:10,death:10,respawn:0,grace:0,weapon:primary,primary,ammo:supply(),
      reload:0,draw:1,bloom:0,shots:0,ads:0,punch:0,sway:0,progress:0,interact:-1,attackers:kit.attackers,streak:0,step:0,spotted:0,bot:kit.bot
    })
    a.bot.lane=(index%2)^this.route
    a.bot.scan=this.random()*.14
    if(a.divinity)grantDivinity(a,a.divinity)
    if(pilot)this.watching=0
  }
  setChapter(index){
    this.chapter=index
    this.arena=getArena(chapterArea(this.options,index))
    this.waypoint=null;this.pings=[]
    const count=castSize(this.options.mode,index)
    while(this.actors.length<count){
      const id=this.actors.length
      this.actors.push(body(id,1,this.names[id]))
    }
    this.actors.length=count
  }
  roundStart(){
    if(this.mode==='royale')return
    this.round++
    this.setChapter(chapterOf(this))
    this.attack=Number(this.round>rules.relay.half)
    if(this.round===rules.relay.half+1)this.roundLoss=[0,0]
    this.route=this.random()<.5?0:1
    this.phase='prepare'
    this.remaining=rules.relay.buy
    this.linked=-1;this.linker=-1;this.reason='';this.overtime=false
    this.held=false
    this.watching=0
    for(const a of this.actors)this.spawn(a)
    for(const remote of this.remotes.values())remote.held=false
    this.winner=-1
    this.send(this.phase==='prepare'?'prepare':'start',null,{round:this.round})
  }
  ready(){
    if(this.phase!=='prepare')return
    if(this.command){this.command('ready');return}
    this.phase='live';this.remaining=rules[this.mode].time
    this.send('start',this.hero)
  }
  value(){
    const a=this.hero
    return a.credits+gear[a.primary].price+(a.shield?550:0)
  }
  buy(k,a=this.hero){
    if(a.divinity||this.phase!=='prepare')return false
    if(this.command)this.command('buy',k)
    if(k==='shield'){
      if(a.shield){a.credits+=550;a.shield=0}
      else if(a.credits>=550){a.credits-=550;a.shield=45}
      else return false
    }else if(loadout.includes(k)){
      const rest=gear[a.primary].price+a.credits-gear[k].price
      if(rest<0)return false
      a.credits=rest;a.primary=k;a.weapon=k;a.draw=0
      if(!a.id&&k!=='pistol')this.options.weapon=k
    }else return false
    this.send('buy',a)
    return true
  }
  select(k,a=this.hero){
    if(a.divinity||!a.alive||a.drop&&a.drop.stage!=='landed'||!['prepare','live'].includes(this.phase))return false
    if(this.command)this.command('select',k)
    if(this.mode!=='relay'&&mains.includes(k)){
      a.primary=k
      if(!a.id)this.options.weapon=k
    }
    if(!equip(a,k))return false
    const control=this.remotes.get(a.id)||this
    control.held=false
    this.send('draw',a)
    return true
  }
  reload(a=this.hero){
    if(this.phase!=='live'||a.drop&&a.drop.stage!=='landed'||!reload(a))return false
    if(this.command)this.command('reload')
    this.send('reload',a)
    return true
  }
  get view(){
    return this.actors[this.watching]||this.hero
  }
  spectate(){
    if(this.hero.alive||this.squadSize<2)return
    for(let j=1;j<this.squadSize;j++){
      const id=1+((this.watching+j-1)%(this.squadSize-1))
      if(this.actors[id].alive){this.watching=id;return}
    }
    this.watching=0
  }
  finish(team,reason){
    if(this.phase!=='live')return
    const relay=this.mode==='relay'
    this.reason=reason
    this.winner=team
    if(relay){
      this.score[team]++
      this.roundLoss[team]=0;this.roundLoss[1-team]++
    }
    if(relay&&this.round===rules.relay.rounds&&this.score[0]===this.score[1]){
      this.winner=2
      this.reason='draw'
    }
    this.phase=!relay||this.winner===2||this.score[team]>=rules.relay.goal?'end':'between'
    this.remaining=this.phase==='end'?0:rules.relay.interval
    for(const a of this.actors){
      a.progress=0;a.interact=-1;a.speed=a.moveX=a.moveZ=0;a.sprint=false
      if(a.divinity){a.channel=0;a.meteor=null}
    }
    this.send('result',this.hero,{winner:this.winner,reason:this.reason,final:this.phase==='end'})
  }
  count(team){
    let alive=0
    for(const a of this.actors)if(a.team===team&&a.alive)alive++
    return alive
  }
  evaluate(){
    if(this.phase!=='live')return
    if(this.mode==='royale')return evaluateRoyale(this)
    if(this.mode==='relay'){
      if(!this.count(1-this.attack))return this.finish(this.attack,'eliminated')
      if(this.linked===-1&&!this.count(this.attack))return this.finish(1-this.attack,'eliminated')
      if(this.remaining<=0)return this.finish(this.linked===-1?1-this.attack:this.attack,this.linked===-1?'held':'uploaded')
    }
  }
  usable(a){
    if(!a.alive||a.place||this.phase!=='live'||this.mode!=='relay'||!a.grounded)return -1
    const attack=a.team===this.attack
    if((this.linked<0)!==attack)return -1
    for(let k=0;k<2;k++){
      if(!attack&&k!==this.linked)continue
      const [x,z]=this.arena.goals[k]
      if(Math.hypot(a.position.x-x,a.position.z-z)<=2.64&&this.arena.clear(a.position.x,a.position.z,x,z,0))return k
    }
    return -1
  }
  operate(a,dt,node){
    if(node<0||node!==this.usable(a)){a.progress=0;a.interact=-1;return false}
    if(a.interact!==node){a.progress=0;a.interact=node;a.reload=0}
    a.progress+=dt/duration(this)
    if(a.progress>=1){
      a.objectives++;a.credits=Math.min(8000,a.credits+300)
      for(const b of this.actors){b.progress=0;b.interact=-1;b.bot.active=0;b.bot.route=[]}
      if(this.linked<0){
        this.linked=node;this.linker=a.id;this.remaining=rules.relay.upload
        this.send('link',a,{node})
      }else{
        this.send('break',a,{node})
        this.finish(a.team,'cut')
      }
    }
    return true
  }
  hit(a,b,amount,part,track=true){
    if(!b.alive||!sameSpace(a,b)||b.team===a.team||b.drop&&b.drop.stage!=='landed'||b.grace>0||this.phase!=='live')return
    const block=Math.min(b.shield,Math.ceil(amount*.52))
    const dealt=Math.min(b.hp,amount-block)
    b.shield-=block;b.hp-=dealt
    const royale=this.mode==='royale'
    if(!royale)b.attackers[a.id]+=dealt+block
    else if(b.id||this.auto){
      b.bot.searchX=a.position.x;b.bot.searchZ=a.position.z
      b.bot.hearing=.86;b.bot.memory=2.28;b.bot.scan=0
    }
    b.hit=0;b.spotted=1.34
    if(track)a.hits++
    a.damage+=dealt+block
    const head=part==='head'
    this.send('hit',a,{target:b.id,head,amount:dealt+block})
    if(b.hp)return
    a.kills++;a.streak++;a.best=Math.max(a.best,a.streak)
    if(head)a.heads++
    if(royale){
      this.send('kill',a,{target:b.id,weapon:a.weapon,head,streak:a.streak})
      return eliminateRoyale(this,b)
    }
    b.alive=false;b.death=0;b.deaths++;b.reload=0;b.speed=b.moveX=b.moveZ=0;b.progress=0;b.interact=-1
    if(b.divinity)endFlight(b)
    b.respawn=0
    for(const q of this.actors)if(q!==a&&b.attackers[q.id]>=18)q.assists++
    a.credits=Math.min(8000,a.credits+300)
    this.send('kill',a,{target:b.id,weapon:a.weapon,head,streak:a.streak})
    this.evaluate()
  }
  fire(a,yaw,pitch){
    if(a.divinity)return castDivinity(this,a,yaw,pitch)
    const stats=gear[a.weapon],slot=chamber(a)
    if(this.phase!=='live'||!a.alive||a.drop&&a.drop.stage!=='landed'||a.progress||a.fire<stats.delay||a.draw<1||a.reload)return false
    if(!slot[0]){
      if(!this.reload(a)&&(!a.id||this.remotes.has(a.id)))this.send('empty',a)
      return false
    }
    slot[0]--;a.fire=0;a.shots++;a.fired++;a.grace=0;a.spotted=1.11
    const start=a.position.clone()
    start.y+=eye(a)
    if(yaw===undefined){
      const angle=this.random()*TAU,size=deviation(a)*Math.sqrt(this.random())
      yaw=a.yaw+a.sway+Math.cos(angle)*size
      pitch=a.pitch+a.punch+Math.sin(angle)*size
      const kick=stats.kick*(1-.44*a.ads)*(1-.19*a.crouch)
      a.punch=Math.min(.069,a.punch+kick)
      a.sway=clamp(a.sway+(this.random()-.5)*kick,-.031,.031)
      a.bloom=Math.min(.052,a.bloom+kick*.54)
    }
    const dir=look(yaw,pitch)
    const hit=trace(this.arena,this.actors,a,start,dir)
    this.send('shot',a,{start,point:hit.point,weapon:a.weapon,solid:hit.solid,target:hit.target?.id??-1})
    if(hit.target)this.hit(a,hit.target,damage(stats,hit.part,hit.distance),hit.part)
    return true
  }
  drive(a,dt,input){
    if(!a.id&&!this.auto){this.control(a,dt,input);return true}
    const remote=this.remotes.get(a.id)
    if(!remote)return false
    const queued=remote.input.pendingUse&&!remote.input.use
    if(queued)remote.input.use=true
    this.control(a,dt,remote.input,remote)
    if(queued)remote.input.use=false
    remote.input.pendingUse=false
    remote.input.jump=!!remote.input.nextJump
    if(a.divinity){
      remote.input.flightTap=remote.input.nextTap||0
      remote.input.nextTap=0
    }
    remote.input.nextJump=remote.input.trigger=false
    return true
  }
  control(a,dt,input,state=this,predict=false){
    const live=this.phase==='live'
    const x=input.x||0,z=input.z||0
    const crouched=live&&input.crouch&&a.grounded
    a.crouch=lerp(a.crouch,crouched?1:0,ease(dt,15))
    a.ads=lerp(a.ads,live&&input.aim&&!a.reload&&a.draw===1&&!a.progress?1:0,ease(dt,18))
    if(!live)return
    a.useHeld=!!input.use
    const using=input.use&&(predict?this.usable(a)>=0:this.operate(a,dt,this.usable(a)))
    if(!using){a.progress=0;a.interact=-1}
    if(a.divinity)toggleFlight(a,input,using)
    const length=Math.max(1,Math.hypot(x,z))
    a.sprint=!!(input.boost&&!input.crouch&&!input.aim&&!input.fire&&!a.reload&&!using&&(x||z))
    const pace=a.flying?(a.sprint?flightSpeed:11):a.sprint?7.1:crouched?2.45:!a.divinity&&(a.weapon==='smg'||a.weapon==='pistol')?5.35:4.89
    const speed=using?0:pace*(1-.44*a.ads)/length
    const blend=ease(dt,a.grounded?21:7.5)
    a.moveX=lerp(a.moveX,(x*Math.cos(a.yaw)+z*Math.sin(a.yaw))*speed,blend)
    a.moveZ=lerp(a.moveZ,(z*Math.cos(a.yaw)-x*Math.sin(a.yaw))*speed,blend)
    if(input.jump&&a.grounded&&!using&&!input.crouch){
      a.vy=jumpSpeed;a.grounded=false
      this.send('jump',a)
    }
    if(predict)return
    if(a.divinity){
      if(!using&&input.fire)this.fire(a)
      else a.channel=0
      state.held=!!input.fire
      return
    }
    if(!using&&input.fire&&(!state.held||gear[a.weapon].auto||input.trigger)){
      if(chamber(a)[0]||!state.held)this.fire(a)
    }
    if(!chamber(a)[0]&&a.fire>.19&&!a.reload&&!using&&chamber(a)[1])this.reload(a)
    state.held=!!input.fire&&a.draw===1
  }
  land(a,height,dt){
    const speed=Math.max(0,-a.vy)
    const drop=speed*(speed/gravity+dt)*.5-Math.max(0,height-a.position.y)
    a.position.y=height;a.vy=0;a.grounded=true
    if(speed>3)this.send('land',a)
    if(a.divinity){a.flying=false;return}
    const amount=Math.min(a.hp,fallDamage(drop))
    if(this.command||!amount||!a.alive||this.phase!=='live')return
    a.hp-=amount;a.hit=0
    this.send('fall',a,{amount})
    if(a.hp)return
    this.send('out',a)
    if(this.mode==='royale')return eliminateRoyale(this,a)
    a.alive=false;a.death=0;a.deaths++;a.reload=0
    a.speed=a.moveX=a.moveZ=a.respawn=a.progress=0
    a.interact=-1;a.sprint=false
    this.evaluate()
  }
  move(a,dt){
    const pos=a.position,priorY=pos.y,ox=pos.x,oz=pos.z
    pos.x+=a.moveX*dt;pos.z+=a.moveZ*dt
    const scene=this.arena
    const sky=a.divinity&&flightSurface(scene,a,ox,oz)
    const height=sky?sky.floor:resolvePlace(scene,a,ox,oz,dt)
    if(a.grounded&&priorY-height<.29){pos.y=height;a.vy=0}
    else{
      a.grounded=false
      if(!a.flying)a.vy-=gravity*dt
      if(a.divinity)a.vy=Math.max(-76,a.vy)
      pos.y+=a.vy*dt
      if(a.inside)limitJump(scene,a,height)
      else if(sky){
        if(pos.y>sky.limit){pos.y=sky.limit;a.vy=Math.min(0,a.vy)}
      }else if(!a.place&&scene.cap(pos,1.76-a.crouch*.55))a.vy=Math.min(0,a.vy)
      if(pos.y<=height)this.land(a,height,dt)
    }
    a.speed=Math.hypot(a.moveX,a.moveZ)
    if(a.grounded&&a.speed>.78){
      a.step+=dt*(a.speed*.418+.59)
      if(a.step>=1){a.step-=1;this.send('step',a)}
    }
  }
  avoid(){
    const group=this.actors
    for(let i=0;i<group.length;i++){
      const a=group[i]
      if(!a.alive)continue
      for(let j=i+1;j<group.length;j++){
        const b=group[j]
        if(!b.alive||!sameSpace(a,b)||a.inside&&a.team===b.team||Math.abs(a.position.y-b.position.y)>1.54)continue
        const dx=a.position.x-b.position.x,dz=a.position.z-b.position.z
        if(Math.abs(dx)>.86||Math.abs(dz)>.86)continue
        const distance=Math.hypot(dx,dz)
        if(distance>=radius*2.21)continue
        const k=Math.min(.2,radius*2.21-distance)/Math.max(.001,distance)
        const weight=a.progress?0:b.progress?1:.5
        const x=distance<.001?.2:k*dx,z=distance<.001?0:k*dz
        a.position.x+=x*weight;a.position.z+=z*weight
        b.position.x-=x*(1-weight);b.position.z-=z*(1-weight)
        this.separate(a,a.position.x-x*weight,a.position.z-z*weight)
        this.separate(b,b.position.x+x*(1-weight),b.position.z+z*(1-weight))
      }
    }
  }
  separate(a,x,z){
    const sky=a.divinity&&flightSurface(this.arena,a,x,z)
    const floor=sky?sky.floor:resolvePlace(this.arena,a,x,z,0)
    if(sky&&a.position.y>sky.limit)a.position.y=sky.limit
    if(a.grounded&&a.position.y-floor>.23)a.grounded=false
    if(a.grounded||a.position.y<floor)a.position.y=floor
  }
  step(input={}){
    if(this.phase==='end')return
    if(this.mode==='royale')return stepRoyale(this,input)
    const dt=1/120
    this.ticks++;this.time=this.ticks*dt
    this.remaining-=dt
    if(Math.abs(this.remaining)<1e-8)this.remaining=0
    if(this.phase==='between'){
      for(const a of this.actors){service(a,dt);a.ads*=.94}
      if(this.remaining<=0)this.roundStart()
      return
    }
    if(this.phase==='prepare'){
      for(const a of this.actors)service(a,dt)
      if(this.remaining<=0||input.ready)this.ready()
      return
    }
    if(this.remaining<=0){
      this.evaluate()
      if(this.phase!=='live')return
    }
    const n=this.actors.length
    for(let j=0;j<n&&this.phase==='live';j++){
      const a=this.actors[(j+this.ticks)%n]
      service(a,dt)
      if(!a.alive)continue
      if(!this.drive(a,dt,input)&&(this.ticks+a.id)%2===0)think(this,a,dt*2)
      if(this.phase==='live')this.move(a,dt)
    }
    if(this.phase!=='live')return
    advanceMeteors(this,dt)
    if(this.phase!=='live')return
    this.avoid()
    if(!this.view.alive&&this.view.death>.82&&this.mode==='relay')this.spectate()
    if(this.linked!==-1&&Math.floor(this.remaining+dt)!==Math.floor(this.remaining))this.send('pulse',this.actors[this.linker])
    this.evaluate()
  }
}
