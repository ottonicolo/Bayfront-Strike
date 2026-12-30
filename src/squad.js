import {Vector3} from 'three'
import {clamp} from './arena.js'
import {angular,chamber,ease,equip,eye,gear,lerp,near} from './ordnance.js'

const p=new Vector3(),d=new Vector3()
const policies={
  easy:{sense:.51,precision:.064,gap:.364,pace:.85},
  normal:{sense:.307,precision:.034,gap:.218,pace:1},
  expert:{sense:.206,precision:.022,gap:.163,pace:1.08}
}
const support={
  easy:{sense:.495,precision:.062,gap:.35,pace:.869},
  normal:policies.normal,
  expert:{sense:.206,precision:.024,gap:.17,pace:1.08}
}
export const levels=Object.keys(policies)
const rangeSpeed={easy:1.86,normal:2.21,expert:2.64}
const openingAngles=[0,.37,-.31,.65,-.65]
export function visible(arena,who,subject){
  p.copy(who.position);p.y+=eye(who)
  d.copy(subject.position);d.y+=eye(subject)-.06
  d.sub(p)
  const length=d.length()
  return length<.01||arena.wallDistance(p,d.multiplyScalar(1/length),length)>length-.046
}
function rangeRay(arena,x,z,height=1.17){
  d.set(x,arena.elevation(x,z)+height,z).sub(p)
  const length=d.length()
  return length<.01||arena.wallDistance(p,d.multiplyScalar(1/length),length)>length-.01
}
export function rangeNode(game,a,stage='route'){
  const {hero,arena,actors}=game,at=a.position
  const first=stage==='initial',spawn=stage!=='route'
  p.copy(hero.position);p.y+=eye(hero)
  const angle=n=>angular(Math.atan2(p.x-n.x,p.z-n.z)-hero.yaw)
  const others=[]
  let count=0,ahead=0
  for(const q of actors){
    if(q===a||!q.alive||q.team!==1||first&&q.id>a.id)continue
    const turn=angle(q.position)
    others.push({position:q.position,goal:q.bot.goal,turn})
    if(q.id<a.id)ahead++
    if(Math.abs(turn)<.63&&rangeRay(arena,q.position.x,q.position.z))count++
  }
  const front=first?ahead<3:count<2||!spawn&&ahead<2||count===2&&game.random()<.53
  const center=first?openingAngles[a.id-5]:game.random()-.5
  const bearing=angle(at)
  let id=-1,max=-Infinity
  for(const n of arena.nodes){
    const dist=near(p,n),travel=near(at,n)
    if(dist<7.6||dist>25||!spawn&&travel<2.6)continue
    const turn=angle(n)
    let room=6,spacing=.32,reserved=false
    for(const q of others){
      room=Math.min(room,near(q.position,n))
      const diff=Math.abs(turn-q.turn)
      spacing=Math.min(spacing,diff,2*Math.PI-diff)
      if(q.goal===n.id)reserved=true
    }
    if(room<(spawn?2.8:1.15))continue
    const seen=Math.abs(turn)<.59&&rangeRay(arena,n.x,n.z)
    const hidden=!front&&(Math.abs(turn)>1.08||!rangeRay(arena,n.x,n.z,1.83))
    let score=game.random()*(first?.85:3.6)+room*.24-Math.abs(dist-13)*.19
    score+=(front?seen:hidden)?22:0
    if(reserved)score-=4
    if(front)score+=spacing*9
    if(spawn){
      score-=Math.abs(turn-center)*(first?21:4)
      if(!first&&Math.abs(turn)<.09)score-=3
    }else{
      score-=Math.abs(6-travel)*.33
      score+=Math.min(.42,Math.abs(angular(turn-bearing)))*6
      if(arena.clear(at.x,at.z,n.x,n.z,.4)){
        score+=4
        if(front&&seen&&rangeRay(arena,(at.x+n.x)/2,(at.z+n.z)/2))score+=5
      }
    }
    if(score>max){max=score;id=n.id}
  }
  return id
}
function checkRangeLane(game,a){
  const b=a.bot,{hero,arena}=game
  b.scan=.48
  const next=arena.nodes[b.goal]
  if(!next||!a.team||game.actors.some(q=>q.alive&&q.team&&q.id<a.id))return
  p.copy(hero.position);p.y+=eye(hero)
  const turn=angular(Math.atan2(p.x-next.x,p.z-next.z)-hero.yaw)
  if(Math.abs(turn)>.64||!rangeRay(arena,next.x,next.z))b.active=0
}
function plan(game,a,goal,reset=false){
  const b=a.bot
  if(goal===b.goal&&!reset&&b.route.length)return
  const at=a.position
  b.goal=goal
  b.route=game.arena.path(at.x,at.z,goal)
  b.stuck=0
  b.lastX=at.x;b.lastZ=at.z
}
function waypoint(game,a){
  const b=a.bot,arena=game.arena,pos=a.position
  const candidate=()=>Math.floor(game.random()*arena.nodes.length)
  if(game.mode==='range'){
    const id=rangeNode(game,a)
    if(id>=0)return id
    for(let j=0;j<22;j++){
      const k=candidate(),n=arena.nodes[k]
      if(n.z<13&&near(pos,n)>6&&near(game.hero.position,n)>6)return k
    }
  }
  if(game.mode==='relay'){
    const assault=a.team===game.attack
    const target=game.linked>=0?game.linked:b.lane
    const node=arena.markers[target]
    if(game.linked>=0?!assault:assault)return node
    if(near(pos,arena.nodes[node])>11)return node
    const choices=[]
    for(const id of arena.footholds){
      const n=arena.nodes[id],dist=near(n,arena.nodes[node])
      if(dist<9.8&&dist>2&&near(pos,n)>3)choices.push(id)
    }
    if(choices.length)return choices[Math.floor(game.random()*choices.length)]
    return node
  }
  if(b.memory>0){
    const i=arena.nearest(b.searchX,b.searchZ)
    if(i!==-1)return i
  }
  let id=0,max=-Infinity
  for(let i=0;i<14;i++){
    const k=candidate(),n=arena.nodes[k]
    const cost=near(pos,n)
    let val=game.random()*1.1-Math.abs(n.z)*.023-Math.abs(cost-16)*.04
    if(n.kind==='cover')val+=.24
    if(pos.z*n.z<0)val+=.21
    if(val>max){id=k;max=val}
  }
  return id
}
function scan(game,a,opts){
  const b=a.bot,at=a.position
  let min=Infinity,target=null,heard=null,nearest=Infinity
  for(const e of game.actors){
    if(e.team===a.team||!e.alive||e.grace>.12)continue
    const distance=near(at,e.position)
    if(distance>52)continue
    const turn=Math.abs(angular(Math.atan2(at.x-e.position.x,at.z-e.position.z)-a.yaw))
    const noisy=e.fire<.31
    const walking=e.grounded&&e.crouch<.28&&e.speed>3.5
    const audible=noisy?23:walking?(e.sprint?11:5.6):1.06
    if(turn>(b.focus===e.id?1.51:1.34)||!visible(game.arena,a,e)){
      if(distance<=audible&&distance<nearest){heard=e;nearest=distance}
      continue
    }
    const value=distance+turn*4.6-(b.focus===e.id?5:0)-(noisy?1.5:0)
    if(value<min){target=e;min=value}
  }
  if(!target){
    if(b.focus!==-1)b.hesitate=0
    b.focus=-1
    b.engaged=0
    if(heard&&b.hearing<=0){
      const {width,depth}=game.arena
      b.searchX=clamp(Math.round(heard.position.x*.67)/.67,-width,width)||0
      b.searchZ=clamp(Math.round(heard.position.z*.67)/.67,-depth,depth)||0
      b.memory=1.73
      b.hearing=.77
      if(game.mode==='clash')b.active=Math.min(.37,b.active)
    }
    return
  }
  b.hearing=0
  if(b.focus!==target.id){
    b.fireDelay=opts.sense*(.8+game.random()*.74)
    b.engaged=0;b.strafe=0
    b.focus=target.id
  }
  b.searchX=target.position.x;b.searchZ=target.position.z;b.memory=2.72
  if(a.team===0)target.spotted=Math.max(.95,target.spotted)
}
function advance(game,a,dt,rate){
  const b=a.bot,at=a.position,arena=game.arena
  b.active-=dt
  const listen=b.hearing>0
  if(listen){
    const bearing=Math.atan2(at.x-b.searchX,at.z-b.searchZ)
    a.yaw+=clamp(angular(bearing-a.yaw),-dt*4.1,dt*4.1)
  }
  if(b.active<=0||b.route.length===0){
    const goal=waypoint(game,a)
    plan(game,a,goal)
    b.active=1.72+game.random()*2.4
  }
  let next=arena.nodes[b.route[0]]
  if(!next){a.moveX=0;a.moveZ=0;return}
  let distance=near(at,next)
  const following=arena.nodes[b.route[1]]
  if(distance<.21||following&&distance<1.21&&arena.clear(at.x,at.z,following.x,following.z,.39)){
    b.route.shift()
    next=arena.nodes[b.route[0]]
    if(!next){a.moveX=0;a.moveZ=0;return}
    distance=near(at,next)
  }
  b.stuck+=dt
  if(b.stuck>.5){
    if(Math.hypot(at.x-b.lastX,at.z-b.lastZ)<.28){
      plan(game,a,b.goal,true)
      if(!b.route.length)b.active=0
    }
    b.lastX=at.x;b.lastZ=at.z;b.stuck=0
  }
  const vx=(next.x-at.x)/Math.max(.01,distance),vz=(next.z-at.z)/Math.max(.01,distance)
  const moving=Math.min(rate,distance/dt)
  a.moveX=lerp(a.moveX,vx*moving,ease(dt,26))
  a.moveZ=lerp(a.moveZ,vz*moving,ease(dt,26))
  const heading=Math.atan2(-vx,-vz)
  if(!listen)a.yaw+=clamp(angular(heading-a.yaw),-dt*4.67,dt*4.67)
  a.pitch=lerp(a.pitch,0,ease(dt,6.3))
}
export function approach(game,a,dt,target,opts){
  const b=a.bot,at=a.position,t=target.position
  const distance=Math.max(.01,near(at,t))
  const yaw=Math.atan2(at.x-t.x,at.z-t.z)
  const pitch=Math.atan2(t.y+eye(target)-.31-(at.y+eye(a)),distance)
  a.yaw+=clamp(angular(yaw-a.yaw),-dt*5.36,dt*5.36)
  a.pitch=lerp(a.pitch,pitch,ease(dt,11))
  b.strafe-=dt
  b.hesitate-=dt
  if(b.strafe<0){
    b.side=game.random()<.33?0:game.random()<.5?1:-1
    b.strafe=.31+1.13*game.random()
  }
  const drift=b.side*1.88*opts.pace
  const run=distance>18?1.87:distance<4?-.93:.36
  a.moveX=lerp(a.moveX,drift*Math.cos(yaw)-run*Math.sin(yaw),ease(dt,12))
  a.moveZ=lerp(a.moveZ,-drift*Math.sin(yaw)-run*Math.cos(yaw),ease(dt,12))
  a.ads=lerp(a.ads,.77,ease(dt,7.84))
  const gun=gear[a.weapon]
  if(a.fire<gun.delay||a.reload||a.draw<1||!chamber(a)[0]||b.fireDelay>0||b.hesitate>0)return
  if(Math.abs(angular(yaw-a.yaw))>.082||Math.abs(pitch-a.pitch)>.093)return
  b.engaged++
  if(b.engaged%4===0)b.hesitate=opts.gap+game.random()*.26
  b.fireDelay=Math.max(opts.gap*.62,gun.delay)
  const error=opts.precision*(1+.28*Math.min(1,a.speed/3)+Math.max(0,1-b.engaged/5)*.41)+.237/Math.max(4.6,distance)
  const variation=()=>error*(game.random()+game.random()-1)*1.76
  game.fire(a,a.yaw+variation(),a.pitch+variation()*.92)
}
export function think(game,a,dt){
  const opts=(a.team===0&&!game.auto?support:policies)[game.level],b=a.bot
  b.hearing=Math.max(0,b.hearing-dt)
  b.scan-=dt;b.fireDelay-=dt;b.memory-=dt
  if(b.scan<=0&&game.mode==='range')checkRangeLane(game,a)
  else if(b.scan<=0){
    b.scan=.093+game.random()*.084
    scan(game,a,opts)
  }
  const target=game.actors[b.focus]
  const danger=target?.alive&&target.grace<=0&&visible(game.arena,a,target)
  if(target&&!danger){
    b.engaged=0
    b.focus=-1
    b.hesitate=0
  }
  if(!danger&&game.mode!=='range')a.ads=lerp(a.ads,0,ease(dt,10))
  let interacting=false
  if(game.mode==='relay'){
    const node=game.usable(a)
    if(node>=0&&(!danger||a.progress>.03||game.remaining<6.5||near(a.position,target.position)>15)){
      a.moveX=a.moveZ=0
      interacting=game.operate(a,dt,node)
    }
  }
  if(interacting)return
  a.interact=-1;a.progress=0
  if(game.mode!=='range'){
    const [n,reserve]=chamber(a)
    if(!n&&danger&&a.weapon!=='pistol'&&a.ammo[3][0])equip(a,'pistol')
    else if(!danger&&a.weapon==='pistol'&&a.primary!=='pistol'&&a.ammo[['rifle','smg','marksman'].indexOf(a.primary)].some(Boolean))equip(a,a.primary)
    else if((!n||(!danger&&n<gear[a.weapon].mag*.42))&&reserve)game.reload(a)
  }
  if(danger&&a.fire>2.1&&b.engaged>0){
    const id=game.arena.nearest(b.searchX,b.searchZ)
    if(id>=0&&id!==b.goal)plan(game,a,id)
    advance(game,a,dt,4.8*opts.pace)
    if(b.fireDelay<0){
      b.engaged=0
      b.fireDelay=.135
    }
  }else if(danger)approach(game,a,dt,target,opts)
  else advance(game,a,dt,game.mode==='range'?rangeSpeed[game.level]:(a.reload?3.1:4.75)*opts.pace)
}
