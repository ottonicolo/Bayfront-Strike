import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '../src/battle.js'
import {beginDrop,dropPlane,dropRules,dropTarget,skipDrop,stepDrop,validDrop} from '../src/drop.js'
import {captureRoyale,restoreRoyale} from '../src/royale-save.js'
import {building,buildings,roofAt,nearHatch} from '../src/places.js'
import {validPlace} from '../src/storeys.js'

const dt=1/120
const modes=['royale','squad']
const near=(a,b,e=.00001)=>assert.ok(Math.abs(a-b)<=e,a+' vs '+b)
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const flight=(mode='royale',seed=1978)=>{
  const g=createGame({mode},seed)
  assert.ok(g.drop&&!g.drop.done)
  assert.ok(g.actors.every(a=>a.drop?.stage==='plane'&&!a.grounded))
  return g
}
function advance(g,n,input={}){
  for(let i=0;i<n;i++)g.step(input)
}

test('The transport crosses the main campus while the squad remains at the tail ramp',()=>{
  const g=flight('squad')
  assert.equal(beginDrop(g),false)
  assert.equal(dropPlane(g).progress,0)
  assert.equal(dropRules.transit,18)
  assert.equal(dropRules.duration,45)
  assert.ok(dropRules.autoExit>=16&&dropRules.autoExit<dropRules.transit)
  assert.deepEqual(dropPlane({drop:{time:dropRules.transit}}).progress,1)
  const p=dropPlane(g),a=g.hero
  near(a.position.x,p.x+dropRules.tail*Math.sin(p.yaw))
  near(a.position.z,p.z+dropRules.tail*Math.cos(p.yaw))
  near(a.position.y,p.y-dropRules.deck)
  assert.ok(a.pitch<0)
  assert.equal(g.select('pistol'),false)
  assert.equal(g.reload(),false)
  assert.equal(g.fire(a),false)
  assert.equal(g.buy('smg'),false)
  advance(g,16*120,{fire:true})
  assert.equal(a.drop.stage,'plane')
  assert.equal(a.fired,0)
  assert.ok(g.actors.some(b=>b.team&&b.drop.stage!=='plane'))
  assert.ok(dropPlane(g).z<0)
  advance(g,26)
  assert.equal(a.drop.stage,'fall')
  near(a.drop.exit,dropRules.autoExit,dt+.00001)
  assert.ok(validDrop(g))
})

test('A held key never opens the chute, one released simulation tick admits a second press',()=>{
  for(const mode of modes){
    const g=flight(mode)
    g.step({jump:true})
    assert.equal(g.hero.drop.stage,'fall')
    advance(g,50,{jump:true,fire:true})
    assert.equal(g.hero.drop.stage,'fall')
    assert.equal(g.hero.fired,0)
    g.step()
    g.step({jump:true})
    assert.equal(g.hero.drop.stage,'chute')
    assert.equal(g.hero.drop.elapsed,0)
    const y=g.hero.position.y
    advance(g,20,{jump:true,fire:true})
    assert.equal(g.hero.drop.stage,'chute')
    assert.ok(g.hero.position.y<y)
    assert.equal(g.hero.fired,0)
    const quick=flight(mode)
    quick.step({jump:true});quick.step();quick.step({jump:true})
    assert.equal(quick.hero.drop.stage,'chute')
    if(mode==='squad'){
      advance(quick,36)
      assert.ok(quick.actors.slice(0,4).every(a=>a.drop.stage==='chute'))
    }
  }
})

test('The selected exit, map marker and camera yaw determine the actual landing area',()=>{
  const exits=[]
  for(const frames of [0,474,1886]){
    const g=flight()
    advance(g,frames)
    g.step({jump:true})
    const destination=dropTarget(g)
    assert.ok(gap(destination,dropPlane(g))<35)
    assert.ok(g.arena.safe(destination.x,destination.z,1))
    exits.push(destination)
  }
  assert.ok(exits[0].z>145)
  assert.ok(gap(exits[1],{x:24,z:102})<8)
  assert.ok(exits[2].z< -120)
  const marked=flight()
  advance(marked,760)
  marked.waypoint={x:23.75,z:101.75}
  marked.step({jump:true})
  assert.ok(gap(dropTarget(marked),marked.waypoint)<7)
  const responses=[]
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
    for(const boost of [false,true]){
      const g=flight('squad',12345)
      advance(g,480)
      g.hero.yaw=yaw
      g.step({jump:true})
      const pos=g.hero.position.clone()
      advance(g,135,{z:-1,boost})
      const delta=g.hero.position.clone().sub(pos)
      assert.ok(-Math.sin(yaw)*delta.x-Math.cos(yaw)*delta.z>5)
      near(g.hero.yaw,yaw)
      responses.push(delta.y)
      if(boost)assert.ok(delta.y<responses.at(-2)-2)
    }
  }
})

test('Direct squad controls use the remote jump and map pin independently from the host',()=>{
  const g=flight('squad',652)
  const guest=g.actors[1],slot={input:{jump:true},connected:true,pin:{x:24,z:102},held:false}
  g.remotes.set(1,slot)
  g.step()
  assert.equal(g.hero.drop.stage,'plane')
  assert.equal(guest.drop.stage,'fall')
  assert.ok(gap(dropTarget(g,guest),slot.pin)<7)
  assert.equal(slot.input.jump,false)
  g.step()
  slot.input.jump=true
  g.step()
  assert.equal(guest.drop.stage,'chute')
  assert.equal(g.hero.drop.stage,'plane')
  advance(g,180)
  g.step({jump:true})
  advance(g,44)
  assert.ok(g.actors.slice(2,4).every(a=>a.drop.stage==='fall'))
  assert.equal(guest.drop.stage,'chute')
  assert.ok(validDrop(g))
})

test('Every actor descends above the campus roof mesh to a distinct accessible point',()=>{
  const programs=[
    ['royale',1978,()=>({})],
    ['squad',2678,n=>({jump:n===2||n===50})],
    ['royale',874,n=>({jump:n===237||n===320,x:Math.sin(n/130),z:-.45,boost:n%240<100})],
    ['squad',39,n=>({jump:n===1886||n===1943})]
  ]
  for(const [mode,seed,keys] of programs){
    const g=flight(mode,seed),{arena}=g
    if(seed===39)g.waypoint={x:31,z:145}
    const before=g.actors.map(a=>a.position.clone())
    const source=g.seed
    let high=0,travel=0,landed=0
    for(let n=0;n<=dropRules.duration*120;n++){
      const active=stepDrop(g,keys(n),dt)
      for(const a of g.actors){
        const p=a.position,k=arena.indexOf(p.x,p.z)
        if(arena.roof[k]>arena.floor[k]+35)high=Math.max(high,arena.roof[k]*.01-p.y)
        travel=Math.max(travel,p.distanceTo(before[a.id]))
        before[a.id].copy(p)
      }
      if(!landed&&g.hero.drop.stage==='landed')landed=g.drop.time
      if(!active)break
      if(n%120===0)assert.ok(validDrop(g))
    }
    assert.ok(g.drop.done&&g.drop.time<=dropRules.duration)
    assert.ok(landed>=18&&landed<=dropRules.duration)
    assert.equal(g.seed,source)
    assert.equal(high,0)
    assert.ok(travel<.43)
    assert.equal(new Set(g.actors.map(a=>arena.indexOf(a.position.x,a.position.z))).size,200)
    const roofs=g.actors.filter(a=>a.place)
    assert.ok(mode==='royale'?roofs.length>=28&&roofs.length<=30:roofs.length>=116&&roofs.length<=124)
    for(const a of g.actors){
      const {x,y,z}=a.position
      assert.equal(a.drop.stage,'landed')
      assert.ok(a.grounded&&!a.vy)
      assert.equal(a.place,a.drop.roof)
      if(a.place){
        const h=building(arena,a.place)
        assert.equal(roofAt(arena,x,z,1),h)
        assert.equal(y,h.y)
        assert.ok(!a.inside&&validPlace(arena,a))
        continue
      }
      assert.ok(arena.safe(x,z,1))
      assert.equal(y,arena.elevation(x,z))
      assert.equal(arena.ceiling[arena.indexOf(x,z)],0)
      const node=arena.nodes[arena.nearest(x,z)]
      assert.ok(node&&arena.clear(x,z,node.x,node.z))
    }
    for(const ally of g.actors.slice(1,g.squadSize))assert.ok(gap(ally.position,g.hero.position)<13)
  }
})

test('Every campus deck accepts a marked squad, including early and late departures',()=>{
  for(const h of buildings(flight().arena)){
    const g=flight('squad',171982+h.id*19)
    const jump=h.id%2?0:1918
    g.waypoint={x:h.x,z:h.z}
    for(let i=0;i<=dropRules.duration*120;i++){
      const active=stepDrop(g,{jump:i===jump||i===jump+2&&h.id%2===0})
      if(i===jump)assert.equal(g.hero.drop.roof,h.id,h.code)
      if(!active)break
      if(i%360===0)assert.ok(validDrop(g),h.code)
    }
    assert.ok(g.drop.done,h.code)
    for(const ally of g.actors.slice(0,4)){
      assert.equal(ally.place,h.id,h.code)
      assert.equal(ally.position.y,h.y)
      assert.ok(validPlace(g.arena,ally))
      assert.equal(nearHatch(h,ally.position.x,ally.position.z,1.08),false)
    }
  }
})

test('A reserved rooftop redirects an opposing party before departure without changing team density',()=>{
  for(const mode of modes)for(let seed=251;seed<=260;seed++){
    const g=flight(mode,seed)
    const count=()=>g.actors.filter(a=>a.team&&a.drop.roof).length
    const before=count()
    assert.ok((mode==='squad'?[116,120]:[28,29]).includes(before))
    const rival=g.actors.find(a=>a.team&&a.drop.roof)
    const selected=building(g.arena,rival.drop.roof)
    g.waypoint={x:selected.x,z:selected.z}
    g.step({jump:true})
    assert.equal(g.hero.drop.roof,selected.id)
    near(g.hero.drop.x,selected.x)
    near(g.hero.drop.z,selected.z)
    assert.equal(count(),before)
    const assigned=new Set()
    for(let i=g.squadSize;i<g.actors.length;i+=g.squadSize){
      const h=g.actors[i].drop.roof
      if(h){
        assert.notEqual(h,selected.id)
        assert.ok(!assigned.has(h))
        assigned.add(h)
      }
      for(const member of g.actors.slice(i,i+g.squadSize))assert.equal(member.drop.roof,h)
    }
    assert.ok(validDrop(g))
  }
})

test('Steering, a revised pin and a remote player can select a deck after departure',()=>{
  const g=flight('squad',1)
  const houses=buildings(g.arena),library=houses.find(h=>h.code==='L'),tower=houses.find(h=>h.code==='M')
  const remote={input:{jump:true},connected:true,pin:{x:tower.x,z:tower.z},held:false}
  advance(g,660)
  g.remotes.set(1,remote)
  g.hero.yaw=-Math.PI*.5
  g.step({jump:true})
  assert.equal(g.hero.drop.roof,0)
  assert.equal(g.actors[1].drop.roof,tower.id)
  for(let i=0;i<160&&!g.hero.drop.roof;i++)g.step({z:-1})
  assert.equal(g.hero.drop.roof,library.id)
  g.waypoint={x:tower.x,z:tower.z+tower.depth*.5}
  remote.pin={x:library.x,z:library.z}
  g.step({jump:true})
  assert.equal(g.hero.drop.stage,'chute')
  assert.equal(g.hero.drop.roof,tower.id)
  assert.equal(nearHatch(tower,g.hero.drop.x,g.hero.drop.z,1.08),false)
  assert.equal(g.actors[1].drop.roof,library.id)
  for(let i=0;i<=dropRules.duration*120&&!g.drop.done;i++)stepDrop(g)
  assert.ok(g.drop.done)
  assert.equal(g.hero.place,tower.id)
  assert.equal(g.actors[1].place,library.id)
})

test('A render preview can use original ground starts without consuming a random draw',()=>{
  const ground=createGame({mode:'campaign'},803)
  assert.equal(beginDrop(ground),false)
  assert.equal(skipDrop(ground),false)
  assert.equal(stepDrop(ground),false)
  for(const mode of modes){
    const g=flight(mode)
    const expected=g.actors.map(a=>a.drop.start.slice()),seed=g.seed
    assert.ok(skipDrop(g))
    assert.equal(skipDrop(g),false)
    assert.equal(g.seed,seed)
    assert.equal(g.drop,undefined)
    assert.equal(dropTarget(g),null)
    for(const a of g.actors){
      assert.equal(a.drop,undefined)
      assert.deepEqual([...a.position.toArray(),a.yaw,a.pitch],expected[a.id])
      assert.ok(a.grounded)
    }
    assert.ok(captureRoyale(g))
  }
})

test('Invalid airborne records cannot move players into walls or give them impossible speeds',()=>{
  const g=flight('squad',196)
  advance(g,145)
  const snapshot=captureRoyale(g)
  assert.ok(validDrop(snapshot))
  for(const change of [
    d=>d.drop.time=-1,d=>d.drop.done=true,d=>d.drop.extra=1,d=>d.actors[1].drop=null,
    d=>d.actors[0].drop.stage='inside',d=>d.actors[0].drop.exit=25,d=>d.actors[3].drop.start.pop(),
    d=>d.actors[1].drop.start[2]=500,d=>d.actors[2].drop.x=127,d=>d.actors[1].drop.y+=1,
    d=>d.actors[1].drop.elapsed=29,d=>d.actors[1].drop.turn=Infinity,d=>d.actors[1].drop.steering=1,
    d=>d.actors[0].position.y=189,d=>d.actors[0].position.x+=2,d=>d.actors[0].vy=-99,
    d=>d.actors[1].grounded=true,d=>d.actors[0].drop.pressed='yes',d=>d.actors[3].drop.az=210,
    d=>d.actors[0].drop.roof=255,d=>d.actors[0].drop.roof='1',d=>d.actors[0].drop.roof=1,
    d=>d.actors[0].drop.pin=[0],d=>d.actors[0].drop.pin=[0,-300],d=>d.actors[0].drop.elapsed=.2,
    d=>{const h=building(g.arena,1);Object.assign(d.actors[0].drop,{roof:1,x:h.plan.hatch.x,y:h.y,z:h.plan.hatch.z})}
  ]){
    const value=structuredClone(snapshot)
    change(value)
    assert.equal(validDrop(value),false,change.toString())
    assert.throws(()=>restoreRoyale(value))
  }
  assert.deepEqual(restoreRoyale(snapshot),g)
})

test('Partial squads reassign all remaining jumpers when the player reserves their rooftop',()=>{
  for(const players of [101,102,103,197,198,199]){
    const team=Math.floor((players-1)/4)
    const g=createGame({mode:'squad',players},5-team%5)
    const last=g.actors.slice(team*4)
    assert.equal(last.length,players%4)
    const h=building(g.arena,last[0].drop.roof)
    assert.ok(h)
    g.waypoint={x:h.x,z:h.z}
    g.step()
    assert.equal(g.hero.drop.roof,h.id)
    assert.ok(last.every(a=>a.drop.roof&&a.drop.roof!==h.id))
    assert.ok(validDrop(g))
    assert.equal(validDrop({...g,actors:g.actors.slice(0,-1)}),false)
  }
})
