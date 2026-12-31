import {building} from './places.js'
import {validPlace} from './storeys.js'
import {dropRules,validDrop,skipDrop} from './drop.js'
import {isRoyale} from './lobby-menu.js'
import {Vector3} from 'three'
import {checkChoice,createGame,partySize} from './battle.js'
import {getArena,radius} from './arena.js'
import {gear,loadout,mains} from './ordnance.js'
import {refreshZone,royaleRules} from './royale.js'

const {players,time,supplies,grace}=royaleRules
const between=(lo,hi)=>n=>Number.isFinite(n)&&n>=lo&&n<=hi
const integer=(lo,hi)=>n=>Number.isSafeInteger(n)&&n>=lo&&n<=hi
const bool=v=>typeof v==='boolean'
const same=value=>v=>v===value
const plain=o=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype
const tuple=(length,check)=>v=>Array.isArray(v)&&v.length===length&&v.every(check)
const weapon=k=>loadout.includes(k)
const coordinate=between(-1024,1024),point=record({x:coordinate,y:coordinate,z:coordinate})
const unit=between(0,1),timer=between(0,time+11),counter=integer(0,100000),zero=same(0)
const id=integer(0,players-1),other=integer(-1,players-1)
const flag=same(false),idle=same(-1),empty=tuple(2,zero)
const ammo=tuple(loadout.length,(pair,index)=>{
  const size=gear[loadout[index]].mag
  return Array.isArray(pair)&&pair.length===2&&integer(0,size)(pair[0])&&integer(0,3*size)(pair[1])
})
function record(shape){
  const keys=Object.keys(shape)
  return obj=>{
    if(!plain(obj)||Object.keys(obj).length!==keys.length)return false
    for(const key of keys)if(!Object.hasOwn(obj,key)||!shape[key](obj[key]))return false
    return true
  }
}
const eventTypes=new Map()
function event(kinds,fields={}){
  for(const k of kinds.split(' '))eventTypes.set(k,record({kind:same(k),id,t:timer,...fields}))
}
event('start step jump land draw reload empty out')
event('loot',{hp:integer(0,36),shield:integer(0,30),ammo:integer(0,82)})
event('storm',{amount:integer(1,100)})
event('shot',{start:point,point,weapon,solid:bool,target:other})
event('kill',{target:id,weapon,head:bool,streak:integer(1,99)})
event('hit',{target:id,head:bool,amount:integer(1,145)})
const bot=record({
  post:integer(0,254),focus:other,goal:integer(-1,100000),route:q=>Array.isArray(q)&&q.length<=256,
  active:between(-1,5),scan:unit,fireDelay:between(0,2),strafe:between(-1,2),side:integer(-1,1),
  walk:between(0,4),stuck:unit,lastX:coordinate,lastZ:coordinate,searchX:coordinate,searchZ:coordinate,
  memory:between(0,3),hearing:unit,lane:zero,hesitate:between(-time,2),engaged:counter
})
const speed=between(-55,55)
const model=record({
  drop:v=>v===null||plain(v),id,team:id,place:integer(0,254),inside:bool,useHeld:bool,position:point,yaw:between(-1e8,1e8),pitch:between(-Math.PI/2,Math.PI/2),
  speed:between(0,7.12),crouch:unit,grounded:bool,sprint:bool,moveX:speed,moveZ:speed,vy:between(-60,6.12),
  fire:timer,hit:timer,death:timer,hp:integer(0,100),shield:integer(0,45),alive:bool,respawn:zero,
  grace:between(0,grace),weapon,primary:k=>mains.includes(k),ammo,reload:unit,draw:unit,bloom:unit,shots:counter,
  ads:unit,punch:unit,sway:between(-1,1),kills:id,deaths:integer(0,1),assists:zero,streak:id,best:id,heads:id,
  progress:zero,interact:idle,credits:zero,objectives:zero,damage:counter,fired:counter,hits:counter,
  step:unit,spotted:between(0,1.35),bot
})
const loot=record({x:coordinate,y:coordinate,z:coordinate,drop:bool})
const buildingLoot=record({x:coordinate,y:coordinate,z:coordinate,drop:bool,place:integer(1,254),inside:bool})
const pinCheck=record({x:between(-128,128),z:between(-194,194)})
const matchShape={
  waypoint:v=>v===null||pinCheck(v),
  options:o=>plain(o)&&Object.keys(o).length===4&&checkChoice(o)&&isRoyale(o.mode),
  mode:same('royale'),level:v=>typeof v==='string',phase:same('live'),
  seed:integer(0,4294967295),startingSeed:integer(1,4294967295),ticks:integer(0,time*120-1),time:timer,
  remaining:between(0,time),auto:bool,round:same(1),score:empty,winner:idle,held:bool,attack:zero,watching:integer(0,3),
  roundLoss:empty,route:zero,linked:idle,linker:idle,reason:same(''),overtime:flag,
  drop:v=>v===null||plain(v),teams:integer(2,players),alive:integer(2,players),placement:integer(0,players),actors:tuple(players,model),
  loot:v=>Array.isArray(v)&&v.length<=supplies+players&&v.every(q=>loot(q)||buildingLoot(q)),
  events:v=>Array.isArray(v)&&v.length<=150&&v.every(e=>plain(e)&&eventTypes.get(e.kind)?.(e))
}
const shape=record(matchShape)
const fields=Object.keys(matchShape).filter(k=>k!=='actors')
const validRoute=(b,map)=>{
  if(b.post&&!building(map,b.post))return false
  if(b.goal>=map.nodes.length||Math.abs(b.lastX)>map.width+10||Math.abs(b.lastZ)>map.depth+9||
    Math.abs(b.searchX)>map.width+10||Math.abs(b.searchZ)>map.depth+9)return false
  if(!b.route.length)return true
  if(b.route.at(-1)!==b.goal||new Set(b.route).size!==b.route.length)return false
  for(let j=0;j<b.route.length;j++){
    const n=b.route[j]
    if(!Number.isSafeInteger(n)||n<0||n>=map.nodes.length)return false
    if(j&&!map.nav.hasEdge(b.route[j-1],n))return false
  }
  return true
}
function validActor(a,i,map,m){
  if(a.id!==i||a.team!==Math.floor(i/partySize(m.options.mode))||a.alive!==(a.hp>0)||a.deaths===Number(a.alive))return false
  if(a.weapon!=='pistol'&&a.weapon!==a.primary||a.heads>a.kills||a.kills!==a.best||a.best!==a.streak)return false
  if(a.hits>a.fired||a.grounded&&a.vy!==0||Math.max(a.fire,a.hit,a.death)>m.time+10.1)return false
  if(m.actors[a.bot.focus]?.team===a.team||!validRoute(a.bot,map)||a.grace>Math.max(0,grace+dropRules.duration-m.time)+1e-6)return false
  if(a.drop&&a.drop.stage!=='landed')return !a.place&&!a.inside&&a.alive&&a.grace===grace&&!a.kills&&!a.fired
  if(Math.abs(a.moveX)>7.12||Math.abs(a.moveZ)>7.12)return false
  if(a.place)return validPlace(map,a)
  if(a.inside)return false
  const p=a.position
  if(Math.abs(p.x)>map.width-radius+.001||Math.abs(p.z)>map.depth-radius+.001||p.y<0||p.y>80)return false
  const checked={...p}
  map.resolve(checked)
  if(Math.hypot(p.x-checked.x,p.z-checked.z)>.005)return false
  const above=p.y-map.surface(p)
  return above>=-.15&&above<=(a.grounded?.17:4.6)
}

export function validRoyale(m){
  if(!shape(m)||m.level!==m.options.level||m.time!==m.ticks/120||m.remaining!==time-m.time)return false
  if(m.drop?!validDrop(m)||Math.abs(m.drop.time-m.time)>1e-6:m.actors.some(a=>a.drop))return false
  if(m.events.some(e=>e.t>m.time+1e-8))return false
  const liveTeams=new Set(m.actors.filter(a=>a.alive).map(a=>a.team))
  if(liveTeams.size!==m.teams||m.actors[m.watching].team!==0||m.watching&&m.actors[0].alive)return false
  if(liveTeams.has(0)?m.placement!==0:!m.auto||m.placement<=m.teams||m.placement>players/partySize(m.options.mode))return false
  const map=getArena('campus')
  let live=0,kills=0
  for(let i=0;i<m.actors.length;i++){
    const a=m.actors[i]
    if(!validActor(a,i,map,m))return false
    live+=Number(a.alive)
    kills+=a.kills
  }
  if(live!==m.alive||kills>players-live)return false
  let drops=0
  for(const q of m.loot){
    if(q.place){
      if(!validPlace(map,{position:q,place:q.place,inside:q.inside,grounded:true}))return false
    }else if(Math.abs(q.x)>map.width||Math.abs(q.z)>map.depth||!map.walkable(q.x,q.z)||q.y!==map.elevation(q.x,q.z))return false
    if(q.drop)drops++
  }
  return drops<=players-live&&m.loot.length-drops<=supplies
}

export function captureRoyale(game){
  const data={}
  for(const k of fields)data[k]=game[k]
  data.drop??=null
  data.actors=game.actors.map(({attackers,name,...rest})=>({drop:null,...rest}))
  const snapshot=JSON.parse(JSON.stringify(data))
  return validRoyale(snapshot)?snapshot:null
}

export function restoreRoyale(snapshot){
  if(!validRoyale(snapshot))throw Error('Invalid battle royale')
  const data=JSON.parse(JSON.stringify(snapshot))
  const game=createGame(data.options,data.startingSeed)
  if(!data.drop)skipDrop(game)
  for(const k of fields)if(data[k]!==null)game[k]=data[k]
  for(const item of data.actors){
    const a=game.actors[item.id]
    item.position=a.position.copy(item.position)
    if(!item.drop)delete item.drop
    Object.assign(a,item)
  }
  for(const e of game.events)if(e.kind==='shot'){
    e.start=new Vector3().copy(e.start)
    e.point=new Vector3().copy(e.point)
  }
  refreshZone(game)
  return game
}
