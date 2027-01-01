import {Vector3} from 'three'
import {powers,validDivinity,doubleJump,flightSpeed,liftSpeed,maxHealth} from './divinity.js'
import {validDivinePosition} from './divine-flight.js'
import {building} from './places.js'
import {sameSpace,spaceRay} from './storeys.js'

const within=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max
const integer=(n,min,max)=>Number.isSafeInteger(n)&&within(n,min,max)
const exact=(o,keys)=>!!o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
const point=p=>exact(p,['x','y','z'])&&within(p.x,-512,512)&&within(p.z,-512,512)&&within(p.y,-512,512)
const vector=p=>new Vector3().copy(p)
const eventKeys=['kind','id','t','divinity','phase','start','point','target','solid','radius','duration']
const locatedKeys=[...eventKeys,'inside','place']

export function validDivineEvent(e,count,time){
  if(!exact(e,eventKeys)&&(!exact(e,locatedKeys)||typeof e.inside!=='boolean'||!integer(e.place,e.inside?1:0,254)))return false
  if(e.kind!=='divine'||!validDivinity(e.divinity)||!integer(e.id,0,Math.min(3,count-1))||
     !integer(e.target,-1,count-1)||!within(e.t,0,time)||typeof e.solid!=='boolean'||!point(e.start)||!point(e.point))return false
  const p=powers[e.divinity],distance=vector(e.point).distanceTo(e.start)
  if(distance>p.range+.0001||e.radius!==p.radius||e.solid&&e.target!==-1)return false
  if(e.divinity==='GPT')return e.phase==='beam'&&e.duration===p.interval
  if(e.phase==='launch')return e.divinity==='Gemini'&&e.target===-1&&within(e.duration,0,p.range/p.speed)&&Math.abs(distance-e.duration*p.speed)<.0001
  return e.phase==='impact'&&e.duration===p.duration
}

function validMeteor(arena,a,m){
  if(m===null)return true
  const {range}=powers.Gemini
  if(a.divinity!=='Gemini'||!a.cooldown||!a.fired||!exact(m,['start','dir','length','travel','inside','place'])||
     !point(m.start)||!point(m.dir)||Math.abs(vector(m.dir).lengthSq()-1)>1e-7||!within(m.length,0,range)||
     !within(m.travel,0,m.length)||typeof m.inside!=='boolean'||!integer(m.place,0,254)||
     (m.place?!building(arena,m.place):m.inside)||!sameSpace(m,a))return false
  const p=m.start
  if(Math.abs(p.x)>arena.width+15||Math.abs(p.z)>arena.depth+15||p.y<0||p.y>150)return false
  return Math.abs(spaceRay(arena,{...m,divinity:a.divinity},p,m.dir,range)-m.length)<1e-6
}

export function validDivineActor(a,i,match,arena,actorShape){
  if(!a||Object.getPrototypeOf(a)!==Object.prototype||i!==0||a.id!==i||a.team!==0||
    !validDivinity(a.divinity)||match.options.divinity!==a.divinity)return false
  const {divinity,flying,cooldown,channel,jumpWindow,meteor,...base}=a
  const max=maxHealth(a),power=powers[divinity],dropping=a.drop&&a.drop.stage!=='landed'
  if(!integer(a.hp,0,max)||a.alive!==(a.hp>0)||a.shield!==0||a.reload!==0||a.draw!==1||
    a.weapon!==a.primary||a.hits>a.fired||a.heads>a.kills||a.streak>a.best||a.best>a.kills||
    !within(a.speed,0,flightSpeed+.01)||!within(a.vy,-80,liftSpeed)||a.grounded&&(a.vy!==0||flying)||
    typeof flying!=='boolean'||!within(jumpWindow,0,doubleJump)||!within(cooldown,0,power.cooldown)||
    !within(channel,0,divinity==='GPT'?power.duration:0)||channel>cooldown||!validMeteor(arena,a,meteor)||
    (!a.alive||dropping)&&(flying||jumpWindow||channel)||dropping&&(cooldown||meteor)||
    Math.max(a.fire,a.death,a.hit)>match.time+10.1)return false
  if(!dropping&&(!within(a.moveX,-flightSpeed,flightSpeed)||!within(a.moveZ,-flightSpeed,flightSpeed)))return false
  if(match.mode==='relay'){
    if(!Array.isArray(a.attackers)||a.attackers.length!==10||!a.attackers.every(n=>integer(n,0,max))||
       a.attackers.reduce((sum,n)=>sum+n,0)>max-a.hp||a.progress&&(!a.grounded||a.place))return false
    base.attackers=a.attackers.map(()=>0)
  }
  if(!actorShape({...base,hp:Math.min(100,a.hp),speed:0,moveX:dropping?a.moveX:0,moveZ:dropping?a.moveZ:0,vy:0}))return false
  if(match.mode==='relay'&&(a.bot.route.length||a.bot.goal!==-1||a.bot.focus!==-1))return false
  return !!dropping||validDivinePosition(arena,a)
}

export function restoreDivineActor(a){
  if(!a.meteor)return
  a.meteor.start=vector(a.meteor.start)
  a.meteor.dir=vector(a.meteor.dir)
}
