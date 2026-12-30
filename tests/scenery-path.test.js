import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Motion} from '../src/motion.js'
import {campusWalk,createBayTour} from './scenery-path.js'
import {subwayRoute} from '../src/concourse.js'
import {hhbRoute} from '../src/hhb.js'
import {bayRoutes,teachingStart} from '../src/bay-plan.js'
import {routes} from './routes-layout.js'

const spawn=()=>new Vector3(-39,11.653,90)
const c=Math.cos(.27053),s=Math.sin(.27053)
const point=([u,v,h=11.31])=>[u*c-v*s,h,u*s+v*c]

function walkway(){
  const path=[spawn().toArray(),...campusWalk.map(point),...subwayRoute,...hhbRoute.slice(1),...bayRoutes.HHB106,teachingStart]
  let i=1
  return {
    step(feet,player,dt,yaw){
      assert.equal(dt,1/120)
      player.update(dt,yaw)
      feet.x+=player.vx*dt
      feet.z+=player.vz*dt
      player.vy=0
      player.grounded=true
      const [x,h,z]=path[i]
      const [u,y,v]=path[i-1]
      const gap=Math.hypot(x-feet.x,z-feet.z)
      feet.y=h+(y-h)*Math.min(1,gap/Math.hypot(x-u,z-v))
      if(gap<.19&&i+1<path.length)i++
    }
  }
}

test('Walk via P follows the shared route without sprinting and turns to the HHB 106 lectern',()=>{
  assert.deepEqual(campusWalk,routes.stationViaP)
  assert.equal(campusWalk.length,41)
  const feet=spawn(),player=new Motion(),tour=createBayTour(walkway(),feet,player)
  const stages=[]
  let prev=tour.state,rate=0,late=0,turn=0,peakUp=0,peakDown=0
  assert.ok(prev.distance>1250&&prev.distance<1290)
  for(let i=0;i<38000&&!prev.done;i++){
    const snap=tour.step()
    if(stages.at(-1)!==snap.stage)stages.push(snap.stage)
    assert.equal(snap.failed,false)
    assert.ok(Number.isFinite(snap.distance+snap.yaw+snap.pitch))
    assert.ok(snap.distance>=0&&snap.distance<=prev.distance)
    assert.ok(Math.hypot(player.vx,player.vz)<=4.321&&!player.flying&&!player.sprint)
    const next=(snap.yaw-prev.yaw)*120
    assert.ok(Math.abs(next)<1.71)
    assert.ok(Math.abs(next-rate)*120<8)
    assert.ok(Math.abs(snap.pitch-prev.pitch)*120<.571)
    if(i>200){
      peakUp=Math.max(peakUp,snap.pitch)
      peakDown=Math.min(peakDown,snap.pitch)
    }
    if(!snap.distance){
      late++
      turn+=snap.yaw-prev.yaw
      assert.equal(player.keys.size,0)
    }
    prev=snap
    rate=next
  }
  assert.deepEqual(stages,['campus','station','bridge','halls','hhb','106'])
  assert.ok(prev.done&&!prev.failed&&prev.distance===0)
  assert.ok(peakUp>.14&&peakDown<-.21)
  assert.ok(late>=210&&turn>.8&&turn<1.6)
  assert.ok(feet.distanceTo(new Vector3(...teachingStart))<.04)
  assert.ok(Math.abs(prev.yaw-teachingStart[3])<.001&&Math.abs(prev.pitch-teachingStart[4])<.001)
  assert.deepEqual(tour.step(),prev)
})

test('A blocked path returns control with a failure and keeps the remaining distance',()=>{
  const feet=spawn(),player=new Motion()
  const tour=createBayTour({step(){player.grounded=true}},feet,player)
  let snap=tour.state
  for(let i=0;i<200&&!snap.done;i++)snap=tour.step()
  assert.ok(snap.done&&snap.failed&&snap.distance>1200)
  assert.equal(player.keys.size,0)
  assert.deepEqual(feet,spawn())
})

test('Cancelling releases forward input and hands the view back in place',()=>{
  const feet=spawn(),player=new Motion(),tour=createBayTour(walkway(),feet,player)
  for(let i=0;i<100;i++)tour.step()
  assert.ok(player.keys.has('KeyW'))
  const at=feet.clone(),view=tour.state
  tour.cancel()
  assert.equal(player.keys.size,0)
  player.press('KeyD',1000)
  assert.deepEqual(tour.step(),{...view,done:true})
  assert.deepEqual(feet,at)
  assert.ok(player.keys.has('KeyD'))
})
