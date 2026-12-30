import assert from 'node:assert/strict'
import {createGame,rules} from '../src/battle.js'
import {clamp} from '../src/arena.js'
import {levels,visible} from '../src/squad.js'
import {angular,eye,near,chamber} from '../src/ordnance.js'

function pilot(game,seed){
  const {hero,arena}=game,p=hero.position
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  let target=null,react=0,scan=0,dx=0,dy=0,nextRoute=0,route=[],lastShot=-1,engaged=0
  let heard=0,bearing=0
  const turnTo=pos=>Math.atan2(p.x-pos.x,p.z-pos.z)
  function look(yaw,pitch){
    hero.yaw+=clamp(angular(yaw-hero.yaw),-.047,.047)
    hero.pitch+=clamp(pitch-hero.pitch,-.035,.035)
  }
  function seek(){
    let next=null,best=95
    for(const a of game.actors){
      if(a===hero||!a.alive||a.grace>0)continue
      const d=near(p,a.position)
      if(d>79)continue
      const yaw=turnTo(a.position)
      if(Math.abs(angular(hero.yaw-yaw))>1.09){
        if(d<29&&a.fire<.14){heard=game.time+.55;bearing=yaw}
        continue
      }
      const score=d-(a===target?12:0)-(a.fire<.37?5:0)
      if(score<best&&visible(arena,hero,a)){
        best=score;next=a
      }
    }
    if(target!==next){
      engaged=0;react=game.time+.19+random()*.21
      nextRoute=0
    }
    target=next
    dx=(random()+random()-1)*.011
    dy=(random()+random()-1)*.009
    scan=game.ticks+11+Math.floor(random()*7)
  }
  function destination(urgent){
    const z=game.zone
    if(!urgent){
      const needs=hero.hp<92||hero.shield<32||chamber(hero)[1]<30
      if(needs){
        let best=29,item=null
        for(const q of game.loot){
          const d=near(p,q)
          if(d<best&&arena.clear(p.x,p.z,q.x,q.z,.4)){
            best=d;item=q
          }
        }
        if(item)return arena.nearest(item.x,item.z)
      }
    }
    const angle=random()*Math.PI*2,r=urgent?z.nextRadius*.23:Math.min(35,z.nextRadius*.51)
    return arena.nearest(z.nextX+Math.cos(angle)*r,z.nextZ+Math.sin(angle)*r)
  }
  return events=>{
    for(const e of events)if(e.kind==='hit'&&e.target===0){
      heard=game.time+.64;bearing=turnTo(game.actors[e.id].position)
    }
    if(game.ticks>=scan)seek()
    const z=game.zone,urgent=near(p,z)>z.radius-5
    const [rounds,reserve]=chamber(hero)
    if(target?.alive&&(!urgent||near(p,target.position)<21)&&rounds&&!hero.reload){
      const q=target.position,dist=near(p,q)
      const yaw=turnTo(q)-hero.sway*.82+dx
      const pitch=Math.atan2(q.y+eye(target)-.13-p.y-eye(hero),dist)-hero.punch*.81+dy
      look(yaw,pitch)
      const ready=game.time>react&&Math.abs(angular(hero.yaw-yaw))<.021&&Math.abs(hero.pitch-pitch)<.027
      const fire=ready&&(engaged<5||game.time-lastShot>.22)
      if(hero.fire<.0084){engaged=(engaged+1)%6;lastShot=game.time}
      return {aim:true,crouch:true,fire}
    }
    if(!hero.reload&&rounds<10&&reserve)game.reload()
    if(!rounds&&!reserve&&hero.weapon!=='pistol')game.select('pistol')
    if(hero.weapon==='pistol'&&hero.ammo[0].some(Boolean))game.select('rifle')
    if(game.time<heard&&!urgent){look(bearing,0);return {}}
    if(game.time>=nextRoute||!route.length){
      route=arena.path(p.x,p.z,destination(urgent))
      nextRoute=game.time+1.58
    }
    let node=arena.nodes[route[0]]
    while(node&&near(node,p)<.45){route.shift();node=arena.nodes[route[0]]}
    if(!node){look(hero.yaw+.017,0);return {}}
    const yaw=turnTo(node)
    look(yaw,0)
    return {z:Math.abs(angular(yaw-hero.yaw))<.42?-1:0,boost:urgent||!target}
  }
}

const games=Number(process.argv[2]||4)
assert.ok(Number.isSafeInteger(games)&&games>0)
for(const level of levels){
  let wins=0,best=101,shots=0,hits=0,kills=0,supplies=0,time=0
  for(let i=0;i<games;i++){
    const seed=41851+311*i
    const g=createGame({mode:'royale',level},seed)
    const read=pilot(g,seed)
    while(g.phase==='live'){
      const events=g.drain()
      for(const event of events)if(event.kind==='loot')supplies++
      g.step(read(events))
      assert.ok(g.ticks<=rules.royale.time*120)
    }
    assert.equal(g.phase,'end')
    assert.equal(g.placement,g.hero.alive?1:g.alive+1)
    assert.ok(!g.auto)
    if(g.winner===0){
      assert.equal(g.alive,1)
      assert.equal(g.placement,1)
      wins++
    }
    time+=g.time;shots+=g.hero.fired;hits+=g.hero.hits;kills+=g.hero.kills
    best=Math.min(best,g.placement)
    if(process.argv.includes('--verbose'))console.log({seed,level,place:g.placement,kills:g.hero.kills,time:g.time})
  }
  console.log(JSON.stringify({level,games,wins,best,seconds:Math.round(time/games),shots,hits,kills,supplies}))
}
