import {planSearch} from './patrol.js'
import {sameSpace,surfaceAt,roomRay} from './storeys.js'
import {building,buildings} from './places.js'
import {storeyHeight} from './floorplan.js'
import {clamp,radius} from './arena.js'
import {gear,loadout,mains,service} from './ordnance.js'
import {thinkRoyale} from './royale-bots.js'
import {beginDrop,dropRules,stepDrop} from './drop.js'

export const phases=[
  [220,220,117,1],[135,155,97,2],[100,130,77,3],
  [80,110,57,4],[60,98,40,5],[44,85,28,6],
  [34,77,18,8],[25,64,10,10],[18,45,0,14]
]
const seconds=phases.reduce((time,[wait,shrink])=>time+wait+shrink,0)
export const royaleRules=Object.freeze({goal:1,time:seconds+dropRules.duration,players:100,grace:6,stages:phases.length,supplies:152})
const slots=new WeakMap()
const step=1/120
const square=(x,z)=>x*x+z*z
const tau=Math.PI*2
const itemSpacing=9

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
  const anchors=arena.starts.slice(),out=[]
  if(anchors.length<royaleRules.players)throw Error('Missing campus starts')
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
    if(out.length===royaleRules.players)return out
  }
  throw Error('Missing team positions')
}
function spread(game){
  const {arena}=game
  const points=startSpots(game)
  for(let i=0;i<game.actors.length;i++){
    const a=game.actors[i],[x,z,view]=points[i]
    a.position.set(x,arena.elevation(x,z),z)
    a.shield=15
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
    if(n<=100)return
    loot[--n]={place:h.id,inside:true,x:h.x+x,y:h.base+storeyHeight(h)*i,z:h.z+4.32,drop:false}
  }
  for(const h of buildings(arena)){
    const index=(game.startingSeed+h.id*13)%h.floors
    insert(h,index,-3.58)
    if(h.floors>=8)insert(h,(index+Math.floor(h.floors*.5))%h.floors,2.34)
  }
  return loot
}

function circles(game){
  const {arena}=game
  const zones=[{x:0,z:0,radius:Math.hypot(arena.width,arena.depth)+1}]
  for(const [,,radius] of phases){
    const last=zones.at(-1),distance=(last.radius-radius)*(.21+game.random()*.58)
    const bearing=game.random()*tau
    const x=clamp(last.x+distance*Math.cos(bearing),radius-arena.width,arena.width-radius)
    const z=clamp(last.z+distance*Math.sin(bearing),radius-arena.depth,arena.depth-radius)
    let best=Infinity,center=null
    for(const node of arena.nodes){
      const d=square(node.x-x,node.z-z)
      if(d>=best||Math.abs(node.x)+radius>arena.width||Math.abs(node.z)+radius>arena.depth||
        square(node.x-last.x,node.z-last.z)>(last.radius-radius)**2)continue
      const cost=d+(radius?0:arena.safe(node.x,node.z,2)?0:22)
      if(cost<best){best=cost;center=node}
    }
    if(!center)throw Error('No connected zone')
    zones.push({x:center.x,z:center.z,radius})
  }
  return zones
}

export function refreshZone(game){
  const {zone,circles}=game
  const flight=Math.max(0,dropRules.duration-game.ticks/120)
  let stage=0,elapsed=Math.max(0,game.ticks/120-dropRules.duration)
  for(;stage<phases.length-1;stage++){
    const seconds=phases[stage][0]+phases[stage][1]
    if(elapsed<seconds)break
    elapsed-=seconds
  }
  const [wait,shrink,,damage]=phases[stage],from=circles[stage],to=circles[stage+1]
  const closing=elapsed>=wait,k=clamp((elapsed-wait)/shrink,0,1)
  zone.stage=stage+1
  zone.shrink=shrink
  zone.damage=damage
  zone.closing=closing
  zone.seconds=k===1?game.remaining:flight+Math.max(0,(closing?wait+shrink:wait)-elapsed)
  zone.x=from.x+(to.x-from.x)*k
  zone.z=from.z+(to.z-from.z)*k
  zone.radius=from.radius+(to.radius-from.radius)*k
  zone.nextX=to.x;zone.nextZ=to.z;zone.nextRadius=to.radius
}
export function startRoyale(game){
  game.startingSeed=game.seed
  game.phase='live';game.remaining=royaleRules.time
  game.round=1;game.route=0
  game.reason='';game.overtime=false
  game.linked=-1;game.linker=-1
  game.alive=game.actors.length;game.teams=game.alive/game.squadSize;game.placement=0
  const points=spread(game)
  game.loot=supplies(game,points)
  game.circles=circles(game)
  game.zone={}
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
  const p=a.position
  if(!a.grounded)return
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

function storm(game){
  const {x,z,radius,damage}=game.zone
  const distance=a=>square(a.position.x-x,a.position.z-z)
  const exposed=game.actors.filter(a=>a.alive&&(radius===0||distance(a)>radius*radius))
  exposed.sort((a,b)=>a.hp-b.hp||distance(b)-distance(a)||a.kills-b.kills)
  for(const a of exposed){
    if(game.phase!=='live')break
    const amount=game.remaining>0?Math.min(a.hp,damage):a.hp
    a.hp-=amount
    a.hit=0
    if(!a.id||game.remotes.has(a.id))game.send('storm',a,{amount})
    if(!a.hp){
      game.send('out',a)
      eliminateRoyale(game,a)
    }
  }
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
        const dist=Math.sqrt(dist2),push=Math.min(.22,space-dist)/Math.max(.001,dist)
        const u=dist<.001?.2:dx*push,v=dist<.001?0:dz*push
        const px=p.x,pz=p.z,qx=q.x,qz=q.z
        p.x+=u*.5;p.z+=v*.5;q.x-=u*.5;q.z-=v*.5
        game.separate(a,px,pz)
        game.separate(b,qx,qz)
      }
    }
  }
}

export function stepRoyale(game,input){
  game.ticks++
  game.time=game.ticks/120
  game.remaining=Math.max(0,royaleRules.time-game.time)
  refreshZone(game)
  const {actors}=game,bins=slots.get(game)
  if(game.drop&&!stepDrop(game,input,step)){
    delete game.drop
    for(const a of actors)delete a.drop
  }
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
  separate(game,bins)
  if(!game.view.alive&&game.view.death>.82)game.spectate()
  if(game.ticks%120===0)storm(game)
  evaluateRoyale(game)
}
