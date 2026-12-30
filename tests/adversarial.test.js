import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {arenas,getArena,radius,slabTime} from '../src/arena.js'
import {createGame,duration,rules} from '../src/battle.js'
import {body,chamber,damage,equip,eye,gear,loadout,look,reload,service,trace} from '../src/ordnance.js'
import {visible} from '../src/squad.js'

const match=(mode='relay',options={})=>createGame({mode,...options},174)
const dt=1/120
const step=(game,n,input={})=>{for(let j=0;j<n;j++)game.step(input)}
const events=(game,kind)=>game.drain().filter(e=>e.kind===kind)
const goal=(game,a,id)=>{
  const [x,z]=game.arena.goals[id]
  a.position.set(x,game.arena.elevation(x,z),z)
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`)

test('every spawn reaches either objective with enough clearance for the actor',()=>{
  for(const id of arenas){
    const arena=getArena(id)
    assert.equal(arena.markers.length,arena.goals.length)
    for(const start of arena.spawns.flat())for(const target of arena.markers){
      let [x,z]=start
      assert.ok(arena.safe(x,z))
      const path=arena.path(x,z,target)
      assert.equal(path.at(-1),target,id)
      for(const index of path){
        const point=arena.nodes[index]
        assert.ok(arena.clear(x,z,point.x,point.z,radius),id)
        x=point.x;z=point.z
      }
    }
    for(const sign of [-1,1]){
      const p=new Vector3(sign*(arena.width+3),0,sign*(arena.depth+3))
      arena.resolve(p)
      assert.ok(arena.safe(p.x,p.z,radius-.0001))
    }
  }
})

test('crowd separation at a cover seam cannot trap or teleport a teammate',()=>{
  for(const [arena,x,z,u,v] of [
    ['highrise',-6.028,16.525,-6.03,16.525],
    ['canopy',-.13815,-19.25423,-.14,-19.255]
  ]){
    const g=match('clash',{arena})
    const pair=g.actors.slice(0,2)
    pair[0].position.set(x,0,z)
    pair[1].position.set(u,0,v)
    for(const a of pair)g.arena.resolve(a.position)
    const before=pair.map(a=>a.position.clone())
    g.avoid()
    for(const [i,{position:p}] of pair.entries()){
      assert.ok(g.arena.safe(p.x,p.z,radius-.0001),p.toArray().join(','))
      assert.ok(g.arena.nearest(p.x,p.z)>=0)
      assert.ok(p.distanceTo(before[i])<=1,arena)
    }
  }
})

test('bots can path back from both outer Highrise ledges',()=>{
  const arena=getArena('highrise')
  for(const sign of [-1,1]){
    const p=new Vector3(sign*20.64,2.32,sign*4.72)
    arena.resolve(p)
    const goal=arena.markers[0]
    assert.equal(arena.path(p.x,p.z,goal).at(-1),goal)
  }
})

test('rays parallel to a slab and the vertical ramp probes respect solid boundaries',()=>{
  const box={x0:-1,x1:1,y0:0,y1:2,z0:-1,z1:1}
  assert.equal(slabTime(0,1,3,0,0,-1,box),2)
  assert.equal(slabTime(1.01,1,3,0,0,-1,box),Infinity)
  assert.equal(slabTime(0,1,3,0,0,1,box),Infinity)
  assert.equal(slabTime(0,1,0,1,0,0,box),0)
  const arena=getArena('highrise')
  for(const bank of arena.ridges)for(const end of [-1,1]){
    const x=bank.x,z=end*(bank.d-bank.ramp)/2
    near(arena.elevation(x,z),bank.h/2)
    near(arena.wallDistance(new Vector3(x,8,z),new Vector3(0,-1,0)),8-bank.h/2)
  }
})

test('trace chooses the first live enemy, handles crouch and respects a tower',()=>{
  const arena=getArena('canopy')
  const [hero,ally,dead,close,far]=[0,1,5,6,7].map(i=>body(i,i<5?0:1,''))
  const actors=[far,dead,ally,hero,close]
  for(const [i,a] of [hero,ally,dead,close,far].entries())a.position.set(0,0,26-i*.9)
  dead.alive=false
  const fire=y=>trace(arena,actors,hero,new Vector3(0,y,26),look(0,0))
  for(const [height,part] of [[eye(close),'head'],[1,'body'],[.25,'legs']]){
    const hit=fire(height)
    assert.equal(hit.target,close)
    assert.equal(hit.part,part)
  }
  close.crouch=1
  assert.equal(fire(eye(hero)).target,far)
  assert.equal(fire(eye(close)).part,'head')
  hero.position.set(0,0,3);close.position.set(0,0,-3)
  const from=hero.position.clone();from.y+=eye(hero)
  const obstruction=trace(arena,[hero,close],hero,from,look(0,0))
  assert.ok(obstruction.solid)
  assert.equal(obstruction.target,null)
  assert.ok(obstruction.distance<3)
  assert.equal(visible(arena,hero,close),false)
})

test('a canceled reload never transfers ammo and partial reserves cannot refill a magazine',()=>{
  for(const key of loadout){
    const a=body(0,0,'')
    a.weapon=key;a.primary=key==='pistol'?'rifle':key
    const slot=chamber(a),mag=gear[key].mag
    assert.equal(reload(a),false)
    slot[0]=mag-4;slot[1]=2
    assert.equal(reload(a),true)
    assert.equal(reload(a),false)
    service(a,gear[key].reload*.8)
    assert.ok(equip(a,key==='pistol'?'rifle':'pistol'))
    service(a,4)
    assert.deepEqual(slot,[mag-4,2])
    assert.ok(equip(a,key))
    assert.equal(reload(a),false)
    service(a,1)
    assert.ok(reload(a))
    service(a,gear[key].reload+.01)
    assert.deepEqual(slot,[mag-2,0])
    assert.equal(reload(a),false)
    assert.ok(damage(gear[key],'head',5)>damage(gear[key],'body',5))
    assert.ok(damage(gear[key],'body',5)>damage(gear[key],'legs',5))
    assert.ok(damage(gear[key],'body',120)<=damage(gear[key],'body',5))
  }
})

test('prepare allows fair trades, freezes movement and locks the shop on ready',()=>{
  const g=match(),a=g.hero,start=a.position.clone(),budget=g.value()
  step(g,8,{fire:true,boost:true,z:-1,jump:true})
  assert.ok(a.position.equals(start))
  assert.equal(a.fired,0)
  for(const k of ['pistol','shield','smg','marksman','shield','rifle']){
    assert.ok(g.buy(k))
    assert.equal(g.value(),budget)
    assert.ok(a.credits>=0)
  }
  const previous=a.credits
  a.credits=0
  assert.equal(g.buy('marksman'),false)
  assert.equal(a.primary,'rifle')
  assert.equal(a.credits,0)
  a.credits=previous
  g.step({ready:true})
  assert.equal(g.phase,'live')
  assert.equal(g.buy('shield'),false)
  assert.equal(g.select('smg'),false)
  assert.equal(g.value(),budget)
})

test('automatic and semi-automatic triggers, empty magazines and range ammo differ',()=>{
  for(const key of ['rifle','smg','marksman','pistol']){
    const g=match('range'),a=g.hero
    if(a.weapon!==key)assert.ok(g.select(key))
    step(g,60)
    const [mag,reserve]=chamber(a)
    step(g,115,{fire:true})
    assert.equal(a.fired>1,gear[key].auto)
    assert.equal(chamber(a)[0],mag-a.fired)
    const prior=a.fired
    step(g,70)
    g.step({fire:true,trigger:true})
    assert.equal(a.fired,prior+1)
    chamber(a)[0]=0
    step(g,Math.ceil((gear[key].reload+.6)/dt))
    assert.deepEqual(chamber(a),[mag,reserve])
    chamber(a)[0]=chamber(a)[1]=0
    g.drain()
    g.step({fire:true})
    assert.equal(events(g,'empty').length,1)
    assert.deepEqual(chamber(a),[0,0])
  }
})

test('A held trigger fires once after drawing a semi-automatic while a released tap stays cancelled',()=>{
  for(const mode of ['relay','clash','range','royale']){
    for(const held of [true,false]){
      const g=match(mode),a=g.hero
      if(mode==='relay')g.ready()
      assert.ok(g.select('pistol'))
      step(g,8,{fire:true})
      assert.equal(a.fired,0)
      step(g,85,{fire:held})
      assert.equal(a.fired,held?1:0,mode)
      step(g,50)
      g.step({fire:true,trigger:true})
      assert.equal(a.fired,held?2:1,mode)
    }
  }
})

test('a relay interaction is exclusive, ground-bound and canceled on release',()=>{
  const g=match(),a=g.hero
  g.ready();goal(g,a,0)
  a.grounded=false
  assert.equal(g.usable(a),-1)
  a.grounded=true
  assert.equal(g.usable(a),0)
  g.control(a,dt,{use:true,jump:true,fire:true,boost:true})
  assert.ok(a.progress>0&&a.grounded&&!a.sprint)
  assert.equal(a.fired,0)
  assert.equal(g.select('pistol'),false)
  assert.equal(g.reload(),false)
  g.control(a,dt,{})
  assert.equal(a.progress,0)
  assert.equal(a.interact,-1)
  assert.equal(g.operate(a,dt,1),false)
  assert.equal(g.linked,-1)
})

test('a live link survives elimination of attackers and can only be cut at its site',()=>{
  const g=match(),a=g.hero,b=g.actors[5]
  g.ready();goal(g,a,1)
  const prior=a.credits
  assert.ok(g.operate(a,duration(g)+dt,1))
  assert.equal(g.linked,1)
  assert.ok(a.credits>prior)
  for(const attacker of g.actors.filter(a=>a.team===g.attack))g.hit(b,attacker,200,'body')
  assert.equal(g.phase,'live')
  goal(g,b,0);assert.equal(g.usable(b),-1)
  goal(g,b,1);assert.equal(g.usable(b),1)
  assert.ok(g.operate(b,duration(g)+dt,1))
  assert.equal(g.reason,'cut')
  assert.equal(g.winner,b.team)
  assert.equal(g.phase,'between')
  g.finish(0,'held');g.evaluate()
  assert.equal(events(g,'result').length,1)
  assert.deepEqual(g.score,[0,1])
  step(g,Math.ceil(g.remaining/dt)+1)
  assert.equal(g.phase,'prepare')
  assert.equal(g.attack,b.team)
  assert.equal(g.linked,-1)
  assert.ok(g.actors.every(a=>a.alive&&!a.progress&&a.hp===100))
})

test('relay timeout awards the correct side and ends exactly once at the goal',()=>{
  for(const linked of [false,true]){
    const g=match()
    g.ready()
    if(linked){goal(g,g.hero,0);g.operate(g.hero,duration(g)+dt,0)}
    const winner=linked?g.attack:1-g.attack
    g.score[winner]=rules.relay.goal-1
    g.remaining=dt/2
    g.step({use:true,fire:true})
    assert.equal(g.reason,linked?'uploaded':'held')
    assert.equal(g.winner,winner)
    assert.equal(g.phase,'end')
    const ticks=g.ticks
    step(g,30,{ready:true})
    assert.equal(g.ticks,ticks)
    assert.equal(events(g,'result').length,1)
  }
})

test('Clash overtime stops at the first lead and grants each assist only once',()=>{
  const g=match('clash'),a=g.hero,b=g.actors[5],ally=g.actors[1]
  g.remaining=dt/2
  g.step()
  assert.ok(g.overtime)
  assert.equal(g.phase,'live')
  g.hit(a,ally,200,'head')
  assert.equal(ally.hp,100)
  g.hit(ally,b,22,'body')
  g.hit(a,b,200,'head')
  g.hit(a,b,200,'head')
  assert.equal(g.phase,'end')
  assert.deepEqual(g.score,[1,0])
  assert.equal(ally.assists,1)
  assert.equal(a.kills,1)
  assert.equal(a.heads,1)
  assert.equal(events(g,'kill').length,1)
})

test('Clash respawn resets damage history and firing ends spawn protection',()=>{
  const g=match('clash'),a=g.hero,b=g.actors[5]
  g.hit(b,a,200,'body')
  assert.equal(g.fire(a),false)
  assert.equal(g.select('smg'),false)
  assert.equal(g.reload(),false)
  step(g,Math.ceil(a.respawn/dt)+1)
  assert.ok(a.alive&&a.grace>0&&a.attackers.every(d=>d===0))
  g.hit(b,a,200,'head')
  assert.equal(a.hp,100)
  assert.ok(g.fire(a))
  assert.equal(a.grace,0)
  g.hit(b,a,200,'head')
  assert.equal(a.deaths,2)
})

test('range freezes all actors at the exact timer boundary',()=>{
  const g=match('range')
  step(g,Math.round(rules.range.time/dt)-1)
  assert.equal(g.phase,'live')
  g.step({fire:true})
  assert.equal(g.phase,'end')
  near(g.time,rules.range.time)
  assert.equal(events(g,'result').length,1)
  const before=g.actors.map(a=>a.position.clone())
  step(g,60,{fire:true,jump:true})
  assert.ok(g.actors.every((a,i)=>a.position.equals(before[i])))
})

test('diagonal input is normalized, crouch bars sprint and an airborne jump cannot stack',()=>{
  const g=match('range'),a=g.hero,b=body(100,0,'')
  g.control(a,dt,{x:1,z:-1,boost:true})
  g.control(b,dt,{z:-1,boost:true})
  near(Math.hypot(a.moveX,a.moveZ),Math.hypot(b.moveX,b.moveZ))
  assert.ok(a.sprint&&b.sprint)
  g.control(a,dt,{z:-1,crouch:true,jump:true,boost:true})
  assert.ok(a.grounded&&!a.sprint)
  g.control(a,dt,{jump:true})
  assert.ok(!a.grounded&&a.vy>0)
  g.move(a,dt)
  const vy=a.vy
  g.control(a,dt,{jump:true})
  assert.equal(a.vy,vy)
  step(g,120)
  assert.ok(a.grounded)
  assert.equal(events(g,'land').filter(e=>e.id===a.id).length,1)
})

test('relay spectating skips eliminated allies and the next round restores the player',()=>{
  const g=match(),a=g.hero,foe=g.actors[5]
  g.ready()
  g.hit(foe,a,200,'body')
  const seen=new Set()
  for(let i=0;i<4;i++){
    g.spectate()
    assert.ok(g.view.alive&&g.view.team===a.team)
    seen.add(g.view.id)
  }
  assert.equal(seen.size,4)
  g.hit(foe,g.view,200,'body')
  g.spectate()
  assert.ok(g.view.alive)
  for(const ally of g.actors.filter(q=>q.alive&&q.team===a.team))g.hit(foe,ally,200,'body')
  assert.equal(g.reason,'eliminated')
  assert.equal(g.winner,foe.team)
  step(g,Math.ceil(g.remaining/dt)+1)
  assert.equal(g.view,a)
  assert.ok(a.alive)
})

test('a final Clash kill ends the game before respawns or later input',()=>{
  const g=match('clash')
  g.score[0]=rules.clash.goal-1
  g.hit(g.hero,g.actors[5],200,'body')
  step(g,400,{fire:true})
  assert.equal(g.phase,'end')
  assert.equal(g.winner,0)
  assert.equal(g.score[0],rules.clash.goal)
  assert.equal(g.hero.fired,0)
  assert.equal(events(g,'spawn').length,0)
})
test('high platforms allow stepping off and leaping across the entire exposed edge',()=>{
  for(const side of [-1,1])for(const jump of [true,false])for(const z of [0,9*side,-16*side]){
    const game=match('range',{arena:'highrise'}),hero=game.hero
    const height=game.arena.elevation(16.1*side,z)
    assert.ok(height>1)
    hero.position.set(16.1*side,height,z)
    hero.yaw=0
    let highest=height
    for(let i=0;i<115;i++){
      const x=hero.position.x
      game.step({x:-side,jump:jump&&i===5})
      highest=Math.max(highest,hero.position.y)
      assert.ok(Math.abs(x-hero.position.x)<.065)
    }
    assert.ok(hero.position.x*side<14.5)
    const landing=jump&&z===0?game.arena.blocks.find(b=>b.style==='bulk'&&b.x*side>10&&Math.abs(b.z)<1).y1:0
    assert.equal(hero.position.y,landing)
    assert.equal(hero.grounded,true)
    assert.equal(highest>height+.5,jump)
  }
})

test('the retaining wall still blocks players approaching from below',()=>{
  for(const side of [-1,1]){
    const game=match('range',{arena:'highrise'}),hero=game.hero
    hero.position.set(14*side,0,0)
    hero.yaw=0
    step(game,120,{x:side,boost:true,jump:true})
    assert.ok(hero.position.x*side<15.1)
    assert.ok(hero.position.y<1)
  }
})
