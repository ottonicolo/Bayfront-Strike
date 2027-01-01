import {searchCampus} from './patrol.js'
import {clamp} from './arena.js'
import {building,indoorPoint,indoorLocal} from './places.js'
import {canStand,storey} from './storeys.js'
import {furnishings,roomType} from './floorplan.js'
import {roofRoute} from './roof-walk.js'

const rooms=new WeakMap(),layouts=new Map()
const rows=69,cols=66,cell=.25,scan=2
const firstX=-6.75,firstZ=-8.5
const gx=n=>firstX+(n%cols)*cell,gz=n=>firstZ+Math.floor(n/cols)*cell
const square=(x,z)=>x*x+z*z
const mid=-7.8,left=-8.9,right=-6.7
const exit=Object.freeze({u:right,v:4.25})
function free(h,i,x,z,u,v){
  const n=Math.ceil(Math.hypot(x-u,z-v)*8)
  for(let j=1;j<=n;j++)if(!canStand(h,i,x+(u-x)*j/n,z+(v-z)*j/n,.42))return false
  return true
}
function sameFootprint(a,b){
  if(a.length!==b.length)return false
  for(let j=0;j<a.length;j++){
    const p=a[j],q=b[j]
    if(p.x!==q.x||p.z!==q.z||p.w!==q.w||p.d!==q.d||(p.h>0)!==(q.h>0))return false
  }
  return true
}
function floorGrid(h,i){
  const type=roomType(h,i),items=furnishings(h,i)
  let variants=layouts.get(type)
  if(!variants){variants=[];layouts.set(type,variants)}
  for(const plan of variants)if(sameFootprint(plan.items,items))return plan
  const ids=[]
  const open=new Uint8Array(cols*rows)
  for(let k=0;k<open.length;k++){
    const x=gx(k),z=gz(k)
    if((x< -5.6&&z<3)||!canStand(h,i,x,z,.43))continue
    open[k]=1;ids.push(k)
  }
  const plan={items,open,ids:Uint16Array.from(ids),end:-1,escape:null}
  plan.end=closest(plan,exit.u,exit.v)
  if(variants.length<2)variants.push(plan)
  return plan
}
function grid(h,i){
  let floors=rooms.get(h)
  if(!floors){floors=[];rooms.set(h,floors)}
  return floors[i]??={plan:floorGrid(h,i),routes:[],cursor:0}
}
function closest(g,x,z){
  let best=Infinity,id=-1
  const col=Math.round((x-firstX)/cell),row=Math.round((z-firstZ)/cell)
  const endX=Math.min(col+scan,cols-1),endZ=Math.min(row+scan,rows-1)
  for(let j=Math.max(0,row-scan);j<=endZ;j++)for(let i=Math.max(0,col-scan);i<=endX;i++){
    const k=j*cols+i
    if(!g.open[k])continue
    const d=square(gx(k)-x,gz(k)-z)
    if(d<best){best=d;id=k}
  }
  if(best<((scan+.5)*cell)**2)return id
  best=Infinity
  for(const k of g.ids){
    const d=square(gx(k)-x,gz(k)-z)
    if(d<best){best=d;id=k}
  }
  return id
}
const neighbors=[-1,1,cols,-cols]
const queue=new Uint16Array(cols*rows)
function directions(g,k){
  const {plan,routes}=g,{open}=plan
  let out
  if(k===plan.end){
    if(plan.escape)return plan.escape
    out=plan.escape=new Int16Array(open.length)
  }else{
    for(const route of routes)if(route.goal===k)return route.out
    const route=routes[g.cursor]??={goal:-1,out:new Int16Array(open.length)}
    g.cursor=(g.cursor+1)%4
    route.goal=k
    out=route.out
  }
  out.fill(-1);out[k]=k;queue[0]=k
  let n=1
  for(let i=0;i<n;i++){
    const p=queue[i]
    for(const offset of neighbors){
      const q=p+offset
      if(!open[q]||out[q]!==-1||Math.abs(q%cols-p%cols)>1)continue
      out[q]=p;queue[n++]=q
    }
  }
  return out
}
export function roomDirection(h,i,x,z,target=exit){
  if(free(h,i,x,z,target.u,target.v))return target
  const g=grid(h,i),near=closest(g.plan,x,z)
  const end=target===exit?g.plan.end:closest(g.plan,target.u,target.v)
  if(near<0||end<0)return exit
  const out=directions(g,end)
  if(out[near]<0)return target===exit?exit:roomDirection(h,i,x,z)
  let p=near
  for(let j=0;j<20&&p!==end;j++){
    const next=out[p]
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
  const {c,s}=h.plan
  const dist=(p.x-d.x)*s+(p.z-d.z)*c
  const side=(p.x-d.x)*c-(p.z-d.z)*s
  const x=d.x+s*1.3,z=d.z+c*1.3
  if(dist>=0&&dist<=2.04&&Math.abs(side)<.48){
    steer(a,dt,d.x-s*.84,d.z-c*.84,a.reload?3.4:5.6)
    return true
  }
  if(dist*dist+side*side<25&&arena.clear(p.x,p.z,x,z,.407)){
    steer(a,dt,x,z,a.reload?3.4:5.6)
    return true
  }
  const goal=arena.nearest(x,z)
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
  const q=arena.nodes[b.route[0]]||{x,z}
  steer(a,dt,q.x,q.z,a.reload?3.4:5.6)
  return true
}

export function stairDirection(h,p,up){
  const {u,v}=indoorLocal(h,p.x,p.z)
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
function lobby(h,u,v,out){
  const {entry,end}=h.plan
  if(out){
    if(v<9.55)return {u:mid,v:Math.min(end+1,10.16)}
    if(Math.abs(u-entry)>.42)return {u:entry,v:end-1.28}
    return {u:entry,v:end+1.17}
  }
  if(v>end-.62&&Math.abs(entry-mid)>.68)return {u:entry,v:end-1.08}
  if(v>9.41&&Math.abs(u-mid)>.42)return {u:mid,v:10.14}
  return {u:mid,v:4.18}
}
function patrolRoof(h,u,v,q){
  const goal=indoorLocal(h,q.x,q.z)
  const side=u-right,dest=goal.u-right
  const crosses=side*dest<=0||Math.abs(side)<1.89||Math.abs(dest)<1.89
  if(!crosses||Math.abs(u-goal.u)<.27)return goal
  if(v<7.29)return {u,v:7.62}
  if(goal.v<7.29)return {u:goal.u,v:7.62}
  return goal
}
export function sheltered(h,circle){
  const r=circle.r-2
  if(r<12||square(h.door.x-circle.x,h.door.z-circle.z)>r*r)return false
  return square(Math.abs(h.x-circle.x)+h.width*.5,Math.abs(h.z-circle.z)+h.depth*.5)<=r*r
}
export function travelBuilding(game,a,dt,urgent=false,circle=null){
  const lead=urgent?null:follow(game,a)||(game.mode==='royale'?searchCampus(game,a,urgent):null)
  const arena=game.arena,p=a.position
  if(!a.place){
    if(!lead)return false
    const h=building(arena,lead.place)
    if(circle&&!sheltered(h,circle))return false
    return walkToDoor(game,a,h,dt)
  }
  const h=building(arena,a.place),{u,v}=indoorLocal(h,p.x,p.z)
  const escort=lead?.place===h.id?lead:null
  const speed=a.reload?3.2:urgent?6.75:5.52
  const walk=(point,rate=speed,pitch=0)=>{
    const q=indoorPoint(h,point.u,point.v)
    steer(a,dt,q.x,q.z,rate,pitch)
  }
  if(!a.inside){
    const recover=roofRoute(arena,h,a,game.time)
    if(recover)steer(a,dt,recover.x,recover.z,3.4)
    else if(escort&&!escort.inside){
      const aim=escort.position
      walk(patrolRoof(h,u,v,aim),Math.hypot(aim.x-p.x,aim.z-p.z)>(escort.patrol?.38:2)?3.2:0)
      if(escort.patrol&&!a.moveX&&!a.moveZ)a.yaw+=dt*(.57+.4*Math.cos(game.time*.94+a.id))
    }else if(v<7.31&&Math.abs(u-right)>.41)walk({u,v:7.84})
    else if(Math.abs(u-right)>.41)walk({u:right,v:7.84})
    else walk({u:right,v:5.57})
    return true
  }
  const i=storey(h,p)
  const dest=escort?escort.inside?storey(h,escort.position):h.floors:0
  const open=u>=-5.6||v>=2.5
  if(!i&&v>8.56){
    walk(lobby(h,u,v,!escort))
    return true
  }
  if(open&&i===dest){
    if(!escort){
      const point=u>-5.6?roomDirection(h,i,u,v):v>6.79&&Math.abs(u-mid)>.48?{u:mid,v:7.43}:lobby(h,u,v,true)
      walk(point)
    }else if(!escort.inside){
      walk({u:right,v:7.67})
    }else{
      const q=escort.position,{u:du,v:dv}=indoorLocal(h,q.x,q.z)
      const aim=dv<2.5&&du< -5.6?exit:dv>8.55?{u:mid,v:8.14}:{u:du,v:dv}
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
