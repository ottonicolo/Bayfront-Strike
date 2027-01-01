import {clamp,radius} from './arena.js'
import {flightLimit} from './divinity.js'
import {nearHatch,roofAt} from './places.js'
import {validPlace} from './storeys.js'
import {groundLevel,validGround} from './terrain.js'

function layer(arena,x,z,y,crouch){
  const k=arena.indexOf(x,z)
  const floor=groundLevel(arena,x,z)
  const h=roofAt(arena,x,z)
  const top=h?h.y+(nearHatch(h,x,z)?2.5:0):Math.max(arena.wall[k],arena.roof[k],arena.ceiling[k])*.01
  const ceiling=arena.ceiling[k]*.01||(top>=floor+2?top-.2:0)
  if(Number.isFinite(floor)&&(!ceiling||y<ceiling)){
    return {floor,limit:ceiling?ceiling-1.76+crouch*.55:flightLimit,place:0}
  }
  return top?{floor:top,limit:flightLimit,place:h?.id||0}:null
}

function onStreet(arena,x,z,y){
  return Math.abs(groundLevel(arena,x,z)-y)<.17
}

export function flightSurface(arena,a,ox,oz){
  if(a.inside||!a.flying&&a.grounded&&(a.place||onStreet(arena,ox,oz,a.position.y)))return
  const p=a.position,{y}=p
  const x=clamp(p.x,radius-arena.width,arena.width-radius)
  const z=clamp(p.z,radius-arena.depth,arena.depth-radius)
  const fits=s=>s&&s.floor<=y+(a.grounded?.32:.115)&&y<=s.limit+.001
  const allowed=(u,v)=>{
    const next=layer(arena,u,v,y,a.crouch)
    if(!fits(next))return null
    const dx=u-ox,dz=v-oz,distance=Math.hypot(dx,dz)
    if(!distance||a.grounded)return next
    const frontX=clamp(u+radius*dx/distance,radius-arena.width,arena.width-radius)
    const frontZ=clamp(v+radius*dz/distance,radius-arena.depth,arena.depth-radius)
    return fits(layer(arena,frontX,frontZ,y,a.crouch))?next:null
  }
  p.x=x;p.z=z
  let surface=allowed(x,z)
  if(!surface){
    const left=allowed(x,oz),right=allowed(ox,z)
    if(left&&(!right||Math.abs(x-ox)>=Math.abs(z-oz))){p.z=oz;surface=left}
    else if(right){p.x=ox;surface=right}
    else{
      p.x=ox;p.z=oz
      surface=layer(arena,ox,oz,y,a.crouch)
    }
  }
  if(!surface){
    arena.resolve(p)
    surface=layer(arena,p.x,p.z,y,a.crouch)
  }
  a.place=surface.place
  return surface
}

export function validDivinePosition(arena,a){
  if(a.inside)return !!a.place&&validPlace(arena,a)
  const {x,y,z}=a.position
  if(Math.abs(x)>arena.width-radius+.001||Math.abs(z)>arena.depth-radius+.001||y<0||y>flightLimit)return false
  if(a.place&&validPlace(arena,a))return true
  if(!a.place&&onStreet(arena,x,z,y)&&validGround(arena,a))return true
  const s=layer(arena,x,z,y,a.crouch)
  return !!s&&(!a.place||s.place===a.place)&&y>=s.floor-.055&&y<=s.limit+.025&&(!a.grounded||y<=s.floor+.085)
}

export function releaseDivinity(arena,a){
  if(!a.divinity)return
  if((!a.drop||a.drop.stage==='landed')&&!(a.place?validPlace(arena,a):validGround(arena,a))){
    const {x,z}=arena.nodes[arena.nearest(a.position.x,a.position.z)]
    a.position.set(x,arena.elevation(x,z),z)
    a.place=0
    a.inside=false
    a.grounded=true
    a.vy=0
  }
  a.hp=Math.min(100,a.hp)
  a.speed=a.moveX=a.moveZ=0
  for(const key of ['divinity','flying','jumpWindow','cooldown','channel','meteor'])delete a[key]
}
