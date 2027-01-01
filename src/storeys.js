import {clamp,radius,slabTime} from './arena.js'
import {buildings,building,indoorLocal,indoorPoint,arenaFor} from './places.js'
import {groundStep} from './terrain.js'
import {exteriorLevel,roofStep} from './roof-walk.js'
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
  const {u,v}=indoorLocal(h,p.x,p.z)
  const fraction=u>=-5.6||v>=2.5?0:v<=-2.5?.5:u<mid?(2.5-v)*.1:.5+(v+2.5)*.1
  return clamp(Math.round((p.y-h.base)/storeyHeight(h)-fraction)+fraction,0,h.floors)
}
export function surfaceAt(h,p,inside=true){
  if(!inside)return exteriorLevel(arenaFor(h),h,p)
  const floor=stairProgress(h,p),base=level(h,floor)
  if(!Number.isInteger(floor)||floor===h.floors||p.y-base<.24)return base
  const {u,v}=indoorLocal(h,p.x,p.z)
  if(u< -5.6)return base
  let top=0
  for(const b of furnishings(h,floor)){
    if(b.h>top&&base+b.h<=p.y+.119&&b.h<=headroom(h)&&Math.abs(u-b.x)<b.w*.5+bodyWidth&&Math.abs(v-b.z)<b.d*.5+bodyWidth)top=b.h
  }
  return base+top
}
const headroom=h=>Math.min(storeyHeight(h)-1.91,storeyHeight(h)*.5-.16)
const obstacles=new WeakMap(),empty=[]
const margin=.7,across=12
const sector=x=>clamp(Math.floor(x*.5)+across/2,0,across-1)
function nearbyFurniture(h,i,u,v,pad){
  if(pad>=margin)return furnishings(h,i)
  let floors=obstacles.get(h)
  if(!floors){floors=[];obstacles.set(h,floors)}
  let cells=floors[i]
  if(!cells){
    cells=floors[i]=new Array(across*across)
    for(const b of furnishings(h,i)){
      const x0=sector(b.x-b.w*.5-margin),x1=sector(b.x+b.w*.5+margin)
      const z0=sector(b.z-b.d*.5-margin),z1=sector(b.z+b.d*.5+margin)
      for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)(cells[across*z+x]??=[]).push(b)
    }
  }
  return cells[across*sector(v)+sector(u)]??empty
}
export function canStand(h,i,u,v,pad=bodyWidth,feet=0){
  if(!i&&h.plan&&v>9-pad){
    const {entry,end,left,right}=h.plan
    if(u<left+pad||u>right-pad||v>end+eps)return false
    if(v<9+pad&&Math.abs(u-mid)>1.1-pad)return false
    if(v>end-pad&&Math.abs(u-entry)>1.1-pad)return false
    return true
  }
  if(i===h.floors&&v>6.6-pad)return Math.abs(u+6.7)<=1-pad&&v<=6.6+eps
  if(u< -10+pad||u>10-pad||v< -9+pad||v>9-pad)return false
  if(u< -5.6+pad&&v< -5.5+pad)return false
  if(Math.abs(u+5.6)<pad&&v<2.5+pad)return false
  if(u< -5.6&&Math.abs(u-mid)<pad&&Math.abs(v)<2.5+pad)return false
  if(u< -5.6&&v<2.5+pad&&v>2.5-pad){
    if(i===h.floors&&u<mid||i===0&&u>mid)return false
  }
  if(i===h.floors&&(u> -5.6-pad||v>6.6-pad))return false
  if(u>=-5.6&&i<h.floors){
    for(const b of nearbyFurniture(h,i,u,v,pad)){
      if(Math.abs(u-b.x)<b.w*.5+pad&&Math.abs(v-b.z)<b.d*.5+pad&&(b.h>feet||b.h>headroom(h)))return false
    }
  }
  return true
}
export function validPlace(arena,a){
  return validPosition(building(arena,a.place),a)
}
export function validPosition(h,a){
  if(!h)return false
  const p=a.position
  const delta=p.y-surfaceAt(h,p,a.inside)
  if(!Number.isFinite(delta)||delta<-.055)return false
  if(!a.inside)return a.grounded?delta<=.085:p.y<=Math.max(h.y+2.5,p.y-delta)+1.7
  if(delta>(a.grounded?.085:1.7))return false
  const {u,v}=indoorLocal(h,p.x,p.z)
  const floor=storey(h,p)
  if(!canStand(h,floor,u,v,bodyWidth-.01,p.y-level(h,floor)+.055))return false
  const t=stairProgress(h,p)
  if(u<-5.6&&v<2.5&&(t===0||t===h.floors))return false
  return true
}
const approaches=new WeakMap()
const cell=(x,z)=>Math.floor(x/4)+Math.floor(z/4)*1024
function nearbyDoor(arena,x,z){
  let lanes=approaches.get(arena)
  if(!lanes){
    lanes=new Map()
    for(const h of buildings(arena)){
      const {x,z}=h.door
      for(let i=Math.floor((x-2)/4);i<=Math.floor((x+2)/4);i++){
        for(let j=Math.floor((z-2)/4);j<=Math.floor((z+2)/4);j++){
          const k=i+j*1024
          if(!lanes.has(k))lanes.set(k,[])
          lanes.get(k).push(h)
        }
      }
    }
    approaches.set(arena,lanes)
  }
  return lanes.get(cell(x,z))
}
function enterable(h,a,ox,oz,top){
  const p=a.position,{c,s,hatch}=h.plan
  const gate=top?hatch:h.door
  if(Math.abs(p.y-gate.y)>.34)return false
  const before=(ox-gate.x)*s+(oz-gate.z)*c
  const after=(p.x-gate.x)*s+(p.z-gate.z)*c
  if(before< -eps||after>=0||after>=before)return false
  return Math.abs((p.x-gate.x)*c-(p.z-gate.z)*s)<=(top?1:1.1)-bodyWidth
}
function change(a,id,inside){
  a.place=id;a.inside=inside
  a.interact=-1;a.progress=0
  if(a.bot){
    a.bot.goal=a.bot.focus=-1
    a.bot.active=a.bot.scan=a.bot.stuck=0
    a.bot.route.length=0
    a.bot.lastX=a.position.x;a.bot.lastZ=a.position.z
  }
}
export function resolvePlace(arena,a,x,z,dt=1/120){
  const p=a.position
  if(!a.place){
    const lanes=nearbyDoor(arena,p.x,p.z)
    if(lanes&&a.alive&&(!a.drop||a.drop.stage==='landed')){
      for(const h of lanes)if(enterable(h,a,x,z,false)){
        change(a,h.id,true)
        return h.base
      }
    }
    return groundStep(arena,a,x,z,dt)
  }
  const h=building(arena,a.place)
  if(!h)return p.y
  if(!a.inside){
    if(enterable(h,a,x,z,true)){
      change(a,h.id,true)
      return h.y
    }
    return roofStep(arena,h,a,x,z,dt)
  }
  const {u,v}=indoorLocal(h,p.x,p.z),{u:ou,v:ov}=indoorLocal(h,x,z)
  const i=storey(h,p),top=i===h.floors,{entry,end}=h.plan
  const threshold=top?6.6:end
  if((top||!i)&&v>=threshold&&ov<=threshold+eps&&v>ov&&
     Math.abs(u-(top?-6.7:entry))<=(top?1:1.1)-bodyWidth&&p.y-level(h,i)<.35){
    change(a,top?h.id:0,false)
    return top?h.y:groundStep(arena,a,x,z,dt)
  }
  const feet=p.y-level(h,i)+.115
  const nextU=canStand(h,i,u,ov,bodyWidth,feet)?u:ou
  const nextV=canStand(h,i,nextU,v,bodyWidth,feet)?v:ov
  if(u!==nextU||v!==nextV){
    const q=indoorPoint(h,nextU,nextV)
    p.x=q.x;p.z=q.z
  }
  return surfaceAt(h,p)
}
export function limitJump(arena,a,ground){
  const h=building(arena,a.place)
  const max=Math.max(ground,level(h,stairProgress(h,a.position))+(a.flying?Math.min(1.65,headroom(h)):headroom(h)))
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
    const {u,v}=indoorLocal(h,p.x,p.z)
    if(!a.inside)return near(u+6.7,v-6.6,1.98)?{h,action:'down'}:null
    if(Math.abs(p.y-h.base)<.21&&near(u-h.plan.entry,v-h.plan.end,2.08))return {h,action:'out'}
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
function box(x0,x1,y0,y1,z0,z1){
  return {x0,x1,y0,y1,z0,z1}
}
function deck(h){
  if(roofs.has(h))return roofs.get(h)
  const w=h.width*.5,d=h.depth*.5,y=h.y
  const obstacles=[
    box(-w,w,y-Math.max(.27,h.skirt??0),y,-d,d),
    box(-w,-w+.12,y,y+.14,-d,d),
    box(w-.12,w,y,y+.14,-d,d),
    box(-w,w,y,y+.14,-d,-d+.12),
    box(-w,w,y,y+.14,d-.12,d)
  ]
  const hatch=(u0,u1,v0,v1,lo,hi)=>{
    const a=indoorPoint(h,u0-6.7,v0+6.6),b=indoorPoint(h,u1-6.7,v1+6.6)
    obstacles.push(box(Math.min(a.x,b.x)-h.x,Math.max(a.x,b.x)-h.x,y+lo,y+hi,Math.min(a.z,b.z)-h.z,Math.max(a.z,b.z)-h.z))
  }
  hatch(-1.35,-1,-.9,0,0,2.5)
  hatch(1,1.35,-.9,0,0,2.5)
  hatch(-1,1,-.9,0,2.1,2.5)
  hatch(-1,1,-.9,-.84,0,2.1)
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
  if(roof||!i){
    const u=roof?-6.7:mid,w=roof?1:1.1
    wall(-10,u-w,last-.04,last+.1)
    wall(u+w,side,last-.04,last+.1)
    add(u-w,u+w,bottom+2.1,top,last-.04,last+.1)
    if(!i){
      const {left,right,end,entry}=h.plan
      wall(left-.1,left,9,end)
      wall(right,right+.1,9,end)
      wall(left,entry-1.1,end,end+.1)
      wall(entry+1.1,right,end,end+.1)
      wall(left,mid-1.1,8.96,9)
      wall(mid+1.1,right,8.96,9)
      add(entry-1.1,entry+1.1,bottom+2.1,top,end,end+.1)
      add(left,right,bottom-.16,bottom,9,end)
      add(left,right,top-.16,top,9,end)
    }
  }else wall(-10,side,last-.04,last+.1)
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
  const {u,v}=indoorLocal(h,x,z),{c,s}=h.plan
  x=u;z=v
  const du=c*dx-s*dz
  dz=s*dx+c*dz;dx=du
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
  const stop=arena.wallDistance(p,d,limit,!!a.divinity)
  return deckRay(arena,p.x,p.y,p.z,d.x,d.y,d.z,stop)
}
