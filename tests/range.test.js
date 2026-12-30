import assert from 'node:assert/strict'
import test from 'node:test'
import {arenas,radius} from '../src/arena.js'
import {createGame,rules} from '../src/battle.js'
import {angular,eye,near,trace} from '../src/ordnance.js'
import {levels} from '../src/squad.js'

const training=(arena,level,seed)=>createGame({arena,level,mode:'range'},seed)
const bearing=(p,q)=>angular(Math.atan2(p.position.x-q.position.x,p.position.z-q.position.z)-p.yaw)

function targets(game){
  const p=game.hero,origin=p.position.clone()
  origin.y+=eye(p)
  return game.actors.filter(q=>{
    if(!q.alive||!q.team||Math.abs(bearing(p,q))>.62)return false
    const d=q.position.clone()
    d.y+=1.17
    return trace(game.arena,game.actors,p,origin,d.sub(origin).normalize()).target===q
  })
}

test('Range opens with three separate, hittable targets and a subject close to the reticle',()=>{
  for(const arena of arenas){
    const groups=new Set()
    for(const level of levels)for(let i=0;i<12;i++){
      const g=training(arena,level,4027+i*161)
      const units=targets(g)
      assert.equal(units.length,3)
      const turns=units.map(a=>bearing(g.hero,a)).sort((a,b)=>a-b)
      assert.ok(Math.abs(turns[1])<.08)
      assert.ok(turns[1]-turns[0]>.19&&turns[2]-turns[1]>.19)
      for(const a of units){
        const distance=near(a.position,g.hero.position)
        assert.ok(distance>7.5&&distance<25)
        assert.ok(g.arena.safe(a.position.x,a.position.z))
      }
      groups.add(units.map(a=>a.position.x+','+a.position.z).join('/'))
    }
    assert.ok(groups.size>1,arena)
  }
})

test('Stationary players keep a moving target throughout training at each difficulty',()=>{
  for(const arena of arenas){
    const speeds=[]
    for(const level of levels){
      const g=training(arena,level,49631)
      let n=0,moving=0,multi=0,speed=0
      while(g.phase!=='end'){
        g.step()
        if(g.ticks%12!==0)continue
        n++
        const seen=targets(g)
        if(seen.some(a=>a.speed>.5))moving++
        if(seen.length>=2)multi++
        for(const a of g.actors)if(a.team)speed+=a.speed
      }
      assert.equal(n,rules.range.time*10)
      assert.ok(moving/n>.97,arena+'/'+level)
      assert.ok(multi/n>.8,arena+'/'+level)
      assert.ok(g.actors.every(a=>a.fired===0&&!a.shield))
      speeds.push(speed/(5*n))
    }
    assert.ok(speeds[0]+.2<speeds[1]&&speeds[1]+.2<speeds[2])
  }
})

test('Repeatedly removing visible targets replenishes the lane at safe spawn distances',()=>{
  for(const arena of arenas){
    const g=training(arena,'normal',461)
    let frames=0,available=0,replacements=0
    while(g.phase!=='end'){
      if(g.ticks%12===0){
        frames++
        const [target]=targets(g)
        if(target){
          available++
          if(g.ticks%84===72)g.hit(g.hero,target,200,'body')
        }
      }
      g.step()
      for(const event of g.drain()){
        if(event.kind!=='spawn')continue
        replacements++
        const a=g.actors[event.id]
        assert.ok(a.team&&a.alive&&a.hp===100&&!a.grace)
        assert.ok(g.arena.safe(a.position.x,a.position.z,radius-.002))
        assert.ok(near(a.position,g.hero.position)>7.5)
        for(const b of g.actors){
          if(b!==a&&b.alive&&b.team)assert.ok(near(a.position,b.position)>2.7)
        }
      }
    }
    assert.ok(available/frames>.96,arena)
    assert.ok(replacements>=80)
    assert.equal(replacements+5-g.count(1),g.hero.kills)
  }
})

test('After a full wave, the new lane uses the current player position and heading',()=>{
  for(const arena of arenas){
    const g=training(arena,'expert',8331)
    const h=g.hero
    h.position.x*=-1;h.position.z*=-1;h.yaw+=Math.PI
    assert.ok(g.arena.safe(h.position.x,h.position.z))
    for(const a of g.actors)if(a.team)g.hit(h,a,200,'body')
    assert.equal(g.count(1),0)
    for(let i=0;i<109;i++)g.step()
    assert.equal(g.count(1),5)
    assert.ok(targets(g).length>=2)
    const eyePoint=h.position.clone()
    eyePoint.y+=eye(h)
    const crossing=g.actors.some(a=>{
      const n=g.arena.nodes[a.bot.goal]
      if(!a.team||!n||!a.bot.route.length)return false
      const d=eyePoint.clone().set(n.x,g.arena.elevation(n.x,n.z)+1.17,n.z).sub(eyePoint)
      const length=d.length()
      const turn=angular(Math.atan2(-d.x,-d.z)-h.yaw)
      return Math.abs(turn)<.62&&g.arena.wallDistance(eyePoint,d.normalize())>length-.01
    })
    assert.ok(crossing,arena)
  }
})
