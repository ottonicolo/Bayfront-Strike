import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {createParty,inviteURL,roomCode,playerName} from '../src/party-link.js'
import {starter} from '../src/wardrobe.js'

const settings={mode:'squad',level:'normal',arena:'canopy'}
const player=name=>({name,look:{...starter,body:2,fx:7}})
const game={seed:123456}
class Clock{
  time=100000
  Date={now:()=>this.time}
  queue=new Set()
  setTimeout=(fn,delay)=>{const t={fn,when:this.time+delay};this.queue.add(t);return t}
  setInterval=(fn,delay)=>{const t=this.setTimeout(fn,delay);t.interval=delay;return t}
  clearInterval=t=>this.queue.delete(t)
  advance(ms=0){
    const to=this.time+ms
    let next
    do{
      next=null
      for(const t of this.queue)if(t.when<=to&&(!next||t.when<next.when))next=t
      if(!next)break
      this.time=next.when
      if(next.interval)next.when+=next.interval
      else this.queue.delete(next)
      next.fn()
    }while(next)
    this.time=to
  }
}
class Wire extends EventEmitter{
  constructor(server,peer,opts){
    super()
    Object.assign(this,opts,{server,peer,open:false,dataChannel:{bufferedAmount:0},bufferSize:0,sent:[]})
  }
  send(data){
    if(!this.open)throw Error()
    this.sent.push(data)
    if(this.silent)return
    this.server.clock.setTimeout(()=>{if(this.other.open)this.other.emit('data',structuredClone(data))},this.server.lag)
  }
  close(){
    if(this.closed)return
    this.open=false;this.closed=true
    this.emit('close')
    this.other?.close()
  }
}
class Server{
  clock=new Clock()
  peers=new Map()
  wires=[]
  lag=0
  calls=0
  factory=id=>{
    this.calls++
    const p=Object.assign(new EventEmitter(),{id,open:false})
    this.clock.setTimeout(()=>{
      if(p.destroyed)return
      if(this.peers.has(id))return p.emit('error',{type:'unavailable-id'})
      this.peers.set(id,p);p.open=true;p.emit('open',id)
    },1)
    p.connect=(dst,opts)=>{
      const a=new Wire(this,dst,opts),b=new Wire(this,id,opts)
      a.other=b;b.other=a
      this.wires.push(a)
      this.clock.setTimeout(()=>{
        const other=this.peers.get(dst)
        if(a.closed)return
        if(!other)return p.emit('error',{type:'peer-unavailable'})
        other.emit('connection',b)
        if(a.closed)return
        b.open=true;b.emit('open')
        a.open=true;a.emit('open')
      },1)
      return a
    }
    p.destroy=()=>{
      if(this.peers.get(id)===p)this.peers.delete(id)
      for(const a of this.wires)if(a.peer===id||a.other.peer===id)a.close()
      p.destroyed=true;p.open=false;p.emit('close')
    }
    p.disconnect=()=>{p.disconnected=true;p.open=false;p.emit('disconnected')}
    p.reconnect=()=>{p.disconnected=false;p.open=true;p.emit('open',id)}
    return p
  }
  newClient(overrides={}){
    const log={starts:[],ends:[],states:[],frames:[],leaves:[]}
    const party=createParty({
      peerFactory:this.factory,clock:this.clock,
      onChange:s=>log.states.push(s),
      onData:(p,id)=>log.frames.push([p,id]),
      onLeave:(reason,id)=>log.leaves.push([reason,id]),
      onStart:(data,state)=>log.starts.push([data,state]),
      onEnd:state=>log.ends.push(state),...overrides
    })
    party.log=log
    return party
  }
  create(){
    const p=this.newClient()
    assert.ok(p.host(player('Host'),settings))
    this.clock.advance(3)
    assert.equal(p.state.phase,'lobby')
    return p
  }
  ask(host,name='Moon'){
    const p=this.newClient()
    assert.ok(p.join(host.state.room,player(name)))
    this.clock.advance(3)
    return p
  }
  accept(host,name){
    const p=this.ask(host,name)
    assert.equal(p.state.phase,'waiting')
    assert.ok(host.approve(host.state.requests.at(-1).id))
    this.clock.advance()
    assert.equal(p.state.phase,'lobby')
    p.ready(true)
    this.clock.advance()
    return p
  }
}
test('Passive invite parsing, normalized player names and explicit consent',()=>{
  const s=new Server(),p=s.newClient()
  assert.equal(p.state.phase,'idle')
  const code='ABCD23YZ'
  assert.equal(roomCode(' abcd-23yz '),code)
  assert.equal(roomCode('#room='+code),code)
  assert.equal(roomCode(inviteURL(code)),code)
  assert.equal(inviteURL(code),'https://ottonicolo.github.io/PolyU-Battleground/#room=ABCD23YZ')
  for(const bad of ['','x',null,[],'ABCD23!Z','ABCD23YZ?','ABCD2345X','#room=<script>','room=qwerty','https://example.net/?room='+code])assert.equal(roomCode(bad),'')
  assert.equal(playerName('  李   風-1  '),'李 風-1')
  for(const bad of ['','     ','a<b','a\u202Eb','a\u0000b','a'.repeat(17),null,{}])assert.equal(playerName(bad),'')
  assert.equal(s.calls,0)
  assert.equal(p.join(code,player('Name<script>')),false)
  assert.equal(p.state.status,'invalidName')
  for(const look of [{...starter,fx:-1},{...starter,pack:8},{...starter,body:NaN},{...starter,face:1.5},{...starter,dye:16},{...starter,plus:true},[],null]){
    assert.equal(p.join(code,{name:'A',look}),false)
    assert.equal(p.state.status,'invalidLook')
  }
  assert.equal(p.host(player('A'),{...settings,mode:'other'}),false)
  assert.equal(p.state.status,'invalidSettings')
  assert.equal(p.join('bad',player('A')),false)
  assert.equal(p.state.status,'invalidRoom')
  assert.equal(s.calls,0)
  assert.equal(s.clock.queue.size,0)
})
test('A host can start solo, waiting connections cannot read the roster or frames',()=>{
  const s=new Server(),h=s.create(),g=s.ask(h)
  assert.equal(h.state.members.length,1)
  assert.equal(g.state.self,-1)
  assert.equal(g.state.members.length,0)
  assert.deepEqual(g.state.settings,settings)
  assert.ok(Object.isFrozen(g.state.settings))
  const old=h.state.requests[0]
  assert.equal(old.name,'Moon')
  assert.ok(Object.isFrozen(old.look))
  assert.equal(g.start(game),false)
  assert.equal(g.send({x:1}),false)
  assert.equal(g.ready(true),false)
  assert.equal(g.approve(old.id),false)
  assert.ok(h.state.canStart)
  assert.ok(h.start(game))
  assert.equal(h.log.starts.length,1)
  assert.equal(h.log.starts[0][1].phase,'playing')
  assert.equal(h.state.requests.length,0)
  assert.equal(h.send({x:1}),false)
  assert.equal(h.approve(old.id),false)
  s.clock.advance(220)
  assert.equal(g.state.status,'roomBusy')
  assert.equal(g.log.starts.length+g.log.frames.length,0)
  assert.equal(s.ask(h).state.status,'roomBusy')
  assert.ok(h.end())
  assert.equal(h.log.ends.length,1)
  h.leave()
  s.clock.advance(220)
  assert.equal(s.peers.size+s.clock.queue.size,0)
})
test('The host approves each request and the requester can cancel without stale admission',()=>{
  const s=new Server(),h=s.create()
  const a=s.ask(h,'甲'),b=s.ask(h,'乙'),c=s.ask(h,'丙')
  const [first,second,third]=h.state.requests
  assert.notEqual(first.id,second.id)
  assert.equal(h.state.members.length,1)
  assert.ok(b.leave());s.clock.advance()
  assert.equal(h.approve(second.id),false)
  assert.ok(h.reject(first.id))
  assert.ok(h.approve(third.id));s.clock.advance()
  assert.equal(a.state.status,'declined')
  assert.equal(a.retry(),false)
  assert.equal(c.state.phase,'lobby')
  assert.equal(h.state.canStart,false)
  assert.equal(h.start(game),false)
  assert.equal(c.start(game),false)
  assert.equal(c.kick(0),false)
  assert.equal(c.end(),false)
  assert.equal(h.approve(third.id),false)
  assert.equal(h.state.requests.length,0)
  assert.equal(h.state.members[1].name,'丙')
  const seat=c.state.self
  assert.ok(h.kick(seat));s.clock.advance()
  assert.equal(c.state.status,'kicked')
  assert.deepEqual(c.log.leaves,[['kicked',0]])
  assert.deepEqual(h.log.leaves,[['kicked',seat]])
  assert.ok(h.state.canStart)
  assert.ok(h.start(game))
  assert.equal(h.start(game),false)
})
test('Four slots, independent readiness and explicit acceptance are required',()=>{
  const s=new Server(),h=s.create(),a=s.accept(h,'Bob'),b=s.accept(h,'Bob'),c=s.accept(h,'小东')
  assert.deepEqual(h.state.members.map(m=>m.id),[0,1,2,3])
  assert.equal(s.ask(h,'Full').state.status,'roomFull')
  assert.ok(b.ready(false));s.clock.advance()
  assert.equal(h.start(game),false)
  b.ready(true);s.clock.advance()
  assert.ok(h.state.canStart)
  for(const data of [null,{seed:-1},{seed:1.1},{seed:'1'},{seed:3,extra:1}])assert.equal(h.start(data),false)
  assert.ok(h.start(game))
  s.clock.advance()
  for(const p of [a,b,c]){
    assert.equal(p.log.starts.length,1)
    assert.deepEqual(p.log.starts[0][0],game)
    assert.equal(p.state.phase,'playing')
    assert.equal(p.ready(false),false)
  }
  assert.ok(h.send({type:'snapshot'}))
  assert.equal(a.send({input:3},2),false)
  assert.ok(h.send(new Uint8Array([1,2,9]),2))
  assert.ok(a.send(new Uint8Array([3,4,8]).buffer))
  s.clock.advance()
  assert.deepEqual(a.log.frames,[[{type:'snapshot'},0]])
  assert.deepEqual(h.log.frames,[[new Uint8Array([3,4,8]),1]])
  assert.deepEqual(b.log.frames.at(-1),[new Uint8Array([1,2,9]),0])
  assert.deepEqual(c.log.frames,a.log.frames)
  assert.ok(b.leave());s.clock.advance()
  assert.deepEqual(h.log.leaves,[['left',2]])
  assert.deepEqual(h.state.members.map(m=>m.id),[0,1,3])
  assert.ok(h.end());s.clock.advance()
  for(const p of [a,c]){
    assert.equal(p.log.ends.length,1)
    assert.equal(p.state.members.find(m=>m.id===p.state.self).ready,false)
    assert.equal(p.send({stale:1}),false)
  }
  assert.equal(h.state.canStart,false)
  assert.equal(s.accept(h,'Space').state.self,2)
  h.leave();s.clock.advance(240)
  assert.equal(a.state.status,'hostLeft')
  assert.equal(c.state.status,'hostLeft')
  assert.equal(s.clock.queue.size+s.peers.size,0)
})
test('Frames from unapproved clients and incoming media are never accepted',()=>{
  const s=new Server(),h=s.create(),g=s.ask(h),peer=s.peers.values().next().value
  let closed=0
  peer.emit('call',{close:()=>closed++})
  peer.emit('connection',{serialization:'json',close:()=>closed++})
  assert.equal(closed,2)
  s.wires[0].send(new Uint8Array([0,0,0,1,7]).buffer)
  s.clock.advance()
  assert.equal(g.state.status,'protocol')
  assert.equal(h.state.requests.length,0)
  assert.equal(h.state.members.length,1)
  assert.deepEqual(h.log.frames,[])
})
test('Malformed membership, spoofed game starts and oversized packets are bounded',()=>{
  const s=new Server(),h=s.create(),g=s.ask(h),a=s.wires[0]
  a.other.send(JSON.stringify(['accepted',1,'x'.repeat(32),settings,[{...player('Host'),id:0,ready:true,online:true},{...player('Moon'),id:1,ready:false,online:true,other:1}],null]))
  s.clock.advance()
  assert.equal(g.state.status,'protocol')
  const p=s.accept(h,'One')
  s.wires.at(-1).send(JSON.stringify(['start',1,game]));s.clock.advance()
  assert.equal(p.state.status,'kicked')
  assert.equal(h.state.phase,'lobby')
  const q=s.accept(h,'Two')
  s.wires.at(-1).send('x'.repeat(17000));s.clock.advance()
  assert.equal(q.state.status,'kicked')
  assert.equal(h.log.frames.length,0)
})
test('Congestion sheds non-critical updates, bounded frames and latency recover',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  h.start(game);s.clock.advance()
  const wire=s.wires[0].other
  wire.dataChannel.bufferedAmount=40000
  assert.equal(h.send({event:1}),false)
  assert.ok(h.send({event:2},1,true))
  wire.dataChannel.bufferedAmount=220000
  assert.equal(h.send({event:3},1,true),false)
  wire.dataChannel.bufferedAmount=0
  wire.bufferSize=1;assert.equal(h.send({event:4}),false);wire.bufferSize=0
  assert.ok(h.send(new Uint8Array(16384)))
  assert.equal(h.send(new Uint8Array(16385)),false)
  assert.equal(h.send(new Uint8Array()),false)
  assert.equal(h.send({msg:'大'.repeat(6000)}),false)
  const bad={};bad.bad=bad;assert.equal(h.send(bad),false)
  s.clock.advance(500)
  assert.equal(h.state.status,'poor')
  assert.equal(g.log.frames.length,2)
  assert.deepEqual(g.log.frames[0],[{event:2},0])
  assert.equal(g.log.frames[1][0].byteLength,16384)
  s.lag=250
  s.clock.advance(4500)
  assert.equal(h.state.ping,500)
  assert.equal(h.state.status,'poor')
  s.lag=15
  s.clock.advance(3000)
  assert.equal(h.state.status,'')
  assert.equal(h.state.ping,30)
})
test('Queued gameplay after a rendering stall retains both seats and converges to the newest update',()=>{
  for(const [count,size] of [[528,5490],[100,16384]]){
    const s=new Server(),h=s.create(),g=s.accept(h)
    h.start(game);s.clock.advance()
    s.wires[0].close()
    s.clock.advance(2000)
    assert.equal(g.state.phase,'playing')
    const snapshot=new Uint8Array(size)
    for(let i=1;i<=count;i++){
      new DataView(snapshot.buffer).setUint32(0,i)
      assert.ok(h.send(snapshot))
    }
    for(let i=1;i<=232;i++)assert.ok(g.send([1,i/100,0,0,0,0,null,null]))
    s.clock.advance()
    assert.equal(g.state.phase,'playing',g.state.status)
    assert.equal(h.state.members.length,2)
    assert.ok(g.log.frames.length<=180&&h.log.frames.length<=180)
    assert.ok(g.log.frames.length*size<=1200000)
    s.clock.advance(1100)
    const newest=g.log.frames.at(-1)[0]
    assert.equal(new DataView(newest.buffer,newest.byteOffset).getUint32(0),count)
    assert.equal(h.log.frames.at(-1)[0][1],2.32)
    assert.equal(g.state.self,1)
    assert.equal(g.log.starts.length,1)
    assert.equal(s.wires.length,2)
    assert.equal(h.log.leaves.length+g.log.leaves.length,0)
    assert.ok(h.send(new Uint8Array([9])))
    assert.ok(g.send([0],0,true))
    s.clock.advance(5000)
    assert.deepEqual(g.log.frames.at(-1),[new Uint8Array([9]),0])
    assert.deepEqual(h.log.frames.at(-1),[[0],1])
    assert.equal(g.state.status,'')
  }
})
test('A frame backlog never delays an end command or leaks an old snapshot into the next match',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  h.start(game);s.clock.advance()
  for(let i=0;i<200;i++)h.send(new Uint8Array([1]))
  h.end();s.clock.advance()
  assert.equal(g.state.phase,'lobby')
  assert.equal(g.log.ends.length,1)
  assert.ok(g.ready(true));s.clock.advance()
  assert.ok(h.start({seed:4321}))
  g.log.frames.length=0
  assert.ok(h.send(new Uint8Array([2])))
  s.clock.advance(1500)
  assert.deepEqual(g.log.frames,[[new Uint8Array([2]),0]])
  assert.equal(g.log.starts.length,2)
})
test('A delayed heartbeat reduces only that peer’s updates and an acknowledgement restores the full rate',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h,'Slow'),p=s.accept(h,'Fast')
  h.start(game);s.clock.advance()
  const wire=s.wires[0]
  wire.silent=true
  for(let i=0;i<240;i++){
    assert.ok(h.send(new Uint8Array([i])))
    s.clock.advance(50)
  }
  assert.equal(p.log.frames.length,240)
  assert.ok(g.log.frames.length>50&&g.log.frames.length<90)
  assert.equal(h.state.status,'poor')
  assert.ok(h.send(new Uint8Array([244]),1,true))
  s.clock.advance()
  assert.deepEqual(g.log.frames.at(-1),[new Uint8Array([244]),0])
  const ack=wire.sent.findLast(data=>typeof data==='string'&&data.startsWith('["pong",'))
  assert.ok(ack)
  wire.silent=false
  wire.send(ack)
  s.clock.advance(3000)
  for(let i=0;i<40;i++){
    assert.ok(h.send(new Uint8Array([i]),1))
    s.clock.advance(50)
  }
  assert.equal(h.state.status,'')
  assert.deepEqual(g.log.frames.at(-1),[new Uint8Array([39]),0])
  assert.equal(g.state.self,1)
})
test('A reconnect restores fresh controls and sends the final standing even after the host simulation stops',async()=>{
  const {createSession}=await import('../src/session.js')
  const s=new Server(),h=s.create(),g=s.accept(h)
  h.start(game);s.clock.advance()
  const host=createSession(h,h.state,game.seed),guest=createSession(g,g.state,game.seed)
  host.start();guest.start();s.clock.advance()
  assert.ok(host.data(h.log.frames.at(-1)[0],1))
  host.step();s.clock.advance()
  const initial=g.log.frames.length
  assert.ok(guest.data(g.log.frames.at(-1)[0],0))
  const input=[1,.2,0,0,0,0,null,null]
  for(let i=0;i<80;i++)assert.ok(host.data(input,1))
  assert.equal(host.data(input,1),false)
  s.wires.at(-1).close();host.roster(h.state)
  assert.equal(host.data(input,1),false)
  s.clock.advance(1800)
  host.roster(h.state);s.clock.advance()
  assert.ok(host.data(input,1))
  assert.equal(g.log.frames.length,initial+1)
  assert.ok(guest.data(g.log.frames.at(-1)[0],0))
  s.wires.at(-1).close();host.roster(h.state)
  Object.assign(host.game,{phase:'end',winner:0,reason:'survived'})
  s.clock.advance(1800)
  host.roster(h.state);s.clock.advance()
  assert.equal(g.log.frames.length,initial+2)
  assert.ok(guest.data(g.log.frames.at(-1)[0],0))
  assert.equal(guest.game.phase,'end')
  assert.equal(guest.game.winner,0)
  assert.equal(g.log.starts.length,1)
  assert.equal(g.log.leaves.length,0)
})
test('A missing room fails, a timeout is visible, retry opens only by explicit action',()=>{
  const s=new Server(),g=s.newClient()
  g.join('QRST5678',player('Guest'))
  s.clock.advance(100)
  assert.equal(g.state.status,'unavailable')
  assert.equal(s.peers.size,0)
  assert.ok(g.retry())
  s.clock.advance(100)
  assert.equal(g.state.status,'unavailable')
  assert.equal(s.calls,2)
  const h=s.create(),p=s.ask(h)
  s.clock.advance(64000)
  assert.equal(h.state.requests.length,0)
  assert.equal(p.state.phase,'error')
  assert.equal(p.state.status,'timeout')
  assert.ok(p.retry())
  s.clock.advance(20)
  assert.equal(p.state.phase,'waiting')
  assert.equal(h.state.requests.length,1)
  assert.ok(p.leave())
  s.clock.advance(300)
  assert.equal(h.state.requests.length,0)
})
test('A late factory resolution cannot revive a closed room',async()=>{
  const s=new Server()
  let done,closed=0
  const h=s.newClient({peerFactory:()=>new Promise(r=>{done=r})})
  assert.ok(h.host(player('Host'),settings))
  assert.ok(h.leave())
  done({destroy:()=>closed++})
  await Promise.resolve()
  assert.equal(closed,1)
  assert.equal(h.state.phase,'idle')
  const p=s.newClient({peerFactory:()=>new Promise(()=>{})})
  p.host(player('Room'),settings)
  s.clock.advance(19000)
  assert.equal(p.state.status,'timeout')
  assert.equal(s.clock.queue.size,0)
})
test('A short interruption retains the authenticated seat without a second start',()=>{
  const s=new Server(),h=s.create(),p=s.accept(h,'Guest'),q=s.accept(h,'Two')
  h.start(game);s.clock.advance()
  const code=h.state.room
  s.wires[0].close()
  assert.equal(p.state.phase,'reconnecting')
  assert.equal(q.state.phase,'playing')
  assert.equal(h.state.members[1].online,false)
  assert.equal(h.send({update:true},1),false)
  assert.equal(p.send({move:true}),false)
  assert.equal(h.log.leaves.length,0)
  s.clock.advance(1500)
  assert.equal(h.state.room,code)
  assert.equal(p.state.phase,'playing')
  assert.equal(h.state.members[1].online,true)
  assert.equal(p.state.self,1)
  assert.equal(p.log.starts.length,1)
  assert.ok(h.send({update:true},1))
  assert.ok(p.send({move:true}))
  s.clock.advance()
  assert.deepEqual(p.log.frames,[[{update:true},0]])
  assert.deepEqual(h.log.frames,[[{move:true},1]])
  s.wires.at(-1).close()
  h.end()
  s.clock.advance(2000)
  assert.equal(p.state.phase,'lobby')
  assert.equal(p.log.ends.length,1)
  assert.equal(h.state.canStart,false)
})
test('Disappearing guests leave space for a bot after the grace period',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h,'Guest')
  h.start(game);s.clock.advance()
  s.peers.get(s.wires[0].other.peer).destroy()
  s.clock.advance(13000)
  assert.equal(h.state.members.length,2)
  s.clock.advance(16000)
  assert.deepEqual(h.log.leaves,[['timeout',1]])
  assert.equal(g.log.leaves.length,1)
  assert.equal(h.state.members.length,1)
  assert.equal(h.state.phase,'playing')
  assert.equal(g.state.phase,'error')
  h.end()
  assert.ok(h.state.canStart)
})
test('Reconnection requires a valid private admission and the same peer',()=>{
  const s=new Server(),h=s.create(),first=s.accept(h),second=s.ask(h,'Other')
  const accepted=s.wires[0].other.sent.map(x=>JSON.parse(x)).find(x=>x[0]==='accepted')
  assert.equal(JSON.stringify(h.state).includes(accepted[2]),false)
  assert.equal(JSON.stringify(first.state).includes(accepted[2]),false)
  s.wires[0].close()
  const peer=s.peers.get(s.wires[1].other.peer)
  const conn=peer.connect(s.wires[1].peer,{label:s.wires[1].label,reliable:true,serialization:'raw'})
  s.clock.advance(5)
  conn.send(JSON.stringify(['resume',1,accepted[2]]))
  s.clock.advance()
  assert.equal(h.state.members[1].online,false)
  assert.equal(second.state.phase,'waiting')
  assert.deepEqual(conn.other.sent.map(x=>JSON.parse(x)[0]),['drop'])
  s.clock.advance(1800)
  assert.equal(first.state.phase,'lobby')
  assert.equal(h.state.members[1].online,true)
})
test('Loss of signaling leaves an already open data channel playable',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  h.start(game);s.clock.advance()
  s.peers.values().next().value.disconnect()
  assert.equal(h.state.status,'reconnecting')
  assert.ok(h.send({x:2}));s.clock.advance(100)
  assert.deepEqual(g.log.frames,[[{x:2},0]])
  s.clock.advance(1100)
  assert.equal(h.state.status,'')
  assert.equal(h.state.phase,'playing')
  assert.equal(h.log.starts.length,1)
})
test('Delayed frames from a prior round never enter the next match',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  const wire=s.wires[0].other
  h.start(game);h.send(new Uint8Array([9]))
  const saved=wire.sent.at(-1)
  s.clock.advance()
  h.end();s.clock.advance()
  assert.ok(g.ready(true));s.clock.advance()
  h.start({seed:3});s.clock.advance()
  wire.send(saved);s.clock.advance()
  assert.equal(g.log.starts.length,2)
  assert.equal(g.log.frames.length,1)
})
test('Unsolicited calls and malformed applications do not become visible requests',()=>{
  const s=new Server(),h=s.create()
  const peer=s.peers.values().next().value
  const contacts=[['<b>',starter],['A\u200D',starter],['A',{...starter,head:800}],['A',{...starter,test:2}]]
  for(const [name,look] of contacts){
    const p=s.factory('guest-'+s.calls)
    const conn=p.connect(peer.id,{label:'polyu-battleground-v3',reliable:true,serialization:'raw'})
    s.clock.advance(4)
    conn.send(JSON.stringify(['apply',name,look]))
    s.clock.advance(200)
    assert.equal(h.state.requests.length,0)
    assert.equal(conn.closed,true)
  }
})
test('An approved ready guest can recover the start packet lost during a brief interruption',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  s.wires[0].other.silent=true
  assert.ok(h.start(game))
  s.wires[0].close()
  s.clock.advance(2000)
  assert.equal(g.state.phase,'playing')
  assert.equal(g.log.starts.length,1)
  assert.equal(g.log.starts[0][0].seed,game.seed)
  assert.equal(g.log.starts[0][1].self,1)
  assert.equal(g.log.leaves.length,0)
  assert.ok(g.send(new Uint8Array([2,4])))
  s.clock.advance()
  assert.equal(h.log.frames.length,1)
})
test('A second application by one connected peer cannot fill two seats',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  const peer=s.peers.get(s.wires[0].other.peer)
  const conn=peer.connect(s.wires[0].peer,{label:s.wires[0].label,reliable:true,serialization:'raw'})
  s.clock.advance(5)
  conn.send(JSON.stringify(['apply','Duplicate',starter]))
  s.clock.advance(200)
  assert.equal(h.state.members.length,2)
  assert.equal(g.state.phase,'lobby')
  assert.equal(h.state.requests.length,0)
  assert.equal(conn.closed,true)
})
test('A pending application survives a signaling interruption on its open channel',()=>{
  const s=new Server(),h=s.create(),g=s.ask(h)
  const peer=s.peers.get(s.wires[0].other.peer)
  const request=h.state.requests[0]
  peer.emit('error',{type:'network'})
  peer.disconnect()
  s.clock.advance(2000)
  assert.equal(g.state.phase,'waiting')
  assert.equal(g.state.status,'')
  assert.equal(s.wires.length,1)
  assert.ok(h.approve(request.id));s.clock.advance()
  assert.equal(g.state.phase,'lobby')
  assert.equal(h.state.members.length,2)
})
test('Two applicants competing for one seat cannot exceed four players',()=>{
  const s=new Server(),h=s.create()
  s.accept(h,'First');s.accept(h,'Second')
  const a=s.ask(h,'Third'),b=s.ask(h,'Fourth')
  const [x,y]=h.state.requests
  assert.ok(h.approve(y.id))
  assert.equal(h.approve(x.id),false)
  s.clock.advance(200)
  assert.equal(h.state.requests.length,0)
  assert.equal(h.state.members.length,4)
  assert.equal(a.state.status,'roomFull')
  assert.equal(b.state.self,3)
  assert.equal(b.state.phase,'lobby')
  assert.equal(h.state.canStart,false)
  b.ready(true);s.clock.advance()
  assert.ok(h.start(game));s.clock.advance()
  assert.equal(b.log.starts.length,1)
  assert.equal(a.log.starts.length,0)
})
test('A lobby interruption resets readiness and the existing seat can opt back in',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  assert.ok(h.state.canStart)
  s.wires[0].close()
  assert.equal(h.state.members[1].online,false)
  assert.equal(h.state.canStart,false)
  assert.equal(h.start(game),false)
  s.clock.advance(2000)
  assert.equal(g.state.phase,'lobby')
  assert.equal(g.state.self,1)
  assert.equal(g.state.members[1].ready,false)
  assert.equal(h.state.members[1].online,true)
  assert.equal(h.state.canStart,false)
  assert.ok(g.ready(true));s.clock.advance()
  assert.ok(h.start(game));s.clock.advance()
  assert.equal(g.log.starts.length,1)
})
test('A silent connection recovers with fresh traffic in the same match',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  h.start(game);s.clock.advance()
  s.wires[0].silent=s.wires[0].other.silent=true
  s.clock.advance(4500)
  assert.equal(h.state.status,'poor')
  assert.equal(g.state.status,'poor')
  s.clock.advance(12000)
  assert.equal(s.wires.length,1)
  s.clock.advance(14000)
  assert.equal(s.wires.length,2)
  assert.equal(h.state.status,'')
  assert.equal(g.state.status,'')
  assert.equal(g.state.phase,'playing')
  assert.equal(g.state.self,1)
  assert.equal(g.log.starts.length,1)
  assert.equal(h.log.leaves.length+g.log.leaves.length,0)
  assert.ok(h.send(new Uint8Array([1,2])))
  assert.ok(g.send(new Uint8Array([3,4])))
  s.clock.advance()
  assert.deepEqual(g.log.frames,[[new Uint8Array([1,2]),0]])
  assert.deepEqual(h.log.frames,[[new Uint8Array([3,4]),1]])
})
test('A sustained network outage releases the seat exactly once and preserves host play',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  h.start(game);s.clock.advance()
  const guest=s.peers.get(s.wires[0].other.peer)
  guest.connect=()=>undefined
  s.wires[0].close()
  s.clock.advance(18000)
  assert.equal(g.state.phase,'reconnecting')
  s.clock.advance(11000)
  assert.equal(g.state.status,'timeout')
  assert.equal(h.state.phase,'playing')
  assert.equal(h.state.members.length,1)
  assert.deepEqual(g.log.leaves,[['timeout',0]])
  assert.deepEqual(h.log.leaves,[['timeout',1]])
  assert.ok(h.end());assert.ok(h.state.canStart)
  assert.ok(g.retry());s.clock.advance(200)
  assert.equal(g.state.phase,'waiting')
  assert.equal(h.state.members.length,1)
  assert.equal(h.state.requests.length,1)
  g.leave();h.leave();s.clock.advance(20000)
  assert.equal(s.clock.queue.size+s.peers.size,0)
  assert.equal(g.log.leaves.length+h.log.leaves.length,2)
})
test('A removed offline guest cannot reclaim a seat from the next player',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  s.wires[0].close()
  assert.ok(h.kick(1))
  const replacement=s.accept(h,'New')
  s.clock.advance(2000)
  assert.equal(g.state.status,'unavailable')
  assert.equal(replacement.state.self,1)
  assert.equal(h.state.members[1].name,'New')
  assert.ok(h.state.canStart)
  assert.ok(h.start(game));s.clock.advance()
  assert.equal(g.log.starts.length,0)
  assert.equal(replacement.log.starts.length,1)
  assert.deepEqual(h.log.leaves,[['kicked',1]])
})
test('A room cannot manufacture local readiness or substitute the local player',()=>{
  for(const mutation of [{ready:true},{name:'Other'},{look:starter}]){
    const s=new Server(),h=s.create(),g=s.ask(h)
    assert.ok(h.approve(h.state.requests[0].id));s.clock.advance()
    const wire=s.wires[0].other
    wire.send(JSON.stringify(['roster',[h.state.members[0],{...h.state.members[1],...mutation}]]))
    if(mutation.ready)wire.send(JSON.stringify(['start',42,game]))
    s.clock.advance()
    assert.equal(g.log.starts.length,0)
    assert.equal(g.state.status,'protocol')
  }
})
test('Local consent survives a connection loss before the readiness acknowledgment',()=>{
  const s=new Server(),h=s.create(),g=s.ask(h)
  h.approve(h.state.requests[0].id);s.clock.advance()
  const wire=s.wires[0]
  wire.other.silent=true
  assert.ok(g.ready(true));s.clock.advance()
  assert.equal(g.state.members[1].ready,false)
  assert.ok(h.state.canStart)
  h.start(game);wire.close();s.clock.advance(2500)
  assert.equal(g.state.phase,'playing')
  assert.equal(g.log.starts.length,1)
  assert.equal(g.log.starts[0][0].seed,game.seed)
})
test('A blocked recipient does not hold back other guests and the next frame goes through',()=>{
  const s=new Server(),h=s.create(),a=s.accept(h,'A'),b=s.accept(h,'B'),c=s.accept(h,'C')
  h.start(game);s.clock.advance()
  s.wires[1].other.dataChannel.bufferedAmount=60000
  for(let i=0;i<90;i++){
    assert.ok(h.send(new Uint8Array([i])))
    s.clock.advance(10)
  }
  assert.equal(a.log.frames.length,90)
  assert.equal(b.log.frames.length,0)
  assert.equal(c.log.frames.length,90)
  s.wires[1].other.dataChannel.bufferedAmount=0
  assert.ok(h.send(new Uint8Array([90])))
  s.clock.advance(100)
  assert.equal(b.log.frames.length,1)
  assert.deepEqual(b.log.frames[0],[new Uint8Array([90]),0])
  assert.equal(h.state.members.length,4)
})
test('A previous channel cannot revive or end a freshly joined match',()=>{
  const s=new Server(),h=s.create(),g=s.accept(h)
  h.start(game);s.clock.advance()
  const oldWire=s.wires[0]
  oldWire.close();g.leave()
  assert.equal(h.state.members[1].online,false)
  h.kick(1);h.end()
  assert.ok(g.join(h.state.room,player('Second')))
  s.clock.advance(5)
  assert.ok(h.approve(h.state.requests[0].id));s.clock.advance()
  assert.ok(g.ready(true));s.clock.advance()
  assert.ok(h.start({seed:5}));s.clock.advance()
  oldWire.emit('data',JSON.stringify(['drop','hostLeft']))
  oldWire.emit('close')
  oldWire.emit('error',new Error('stale'))
  s.clock.advance(25000)
  assert.equal(g.state.phase,'playing')
  assert.equal(g.state.members[1].name,'Second')
  assert.deepEqual(g.log.starts.map(([data])=>data.seed),[game.seed,5])
  assert.deepEqual(g.log.leaves,[['left',0]])
  h.leave();s.clock.advance(250)
  assert.equal(s.clock.queue.size+s.peers.size,0)
})

test('Only squad rooms accept whole campus populations from 100 through 200',()=>{
  const s=new Server(),host=s.newClient()
  for(const players of [null,undefined,99,201,132.5,'121',Infinity]){
    assert.equal(host.host(player('Host'),{...settings,players}),false)
    assert.equal(host.state.status,'invalidSettings')
  }
  assert.equal(host.host(player('Host'),{...settings,mode:'coop',players:104}),false)
  assert.equal(s.calls,0)
  for(const players of [100,101,153,198,199,200]){
    const h=s.newClient()
    assert.ok(h.host(player('Host'),{...settings,players}))
    s.clock.advance(3)
    const guest=s.accept(h)
    assert.equal(guest.state.settings.players,players)
    assert.ok(h.start(game))
    s.clock.advance()
    assert.equal(guest.log.starts[0][1].settings.players,players)
    assert.deepEqual(guest.state.settings,h.state.settings)
    h.leave()
    s.clock.advance()
  }
})

test('The squad size cannot change silently between an application and approval',()=>{
  const s=new Server(),h=s.newClient()
  assert.ok(h.host(player('Host'),{...settings,players:147}))
  s.clock.advance(3)
  const g=s.ask(h)
  const members=['Host','Moon'].map((name,id)=>({...player(name),id,ready:!id,online:true}))
  s.wires[0].other.send(JSON.stringify(['accepted',1,'x'.repeat(32),settings,members,null]))
  s.clock.advance()
  assert.equal(g.state.status,'protocol')
})

test('Room peers agree on partial final squads and ignore frames for other populations',async()=>{
  const {createSession}=await import('../src/session.js')
  const {readFrame,matchFrame}=await import('../src/match-wire.js')
  const {createGame}=await import('../src/battle.js')
  for(const players of [100,101,126,199,200]){
    const s=new Server(),h=s.newClient()
    assert.ok(h.host(player('Host'),{...settings,players}))
    s.clock.advance(3)
    const g=s.accept(h)
    h.start(game)
    s.clock.advance()
    const host=createSession(h,h.state,game.seed),guest=createSession(g,g.state,game.seed)
    host.start();guest.start();s.clock.advance()
    assert.ok(host.data(h.log.frames.at(-1)[0],1))
    host.step();s.clock.advance()
    const frame=g.log.frames.at(-1)[0]
    assert.ok(guest.data(frame,0))
    assert.equal(guest.game.actors.length,players)
    const teams=Math.ceil(players/4)
    assert.equal(guest.game.teams,teams)
    assert.equal(guest.game.count(teams-1),players%4||4)
    const other=players===200?199:200
    assert.equal(readFrame(frame,'squad',1,other),null)
    const mismatch=createGame({...settings,players:other},game.seed)
    mismatch.ticks=30
    assert.equal(guest.data(matchFrame(mismatch,[]),0),false)
    assert.equal(guest.game.actors.length,players)
    assert.equal(guest.game.ticks,host.game.ticks)
    h.leave()
  }
})
