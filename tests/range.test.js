import assert from 'node:assert/strict'
import test from 'node:test'
import {arenas} from '../src/arena.js'
import {createGame} from '../src/battle.js'
import {angular,eye,look,near,service,trace} from '../src/ordnance.js'
import {matchFrame,readFrame} from '../src/match-wire.js'
import {levels,think,visible} from '../src/squad.js'

const dt=1/60
const lines={
  canopy:{open:[69,0],low:[148,200],corner:[5,97,.45,0]},
  switchyard:{open:[5,0],low:[8,513],corner:[2,7,.45,0]},
  highrise:{open:[48,0],low:[5,39],corner:[0,17,0,.8]}
}
function stand(g,a,id,dx=0,dz=0){
  const n=g.arena.nodes[id],x=n.x+dx,z=n.z+dz
  assert.ok(g.arena.safe(x,z,.4))
  a.position.set(x,g.arena.elevation(x,z),z)
}
function duel(arena='switchyard',level='normal',kind='open',watcher=4,enemy=0){
  const game=createGame({arena,level,mode:'coop'},617)
  game.ready()
  const bot=game.actors[watcher],target=game.actors[enemy]
  for(const a of game.actors){
    if(a!==bot&&a!==target){a.alive=false;a.hp=0;continue}
    a.weapon=a.primary='rifle'
    a.shield=0
  }
  const [one,two,dx,dz]=lines[arena][kind]
  stand(game,bot,one);stand(game,target,two)
  bot.yaw=aim(bot,target).yaw;bot.bot.scan=0
  game.drain()
  return {game,bot,target,hide:()=>stand(game,target,two,dx,dz)}
}
function aim(a,b){
  const from=a.position.clone(),to=b.position.clone()
  from.y+=eye(a);to.y+=eye(b)
  const yaw=Math.atan2(from.x-to.x,from.z-to.z)
  const pitch=Math.atan2(to.y-from.y,near(from,to))
  return {from,to,yaw,pitch,dir:look(yaw,pitch)}
}
function fire(game,a,b){
  const {from,yaw,pitch,dir}=aim(a,b)
  const expected=trace(game.arena,game.actors,a,from,dir)
  assert.ok(game.fire(a,yaw,pitch))
  const events=game.drain()
  const shot=events.find(e=>e.kind==='shot')
  assert.equal(shot.target,expected.target?.id??-1)
  assert.equal(shot.solid,expected.solid)
  assert.ok(shot.start.distanceTo(from)<1e-7)
  assert.ok(shot.point.distanceTo(expected.point)<1e-7)
  return {shot,events}
}

for(const arena of arenas){
  test(arena+' uses the measured height of low cover for sight, shots and hit events',()=>{
    const {game,bot,target}=duel(arena,'normal','low')
    target.crouch=1
    assert.equal(visible(game.arena,bot,target),false)
    const wall=fire(game,bot,target)
    assert.ok(wall.shot.solid)
    assert.equal(wall.shot.target,-1)
    assert.equal(target.hp,100)
    assert.equal(wall.events.length,1)
    service(bot,.14)
    target.crouch=0
    assert.ok(visible(game.arena,bot,target))
    const clear=fire(game,bot,target)
    assert.equal(clear.shot.target,target.id)
    const hit=clear.events.find(e=>e.kind==='hit')
    assert.ok(hit.head)
    assert.equal(hit.amount,100-target.hp)
    assert.equal(bot.hits,1)
  })

  test(arena+' rejects a previously visible target immediately after it crosses a corner',()=>{
    const {game,bot,target,hide}=duel(arena,'normal','corner')
    const start=target.position.clone()
    think(game,bot,dt)
    assert.equal(bot.bot.focus,target.id)
    bot.bot.scan=.16;bot.bot.fireDelay=0
    hide()
    assert.ok(game.arena.clear(start.x,start.z,target.position.x,target.position.z,.41))
    assert.ok(start.distanceTo(target.position)<1)
    think(game,bot,dt)
    assert.equal(bot.bot.focus,-1)
    assert.equal(bot.fired,0)
    assert.equal(game.drain().length,0)
    const {shot}=fire(game,bot,target)
    assert.ok(shot.solid)
    assert.equal(shot.target,-1)
    assert.equal(bot.hits,0)
  })

  test(arena+' transmits the measured shot path and the local guest’s target slot',()=>{
    const {game,bot,target}=duel(arena,'normal','open',4,1)
    const {shot,events}=fire(game,bot,target)
    assert.equal(shot.target,1)
    const remote=readFrame(matchFrame(game,events),'coop',1)
    assert.ok(remote)
    const visual=remote.events.find(e=>e.kind==='shot')
    assert.equal(visual.id,bot.id)
    assert.equal(visual.target,0)
    assert.ok(visual.start.distanceTo(shot.start)<.009)
    assert.ok(visual.point.distanceTo(shot.point)<.009)
    assert.equal(remote.actors[0].hp,target.hp)
    assert.equal(remote.events.find(e=>e.kind==='hit').target,0)
  })
}

test('Quiet movement behind an observer stays hidden until a sound leads to a turn and a fresh visual reaction',()=>{
  for(const level of levels){
    const {game,bot,target}=duel('switchyard',level)
    bot.yaw=Math.PI
    assert.ok(visible(game.arena,bot,target))
    for(const [speed,crouch,sprint] of [[0,0,false],[2.45,1,false],[4.89,0,false],[7.1,0,true]]){
      Object.assign(target,{speed,crouch,sprint})
      bot.bot.scan=0
      think(game,bot,dt)
      assert.equal(bot.bot.focus,-1)
      assert.equal(bot.bot.hearing>0,sprint)
      assert.equal(bot.fired,0)
    }
    const {searchX,searchZ}=bot.bot
    assert.ok(Math.abs(searchX-target.position.x)<1&&Math.abs(searchZ-target.position.z)<1)
    assert.notEqual(searchX,target.position.x)
    target.sprint=false;target.speed=0
    const origin=target.position.clone()
    target.position.x+=.18
    bot.bot.scan=0
    think(game,bot,dt)
    assert.deepEqual([bot.bot.searchX,bot.bot.searchZ],[searchX,searchZ])
    target.position.copy(origin)
    let steps=0
    while(bot.bot.focus<0&&steps++<90){
      service(bot,dt);service(target,dt)
      think(game,bot,dt)
    }
    assert.ok(steps>8&&steps<90)
    assert.equal(bot.bot.focus,target.id)
    assert.ok(bot.bot.fireDelay>0)
    assert.equal(bot.fired,0)
  }
})

test('A visible opponent still requires a turn before a shot, even after the reaction delay',()=>{
  const {game,bot,target}=duel()
  bot.yaw=1.2
  Object.assign(bot.bot,{focus:target.id,scan:.09,fireDelay:0})
  for(let i=0;i<9;i++)think(game,bot,dt)
  assert.equal(bot.fired,0)
  for(let i=0;i<9&&!bot.fired;i++)think(game,bot,dt)
  assert.equal(bot.fired,1)
  assert.ok(Math.abs(angular(bot.yaw-aim(bot,target).yaw))<.1)
})

test('Reaction delays decrease by difficulty and are equal for cooperative allies and opponents',()=>{
  let previous=Infinity
  for(const level of levels){
    const delays=[1,4].map(id=>{
      const {game,bot,target}=duel('switchyard',level,'open',id,id===1?4:1)
      think(game,bot,dt)
      assert.equal(bot.bot.focus,target.id)
      return bot.bot.fireDelay
    })
    assert.equal(delays[0],delays[1])
    assert.ok(delays[0]>0&&delays[0]<previous)
    previous=delays[0]
  }
})
