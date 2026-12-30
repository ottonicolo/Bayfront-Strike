import {getArena,arenas,clamp,radius} from './arena.js'
import {body,gear,loadout,mains,chamber,reload,equip,supply,service,look,eye,lerp,ease,trace,damage,deviation} from './ordnance.js'
import {think,levels,rangeNode} from './squad.js'
import {royaleRules,startRoyale,stepRoyale,eliminateRoyale,evaluateRoyale,audible} from './royale.js'

export const modes=['relay','clash','range','royale']
export const normalMatch={arena:'canopy',mode:'relay',level:'normal',weapon:'rifle'}
export const rules={relay:{goal:4,time:75},clash:{goal:30,time:210},range:{goal:0,time:60},royale:royaleRules}
const names=['You','Bolt','Lumen','Mako','Flux','Pyro','Kite','Rook','Haze','Echo']
const TAU=2*Math.PI
export function checkChoice(options){
  return options&&arenas.includes(options.arena)&&modes.includes(options.mode)&&levels.includes(options.level)&&mains.includes(options.weapon)
}
export const duration=game=>game.linked>=0?3.12:2.07
export function createGame(options={},seed=Math.floor(Math.random()*4294967295)){
  return new Battle({...normalMatch,...options},seed)
}
export class Battle {
  constructor(options,seed){
    if(!checkChoice(options))throw Error('Invalid match')
    const {arena,mode,level,weapon}=options
    this.options={arena,mode,level,weapon}
    this.arena=getArena(mode==='royale'?'campus':arena)
    this.mode=mode
    this.level=level
    this.seed=seed>>>0||1703068
    this.ticks=0;this.time=0;this.auto=false
    this.round=0;this.score=[0,0];this.winner=-1
    this.actors=mode==='royale'
      ?Array.from({length:royaleRules.players},(_,i)=>body(i,i,i?names[1+(i-1)%9]+'-'+String(i).padStart(2,'0'):names[0]))
      :names.map((name,i)=>body(i,i<5?0:1,name))
    this.hero=this.actors[0]
    this.events=[]
    this.held=false
    this.attack=0
    this.watching=0
    this.roundLoss=[0,0]
    if(mode==='royale')startRoyale(this)
    else this.roundStart()
  }
  random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
    return this.seed/4294967296
  }
  send(kind,actor,extra={}){
    if(this.mode==='royale'&&actor?.id&&extra.target!==0&&!audible(this.hero,actor,kind))return
    if(this.events.length>=150)this.events.shift()
    this.events.push({kind,id:actor?.id??0,t:this.time,...extra})
  }
  drain(){return this.events.splice(0)}
  spawn(a,first=false){
    if(this.mode==='royale')return
    const {id,team}=a
    const reserve=this.mode==='relay'
    if(this.mode==='range'&&id!==0&&team===0){
      a.alive=false;a.hp=0;a.respawn=0;a.death=10
      return
    }
    const at=a.position,group=this.arena.spawns[reserve?team^this.attack:team]
    let spot=group[id%5]
    const target=this.mode==='range'&&team===1?this.arena.nodes[rangeNode(this,a,first?'initial':'respawn')]:null
    if(target)spot=[target.x,target.z]
    else if(!first){
      let best=-Infinity
      const spots=[...group]
      if(this.mode==='range')spots.push(...this.arena.footholds.map(i=>this.arena.nodes[i]).filter(n=>n.z<this.arena.depth*.41).map(n=>[n.x,n.z]))
      else for(const n of this.arena.nodes)if(n.z*(team===0?1:-1)>this.arena.depth*.52)spots.push([n.x,n.z])
      for(const option of spots){
        const [x,z]=option
        let close=22,room=5
        for(const foe of this.actors)if(foe.alive&&foe!==a){
          const dist=Math.hypot(foe.position.x-x,foe.position.z-z)
          if(foe.team!==team)close=Math.min(close,dist)
          room=Math.min(room,dist)
        }
        const quality=this.mode==='range'?Math.min(close,13)+room+this.random()*6-Number(close<6)*18:close+room+this.random()*5
        if(quality>best){spot=option;best=quality}
      }
    }
    at.set(spot[0],this.arena.elevation(...spot),spot[1])
    const pilot=id===0
    const bonus=reserve?(this.round===1?2900:this.winner===team?2550:1750+Math.min(3,this.roundLoss[team])*240):0
    const credits=Math.min(8000,a.credits+bonus)
    const desired=pilot?this.options.weapon:mains[Math.floor(this.random()*mains.length)]
    const primary=!reserve||gear[desired].price<=credits?desired:credits>=1100?'smg':'pistol'
    const price=reserve?gear[primary].price:0
    const shield=reserve&&credits-price>=550?45:0
    const kit=body(id,team,a.name)
    Object.assign(a,{
      alive:true,hp:100,shield,credits:credits-price-(shield?550:0),
      yaw:Math.atan2(at.x*(pilot&&this.arena.id==='highrise'?.78:.64),at.z),pitch:0,speed:0,crouch:0,grounded:true,sprint:false,moveX:0,moveZ:0,vy:0,
      fire:10,hit:10,death:10,respawn:0,grace:first||this.mode==='range'?0:1.32,weapon:primary,primary,ammo:supply(),
      reload:0,draw:1,bloom:0,shots:0,ads:0,punch:0,sway:0,progress:0,interact:-1,attackers:kit.attackers,streak:0,step:0,spotted:0,bot:kit.bot
    })
    a.bot.lane=(id%5<3?0:1)^this.route
    a.bot.scan=this.random()*.14
    if(pilot)this.watching=0
    if(!first)this.send('spawn',a)
  }
  roundStart(){
    if(this.mode==='royale')return
    this.round++
    this.attack=(this.round-1)%2
    this.route=this.random()<.5?0:1
    this.phase=this.mode==='relay'?'prepare':'live'
    this.remaining=this.phase==='prepare'?7:rules[this.mode].time
    this.linked=-1;this.linker=-1;this.reason='';this.overtime=false
    this.held=false
    this.watching=0
    for(const a of this.actors)this.spawn(a,true)
    this.winner=-1
    this.send(this.phase==='prepare'?'prepare':'start',null,{round:this.round})
  }
  ready(){
    if(this.phase!=='prepare')return
    this.phase='live';this.remaining=rules[this.mode].time
    this.send('start',this.hero)
  }
  value(){
    const a=this.hero
    return a.credits+gear[a.primary].price+(a.shield?550:0)
  }
  buy(k){
    const a=this.hero
    if(this.phase!=='prepare')return false
    if(k==='shield'){
      if(a.shield){a.credits+=550;a.shield=0}
      else if(a.credits>=550){a.credits-=550;a.shield=45}
      else return false
    }else if(loadout.includes(k)){
      const rest=gear[a.primary].price+a.credits-gear[k].price
      if(rest<0)return false
      a.credits=rest;a.primary=k;a.weapon=k;a.draw=0
      if(k!=='pistol')this.options.weapon=k
    }else return false
    this.send('buy',a)
    return true
  }
  select(k){
    const a=this.hero
    if(!a.alive||!['prepare','live'].includes(this.phase))return false
    if(this.mode!=='relay'&&mains.includes(k)){
      a.primary=this.options.weapon=k
    }
    if(!equip(a,k))return false
    this.held=false
    this.send('draw',a)
    return true
  }
  reload(a=this.hero){
    if(this.phase!=='live'||!reload(a))return false
    this.send('reload',a)
    return true
  }
  get view(){
    return this.actors[this.watching]||this.hero
  }
  spectate(){
    if(this.hero.alive||this.mode==='royale')return
    for(let j=1;j<=4;j++){
      const id=1+((this.watching+j-1)%4)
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
    this.phase=!relay||this.score[team]>=rules.relay.goal?'end':'between'
    this.remaining=this.phase==='end'?0:3.65
    for(const a of this.actors){a.progress=0;a.interact=-1;a.speed=a.moveX=a.moveZ=0;a.sprint=false}
    this.send('result',this.hero,{winner:team,reason,final:this.phase==='end'})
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
    }else if(this.mode==='clash'){
      if(Math.max(...this.score)>=rules.clash.goal||this.remaining<=0||this.overtime){
        if(this.score[0]===this.score[1]){
          this.overtime=true;this.remaining=0
        }else this.finish(this.score[0]>this.score[1]?0:1,'limit')
      }
    }else if(this.remaining<=0)this.finish(0,'training')
  }
  usable(a){
    if(!a.alive||this.phase!=='live'||this.mode!=='relay'||!a.grounded)return -1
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
        this.linked=node;this.linker=a.id;this.remaining=25
        this.send('link',a,{node})
      }else{
        this.send('break',a,{node})
        this.finish(a.team,'cut')
      }
    }
    return true
  }
  hit(a,b,amount,part){
    if(!b.alive||b.team===a.team||b.grace>0||this.phase!=='live')return
    const block=Math.min(b.shield,Math.ceil(amount*.52))
    const dealt=Math.min(b.hp,amount-block)
    b.shield-=block;b.hp-=dealt
    const royale=this.mode==='royale'
    if(!royale)b.attackers[a.id]+=dealt+block
    else if(b.id||this.auto){
      b.bot.searchX=a.position.x;b.bot.searchZ=a.position.z
      b.bot.hearing=.86;b.bot.memory=2.28;b.bot.scan=0
    }
    b.hit=0;b.spotted=1.34;a.hits++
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
    b.respawn=this.mode==='relay'?0:this.mode==='range'?.89:2.36
    for(const q of this.actors)if(q!==a&&b.attackers[q.id]>=18)q.assists++
    if(this.mode==='relay')a.credits=Math.min(8000,a.credits+300)
    else this.score[a.team]++
    this.send('kill',a,{target:b.id,weapon:a.weapon,head,streak:a.streak})
    this.evaluate()
  }
  fire(a,yaw,pitch){
    const stats=gear[a.weapon],slot=chamber(a)
    if(this.phase!=='live'||!a.alive||a.progress||a.fire<stats.delay||a.draw<1||a.reload)return false
    if(!slot[0]){
      if(!this.reload(a)&&!a.id)this.send('empty',a)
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
  control(a,dt,input){
    const live=this.phase==='live'
    const x=input.x||0,z=input.z||0
    const crouched=live&&input.crouch&&a.grounded
    a.crouch=lerp(a.crouch,crouched?1:0,ease(dt,15))
    a.ads=lerp(a.ads,live&&input.aim&&!a.reload&&a.draw===1&&!a.progress?1:0,ease(dt,18))
    if(!live)return
    const using=input.use&&this.operate(a,dt,this.usable(a))
    if(!using){a.progress=0;a.interact=-1}
    const length=Math.max(1,Math.hypot(x,z))
    a.sprint=!!(input.boost&&!input.crouch&&!input.aim&&!input.fire&&!a.reload&&!using&&(x||z))
    const speed=using?0:(a.sprint?7.1:crouched?2.45:a.weapon==='smg'||a.weapon==='pistol'?5.35:4.89)*(1-.44*a.ads)/length
    const blend=ease(dt,a.grounded?21:7.5)
    a.moveX=lerp(a.moveX,(x*Math.cos(a.yaw)+z*Math.sin(a.yaw))*speed,blend)
    a.moveZ=lerp(a.moveZ,(z*Math.cos(a.yaw)-x*Math.sin(a.yaw))*speed,blend)
    if(input.jump&&a.grounded&&!using&&!input.crouch){
      a.vy=6.11;a.grounded=false
      this.send('jump',a)
    }
    if(!using&&input.fire&&(!this.held||gear[a.weapon].auto||input.trigger)){
      if(chamber(a)[0]||!this.held)this.fire(a)
    }
    if(!chamber(a)[0]&&a.fire>.19&&!a.reload&&!using&&chamber(a)[1])this.reload(a)
    this.held=!!input.fire&&a.draw===1
  }
  move(a,dt){
    const pos=a.position,priorY=pos.y
    pos.x+=a.moveX*dt;pos.z+=a.moveZ*dt
    const scene=this.arena
    scene.resolve(pos)
    const height=scene.surface(pos)
    if(a.grounded&&priorY-height<.29){pos.y=height;a.vy=0}
    else{
      a.grounded=false
      a.vy-=22.64*dt
      pos.y+=a.vy*dt
      if(pos.y<=height){
        if(a.vy< -3)this.send('land',a)
        pos.y=height;a.vy=0;a.grounded=true
      }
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
        if(!b.alive||Math.abs(a.position.y-b.position.y)>1.54)continue
        const dx=a.position.x-b.position.x,dz=a.position.z-b.position.z
        if(Math.abs(dx)>.86||Math.abs(dz)>.86)continue
        const distance=Math.hypot(dx,dz)
        if(distance>=radius*2.21)continue
        const k=Math.min(.2,radius*2.21-distance)/Math.max(.001,distance)
        const weight=a.id===0||a.progress?0:b.progress?1:.5
        const x=distance<.001?.2:k*dx,z=distance<.001?0:k*dz
        a.position.x+=x*weight;a.position.z+=z*weight
        b.position.x-=x*(1-weight);b.position.z-=z*(1-weight)
        this.separate(a)
        this.separate(b)
      }
    }
  }
  separate(a){
    this.arena.resolve(a.position)
    const floor=this.arena.surface(a.position)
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
    for(let j=0;j<10&&this.phase==='live';j++){
      const a=this.actors[(j+this.ticks)%10]
      service(a,dt,this.mode==='range')
      if(!a.alive){
        if(a.respawn>0&&(a.respawn-=dt)<=0)this.spawn(a)
        continue
      }
      if(a.id===0&&!this.auto)this.control(a,dt,input)
      else if((this.ticks+a.id)%2===0)think(this,a,dt*2)
      if(this.phase==='live')this.move(a,dt)
    }
    if(this.phase!=='live')return
    this.avoid()
    if(!this.view.alive&&this.view.death>.82&&this.mode==='relay')this.spectate()
    if(this.linked!==-1&&Math.floor(this.remaining+dt)!==Math.floor(this.remaining))this.send('pulse',this.actors[this.linker])
    this.evaluate()
  }
}
