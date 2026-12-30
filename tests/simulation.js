import {createGame} from '../src/battle.js'
import {arenas} from '../src/arena.js'
import {levels} from '../src/squad.js'
import {near,angular} from '../src/ordnance.js'
const runs=Number(process.argv[2]??32)
if(!Number.isSafeInteger(runs)||runs<1)throw Error('Expected a positive integer')
const totals={total:0,ends:0,stalled:0,kills:0,links:0,cuts:0,uploads:0,spawns:0,unsafe:0,closeEnemy:0,nearAlly:0,rear:0}
for(const auto of [true,false])for(const arena of arenas)for(const mode of ['relay','clash'])for(const level of levels){
  const sample={auto,arena,mode,level,total:runs,wins:0,ends:0,rounds:0,attackWins:0,links:0,cuts:0,uploads:0,time:0,kills:[0,0],shots:[0,0],hits:[0,0],weapon:{},spawns:0,closeEnemy:0,nearAlly:0,unsafe:0,spawnImmuneHits:0,turns:0,rear:0,lowest:90,stalled:0}
  for(let n=0;n<runs;n++){
    const g=createGame({arena,level,mode},59941+n*71)
    g.auto=auto
    const focus=new Int8Array(10).fill(-1)
    while(g.phase!=='end'&&g.ticks<120*710){
      g.step({ready:true})
      for(const a of g.actors){
        if(a.bot.focus===focus[a.id])continue
        focus[a.id]=a.bot.focus
        const t=g.actors[a.bot.focus]
        if(!t||!a.alive||!t.alive)continue
        const yaw=Math.atan2(a.position.x-t.position.x,a.position.z-t.position.z)
        sample.turns++
        if(Math.abs(angular(yaw-a.yaw))>Math.PI/2&&t.fire>.52&&a.hit>.85&&t.speed<1)sample.rear++
      }
      if(!g.events.length)continue
      for(const e of g.drain()){
        if(e.kind==='result'){
          sample.rounds++
          if(g.attack===e.winner)sample.attackWins++
          if(e.reason==='cut')sample.cuts++
          if(e.reason==='uploaded')sample.uploads++
        }else if(e.kind==='link')sample.links++
        else if(e.kind==='kill'){
          sample.kills[g.actors[e.id].team]++
          sample.weapon[e.weapon]=(sample.weapon[e.weapon]||0)+1
        }else if(e.kind==='shot'){
          sample.shots[g.actors[e.id].team]++
          if(e.target>=0){
            sample.hits[g.actors[e.id].team]++
            if(g.actors[e.target].grace>0)sample.spawnImmuneHits++
          }
        }else if(e.kind==='spawn'){
          sample.spawns++
          const a=g.actors[e.id],pos=a.position
          if(!g.arena.safe(pos.x,pos.z,.355))sample.unsafe++
          let min=1e5,ally=1e5
          for(const b of g.actors){
            if(!b.alive||b===a)continue
            if(a.team===b.team)ally=Math.min(ally,near(pos,b.position))
            else min=Math.min(min,near(pos,b.position))
          }
          if(ally<.72)sample.nearAlly++
          if(min<6)sample.closeEnemy++
          sample.lowest=Math.min(min,sample.lowest)
        }
      }
    }
    if(g.phase==='end')sample.ends++
    if(g.phase!=='end')sample.stalled++
    if(g.winner===0)sample.wins++
    sample.time+=g.time
  }
  for(const k of Object.keys(totals))totals[k]+=k==='kills'?sample.kills[0]+sample.kills[1]:sample[k]
  console.log(JSON.stringify(sample))
}
console.log(JSON.stringify(totals))
if(totals.ends!==totals.total||totals.stalled||totals.unsafe||totals.rear)process.exitCode=1
