import assert from 'node:assert/strict'
import {createGame} from '../src/battle.js'
import {levels} from '../src/squad.js'
import {clamp} from '../src/arena.js'
import {angular} from '../src/ordnance.js'
import {validGround} from '../src/terrain.js'
import {dropRules} from '../src/drop.js'
import {validPlace} from '../src/storeys.js'
import {captureRoyale,restoreRoyale} from '../src/royale-save.js'
import {matchFrame,readFrame} from '../src/match-wire.js'

const [runs='1',start='8921',difficulty='normal',match='all',style='auto',budget='5400',population='200']=process.argv.slice(2)
const repeat=Number(runs),first=Number(start),players=Number(population),maxTicks=Number(budget)*120
assert.ok(Number.isSafeInteger(maxTicks)&&maxTicks>0)
assert.ok(Number.isSafeInteger(repeat)&&repeat>0&&Number.isSafeInteger(first)&&first>0&&first+repeat<=2**32)
function select(key,options){
  if(key==='all')return options
  assert.ok(options.includes(key),'Expected one of '+options.join(', '))
  return [key]
}
const modes=select(match,['royale','squad']),choices=select(difficulty,levels),styles=select(style,['auto','idle','walk'])
const samples=[15,30,dropRules.duration,60,90,120,180,240,360,480,600,900,1200,1800,2400,3600]
const round=v=>Math.round(v*100)/100
const mean=values=>values.length?round(values.reduce((a,v)=>a+v,0)/values.length):null
function walk(g){
  const a=g.hero,p=a.position
  if(!a.alive)return {}
  if(a.drop&&a.drop.stage!=='landed')return {jump:g.ticks===528}
  const [x,z]=g.arena.starts[Math.floor(g.time/20)%g.arena.starts.length]
  const yaw=Math.atan2(p.x-x,p.z-z)+.7*Math.cos(g.time*.63)+(g.time%11>8?Math.PI:0)
  a.yaw+=clamp(angular(yaw-a.yaw),-.04,.04)
  const n=g.ticks
  return {x:Math.floor(n/457)%3-1,z:-1,jump:n%151===0,crouch:n%701<80,boost:n%360>195,fire:n%360<130}
}
function verify(g,summary,label){
  const save=captureRoyale(g)
  assert.ok(save,label())
  const text=JSON.stringify(save)
  summary.snapshots++
  summary.maxBytes=Math.max(summary.maxBytes,Buffer.byteLength(text))
  const copy=restoreRoyale(JSON.parse(text))
  assert.equal(JSON.stringify(captureRoyale(copy)),text,label())
  return copy
}
function simulate(summary,seed){
  const {mode,level,play}=summary
  const g=createGame({mode,level,players},seed)
  g.auto=play==='auto'
  const label=()=>JSON.stringify({mode,level,play,seed,ticks:g.ticks,teams:g.teams,alive:g.alive})
  const dropped=new Set(),startTeams=Math.ceil(players/g.squadSize)
  assert.equal(g.alive,players)
  assert.equal(g.teams,startTeams)
  assert.ok(g.actors.every(a=>a.drop.stage==='plane'))
  const record={seed,firstShot:null,firstKill:null,finalFour:null,finalTwo:null,checkpoints:{}}
  const positions=g.actors.map(a=>({place:0,change:null,anchor:a.position.clone(),still:0}))
  let copy=null,until=0,lastKill=0
  while(g.phase!=='end'&&g.ticks<maxTicks){
    if(copy)copy.step(play==='walk'?walk(copy):{})
    g.step(play==='walk'?walk(g):{})
    if(copy){
      if(copy.ticks===until||g.phase==='end'){
        assert.deepEqual(copy.zone,g.zone,label())
        assert.equal(copy.seed,g.seed,label())
        assert.equal(JSON.stringify(copy.actors),JSON.stringify(g.actors),label())
        assert.equal(copy.phase,g.phase,label())
        copy=null
      }else if(copy.events.length)copy.drain()
    }
    if(mode==='squad'&&(g.ticks%1800===0||g.phase==='end')){
      const wire=matchFrame(g,g.events),frame=readFrame(wire,mode,1+summary.frames%3,players)
      assert.ok(frame,label())
      assert.equal(frame.state.alive,g.alive)
      assert.equal(frame.state.teams,g.teams)
      summary.frames++
      summary.maxFrame=Math.max(summary.maxFrame,wire.byteLength)
    }
    if(g.events.length)for(const e of g.drain()){
      if(e.kind!=='kill'&&e.kind!=='out')continue
      const fall=e.kind==='out',victim=fall?e.id:e.target
      assert.ok(!g.actors[victim].alive&&!dropped.has(victim),label())
      dropped.add(victim)
      if(fall)summary.environment++
      else{
        summary.kills++
        record.firstKill??=round(g.time)
      }
      const minute=Math.floor(g.time/60)
      summary.eliminations[minute]=(summary.eliminations[minute]||0)+1
      if(lastKill>0)summary.maxQuiet=Math.max(summary.maxQuiet,round(g.time-lastKill))
      lastKill=g.time
    }
    if(g.alive!==players-dropped.size)assert.fail(label())
    if(record.firstShot===null&&g.ticks%12===0&&g.actors.some(a=>a.fired))record.firstShot=round(g.time)
    if(g.teams<=4)record.finalFour??=round(g.time)
    if(g.teams<=2)record.finalTwo??=round(g.time)
    if(g.ticks%120!==0)continue
    assert.ok(g.zone.r>=0&&g.zone.r>=g.zone.next.r&&g.zone.seconds>=0,label())
    assert.ok(g.zone.r<=(record.radius??Infinity),label())
    record.radius=g.zone.r
    assert.equal(g.remaining,0)
    let indoors=0,roofs=0
    const teams=new Set()
    for(const a of g.actors){
      if(!a.alive)continue
      teams.add(a.team)
      if(a.drop&&a.drop.stage!=='landed')continue
      const p=a.position,b=positions[a.id]
      if(a.place){
        if(!validPlace(g.arena,a))assert.fail(label()+' invalid building position '+a.id)
        if(a.inside)indoors++
        else roofs++
      }else if(!validGround(g.arena,a))assert.fail(label()+' invalid outdoor position '+a.id)
      if(a.place!==b.place){
        if(b.place)summary.exits++
        if(a.place)summary.entries++
        if(b.change!==null&&g.time-b.change<6)summary.quickReturns++
        b.change=g.time;b.place=a.place
      }
      if(a.speed>1&&a.bot.focus<0&&p.distanceToSquared(b.anchor)<.25){
        summary.maxBlockedSeconds=Math.max(summary.maxBlockedSeconds,++b.still)
      }else{
        b.still=0;b.anchor.copy(p)
      }
    }
    assert.equal(g.teams,teams.size,label())
    if(samples.includes(g.time))record.checkpoints[g.time]={alive:g.alive,teams:g.teams,indoors,roofs}
    if(g.phase==='live'&&(g.time===10||g.time===30||g.time%90===0)){
      copy=verify(g,summary,label)
      until=g.ticks+120
    }
  }
  assert.equal(g.phase,'end','Simulation exceeded its QA budget '+label())
  const alive=g.actors.filter(a=>a.alive)
  const won=alive.some(a=>a.team===0)
  assert.equal(alive.length,g.alive)
  assert.equal(g.winner,Number(!won))
  assert.equal(g.reason,won?'survived':'eliminated')
  assert.ok(g.placement>=1&&g.placement<=startTeams)
  if(g.auto||won){
    assert.equal(g.teams,1)
    assert.ok(g.alive>=1&&g.alive<=g.squadSize)
  }
  if(!g.auto)assert.equal(g.placement,won?1:g.teams+1)
  summary.shots+=g.actors.reduce((n,a)=>n+a.fired,0)
  summary.wins+=Number(won)
  return {...record,seconds:round(g.time),rank:g.placement}
}
for(const mode of modes)for(const level of choices)for(const play of styles){
  const summary={mode,level,play,players,firstSeed:first,games:repeat,wins:0,shots:0,kills:0,environment:0,maxQuiet:0,snapshots:0,maxBytes:0,
    frames:0,maxFrame:0,entries:0,exits:0,quickReturns:0,maxBlockedSeconds:0,eliminations:{}}
  const records=Array.from({length:repeat},(_,i)=>simulate(summary,first+i))
  for(const k of ['firstShot','firstKill','finalFour','finalTwo','seconds','rank'])summary[k]=mean(records.map(x=>x[k]).filter(x=>x!==null))
  summary.averageMinutes=mean(records.map(x=>x.seconds/60))
  summary.durations=records.map(x=>x.seconds)
  summary.timeline={}
  for(const t of samples){
    const at=records.map(x=>x.checkpoints[t]).filter(Boolean)
    if(!at.length)continue
    summary.timeline[t]={games:at.length}
    for(const key of ['alive','teams','indoors','roofs'])summary.timeline[t][key]=mean(at.map(x=>x[key]))
  }
  console.log(JSON.stringify(summary))
}
