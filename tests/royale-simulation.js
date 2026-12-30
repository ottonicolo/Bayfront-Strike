import assert from 'node:assert/strict'
import {createGame,rules} from '../src/battle.js'
import {levels} from '../src/squad.js'
import {captureRoyale,restoreRoyale} from '../src/royale-save.js'

const rounds=Number(process.argv[2]||8)
assert.ok(Number.isSafeInteger(rounds)&&rounds>0)
const start=Number(process.argv[3]||1),records=[]
const sample=[10,20,40,60,90,120,150,180,210]
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))

function walk(game){
  const a=game.hero,zone=game.zone,p=a.position
  const heading=Math.atan2(p.x-zone.nextX,p.z-zone.nextZ)
  let yaw=heading+.7*Math.cos(game.time*.63)
  if(game.time%11>8)yaw+=3.14
  a.yaw+=clamp(Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw)),-.04,.04)
  const n=game.ticks
  return {x:Math.floor(n/457)%3-1,z:-1,jump:n%151===0,crouch:n%701<80,boost:n%360>195,fire:n%360<130}
}

for(const play of ['auto','idle','walk'])for(const level of levels){
  const row={play,level,games:0,seconds:0,rank:0,wins:0,kills:0,storm:0,shots:0,snapshots:0,bytes:0,remaining:sample.map(()=>0)}
  for(let n=start;n<rounds+start;n++){
    const seed=54127+n*11261
    const game=createGame({mode:'royale',level},seed)
    game.auto=play==='auto'
    const label=()=>JSON.stringify({play,level,seed,ticks:game.ticks,alive:game.alive})
    assert.equal(game.alive,100,label())
    const reached=new Set()
    let eliminated=0
    while(game.phase!=='end'){
      game.step(play==='walk'?walk(game):{})
      for(const e of game.drain()){
        if(e.kind==='kill'||e.kind==='out'){
          const victim=e.kind==='out'?e.id:e.target
          assert.ok(!game.actors[victim].alive&&!reached.has(victim),label())
          reached.add(victim)
          eliminated++
          if(e.kind==='out')row.storm++
          else row.kills++
        }
      }
      if(game.alive!==100-eliminated)assert.fail(label())
      if(game.ticks>rules.royale.time*120)assert.fail(label())
      if(game.ticks%120===0){
        const index=sample.indexOf(game.time)
        if(index!==-1)row.remaining[index]+=game.alive
      }
      if((game.ticks+n*47)%1973===0&&game.phase!=='end'){
        const snapshot=captureRoyale(game)
        assert.ok(snapshot,label())
        row.snapshots++
        row.bytes=Math.max(row.bytes,JSON.stringify(snapshot).length)
        assert.ok(row.bytes<256000,label())
        if(row.snapshots%7===1){
          const copy=restoreRoyale(snapshot)
          assert.deepEqual(copy,game,label())
        }
      }
    }
    const alive=game.actors.filter(a=>a.alive)
    assert.equal(alive.length,game.alive,label())
    if(game.auto)assert.equal(game.alive,1,label())
    else assert.equal(game.placement,game.hero.alive?1:game.alive+1,label())
    assert.equal(game.winner,Number(!game.hero.alive),label())
    assert.ok(game.placement>=1&&game.placement<=100,label())
    row.games++
    row.seconds+=game.time
    row.rank+=game.placement
    row.wins+=Number(game.winner===0)
    row.shots+=game.actors.reduce((sum,a)=>sum+a.fired,0)
  }
  const mean=v=>Number((v/row.games).toFixed(1))
  row.seconds=mean(row.seconds)
  row.rank=mean(row.rank)
  row.remaining=row.remaining.map(mean)
  console.log(JSON.stringify(row))
  records.push(row)
}
const sum=k=>records.reduce((n,r)=>n+r[k],0)
console.log(JSON.stringify({games:sum('games'),toLast:sum('games')/3,kills:sum('kills'),storm:sum('storm'),shots:sum('shots'),snapshots:sum('snapshots'),maxBytes:Math.max(...records.map(r=>r.bytes)),sample}))
