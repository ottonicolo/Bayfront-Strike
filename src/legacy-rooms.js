import {building,indoorLocal,indoorPoint} from './places.js'
import {roomType,legacyRoomType,storeyHeight} from './floorplan.js'
import {canStand,storey,surfaceAt,validPosition} from './storeys.js'
import {recoverDropHeight} from './drop.js'

const lastBuilding=33

function relocate({h,prior,a,i},occupied){
  const p=a.position,{u,v}=indoorLocal(h,p.x,p.z)
  const lift=a.grounded?0:Math.max(0,p.y-surfaceAt(prior,p))
  const y=h.base+i*storeyHeight(h)+lift
  let distance=Infinity,point
  function consider(x,z){
    const d=(x-u)**2+(z-v)**2
    if(d>=distance||x< -5.6||z>8.55||!canStand(h,i,x,z,.43))return
    const q=indoorPoint(h,x,z)
    if(a.alive&&occupied.some(b=>b.place===h.id&&Math.abs(y-b.position.y)<1.54&&
      (q.x-b.position.x)**2+(q.z-b.position.z)**2<.75**2))return
    distance=d;point=q
  }
  consider(u,v)
  if(!point)for(let z=-8.5;z<=8.5;z+=.25)for(let x=-5;x<=9.5;x+=.25)consider(x,z)
  if(!point)return false
  Object.assign(p,point,{y})
  if(a.alive)occupied.push(a)
  return storey(h,p)===i&&validPosition(h,a)
}

export function recoverRooms(arena,match){
  const earlier=new Map(),moves=[],occupied=[]
  function inspect(a){
    if(!a||a.place>lastBuilding||a.bot?.post>lastBuilding||a.drop?.roof>lastBuilding)return false
    if(!a.inside)return true
    const h=building(arena,a.place),p=a.position
    if(!h||a.inside!==true||!p||![p.x,p.y,p.z].every(Number.isFinite))return false
    let prior=earlier.get(h)
    if(!prior){prior={...h,legacy:true};earlier.set(h,prior)}
    if(!validPosition(prior,a))return false
    if(validPosition(h,a)){
      if(a.alive)occupied.push(a)
      return true
    }
    const i=storey(h,p)
    if(legacyRoomType(h,i)===roomType(h,i))return false
    moves.push({h,prior,a,i})
    return true
  }
  for(const actor of match.actors)if(!inspect(actor))return false
  for(const item of match.loot??[]){
    if(item.place&&!inspect({place:item.place,inside:item.inside,grounded:true,position:item}))return false
  }
  const lifted=match.drop&&match.mode==='royale'&&recoverDropHeight(arena,match.actors,lastBuilding)
  return (lifted||moves.length>0)&&moves.every(entry=>relocate(entry,occupied))
}
