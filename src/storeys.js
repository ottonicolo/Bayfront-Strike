import {clamp,radius,slabTime} from './arena.js'
import {buildings,building} from './places.js'
import {furnishings,storeyHeight} from './floorplan.js'

const roofs=new WeakMap(),plans=new WeakMap()
const near=(x,z,r)=>x*x+z*z<=r*r
const eps=1e-6
const bodyWidth=radius+.055
const mid=-7.8
export const sameSpace=(a,b)=>a.inside||b.inside?!!a.inside&&!!b.inside&&a.place===b.place:true
export const storey=(h,p)=>clamp(Math.round((p.y-h.base)/storeyHeight(h)),0,h.floors)
const level=(h,i)=>h.base+i*storeyHeight(h)
export function stairProgress(h,p){
  const u=p.x-h.x,v=p.z-h.z
  const fraction=u>=-5.6||v>=2.5?0:v<=-2.5?.5:u<mid?(2.5-v)*.1:.5+(v+2.5)*.1
  return clamp(Math.round((p.y-h.base)/storeyHeight(h)-fraction)+fraction,0,h.floors)
}
export function surfaceAt(h,p,inside=true){
  return inside?level(h,stairProgress(h,p)):h.y
}
export function canStand(h,i,u,v,pad=bodyWidth){
  if(u< -10+pad||u>10-pad||v< -9+pad||v>9-pad)return false
  if(u< -5.6+pad&&v< -5.5+pad)return false
  if(Math.abs(u+5.6)<pad&&v<2.5+pad)return false
  if(u< -5.6&&Math.abs(u-mid)<pad&&Math.abs(v)<2.5+pad)return false
  if(u< -5.6&&v<2.5+pad&&v>2.5-pad){
    if(i===h.floors&&u<mid||i===0&&u>mid)return false
  }
  if(i===h.floors&&(u> -5.6-pad||v>6.6-pad))return false
  if(u>=-5.6&&i<h.floors){
    for(const b of furnishings(h,i)){
      if(Math.abs(u-b.x)<b.w*.5+pad&&Math.abs(v-b.z)<b.d*.5+pad)return false
    }
  }
  return true
}
function onDeck(h,u,v,pad){
  return Math.abs(u)<=h.width*.5-pad&&Math.abs(v)<=h.depth*.5-pad&&
    (Math.abs(u)>=1.35+radius-eps||v<=h.depth*.5-.9-radius+eps)
}
export function validPlace(arena,a){
  const h=building(arena,a.place)
  if(!h)return false
  const p=a.position,u=p.x-h.x,v=p.z-h.z
  const delta=p.y-surfaceAt(h,p,a.inside)
  if(delta<-.055||delta>(a.grounded?.085:1.7))return false
  if(!a.inside)return onDeck(h,u,v,radius-.01)
  if(!canStand(h,storey(h,p),u,v,bodyWidth-.01))return false
  const t=stairProgress(h,p)
  if(u<-5.6&&v<2.5&&(t===0||t===h.floors))return false
  return true
}
export function resolvePlace(arena,a,x,z){
  const p=a.position,h=building(arena,a.place)
  if(!h)return p.y
  const u=p.x-h.x,v=p.z-h.z,ou=x-h.x,ov=z-h.z
  if(!a.inside){
    if(!onDeck(h,u,ov,radius+.03))p.x=x
    if(!onDeck(h,p.x-h.x,v,radius+.03))p.z=z
    return h.y
  }
  const i=storey(h,p)
  if(!canStand(h,i,u,ov))p.x=x
  if(!canStand(h,i,p.x-h.x,v))p.z=z
  return surfaceAt(h,p)
}
export function limitJump(arena,a,ground){
  const h=building(arena,a.place)
  const max=ground+Math.min(storeyHeight(h)-2.02,storeyHeight(h)*.5-.18)
  if(a.position.y<=max)return
  a.position.y=max
  a.vy=Math.min(0,a.vy)
}

export function entrance(arena,a){
  if(!a?.alive||!a.grounded||a.drop&&a.drop.stage!=='landed')return null
  const p=a.position
  if(a.place){
    const h=building(arena,a.place)
    if(!h)return null
    const u=p.x-h.x,v=p.z-h.z
    if(!a.inside)return near(u,v-h.depth*.5+1,1.98)?{h,action:'down'}:null
    if(Math.abs(p.y-h.base)<.21&&near(u-mid,v-8.75,2.08))return {h,action:'out'}
    if(Math.abs(p.y-h.y)<.21&&near(u+6.7,v-6.4,1.7))return {h,action:'roof'}
    return null
  }
  let nearest=null,best=2.08**2
  for(const h of buildings(arena)){
    const d=h.door,dx=d.x-p.x,dz=d.z-p.z
    const dist=dx*dx+dz*dz
    if(dist>=best||Math.abs(d.y-p.y)>.85||dist>.48&&!arena.clear(p.x,p.z,d.x,d.z,.11))continue
    best=dist;nearest=h
  }
  return nearest?{h:nearest,action:'enter'}:null
}
export function crossDoor(arena,a,gate=entrance(arena,a)){
  if(!gate)return false
  const {h,action}=gate,p=a.position
  a.inside=action==='down'||action==='enter'
  a.place=action==='out'?0:h.id
  a.yaw=0
  if(action==='down')p.set(h.x-6.7,h.y,h.z+4.25)
  if(action==='enter')p.set(h.x-8.9,h.base,h.z+6.05)
  if(action==='roof')p.set(h.x,h.y,h.z+h.depth*.5-2.25)
  if(action==='out'){
    p.set(h.door.x,h.door.y,h.door.z)
    a.yaw=h.door.yaw
  }
  if(action==='down'||action==='enter')a.pitch=-.18
  else a.pitch=0
  a.moveX=a.moveZ=a.vy=a.speed=a.progress=0
  a.interact=-1;a.sprint=false;a.grounded=true
  a.bot.goal=a.bot.focus=-1;a.bot.active=a.bot.scan=a.bot.stuck=0
  a.bot.route.length=0
  a.bot.lastX=p.x;a.bot.lastZ=p.z
  return true
}

function box(x0,x1,y0,y1,z0,z1){
  return {x0,x1,y0,y1,z0,z1}
}
function deck(h){
  if(roofs.has(h))return roofs.get(h)
  const w=h.width*.5,d=h.depth*.5,y=h.y
  const obstacles=[
    box(-w,w,y-Math.max(.27,h.skirt??0),y,-d,d),
    box(-1.35,1.35,y,y+2.5,d-.9,d),
    box(-w,-w+.12,y,y+.95,-d,d),
    box(w-.12,w,y,y+.95,-d,d),
    box(-w,w,y,y+.95,-d,-d+.12),
    box(-w,w,y,y+.95,d-.12,d)
  ]
  roofs.set(h,obstacles)
  return obstacles
}
export function deckRay(arena,x,y,z,dx,dy,dz,limit=138){
  const high=Math.max(y,y+dy*limit),low=Math.min(y,y+dy*limit)
  const x2=x+limit*dx,z2=z+limit*dz
  for(const h of buildings(arena)){
    if(h.y>high+Math.max(.27,h.skirt??0)||h.y+2.5<low||Math.min(x,x2)>h.x+h.width*.5||Math.max(x,x2)<h.x-h.width*.5||
       Math.min(z,z2)>h.z+h.depth*.5||Math.max(z,z2)<h.z-h.depth*.5)continue
    for(const b of deck(h))limit=Math.min(limit,slabTime(x-h.x,y,z-h.z,dx,dy,dz,b))
  }
  return limit
}
function room(h,i){
  let floors=plans.get(h)
  if(!floors){floors=[];plans.set(h,floors)}
  if(floors[i])return floors[i]
  const boxes=[],bottom=level(h,i),height=storeyHeight(h),top=bottom+height
  const add=(x0,x1,y0,y1,z0,z1)=>boxes.push(box(x0,x1,y0,y1,z0,z1))
  const wall=(x0,x1,z0,z1)=>add(x0,x1,bottom-.16,top,z0,z1)
  const roof=i===h.floors
  const side=roof?-5.6:10,last=roof?6.6:9
  wall(-10.1,-9.96,-9,last)
  wall(side-.04,side+.1,-9,last)
  wall(-10,side,last-.04,last+.1)
  wall(-10,-5.6,-5.57,-5.45)
  wall(-5.68,-5.53,-9,2.5)
  add(-10,side,bottom-.16,bottom,2.5,last)
  if(!roof){
    wall(-5.6,10,-9.1,-8.96)
    add(-5.6,10,bottom-.16,bottom,-9,2.5)
    if(!i)add(mid,-5.6,bottom,bottom+1.06,2.4,2.5)
    if(i+1===h.floors)add(-5.6,10,top-.16,top,-9,9)
    const half=(bottom+top)*.5
    add(-10,-5.6,half-.16,half,-5.5,-2.5)
    for(let j=0;j<14;j++){
      const v=-2.5+5*j/14,next=-2.5+5*(j+1)/14
      const a=half-j*height/28,b=half+(j+1)*height/28
      add(-10,mid,a-.17,a,v,next)
      add(mid,-5.6,b-.17,b,v,next)
      add(mid-.052,mid+.052,a,a+.93,v,next)
      add(mid-.052,mid+.052,b,b+.93,v,next)
    }
    for(const p of furnishings(h,i))add(p.x-p.w*.5,p.x+p.w*.5,bottom,bottom+p.h,p.z-p.d*.5,p.z+p.d*.5)
  }else{
    wall(-10,mid,2.4,2.5)
    add(-10,side,top-.2,top,-5.5,last)
  }
  floors[i]=boxes
  return boxes
}
export function roomRay(h,x,y,z,dx,dy,dz,limit=138){
  if(!h)return limit
  const step=storeyHeight(h)
  const first=clamp(Math.floor((y-h.base)/step),0,h.floors),dir=dy<0?-1:1
  x-=h.x;z-=h.z
  for(let i=first;i>=0&&i<=h.floors;i+=dir){
    const bottom=level(h,i)
    if(dir>0&&bottom-.16>y+dy*limit||dir<0&&bottom+step<y+dy*limit)break
    for(const b of room(h,i)){
      if(dy===0&&(b.y0>y||b.y1<y))continue
      limit=Math.min(limit,slabTime(x,y,z,dx,dy,dz,b))
    }
  }
  return limit
}
export function spaceRay(arena,a,p,d,limit=138){
  if(a.inside)return roomRay(building(arena,a.place),p.x,p.y,p.z,d.x,d.y,d.z,limit)
  const stop=arena.wallDistance(p,d,limit)
  return deckRay(arena,p.x,p.y,p.z,d.x,d.y,d.z,stop)
}
