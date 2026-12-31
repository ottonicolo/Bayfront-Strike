import {buildings,building,indoorPoint,deckLanding} from './places.js'
import {storeyHeight} from './floorplan.js'
import {canStand} from './storeys.js'

const sq=(x,z)=>x*x+z*z
const walks=new WeakMap(),entrances=new WeakMap()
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
    if(!post&&draw(seed,7)<.71){
      let best=Infinity
      for(const h of list){
        const distance=sq(p.x-h.door.x,p.z-h.door.z)
        if(distance>46**2)continue
        const n=load[h.id]||0
        const cost=distance+n*n*470/(game.squadSize===1?Math.sqrt(h.floors):.38)
        if(cost>=best)continue
        post=h.id;best=cost
      }
      if(post)load[post]=(load[post]||0)+1
    }
    const end=Math.min(j+game.squadSize,game.actors.length)
    for(let k=j;k<end;k++)game.actors[k].bot.post=post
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
function nextBuilding(game,a,seed){
  const {arena}=game
  let doors=entrances.get(arena)
  if(!doors){
    doors=new Map()
    for(const h of buildings(arena))doors.set(arena.nearest(h.door.x+h.plan.s*1.3,h.door.z+h.plan.c*1.3),h)
    entrances.set(arena,doors)
  }
  let lead=a
  for(let i=a.team*game.squadSize;i<a.id;i++){
    if(game.actors[i].alive){lead=game.actors[i];break}
  }
  if(lead.place)return building(arena,lead.place)
  if(doors.has(lead.bot.goal))return doors.get(lead.bot.goal)
  const p=lead.position
  let best=Infinity,target
  for(const h of buildings(arena)){
    const d=sq(h.door.x-p.x,h.door.z-p.z)
    if(d>78**2)continue
    const score=d+draw(seed,23*h.id)*2400
    if(score<best){target=h;best=score}
  }
  return target
}
export function searchCampus(game,a,urgent){
  if(urgent||!a.team&&!game.auto)return null
  const seed=game.startingSeed+a.team*7717
  const span=123+Math.floor(draw(seed,19)*117)
  const turn=Math.floor(game.time/span),elapsed=game.time%span
  const room=seed+turn*7001
  const duration=turn?41+draw(room,25)*39:span*(.63+draw(room,27)*.31)
  const left=duration-elapsed
  if(left<=0||turn&&draw(room,82)>.7)return null
  const h=turn?nextBuilding(game,a,room):building(game.arena,a.bot.post)
  if(!h||a.place!==h.id&&left<11+Math.hypot(a.position.x-h.door.x,a.position.z-h.door.z)/4)return null
  const offset=a.id%game.squadSize
  const visit=Math.floor(elapsed/(17+Math.floor(draw(room,14)*14)))
  const start=Math.floor(draw(room,44)*(h.floors+1))
  const direction=draw(room,71)<.5?-1:1
  const next=Math.abs(start+visit*direction+(offset===3?1:0))%(2*h.floors)
  const level=Math.min(next,2*h.floors-next,Math.floor(left/4))
  const cycle=Math.floor((elapsed+offset*2)/(6+Math.floor(draw(room,86)*6)))
  const sample=draw(room,251*cycle+13*offset+7)
  if(level===h.floors){
    const x=h.x+(sample-.5)*(h.width-2.6)
    const z=h.z+(draw(room,53*cycle+offset)-.5)*(h.depth-4)
    return {place:h.id,inside:false,patrol:true,position:{...deckLanding(h,x,z),y:h.y}}
  }
  const spots=stops(h,level)
  let index=Math.floor(sample*spots.length)
  const prior=spots[Math.floor(draw(room,251*(cycle-1)+13*offset+7)*spots.length)]
  if(sq(spots[index].u-prior.u,spots[index].v-prior.v)<5)index=(index+Math.floor(spots.length*.5))%spots.length
  const target=spots[index]
  const {x,z}=indoorPoint(h,target.u,target.v)
  return {place:h.id,inside:true,patrol:true,position:{x,y:h.base+level*storeyHeight(h),z}}
}
