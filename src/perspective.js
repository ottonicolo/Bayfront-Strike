import {Vector3} from 'three'
import {clamp,slabTime} from './arena.js'
import {angular,eye,look,trace} from './ordnance.js'

const up=new Vector3(0,1,0)
const blockers=new WeakMap()
const pitchOf=a=>clamp(a.pitch+a.punch,-1.56,1.56)
const centerOf=(a,p)=>p.copy(a.position).addScaledVector(up,eye(a))
const edge=(d,x,w)=>d>0?(w-x)/d:d<0?(-w-x)/d:Infinity

function sight(game,origin,forward){
  const {arena,actors,view}=game
  const hit=trace(arena,actors,view,origin,forward)
  if(hit.target)return hit.point
  const stop=Math.min(edge(forward.x,origin.x,arena.width),edge(forward.z,origin.z,arena.depth))
  if(!Number.isFinite(stop)||hit.solid&&hit.distance<=stop)return hit.point
  const distance=stop<hit.distance?stop:arena.wallDistance(origin,forward,stop)
  return hit.point.copy(origin).addScaledVector(forward,distance)
}

export function aimPoint(game){
  const a=game.view
  return sight(game,centerOf(a,new Vector3()),look(a.yaw+a.sway,pitchOf(a)))
}

function cameraSolids(arena){
  let solids=blockers.get(arena)
  if(solids)return solids
  solids=arena.blocks.slice()
  for(const roof of arena.canopies||[]){
    const {x,z,w,d,h}=roof
    solids.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0:h-.072,y1:h+.38})
    for(const s of [-1,1]){
      if(w>=12)solids.push({x0:x-3.28,x1:x+3.28,z0:z+s*d/2-.17,z1:z+s*d/2+.17,y0:h-.73,y1:h})
      if(d>=12)solids.push({z0:z-3.28,z1:z+3.28,x0:x+s*w/2-.17,x1:x+s*w/2+.17,y0:h-.73,y1:h})
    }
  }
  blockers.set(arena,solids)
  return solids
}

function clearance(arena,p,offset,pad,box,sample){
  const {x,y,z}=p,u=offset.x,v=offset.y,w=offset.z
  const border=pad+.187
  let t=Math.min(1,edge(u,x,arena.width-border),edge(w,z,arena.depth-border))
  if(v<0)t=Math.min(t,(pad+.068-y)/v)
  const xmin=x+Math.min(0,u)-pad-.09,xmax=x+Math.max(0,u)+pad+.09
  const zmin=z+Math.min(0,w)-pad-.09,zmax=z+Math.max(0,w)+pad+.09
  const ymin=y+Math.min(0,v)-pad-.08,ymax=y+Math.max(0,v)+pad+.08
  const solids=cameraSolids(arena)
  for(let i=0;i<solids.length;i++){
    const b=solids[i]
    if(b.x0>xmax||b.x1<xmin||b.z0>zmax||b.z1<zmin||b.y0>ymax||b.y1<ymin)continue
    const width=pad+(b.style==='building'?.086:.027)
    box.x0=b.x0-width;box.x1=b.x1+width
    box.z0=b.z0-width;box.z1=b.z1+width
    box.y0=b.y0-pad-.033;box.y1=b.y1+pad+.038
    t=Math.min(t,slabTime(x,y,z,u,v,w,box))
  }
  if(arena.ridges.length){
    for(let i=0;i<4;i++){
      sample.set(x+(i&1?pad:-pad),y-pad-.052,z+(i&2?pad:-pad))
      t=arena.wallDistance(sample,offset,t)
    }
  }
  return clamp(t,0,1)
}

export function followCamera(){
  const eyePos=new Vector3(),forward=new Vector3(),offset=new Vector3(),side=new Vector3()
  const sample=new Vector3(),line=new Vector3(),last=new Vector3()
  const pose={position:new Vector3(),yaw:0,pitch:0,roll:0,third:false}
  const box={x0:0,y0:0,z0:0,x1:0,y1:0,z1:0}
  let subject,level,travel=1,show=false,lateral=1
  function reset(){
    subject=level=null
    travel=1;show=false;lateral=1
  }
  function obstructed(arena,target,t){
    sample.copy(eyePos).addScaledVector(offset,t)
    line.subVectors(target,sample)
    return arena.wallDistance(sample,line,1)<.9999999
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
    const changed=subject!==a||level!==arena||last.distanceToSquared(eyePos)>9
    subject=a;level=arena;last.copy(eyePos)
    if(changed){travel=1;show=true;lateral=1}
    const down=clamp((-pitch-.28)/.54,0,1)
    const rise=clamp((pitch-.92)/.32,0,1)
    const tilt=down*down*(3-2*down)
    const blend=1-clamp(Math.max(a.ads/.618,(-pitch-.74)/.25,(pitch-1.18)/.25),0,1)
    const hip=blend*blend*(3-2*blend)
    if(!hip)return pose
    const tangent=Math.tan(fov*Math.PI/360)
    const span=Math.max(1.041,.819/Math.max(.385,aspect))
    const rear=clamp(span/tangent,1.14,3.31)*(1-.065*a.crouch)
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
      room=clearance(arena,eyePos,offset,pad,box,sample)
    }
    function probe(amount){
      const x=(shoulder+.285*tilt)*amount,y=.058+.474*(1-amount)+.37*tilt
      seat(x,y)
      if(room*rear>.615&&room*radius<.385&&range>3){
        const lift=Math.sqrt(Math.max(0,(.385/room)**2-x*x))
        seat(x,Math.min(Math.max(.736,1.94-aspect),lift))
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
    if(!show){
      travel=0
      return pose
    }
    travel=Math.min(room,travel+(room-travel)*recovery)
    let distance=travel*hip<room?visibleDistance(arena,target,travel*hip):room
    if(held&&hip===1&&(gap(distance)<safety+.008||distance*rear<.60))distance=travel=room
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
