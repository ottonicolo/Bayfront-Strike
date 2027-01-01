import {Vector3} from 'three'
import {clamp} from './arena.js'
import {angular,eye,look,trace} from './ordnance.js'
import {spaceRay} from './storeys.js'
import {powers} from './divinity.js'
import {building,buildings} from './places.js'

const up=new Vector3(0,1,0)
const pitchOf=a=>clamp(a.pitch+a.punch,-1.56,1.56)
const centerOf=(a,p)=>p.copy(a.position).addScaledVector(up,eye(a))
const edge=(d,x,w)=>d>0?(w-x)/d:d<0?(-w-x)/d:Infinity

function doorwaySpace(arena,a){
  const p=a.position
  function range(h){
    const gate=a.place&&Math.abs(p.y-h.y)<2?h.plan.hatch:h.door
    if(Math.abs(p.y-gate.y)>2)return Infinity
    const dx=p.x-gate.x,dz=p.z-gate.z
    const side=Math.max(0,Math.abs(dx*h.plan.c-dz*h.plan.s)-1.1)
    return Math.hypot(side,dx*h.plan.s+dz*h.plan.c)
  }
  if(a.place)return range(building(arena,a.place))
  let nearest=Infinity
  for(const h of buildings(arena)){
    if(Math.abs(h.door.x-p.x)<5&&Math.abs(h.door.z-p.z)<5)nearest=Math.min(nearest,range(h))
  }
  return nearest
}

function sight(game,origin,forward){
  const {arena,actors,view}=game
  if(view.divinity)return trace(arena,actors,view,origin,forward,powers[view.divinity].range).point
  const hit=trace(arena,actors,view,origin,forward)
  if(hit.target||view.inside)return hit.point
  const stop=Math.min(edge(forward.x,origin.x,arena.width),edge(forward.z,origin.z,arena.depth))
  if(!Number.isFinite(stop)||hit.solid&&hit.distance<=stop)return hit.point
  const distance=stop<hit.distance?stop:spaceRay(arena,view,origin,forward,stop)
  return hit.point.copy(origin).addScaledVector(forward,distance)
}

export function aimPoint(game){
  const a=game.view
  return sight(game,centerOf(a,new Vector3()),look(a.yaw+a.sway,pitchOf(a)))
}

function clearance(arena,actor,p,offset,pad,sample){
  const border=pad+.077
  let t=actor.inside?1:Math.min(1,edge(offset.x,p.x,arena.width-border),edge(offset.z,p.z,arena.depth-border))
  if(t<=0)return 0
  t=spaceRay(arena,actor,p,offset,t)
  const space=pad+.03
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    sample.set(p.x+i*space,p.y-space,p.z+j*space)
    t=spaceRay(arena,actor,sample,offset,t)
    sample.y=p.y+space
    t=spaceRay(arena,actor,sample,offset,t)
    if(!t)return 0
  }
  return clamp(t-.001,0,1)
}

export function followCamera(){
  const eyePos=new Vector3(),forward=new Vector3(),offset=new Vector3(),side=new Vector3()
  const sample=new Vector3(),line=new Vector3(),last=new Vector3()
  const pose={position:new Vector3(),yaw:0,pitch:0,roll:0,third:false}
  let subject,level,space,travel=1,show=false,lateral=1,sky=0
  function reset(){
    subject=level=null
    travel=1;show=false;lateral=1
  }
  function obstructed(arena,target,t){
    sample.copy(eyePos).addScaledVector(offset,t)
    line.subVectors(target,sample)
    return spaceRay(arena,subject,sample,line,1)<.9999999
  }
  function visibleDistance(arena,target,limit){
    if(!obstructed(arena,target,limit))return limit
    let near=0,far=limit
    for(let i=0;i<8;i++){
      const middle=(near+far)*.5
      if(obstructed(arena,target,middle))far=middle
      else near=middle
    }
    return near
  }
  function update(game,third,dt=1/60,aspect=16/9,fov=72){
    const a=game.view,arena=game.arena,held=pose.third
    const yaw=a.yaw+a.sway,pitch=pitchOf(a)
    centerOf(a,eyePos)
    pose.position.copy(eyePos)
    pose.yaw=yaw;pose.pitch=pitch;pose.roll=0;pose.third=false
    if(!third||!a.alive){
      reset()
      const fall=a.alive?0:Math.min(1,a.death*2.5)
      pose.position.y-=eye(a)*fall*.54
      pose.roll=-fall*.16
      return pose
    }
    const spaceId=a.inside?a.place:0
    const changed=subject!==a||level!==arena||space!==spaceId||last.distanceToSquared(eyePos)>9
    subject=a;level=arena;space=spaceId;last.copy(eyePos)
    const airborne=a.divinity&&a.flying?1:0
    if(changed){travel=1;show=true;lateral=1;sky=airborne}
    else sky+=(airborne-sky)*(1-Math.exp(-8*clamp(dt,0,.1)))
    const down=clamp((-pitch-.28)/.54,0,1)
    const rise=clamp((pitch-.92)/.32,0,1)
    const tilt=down*down*(3-2*down)
    const blend=1-clamp(Math.max(a.ads/.618,(-pitch-.74)/.25,(pitch-1.18)/.25),0,1)
    const clearanceToDoor=clamp((doorwaySpace(arena,a)-.08)/2.4,0,1)
    const shift=Math.min(blend,clearanceToDoor)
    const hip=shift*shift*(3-2*shift)
    if(!hip)return pose
    const tangent=Math.tan(fov*Math.PI/360)
    const span=Math.max(1.041,.819/Math.max(.385,aspect))
    let rear=clamp(span/tangent,1.14,3.31)*(1-.065*a.crouch)+sky*clamp(1.235/tangent,1.1,2.06)
    const shoulder=clamp(.512*aspect,.491,.73)
    const pad=clamp(.065/(arena.scale||1)*Math.sqrt(1+tangent*tangent*(1+aspect*aspect))+.032,.174,.308)
    look(yaw,pitch,forward)
    side.set(Math.cos(yaw),0,-Math.sin(yaw))
    const target=sight(game,eyePos,forward)
    const recovery=1-Math.exp(-11*clamp(dt,0,.1))
    const range=eyePos.distanceTo(target)
    let radius,room
    function seat(x,y){
      radius=Math.hypot(x,y)
      offset.crossVectors(side,forward).multiplyScalar(y).addScaledVector(forward,-rear).addScaledVector(side,x)
      room=clearance(arena,a,eyePos,offset,pad,sample)
    }
    function probe(amount){
      const x=(shoulder+.285*tilt+sky*.38)*amount,y=.058+.474*(1-amount)+.37*tilt+sky*.186
      seat(x,y)
      if(room*rear>.615&&range>1.15){
        const gap=.385*(range+room*rear)/Math.sqrt(range*range-.385**2)
        if(room*radius<gap){
          const lift=Math.sqrt(Math.max(0,(gap/room)**2-x*x))
          seat(x,Math.min(Math.max(.736,1.94-aspect),lift))
        }
      }
      return !obstructed(arena,target,room)
    }
    lateral=1-lateral<.001?1:lateral+(1-lateral)*recovery
    if(!probe(lateral)){
      let outside=null
      for(const side of [.045,0,-.045]){
        if(probe(side)){outside=side;break}
      }
      if(outside!==null){
        let lo=outside,hi=lateral
        for(let i=0;i<7;i++){
          const m=(lo+hi)*.5
          if(probe(m))lo=m
          else hi=m
        }
        lateral=lo
        probe(lateral)
      }else{
        lateral=1
        probe(lateral)
        room=visibleDistance(arena,target,room)
      }
    }
    const gap=t=>radius*t*range/Math.max(.001,Math.hypot(range+rear*t,radius*t))
    const near=clamp((3.14-range)/1.89,0,1)
    const safety=.286+(.178+.233*near+(a.weapon==='marksman'?.145:0))*tilt+.216*rise
    show=show?room*rear>.615&&gap(room)>safety:room*rear>.748&&gap(room)>safety+.032
    if(!show&&room<.92&&room*rear>.74&&range>1.15){
      rear=room*rear-.03
      if(!probe(lateral))room=visibleDistance(arena,target,room)
      show=room*rear>.70&&gap(room)>safety+.025
    }
    if(!show){
      travel=0
      return pose
    }
    travel=Math.min(room,travel+(room-travel)*recovery)
    let distance=travel*hip<room?visibleDistance(arena,target,travel*hip):room
    if(held&&hip===1&&(gap(distance)<safety+.008||distance*rear<.60))distance=travel=room
    if(clearanceToDoor<1)distance=Math.min(distance,clearanceToDoor*2.4/Math.max(.001,Math.hypot(offset.x,offset.z)))
    pose.position.addScaledVector(offset,distance)
    pose.third=distance*rear>.589&&gap(distance)>safety
    line.subVectors(target,pose.position)
    const turn=angular(Math.atan2(-line.x,-line.z)-yaw)
    pose.yaw=yaw+turn
    pose.pitch=Math.atan2(line.y,Math.hypot(line.x,line.z))
    pose.roll=clamp((Math.abs(pitch)-.78)/.62,0,1)*Math.atan2(Math.sin(turn)*Math.sin(pose.pitch),Math.cos(turn))
    return pose
  }
  return {update,reset}
}
