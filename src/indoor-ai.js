import {searchCampus} from './patrol.js'
import {clamp} from './arena.js'
import {building} from './places.js'
import {canStand,crossDoor,entrance,storey} from './storeys.js'

const rooms=new WeakMap()
const rows=69,cols=66
const firstX=-6.75,firstZ=-8.5
const gx=n=>firstX+(n%cols)*.25,gz=n=>firstZ+Math.floor(n/cols)*.25
const square=(x,z)=>x*x+z*z
const mid=-7.8,left=-8.9,right=-6.7
const exit=Object.freeze({u:right,v:4.25})
function free(h,i,x,z,u,v){
  const n=Math.ceil(Math.hypot(x-u,z-v)*8)
  for(let j=1;j<=n;j++)if(!canStand(h,i,x+(u-x)*j/n,z+(v-z)*j/n,.42))return false
  return true
}
function grid(h,i){
  let floors=rooms.get(h)
  if(!floors){floors=[];rooms.set(h,floors)}
  if(floors[i])return floors[i]
  const ids=[]
  const open=new Uint8Array(cols*rows)
  for(let k=0;k<open.length;k++){
    const x=gx(k),z=gz(k)
    if((x< -5.6&&z<3)||!canStand(h,i,x,z,.43))continue
    open[k]=1;ids.push(k)
  }
  return floors[i]={ids,open,queue:new Uint16Array(ids.length),out:new Int16Array(open.length),goal:-1}
}
function closest(g,x,z){
  let best=Infinity,id=-1
  for(const k of g.ids){
    const d=square(gx(k)-x,gz(k)-z)
    if(d<best){best=d;id=k}
  }
  return id
}
function fill(g,k){
  if(g.goal===k)return
  const {open,queue,out}=g
  out.fill(-1);out[k]=k;queue[0]=k;g.goal=k
  let n=1
  for(let i=0;i<n;i++){
    const p=queue[i]
    for(const q of [p-1,p+1,p+cols,p-cols]){
      if(!open[q]||out[q]!==-1||Math.abs(q%cols-p%cols)>1)continue
      out[q]=p;queue[n++]=q
    }
  }
}
export function roomDirection(h,i,x,z,target=exit){
  if(free(h,i,x,z,target.u,target.v))return target
  const g=grid(h,i),near=closest(g,x,z),end=closest(g,target.u,target.v)
  if(near<0||end<0)return exit
  fill(g,end)
  if(g.out[near]<0)return target===exit?exit:roomDirection(h,i,x,z)
  let p=near
  for(let j=0;j<20&&p!==end;j++){
    const next=g.out[p]
    if(j&&!free(h,i,x,z,gx(next),gz(next)))break
    p=next
  }
  return {u:gx(p),v:gz(p)}
}

function steer(a,dt,x,z,rate,pitch=0){
  const dx=x-a.position.x,dz=z-a.position.z,d=Math.hypot(dx,dz)
  const k=d<.038?0:Math.min(rate/d,1/dt)
  a.moveX=dx*k||0;a.moveZ=dz*k||0
  a.sprint=rate>5&&!a.reload
  if(k){
    const turn=Math.atan2(-dx,-dz)-a.yaw
    a.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*7.6,dt*7.6)
  }
  a.pitch+=(pitch-a.pitch)*(1-Math.exp(-dt*9))
}

function follow(game,a){
  if(a.team||game.auto||!a.id||game.squadSize===1)return null
  for(let i=0;i<game.squadSize;i++){
    const f=game.actors[i]
    const remote=game.remotes.get(i)
    if(f.alive&&f.place&&(!i||remote&&remote.connected!==false))return f
  }
  return null
}
function walkToDoor(game,a,h,dt){
  const p=a.position,arena=game.arena,d=h.door,b=a.bot
  if(square(p.x-d.x,p.z-d.z)<4){
    const gate=entrance(arena,a)
    if(gate?.h===h)return crossDoor(arena,a,gate)
  }
  const goal=arena.nearest(d.x,d.z)
  if(goal!==b.goal||!b.route.length||b.stuck>.85){
    b.route=arena.path(p.x,p.z,goal);b.goal=goal;b.stuck=0
    b.lastX=p.x;b.lastZ=p.z
  }
  b.stuck+=dt
  if(b.stuck>.36&&square(p.x-b.lastX,p.z-b.lastZ)>.36){
    b.stuck=0;b.lastX=p.x;b.lastZ=p.z
  }
  const n=arena.nodes[b.route[0]],next=arena.nodes[b.route[1]]
  if(n&&next&&(square(p.x-n.x,p.z-n.z)<.055||arena.clear(p.x,p.z,next.x,next.z,.407)))b.route.shift()
  const q=arena.nodes[b.route[0]]||d
  steer(a,dt,q.x,q.z,a.reload?3.4:5.6)
  return true
}

export function stairDirection(h,p,up){
  const u=p.x-h.x,v=p.z-h.z
  const front=up?left:right,rear=up?right:left
  if(v>=2.5){
    if(v<3.4&&Math.abs(u-front)>.43)return {u,v:3.57}
    if(Math.abs(u-front)>.43)return {u:front,v:3.57}
    return {u:front,v:-3.57}
  }
  if(v<=-2.5){
    if(v> -3.4&&Math.abs(u-rear)>.43)return {u,v:-3.57}
    if(Math.abs(u-rear)>.43)return {u:rear,v:-3.57}
    return {u:rear,v:3.57}
  }
  const towardRear=up?u<mid:u>=mid
  return {u:towardRear?front:rear,v:towardRear?-3.57:3.57}
}
export function travelBuilding(game,a,dt,urgent=false){
  const lead=urgent?null:follow(game,a)||(game.mode==='royale'&&game.zone?searchCampus(game,a,urgent):null)
  const arena=game.arena,p=a.position
  if(!a.place){
    if(!lead)return false
    return walkToDoor(game,a,building(arena,lead.place),dt)
  }
  const h=building(arena,a.place),u=p.x-h.x,v=p.z-h.z
  const escort=lead?.place===h.id?lead:null
  const speed=a.reload?3.2:urgent?6.75:5.52
  if(!a.inside){
    if(escort&&!escort.inside){
      const aim=escort.position
      steer(a,dt,aim.x,aim.z,Math.hypot(aim.x-p.x,aim.z-p.z)>(escort.patrol?.38:2)?3.2:0)
      if(escort.patrol&&!a.moveX&&!a.moveZ)a.yaw+=dt*(.57+.4*Math.cos(game.time*.94+a.id))
    }else if(!crossDoor(arena,a)){
      const end=h.depth*.5
      steer(a,dt,h.x+((v>end-1.5&&Math.abs(u)>1.6)?u:0),h.z+end-1.87,speed)
    }
    return true
  }
  const i=storey(h,p)
  const dest=escort?escort.inside?storey(h,escort.position):h.floors:0
  const open=u>=-5.6||v>=2.5
  const gate=entrance(arena,a)
  if(gate&&(!escort&&gate.action==='out'||escort&&!escort.inside&&gate.action==='roof'))return crossDoor(arena,a,gate)
  const walk=(point,rate=speed,pitch=0)=>steer(a,dt,h.x+point.u,h.z+point.v,rate,pitch)
  if(open&&i===dest){
    if(!escort){
      const point=u>-5.6?roomDirection(h,i,u,v):{u:mid,v:7.55}
      walk(point)
    }else if(!escort.inside){
      walk({u:right,v:5.93})
    }else{
      const q=escort.position,du=q.x-h.x,dv=q.z-h.z
      const aim=dv<2.5&&du< -5.6?exit:{u:du,v:dv}
      const target=roomDirection(h,i,u,v,aim)
      walk(target,Math.hypot(du-u,dv-v)<(escort.patrol?.32:1.68)?0:escort.patrol?2.84:speed)
      if(escort.patrol&&!a.moveX&&!a.moveZ)a.yaw+=dt*(.7+.3*Math.sin(game.time+a.id))
    }
    return true
  }
  if(open&&(u> -5.6||v>4.6&&u> -6.4)){
    walk(roomDirection(h,i,u,v))
    return true
  }
  const up=!!escort&&(escort.inside?escort.position.y>p.y:h.y>p.y)
  if(escort&&escort.inside&&Math.abs(escort.position.y-p.y)<.35&&Math.hypot(escort.position.x-p.x,escort.position.z-p.z)<1.75){
    walk({u,v},0)
    return true
  }
  walk(stairDirection(h,p,up),speed,open?0:up?.13:-.32)
  return true
}
