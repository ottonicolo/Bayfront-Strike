import {powers} from './divinity.js'
import {eye,look,trace} from './ordnance.js'
import {sameSpace,spaceRay} from './storeys.js'

function effect(game,a,phase,start,hit,duration){
  const {divinity}=a
  game.send('divine',a,{divinity,phase,inside:!!a.inside,place:a.place||0,start,point:hit.point,target:hit.target?.id??-1,
    solid:hit.solid,radius:powers[divinity].radius,duration})
}

export function spellInView(game,e){
  const actor=game.actors?.[e.id]
  if(actor&&actor.divinity!==e.divinity)return false
  const origin=e.inside===undefined?actor:e
  return !origin||!game.view||sameSpace(origin,game.view)
}

function burst(game,a,start,dir,hit){
  const {duration,damage,radius,splash,inner}=powers[a.divinity]
  effect(game,a,'impact',start,hit,duration)
  const center=hit.point.clone().addScaledVector(dir,-Math.min(.04,start.distanceTo(hit.point)))
  const before=a.hits
  if(hit.target)game.hit(a,hit.target,damage,'body')
  for(const b of game.actors){
    if(game.phase!=='live')break
    if(!b.alive||b===hit.target||a.team===b.team||!sameSpace(a,b)||b.grace||b.drop&&b.drop.stage!=='landed')continue
    if(Math.abs(b.position.x-center.x)>radius||Math.abs(b.position.z-center.z)>radius)continue
    const to=b.position.clone().sub(center)
    to.y+=eye(b)*.58
    const d=to.length()
    if(d>=radius||spaceRay(game.arena,a,center,to.normalize(),d)<d-1e-6)continue
    const falloff=inner ? .38*Math.max(0,d-inner)/(radius-inner) : d/radius
    const amount=Math.max(1,Math.round(splash*(1-falloff)))
    game.hit(a,b,amount,'body',a.hits===before)
  }
}

export function castDivinity(game,a,yaw=a.yaw,pitch=a.pitch){
  if(game.phase!=='live'||!a.alive||a.drop&&a.drop.stage!=='landed'||a.progress)return false
  const power=powers[a.divinity]
  if(a.channel){
    if(a.fire+1e-8<power.interval)return false
  }else{
    if(a.cooldown)return false
    a.cooldown=power.cooldown
    if(a.divinity==='GPT')a.channel=power.duration
  }
  a.fire=a.grace=0
  a.fired++
  a.spotted=1.11
  const start=a.position.clone(),dir=look(yaw,pitch)
  start.y+=eye(a)
  const {range}=power
  if(a.divinity==='Gemini'){
    dir.addScalar(0)
    const length=spaceRay(game.arena,a,start,dir,range)
    const point=start.clone().addScaledVector(dir,length)
    a.meteor={start,dir,length,travel:0,inside:a.inside,place:a.place}
    effect(game,a,'launch',start,{point,solid:length<range},length/power.speed)
  }else{
    const hit=trace(game.arena,game.actors,a,start,dir,range)
    if(a.divinity==='GPT'){
      effect(game,a,'beam',start,hit,power.interval)
      if(hit.target)game.hit(a,hit.target,power.damage,'body')
    }else burst(game,a,start,dir,hit)
  }
  return true
}

export function advanceMeteors(game,dt){
  for(let i=0;i<game.squadSize&&game.phase==='live';i++){
    const a=game.actors[i],m=a.meteor
    if(!m)continue
    if(!sameSpace(m,a)){a.meteor=null;continue}
    const {start,dir,length}=m,{speed,range}=powers.Gemini
    const p=start.clone().addScaledVector(dir,m.travel)
    const distance=Math.min(length-m.travel,dt*speed)
    const hit=trace(game.arena,game.actors,a,p,dir,distance)
    m.travel+=distance
    if(!hit.target&&!hit.solid&&m.travel<length-1e-6)continue
    a.meteor=null
    if(!hit.target)hit.solid=length<range
    burst(game,a,start,dir,hit)
  }
}
