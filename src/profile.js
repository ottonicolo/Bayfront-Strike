import {validGround} from './terrain.js'
import {validPlace} from './storeys.js'
import {recoverRooms} from './legacy-rooms.js'
import {Vector3} from 'three'
import {Battle,checkChoice,createGame,modes,normalMatch,rules,castSize,partySize,chapterOf,chapterArea} from './battle.js'
import {isRoyale,validPlayers} from './lobby-menu.js'
import {arenas,getArena,radius} from './arena.js'
import {gear,loadout,mains} from './ordnance.js'
import {levels} from './squad.js'
import {captureRoyale,validRoyale,restoreRoyale} from './royale-save.js'
import {divinities} from './divinity.js'
import {validDivineActor,validDivineEvent,restoreDivineActor} from './divinity-save.js'
import {freshLocker,upgradeLocker,validLocker,lockLocker,reward,equip} from './wardrobe.js'

const key='polyu-battleground.profile.v1'
export const maxSize=1048576
const actions=new Set('KeyW KeyS KeyA KeyD Space ShiftLeft ControlLeft AltLeft KeyE KeyR KeyB KeyQ Digit1 Digit2 KeyH KeyF F3 KeyM KeyV'.split(' '))
const target=/^(Key[A-Z]|Digit\d|F[1-9]|F10|Numpad\d|Arrow(Left|Right|Up|Down)|Space|ShiftLeft|ControlLeft|AltLeft|AltRight|Enter|BracketLeft|BracketRight|Slash|Backslash|Period|Comma|Quote|Semicolon|Backquote|Minus|Equal)$/
const plain=o=>o!==null&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype
const bool=v=>typeof v==='boolean'
const num=(min,max)=>v=>Number.isFinite(v)&&v>=min&&v<=max
const int=(min,max)=>v=>Number.isSafeInteger(v)&&v>=min&&v<=max
const one=values=>v=>values.includes(v)
const array=(v,n)=>Array.isArray(v)&&v.length===n
const unit=num(0,1),flag=int(0,1),id=int(0,9),targetId=int(-1,9),total=int(0,1e12)
const activeTime=num(0,86410),timer=num(-86410,86410)
const weapon=one(loadout)
function schema(fields){
  const keys=Object.keys(fields)
  return obj=>{
    if(!plain(obj)||Object.keys(obj).length!==keys.length)return false
    for(const k of keys)if(!Object.hasOwn(obj,k)||!fields[k](obj[k]))return false
    return true
  }
}
function keysValid(map){
  if(!plain(map))return false
  for(const action of Object.keys(map)){
    const value=map[action]
    if(!actions.has(action)||typeof value!=='string'||!target.test(value))return false
  }
  return new Set(Array.from(actions,k=>map[k]??k)).size===actions.size
}
const settings={
  players:validPlayers,
  lang:one(['en','zh-Hans','zh-Hant']),bindings:keysValid,volume:unit,sensitivity:num(.25,2.5),fov:num(58,94),
  quality:one(['auto','ultra','performance']),arena:one(arenas),mode:one(modes),level:one(levels),weapon:one(mains)
}
function selectable(fields){
  const ordinary=schema(fields)
  const divine=schema({...fields,divinity:one(divinities)})
  return o=>plain(o)&&Object.hasOwn(o,'divinity')?divine(o):ordinary(o)
}
const validSettings=selectable(settings)
const matchOptions=selectable({arena:settings.arena,mode:settings.mode,level:settings.level,weapon:settings.weapon})

function emptyRecord(){
  return {matches:0,wins:0,rounds:0,kills:0,deaths:0,heads:0,best:0,objectives:0,assists:0,damage:0}
}
const counters=Object.keys(emptyRecord())
const validRecord=schema(Object.fromEntries(counters.map(k=>[k,total])))
const recordsValid=schema(Object.fromEntries(modes.map(mode=>[mode,validRecord])))
function addTo(stats,record){
  for(const k of counters)stats[k]=k==='best'?Math.max(stats[k],record[k]):stats[k]+record[k]
}
function totals(byMode,legacy=emptyRecord()){
  const stats={...legacy}
  for(const mode of modes)addTo(stats,byMode[mode])
  return {...stats,legacy,byMode}
}
function saneRecord(record,rounds){
  return validRecord(record)&&record.wins<=record.matches&&record.heads<=record.kills&&record.best<=record.kills&&
    record.rounds>=record.matches&&record.rounds<=record.matches*rounds&&(record.matches||counters.every(k=>record[k]===0))
}
function validStats(stats){
  if(!plain(stats)||!recordsValid(stats.byMode)||!saneRecord(stats.legacy,7))return false
  for(const mode of modes)if(!saneRecord(stats.byMode[mode],isRoyale(mode)?1:rules.relay.rounds))return false
  const expected=totals(stats.byMode,stats.legacy)
  return Object.keys(stats).length===counters.length+2&&counters.every(k=>total(stats[k])&&stats[k]===expected[k])
}
function result(stats,game){
  const {mode}=game.options,{hero}=game
  if(!modes.includes(mode)||!int(0,isRoyale(mode)?1:2)(game.winner)||!int(1,isRoyale(mode)?1:rules.relay.rounds)(game.round))return null
  if(isRoyale(mode)&&!int(1,Math.ceil(game.actors.length/game.squadSize))(game.placement))return null
  const next={...stats.byMode[mode]}
  next.matches++
  next.rounds+=game.round
  if(game.winner===0)next.wins++
  for(const k of ['kills','deaths','heads','objectives','assists','damage']){
    if(!total(hero[k]))return null
    next[k]+=hero[k]
  }
  if(!total(hero.best)||hero.best>hero.kills||hero.heads>hero.kills)return null
  next.best=Math.max(next.best,hero.best)
  const records=totals({...stats.byMode,[mode]:next},stats.legacy)
  return validStats(records)?records:null
}
function initial(){
  return {
    version:2,serial:0,
    locker:freshLocker(),
    options:{lang:'en',bindings:{},volume:.65,sensitivity:1,fov:72,quality:'auto',players:rules.royale.players,...normalMatch},
    stats:totals(Object.fromEntries(modes.map(m=>[m,emptyRecord()]))),
    match:null
  }
}

const point=schema({x:num(-200,200),y:num(-150,150),z:num(-200,200)})
const reasons=one(['eliminated','uploaded','held','cut'])
const eventSchemas=new Map()
function events(names,fields={}){
  for(const kind of names.split(' ')){
    const test=schema({kind:k=>k===kind,id,t:activeTime,...fields})
    eventSchemas.set(kind,[...(eventSchemas.get(kind)||[]),test])
  }
}
events('fall',{amount:int(1,100)})
events('out spawn start buy draw reload empty jump land step pulse')
events('prepare start',{round:int(1,rules.relay.rounds)})
events('link break',{node:flag})
events('result',{winner:flag,reason:reasons,final:bool})
events('hit',{target:id,head:bool,amount:int(1,198)})
events('kill',{target:id,weapon,head:bool,streak:int(1,1000000)})
events('shot',{start:point,point,weapon,solid:bool,target:targetId})
function validEvents(data){
  return Array.isArray(data)&&data.length<=150&&data.every(event=>plain(event)&&(event.kind==='divine'?validDivineEvent(event,10,86410):eventSchemas.get(event.kind)?.some(test=>test(event))))
}
function ammoValid(ammo){
  return array(ammo,loadout.length)&&ammo.every((slot,k)=>{
    const capacity=gear[loadout[k]].mag
    return array(slot,2)&&int(0,capacity)(slot[0])&&int(0,3*capacity)(slot[1])
  })
}
const botShape=schema({
  focus:targetId,route:Array.isArray,goal:int(-1,10000),active:num(-1,6),scan:timer,
  fireDelay:timer,strafe:num(-1,2),side:int(-1,1),walk:timer,stuck:num(0,1),
  lastX:num(-64,64),lastZ:num(-64,64),searchX:num(-64,64),searchZ:num(-64,64),
  memory:timer,hearing:timer,lane:flag,hesitate:timer,engaged:int(0,1000000)
})
const count=int(0,1000000)
const actorShape=schema({
  id,team:flag,place:int(0,254),inside:bool,useHeld:bool,position:point,yaw:num(-1e8,1e8),pitch:num(-Math.PI/2,Math.PI/2),
  speed:num(0,7.11),crouch:unit,grounded:bool,sprint:bool,moveX:num(-7.11,7.11),moveZ:num(-7.11,7.11),vy:num(-80,7.46),
  fire:activeTime,hit:activeTime,death:activeTime,hp:int(0,100),shield:int(0,45),alive:bool,respawn:num(-1,2.37),
  grace:num(0,1.33),weapon,primary:weapon,ammo:ammoValid,reload:unit,draw:unit,bloom:unit,shots:count,ads:unit,
  punch:num(-1,1),sway:num(-1,1),kills:count,deaths:count,assists:count,streak:count,best:count,heads:count,
  progress:unit,interact:int(-1,1),credits:int(0,8000),objectives:count,damage:count,fired:count,hits:count,
  attackers:list=>array(list,10)&&list.every(int(0,145)),step:unit,spotted:num(0,1.35),bot:botShape
})
function validActor(a,i,match,arena,ceiling){
  if(a?.divinity)return validDivineActor(a,i,match,arena,actorShape)
  if(!actorShape(a)||a.id!==i||a.team!==Number(i>=partySize(match.options.mode))||a.alive!==(a.hp>0))return false
  if(a.weapon!=='pistol'&&a.primary!==a.weapon||a.heads>a.kills||a.streak>a.best||a.best>a.kills)return false
  if(Math.max(a.fire,a.death,a.hit)>match.time+10.1||a.grounded&&a.vy!==0)return false
  const b=a.bot,n=arena.nodes.length
  if(b.focus!==-1&&(b.focus>=match.actors.length||Number(b.focus>=partySize(match.options.mode))===a.team))return false
  if(Math.max(Math.abs(b.lastX),Math.abs(b.searchX))>arena.width+15||Math.max(Math.abs(b.lastZ),Math.abs(b.searchZ))>arena.depth+15)return false
  const route=b.route
  if(b.goal>=n||route.length>n||route.length&&route.at(-1)!==b.goal||new Set(route).size!==route.length)return false
  for(let j=0;j<route.length;j++){
    if(!Number.isInteger(route[j])||route[j]<0||route[j]>=n)return false
    if(j&&!arena.nav.hasEdge(route[j-1],route[j]))return false
  }
  if(a.place)return !a.progress&&validPlace(arena,a)
  if(a.inside)return false
  const p=a.position
  if(Math.abs(p.x)>arena.width-radius+.001||Math.abs(p.z)>arena.depth-radius+.001||p.y<0||p.y>ceiling)return false
  return validGround(arena,a)
}
const flags=v=>array(v,2)&&v.every(count)
const pinCheck=schema({x:num(-128,128),z:num(-194,194)})
const gameFields={
  waypoint:v=>v===null||pinCheck(v),
  options:matchOptions,mode:v=>v==='relay',level:settings.level,startingSeed:int(1,4294967295),seed:int(0,4294967295),ticks:int(0,86400*120),
  time:activeTime,auto:bool,round:int(1,rules.relay.rounds),score:flags,winner:int(-1,1),events:validEvents,
  held:bool,attack:flag,watching:int(0,4),roundLoss:flags,route:flag,phase:one(['prepare','live','between']),
  remaining:num(0,210),linked:int(-1,1),linker:targetId,reason:s=>s===''||reasons(s),overtime:bool
}
const matchShape=schema({...gameFields,actors:list=>Array.isArray(list)&&list.length>=3&&list.length<=9})
function validMatch(m){
  if(m?.mode==='royale')return validRoyale(m)
  if(!matchShape(m)||!checkChoice(m.options)||isRoyale(m.options.mode)||m.options.level!==m.level||m.overtime)return false
  if(m.options.divinity!==m.actors[0]?.divinity||m.events.some(e=>
    e.kind==='divine'&&e.divinity!==m.actors[e.id]?.divinity||e.kind==='hit'&&e.amount>145&&!m.actors[e.target]?.divinity))return false
  const chapter=chapterOf(m),size=partySize(m.options.mode)
  if(!int(0,2)(chapter)||m.actors.length!==castSize(m.options.mode,chapter)||m.watching>=size)return false
  if(Math.abs(m.time-m.ticks/120)>1e-8||m.events.some(e=>e.t>m.time+1e-8||e.id>=m.actors.length||e.target>=m.actors.length))return false
  const between=m.phase==='between'
  if(m.attack!==Number(m.round>rules.relay.half)||between!==(m.winner>=0)||between!==(m.reason!==''))return false
  if((m.linker<0)!==(m.linked<0)||m.linker>=m.actors.length||m.linker>=0&&Number(m.linker>=size)!==m.attack)return false
  if(Math.max(...m.score)>=rules.relay.goal||m.score[0]+m.score[1]!==m.round-1+Number(between))return false
  if(m.phase==='prepare'&&(m.remaining>rules.relay.buy||m.linked!==-1)||between&&(m.remaining>rules.relay.interval||!m.score[m.winner]))return false
  if(m.remaining>(m.linked<0?rules.relay.time:rules.relay.upload)||m.watching&&m.actors[0].alive)return false
  const arena=getArena(chapterArea(m.options,chapter))
  if(m.waypoint&&(Math.abs(m.waypoint.x)>arena.width||Math.abs(m.waypoint.z)>arena.depth))return false
  return m.actors.every((actor,i)=>validActor(actor,i,m,arena,60))
}

const fields=Object.keys(gameFields)
function capture(game){
  if(game.mode==='royale')return captureRoyale(game)
  const state={}
  for(const k of fields)state[k]=game[k]
  state.actors=game.actors.map(({name,...actor})=>actor)
  const snapshot=JSON.parse(JSON.stringify(state))
  return validMatch(snapshot)?snapshot:null
}
function restore(snapshot){
  if(snapshot.mode==='royale')return restoreRoyale(snapshot)
  const copy=JSON.parse(JSON.stringify(snapshot))
  const game=createGame(copy.options,copy.startingSeed)
  game.setChapter(chapterOf(copy))
  for(const k of fields)game[k]=copy[k]
  for(const a of copy.actors){
    const actor=game.actors[a.id]
    a.position=actor.position.copy(a.position)
    Object.assign(actor,a)
    if(actor.divinity)restoreDivineActor(actor)
  }
  for(const event of game.events)if(event.kind==='shot'||event.kind==='divine'){
    event.start=new Vector3().copy(event.start)
    event.point=new Vector3().copy(event.point)
  }
  return game
}
const format=schema({version:v=>v===2,serial:total,options:validSettings,stats:validStats,locker:validLocker,match:m=>m===null||validMatch(m)})
const legacyCampusEdge=216-.36+.001
const legacyCampusAxis=num(-legacyCampusEdge,legacyCampusEdge)
const legacyCampusPoint=schema({x:legacyCampusAxis,y:num(0,80),z:legacyCampusAxis})
function validLegacyMatch(m,allowed){
  if(!plain(m)||!plain(m.options)||!allowed.includes(m.mode)||m.mode!==m.options.mode)return false
  const royale=m.mode==='royale',position=royale?legacyCampusPoint:point,hp=int(0,100)
  return array(m.actors,royale?100:10)&&m.actors.every((a,i)=>plain(a)&&a.id===i&&position(a.position)&&hp(a.hp))
}
function migrate(data){
  const list=data?.stats?.byMode
  if(data?.version!==1||!plain(list)||!plain(data.options))return
  const hasRoyale=Object.hasOwn(list,'royale')
  const required=hasRoyale?['relay','clash','range','royale']:['relay','clash','range']
  if(Object.keys(list).length!==required.length||!required.every(m=>saneRecord(list[m],m==='relay'?7:1))||!required.includes(data.options.mode))return
  const legacy=emptyRecord()
  for(const id of ['relay','clash'])addTo(legacy,list[id])
  const byMode=Object.fromEntries(modes.map(m=>[m,emptyRecord()]))
  if(hasRoyale)byMode.royale=list.royale
  const stats=totals(byMode,legacy)
  if(!counters.every(k=>stats[k]===data.stats[k])||!int(0,list.range.kills)(data.stats.rangeBest)||list.range.wins)return
  if(data.match!==null&&(!total(data.serial)||!data.serial||!validLegacyMatch(data.match,required)))return
  data.stats=stats
  data.version=2
  data.options.mode=data.options.mode==='royale'?'royale':data.options.mode==='range'?'campaign':'coop'
  data.match=null
  if(!Object.hasOwn(data,'locker')){
    data.locker=freshLocker()
    const keys=data.options?.bindings
    if(!plain(keys))return
    const taken=new Set([...actions].slice(0,-2).map(k=>keys[k]??k))
    for(const k of ['KeyM','KeyV']){
      if(taken.has(k)&&!Object.hasOwn(keys,k)){
        keys[k]=[...actions,'KeyP','KeyN','KeyO'].find(x=>!taken.has(x)&&x!=='KeyM'&&x!=='KeyV')
        taken.add(keys[k])
      }
    }
  }
}
function decode(text){
  if(typeof text!=='string'||!text.length||text.length>maxSize)return null
  try{
    const data=JSON.parse(text)
    migrate(data)
    if(plain(data.options)&&!Object.hasOwn(data.options,'players'))data.options.players=rules.royale.players
    upgradeLocker(data.locker)
    const old=data.match
    if(data.version===2&&old?.mode==='royale'&&old.actors?.length===100&&old.remaining>0&&
       old.ticks/120===old.time&&old.remaining+old.time===1730&&old.actors.every((a,i)=>a?.id===i&&int(0,100)(a.hp)))data.match=null
    if(format(data))return !data.match||data.serial>0?data:null
    if(data.version!==2||!total(data.serial)||!data.serial||!data.match||!checkChoice(old.options)||!Array.isArray(old.actors)||
       old.actors.length>rules.royale.players||old.loot?.length>rules.royale.players+rules.royale.supplies)return null
    const area=old.mode==='royale'?'campus':chapterArea(old.options,chapterOf(old))
    return recoverRooms(getArena(area),old)&&format(data)?data:null
  }catch{return null}
}
function protect(data){
  lockLocker(data.locker)
  Object.freeze(data.options.bindings)
  Object.freeze(data.options)
  for(const record of Object.values(data.stats.byMode))Object.freeze(record)
  Object.freeze(data.stats.legacy)
  Object.freeze(data.stats.byMode)
  Object.freeze(data.stats)
  return data
}
const completed=new WeakSet()

export function createProfile(){
  const offline=globalThis.POLYU_RELEASE===true&&globalThis.location?.protocol==='file:'
  const slots=new WeakMap()
  let store=null,previous=null,data=protect(initial()),epoch=0
  let status=offline?'memory':'web'
  function persist(importing=false){
    if(!store||status==='invalid'&&!importing)return
    const text=JSON.stringify(data)
    if(text===previous)return
    try{
      if(store.getItem(key)!==previous){
        store=null
        status='memory'
        return
      }
      store.setItem(key,text)
      previous=text
      status='saved'
    }catch{
      store=null
      status='memory'
    }
  }
  if(offline){
    try{
      store=globalThis.localStorage
      previous=store.getItem(key)
      if(previous===null){
        const old=store.getItem('bayfront-strike.profile.v1')
        const parsed=decode(old)
        if(parsed)data=protect(parsed)
        persist()
      }
      else{
        const parsed=decode(previous)
        if(parsed){
          data=protect(parsed)
          status='saved'
        }else status='invalid'
      }
    }catch{
      store=null
      status='memory'
    }
  }
  function configure(partial){
    if(!plain(partial))return
    const options={...data.options}
    for(const k of Object.keys(settings)){
      if(!Object.hasOwn(partial,k)||!settings[k](partial[k]))continue
      options[k]=k==='bindings'?{...partial[k]}:partial[k]
    }
    if(Object.hasOwn(partial,'divinity')){
      if(divinities.includes(partial.divinity))options.divinity=partial.divinity
      else if(partial.divinity==='')delete options.divinity
    }
    data.options=options
    protect(data)
    persist()
  }
  function hasMatch(){
    return data.match!==null
  }
  function resume(){
    if(!hasMatch())return null
    const game=restore(data.match)
    slots.set(game,{serial:data.serial,epoch})
    return game
  }
  function serialOf(game){
    if(!offline||!(game instanceof Battle)||game.online||completed.has(game))return 0
    const slot=slots.get(game)
    if(!slot)return total(data.serial+1)?data.serial+1:1
    return slot.epoch===epoch&&slot.serial===data.serial&&hasMatch()?slot.serial:0
  }
  function save(game){
    if(!offline||!(game instanceof Battle)||game.online)return false
    if(game.phase==='end')return finish(game)
    const serial=serialOf(game)
    if(!serial)return false
    let match
    try{match=capture(game)}catch{return false}
    if(!match)return false
    if(serial<data.serial)epoch++
    slots.set(game,{serial,epoch})
    data.serial=serial
    data.match=match
    persist()
    return true
  }
  function finish(game){
    const serial=serialOf(game)
    if(!serial||game.phase!=='end')return false
    const stats=result(data.stats,game)
    if(!stats||!credit(game))return false
    completed.add(game)
    data.stats=stats
    data.serial=serial
    data.match=null
    protect(data)
    persist()
    return true
  }
  function replaceLocker(value){
    data.locker=lockLocker(value)
    persist()
  }
  function dress(look){
    const next=equip(data.locker,look)
    if(!next)return false
    replaceLocker(next)
    return true
  }
  function viewpoint(third){
    if(typeof third==='boolean')replaceLocker({...data.locker,third})
  }
  function lineup(seed){
    if(int(0,4294967295)(seed))data.locker=lockLocker({...data.locker,roll:seed})
  }
  function credit(game){
    const locker=data.locker
    const amount=reward(game)
    if(!total(amount))return false
    const balance=Math.min(9999999,locker.balance+amount)
    data.locker=lockLocker({...locker,balance})
    return true
  }
  function settle(game){
    const before=data.locker.balance
    if(offline&&!game.online)finish(game)
    else if(game instanceof Battle&&game.phase==='end'&&!completed.has(game)&&result(data.stats,game)&&credit(game)){
      completed.add(game)
      if(offline){data.stats=result(data.stats,game);protect(data);persist()}
    }
    return data.locker.balance-before
  }
  function discard(){
    if(!hasMatch())return
    data.match=null
    persist()
  }
  function exportText(){
    return offline?JSON.stringify(data):''
  }
  function importText(text){
    if(!offline)return false
    const parsed=decode(text)
    if(!parsed)return false
    epoch++
    data=protect(parsed)
    persist(true)
    return true
  }
  return {offline,get durable(){return !!store&&status!=='invalid'},get status(){return status},
    get options(){return data.options},get stats(){return data.stats},
    get locker(){return data.locker},dress,viewpoint,lineup,settle,
    get savedOptions(){return data.match?{...data.match.options}:null},
    hasMatch,resume,save,finish,discard,configure,exportText,importText}
}
