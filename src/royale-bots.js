import {personality} from './roster.js'
import {sheltered,travelBuilding} from './indoor-ai.js'
import {sameSpace} from './storeys.js'
import {building,buildings} from './places.js'
import {groundLevel,safeDrop} from './terrain.js'
import {clamp} from './arena.js'
import {stride} from './podium.js'
import {angular,chamber,ease,equip,gear,lerp,near,mains} from './ordnance.js'
import {approach,visible} from './squad.js'

export const skill={
  friendly:{sense:1.19,precision:.133,gap:.69,pace:.79,range:32},
  easy:{sense:.79,precision:.093,gap:.52,pace:.88,range:42},
  normal:{sense:.5,precision:.059,gap:.348,pace:1,range:53},
  hard:{sense:.371,precision:.047,gap:.288,pace:1.035,range:59},
  expert:{sense:.286,precision:.037,gap:.23,pace:1.07,range:65}
}
const square=(x,z)=>x*x+z*z

function sense(game,a,bins,opts){
  const {heads,link,col,row,columns}=bins,p=a.position,b=a.bot,r=opts.range
  const patience=((game.startingSeed+Math.imul(a.id,739))%23)/23
  const acuity=.63+patience*.22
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
      const seek=r*clamp(acuity+(other.sprint?.16:0)-other.crouch*.19-yaw*.11,.35,1)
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

function leaderFor(game,a){
  if(game.squadSize===1)return null
  let first=null
  const start=a.team*game.squadSize,end=Math.min(start+game.squadSize,game.actors.length)
  for(let i=start;i<end;i++){
    const member=game.actors[i],remote=game.remotes.get(i)
    if(!member.alive||remote?.connected===false)continue
    if(a.team||game.auto||!i||remote)return member
    first??=member
  }
  return first
}

function destination(game,a){
  const {arena}=game,{x,z}=a.position,b=a.bot
  if(b.walk>0&&b.memory>0){
    const turn=Math.atan2(z-b.searchZ,x-b.searchX)+(game.random()-.5)*1.9
    const here=12+game.random()*9
    return arena.nearest(x+Math.cos(turn)*here,z+Math.sin(turn)*here)
  }
  if(b.memory>0&&square(x-b.searchX,z-b.searchZ)>6)return arena.nearest(b.searchX,b.searchZ)
  const leader=leaderFor(game,a)
  if(leader&&leader!==a){
    let mark=null
    if(!a.team&&!game.auto){
      if(game.hero.alive&&game.waypoint)mark=game.waypoint
      else mark=game.pings.find(q=>game.actors[q.id]?.alive&&game.remotes.get(q.id)?.connected!==false)
    }
    const anchor=mark||leader.position,dist=near(a.position,anchor)
    if(dist>(mark?4:8+personality(game,a)*4)){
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
      if(d>=dist2||d<1.9**2||!arena.clear(x,z,q.x,q.z,.33))continue
      dist2=d;item=q
    }
  }
  if(item){
    const goal=arena.nearest(item.x,item.z)
    if(goal>=0&&near(a.position,arena.nodes[goal])>.35)return goal
  }
  if(leader&&leader!==a){
    const dir=leader.yaw+(a.id%4-2)*1.18
    return arena.nearest(leader.position.x-6*Math.sin(dir),leader.position.z-6*Math.cos(dir))
  }
  if(b.route.length&&b.goal>=0)return b.goal
  const range=35+game.random()*105
  let goal=-1,best=Infinity
  for(let j=0;j<7;j++){
    const [u,v]=arena.starts[Math.floor(game.random()*(j?arena.starts.length:8))]
    const score=Math.abs(Math.hypot(x-u,z-v)-range)+game.random()*24
    if(score>=best)continue
    const next=arena.nearest(u,v)
    if(next<0||next===b.goal)continue
    best=score;goal=next
  }
  return goal
}

function within(p,circle,scale){
  return square(p.x-circle.x,p.z-circle.z)<=(circle.r*scale)**2
}

function relocate(game,a,circle,urgent){
  const {arena}=game,p=a.position,b=a.bot
  const prior=arena.nodes[b.goal]
  if(b.route.length&&prior&&within(prior,circle,.85))return b.goal
  const r=circle.r
  if(r<3)return arena.nearest(circle.x,circle.z)
  const style=personality(game,a)
  const bearing=Math.atan2(p.z-circle.z,p.x-circle.x)
  const turn=urgent?Math.min(.4,13/r)*(style-.5):(game.random()-.5)*Math.min(5,115/r)
  const reach=r*(urgent?.58+.19*style:.23+.56*game.random())
  for(const angle of [bearing+turn,bearing-turn,bearing]){
    const node=arena.nodes[arena.nearest(circle.x+reach*Math.cos(angle),circle.z+reach*Math.sin(angle))]
    if(node&&within(node,circle,.85)&&square(p.x-node.x,p.z-node.z)>1)return node.id
    if(!turn)break
  }
  return arena.nearest(circle.x,circle.z)
}

function travel(game,a,dt,rate,circle,urgent,aiming){
  const {arena}=game,p=a.position,b=a.bot
  const listen=b.hearing>0&&!urgent
  b.active-=dt
  if(circle&&b.active>0&&(b.route.length?!within(arena.nodes[b.goal],circle,.9):urgent)){
    b.active=Math.min(b.active,.05+personality(game,a)*.35)
  }
  if(b.active<=0){
    let goal=urgent?-1:destination(game,a)
    if(circle&&(goal<0||!within(arena.nodes[goal],circle,.9)))goal=relocate(game,a,circle,urgent)
    if(goal>=0&&(goal!==b.goal||!b.route.length)){
      b.goal=goal
      b.route=arena.path(p.x,p.z,goal)
      b.stuck=0;b.lastX=p.x;b.lastZ=p.z
    }
    b.active=(listen?.43:1.34)+game.random()*.8
  }
  if(listen){
    const yaw=Math.atan2(p.x-b.searchX,p.z-b.searchZ)
    a.yaw+=clamp(angular(yaw-a.yaw),-dt*5,dt*5)
  }
  if(!aiming)a.pitch=lerp(a.pitch,0,ease(dt,7.8))
  let n=arena.nodes[b.route[0]]
  if(!n){a.moveX=a.moveZ=0;return}
  let distance=near(p,n)
  const following=arena.nodes[b.route[1]]
  if(distance<(following?.06:.24)||following&&distance<1.35&&arena.clear(p.x,p.z,following.x,following.z,.39)){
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
  if(!listen&&!aiming){
    const yaw=Math.atan2(-dx,-dz)
    a.yaw+=clamp(angular(yaw-a.yaw),-dt*5.23,dt*5.23)
  }
}

function edgeSpeed(u,speed,span,dt){
  const limit=span*.5-.58
  if(u>limit)return Math.min(speed,-.92)
  if(u<-limit)return Math.max(speed,.92)
  return clamp(speed,(-limit-u)/dt,(limit-u)/dt)
}
function returnToPath(arena,a,dt){
  const p=a.position
  if(arena.fits(p.x,p.z))return false
  const k=arena.indexOf(p.x,p.z)
  let best=Infinity,x,z
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const q=k+i+j*stride
    if(!arena.floor[q])continue
    const rise=arena.floor[q]*.01-p.y
    if(rise>.415||rise< -safeDrop+.1)continue
    const [u,v]=arena.center(q)
    const cost=square(u-p.x,v-p.z)+rise*rise*.4
    if(cost>=best)continue
    const steps=Math.ceil(Math.hypot(u-p.x,v-p.z)*7)
    let y=p.y,clear=true
    for(let s=1;s<=steps;s++){
      const h=groundLevel(arena,p.x+(u-p.x)*s/steps,p.z+(v-p.z)*s/steps)
      if(!Number.isFinite(h)||h>y+.42||h<y-safeDrop+.1){clear=false;break}
      y=h
    }
    if(!clear)continue
    best=cost;x=u;z=v
  }
  if(best===Infinity)return false
  const mag=Math.min(3.7/Math.max(.01,Math.hypot(x-p.x,z-p.z)),1/dt)
  a.moveX=(x-p.x)*mag;a.moveZ=(z-p.z)*mag
  a.bot.route.length=0;a.bot.active=0;a.bot.stuck=0
  return true
}
function clearDoor(arena,a){
  const p=a.position
  for(const h of buildings(arena)){
    const d=h.door
    if(Math.abs(p.x-d.x)>1.5||Math.abs(p.z-d.z)>1.5||Math.abs(p.y-d.y)>.38)continue
    const {c,s}=h.plan,x=p.x-d.x,z=p.z-d.z
    const out=x*s+z*c,side=x*c-z*s
    if(out<0||out>.7||Math.abs(side)>1.06||a.moveX*s+a.moveZ*c>=.05)continue
    const cross=a.moveX*c-a.moveZ*s
    const along=(Math.abs(cross)>.2?Math.sign(cross):Math.sign(side)||1)*3.54
    const away=Math.max(0,.48-out)*5
    a.moveX=along*c+away*s
    a.moveZ=away*c-along*s
    return
  }
}
function footing(game,a,dt,entering){
  if(a.inside||!a.grounded)return
  const p=a.position,arena=game.arena
  if(a.place){
    const h=building(arena,a.place)
    const u=p.x-h.x,v=p.z-h.z
    if(Math.abs(u)>h.width*.5||Math.abs(v)>h.depth*.5||Math.abs(p.y-h.y)>.4)return
    a.moveX=edgeSpeed(u,a.moveX,h.width,dt)
    a.moveZ=edgeSpeed(v,a.moveZ,h.depth,dt)
    return
  }
  if(returnToPath(arena,a,dt))return
  if(!entering)clearDoor(arena,a)
  const speed=Math.hypot(a.moveX,a.moveZ)
  if(speed<.1)return
  const scale=dt+.19/speed,dx=a.moveX*scale,dz=a.moveZ*scale
  const cliff=(x,z)=>p.y-groundLevel(arena,x,z)>safeDrop-.1
  if(!cliff(p.x+dx,p.z+dz))return
  if(!cliff(p.x+dx,p.z)&&Math.abs(dx)>.02)a.moveZ=0
  else if(!cliff(p.x,p.z+dz)&&Math.abs(dz)>.02)a.moveX=0
  else{
    a.moveX=a.moveZ=0
    a.bot.route.length=0
    a.bot.active=0
  }
}
function tactics(game,a,bins,dt){
  const b=a.bot,opts=skill[game.level==='friendly'&&!a.team&&!game.auto?'normal':game.level]
  if(a.drop?.roof&&a.id%game.squadSize===0&&a.drop.roof!==b.post){
    const end=Math.min(a.id+game.squadSize,game.actors.length)
    for(let i=a.id;i<end;i++)game.actors[i].bot.post=a.drop.roof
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
  if(!n&&!reserve){
    const backup=a.ammo.findIndex(q=>q[0]||q[1])
    if(backup>=0){
      if(mains[backup])a.primary=mains[backup]
      equip(a,mains[backup]||'pistol')
    }
  }else if(!n&&danger&&a.weapon!=='pistol'&&a.ammo[3][0])equip(a,'pistol')
  else if(!danger&&a.weapon==='pistol'&&a.ammo[mains.indexOf(a.primary)].some(Boolean))equip(a,a.primary)
  else if((!n||(!danger&&n<gear[a.weapon].mag*.51))&&reserve)game.reload(a)
  const z=game.zone
  const circle=z&&(z.closing||z.stage>0||z.seconds<=22+10*personality(game,a))?z.next:null
  const urgent=circle&&(a.place?!sheltered(building(game.arena,a.place),circle):!within(a.position,circle,.87))
  const distance=danger?near(a.position,target.position):Infinity
  if(danger&&!urgent&&distance>5&&b.walk<=0&&(a.hp<40&&a.hit<.51||a.reload&&a.reload<.23)){
    b.walk=2.07+game.random()*1.71
    b.route=[];b.active=0
  }
  a.sprint=false
  const fight=danger&&(b.walk<=0||distance<5)&&chamber(a).some(Boolean)
  if(fight){
    const hold=!urgent||distance<7&&within(a.position,z,.95)
    if(hold||!a.place)approach(game,a,dt,target,opts)
    if(hold){
      if(b.route.length){b.route=[];b.active=0}
      return
    }
  }
  if((a.place||!b.memory&&!urgent)&&travelBuilding(game,a,dt,urgent,circle))return true
  const leader=leaderFor(game,a)
  const style=personality(game,a)
  const stride=9+Math.floor(style*11)
  const phase=(game.time+a.id*1.67)%stride
  a.sprint=!!(urgent||b.walk>0||leader&&leader!==a&&near(a.position,leader.position)>15||
    !b.memory&&b.route.length>3&&phase<stride*(.21+style*.38))&&!a.reload&&!fight
  const speed=a.sprint?6.56:a.reload?3.17:fight?2.94:3.37+style*1.19
  travel(game,a,dt,speed*opts.pace,circle,urgent,fight)
  if(!a.sprint&&!b.memory&&a.speed>1)a.yaw+=Math.cos(phase*1.1+a.id)*dt*1.6
}

export function thinkRoyale(game,a,bins,dt){
  const entering=tactics(game,a,bins,dt)
  footing(game,a,dt,entering)
}
