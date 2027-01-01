import {Vector3} from 'three'
import {angular,gear,loadout} from './ordnance.js'
import {castSize,rules,chapterOf} from './battle.js'
import {phases as zonePhases} from './royale.js'
import {dropRules} from './drop.js'
import {clamp} from './arena.js'
import {validPlayers} from './lobby-menu.js'
import {powers,divinities,flightSpeed,flightLimit,liftSpeed,doubleJump,maxHealth} from './divinity.js'

const version=7,divineVersion=8
const effects=['beam','launch','impact']
const phases=['prepare','live','between','end']
const reasons=['','eliminated','held','cut','uploaded','survived','draw']
const kinds=['start','step','jump','land','draw','reload','empty','out','loot','fall','shot','kill','hit','prepare','link','break','pulse','buy','result','storm','divine']
const priorities=k=>k==='step'?0:k==='shot'||k==='reload'||k==='land'?1:2
const byte=n=>clamp(Math.round(n*255),0,255)
const speed=n=>clamp(Math.round(n*100),-32767,32767)
const maximum=16384
const assert=ok=>{if(!ok)throw Error('Invalid match frame')}
export const swap=(id,self)=>id===self?0:!id?self:id

export function matchFrame(game,list){
  const buffer=new ArrayBuffer(maximum),v=new DataView(buffer)
  let at=0
  const u=n=>v.setUint8(at++,n)
  const i=n=>{v.setInt16(at,n,true);at+=2}
  const w=n=>{v.setUint16(at,n,true);at+=2}
  const point=(p,scale=1)=>{i(speed(p.x/scale));i(speed(p.y/scale));i(speed(p.z/scale))}
  const divine=game.actors.slice(0,4).some(a=>a.divinity)
  u(divine?divineVersion:version)
  v.setFloat64(at,Date.now(),true);at+=8
  v.setUint32(at,game.ticks,true);at+=4
  u(phases.indexOf(game.phase));u(game.chapter||0);u(game.round)
  v.setUint32(at,Math.round(Math.max(0,game.remaining)*120),true);at+=4
  u(game.score[0]);u(game.score[1]);u(game.winner+1);u(reasons.indexOf(game.reason))
  u(game.attack);u(game.linked+1);u(game.linker+1)
  u(game.alive);u(game.teams);u(game.placement)
  u(game.actors.length)
  u(game.drop?1:0)
  if(game.mode==='royale'){
    u(game.zone.stage)
    v.setUint32(at,game.zone.start,true);at+=4
  }
  for(const a of game.actors){
    point(a.position);u(a.place)
    if(game.drop){
      const d=a.drop
      u(dropRules.stages.indexOf(d.stage));w(Math.round(d.elapsed*120));point(d);u(d.roof||0)
    }
    i(Math.round(angular(a.yaw)*10000));i(Math.round(a.pitch*10000))
    i(speed(a.moveX));i(speed(a.moveZ));i(speed(a.vy))
    if(divine&&a.id<4){
      w(a.hp)
      u((divinities.indexOf(a.divinity)+1)|(+!!a.flying<<2)|(+!!a.meteor<<3))
      if(a.divinity){
        w(Math.round(a.cooldown*120));u(Math.round(a.channel*120));u(Math.round(a.jumpWindow*120))
        const m=a.meteor
        if(m){
          point(m.start)
          point(m.start.clone().addScaledVector(m.dir,m.length),2)
          w(Math.round(m.travel*100))
        }
      }
    }else u(a.hp)
    u(a.shield)
    u(loadout.indexOf(a.weapon)|(loadout.indexOf(a.primary)<<2)|(+a.grounded<<4)|(+a.sprint<<5)|(+a.inside<<6))
    u(byte(a.crouch));u(byte(a.ads));u(byte(a.reload));u(byte(a.draw))
    u(byte(a.death/2));u(byte(a.fire/2));u(byte(a.hit/2));u(byte(a.grace/6))
    u(byte(a.step));u(byte(a.spotted/1.4));u(byte(a.progress));u(a.interact+1)
    u(a.kills);u(a.deaths)
    if(a.id<4){
      u(a.assists);u(a.heads);u(a.objectives);u(a.best);u(a.streak)
      w(a.damage);w(a.hits);w(a.fired);w(a.credits)
      i(Math.round(a.punch*10000));i(Math.round(a.sway*10000));u(byte(a.bloom*10))
      for(const [mag,reserve] of a.ammo){u(mag);u(reserve)}
    }
  }
  const loot=game.loot??[]
  w(loot.length)
  for(const p of loot){point(p);u(+p.drop|(+!!p.inside<<1));u(p.place||0)}
  const pings=game.waypoint?[{id:0,...game.waypoint},...game.pings]:game.pings
  u(pings.length)
  for(const p of pings){u(p.id);i(speed(p.x));i(speed(p.z))}
  if(list.length>150||at+1+list.length*21>maximum)list=list.slice().sort((a,b)=>priorities(a.kind)-priorities(b.kind)).slice(-Math.min(150,Math.floor((maximum-at-1)/21))).sort((a,b)=>a.t-b.t)
  u(list.length)
  for(const e of list){
    u(kinds.indexOf(e.kind));u(e.id);u((e.target??-1)+1)
    if(e.kind==='divine'){
      u(divinities.indexOf(e.divinity)+1)
      u((effects.indexOf(e.phase)<<3)|Number(!!e.solid)<<1)
      w(Math.round(e.duration*1000));u(+e.inside);u(e.place)
      point(e.start);point(e.point,2)
      continue
    }
    u(loadout.indexOf(e.weapon)+1)
    u(Number(!!e.head)|Number(!!e.solid)<<1|Number(!!e.final)<<2)
    u(e.amount);u(e.streak);u(e.node);u(e.winner)
    if(e.kind==='shot'){point(e.start);point(e.point)}
  }
  return new Uint8Array(buffer,0,at)
}

export function readFrame(data,mode,self,players=200){
  if(!(data instanceof Uint8Array)||data.byteLength>maximum)return null
  try{
    const v=new DataView(data.buffer,data.byteOffset,data.byteLength)
    let at=0
    const u=()=>v.getUint8(at++)
    const i=()=>{const n=v.getInt16(at,true);at+=2;return n}
    const w=()=>{const n=v.getUint16(at,true);at+=2;return n}
    const point=(scale=1)=>new Vector3(i()*scale/100,i()*scale/100,i()*scale/100)
    const protocol=u(),divine=protocol===divineVersion
    if(!divine&&protocol!==version)return null
    const serverTime=v.getFloat64(at,true);at+=8
    assert(Number.isSafeInteger(serverTime)&&serverTime>0&&serverTime<8640000000000000)
    const ticks=v.getUint32(at,true);at+=4
    const phase=phases[u()],chapter=u(),round=u(),remaining=v.getUint32(at,true)/120;at+=4
    const score=[u(),u()],winner=u()-1,reason=reasons[u()]
    const attack=u(),linked=u()-1,linker=swap(u()-1,self)
    const alive=u(),teams=u(),placement=u(),count=u(),flight=u()
    const royale=mode==='squad',campaign=rules.relay
    const budget=campaign.rounds*(campaign.time+campaign.buy+campaign.interval+campaign.upload)
    assert(royale?validPlayers(players):mode==='coop'&&ticks<=120*budget)
    assert(count===castSize(mode,chapter,players))
    assert(phase&&reason!==undefined&&winner<=2&&attack<2&&linked<=1&&linker<count&&round>0&&round<=(royale?1:campaign.rounds))
    const squads=Math.ceil(count/4)
    assert(chapter===chapterOf({round})&&score.every(s=>s<=campaign.goal)&&alive<=count&&teams<=squads&&placement<=squads)
    assert(remaining<=(royale?rules.royale.time:campaign.time))
    if(winner===2)assert(!royale&&phase==='end'&&reason==='draw'&&score.every(s=>s===campaign.half))
    if(!royale)assert(attack===Number(round>campaign.half))
    assert(phase==='end'||phase==='between'?winner>=0:winner<0)
    const state={serverTime,ticks,time:ticks/120,phase,chapter,round,remaining,score,winner,reason,attack,linked,linker}
    let zone=null
    if(royale){
      Object.assign(state,{alive,teams,placement})
      const stage=u(),start=v.getUint32(at,true);at+=4
      assert(stage<zonePhases.length&&start<=ticks+zonePhases[0].wait*120)
      zone={stage,start}
    }
    assert(flight===0||flight===1&&mode==='squad'&&ticks<=dropRules.duration*120)
    state.drop=flight?{time:ticks/120,done:false}:null
    const actors=[]
    for(let j=0;j<count;j++){
      const position=point(),place=u(),drop=flight?{stage:dropRules.stages[u()],elapsed:w()/120,...point(),roof:u()}:null
      if(drop)assert(drop.stage&&drop.elapsed<=dropRules.duration&&Math.abs(drop.x)<=128&&Math.abs(drop.z)<=194&&drop.y>=0&&drop.y<=125&&drop.roof<255)
      const yaw=i()/10000,pitch=i()/10000
      const moveX=i()/100,moveZ=i()/100,vy=i()/100
      const extended=divine&&j<4,hp=extended?w():u(),code=extended?u():0
      const divinity=divinities[(code&3)-1],flying=!!(code&4)
      assert(code<16&&(!(code&8)||divinity==='Gemini')&&(!flying||divinity&&hp>0))
      const cooldown=divinity?w()/120:0,channel=divinity?u()/120:0,jumpWindow=divinity?u()/120:0
      let meteor=null
      if(code&8){
        const start=point(),dir=point(2).sub(start),length=dir.length(),travel=w()/100
        assert(cooldown>0&&length<=powers.Gemini.range+.03&&travel<=length+.04)
        meteor={start,dir:dir.normalize(),length,travel:Math.min(length,travel)}
      }
      const shield=u(),bits=u()
      const weapon=loadout[bits&3],primary=loadout[(bits>>2)&3]
      const grounded=!!(bits&16),sprint=!!(bits&32),inside=!!(bits&64)
      const crouch=u()/255,ads=u()/255,reload=u()/255,draw=u()/255
      const death=u()*2/255,fire=u()*2/255,hit=u()*2/255,grace=u()*6/255
      const step=u()/255,spotted=u()*1.4/255,progress=u()/255,interact=u()-1
      const kills=u(),deaths=u()
      const maxMove=flight?55:divinity?flightSpeed:8
      assert(hp<=maxHealth({divinity})&&shield<=45&&Math.abs(pitch)<=1.58&&interact<=1&&bits<128&&place<255&&(!inside||place>0)&&(!place||!drop||drop.stage==='landed')&&Math.abs(moveX)<=maxMove&&Math.abs(moveZ)<=maxMove&&Math.abs(vy)<=80)
      assert(Math.abs(position.x)<=(inside?143:128)&&Math.abs(position.z)<=(inside?209:194)&&position.y>=0&&position.y<=(flight?183:divinity?flightLimit:place?126:80))
      const a={position,place,inside,drop,yaw,pitch,moveX,moveZ,vy,hp,shield,alive:hp>0,weapon,primary,grounded,sprint,crouch,ads,reload,draw,
        death,fire,hit,grace,step,spotted,progress,interact,kills,deaths,speed:Math.hypot(moveX,moveZ)}
      if(divinity){
        assert(!shield&&!reload&&vy<=liftSpeed&&cooldown<=powers[divinity].cooldown&&channel<=cooldown&&
          channel<=(divinity==='GPT'?powers.GPT.duration:0)&&jumpWindow<=doubleJump&&!(flying&&grounded))
        if(drop&&drop.stage!=='landed')assert(!cooldown&&!flying&&!jumpWindow)
        if(meteor)Object.assign(meteor,{inside,place})
        Object.assign(a,{divinity,flying,cooldown,channel,jumpWindow,meteor})
      }
      if(j<4){
        a.assists=u();a.heads=u();a.objectives=u();a.best=u();a.streak=u()
        a.damage=w();a.hits=w();a.fired=w();a.credits=w()
        a.punch=i()/10000;a.sway=i()/10000;a.bloom=u()/2550
        a.ammo=loadout.map(k=>{
          const mag=u(),reserve=u()
          assert(mag<=gear[k].mag&&reserve<=gear[k].mag*3)
          return [mag,reserve]
        })
      }
      actors[swap(j,self)]=a
    }
    const size=w(),loot=[]
    assert(size<=rules.royale.supplies+count)
    for(let j=0;j<size;j++){
      const {x,y,z}=point()
      const bits=u(),place=u()
      assert(bits<4&&place<255&&(place||bits<2)&&Math.abs(x)<=143&&Math.abs(z)<=209&&y>=0&&y<=126)
      const item={x,y,z,drop:!!(bits&1)}
      if(place)Object.assign(item,{place,inside:!!(bits&2)})
      loot.push(item)
    }
    const pins=u(),pings=[]
    assert(pins<=4)
    for(let j=0;j<pins;j++){
      const id=swap(u(),self),x=i()/100,z=i()/100
      assert(id<=3&&Math.abs(x)<=128&&Math.abs(z)<=194)
      if(id)pings.push({id,x,z})
    }
    const n=u(),events=[]
    assert(n<=150)
    for(let j=0;j<n;j++){
      const kind=kinds[u()],id=swap(u(),self),target=swap(u()-1,self),slot=u()-1,flags=u()
      if(kind==='divine'){
        const divinity=divinities[slot],phase=effects[flags>>3],duration=w()/1000
        const inside=u(),place=u()
        assert(divine&&divinity&&actors[id]?.divinity===divinity&&target<count&&phase&&!(flags&5)&&inside<=1&&place<255&&(!inside||place))
        const start=point(),end=point(2),power=powers[divinity]
        assert(start.distanceTo(end)<=power.range+.03)
        if(phase==='launch')assert(divinity==='Gemini'&&target===-1&&Math.abs(start.distanceTo(end)-duration*power.speed)<.07)
        else assert(divinity==='GPT'?phase==='beam'&&duration===power.interval:phase==='impact'&&duration===power.duration)
        events.push({kind,t:state.time,id,target,divinity,phase,inside:!!inside,place,duration,start,point:end,solid:!!(flags&2),radius:power.radius})
        continue
      }
      const weapon=loadout[slot]
      const amount=u(),streak=u(),node=u(),winner=u()
      assert(kind&&id<count&&target<count&&node<=1&&winner<=2)
      if(kind==='kill'||kind==='hit')assert(target>=0)
      if(kind==='kill'||kind==='shot')assert(weapon)
      if(kind==='storm')assert(royale&&amount>0&&amount<=100)
      const e={kind,t:state.time,id,target,weapon,head:!!(flags&1),solid:!!(flags&2),final:!!(flags&4),amount,streak,node,winner}
      if(kind==='shot'){e.start=point();e.point=point()}
      events.push(e)
    }
    return at===data.byteLength?{state,actors,events,loot,pings,zone}:null
  }catch{return null}
}
