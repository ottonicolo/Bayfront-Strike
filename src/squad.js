import {advance,withdraw,takeCover,acknowledge,operating} from './round-plan.js'
import {travelBuilding} from './indoor-ai.js'
import {sameSpace,spaceRay} from './storeys.js'
import {Vector3} from 'three'
import {personality} from './roster.js'
import {clamp} from './arena.js'
import {angular,chamber,ease,equip,eye,gear,lerp,loadout,near} from './ordnance.js'

const p=new Vector3(),d=new Vector3()
export const policies={
  friendly:{sense:.69,precision:.056,gap:.35,pace:.8,range:37},
  easy:{sense:.483,precision:.043,gap:.277,pace:.9,range:45},
  normal:{sense:.307,precision:.034,gap:.218,pace:1,range:52},
  hard:{sense:.265,precision:.029,gap:.195,pace:1.03,range:56},
  expert:{sense:.207,precision:.024,gap:.175,pace:1.08,range:62}
}
export const levels=Object.keys(policies)
export function visible(arena,who,subject){
  if(!sameSpace(who,subject)||subject.drop&&subject.drop.stage!=='landed')return false
  p.copy(who.position);p.y+=eye(who)
  d.copy(subject.position);d.y+=eye(subject)-.06
  d.sub(p)
  const length=d.length()
  return length<.01||spaceRay(arena,who,p,d.multiplyScalar(1/length),length)>length-.046
}
function scan(game,a,opts){
  const b=a.bot,at=a.position
  let min=Infinity,target=null,heard=null,nearest=Infinity
  for(const e of game.actors){
    if(e.team===a.team||!e.alive||e.grace>.12||!sameSpace(a,e))continue
    const distance=near(at,e.position)
    if(distance>opts.range)continue
    const turn=Math.abs(angular(Math.atan2(at.x-e.position.x,at.z-e.position.z)-a.yaw))
    const noisy=e.fire<.31
    const walking=e.grounded&&e.crouch<.28&&e.speed>3.5
    const audible=noisy?23:walking?(e.sprint?11:5.6):0
    const gaze=b.focus===e.id?1:clamp(.87-.23*turn+(noisy?.23:walking?.1:0)-(e.crouch>.58?.13:0),.41,1)
    if(distance>opts.range*gaze||turn>(b.focus===e.id?1.51:1.34)||!visible(game.arena,a,e)){
      if(distance<=audible&&distance<nearest){heard=e;nearest=distance}
      continue
    }
    const value=distance+turn*4.6-(b.focus===e.id?5:0)-(noisy?1.5:0)
    if(value<min){target=e;min=value}
  }
  if(!target){
    b.focus=-1
    b.engaged=0
    if(heard&&b.hearing<=0){
      const {width,depth}=game.arena
      b.searchX=clamp(Math.round(heard.position.x*.67)/.67,-width,width)||0
      b.searchZ=clamp(Math.round(heard.position.z*.67)/.67,-depth,depth)||0
      b.memory=1.73
      b.hearing=.77
      b.active=Math.min(.37,b.active)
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
  const style=personality(game,a)
  a.crouch=lerp(a.crouch,!b.side&&distance>8&&style>.22?1:0,ease(dt,10))
  const drift=b.side*(1.54+.7*style)*opts.pace
  const run=distance>18?1.87:distance<4?-.93:.36
  a.moveX=lerp(a.moveX,drift*Math.cos(yaw)-run*Math.sin(yaw),ease(dt,12))
  a.moveZ=lerp(a.moveZ,-drift*Math.sin(yaw)-run*Math.cos(yaw),ease(dt,12))
  a.ads=lerp(a.ads,.77,ease(dt,7.84))
  const gun=gear[a.weapon]
  if(a.fire<gun.delay||a.reload||a.draw<1||!chamber(a)[0]||b.fireDelay>0||b.hesitate>0)return
  if(Math.abs(angular(yaw-a.yaw))>.082||Math.abs(pitch-a.pitch)>.093)return
  b.engaged++
  if(b.engaged%(3+Math.round(style*2))===0)b.hesitate=opts.gap+game.random()*.26
  b.fireDelay=Math.max(opts.gap*.62,gun.delay)
  const error=opts.precision*(1+.28*Math.min(1,a.speed/3)+Math.max(0,1-b.engaged/5)*.41)+.237/Math.max(4.6,distance)
  const variation=()=>error*(game.random()+game.random()-1)*1.76
  game.fire(a,a.yaw+variation(),a.pitch+variation()*.92)
}

const pilot={sense:.319,precision:.03,gap:.19,pace:1,range:46}
const matchRates=Object.fromEntries(levels.map(level=>{
  const skill=policies[level]
  const solo=[0,1,2].map(i=>({
    sense:skill.sense*(1.32+i*.218),precision:skill.precision*(1.58+i*.34),
    gap:skill.gap*(1.32+i*.235),range:skill.range*.735,pace:skill.pace
  }))
  const allies={...skill,precision:Math.max(.031,skill.precision),gap:Math.max(.194,skill.gap),range:skill.range*.82}
  const enemies={...skill,precision:skill.precision*1.078,gap:skill.gap*1.055,range:skill.range*.82}
  return [level,{solo,enemies,allies}]
}))

function opponent(game,a){
  if(!a.id)return pilot
  const row=matchRates[game.level]
  if(!a.team)return row.allies
  return game.squadSize===1?row.solo[game.chapter]:row.enemies
}

function commit(game,a,danger,target){
  if(a.progress<=0&&operating(game,a))return false
  if(game.remaining<6.5||a.progress>.67)return true
  if(danger&&a.hit<.48)return false
  if(a.progress>0)return true
  return !danger||near(a.position,target.position)>(game.linked<0?18:25)
}

function engage(game,a,dt,target,opts){
  const b=a.bot,p=a.position,t=target.position
  const distance=Math.max(.01,near(p,t))
  const yaw=Math.atan2(p.x-t.x,p.z-t.z)
  const pitch=Math.atan2(t.y+eye(target)-.32-p.y-eye(a),distance)
  const style=a.id?personality(game,a):.5
  const gun=gear[a.weapon]
  a.yaw+=clamp(angular(yaw-a.yaw),-dt*5.36,dt*5.36)
  a.pitch=lerp(a.pitch,pitch,ease(dt,11))
  a.sprint=false
  b.strafe-=dt
  if(b.strafe<=0){
    b.side=game.random()<.43?0:game.random()<.5?1:-1
    b.strafe=.49+1.1*game.random()
  }
  const moving=withdraw(game,a,dt)
  if(!moving){
    const drift=(1.5+.53*style)*b.side
    const charge=distance<4?-.76:game.remaining<11||game.linked>=0&&game.attack!==a.team?1.95:distance>24?.08:-.07
    const blend=ease(dt,12)
    a.moveX=lerp(a.moveX,drift*Math.cos(yaw)-charge*Math.sin(yaw),blend)
    a.moveZ=lerp(a.moveZ,-drift*Math.sin(yaw)-charge*Math.cos(yaw),blend)
  }
  a.crouch=lerp(a.crouch,!moving&&!b.side&&distance>8&&style>.25?1:0,ease(dt,10))
  a.ads=lerp(a.ads,moving?.32:.78,ease(dt,8))
  if(a.fire<gun.delay||a.reload||a.draw<1||!chamber(a)[0]||b.fireDelay>0||b.hesitate>0)return
  if(Math.abs(angular(yaw-a.yaw))>.081||Math.abs(pitch-a.pitch)>.084)return
  const error=opts.precision*(1+.31*Math.min(1,a.speed/3)+.41*Math.max(0,1-b.engaged/5))+.219/Math.max(4.6,distance)
  const variation=()=>error*(game.random()+game.random()-1)*1.76
  if(!game.fire(a,a.yaw+variation(),a.pitch+variation()*.92))return
  b.engaged++
  const burst=a.weapon==='marksman'?1:a.weapon==='smg'?4+Math.floor(3*style):2+Math.round(2*style)
  b.fireDelay=Math.max(opts.gap*.78,gun.delay)
  if(b.engaged%burst===0){
    const recovery=a.weapon==='marksman'?1:.74+.52*style
    const pause=(.73+game.random()*.97+opts.gap*1.5)*recovery*(distance<7?.47:1)
    b.hesitate=pause
    if(a.hit<1.2||game.random()<.46)takeCover(game,a)
  }
}

export function think(game,a,dt){
  const opts=opponent(game,a),b=a.bot
  const previous=b.focus
  b.hearing=Math.max(0,b.hearing-dt)
  b.hesitate=Math.max(0,b.hesitate-dt)
  b.walk=Math.max(0,b.walk-dt)
  b.scan-=dt;b.fireDelay-=dt;b.memory=Math.max(0,b.memory-dt)
  if(b.scan<=0){
    b.scan=.093+game.random()*.084
    scan(game,a,opts)
    if(b.focus<0&&!a.place&&b.walk<=0)acknowledge(game,a)
  }
  const target=game.actors[b.focus]
  const danger=target?.alive&&target.grace<=0&&visible(game.arena,a,target)
  if(target&&!danger){b.engaged=0;b.focus=-1}
  if(!danger&&previous>=0&&b.walk<=0&&game.actors[previous]?.alive){
    b.active=0
    b.route.length=0
  }
  const [n,reserve]=chamber(a),primary=a.ammo[loadout.indexOf(a.primary)]
  const main=primary[0]||primary[1],sidearm=a.ammo[3][0]||a.ammo[3][1]
  const node=game.usable(a)
  if(node>=0&&commit(game,a,danger&&(main||sidearm),target)){
    a.moveX=a.moveZ=0;a.sprint=false
    if(game.operate(a,dt,node))return
  }
  a.interact=-1;a.progress=0
  if(!n&&danger&&a.weapon!=='pistol'&&a.ammo[3][0])equip(a,'pistol')
  else if(a.weapon==='pistol'&&a.primary!=='pistol'&&main&&(!danger||!sidearm))equip(a,a.primary)
  else if(!main&&a.weapon!=='pistol'&&sidearm)equip(a,'pistol')
  else if((!n||(!danger&&n<gear[a.weapon].mag*.42))&&reserve)game.reload(a)
  if(danger&&(main||sidearm))return engage(game,a,dt,target,opts)
  if(travelBuilding(game,a,dt,game.remaining<20||game.linked!==-1)){
    a.ads=lerp(a.ads,0,ease(dt,10));a.crouch=lerp(a.crouch,0,ease(dt,10))
    return
  }
  advance(game,a,dt,opts)
}
