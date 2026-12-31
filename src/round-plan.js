import {clamp} from './arena.js'
import {angular,ease,lerp,near} from './ordnance.js'
import {personality} from './roster.js'

const boards=new WeakMap()
const tau=2*Math.PI
function distanceField(arena,start){
  const {edges,cost}=arena.nav
  const values=new Float32Array(edges.length).fill(Infinity)
  const queue=[start],open=new Uint8Array(edges.length)
  values[start]=0
  for(let j=0;j<queue.length;j++){
    const i=queue[j]
    open[i]=0
    for(let k=0;k<edges[i].length;k++){
      const id=edges[i][k],value=Math.fround(values[i]+cost[i][k])
      if(values[id]<=value)continue
      values[id]=value
      if(!open[id]){queue.push(id);open[id]=1}
    }
  }
  return values
}

function board(arena){
  if(boards.has(arena))return boards.get(arena)
  const sites=arena.markers.map(i=>arena.nodes[i])
  const span=arena.markers.map(i=>distanceField(arena,i))
  const base=arena.spawns.map(team=>arena.nodes[arena.nearest(...team[0])])
  const distance=base.map(n=>distanceField(arena,n.id))
  const shelter=new Float32Array(arena.nodes.length)
  const heights=new Float32Array(arena.nodes.length)
  const sight=sites.map(()=>new Uint8Array(arena.nodes.length))
  for(const n of arena.nodes){
    heights[n.id]=arena.elevation(n.x,n.z)+1.31
    let walls=0
    for(let j=0;j<8;j++){
      const t=tau*j/8
      if(!arena.walkable(n.x+Math.sin(t)*2.31,n.z+Math.cos(t)*2.31))walls++
    }
    shelter[n.id]=(n.kind==='cover'?1:0)+Math.min(3,walls)*.66-Math.max(0,walls-4)
  }
  for(const [i,target] of sites.entries()){
    const p={x:target.x,y:heights[target.id],z:target.z}
    for(const id of arena.nearby(p.x,p.z,22)){
      const n=arena.nodes[id]
      const ray={x:n.x-p.x,y:heights[id]-p.y,z:n.z-p.z}
      sight[i][id]=Number(arena.wallDistance(p,ray,1)>=1)
    }
  }
  const open=clamp((.38-arena.footholds.length/arena.nodes.length)*5,0,1)
  const b={sites,span,base,distance,shelter,heights,sight,open}
  boards.set(arena,b)
  return b
}

function variation(game,id){
  let hash=(game.startingSeed^Math.imul(game.round,0x9e3779b9)^Math.imul(id,0x45d9f3b))>>>0
  hash=Math.imul(hash^hash>>>16,0x7feb352d)
  return ((hash^hash>>>15)>>>0)/4294967296
}

function rank(game,a){
  return a.team?a.id-game.squadSize:a.id
}

function assigned(game,a){
  if(game.linked>=0)return game.linked
  const lane=a.bot.lane
  if(game.attack!==a.team)return lane
  const partner=operating(game,a)
  if(partner)return partner.interact
  const i=rank(game,a)
  if(i===2||i===4)return game.route
  return i===1&&game.remaining<49?game.route:lane
}

export function operating(game,a){
  for(const q of game.actors){
    if(a!==q&&q.team===a.team&&q.progress>0&&q.alive)return q
  }
  return null
}

function role(game,a){
  if(a.team||!a.id||game.linked>=0||game.remaining<24)return 0
  let index=1
  for(let i=1;i<a.id;i++)if(game.actors[i].alive&&!game.remotes.has(i))index++
  return index<3?index:0
}
export function acknowledge(game,a){
  const mark=game.waypoint??game.pings[0]
  if(!mark||role(game,a)!==1||rush(game,a)||near(a.position,mark)<=4)return
  const id=game.arena.nearest(mark.x,mark.z)
  if(id!==a.bot.goal)route(game,a,id)
}
function relayWing(game,a){
  const order=role(game,a)
  if(!order)return null
  const mark=game.waypoint??game.pings[0]
  if(mark)return mark
  if(game.auto||order!==1)return null
  const start=board(game.arena).base[game.attack]
  for(let i=0;i<game.squadSize;i++){
    const q=game.actors[i]
    if(!q.alive||q.place||i&&!game.remotes.has(i))continue
    if(near(start,q.position)<5&&game.remaining<104)continue
    return q.position
  }
  return null
}

function seat(game,a,point){
  let cost=0
  for(const q of game.actors){
    if(a===q||q.team!==a.team||!q.alive||q.inside)continue
    const post=game.arena.nodes[q.bot.goal]
    const distance=near(point,q.position)
    if(distance<5)cost+=(5-distance)*1.7
    if(post){
      const end=near(point,post)
      if(end<6)cost+=(6-end)*2.13
    }
  }
  return cost
}

function support(game,a){
  if(a.bot.memory>0)return
  const i=rank(game,a)
  if(i===0||i===2)return
  let call
  for(const other of game.actors){
    if(a.team!==other.team||other===a||other.place||!other.alive||other.bot.memory<1.55)continue
    if(!call||other.bot.memory>call.bot.memory)call=other
  }
  return call?.position
}

function rush(game,a){
  if(game.linked>=0)return a.team!==game.attack&&!operating(game,a)&&(game.remaining<26||near(a.position,board(game.arena).sites[game.linked])<7)
  if(a.team!==game.attack)return false
  if(operating(game,a))return false
  const opening=variation(game,0)
  const push=opening<.11?19+opening*130:48+opening*39
  const drive=rank(game,a)===0?0:variation(game,a.id)*10-4
  return game.remaining<=115-push-drive
}

function decision(game,a){
  const {arena}=game,b=a.bot,p=a.position,side=Number(a.team!==game.attack)
  const map=board(arena),lane=assigned(game,a),site=map.sites[lane]
  const index=rank(game,a),style=personality(game,a)
  const mark=relayWing(game,a)
  if(rush(game,a))return site.id
  if(mark&&(game.waypoint||game.pings[0])&&role(game,a)===1&&near(mark,p)>4)return arena.nearest(mark.x,mark.z)
  const guarding=!!operating(game,a)||game.linked>=0&&!side
  const help=guarding?null:support(game,a)
  const forward=!guarding&&(game.linked>=0?side===1:side===0)
  const source=map.base[side]
  const dx=site.x-source.x,dz=site.z-source.z
  const length=Math.max(1,Math.hypot(dx,dz))
  const home=map.distance[side],goal=map.span[lane],span=home[site.id]
  const late=game.linked>=0
  const elapsed=115-game.remaining
  const progress=late?.91:clamp(.14+elapsed/114,.14,.89)
  const guard=(.27+.73*map.open)*clamp(1-elapsed/46,0,1)
  const destination=forward?Math.max(8,span*(1-progress)):guarding?4+style*5:5+style*8+guard*9
  const stage=forward?span*progress:span*(.86-.43*guard)
  const wing=(index%2?1:-1)*(game.route?1:-1)
  const offset=wing*(5+map.open*11+variation(game,a.id+13)*9)
  const scale=late?.58:1
  const move=game.random()*4+(forward?7:4)
  const here=arena.nearest(p.x,p.z)
  const trail=!guarding&&!late&&b.memory>.31&&Math.hypot(b.searchX-p.x,b.searchZ-p.z)<23
  const pressure=mark??(trail?{x:b.searchX,z:b.searchZ}:help&&near(p,help)<28?help:null)
  let best=Infinity,id=-1
  for(const n of arena.nodes){
    const k=n.id
    if(k===b.goal||k===here)continue
    const walk=near(p,n)
    if(walk<2.3||walk>21)continue
    const access=goal[k],origin=home[k]
    const flank=((n.x-source.x)*dz-(n.z-source.z)*dx)/length
    const change=Math.abs(walk-move)
    let score=change*.73-map.shelter[k]*1.36
    if(pressure){
      score+=Math.abs(near(n,pressure)-(mark?5.3:trail?6.5:8.4))*1.78
    }else{
      score+=Math.abs(access-destination)*1.31+Math.abs(origin-stage)*.59
      score+=Math.abs(flank-offset*scale)*.49
      if(forward&&access<6)score+=6
      if(guarding&&!map.sight[lane][k])score+=12
      if(!forward&&access>15+guard*9)score+=(access-15-guard*9)*.44
      if(!forward&&map.distance[1-side][k]<9)score+=19
    }
    if(score>=best)continue
    score+=seat(game,a,n)
    if(score<best){best=score;id=k}
  }
  return id<0?site.id:id
}

function route(game,a,id){
  const b=a.bot,at=a.position
  b.goal=id
  b.route=game.arena.path(at.x,at.z,id)
  b.stuck=0
  b.lastX=at.x;b.lastZ=at.z
}

export function takeCover(game,a){
  if(a.place||a.bot.walk>0||game.remaining<11)return false
  const b=a.bot,{arena}=game,from=a.position
  const map=board(arena),x=b.searchX,z=b.searchZ
  const range=Math.hypot(x-from.x,z-from.z)
  if(range<5)return false
  const source={x,y:arena.elevation(x,z)+1.4,z}
  const ray={x:0,y:0,z:0}
  let best=-Infinity,choice=-1
  for(const id of arena.nearby(from.x,from.z,6.81)){
    const n=arena.nodes[id],walk=near(from,n)
    if(walk<1.8||!arena.clear(from.x,from.z,n.x,n.z,.4))continue
    const span=near(source,n)
    if(span<range-2.15)continue
    ray.x=n.x-x;ray.y=map.heights[id]-source.y;ray.z=n.z-z
    const protectedSide=arena.wallDistance(source,ray,1)<.966
    const flank=Math.abs((n.x-from.x)*(z-from.z)-(n.z-from.z)*(x-from.x))/range
    const rank=map.shelter[id]+(protectedSide?6:0)+flank*.72-.62*Math.abs(walk-4)-seat(game,a,n)+game.random()*.9
    if(rank>best){best=rank;choice=id}
  }
  if(choice<0)return false
  route(game,a,choice)
  b.walk=.91+game.random()*1.02
  b.active=.48+game.random()*1.24
  return true
}

function follow(game,a,dt,rate){
  const {arena}=game,b=a.bot,p=a.position
  let n=arena.nodes[b.route[0]]
  if(!n){a.moveX=a.moveZ=0;return false}
  let distance=near(p,n)
  const next=arena.nodes[b.route[1]]
  if(distance<.21||next&&distance<1.21&&arena.clear(p.x,p.z,next.x,next.z,.405)){
    b.route.shift()
    n=arena.nodes[b.route[0]]
    if(!n){a.moveX=a.moveZ=0;return false}
    distance=near(p,n)
  }
  b.stuck+=dt
  if(b.stuck>.5){
    if(Math.hypot(p.x-b.lastX,p.z-b.lastZ)<.25)route(game,a,b.goal)
    b.lastX=p.x;b.lastZ=p.z;b.stuck=0
  }
  const speed=Math.min(rate,distance/dt)/Math.max(.01,distance)
  const blend=ease(dt,26)
  a.moveX=lerp(a.moveX,(n.x-p.x)*speed,blend)
  a.moveZ=lerp(a.moveZ,(n.z-p.z)*speed,blend)
  return true
}

export function withdraw(game,a,dt){
  if(a.bot.walk<=0)return false
  if(follow(game,a,dt,a.reload?3.13:4.17))return true
  a.bot.walk=0
  return false
}

function watch(game,a,dt,walking,direct){
  const {arena}=game,p=a.position,b=a.bot
  const map=board(arena)
  const site=map.sites[assigned(game,a)]
  const gaze=map.base[Number(a.team===game.attack)]
  const heading=Math.atan2(-a.moveX,-a.moveZ)
  const side=rank(game,a)%2?-1:1
  const sway=Math.sin(game.time*.96+a.id*2.64)
  let yaw
  if(b.memory>0){
    yaw=Math.atan2(p.x-b.searchX,p.z-b.searchZ)
  }else if(walking&&(direct||b.route.length>1||near(p,site)>14)){
    yaw=heading+.31*sway
  }else{
    const target=near(p,site)<(game.linked>=0?2.9:5)?gaze:site
    yaw=Math.atan2(p.x-target.x,p.z-target.z)+sway*.87+side*.36
  }
  const rate=dt*(b.hearing>0?4.1:4.67)
  a.yaw+=clamp(angular(yaw-a.yaw),-rate,rate)
  a.pitch=lerp(a.pitch,0,ease(dt,6.3))
}

export function advance(game,a,dt,opts){
  const b=a.bot
  const direct=rush(game,a)
  if(direct&&b.goal!==game.arena.markers[assigned(game,a)]&&b.walk<=0){
    b.route.length=0
    b.active=0
  }
  if(!b.route.length){
    b.active=Math.max(0,b.active-dt)
    if(!b.active){
      route(game,a,decision(game,a))
      b.active=(1.12+game.random()*2.72)*(game.linked>=0?.57:1)
    }
  }
  const press=direct&&game.remaining<14
  const fast=direct||b.walk>0||game.linked>=0
  const style=personality(game,a)
  const rate=a.reload?2.93:press?6.78:fast?4.92:2.12+.68*style
  const walking=follow(game,a,dt,Math.min(6.94,rate*opts.pace))
  a.sprint=walking&&press&&!a.reload
  watch(game,a,dt,walking,direct)
  const tight=!fast&&(!walking||b.memory>0)
  a.ads=lerp(a.ads,tight?.47:0,ease(dt,9))
  a.crouch=lerp(a.crouch,!walking&&style>.46?1:0,ease(dt,9))
}
