import assert from 'node:assert/strict'
import {createGame,rules} from '../src/battle.js'
import {clamp} from '../src/arena.js'
import {levels,visible} from '../src/squad.js'
import {angular,eye,near,chamber,loadout} from '../src/ordnance.js'
import {dropRules} from '../src/drop.js'
import {building,buildings} from '../src/places.js'
import {roomDirection,stairDirection} from '../src/indoor-ai.js'
import {entrance,sameSpace,storey,validPlace} from '../src/storeys.js'
import {safeWindow} from '../src/patrol.js'

function pilot(game,seed,roof){
  const {hero,arena}=game,p=hero.position
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const decks=buildings(arena).filter(h=>h.floors>=2&&h.floors<=8&&Math.abs(h.z)<138)
  const deck=decks[Math.floor(random()*decks.length)]
  const {from,to,transit}=dropRules
  const jump=roof?transit*(from.z-deck.z)/(from.z-to.z):1.7+random()*5
  if(roof)game.waypoint={x:deck.x,z:deck.z}
  let target=null,react=0,scan=0,dx=0,dy=0,nextRoute=0,route=[],lastShot=-1,engaged=0
  let heard=0,bearing=0,fired=0
  const turnTo=q=>Math.atan2(p.x-q.x,p.z-q.z)
  function look(yaw,pitch){
    hero.yaw+=clamp(angular(yaw-hero.yaw),-.047,.047)
    hero.pitch+=clamp(pitch-hero.pitch,-.035,.035)
  }
  function walk(q,boost,pitch=0){
    const yaw=turnTo(q)
    look(yaw,pitch)
    const amount=clamp(near(p,q)*2,0,1),turn=angular(yaw-hero.yaw)
    return {x:-Math.sin(turn)*amount,z:-Math.cos(turn)*amount,boost}
  }
  function descend(){
    const h=building(arena,hero.place),u=p.x-h.x,v=p.z-h.z
    const action=entrance(arena,hero)?.action
    if(action==='down'||action==='out')return {use:!hero.useHeld}
    if(!hero.inside){
      const end=h.depth*.5
      return walk({x:v>end-1.5&&Math.abs(u)>1.6?p.x:h.x,z:h.z+end-1.87},false)
    }
    const level=storey(h,p),open=u>=-5.6||v>=2.5
    let goal
    if(open&&level===0)goal=u>-5.6?roomDirection(h,0,u,v):{u:-7.8,v:7.56}
    else if(open&&(u>-5.6||v>4.6&&u>-6.4))goal=roomDirection(h,level,u,v)
    else goal=stairDirection(h,p,false)
    return walk({x:h.x+goal.u,z:h.z+goal.v},false,open?0:-.25)
  }
  function seek(){
    let next=null,best=95
    for(const a of game.actors){
      if(a.team===hero.team||!a.alive||a.grace>0||!sameSpace(hero,a))continue
      const d=p.distanceTo(a.position)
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
    if(!urgent&&(hero.hp<92||hero.shield<32||chamber(hero)[1]<30)){
      let best=29,item=null
      for(const q of game.loot){
        if(q.place||safeWindow(z,q,1)<12)continue
        const d=near(p,q)
        if(d>1.8&&d<best&&arena.clear(p.x,p.z,q.x,q.z,.4)){
          best=d;item=q
        }
      }
      if(item)return arena.nearest(item.x,item.z)
    }
    const angle=urgent?Math.atan2(p.z-z.nextZ,p.x-z.nextX):random()*Math.PI*2
    const r=urgent?z.nextRadius*.64:Math.min(29,z.radius*.37)
    const x=urgent?z.nextX:p.x,y=urgent?z.nextZ:p.z
    return arena.nearest(x+Math.cos(angle)*r,y+Math.sin(angle)*r)
  }
  return events=>{
    if(!hero.alive)return {}
    if(hero.drop&&hero.drop.stage!=='landed')return {jump:hero.drop.stage==='plane'&&game.time>=jump}
    game.waypoint=null
    for(const e of events)if(e.kind==='hit'&&e.target===0){
      heard=game.time+.64;bearing=turnTo(game.actors[e.id].position)
    }
    if(hero.fired!==fired){
      fired=hero.fired;engaged=(engaged+1)%6;lastShot=game.time
    }
    if(game.ticks>=scan)seek()
    const urgent=safeWindow(game.zone,p,2)<15
    const [rounds,reserve]=chamber(hero)
    if(target?.alive&&(!urgent||near(p,target.position)<21)&&rounds&&!hero.reload&&visible(arena,hero,target)){
      const q=target.position,dist=near(p,q)
      const yaw=turnTo(q)-hero.sway*.82+dx
      const pitch=Math.atan2(q.y+eye(target)-.13-p.y-eye(hero),dist)-hero.punch*.81+dy
      look(yaw,pitch)
      const ready=game.time>react&&Math.abs(angular(hero.yaw-yaw))<.021&&Math.abs(hero.pitch-pitch)<.027
      const fire=ready&&(engaged<5||game.time-lastShot>.22)
      return {aim:true,crouch:true,fire,trigger:fire&&hero.weapon==='pistol'}
    }
    if(!hero.reload&&rounds<10&&reserve)game.reload()
    if(!rounds&&!reserve&&hero.weapon!=='pistol')game.select('pistol')
    if(hero.weapon==='pistol'&&hero.ammo[loadout.indexOf(hero.primary)].some(Boolean))game.select(hero.primary)
    if(game.time<heard&&!urgent){look(bearing,0);return {}}
    if(hero.place)return descend()
    if(game.time>=nextRoute||!route.length){
      route=arena.path(p.x,p.z,destination(urgent))
      nextRoute=game.time+2.3
    }
    let node=arena.nodes[route[0]]
    while(node&&near(node,p)<.36){route.shift();node=arena.nodes[route[0]]}
    if(!node){look(hero.yaw+.017,0);return {}}
    return walk(node,urgent||!target)
  }
}

const [repeat='1',start='41851',difficulty='normal',match='all']=process.argv.slice(2).filter(x=>x!=='--verbose')
const games=Number(repeat),first=Number(start)
assert.ok(Number.isSafeInteger(games)&&games>0&&Number.isSafeInteger(first)&&first>0&&first+games<=2**32)
assert.ok(match==='all'||match==='royale'||match==='squad')
assert.ok(difficulty==='all'||levels.includes(difficulty))
for(const mode of match==='all'?['royale','squad']:[match])for(const level of difficulty==='all'?levels:[difficulty]){
  let wins=0,best=101,shots=0,hits=0,kills=0,supplies=0,time=0,roofs=0,indoors=0,exits=0,spectating=0
  for(let i=0;i<games;i++){
    const seed=first+i,g=createGame({mode,level},seed),a=g.hero
    const read=pilot(g,seed,!!(seed%2))
    let landed=null,entered=false,exited=false,died=null
    while(g.phase==='live'&&g.ticks<rules.royale.time*120){
      const events=g.drain()
      for(const event of events)if(event.kind==='loot'&&event.id===0)supplies++
      g.step(read(events))
      if(a.drop&&a.drop.stage!=='landed')continue
      if(landed===null){
        landed=g.time
        if(a.place)roofs++
      }
      if(a.inside&&!entered){entered=true;indoors++}
      if(entered&&!a.place&&!exited){exited=true;exits++}
      if(!a.alive&&died===null)died=g.time
      if(g.ticks%120===0&&a.alive)assert.ok(a.place?validPlace(g.arena,a):g.arena.fits(a.position.x,a.position.z))
    }
    assert.ok(landed!==null&&landed<=dropRules.duration+.01)
    assert.equal(g.phase,'end')
    const won=g.actors.some(b=>b.team===0&&b.alive)
    assert.equal(g.placement,won?1:g.teams+1)
    assert.equal(g.winner,Number(!won))
    assert.ok(!g.auto)
    if(won){
      assert.equal(g.teams,1)
      assert.ok(g.alive>=1&&g.alive<=g.squadSize)
      wins++
    }
    if(died!==null)spectating+=g.time-died
    time+=g.time;shots+=a.fired;hits+=a.hits;kills+=a.kills
    best=Math.min(best,g.placement)
    if(process.argv.includes('--verbose'))console.log({seed,mode,level,landed,entered,exited,place:g.placement,kills:a.kills,time:g.time})
  }
  console.log(JSON.stringify({mode,level,firstSeed:first,games,wins,best,seconds:Math.round(time/games),spectating:Math.round(spectating/games),
    shots,hits,kills,supplies,roofs,indoors,exits}))
}
