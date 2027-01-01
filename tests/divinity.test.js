import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,checkChoice,normalMatch,modes} from '../src/battle.js'
import {gear,equip,reload,service} from '../src/ordnance.js'
import {slabTime} from '../src/arena.js'
import {skipDrop} from '../src/drop.js'
import {phases,refreshZone} from '../src/royale.js'
import {divinities,maxHealth} from '../src/divinity.js'
import {advanceMeteors} from '../src/divine-combat.js'

const dt=1/120
function range(name,barrier){
  const g=createGame({mode:'coop',divinity:name},112)
  g.ready()
  g.drain()
  g.arena={wallDistance:(p,d,limit)=>barrier?Math.min(limit,slabTime(p.x,p.y,p.z,d.x,d.y,d.z,barrier)):limit}
  for(const a of g.actors){
    a.position.set(50+a.id*3,8,-40)
    a.shield=0
    a.yaw=a.pitch=0
  }
  g.hero.position.set(0,8,0)
  return g
}
function victim(g,index,x,z,hp=2000){
  const a=g.actors[index]
  a.position.set(x,8,z)
  a.hp=hp
  return a
}
function hold(g,count,fire=true){
  for(let i=0;i<count;i++){
    g.time=++g.ticks*dt
    service(g.hero,dt)
    g.control(g.hero,dt,{fire})
    advanceMeteors(g,dt)
  }
}
const effects=g=>g.events.filter(e=>e.kind==='divine')

test('Only a chosen player becomes divine and all regular matches retain their original health and equipment',()=>{
  assert.deepEqual(divinities,['GPT','Gemini','Claude'])
  for(const value of ['gpt','GemINI','claude','constructor',true,0,null,{},[]]){
    assert.ok(!checkChoice({...normalMatch,divinity:value}))
    assert.throws(()=>createGame({divinity:value}),/Invalid match/)
  }
  for(const mode of modes){
    const normal=createGame({mode},442)
    assert.equal(maxHealth(normal.hero),100)
    assert.ok(!Object.hasOwn(normal.options,'divinity'))
    assert.deepEqual(createGame({mode,divinity:''},442),normal)
    for(const divinity of divinities){
      const g=createGame({mode,divinity},442),a=g.hero
      assert.equal(g.options.divinity,divinity)
      assert.equal(a.divinity,divinity)
      assert.equal(maxHealth(a),2000)
      assert.deepEqual([a.hp,a.shield,a.flying,a.cooldown],[2000,0,false,0])
      assert.deepEqual(g.actors.slice(1),normal.actors.slice(1))
      assert.ok(!g.fire(a))
      assert.ok(!g.buy('shield'))
      if(g.drop)skipDrop(g)
      else g.ready()
      const ammo=structuredClone(a.ammo),weapon=a.weapon
      assert.ok(!g.select('marksman'))
      assert.ok(!g.select('pistol'))
      assert.ok(!equip(a,'pistol'))
      assert.ok(g.fire(a))
      assert.equal(a.weapon,weapon)
      assert.deepEqual(a.ammo,ammo)
      a.ammo[0][0]=0
      assert.ok(!g.reload())
      assert.ok(!reload(a))
      assert.ok(!a.reload)
      if(g.mode==='relay'){
        a.hp=5;a.flying=true
        g.roundStart()
        assert.deepEqual([a.hp,a.shield,a.flying,a.cooldown,a.channel,a.meteor],[2000,0,false,0,0,null])
      }
    }
  }
})

test('All three abilities have a three-second recast and comparable direct damage without consuming magazines',()=>{
  const totals=[]
  for(const name of divinities){
    const g=range(name),target=victim(g,4,0,-30),a=g.hero
    const before=structuredClone(a.ammo)
    hold(g,360)
    const total=2000-target.hp
    totals.push(total)
    assert.equal(a.damage,total)
    assert.equal(a.hits,name==='GPT'?12:1)
    assert.equal(a.fired,a.hits)
    assert.ok(a.cooldown>0)
    assert.equal(a.channel,0)
    assert.deepEqual(a.ammo,before)
    assert.deepEqual(effects(g).map(e=>e.phase),name==='GPT'?Array(12).fill('beam'):name==='Gemini'?['launch','impact']:['impact'])
    assert.ok(effects(g).every(e=>e.divinity===name&&e.start.isVector3&&e.point.isVector3))
    hold(g,1)
    assert.equal(a.cooldown,3)
    assert.equal(a.fired,name==='GPT'?13:2)
    hold(g,2*360)
    assert.equal(a.kills,1)
    assert.equal(a.damage,2000)
  }
  assert.deepEqual(totals,[720,760,680])
  assert.ok(Math.max(...totals)/Math.min(...totals)<1.12)
})

test('A prism beam tracks the current aim, can sweep multiple targets, and ends immediately on release',()=>{
  const g=range('GPT'),first=victim(g,4,0,-252),second=victim(g,5,16,0)
  const far=victim(g,6,0,-261)
  hold(g,24)
  assert.equal(first.hp,1880)
  assert.equal(second.hp,2000)
  g.hero.yaw=-Math.PI/2
  hold(g,24)
  assert.equal(first.hp,1880)
  assert.equal(second.hp,1880)
  assert.ok(g.hero.channel>0)
  hold(g,1,false)
  assert.equal(g.hero.channel,0)
  hold(g,300)
  assert.equal(g.hero.fired,4)
  first.alive=false
  g.hero.yaw=0
  hold(g,35)
  assert.equal(far.hp,2000)
  assert.ok(effects(g).at(-1).point.distanceTo(g.hero.position)>259)
})

test('A moving meteor reaches the first target crossing its path and does not chase a target that dodged',()=>{
  const g=range('Gemini'),fixed=victim(g,4,0,-65),moving=victim(g,5,16,-40)
  hold(g,30)
  assert.ok(g.hero.meteor)
  assert.equal(fixed.hp,2000)
  assert.equal(moving.hp,2000)
  fixed.position.x=10
  moving.position.x=0
  hold(g,25)
  assert.equal(moving.hp,2000)
  hold(g,3)
  assert.equal(moving.hp,1240)
  assert.equal(fixed.hp,2000)
  assert.equal(g.hero.meteor,null)
  assert.deepEqual(effects(g).map(e=>e.target),[-1,5])
  assert.ok(Math.abs(effects(g).at(-1).point.z+40)<.5)
})

test('Gemini concentrates splash near impact while Claude deals full area damage within the inner ring',()=>{
  for(const name of ['Gemini','Claude']){
    const g=range(name)
    const front=victim(g,4,0,-20),near=victim(g,5,1.4,-20),middle=victim(g,6,5,-20),edge=victim(g,7,7.7,-20)
    hold(g,1)
    assert.equal(front.hp,name==='Claude'?1320:2000)
    hold(g,40)
    const struck=[front,near,middle,edge].map(a=>2000-a.hp)
    if(name==='Gemini'){
      assert.equal(struck[0],760)
      assert.ok(struck[1]>200&&struck[2]>0&&struck[2]<60)
      assert.equal(struck[3],0)
    }else{
      assert.deepEqual(struck.slice(0,3),[680,175,175])
      assert.ok(struck[3]>100&&struck[3]<175)
    }
    assert.equal(g.hero.hits,1)
    assert.equal(g.hero.damage,struck.reduce((x,y)=>x+y,0))
  }
})

test('Walls stop beams, meteors and area strikes, protecting hidden targets, teammates and other rooms',()=>{
  for(const name of divinities){
    const g=range(name,{x0:-20,x1:20,y0:0,y1:24,z0:-11,z1:-10})
    const ally=victim(g,1,0,-3,100),rear=victim(g,4,0,-12,100),front=victim(g,5,1,-9,100)
    const indoors=victim(g,6,-1,-9,100),protectedTarget=victim(g,7,-2,-9,100)
    indoors.inside=true;indoors.place=1
    protectedTarget.grace=1
    hold(g,30)
    const e=effects(g).at(-1)
    assert.ok(e.solid&&Math.abs(e.point.z+10)<1e-6)
    assert.equal(front.hp,name==='GPT'?100:0)
    for(const a of [ally,rear,indoors,protectedTarget])assert.equal(a.hp,100)
    assert.equal(g.hero.hp,2000)
  }
})

test('Divine health cannot be reduced by collecting ordinary supplies, and the last circle ends normally',()=>{
  const g=createGame({mode:'royale',players:100,divinity:'Claude'},83)
  skipDrop(g)
  const a=g.hero,point={...a.position,drop:false}
  g.loot=[point]
  g.drive=()=>true
  for(let j=0;j<8;j++)g.step()
  assert.equal(a.hp,2000)
  assert.ok(g.loot.includes(point))
  assert.ok(g.actors.every(b=>b.ammo[0][0]===gear.rifle.mag))
  g.ticks=300*120
  refreshZone(g,phases.length-1,g.ticks-phases.at(-1).shrink*120)
  for(let j=0;j<5*120;j++)g.step()
  assert.equal(g.phase,'end')
  assert.equal(g.placement,1)
  assert.equal(g.alive,1)
  assert.equal(a.hp,1920)
})
