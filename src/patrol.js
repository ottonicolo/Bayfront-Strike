import {buildings,building} from './places.js'
import {storeyHeight} from './floorplan.js'
import {canStand} from './storeys.js'

export const exitReserve=17
const secondsPerStorey=3.6
const sq=(x,z)=>x*x+z*z
const walks=new WeakMap(),cache=new WeakMap()
function draw(seed,offset){
  let n=Math.imul(seed+offset*1009,2654435761)
  n=Math.imul(n^(n>>>16),2246822507)
  return ((n^(n>>>13))>>>0)/4294967296
}
export function planSearch(game){
  const load=[],list=buildings(game.arena)
  for(const a of game.actors){
    const d=a.drop
    if(a.id%game.squadSize===0&&d?.roof)load[d.roof]=(load[d.roof]||0)+1
  }
  for(let j=0;j<game.actors.length;j+=game.squadSize){
    const a=game.actors[j],p=a.drop||a.position
    const seed=game.startingSeed+a.team*7717
    let post=p.roof||0
    if(!post&&draw(seed,7)<.9){
      let best=Infinity
      for(const h of list){
        const n=load[h.id]||0
        const cost=sq(p.x-h.door.x,p.z-h.door.z)+n*n*1100/(game.squadSize===1?Math.sqrt(h.floors):.38)
        if(cost>=best)continue
        post=h.id;best=cost
      }
      if(post)load[post]=(load[post]||0)+1
    }
    for(let k=0;k<game.squadSize;k++)game.actors[j+k].bot.post=post
  }
}
function stops(h,i){
  let path=walks.get(h)
  if(!path){path=[];walks.set(h,path)}
  if(path[i])return path[i]
  const points=[{u:-4.74,v:4.2},{u:6.9,v:4.9},{u:.73,v:4.11}]
  for(let v=-7.9;v<1.9;v+=1.25){
    for(let u=-4.35;u<9.45;u+=1.35){
      if(canStand(h,i,u,v,.63))points.push({u,v})
    }
  }
  return path[i]=points
}
function timeAt(zone,x,z,pad){
  const margin=zone.radius-Math.hypot(x-zone.x,z-zone.z)-pad
  if(margin<=0)return 0
  const outside=Math.hypot(x-zone.nextX,z-zone.nextZ)+pad-zone.nextRadius
  if(outside<=0)return Infinity
  const fraction=margin/(margin+outside)
  return zone.closing?zone.seconds*fraction:zone.seconds+fraction*zone.shrink
}
export function safeWindow(zone,p,pad=0){return timeAt(zone,p.x,p.z,pad)}
export function shelterTime(zone,h){
  return Math.min(safeWindow(zone,h,3),safeWindow(zone,h.door,2),timeAt(zone,h.x-7.8,h.z+2,2))
}
function destination(game,team,post,turn,advance){
  let table=cache.get(game)
  if(!table){table=new Map();cache.set(game,table)}
  const {zone}=game,tag=(team*256+post)*2048+turn*32+zone.stage*2+Number(advance)
  if(table.has(tag))return table.get(tag)
  const home=building(game.arena,post)
  const seed=game.startingSeed+team*7717
  const ring=game.circles[zone.stage-(advance?0:1)]
  let best=Infinity,station
  for(const h of buildings(game.arena)){
    const dist=Math.hypot(h.x-ring.x,h.z-ring.z)
    const edge=Math.hypot(h.door.x-ring.x,h.door.z-ring.z)
    if(dist>ring.radius-3||Math.max(edge,Math.hypot(h.x-7.8-ring.x,h.z+2-ring.z))>ring.radius-2)continue
    const walk=home?Math.hypot(h.door.x-home.door.x,h.door.z-home.door.z):0
    const merit=draw(seed,turn*181+h.id*37)*100+walk*.58-dist*.09+(h===home&&turn%2?98:0)
    if(merit<best){best=merit;station=h}
  }
  table.set(tag,station)
  return station
}
export function searchCampus(game,a,urgent){
  if(urgent||!a.team&&!game.auto||game.zone.stage>=8)return null
  const seed=game.startingSeed+a.team*7717
  const post=a.bot.post
  const span=302+Math.floor(draw(seed,19)*247)
  const now=game.time+draw(seed,101)*70
  const turn=Math.floor(now/span),elapsed=now%span
  if(!turn&&!post||turn&&elapsed<8+draw(seed,turn+9)*19||!a.place&&span-elapsed<12)return null
  let h=turn?destination(game,a.team,post,turn,false):building(game.arena,post)
  if(!h)return null
  let window=shelterTime(game.zone,h)
  if(window<(a.place===h.id?exitReserve:31+Math.hypot(a.position.x-h.door.x,a.position.z-h.door.z)/3.5)){
    h=destination(game,a.team,post,turn,true)
    if(!h)return null
    window=shelterTime(game.zone,h)
    if(window<exitReserve)return null
  }
  const offset=game.squadSize===4?a.id%4:0
  const room=seed+turn*7001
  const interval=67+Math.floor(draw(room,14)*77)
  const visit=Math.floor(elapsed/interval)
  const start=Math.floor(draw(room,44)*(h.floors+1))
  const direction=draw(room,71)<.5?-1:1
  const band=Math.min(4,h.floors+1),phase=visit%(2*band-2)
  const next=Math.abs(start+Math.min(phase,2*band-2-phase)*direction+(offset===3?1:0))%(2*h.floors)
  const level=Math.min(next,2*h.floors-next,Math.floor((window-exitReserve)/secondsPerStorey))
  const reachRoof=level===h.floors
  const i=reachRoof?h.floors-1:level
  const cycle=Math.floor((elapsed+offset*3)/(7+Math.floor(draw(room,86)*9)))
  const sample=draw(room,251*cycle+13*offset+7)
  let x,z
  if(reachRoof){
    x=h.x+(sample-.5)*(h.width-2.6)
    z=h.z+(draw(room,53*cycle+offset)-.5)*(h.depth-4)
  }else{
    const spots=stops(h,i)
    let index=Math.floor(sample*spots.length)
    const prior=spots[Math.floor(draw(room,251*(cycle-1)+13*offset+7)*spots.length)]
    if(sq(spots[index].u-prior.u,spots[index].v-prior.v)<5)index=(index+Math.floor(spots.length*.5))%spots.length
    const target=spots[index]
    x=h.x+target.u;z=h.z+target.v
  }
  if(timeAt(game.zone,x,z,1)<8){
    if(reachRoof){x=h.x;z=h.z}
    else{
      for(const q of stops(h,i)){
        if(timeAt(game.zone,h.x+q.u,h.z+q.v,1)<8)continue
        x=h.x+q.u;z=h.z+q.v
        break
      }
    }
  }
  return {place:h.id,inside:!reachRoof,patrol:true,position:{x,y:reachRoof?h.y:h.base+i*storeyHeight(h),z}}
}
