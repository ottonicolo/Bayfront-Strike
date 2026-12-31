import test from 'node:test'
import assert from 'node:assert/strict'
import {arenas} from '../src/arena.js'
import {createGame,rules} from '../src/battle.js'
import {createProfile} from '../src/profile.js'
import {matchFrame,readFrame} from '../src/match-wire.js'
import {near,service} from '../src/ordnance.js'
import {takeCover} from '../src/round-plan.js'
import {think} from '../src/squad.js'

const tick=1/120
const modes=['campaign','coop']
const budget=rules.relay.rounds*120*(rules.relay.time+rules.relay.buy+rules.relay.interval+rules.relay.upload)

function start(mode,arena,seed=5017){
  const g=createGame({mode,arena},seed)
  g.ready()
  g.drain()
  return g
}

function place(g,a,node){
  const {x,z}=g.arena.nodes[node]
  a.position.set(x,g.arena.elevation(x,z),z)
}

function validPath(g,a){
  const {route,goal}=a.bot
  assert.equal(route.at(-1),goal)
  assert.equal(new Set(route).size,route.length)
  assert.ok(route.every((id,i)=>g.arena.nodes[id]&&(!i||g.arena.nav.hasEdge(route[i-1],id))))
}

test('Opening assignments spread both teams across reachable intermediate positions',()=>{
  for(const arena of arenas){
    const openings=new Set()
    for(const seed of [1056,5017,8815,9091]){
      const g=start('coop',arena,seed)
      g.auto=true
      for(const a of g.actors){
        think(g,a,tick*2)
        validPath(g,a)
        assert.ok(Math.hypot(a.moveX,a.moveZ)>.2)
        assert.ok(!g.arena.markers.includes(a.bot.goal))
      }
      for(const team of [0,1]){
        const goals=g.actors.filter(a=>a.team===team).map(a=>a.bot.goal)
        assert.ok(new Set(goals).size>=3)
        openings.add(goals.join('/'))
      }
    }
    assert.ok(openings.size>=5)
  }
})

test('The available escort follows a fresh local or remote pin while a second teammate holds a different angle',()=>{
  for(const arena of arenas){
    const g=start('coop',arena)
    g.online=true
    g.remotes.set(1,{input:{}})
    const [,remote,helper,wing]=g.actors
    for(const a of [helper,wing])think(g,a,tick*2)
    const position=g.arena.nodes[g.arena.markers[0]]
    g.waypoint={x:position.x,z:position.z}
    helper.bot.scan=0
    think(g,helper,tick*2)
    assert.equal(helper.bot.goal,position.id)
    validPath(g,helper)
    assert.equal(remote.bot.goal,-1)
    const other=g.arena.nodes[g.arena.markers[1]]
    g.waypoint=null
    g.pings=[{id:1,x:other.x,z:other.z}]
    helper.bot.scan=0
    think(g,helper,tick*2)
    assert.equal(helper.bot.goal,other.id)
    assert.notEqual(wing.bot.goal,helper.bot.goal)
    g.remaining=8;g.route=helper.bot.lane=0
    think(g,helper,tick*2)
    assert.equal(helper.bot.goal,position.id)
    assert.equal(helper.sprint,true)
    assert.equal(remote.bot.goal,-1)
  }
})

test('One teammate operates while the others watch, then the defense prioritizes the live objective',()=>{
  for(const arena of arenas){
    const g=start('coop',arena),[player,ally]=g.actors
    const [site]=g.arena.markers
    place(g,player,site)
    place(g,ally,site)
    assert.ok(g.operate(player,.71,0))
    think(g,ally,tick*2)
    assert.equal(ally.progress,0)
    assert.notEqual(ally.bot.goal,site)
    assert.ok(g.operate(player,1.5,0))
    assert.equal(g.linked,0)
    g.remaining=9.5
    const [first,second,third]=g.actors.slice(g.squadSize)
    think(g,third,tick*2)
    assert.equal(third.bot.goal,site)
    assert.equal(third.sprint,true)
    for(const defender of [first,second]){
      place(g,defender,site)
      defender.bot.scan=.1
      think(g,defender,tick*2)
    }
    assert.ok(first.progress>0)
    assert.equal(second.progress,0)
    assert.notEqual(second.bot.goal,site)
  }
})

test('Repositioning uses a clear route from the observed contact and remains on measured floors',()=>{
  for(const arena of arenas){
    const g=start('coop',arena),bot=g.actors[4]
    const known=g.arena.nodes[g.arena.markers[0]]
    bot.bot.searchX=known.x
    bot.bot.searchZ=known.z
    bot.bot.memory=2
    bot.bot.scan=5
    const from=bot.position.clone()
    assert.ok(takeCover(g,bot))
    validPath(g,bot)
    const to=g.arena.nodes[bot.bot.goal]
    assert.ok(g.arena.clear(from.x,from.z,to.x,to.z,.4))
    for(let i=0;i<120;i++){
      service(bot,tick)
      if(!(i%2))think(g,bot,tick*2)
      g.move(bot,tick)
      assert.ok(g.arena.fits(bot.position.x,bot.position.z))
    }
    assert.ok(near(from,bot.position)>1.6)
  }
})

test('Tactical decisions resume from a saved movement, alert or fallback without a hidden random stream',t=>{
  const store=new Map()
  const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}
  for(const [name,value] of Object.entries({POLYU_RELEASE:true,location:{protocol:'file:'},localStorage:storage})){
    const before=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>before?Object.defineProperty(globalThis,name,before):delete globalThis[name])
  }
  const states=new Set()
  for(const mode of modes)for(const arena of arenas){
    const g=start(mode,arena,4957)
    g.auto=true
    const profile=createProfile()
    const saved=new Set()
    for(let i=0;i<120*138&&saved.size<3&&g.phase!=='end';i++){
      g.step()
      const event=g.actors.some(a=>a.alive&&a.bot.walk>0)?'fallback':
        g.actors.some(a=>a.alive&&a.bot.focus>=0)?'contact':'patrol'
      if(saved.has(event)||g.phase!=='live'){g.drain();continue}
      assert.ok(profile.save(g),mode+'/'+arena+'/'+event)
      const reopened=createProfile()
      const restored=reopened.resume()
      assert.ok(restored)
      saved.add(event);states.add(event)
      assert.equal(JSON.stringify(restored.actors),JSON.stringify(g.actors))
      for(let j=0;j<420;j++){
        g.step();restored.step()
        assert.equal(g.seed,restored.seed)
        assert.equal(JSON.stringify(g.drain()),JSON.stringify(restored.drain()))
        if(j%60===0)assert.equal(JSON.stringify(restored.actors),JSON.stringify(g.actors))
      }
      assert.equal(g.phase,restored.phase)
      assert.equal(g.remaining,restored.remaining)
      assert.deepEqual(g.score,restored.score)
    }
    assert.ok(saved.has('patrol')&&saved.size>=2)
  }
  assert.deepEqual(states,new Set(['patrol','contact','fallback']))
})

test('Complete seeded campaigns use both sides, all three maps, varied round lengths and valid cooperative frames',()=>{
  for(const mode of modes){
    let rounds=0,seconds=0,shots=0,links=0,short=0,long=0
    for(const [index,arena] of arenas.entries()){
      const g=createGame({mode,arena},4472+971*index)
      g.auto=true
      const maps=new Set(),sides=new Set()
      let elapsed=0
      while(g.phase!=='end'&&g.ticks<budget){
        if(g.phase==='live')elapsed++
        g.step()
        maps.add(g.arena.id);sides.add(g.attack)
        const events=g.events
        if(mode==='coop'&&(!(g.ticks%3600)||events.some(e=>e.kind==='link'||e.kind==='result'))){
          const decoded=readFrame(matchFrame(g,events),mode,1+g.round%3)
          assert.ok(decoded)
          assert.equal(decoded.state.chapter,g.chapter)
          assert.equal(decoded.state.attack,g.attack)
          assert.equal(decoded.actors.length,g.actors.length)
          assert.deepEqual(decoded.state.score,g.score)
        }
        if(!events.length)continue
        for(const e of g.drain()){
          if(e.kind==='shot')shots++
          if(e.kind==='link')links++
          if(e.kind==='result'){
            const live=elapsed/120
            assert.ok(live<=rules.relay.time+rules.relay.upload)
            if(live<65)short++
            if(live>75)long++
            seconds+=live;elapsed=0;rounds++
          }
        }
      }
      assert.equal(g.phase,'end')
      assert.deepEqual(maps,new Set(arenas))
      assert.deepEqual(sides,new Set([0,1]))
      assert.equal(g.score[0]+g.score[1],g.round)
      assert.ok(Math.max(...g.score)===13||g.score.every(x=>x===12))
    }
    assert.ok(links>=3&&shots>rounds)
    assert.ok(short&&long)
    assert.ok(seconds/rounds>40&&seconds/rounds<105)
  }
})
