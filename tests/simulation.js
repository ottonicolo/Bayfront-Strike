import {createGame,rules} from '../src/battle.js'
import {arenas} from '../src/arena.js'
import {levels} from '../src/squad.js'
import {near,angular} from '../src/ordnance.js'
import {validPlace} from '../src/storeys.js'
import {matchFrame,readFrame} from '../src/match-wire.js'

const [repeat='2',difficulty='all',match='all',style='natural',seed='59941']=process.argv.slice(2)
const runs=Number(repeat),first=Number(seed)
if(!Number.isSafeInteger(runs)||runs<1||!Number.isSafeInteger(first))throw Error('Expected a positive run count and integer seed')
function select(name,options){
  if(name==='all')return options
  if(!options.includes(name))throw Error('Expected one of '+options.join(', '))
  return [name]
}
const choices=select(difficulty,levels),modes=select(match,['campaign','coop'])
if(!['natural','skip','idle'].includes(style))throw Error('Expected natural, skip or idle')
const clock=rules.relay
const budget=120*clock.rounds*(clock.buy+clock.time+clock.upload+clock.interval)
const input={ready:style==='skip'}
const empty={total:0,ends:0,stalled:0,rounds:0,kills:0,links:0,cuts:0,uploads:0,held:0,spawns:0,unsafe:0,overlaps:0,rear:0,wireFailures:0}
const totals={...empty}
const round=n=>Math.round(n*100)/100
const mean=series=>round(series.reduce((a,b)=>a+b,0)/Math.max(1,series.length))
const fraction=(n,d)=>round(100*n/Math.max(1,d))

function deployment(g,sample){
  for(const a of g.actors){
    sample.spawns++
    if(!g.arena.safe(a.position.x,a.position.z,.36))sample.unsafe++
    for(const b of g.actors){
      if(a.id>=b.id)continue
      if(near(a.position,b.position)<(a.team===b.team?.8:6))sample.overlaps++
    }
  }
}
function observe(g,sample,focus){
  for(const a of g.actors){
    if(!a.alive)continue
    if(g.ticks%120===0){
      const valid=a.place?validPlace(g.arena,a):g.arena.fits(a.position.x,a.position.z)
      if(!valid)sample.unsafe++
    }
    if(a.bot.focus===focus[a.id])continue
    focus[a.id]=a.bot.focus
    const target=g.actors[a.bot.focus]
    if(!target?.alive)continue
    const bearing=Math.atan2(a.position.x-target.position.x,a.position.z-target.position.z)
    if(Math.abs(angular(bearing-a.yaw))>Math.PI/2&&target.fire>.52&&target.speed<1)sample.rear++
  }
}

for(const mode of modes)for(const level of choices){
  const sample={mode,level,style,...empty,roundWins:0,wins:0,draws:0,attackWins:0,shots:[0,0],hits:[0,0],wireChecks:0}
  const durations=[],play=[],contact=[],outcomes=[]
  for(const [index,arena] of arenas.entries())for(let n=0;n<runs;n++){
    const g=createGame({arena,mode,level},(first+n*71+index*2129)>>>0)
    g.auto=style!=='idle'
    sample.total++
    const focus=new Int16Array(10).fill(-1)
    let ticks=0,number=0,seen=false
    while(g.phase!=='end'&&g.ticks<budget){
      if(g.round!==number){
        number=g.round;ticks=0;seen=false
        focus.fill(-1)
        deployment(g,sample)
      }
      if(g.phase==='live')ticks++
      g.step(input)
      if(g.phase==='live')observe(g,sample,focus)
      if(mode==='coop'&&(!(g.ticks%1800)||g.phase==='end')){
        sample.wireChecks++
        if(!readFrame(matchFrame(g,g.events),mode,1+g.round%3))sample.wireFailures++
      }
      if(!g.events.length)continue
      for(const e of g.drain()){
        if(e.kind==='result'){
          sample.rounds++
          play.push(ticks/120)
          if(e.winner===0)sample.roundWins++
          if(g.attack===e.winner)sample.attackWins++
          if(e.reason==='cut')sample.cuts++
          if(e.reason==='uploaded')sample.uploads++
          if(e.reason==='held')sample.held++
        }else if(e.kind==='link')sample.links++
        else if(e.kind==='kill')sample.kills++
        else if(e.kind==='shot'){
          const team=g.actors[e.id].team
          if(!seen){contact.push(ticks/120);seen=true}
          sample.shots[team]++
          if(e.target>=0)sample.hits[team]++
        }
      }
    }
    if(g.phase==='end')sample.ends++
    else sample.stalled++
    if(g.winner===0)sample.wins++
    if(g.winner===2)sample.draws++
    durations.push(g.time/60)
    outcomes.push(g.score.join(':'))
  }
  for(const k of Object.keys(totals))totals[k]+=sample[k]
  console.log(JSON.stringify({...sample,roundWinPercent:fraction(sample.roundWins,sample.rounds),
    averageRounds:round(sample.rounds/sample.total),averageMinutes:mean(durations),liveSeconds:mean(play),
    firstShotSeconds:mean(contact),scores:outcomes}))
}
console.log(JSON.stringify(totals))
if(totals.ends!==totals.total||totals.stalled||totals.unsafe||totals.overlaps||totals.rear||totals.wireFailures)process.exitCode=1
