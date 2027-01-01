import {sameSpace,spaceRay} from './storeys.js'
import {divineTimers} from './divinity.js'
import {Vector3} from 'three'
import {clamp,slabTime} from './arena.js'

export const gear={
  rifle:{name:'Kestrel',code:'R-24',price:1650,mag:24,delay:.118,reload:1.975,body:30,fall:.0075,max:35,spread:.006,move:.018,kick:.013,zoom:1.54,auto:true},
  smg:{name:'Swift',code:'S-32',price:1100,mag:32,delay:.078,reload:1.55,body:22,fall:.013,max:18,spread:.009,move:.014,kick:.009,zoom:1.28,auto:true},
  marksman:{name:'Harrier',code:'M-10',price:2250,mag:10,delay:.498,reload:2.29,body:81,fall:.003,max:52,spread:.018,move:.036,kick:.034,zoom:3.17,auto:false},
  pistol:{name:'Finch',code:'P-12',price:0,mag:12,delay:.207,reload:1.275,body:27,fall:.011,max:23,spread:.009,move:.014,kick:.016,zoom:1.24,auto:false}
}
export const loadout=Object.keys(gear)
export const mains=loadout.slice(0,3)
export const supply=()=>loadout.map(k=>[gear[k].mag,gear[k].mag*3])
export const side=i=>i===0?1:-1
export const eye=a=>1.61-.6*a.crouch
export const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const angular=v=>Math.atan2(Math.sin(v),Math.cos(v))
export const lerp=(a,b,k)=>a+(b-a)*k
export const ease=(d,s)=>1-Math.exp(-d*s)
export function look(yaw,pitch,v=new Vector3()){
  const cos=Math.cos(pitch)
  return v.set(-Math.sin(yaw)*cos,Math.sin(pitch),-Math.cos(yaw)*cos)
}
export function body(id,team,name){
  return {
    id,name,team,place:0,inside:false,useHeld:false,position:new Vector3(),yaw:0,pitch:0,speed:0,crouch:0,grounded:true,sprint:false,moveX:0,moveZ:0,vy:0,
    fire:10,hit:10,death:10,hp:100,shield:0,alive:true,respawn:0,grace:0,weapon:'rifle',primary:'rifle',ammo:supply(),
    reload:0,draw:1,bloom:0,shots:0,ads:0,punch:0,sway:0,kills:0,deaths:0,assists:0,streak:0,best:0,heads:0,
    progress:0,interact:-1,credits:0,objectives:0,damage:0,fired:0,hits:0,attackers:Array(10).fill(0),
    step:0,spotted:0,bot:{focus:-1,route:[],goal:-1,active:0,scan:0,fireDelay:0,strafe:0,side:1,walk:0,stuck:0,lastX:0,lastZ:0,searchX:0,searchZ:0,memory:0,hearing:0,lane:0,hesitate:0,engaged:0}
  }
}
const hitbox={x0:0,x1:0,y0:0,y1:0,z0:0,z1:0}
function intersect(p,dir,a,range){
  const t=a.position
  const u=t.x-p.x,v=t.y+eye(a)-p.y,w=t.z-p.z
  const along=u*dir.x+v*dir.y+w*dir.z
  if(along< -1.5||along>range+2)return null
  const head=.237**2-u*u-v*v-w*w+along*along
  const far=head>=0?along-Math.sqrt(head):Infinity
  const waist=t.y+.65-.31*a.crouch
  hitbox.x0=t.x-.328;hitbox.x1=t.x+.328
  hitbox.z0=t.z-.304;hitbox.z1=t.z+.304
  hitbox.y0=waist;hitbox.y1=t.y+eye(a)-.172
  const core=slabTime(p.x,p.y,p.z,dir.x,dir.y,dir.z,hitbox)
  if(far>=0&&far<=core+.035&&far<range)return {distance:far,part:'head'}
  if(core<range)return {distance:core,part:'body'}
  hitbox.x0+=.075;hitbox.x1-=.075;hitbox.z0+=.07;hitbox.z1-=.07
  hitbox.y0=t.y;hitbox.y1=waist
  const leg=slabTime(p.x,p.y,p.z,dir.x,dir.y,dir.z,hitbox)
  return leg<range?{distance:leg,part:'legs'}:null
}
export function trace(arena,actors,source,from,dir,range=138){
  const barrier=spaceRay(arena,source,from,dir,range)
  let distance=barrier,target=null,part=''
  for(const a of actors){
    if(!a.alive||a.drop&&a.drop.stage!=='landed'||a.team===source.team||!sameSpace(source,a))continue
    const result=intersect(from,dir,a,distance)
    if(result){target=a;distance=result.distance;part=result.part}
  }
  const point=from.clone().addScaledVector(dir,distance)
  return {distance,point,part,target,solid:!target&&barrier<range-.01}
}
export function deviation(a){
  const g=gear[a.weapon],fast=clamp(a.speed/4,0,1.45)
  return (g.spread*(1-a.ads*.937)+fast*g.move*(1-.59*a.ads)+a.bloom*(1-.48*a.ads))*(1-.32*a.crouch)+(a.grounded?0:.064)
}
export function damage(g,part,d){
  const impact=part==='head'?2.45:part==='legs'?.72:1
  return Math.max(1,Math.round(g.body*impact*clamp(1-g.fall*Math.max(0,d-g.max),.55,1)))
}
export const chamber=a=>a.ammo[loadout.indexOf(a.weapon)]
export function equip(a,k){
  if(a.divinity||!a.alive||a.progress>0||k===a.weapon||k!=='pistol'&&k!==a.primary)return false
  a.reload=0;a.weapon=k;a.draw=0;a.ads=0;a.shots=0;a.bloom=0
  return true
}
export function reload(a){
  if(a.divinity||!a.alive||a.progress>0||a.reload||a.draw<.94)return false
  const [mag,reserve]=chamber(a)
  if(mag>=gear[a.weapon].mag||!reserve)return false
  a.reload=.0001
  return true
}
export function service(a,dt,infinite=false){
  const g=gear[a.weapon]
  a.hit+=dt;a.fire+=dt;a.death+=dt
  if(a.divinity)divineTimers(a,dt)
  a.grace=Math.max(0,a.grace-dt)
  a.spotted=Math.max(0,a.spotted-dt)
  a.draw=Math.min(1,a.draw+dt*3.44)
  a.bloom=Math.max(0,a.bloom-dt*(a.fire>.166?.141:.016))
  a.punch*=Math.exp(-dt*9.8);a.sway*=Math.exp(-dt*8.3)
  if(a.fire>g.delay+.197)a.shots=0
  if(a.reload){
    a.reload+=dt/g.reload
    if(a.reload>=1){
      const slot=chamber(a),n=Math.min(slot[1],g.mag-slot[0])
      slot[0]+=n
      if(!infinite)slot[1]-=n
      a.reload=0
    }
  }
}
