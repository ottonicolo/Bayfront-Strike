import {personality} from './roster.js'
import {travelBuilding} from './indoor-ai.js'
import {sameSpace} from './storeys.js'
import {building} from './places.js'
import {exitReserve,safeWindow,shelterTime} from './patrol.js'
import {clamp} from './arena.js'
import {angular,chamber,ease,equip,gear,lerp,near} from './ordnance.js'
import {approach,visible} from './squad.js'

export const skill={
  friendly:{sense:1.19,precision:.133,gap:.69,pace:.79,range:32},
  easy:{sense:.79,precision:.093,gap:.52,pace:.88,range:42},
  normal:{sense:.5,precision:.059,gap:.348,pace:1,range:53},
  hard:{sense:.371,precision:.047,gap:.288,pace:1.035,range:59},
  expert:{sense:.286,precision:.037,gap:.23,pace:1.07,range:65}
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
      if(other.team===a.team||!other.alive||other.grace>0||!sameSpace(a,other))continue
      const dx=p.x-other.position.x,dz=p.z-other.position.z
      const dist2=dx*dx+dz*dz+(p.y-other.position.y)**2
      if(dist2>r*r)continue
      const soundRange=other.fire<.47?38:other.grounded&&other.speed>3.5&&other.crouch<.4?(other.sprint?12:6):0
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

function retreat(game,a){
  const z=game.zone
  if(a.place)return shelterTime(z,building(game.arena,a.place))<exitReserve
  const style=personality(game,a)
  if(!z.nextRadius)return safeWindow(z,a.position,Math.min(.8,z.radius*.13))<4+style*3
  return safeWindow(z,a.position,Math.min(z.radius*.13,4))<10+style*9
}

function rotate(game,a){
  const {arena,zone}=game,p=a.position,b=a.bot
  const cx=zone.nextX,cz=zone.nextZ,r=zone.nextRadius
  if(!r){
    if(zone.radius<3.5||zone.seconds<7)return arena.nearest(cx,cz)
    const angle=Math.atan2(p.z-cz,p.x-cx),reach=zone.radius*.39
    const id=arena.nearest(cx+reach*Math.cos(angle),cz+reach*Math.sin(angle))
    return near(arena.nodes[id],zone)<zone.radius*.77?id:arena.nearest(cx,cz)
  }
  const prior=arena.nodes[b.goal]
  if(prior&&b.route.length&&square(prior.x-cx,prior.z-cz)<(r*.88)**2)return b.goal
  const style=personality(game,a)
  const angle=Math.atan2(p.z-cz,p.x-cx),reach=r*(.64+.2*style)
  const turn=Math.min(.65,18/r)*(style>.5?1:-1)
  let goal=-1,best=Infinity
  for(const arc of [0,turn,-turn,2*turn]){
    const node=arena.nodes[arena.nearest(cx+reach*Math.cos(angle+arc),cz+reach*Math.sin(angle+arc))]
    if(!node)continue
    const edge=Math.hypot(node.x-cx,node.z-cz)
    if(edge>r*.92)continue
    const cost=near(node,p)+Math.abs(edge-reach)*.79-(node.kind==='cover'?4:0)
    if(cost<best){best=cost;goal=node.id}
  }
  return goal<0?arena.nearest(cx,cz):goal
}

function leaderFor(game,a){
  if(game.squadSize===1)return null
  let first=null
  for(let i=a.team*4;i<a.team*4+4;i++){
    const member=game.actors[i],remote=game.remotes.get(i)
    if(!member.alive||remote?.connected===false)continue
    if(a.team||game.auto||!i||remote)return member
    first??=member
  }
  return first
}

function destination(game,a,urgent){
  const {arena,zone}=game,{x,z}=a.position,b=a.bot
  if(urgent)return rotate(game,a)
  const leader=leaderFor(game,a)
  if(leader&&leader!==a&&b.walk===0){
    let mark=null
    if(!a.team&&!game.auto){
      const safe=q=>q&&safeWindow(zone,q,1)>8+near(a.position,q)/4
      if(game.hero.alive&&safe(game.waypoint))mark=game.waypoint
      else mark=game.pings.find(q=>game.actors[q.id]?.alive&&game.remotes.get(q.id)?.connected!==false&&safe(q))
    }
    const anchor=mark||leader.position,dist=near(a.position,anchor)
    if(dist>(mark?4:8+personality(game,a)*4)&&safeWindow(zone,anchor,1)>6+dist/5){
      const bearing=leader.yaw+Math.PI*(a.id%4)*.5
      const r=mark?3:4.5
      return arena.nearest(anchor.x+r*Math.sin(bearing),anchor.z+r*Math.cos(bearing))
    }
  }
  let item=null,dist2=(a.hp<65?34:20)**2
  if(a.hp<92||a.shield<34||chamber(a)[1]<gear[a.weapon].mag){
    for(const q of game.loot){
      if(q.place)continue
      const d=square(x-q.x,z-q.z)
      if(d>=dist2||safeWindow(zone,q,1)<8+Math.sqrt(d)/4)continue
      if(!arena.clear(x,z,q.x,q.z,.33))continue
      dist2=d;item=q
    }
  }
  if(item){
    const goal=arena.nearest(item.x,item.z)
    if(goal>=0&&near(a.position,arena.nodes[goal])>.35)return goal
  }
  if(game.squadSize===4&&a.id%4&&b.memory<=0){
    const leader=game.actors[a.team*4]
    if(leader.alive&&safeWindow(zone,leader.position,1)>9){
      const dir=leader.yaw+(a.id%4-2)*1.18
      return arena.nearest(leader.position.x-6*Math.sin(dir),leader.position.z-6*Math.cos(dir))
    }
  }
  if(b.walk>0&&b.memory>0){
    const turn=Math.atan2(z-b.searchZ,x-b.searchX)+(game.random()-.5)*1.9
    const here=12+game.random()*9
    return arena.nearest(x+Math.cos(turn)*here,z+Math.sin(turn)*here)
  }
  if(b.memory>0&&square(x-b.searchX,z-b.searchZ)>6)return arena.nearest(b.searchX,b.searchZ)
  let value=Infinity,id=-1
  const step=Math.min(23,zone.radius*.29)
  const band=zone.radius*(.52+personality(game,a)*.29)
  for(let i=0;i<5;i++){
    const angle=game.random()*tau,reach=step*(.55+game.random()*1.1)
    const node=arena.nodes[arena.nearest(x+reach*Math.cos(angle),z+reach*Math.sin(angle))]
    if(!node)continue
    const range=near(node,zone)
    const edge=range-zone.radius*.87
    const score=Math.abs(near(node,a.position)-step)+Math.max(0,edge)*3+
      (zone.stage>=3?Math.abs(range-band)*.8:0)+
      (node.kind==='cover'?-6:0)+game.random()*10
    if(score<value){value=score;id=node.id}
  }
  return id
}

function travel(game,a,dt,urgent,rate){
  const {arena}=game,p=a.position,b=a.bot
  const listen=b.hearing>0
  b.active-=dt
  if(urgent&&b.active>0){
    const end=arena.nodes[b.goal]
    if(!end||safeWindow(game.zone,end)<8)b.active=0
  }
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
  const b=a.bot,opts=skill[game.level==='friendly'&&!a.team&&!game.auto?'normal':game.level]
  if(a.drop?.roof&&a.id%game.squadSize===0&&a.drop.roof!==b.post){
    for(let i=a.id;i<a.id+game.squadSize;i++)game.actors[i].bot.post=a.drop.roof
  }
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
    a.ads=lerp(a.ads,0,ease(dt,10));a.crouch=lerp(a.crouch,0,ease(dt,10))
  }
  const [n,reserve]=chamber(a)
  if(!n&&danger&&a.weapon!=='pistol'&&a.ammo[3][0])equip(a,'pistol')
  else if(!danger&&a.weapon==='pistol'&&a.ammo[['rifle','smg','marksman'].indexOf(a.primary)].some(Boolean))equip(a,a.primary)
  else if((!n||(!danger&&n<gear[a.weapon].mag*.51))&&reserve)game.reload(a)
  const urgent=retreat(game,a)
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
    if(travelBuilding(game,a,dt,urgent))return
    const leader=!a.team&&!game.auto?leaderFor(game,a):game.squadSize>1&&game.actors[a.team*4]
    a.sprint=!!(urgent||b.walk>0||leader?.alive&&near(a.position,leader.position)>15)&&!a.reload
    const style=personality(game,a)
    const stride=12+Math.floor(style*12)
    const peek=(game.time+a.id*1.67)%stride
    if(!a.sprint&&!b.memory&&a.hit>4&&game.zone.stage<=6&&peek<stride*.47&&game.time>25){
      a.crouch=lerp(a.crouch,1,ease(dt,15))
      a.moveX=a.moveZ=0
      if(game.zone.stage>=3){
        const facing=Math.atan2(a.position.x-game.zone.nextX,a.position.z-game.zone.nextZ)
        a.yaw+=clamp(angular(facing+Math.sin(peek*.76)-a.yaw),-dt*3,dt*3)
      }else a.yaw+=dt*Math.cos(peek*.72)*.68
      return
    }
    const speed=a.sprint?6.56:a.reload?3.17:game.time<8?2.81:2.74+style*1.14
    travel(game,a,dt,urgent,speed*opts.pace)
  }
}
