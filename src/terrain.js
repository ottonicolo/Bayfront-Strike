import {stride,clamp} from './podium.js'

export const gravity=22.64
export const jumpSpeed=7.45
export const safeDrop=3
export const fatalDrop=12

export function fallDamage(metres){
  if(metres<=safeDrop+1e-7)return 0
  if(metres>=fatalDrop-1e-7)return 100
  return clamp(Math.round(100*((metres-safeDrop)/(fatalDrop-safeDrop))**1.35),1,99)
}

function lowTop(map,k){
  const top=map.wall[k]
  if(!top)return NaN
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const y=map.floor[k+i*stride+j]
    if(y&&top>=y-43&&top-y<=136)return top*.01
  }
  return NaN
}

export function groundLevel(map,x,z){
  if(Math.abs(x)>map.width-.36||Math.abs(z)>map.depth-.36)return NaN
  const k=map.indexOf(x,z)
  return map.floor[k]?map.elevation(x,z):lowTop(map,k)
}

function reachable(map,x,z,a){
  const floor=groundLevel(map,x,z)
  if(!(floor<=a.position.y+(a.grounded?.43:.115)))return NaN
  const k=map.indexOf(x,z)
  const dx=x*2-Math.floor(x*2),dz=z*2-Math.floor(z*2)
  const u=dx<.22?-1:dx>.78?1:0,v=dz<.22?-stride:dz>.78?stride:0
  if(u&&!map.floor[k+u]&&!Number.isFinite(lowTop(map,k+u)))return NaN
  if(v&&!map.floor[k+v]&&!Number.isFinite(lowTop(map,k+v)))return NaN
  const ceil=map.ceiling[k]
  if(ceil&&Math.max(a.position.y,floor)+1.74-a.crouch*.55>ceil*.01)return NaN
  return floor
}

export function groundStep(map,a,ox,oz){
  const p=a.position
  const x=clamp(p.x,.36-map.width,map.width-.36)
  const z=clamp(p.z,.36-map.depth,map.depth-.36)
  p.x=x;p.z=z
  let y=reachable(map,x,z,a)
  if(Number.isFinite(y))return y
  if(Math.abs(x-ox)>=Math.abs(z-oz)){
    y=reachable(map,x,oz,a)
    if(Number.isFinite(y)){p.z=oz;return y}
  }
  y=reachable(map,ox,z,a)
  if(Number.isFinite(y)){p.x=ox;return y}
  y=reachable(map,x,oz,a)
  if(Number.isFinite(y)){p.z=oz;return y}
  p.x=ox;p.z=oz
  y=groundLevel(map,ox,oz)
  return Number.isFinite(y)?y:p.y
}

export function validGround(map,a){
  const p=a.position
  const y=groundLevel(map,p.x,p.z)
  if(!Number.isFinite(y))return false
  const height=p.y-y
  if(a.grounded)return Math.abs(height)<=.17
  return height>=-.15&&height<=Math.max(4.6,18-y)
}
