import {planSearch} from './patrol.js'
import {sameSpace,surfaceAt,roomRay} from './storeys.js'
import {building,buildings,indoorPoint} from './places.js'
import {storeyHeight} from './floorplan.js'
import {clamp,radius} from './arena.js'
import {gear,loadout,mains,service} from './ordnance.js'
import {thinkRoyale} from './royale-bots.js'
import {beginDrop,dropRules,stepDrop} from './drop.js'
import {endFlight} from './divinity.js'
import {advanceMeteors} from './divine-combat.js'

import {phases,refreshZone,updateZone,exposure} from './safe-zone.js'
export {phases,refreshZone}
export const royaleRules=Object.freeze({goal:1,time:0,players:dropRules.players,grace:6,stages:phases.length,supplies:260})
const slots=new WeakMap()
const step=1/120
const square=(x,z)=>x*x+z*z
const itemSpacing=7.6

function grid(arena){
  const size=24,columns=Math.ceil(arena.width*2/size),rows=Math.ceil(arena.depth*2/size)
  const heads=new Int16Array(columns*rows),link=new Int16Array(royaleRules.players)
  const col=x=>clamp(Math.floor((x+arena.width)/size),0,columns-1)
  const row=z=>clamp(Math.floor((z+arena.depth)/size),0,rows-1)
  function build(actors){
    heads.fill(-1)
    for(let i=actors.length-1;i>=0;i--){
      const actor=actors[i]
      if(!actor.alive||actor.drop&&actor.drop.stage!=='landed')continue
      const p=actor.position,k=row(p.z)*columns+col(p.x)
      link[i]=heads[k]
      heads[k]=i
    }
  }
  return {build,col,row,columns,heads,link}
}

function startSpots(game){
  const {arena,squadSize}=game
  const count=game.actors.length
  const anchors=arena.starts.slice(),out=[]
  if(anchors.length<count)throw Error('Missing campus starts')
  for(let i=anchors.length-1;i>1;i--){
    const j=1+Math.floor(game.random()*i)
    const point=anchors[j]
    anchors[j]=anchors[i]
    anchors[i]=point
  }
  if(squadSize===1)return anchors
  const away=(x,z,start,gap)=>out.every(([u,v],i)=>square(u-x,v-z)>=(i>=start?2.25:gap)**2)
  for(const point of anchors){
    const [x,z]=point,start=out.length
    if(!away(x,z,start,14))continue
    out.push(point)
    const candidates=[]
    for(const id of arena.nearby(x,z,9)){
      const node=arena.nodes[id],d=Math.hypot(node.x-x,node.z-z)
      if(d<2.25||!arena.safe(node.x,node.z,.6)||!arena.clear(x,z,node.x,node.z,.36))continue
      candidates.push([node.x,node.z,Math.abs(d-4.5)+game.random()*2])
    }
    candidates.sort((a,b)=>a[2]-b[2])
    for(const [u,v] of candidates){
      if(!away(u,v,start,9))continue
      out.push([u,v])
      if(out.length===start+squadSize)break
    }
    if(out.length!==start+squadSize)out.length=start
    if(out.length>=count)return out.slice(0,count)
  }
  throw Error('Missing team positions')
}
function spread(game){
  const {arena}=game
  const points=startSpots(game)
  for(let i=0;i<game.actors.length;i++){
    const a=game.actors[i],[x,z,view]=points[i]
    a.position.set(x,arena.elevation(x,z),z)
    a.shield=a.divinity?0:15
    a.weapon=a.primary=i?mains[Math.floor(game.random()*mains.length)]:game.options.weapon
    a.grace=royaleRules.grace
    a.attackers=[]
    a.yaw=view??(Math.atan2(x,z)+(game.random()-.5)*.8)
    a.bot.scan=game.random()*.26
    a.bot.active=game.random()*.56
    a.bot.lastX=x;a.bot.lastZ=z
  }
  return points
}
function supplies(game,points){
  const {arena}=game,{nodes}=arena,loot=[]
  const unclaimed=(x,z)=>!loot.some(b=>square(x-b.x,z-b.z)<itemSpacing*itemSpacing)
  const add=({x,z})=>loot.push({x,y:arena.elevation(x,z),z,drop:false})
  for(let i=0;i<game.actors.length;i++){
    const [x,z]=points[i],a=game.actors[i]
    let winner=null,high=-Infinity
    for(const id of arena.nearby(x,z,14)){
      const node=nodes[id],dx=x-node.x,dz=z-node.z
      const reach=Math.hypot(dx,dz)
      if(reach<7.95||!arena.safe(node.x,node.z,.85)||!arena.clear(x,z,node.x,node.z,.47))continue
      let room=itemSpacing
      for(const item of loot){
        const d=square(item.x-node.x,item.z-node.z)
        if(d<room*room)room=Math.sqrt(d)
      }
      if(room<4)continue
      const merit=game.random()*4+.9*Math.cos(Math.atan2(dx,dz)-a.yaw)-Math.abs(10-reach)+room*2
      if(merit>high){winner=node;high=merit}
    }
    if(!winner)continue
    add(winner)
    if(!Number.isFinite(points[i][2]))a.yaw=Math.atan2(x-winner.x,z-winner.z)
  }
  for(let i=0;i<royaleRules.supplies*10&&loot.length<royaleRules.supplies;i++){
    const node=nodes[Math.floor(game.random()*nodes.length)],{x,z}=node
    if(!arena.safe(x,z,.94)||!unclaimed(x,z))continue
    if(game.actors.some(a=>square(a.position.x-x,a.position.z-z)<16))continue
    add(node)
  }
  if(loot.length<royaleRules.supplies){
    for(const {x,z} of nodes){
      if(loot.some(q=>square(x-q.x,z-q.z)<30)||game.actors.some(a=>square(x-a.position.x,z-a.position.z)<16))continue
      add({x,z})
      if(loot.length===royaleRules.supplies)break
    }
  }
  let n=loot.length
  const insert=(h,i,x)=>{
    if(n<=game.actors.length)return
    loot[--n]={place:h.id,inside:true,...indoorPoint(h,x,4.32),y:h.base+storeyHeight(h)*i,drop:false}
  }
  for(const h of buildings(arena)){
    const index=(game.startingSeed+h.id*13)%h.floors
    insert(h,index,-3.58)
    if(h.floors>=8)insert(h,(index+Math.floor(h.floors*.5))%h.floors,2.34)
  }
  return loot
}

export function startRoyale(game){
  game.startingSeed=game.seed
  game.phase='live';game.remaining=0
  game.round=1;game.route=0
  game.reason='';game.overtime=false
  game.linked=-1;game.linker=-1
  game.alive=game.actors.length;game.teams=Math.ceil(game.alive/game.squadSize);game.placement=0
  const points=spread(game)
  game.loot=supplies(game,points)
  refreshZone(game)
  slots.set(game,grid(game.arena))
  beginDrop(game)
  planSearch(game)
  game.send('start',game.hero)
}

export function audible(hero,actor,kind){
  if(kind==='out'||kind==='kill')return true
  if(!sameSpace(hero,actor))return false
  const p=hero.position,q=actor.position
  const limit=kind==='shot'||kind==='hit'?76:21
  return square(p.x-q.x,p.z-q.z)<=limit*limit
}

function collect(game,a){
  if(a.divinity||!a.alive||!a.grounded||game.zone.r===0)return
  const p=a.position
  for(let i=game.loot.length-1;i>=0;i--){
    const item=game.loot[i]
    if((item.place||0)!==a.place||!sameSpace(a,item))continue
    if(Math.abs(p.x-item.x)>1.95||Math.abs(p.z-item.z)>1.95)continue
    if(square(p.x-item.x,p.z-item.z)>1.95**2||Math.abs(p.y-item.y)>1.1)continue
    if(!a.place&&!game.arena.clear(p.x,p.z,item.x,item.z,.05))continue
    if(a.inside&&roomRay(building(game.arena,a.place),p.x,p.y+.72,p.z,item.x-p.x,item.y-p.y,item.z-p.z,1)<.97)continue
    const hp=Math.min(item.drop?24:36,100-a.hp),shield=Math.min(item.drop?20:30,45-a.shield)
    let ammo=0
    for(let j=0;j<loadout.length;j++){
      const slot=a.ammo[j],capacity=gear[loadout[j]].mag
      const added=Math.min(capacity,capacity*3-slot[1])
      slot[1]+=added
      ammo+=added
    }
    if(!hp&&!shield&&!ammo)return
    a.hp+=hp;a.shield+=shield
    game.loot.splice(i,1)
    if(!a.id||game.remotes.has(a.id))game.send('loot',a,{hp,shield,ammo})
    return
  }
}

export function eliminateRoyale(game,a){
  if(!a.alive||game.phase!=='live')return
  a.hp=0;a.alive=false;a.death=0;a.deaths++
  if(a.divinity)endFlight(a)
  a.speed=a.moveX=a.moveZ=a.reload=0
  a.sprint=false
  a.bot.route=[]
  if(!game.count(a.team)){
    if(!a.team)game.placement=game.teams
    game.teams--
  }
  game.alive--
  const {arena}=game
  const at=a.position
  if(a.place){
    const h=building(arena,a.place)
    game.loot.push({place:h.id,inside:a.inside,x:at.x,y:surfaceAt(h,at,a.inside),z:at.z,drop:true})
  }else{
    const spot=arena.safe(at.x,at.z,.56)?at:arena.nodes[arena.nearest(at.x,at.z)]
    if(spot)game.loot.push({x:spot.x,y:arena.elevation(spot.x,spot.z),z:spot.z,drop:true})
  }
  evaluateRoyale(game)
}

export function evaluateRoyale(game){
  if(game.phase!=='live')return
  if(game.placement&&!game.auto)return game.finish(1,'eliminated')
  if(game.teams===1){
    if(!game.placement){
      game.placement=1
      game.finish(0,'survived')
    }else game.finish(1,'eliminated')
  }
}

function nudge(game,a,dx,dz){
  const p=a.position,x=p.x,z=p.z
  if(a.place&&!a.inside&&a.grounded){
    const h=building(game.arena,a.place)
    if(Math.abs(p.y-h.y)<.1){
      if(Math.abs(x+dx-h.x)>h.width*.5-.14&&(x-h.x)*dx>0)dx=0
      if(Math.abs(z+dz-h.z)>h.depth*.5-.14&&(z-h.z)*dz>0)dz=0
    }
  }
  if(!dx&&!dz)return
  p.x+=dx;p.z+=dz
  game.separate(a,x,z)
}

function separate(game,bins){
  const {actors}=game
  const {heads,link,col,row,columns}=bins,space=radius*2.21
  for(let i=0;i<actors.length;i++){
    const a=actors[i]
    if(!a.alive)continue
    if(a.drop&&a.drop.stage!=='landed')continue
    const p=a.position
    const x0=col(p.x-1.2),x1=col(p.x+1.2),z0=row(p.z-1.2),z1=row(p.z+1.2)
    for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
      for(let j=heads[z*columns+x];j>=0;j=link[j]){
        if(j<=i)continue
        const b=actors[j],q=b.position
        if(!b.alive||!sameSpace(a,b)||a.inside&&a.team===b.team||Math.abs(p.y-q.y)>1.54)continue
        const dx=p.x-q.x,dz=p.z-q.z,dist2=dx*dx+dz*dz
        if(dist2>=space*space)continue
        const singleFile=a.team===b.team&&!a.place&&!b.place&&
          (!game.arena.safe(p.x,p.z,.76)||!game.arena.safe(q.x,q.z,.76))
        const gap=singleFile?.58:space
        if(dist2>=gap*gap)continue
        const dist=Math.sqrt(dist2),push=Math.min(.22,gap-dist)/Math.max(.001,dist)
        const u=dist<.001?.2:dx*push,v=dist<.001?0:dz*push
        const yieldToMate=singleFile&&a.id&&!game.remotes.has(a.id)&&game.remotes.has(b.id)
        const share=singleFile?yieldToMate?1:0:.5
        if(share)nudge(game,a,u*share,v*share)
        if(share<1)nudge(game,b,-u*(1-share),-v*(1-share))
      }
    }
  }
}

export function stepRoyale(game,input){
  game.ticks++
  game.time=game.ticks/120
  const {actors}=game,bins=slots.get(game)
  if(game.drop&&!stepDrop(game,input,step)){
    delete game.drop
    for(const a of actors)delete a.drop
  }
  updateZone(game)
  bins.build(actors)
  for(let j=0;j<actors.length&&game.phase==='live';j++){
    const a=actors[(j+game.ticks)%actors.length]
    if(a.drop&&a.drop.stage!=='landed')continue
    if(!a.alive){a.death+=step;continue}
    service(a,step)
    if(!game.drive(a,step,input)&&(game.ticks+a.id)%6===0)thinkRoyale(game,a,bins,6*step)
    if(game.phase!=='live')return
    game.move(a,step)
    if((game.ticks+a.id)%8===0)collect(game,a)
  }
  if(game.phase!=='live')return
  advanceMeteors(game,step)
  if(game.phase!=='live')return
  separate(game,bins)
  if(game.ticks%120===0)exposure(game,eliminateRoyale)
  if(game.phase!=='live')return
  if(!game.view.alive&&game.view.death>.82)game.spectate()
  evaluateRoyale(game)
}
