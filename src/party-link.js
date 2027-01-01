import {lobbyLevels,validPlayers} from './lobby-menu.js'
import {slots,sizes} from './wardrobe.js'
import {validDivinity} from './divinity.js'

const site='https://ottonicolo.github.io/PolyU-Battleground/'
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const label='polyu-battleground-v3'
const limit=16384
const connectTime=18000,approvalTime=60000,recoveryTime=12000,activeTimeout=28000
const issue=new Set(['roomFull','roomBusy','declined','kicked','hostLeft','timeout','protocol','unavailable'])
const encoder=new TextEncoder()
const quiet=()=>{}
const exact=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
const slot=x=>Number.isInteger(x)&&x>0&&x<4
const seq=x=>Number.isSafeInteger(x)&&x>=0
const validLook=o=>exact(o,slots)&&slots.every(k=>seq(o[k])&&o[k]<sizes[k])
function validSettings(s){
  const fields=['mode','level','arena']
  if(s?.mode==='squad'&&Object.hasOwn(s,'players')){
    if(!validPlayers(s.players))return false
    fields.push('players')
  }
  return exact(s,fields)&&['squad','coop'].includes(s.mode)&&lobbyLevels.includes(s.level)&&['canopy','switchyard','highrise'].includes(s.arena)
}
const freeze=o=>Object.freeze({...o})
const member=p=>Object.freeze({...p,look:freeze(p.look)})
const memberKeys=['id','name','look','ready','online']
const validMember=p=>exact(p,validDivinity(p?.divinity)?[...memberKeys,'divinity']:memberKeys)&&(p.id===0||slot(p.id))&&typeof p.online==='boolean'&&typeof p.ready==='boolean'&&!!p.name&&playerName(p.name)===p.name&&validLook(p.look)
const roster=(group,self)=>Array.isArray(group)&&group.length>1&&group.length<=4&&group.every(validMember)&&group[0].id===0&&group[0].online&&group[0].ready&&new Set(group.map(p=>p.id)).size===group.length&&group.some(p=>p.id===self&&p.online)
const validStart=o=>exact(o,['seed'])&&seq(o.seed)
const validRound=o=>exact(o,['id','seed'])&&seq(o.seed)&&seq(o.id)&&o.id>0&&o.id<=4294967295
const liveRoom=code=>label+'-'+code
function random(n){
  const bytes=crypto.getRandomValues(new Uint8Array(n))
  return Array.from(bytes,v=>alphabet[v&31]).join('')
}
export function roomCode(value){
  if(typeof value!=='string'||value.length>2048)return ''
  let raw=value.trim()
  const i=raw.indexOf('#')
  if(i>=0)raw=new URLSearchParams(raw.slice(i+1)).get('room')||''
  raw=raw.toUpperCase().replace(/[ -]/g,'')
  return raw.length===8&&Array.from(raw).every(x=>alphabet.includes(x))?raw:''
}
export function inviteURL(code){
  const room=roomCode(code)
  if(!room)return ''
  const loc=globalThis.location
  const local=loc&&/^https?:$/.test(loc.protocol)&&['localhost','127.0.0.1','[::1]'].includes(loc.hostname)
  return (local?loc.origin+loc.pathname:site)+'#room='+room
}
export function playerName(value){
  if(typeof value!=='string'||value.length>64)return ''
  const name=value.normalize('NFC').trim().replace(/ +/g,' ')
  return /^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._·-]{0,15}$/u.test(name)?name:''
}
async function makePeer(id){
  if(!globalThis.RTCPeerConnection||!globalThis.WebSocket)throw Error('unsupported')
  const library=await import('peerjs')
  const Peer=library.Peer??library.default?.Peer
  return new Peer(id,{secure:true,debug:0})
}
function close(link){
  try{link?.close()}catch{}
}
function encode(parts,max=limit){
  try{
    const raw=JSON.stringify(parts)
    return raw.length<=max&&encoder.encode(raw).length<=max?raw:null
  }catch{return null}
}
function frame(data,round){
  if(!(data instanceof Uint8Array||data instanceof ArrayBuffer))return encode(['frame',round,data],limit+32)
  if(!data.byteLength||data.byteLength>limit)return null
  const packed=new Uint8Array(4+data.byteLength)
  new DataView(packed.buffer).setUint32(0,round)
  packed.set(data instanceof Uint8Array?data:new Uint8Array(data),4)
  return packed.buffer
}

export function createParty({peerFactory=makePeer,onChange=quiet,onStart=quiet,onData=quiet,onLeave=quiet,onEnd=quiet,clock=globalThis}={}){
  const now=()=>Math.round(clock.performance?.now?.()??clock.Date.now())
  const links=new Set(),seats=new Map()
  let peer,local,remote,identity,settings,interval,round,consent=false
  let role='',phase='idle',room='',self=-1,members=[],status='',ping=0
  let generation=0,serial=0,deadline=0,signalDue=0,retryDue=0,secret='',resumeBy=0
  const host=()=>role==='host'
  const windowMs=()=>round?activeTimeout:recoveryTime
  const canStart=()=>host()&&phase==='lobby'&&members.every(m=>m.online&&m.ready)
  function snapshot(){
    const requests=[]
    if(host())for(const c of links)if(c.request)requests.push(c.request)
    return Object.freeze({role,phase,room,self,members:Object.freeze(members.slice()),requests:Object.freeze(requests),status,ping,canStart:canStart(),settings:settings||null})
  }
  let state=snapshot()
  function update(){
    state=snapshot()
    onChange(state)
  }
  function defer(fn,ms){
    const job=clock.setTimeout(fn,ms)
    job?.unref?.()
  }
  function sendPacket(c,data,critical=true){
    if(!links.has(c)||!c.link.open||data==null)return false
    if(!critical&&c.sent){
      const ts=now()
      if(ts-c.sent>1500){
        if(ts<c.nextFrame)return false
        c.nextFrame=ts+500
      }
    }
    const queued=c.link.dataChannel?.bufferedAmount||0
    if(queued>(critical?196608:32768)||c.link.bufferSize>0){
      c.slowUntil=now()+3000
      return false
    }
    try{c.link.send(data);return true}catch{return false}
  }
  const command=(c,...args)=>sendPacket(c,encode(args,2048))
  function detach(c,reason){
    if(!links.has(c))return
    if(reason)command(c,...(host()?['drop',reason]:['bye']))
    c.pending=null
    links.delete(c)
    if(c===remote)remote=null
    if(reason)defer(()=>close(c.link),120)
    else close(c.link)
  }
  function finish(reason='',notify=true){
    const prior=role,admitted=self>=0,old=peer
    if(interval!=null)clock.clearInterval(interval)
    interval=null
    generation++
    for(const c of links)detach(c,notify?(host()?'hostLeft':'left'):'')
    seats.clear()
    peer=remote=round=null
    if(old){
      const destroy=()=>{try{old.destroy()}catch{}}
      if(notify)defer(destroy,180)
      else destroy()
    }
    secret='';consent=false;members=[];self=-1;ping=deadline=signalDue=retryDue=resumeBy=0
    phase=reason?'error':'idle'
    status=reason
    if(!reason){role=room='';local=identity=settings=null}
    update()
    if(admitted&&prior==='guest')onLeave(reason||'left',0)
  }
  function outgoing(c,...args){
    if(command(c,...args))return true
    lost(c)
    return false
  }
  function rosterChanged(){
    for(const seat of seats.values())if(seat.c)outgoing(seat.c,'roster',members)
    update()
  }
  function amend(id,patch){
    members=members.map(m=>m.id===id?member({...m,...patch}):m)
  }
  function remove(id,why){
    const s=seats.get(id)
    if(!s)return false
    if(s.c)detach(s.c,why==='kicked'?why:'')
    seats.delete(id)
    members=members.filter(m=>m.id!==id)
    rosterChanged()
    onLeave(why,id)
    return true
  }
  function lost(c){
    if(!links.has(c))return
    detach(c)
    if(host()){
      const seat=seats.get(c.seat)
      if(seat?.c===c){
        seat.c=null
        seat.expiry=now()+windowMs()
        amend(c.seat,{online:false,ready:false})
        rosterChanged()
      }else if(c.request)update()
    }else if(secret){
      phase='reconnecting'
      status='reconnecting'
      resumeBy||=now()+windowMs()
      retryDue=now()+700
      update()
    }else finish('network',false)
  }
  function reject(c,why){
    if(host()){
      const pending=!!c.request
      if(c.seat)return remove(c.seat,'kicked')
      detach(c,why)
      if(pending)update()
    }else finish(why,false)
    return false
  }
  function admit(c,id,seat){
    c.seat=id;c.request=null;c.until=0
    seat.c=c;seat.expiry=0
    amend(id,{online:true})
    if(!outgoing(c,'accepted',id,seat.key,settings,members,round))return false
    rosterChanged()
    return true
  }
  function hostControl(c,msg){
    const [cmd,x,y]=msg
    if(cmd==='bye'&&msg.length===1){
      if(c.seat)return remove(c.seat,'left')
      const pending=!!c.request
      detach(c)
      if(pending)update()
      return true
    }
    if(c.seat){
      if(cmd==='ready'&&msg.length===2&&typeof x==='boolean'){
        if(!round&&members.some(m=>m.id===c.seat&&m.ready!==x)){
          amend(c.seat,{ready:x});rosterChanged()
        }
        return true
      }
      return false
    }
    if(c.request)return false
    if(cmd==='resume'&&msg.length===3&&slot(x)){
      const seat=seats.get(x)
      if(!seat||seat.key!==y||seat.peer!==c.link.peer||seat.expiry&&seat.expiry<=now())return reject(c,'unavailable')
      if(seat.c)detach(seat.c)
      if(!round)amend(x,{ready:false})
      return admit(c,x,seat)
    }
    if(cmd!=='apply'||msg.length!==3&&!(msg.length===4&&validDivinity(msg[3]))||!x||playerName(x)!==x||!validLook(y))return false
    if(round||[...seats.values()].some(s=>s.peer===c.link.peer)||[...links].some(other=>other.request&&other.link.peer===c.link.peer))return reject(c,'roomBusy')
    if(seats.size>=3)return reject(c,'roomFull')
    c.until=now()+approvalTime
    c.request=member({id:String(++serial),name:x,look:y,...(msg[3]?{divinity:msg[3]}:{})})
    if(!outgoing(c,'wait',settings))return false
    update()
    return true
  }
  function localSeat(group,id){
    if(!roster(group,id))return false
    const p=group.find(m=>m.id===id)
    return p.name===local.name&&p.divinity===local.divinity&&slots.every(k=>p.look[k]===local.look[k])
  }
  function guestControl(c,msg){
    const [cmd,x,y,game,group,current]=msg
    if(cmd==='drop'&&msg.length===2&&issue.has(x)){
      finish(x,false)
      return true
    }
    if(!secret&&cmd==='wait'&&msg.length===2&&phase==='connecting'&&validSettings(x)){
      phase='waiting';settings=freeze(x);c.until=now()+approvalTime+2000
      update();return true
    }
    if(cmd==='accepted'&&msg.length===6&&slot(x)&&typeof y==='string'&&y.length===32&&validSettings(game)&&localSeat(group,x)){
      const back=phase==='reconnecting'&&secret===y&&self===x
      if(!back&&phase!=='waiting'||!settings||game.mode!==settings.mode||game.level!==settings.level||
         game.arena!==settings.arena||(game.players??200)!==(settings.players??200))return false
      const missed=current&&back&&!round&&consent
      if(current!==null&&(!back||!validRound(current)||!missed&&(current.id!==round?.id||current.seed!==round?.seed)))return false
      if(!current&&group.find(m=>m.id===x).ready)return false
      const ended=round&&!current
      consent=false
      c.seat=x;c.until=0;self=x
      secret=y;members=group.map(member)
      phase=current?'playing':'lobby'
      round=current
      status='';resumeBy=retryDue=0
      update()
      if(ended)onEnd(state)
      if(missed)onStart(freeze({seed:current.seed}),state)
      return true
    }
    if(!c.seat)return false
    if(cmd==='roster'&&msg.length===2&&localSeat(x,self)){
      members=x.map(member);update();return true
    }
    if(cmd==='start'&&phase==='lobby'&&msg.length===3&&seq(x)&&x>0&&x<=4294967295&&validStart(y)&&consent&&members.find(m=>m.id===self)?.ready){
      round={id:x,seed:y.seed};phase='playing';consent=false
      update();onStart(freeze(y),state);return true
    }
    if(cmd==='end'&&msg.length===2&&round?.id===x){
      phase='lobby';round=null
      members=members.map(m=>member({...m,ready:m.id===0}))
      update();onEnd(state);return true
    }
    return false
  }
  function deliverFrame(c,id,payload,bytes,ts){
    if(phase!=='playing'||id!==round.id)return
    if(c.frameRound!==id||ts-c.frameAt>=1000){
      c.frameRound=id;c.frameAt=ts;c.messages=c.bytes=0;c.pending=null
    }
    if(c.messages>=180||c.bytes+bytes>1200000){
      c.slowUntil=ts+3000
      if(!c.pending){
        const pending=c.pending={}
        defer(()=>{
          if(c.pending!==pending||!links.has(c))return
          c.pending=null
          deliverFrame(c,id,pending.payload,pending.bytes,now())
        },c.frameAt+1000-ts)
      }
      c.pending.payload=payload;c.pending.bytes=bytes
      return
    }
    c.messages++;c.bytes+=bytes
    onData(payload,host()?c.seat:0)
  }
  function receive(c,data){
    if(!links.has(c))return
    const ts=now()
    if(ts-c.window>=1000){c.window=ts;c.commands=0}
    const binary=data instanceof ArrayBuffer
    if(!binary&&typeof data!=='string')return reject(c,'protocol')
    if(!binary&&data.length>limit+32)return reject(c,'protocol')
    const bytes=binary?data.byteLength:encoder.encode(data).length
    if(bytes>limit+32||(!c.seat&&bytes>2048))return reject(c,'protocol')
    c.last=ts
    if(binary){
      if(!c.seat||bytes<=4||bytes>limit+4)return reject(c,'protocol')
      deliverFrame(c,new DataView(data).getUint32(0),new Uint8Array(data,4),bytes,ts)
      return
    }
    let msg
    try{msg=JSON.parse(data)}catch{return reject(c,'protocol')}
    if(!Array.isArray(msg)||!msg.length)return reject(c,'protocol')
    const [cmd,x,payload]=msg
    if(cmd==='frame'&&c.seat&&msg.length===3){
      deliverFrame(c,x,payload,bytes,ts)
      return
    }
    if(++c.commands>18||bytes>2048)return reject(c,'protocol')
    if(c.seat&&msg.length===2&&seq(x)){
      if(cmd==='ping'){outgoing(c,'pong',x);return}
      if(cmd==='pong'){
        if(x===c.sent){c.rtt=Math.max(1,ts-x);c.sent=0}
        return
      }
    }
    if(!(host()?hostControl(c,msg):guestControl(c,msg))&&links.has(c))reject(c,'protocol')
  }
  function attach(link){
    if(!link||links.size>=12||link.serialization!=='raw'||link.label!==label||link.reliable!==true){
      close(link)
      if(!host())finish('protocol',false)
      return
    }
    const ts=now()
    const c={link,window:ts,last:ts,until:ts+(secret?(round?8500:3500):connectTime),seat:0,sent:0,pingAt:ts+1000,rtt:0,slowUntil:0,commands:0,nextFrame:0,frameRound:0,frameAt:0,messages:0,bytes:0,pending:null}
    links.add(c)
    if(!host())remote=c
    const opened=()=>{
      if(!links.has(c)||c.opened)return
      c.opened=true;c.last=now()
      if(!host()){
        if(secret)outgoing(c,'resume',self,secret)
        else outgoing(c,'apply',local.name,local.look,...(local.divinity?[local.divinity]:[]))
      }
    }
    link.on('data',data=>receive(c,data))
    link.on('close',()=>lost(c))
    link.on('error',()=>lost(c))
    link.on('open',opened)
    if(link.open)opened()
  }
  function dial(){
    if(host()||remote||!peer||!peer.open||peer.destroyed)return
    retryDue=0
    try{
      const link=peer.connect(liveRoom(room),{label,serialization:'raw',reliable:true})
      if(link)attach(link)
      else if(secret)retryDue=now()+1000
      else finish('network',false)
    }catch{
      if(secret)retryDue=now()+1000
      else finish('network',false)
    }
  }
  function broken(current,error){
    if(current!==peer)return
    const type=error?.type
    if(type==='peer-unavailable'){
      if(host())return
      if(secret&&remote)return lost(remote)
      if(!secret)return finish('unavailable',false)
    }
    if(type==='unavailable-id')return finish('unavailable',false)
    if(type==='browser-incompatible'||type==='ssl-unavailable')return finish('unsupported',false)
    if(type==='webrtc'&&host())return
    if(self<0&&!secret&&!remote?.link.open)return finish('network',false)
    if(current.destroyed)return finish('network',false)
    signalDue||=now()+1000
  }
  async function open(){
    const ticket=++generation
    try{
      const candidate=peerFactory(identity)
      const p=candidate?.then?await candidate:candidate
      if(ticket!==generation){p?.destroy();return}
      peer=p
      const opened=()=>{
        if(peer!==p)return
        deadline=signalDue=0
        if(host()&&self<0){
          self=0;phase='lobby'
          members=[member({...local,id:0,ready:true,online:true})]
        }
        if(!host())dial()
        if(peer!==p)return
        if(phase!=='reconnecting')status=''
        update()
      }
      p.on('connection',link=>{
        if(peer!==p||!host()||self<0){close(link);return}
        attach(link)
      })
      p.on('call',close)
      p.on('error',e=>broken(p,e))
      p.on('disconnected',()=>{
        if(peer!==p)return
        signalDue=now()+800
        if(status!=='reconnecting'){status='reconnecting';update()}
      })
      p.on('close',()=>{if(peer===p)finish('network',false)})
      p.on('open',opened)
      if(p.open)opened()
    }catch(e){
      if(ticket===generation)finish(e?.message==='unsupported'?'unsupported':'network',false)
    }
  }
  function pulse(){
    const ts=now()
    if(resumeBy&&ts>=resumeBy||deadline&&ts>=deadline)return finish('timeout',false)
    if(signalDue&&ts>=signalDue&&peer){
      if(peer.disconnected&&!peer.destroyed){
        signalDue=ts+2500
        try{peer.reconnect()}catch{}
      }else if(peer.open)signalDue=0
    }
    if(retryDue&&ts>=retryDue)dial()
    let max=0,slow=false
    for(const c of links){
      if(c.until&&ts>=c.until){
        if(!host()&&secret)lost(c)
        else reject(c,'timeout')
        continue
      }
      if(!c.seat)continue
      if(ts-c.last>windowMs()){lost(c);continue}
      if(ts>=c.pingAt&&!c.sent){
        c.sent=ts;c.pingAt=ts+2000
        outgoing(c,'ping',ts)
      }
      if(c.rtt>max)max=c.rtt
      if(c.slowUntil>ts||c.rtt>350||c.sent&&ts-c.sent>2000)slow=true
    }
    for(const [id,s] of seats)if(s.expiry&&ts>=s.expiry)remove(id,'timeout')
    if(self<0||phase==='reconnecting')return
    const next=signalDue?'reconnecting':slow?'poor':''
    if(next!==status||ping!==max){ping=max;status=next;update()}
  }
  function begin(kind,code,player,options){
    if(phase!=='idle'&&phase!=='error')return false
    const name=playerName(player?.name)
    role=kind
    room=host()?'':roomCode(code)
    const invalidSkin=!validLook(player?.look)||player.divinity!==undefined&&player.divinity!==''&&!validDivinity(player.divinity)
    const error=!name?'invalidName':invalidSkin?'invalidLook':host()&&!validSettings(options)?'invalidSettings':!host()&&!room?'invalidRoom':''
    local=settings=null
    if(error){finish(error,false);return false}
    if(!globalThis.crypto?.getRandomValues){finish('unsupported',false);return false}
    if(host()){room=random(8);settings=freeze(options)}
    identity=liveRoom(host()?room:random(20))
    local=member({name,look:player.look,...(player.divinity?{divinity:player.divinity}:{})})
    status='';phase='connecting';deadline=now()+connectTime
    interval=clock.setInterval(pulse,500)
    interval?.unref?.()
    update()
    if(phase==='connecting')open()
    return true
  }
  const pending=id=>host()&&phase==='lobby'&&[...links].find(c=>c.request?.id===id&&c.request)
  return {
    get state(){return state},
    host:(player,options)=>begin('host','',player,options),
    join:(code,player)=>begin('guest',code,player),
    retry(){
      if(phase!=='error'||!local||!['timeout','unavailable','network'].includes(status))return false
      return begin(role,room,local,settings)
    },
    approve(id){
      const c=pending(id)
      if(!c||seats.size>=3)return false
      if(!c.link.open||now()>=c.until)return reject(c,'timeout')
      const index=[1,2,3].find(k=>!seats.has(k))
      const seat={peer:c.link.peer,key:random(32)}
      seats.set(index,seat)
      members=[...members,member({...c.request,id:index,online:true,ready:false})].sort((a,b)=>a.id-b.id)
      const ok=admit(c,index,seat)
      if(seats.size===3)for(const p of links)if(p.request)reject(p,'roomFull')
      return ok
    },
    reject(id){
      const c=pending(id)
      if(!c)return false
      reject(c,'declined');return true
    },
    kick:id=>host()&&slot(id)&&remove(id,'kicked'),
    ready(value){
      if(host()||phase!=='lobby'||typeof value!=='boolean')return false
      const sent=outgoing(remote,'ready',value)
      consent=sent&&value
      return sent
    },
    start(data){
      if(!canStart()||!validStart(data))return false
      round={id:++serial,seed:data.seed};phase='playing'
      for(const c of links)if(c.request)reject(c,'roomBusy')
      for(const s of seats.values())if(s.c)outgoing(s.c,'start',round.id,data)
      update();onStart(freeze(data),state);return true
    },
    send(data,to=null,critical=false){
      if(phase!=='playing'||!round||!host()&&to!=null&&to!==0||host()&&to!=null&&!slot(to))return false
      const packed=frame(data,round.id)
      if(!packed)return false
      if(!host())return sendPacket(remote,packed,critical)
      let ok=false
      for(const [id,s] of seats)if((to==null||id===to)&&s.c)ok=sendPacket(s.c,packed,critical)||ok
      return ok
    },
    end(){
      if(!host()||phase!=='playing')return false
      const id=round.id
      round=null;phase='lobby'
      members=members.map(m=>member({...m,ready:m.id===0}))
      for(const s of seats.values())if(s.c)outgoing(s.c,'end',id)
      update();onEnd(state);return true
    },
    leave(){
      if(phase==='idle')return false
      finish();return true
    }
  }
}
