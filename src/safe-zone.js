import {buildings} from './places.js'

export const phases=Object.freeze([
  {wait:90,shrink:42,r:142,damage:2,players:125},
  {wait:34,shrink:33,r:90,damage:3,players:80},
  {wait:26,shrink:26,r:52,damage:5,players:45},
  {wait:20,shrink:20,r:27,damage:8,players:22},
  {wait:15,shrink:15,r:10,damage:12,players:10},
  {wait:12,shrink:14,r:0,damage:20,players:4}
].map(Object.freeze))
const rate=120
const fields=new WeakMap()
const square=(x,z)=>x*x+z*z

function openGround(arena){
  if(fields.has(arena))return fields.get(arena)
  const blocks=buildings(arena)
  const points=arena.nodes.filter(({x,z})=>square(x,z)<=120**2&&
    blocks.every(h=>square(Math.max(0,Math.abs(x-h.x)-h.width*.5),Math.max(0,Math.abs(z-h.z)-h.depth*.5))>=17**2)&&
    arena.safe(x,z,4))
  if(!points.length)throw Error('No open final circle')
  fields.set(arena,points)
  return points
}

function plan(arena,seed){
  let state=seed
  const draw=()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  const sites=openGround(arena)
  draw()
  const end=sites[Math.floor(draw()*sites.length)]
  const initial=Math.hypot(arena.width,arena.depth)+1
  const rings=[{x:0,z:0,r:initial}]
  for(const [i,{r}] of phases.entries()){
    const last=rings.at(-1)
    let center=end
    if(r>10){
      const k=1-r/initial
      const x=end.x*k+(draw()-.5)*r*.65,z=end.z*k+(draw()-.5)*r*.65
      let best=Infinity
      for(const n of arena.nodes){
        const d=square(n.x-x,n.z-z)
        if(d>=best||square(n.x-last.x,n.z-last.z)>(last.r-r)**2||
           square(n.x-end.x,n.z-end.z)>(r-phases[i+1].r)**2||!arena.safe(n.x,n.z,1.2))continue
        center=n;best=d
      }
    }
    rings.push({x:center.x,z:center.z,r})
  }
  return rings
}

export function refreshZone(game,stage=0,start=game.ticks+phases[0].wait*rate){
  if(!game.zone||game.zone.seed!==game.startingSeed){
    game.circles=plan(game.arena,game.startingSeed)
    game.zone={seed:game.startingSeed}
  }
  const zone=game.zone
  zone.stage=stage
  zone.start=start
  updateZone(game,false)
}

export function updateZone(game,accelerate=true){
  const {ticks,zone,circles}=game
  let {stage,start}=zone
  let phase=phases[stage]
  while(stage<phases.length-1&&ticks>=start+phase.shrink*rate){
    start+=phase.shrink*rate
    phase=phases[++stage]
    start+=phase.wait*rate
  }
  const threshold=Math.max(4,Math.round(phase.players*game.actors.length/200))
  if(accelerate&&ticks<start&&(game.alive<=threshold||game.teams<=Math.ceil(threshold/game.squadSize))){
    const warning=stage===0?12:game.teams<=2?5:8
    start=Math.min(start,Math.max(stage===0?60*rate:0,ticks+warning*rate))
  }
  const from=circles[stage],next=circles[stage+1]
  const elapsed=ticks-start
  const k=Math.max(0,Math.min(1,elapsed/(rate*phase.shrink)))
  zone.start=start
  zone.stage=stage
  zone.next=next
  zone.closing=elapsed>=0
  zone.final=stage===phases.length-1
  zone.seconds=(elapsed<0?-elapsed:Math.max(0,phase.shrink*rate-elapsed))/rate
  zone.shrink=phase.shrink
  zone.damage=phase.damage
  zone.x=from.x+(next.x-from.x)*k
  zone.z=from.z+(next.z-from.z)*k
  zone.r=from.r+(next.r-from.r)*k
}

export function exposure(game,eliminate){
  const {x,z,r,damage}=game.zone
  if(r===game.circles[0].r)return
  const distance=a=>square(a.position.x-x,a.position.z-z)
  const exposed=game.actors.filter(a=>a.alive&&(r===0||distance(a)>r*r))
  exposed.sort((a,b)=>a.hp-b.hp||distance(b)-distance(a)||a.kills-b.kills||
    ((a.id+game.startingSeed)%game.actors.length)-((b.id+game.startingSeed)%game.actors.length))
  for(const a of exposed){
    if(game.phase!=='live')break
    const amount=Math.min(a.hp,damage)
    a.hp-=amount
    a.hit=0
    if(!a.id||game.remotes.has(a.id))game.send('storm',a,{amount})
    if(a.hp===0){
      game.send('out',a)
      eliminate(game,a)
    }
  }
}
