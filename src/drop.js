import {clamp,getArena} from './arena.js'
import {stride} from './podium.js'
import {validPlayers} from './lobby-menu.js'
import {buildings,building,roofAt,nearHatch,deckLanding} from './places.js'

const from=Object.freeze({x:34,y:180,z:182}),to=Object.freeze({x:-8,y:180,z:-191})
const transit=18,duration=45,tail=9.4
const vx=(to.x-from.x)/transit,vz=(to.z-from.z)/transit
const yaw=Math.atan2(-vx,-vz),speed=Math.hypot(vx,vz)
const originX=from.x-tail*vx/speed,originZ=from.z-tail*vz/speed
const stages=Object.freeze(['plane','fall','chute','landed'])
export const dropRules=Object.freeze({from,to,transit,duration,stages,tail,players:200,deck:1.55,open:73,autoExit:transit*.9})
const fields=new WeakMap()
const heights=new WeakMap()
const sq=(x,z)=>x*x+z*z
const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v))
const exact=(v,keys)=>v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))
const within=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max
function obstacles(arena){
  let grid=heights.get(arena)
  if(grid)return grid
  grid=obstacleGrid(arena)
  heights.set(arena,grid)
  return grid
}
function obstacleGrid(arena,lastBuilding=Infinity){
  const grid=arena.roof.slice()
  for(let k=0;k<grid.length;k++)grid[k]=Math.max(grid[k],arena.floor[k],arena.wall[k],arena.ceiling[k])
  for(const h of buildings(arena)){
    if(h.id>lastBuilding)continue
    const w=h.width*.5,d=h.depth*.5
    for(let j=Math.floor((h.z-d)*2);j<=Math.floor((h.z+d)*2);j++){
      for(let i=Math.floor((h.x-w)*2);i<=Math.floor((h.x+w)*2);i++){
        const x=i*.5+.25,z=j*.5+.25,k=arena.indexOf(x,z),u=Math.abs(x-h.x),v=z-h.z
        const extra=nearHatch(h,x,z,.25)?2.5:u>=w-.37||Math.abs(v)>=d-.37?.95:0
        grid[k]=Math.max(grid[k],Math.round((h.y+extra)*100))
      }
    }
  }
  return grid
}

export function dropPlane(game){
  const t=game?.drop?.time??0
  return {x:from.x+t*vx,y:from.y,z:from.z+t*vz,yaw,progress:t/transit}
}

export function dropTarget(game,a=game.hero){
  const d=a?.drop
  return d?{x:d.x,y:d.y,z:d.z,roof:d.roof}:null
}

function openSpace(arena,x,z,cells){
  if(!arena.safe(x,z,Math.max(.6,cells*.5)))return false
  const k=arena.indexOf(x,z),grid=obstacles(arena)
  for(let j=-cells;j<=cells;j++)for(let i=-cells;i<=cells;i++){
    if(i*i+j*j>cells*cells)continue
    const c=k+i+j*stride
    if(!arena.floor[c]||arena.ceiling[c]||grid[c]>arena.floor[c]+35)return false
  }
  return true
}
function airfield(arena){
  let field=fields.get(arena)
  if(field)return field
  field=[]
  for(const {x,z} of arena.nodes){
    if(!openSpace(arena,x,z,2))continue
    const penalty=openSpace(arena,x,z,4)?0:openSpace(arena,x,z,3)?1:4
    field.push({x,z,y:arena.elevation(x,z),penalty})
  }
  fields.set(arena,field)
  return field
}
function skyline(arena,p,x,z){
  const dx=x-p.x,dz=z-p.z,n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.42))
  const grid=obstacles(arena)
  let top=0
  for(let j=0;j<=n;j++){
    const k=arena.indexOf(p.x+dx*j/n,p.z+dz*j/n)
    for(let s=-stride;s<=stride;s+=stride){
      top=Math.max(top,grid[k+s-1],grid[k+s],grid[k+s+1])
    }
  }
  return top*.01
}
function occupied(game,a,n,strict){
  for(const b of game.actors){
    if(a===b||!b.drop)continue
    const landed=b.drop.stage==='landed'
    if((landed?b.place:b.drop.roof)!==(n.roof||0))continue
    const point=landed?b.position:b.drop
    const gap=b.team===a.team?strict?2.7:1.35:strict?8.8:2.1
    if(Math.abs(n.x-point.x)<gap&&sq(n.x-point.x,n.z-point.z)<gap*gap)return true
  }
  return false
}
export const deckSpot=deckLanding
function ontoDeck(game,a,h,x,z,initial=false){
  if(!h)return false
  const p=a.position,d=a.drop
  if(!initial&&p.y<h.y+2)return false
  let n=deckSpot(h,x,z)
  if(occupied(game,a,n,false)){
    let best=Infinity,point
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const q=deckSpot(h,n.x+i*2.2,n.z+j*2.2)
      const cost=sq(q.x-x,q.z-z)
      if(cost>=best||occupied(game,a,q,false))continue
      best=cost;point=q
    }
    if(!point)return false
    n=point
  }
  if(!initial){
    const distance=Math.hypot(n.x-p.x,n.z-p.z)
    if(distance>(duration-game.drop.time-1)*18.5||distance>(p.y-h.y)*4.5)return false
    if(p.y<108&&skyline(game.arena,p,n.x,n.z)+1.25>p.y)return false
  }
  d.x=n.x;d.y=h.y;d.z=n.z;d.roof=h.id
  return true
}
function freeDeck(game,x,z){
  let best=Infinity,roof
  for(const h of buildings(game.arena)){
    const cost=sq(h.x-x,h.z-z)
    if(cost>=best||game.actors.some(b=>b.drop?.roof===h.id))continue
    best=cost;roof=h
  }
  return roof
}
function roofParty(game,a,lead,x,z){
  if(!a.team)return false
  if(a!==lead)return ontoDeck(game,a,building(game.arena,lead.drop.roof),x,z,true)
  const group=a.team+game.startingSeed
  if(game.squadSize===1?group%7:group%5>=3)return false
  const roof=freeDeck(game,x,z)
  return roof&&ontoDeck(game,a,roof,roof.x,roof.z,true)
}
function reserve(game,h){
  const lead=game.actors.find(a=>a.team&&a.id%game.squadSize===0&&a.drop.roof===h.id)
  if(!lead||lead.drop.stage!=='plane')return
  const other=freeDeck(game,h.x,h.z)
  if(!other)return
  const count=Math.min(game.squadSize,game.actors.length-lead.id)
  for(let i=0;i<count;i++){
    const a=game.actors[lead.id+i],d=a.drop
    const x=other.x+d.start[0]-lead.drop.start[0],z=other.z+d.start[2]-lead.drop.start[2]
    if(!ontoDeck(game,a,other,x,z,true))continue
    d.ax=d.x;d.az=d.z
    d.exit=i?Math.min(transit-.24,lead.drop.exit+i*.07):exitTime(d.x,d.z)
  }
}
const landingLimits=[32**2,Infinity]
function select(game,a,x,z,initial=false){
  const {arena}=game,p=a.position,d=a.drop
  const left=duration-game.drop.time
  const reach=initial?Infinity:Math.max(0,Math.min((left-.9)*10,(p.y-4)*2.5))
  const field=airfield(arena)
  let chosen
  for(const limit of landingLimits){
    let best=limit
    for(const n of field){
      let cost=sq(n.x-x,n.z-z)+n.penalty
      if(cost>=best)continue
      const distance=sq(n.x-p.x,n.z-p.z)
      if(distance>reach*reach||!initial&&(n.y>p.y-2||distance>((p.y-n.y)*1.7)**2))continue
      if(occupied(game,a,n,true)){
        cost+=initial?72:5
        if(cost>=best||occupied(game,a,n,false))continue
      }
      if(!initial&&p.y<108&&skyline(arena,p,n.x,n.z)+1.25>p.y)continue
      chosen=n;best=cost
    }
    if(chosen)break
  }
  if(chosen){
    d.x=chosen.x;d.y=chosen.y;d.z=chosen.z;d.roof=0
  }
  return !!chosen
}
function aboard(a,t){
  const p=a.position
  p.x=originX+vx*t;p.y=from.y-dropRules.deck;p.z=originZ+vz*t
  a.moveX=vx;a.moveZ=vz;a.vy=0;a.grounded=false;a.speed=0
}
function exitTime(x,z){
  return clamp(((x-originX)*vx+(z-originZ)*vz)/(speed*speed),.95,transit-.55)
}
const marker=(game,a)=>a.id?game.remotes?.get(a.id)?.pin:game.waypoint
function chooseLanding(game,a,teammate){
  const d=a.drop,p=a.position
  const mark=marker(game,a)
  const leader=game.hero.drop
  const follow=teammate&&a.id>0
  const x=follow?leader.x+d.start[0]-leader.start[0]:mark?.x??from.x+vx*game.drop.time
  const z=follow?leader.z+d.start[2]-leader.start[2]:mark?.z??from.z+vz*game.drop.time
  d.pin=follow?[leader.x,leader.z]:mark?[mark.x,mark.z]:null
  const h=follow?building(game.arena,leader.roof):mark&&roofAt(game.arena,x,z)
  if(h&&!follow&&d.roof!==h.id)reserve(game,h)
  if(ontoDeck(game,a,h,x,z)){
    d.ax=d.x;d.az=d.z
    return
  }
  const scale=Math.min(1,176/Math.max(1,Math.hypot(x-p.x,z-p.z)))
  d.ax=clamp(p.x+(x-p.x)*scale,-127,127)
  d.az=clamp(p.z+(z-p.z)*scale,-193,193)
  select(game,a,d.ax,d.az)
}
export function beginDrop(game){
  if(game.mode!=='royale'||game.drop||game.arena.id!=='campus')return false
  game.drop={time:0,done:false}
  for(const a of game.actors){
    const {x,y,z}=a.position
    const lead=game.actors[a.id-a.id%game.squadSize]
    const dx=a===lead?0:x-lead.drop.start[0],dz=a===lead?0:z-lead.drop.start[2]
    const tx=clamp(!a.id?from.x:a===lead?x:lead.drop.x+dx,-127,127)
    const tz=clamp(!a.id?from.z:a===lead?z:lead.drop.z+dz,-193,193)
    const d=a.drop={
      stage:'plane',elapsed:0,exit:0,x,y,z,roof:0,pin:null,ax:tx,az:tz,turn:0,pressed:false,steering:false,
      start:[x,y,z,a.yaw,a.pitch]
    }
    if(!roofParty(game,a,lead,tx,tz)&&!select(game,a,tx,tz,true))throw Error('Campus landing unavailable')
    d.exit=!a.team?dropRules.autoExit:a===lead?exitTime(d.x,d.z):Math.min(transit-.24,lead.drop.exit+(a.id%game.squadSize)*.07)
    a.yaw=yaw;a.pitch=-.55
    aboard(a,0)
  }
  return true
}
function resetMotion(a){
  a.grounded=true
  a.speed=a.moveX=a.moveZ=a.vy=0
}
export function skipDrop(game){
  if(!game.drop)return false
  for(const a of game.actors){
    const [x,y,z,heading,pitch]=a.drop.start
    const p=a.position
    p.x=x;p.y=y;p.z=z
    a.place=0;a.inside=false
    a.yaw=heading;a.pitch=pitch
    resetMotion(a)
    a.bot.lastX=x;a.bot.lastZ=z
    delete a.drop
  }
  delete game.drop
  return true
}

function follow(game,a,dt){
  const d=a.drop,leader=game.hero.drop
  if(a.position.y-d.y<5||leader.stage==='plane'||leader.x===d.pin?.[0]&&leader.z===d.pin?.[1])return
  d.turn=Math.max(0,d.turn-dt)
  if(d.turn)return
  d.turn=.16
  const x=leader.x+d.start[0]-leader.start[0],z=leader.z+d.start[2]-leader.start[2]
  if(leader.roof?ontoDeck(game,a,building(game.arena,leader.roof),x,z):select(game,a,x,z)){
    d.pin=[leader.x,leader.z]
  }
}
function steer(game,a,control,dt){
  const d=a.drop,p=a.position
  const x=control.x||0,z=control.z||0,m=Math.hypot(x,z)
  d.turn=Math.max(0,d.turn-dt)
  if(!m||!Number.isFinite(m)||p.y-d.y<4||game.drop.time>=duration-1)return
  const c=Math.cos(a.yaw),s=Math.sin(a.yaw)
  const scale=(d.stage==='fall'?25:12)/Math.max(1,m)
  const dx=(x*c+z*s)*scale,dz=(z*c-x*s)*scale
  const {width,depth}=game.arena
  if(!d.steering){
    d.steering=true;d.ax=p.x;d.az=p.z;d.turn=0
  }
  d.ax=clamp(d.ax+dx*dt,Math.max(1-width,p.x-26),Math.min(width-1,p.x+26))
  d.az=clamp(d.az+dz*dt,Math.max(1-depth,p.z-26),Math.min(depth-1,p.z+26))
  if(d.turn)return
  d.turn=.105
  const tx=d.ax+dx*.48,tz=d.az+dz*.48
  const h=roofAt(game.arena,tx,tz)||roofAt(game.arena,d.ax,d.az)
  if(!ontoDeck(game,a,h,tx,tz))select(game,a,tx,tz)
}
function transition(d,stage){
  d.stage=stage;d.elapsed=0
}
function fly(game,a,controls,dt,pilot){
  const d=a.drop,p=a.position,now=game.drop.time
  if(d.stage==='landed')return false
  const jump=!!controls?.jump&&!d.pressed
  d.pressed=!!controls?.jump
  d.elapsed+=dt
  const teammate=!controls&&a.team===0&&a.id>0
  if(d.stage==='plane'){
    aboard(a,now)
    if(teammate)d.exit=game.hero.drop.exit+a.id*.07
    else if(controls)d.exit=dropRules.autoExit
    const exit=now>=d.exit
    if(!a.team){
      d.turn=Math.max(0,d.turn-dt)
      if(jump||exit||!d.turn){
        chooseLanding(game,a,teammate)
        d.turn=.15
      }
    }
    if(!jump&&!exit)return true
    d.exit=now;d.turn=0
    transition(d,'fall')
    a.moveX=vx*.55;a.moveZ=vz*.55
    return true
  }
  const height=p.y-d.y
  const copy=teammate&&game.hero.drop.stage==='chute'&&game.hero.drop.elapsed>=a.id*.07
  if(d.stage==='fall'&&(jump||copy||height<=dropRules.open))transition(d,'chute')
  if(controls){
    const mark=marker(game,a)
    if(mark&&(mark.x!==d.pin?.[0]||mark.z!==d.pin?.[1])&&height>4)chooseLanding(game,a,false)
    if(!mark)d.pin=null
    steer(game,a,controls,dt)
  }
  else if(teammate)follow(game,a,dt)
  const left=Math.max(dt,duration-now-.42)
  const dx=d.x-p.x,dz=d.z-p.z,distance=Math.hypot(dx,dz)
  const falling=d.stage==='fall',boost=teammate?!!pilot.boost:!!controls?.boost
  const maximum=falling?boost?31:28:16
  const need=distance/Math.max(.08,Math.min(left-.6,(p.y-d.y-.5)/6))
  const cruise=clamp(distance*(falling?.69:.46),falling?4:1.8,maximum)
  const travel=Math.min(distance,Math.min(41,Math.max(need,cruise))*dt)
  const ratio=distance>0?travel/distance:0
  a.moveX=dx*ratio/dt;a.moveZ=dz*ratio/dt
  p.x+=dx*ratio;p.z+=dz*ratio
  if(!controls&&distance>.1){
    const angle=Math.atan2(-dx,-dz)
    a.yaw+=wrap(angle-a.yaw)*Math.min(1,dt*5.5)
  }
  const sink=4.65+4.8*clamp((height-70)/24,0,1)+(boost?1.1:0)
  const current=falling?Math.min(boost?39:31,-a.vy+dt*(boost?18:11.6)):-a.vy+(sink+a.vy)*(1-Math.exp(-dt*4.6))
  const bottom=distance>.65&&p.y<=108?Math.max(d.y,skyline(game.arena,p,d.x,d.z)+1.15):d.y
  const down=Math.min(Math.max(0,p.y-bottom),Math.min(43,Math.max(current,(p.y-d.y)/left))*dt)
  a.vy=down?-down/dt:0
  p.y-=down
  if(!controls||a.pitch===-.55*clamp(height/28,0,1))a.pitch=-.55*clamp((p.y-d.y)/28,0,1)||0
  if((p.y<=d.y+.0001&&distance-travel<=.025)||now>=duration){
    p.x=d.x;p.y=d.y;p.z=d.z
    a.place=d.roof;a.inside=false
    if(!controls){a.yaw=d.start[3];a.pitch=0}
    resetMotion(a)
    a.bot.lastX=p.x;a.bot.lastZ=p.z
    transition(d,'landed')
    return false
  }
  return true
}
export function stepDrop(game,input={},dt=1/120){
  if(!game.drop||game.drop.done)return false
  game.drop.time=Math.min(duration,game.drop.time+dt)
  let airborne=0
  for(const a of game.actors){
    const remote=game.remotes?.get(a.id)
    const control=!a.id&&!game.auto?input:remote&&remote.connected!==false?remote.input:null
    if(fly(game,a,control,dt,input))airborne++
    if(remote&&control&&a.drop.stage!=='landed')remote.input.jump=remote.input.trigger=false
  }
  game.drop.done=airborne===0
  return !!airborne
}

const actorKeys='stage elapsed exit x y z roof pin ax az turn pressed steering start'.split(' ')
export function recoverDropHeight(arena,actors,lastBuilding){
  let prior
  for(const {drop:d,position:p} of actors){
    if(d?.stage!=='fall'&&d?.stage!=='chute')continue
    if(!p||!within(p.x,-128,128)||!within(p.z,-194,194)||!within(p.y,d.y-.01,from.y))return false
    const k=arena.indexOf(p.x,p.z),top=obstacles(arena)[k]*.01
    if(p.y+.01>=top)continue
    prior??=obstacleGrid(arena,lastBuilding)
    if(p.y+.01<prior[k]*.01)return false
    p.y=top+1.15
  }
  return !!prior
}
export function validDrop(snapshot){
  if(!exact(snapshot?.drop,['time','done'])||snapshot.drop.done!==false||!within(snapshot.drop.time,0,duration)||
     !Array.isArray(snapshot.actors)||!validPlayers(snapshot.actors.length)||
     snapshot.actors.length!==(snapshot.options?.players??dropRules.players))return false
  const arena=getArena('campus'),now=snapshot.drop.time
  let active=false
  for(const a of snapshot.actors){
    const d=a?.drop,p=a?.position
    if(!exact(d,actorKeys)||!stages.includes(d.stage)||!within(d.elapsed,0,now+1e-6)||!within(d.exit,0,transit)||
       !within(d.x,-128,128)||!within(d.z,-194,194)||!within(d.ax,-128,128)||!within(d.az,-194,194)||
       !within(d.turn,0,.3)||typeof d.pressed!=='boolean'||typeof d.steering!=='boolean'||
       !Array.isArray(d.start)||d.start.length!==5||!within(d.start[3],-7,7)||!within(d.start[4],-1.6,1.6))return false
    const [x,y,z]=d.start
    if(!within(x,-128,128)||!within(z,-194,194)||!arena.safe(x,z,.55)||y!==arena.elevation(x,z))return false
    if(d.pin!==null&&(!Array.isArray(d.pin)||d.pin.length!==2||!within(d.pin[0],-128,128)||!within(d.pin[1],-194,194)))return false
    if(d.roof!==0){
      const h=building(arena,d.roof)
      if(!h||d.y!==h.y||roofAt(arena,d.x,d.z,1)!==h||nearHatch(h,d.x,d.z,1.08))return false
    }else if(!openSpace(arena,d.x,d.z,2)||d.y!==arena.elevation(d.x,d.z))return false
    if(d.stage!=='plane'&&(d.exit>now+.001||d.elapsed>now-d.exit+.001))return false
    if(d.stage==='landed')continue
    active=true
    if(!p||!within(p.x,-128,128)||!within(p.z,-194,194)||!within(p.y,d.y-.01,from.y)||a.grounded||
       !within(a.vy,-45,0)||!within(a.moveX,-55,55)||!within(a.moveZ,-55,55))return false
    if(d.stage==='plane'){
      if(Math.abs(d.elapsed-now)>.001||Math.abs(p.x-originX-now*vx)>.002||Math.abs(p.z-originZ-now*vz)>.002||
         p.y!==from.y-dropRules.deck||now>d.exit+.001)return false
    }else if(d.stage==='fall'&&Math.abs(d.elapsed-now+d.exit)>.001||p.y+.01<obstacles(arena)[arena.indexOf(p.x,p.z)]*.01)return false
  }
  return active
}
