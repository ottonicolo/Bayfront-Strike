import {clamp} from './arena.js'
import {roofAt,nearHatch} from './places.js'
import {gravity,groundLevel,jumpSpeed,safeDrop} from './terrain.js'
import {stride} from './podium.js'

const margin=.36
const within=(arena,x,z)=>Math.abs(x)<=arena.width-margin&&Math.abs(z)<=arena.depth-margin

function support(arena,h,x,z,y){
  if(!within(arena,x,z))return NaN
  if(Math.abs(x-h.x)<=h.width*.5&&Math.abs(z-h.z)<=h.depth*.5){
    return nearHatch(h,x,z)?h.y+2.5:h.y
  }
  const other=roofAt(arena,x,z)
  if(other){
    return nearHatch(other,x,z)?other.y+2.5:other.y
  }
  const k=arena.indexOf(x,z),ground=groundLevel(arena,x,z)
  const top=Math.max(arena.roof[k],arena.wall[k])*.01
  if(Number.isFinite(ground)){
    if(top>ground+.35&&arena.ceiling[k]&&y+.32>=top)return top
    return ground
  }
  return top>0?top:NaN
}

export function exteriorLevel(arena,h,p){
  return support(arena,h,p.x,p.z,p.y)
}

export function roofStep(arena,h,a,ox,oz,dt){
  const p=a.position
  const x=clamp(p.x,margin-arena.width,arena.width-margin)
  const z=clamp(p.z,margin-arena.depth,arena.depth-margin)
  const step=p.y+(a.grounded?.32:.14)
  let y=support(arena,h,x,z,p.y)
  if(!dt&&a.grounded&&!(y>=p.y-.29)){
    p.x=ox;p.z=oz
    return p.y
  }
  p.x=x;p.z=z
  if(!(y<=step)){
    const tx=support(arena,h,x,oz,p.y),tz=support(arena,h,ox,z,p.y)
    if(tx<=step&&(!(tz<=step)||Math.abs(x-ox)>Math.abs(z-oz))){y=tx;p.z=oz}
    else if(tz<=step){y=tz;p.x=ox}
    else{
      p.x=ox;p.z=oz
      y=support(arena,h,ox,oz,p.y)
      if(!Number.isFinite(y))return p.y
    }
  }
  const landing=p.y+(a.vy-gravity*dt)*dt
  if(y+.001>=landing||a.grounded&&p.y-y<.29){
    const next=roofAt(arena,p.x,p.z)
    if(next)a.place=next.id
    else if(groundLevel(arena,p.x,p.z)===y)a.place=0
  }
  return y
}

const escapes=new WeakMap()
const neighbors=[1,-1,stride,-stride]
function pathTo(spot){
  const route=[]
  for(let q=spot;q.prior;q=q.prior)route.push({x:q.x,z:q.z,y:q.y})
  return route.reverse()
}
function eaves(arena,h,p,maxDrop){
  const first=arena.indexOf(p.x,p.z)
  const seen=new Set([first]),queue=[{k:first,x:p.x,z:p.z,y:p.y,level:true}]
  let patrol=null,range=0
  const ascent=jumpSpeed*jumpSpeed/(2*gravity)
  for(let i=0;i<queue.length&&i<8192;i++){
    const prior=queue[i]
    for(const move of neighbors){
      const k=prior.k+move
      if(seen.has(k))continue
      const [x,z]=arena.center(k)
      const y=support(arena,h,x,z,prior.y)
      if(!Number.isFinite(y)||y>prior.y+ascent||y<prior.y-maxDrop)continue
      seen.add(k)
      const spot={k,x,y,z,prior,level:prior.level&&Math.abs(y-prior.y)<.3}
      if(roofAt(arena,x,z,.14)||arena.fits(x,z)&&groundLevel(arena,x,z)===y){
        return pathTo(spot)
      }
      if(spot.level&&maxDrop>safeDrop&&range<110){
        const d=(x-p.x)**2+(z-p.z)**2
        if(d>range){range=d;patrol=spot}
      }
      queue.push(spot)
    }
  }
  return patrol?pathTo(patrol):[]
}
export function roofRoute(arena,h,a,time){
  const p=a.position
  if(Math.abs(p.x-h.x)<=h.width*.5&&Math.abs(p.z-h.z)<=h.depth*.5&&p.y<=h.y+1.45){
    escapes.delete(a)
    return null
  }
  let run=escapes.get(a)
  if(run?.h!==h||time>run.expires||time<run.since||Math.hypot(run.x-p.x,run.z-p.z)>2){
    if(!a.grounded)return p
    let route=eaves(arena,h,p,safeDrop)
    if(!route.length)route=eaves(arena,h,p,9)
    run={h,x:p.x,z:p.z,route,since:time,expires:time+2.5,walking:route.length>0}
    escapes.set(a,run)
  }
  const {route}=run
  while(route.length&&Math.hypot(route[0].x-p.x,route[0].z-p.z)<.11){
    route.shift()
    run.x=p.x;run.z=p.z
    run.expires=time+2.5
  }
  if(!route.length){
    if(run.walking)escapes.delete(a)
    return null
  }
  if(a.grounded&&route[0].y>p.y+.31){
    a.vy=jumpSpeed
    a.grounded=false
  }
  return route[0]
}
