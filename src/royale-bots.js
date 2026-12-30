import {clamp} from './arena.js'
import {angular,chamber,ease,equip,gear,lerp,near} from './ordnance.js'
import {approach,visible} from './squad.js'

const skill={
  easy:{sense:.79,precision:.093,gap:.52,pace:.88,range:42},
  normal:{sense:.54,precision:.064,gap:.374,pace:1,range:53},
  expert:{sense:.31,precision:.039,gap:.26,pace:1.07,range:62}
}
const square=(x,z)=>x*x+z*z
const tau=Math.PI*2

function sense(game,a,bins,opts){
  const {heads,link,col,row,columns}=bins,p=a.position,b=a.bot,r=opts.range
  const patience=((game.startingSeed+Math.imul(a.id,739))%23)/23
  const seek=game.zone.stage>3?r:Math.min(r,r*(.39+patience*.22+(game.zone.stage-1)*.19))
  const x0=col(p.x-r),x1=col(p.x+r),z0=row(p.z-r),z1=row(p.z+r)
  let best=null,score=Infinity,sound=null,range=Infinity
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    for(let id=heads[z*columns+x];id>=0;id=link[id]){
      const other=game.actors[id]
      if(other===a||!other.alive||other.grace>0)continue
      const dx=p.x-other.position.x,dz=p.z-other.position.z
      const dist2=dx*dx+dz*dz
      if(dist2>r*r)continue
      const soundRange=other.fire<.47?38:other.speed>3.5&&other.crouch<.4?(other.sprint?12:6):1.36
      const yaw=Math.abs(angular(Math.atan2(dx,dz)-a.yaw))
      const hidden=id!==b.focus&&other.fire>.38&&dist2>seek*seek
      if(hidden||yaw>(id===b.focus?1.63:1.26)||!visible(game.arena,a,other)){
        if(dist2<soundRange*soundRange&&dist2<range){sound=other;range=dist2}
        continue
      }
      const value=Math.sqrt(dist2)+yaw*6-(id===b.focus?7:0)-(other.fire<.47?4:0)
      if(value<score){best=other;score=value}
    }
  }
  if(!best){
    b.focus=-1;b.engaged=0;b.hesitate=0
    if(sound&&b.hearing<=0){
      b.searchX=clamp(Math.round(sound.position.x)||0,-game.arena.width,game.arena.width)
      b.searchZ=clamp(Math.round(sound.position.z)||0,-game.arena.depth,game.arena.depth)
      b.hearing=.93;b.memory=2.29;b.active=Math.min(.33,b.active)
    }
    return
  }
  if(b.focus!==best.id){
    b.fireDelay=opts.sense*(.86+game.random()*.64)
    b.focus=best.id;b.engaged=0;b.hesitate=0;b.strafe=0
  }
  b.searchX=best.position.x;b.searchZ=best.position.z
  b.memory=2.44;b.hearing=0
}

function retreat(zone,p){
  const margin=zone.radius-Math.hypot(p.x-zone.x,p.z-zone.z)
  if(margin<Math.min(zone.radius*.26,15))return true
  const target=Math.hypot(p.x-zone.nextX,p.z-zone.nextZ)-zone.nextRadius
  if(target<0)return false
  return zone.closing||zone.seconds<target*.21+4
}

function destination(game,a,urgent){
  const {arena,zone}=game,{x,z}=a.position,b=a.bot
  const cx=zone.nextX,cz=zone.nextZ,r=zone.nextRadius
  if(urgent||r<8){
    const angle=Math.atan2(z-cz,x-cx)+(game.random()-.5)*1.23
    const reach=Math.max(0,r*(.25+game.random()*.52)-1)
    return arena.nearest(cx+Math.cos(angle)*reach,cz+Math.sin(angle)*reach)
  }
  let item=null,dist2=(a.hp<65?34:20)**2
  if(a.hp<92||a.shield<34||chamber(a)[1]<gear[a.weapon].mag){
    for(const q of game.loot){
      const d=square(x-q.x,z-q.z)
      if(d>=dist2||square(q.x-zone.x,q.z-zone.z)>zone.radius**2)continue
      if(!arena.clear(x,z,q.x,q.z,.33))continue
      dist2=d;item=q
    }
  }
  if(item)return arena.nearest(item.x,item.z)
  if(b.walk>0&&b.memory>0){
    const turn=Math.atan2(z-b.searchZ,x-b.searchX)+(game.random()-.5)*1.9
    const here=12+game.random()*9
    return arena.nearest(x+Math.cos(turn)*here,z+Math.sin(turn)*here)
  }
  if(b.memory>0&&square(x-b.searchX,z-b.searchZ)>6)return arena.nearest(b.searchX,b.searchZ)
  let value=Infinity,id=-1
  for(let i=0;i<5;i++){
    const angle=game.random()*tau,reach=13+game.random()*26
    const node=arena.nodes[arena.nearest(x+reach*Math.cos(angle),z+reach*Math.sin(angle))]
    if(!node)continue
    const score=Math.abs(near(node,a.position)-25)+Math.hypot(node.x-cx,node.z-cz)*.17+
      (node.kind==='cover'?-6:0)+game.random()*10
    if(score<value){value=score;id=node.id}
  }
  return id
}

function travel(game,a,dt,urgent,rate){
  const {arena}=game,p=a.position,b=a.bot
  const listen=b.hearing>0
  b.active-=dt
  if(b.active<=0){
    const goal=destination(game,a,urgent)
    if(goal>=0&&(goal!==b.goal||!b.route.length)){
      b.goal=goal
      b.route=arena.path(p.x,p.z,goal)
      b.stuck=0;b.lastX=p.x;b.lastZ=p.z
    }
    b.active=(urgent?1.22:2.43)+game.random()*1.11
  }
  if(listen){
    const yaw=Math.atan2(p.x-b.searchX,p.z-b.searchZ)
    a.yaw+=clamp(angular(yaw-a.yaw),-dt*5,dt*5)
  }
  a.pitch=lerp(a.pitch,0,ease(dt,7.8))
  let n=arena.nodes[b.route[0]]
  if(!n){a.moveX=a.moveZ=0;return}
  let distance=near(p,n)
  const following=arena.nodes[b.route[1]]
  if(distance<.24||following&&distance<1.35&&arena.clear(p.x,p.z,following.x,following.z,.39)){
    b.route.shift()
    n=arena.nodes[b.route[0]]
    if(!n){a.moveX=a.moveZ=0;b.active=Math.min(b.active,.24);return}
    distance=near(p,n)
  }
  b.stuck+=dt
  if(b.stuck>.58){
    if(square(b.lastX-p.x,b.lastZ-p.z)<.4){
      b.route=[];b.active=.04+game.random()*.19
    }
    b.lastX=p.x;b.lastZ=p.z;b.stuck=0
  }
  const dx=n.x-p.x,dz=n.z-p.z,speed=Math.min(rate,distance/dt)/Math.max(.01,distance)
  a.moveX=lerp(a.moveX,dx*speed,ease(dt,26))
  a.moveZ=lerp(a.moveZ,dz*speed,ease(dt,26))
  if(!listen){
    const yaw=Math.atan2(-dx,-dz)
    a.yaw+=clamp(angular(yaw-a.yaw),-dt*5.23,dt*5.23)
  }
}

export function thinkRoyale(game,a,bins,dt){
  const b=a.bot,opts=skill[game.level]
  b.walk=Math.max(0,b.walk-dt)
  b.hearing=Math.max(0,b.hearing-dt)
  b.memory=Math.max(0,b.memory-dt)
  b.fireDelay=Math.max(0,b.fireDelay-dt)
  b.scan-=dt
  if(b.scan<=0){
    b.scan=.16+game.random()*.133
    sense(game,a,bins,opts)
  }
  const target=game.actors[b.focus]
  const danger=target?.alive&&target.grace<=0&&visible(game.arena,a,target)
  if(!danger){
    b.focus=-1
    a.ads=lerp(a.ads,0,ease(dt,10))
  }
  const [n,reserve]=chamber(a)
  if(!n&&danger&&a.weapon!=='pistol'&&a.ammo[3][0])equip(a,'pistol')
  else if(!danger&&a.weapon==='pistol'&&a.ammo[['rifle','smg','marksman'].indexOf(a.primary)].some(Boolean))equip(a,a.primary)
  else if((!n||(!danger&&n<gear[a.weapon].mag*.51))&&reserve)game.reload(a)
  const urgent=retreat(game.zone,a.position)
  const unsafe=square(a.position.x-game.zone.x,a.position.z-game.zone.z)>game.zone.radius**2
  const distance=danger?near(a.position,target.position):Infinity
  if(danger&&!urgent&&distance>5&&b.walk<=0&&(a.hp<40&&a.hit<.51||a.reload&&a.reload<.23)){
    b.walk=2.07+game.random()*1.71
    b.route=[];b.active=0
  }
  a.sprint=false
  if(danger&&(!urgent||distance<(unsafe?7:17))&&(b.walk<=0||distance<5)&&chamber(a).some(Boolean)){
    approach(game,a,dt,target,opts)
    if(b.route.length){b.route=[];b.active=0}
  }else{
    a.sprint=(urgent||b.walk>0)&&!a.reload
    const speed=a.sprint?6.56:a.reload?3.17:game.time<8?2.81:3.85
    travel(game,a,dt,urgent,speed*opts.pace)
  }
}
