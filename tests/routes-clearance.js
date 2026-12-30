import {Box3,Line3,Vector3} from 'three'
import {Motion} from '../src/motion.js'

export function cameraGauge(world,visible){
  const box=new Box3(),lens=new Line3()
  let radius,margin,clearance=Infinity,minimum=Infinity
  const checks={
    intersectsBounds:b=>box.intersectsBox(b),
    intersectsTriangle:t=>{
      const gap=t.closestPointToSegment(lens)
      clearance=Math.min(clearance,gap)
      margin=Math.min(margin,gap-radius)
    }
  }
  return {
    start(feet,actor){
      lens.end.copy(feet).y+=actor.viewHeight()
    },
    measure(feet,actor){
      lens.start.copy(lens.end)
      lens.end.copy(feet).y+=actor.viewHeight()
      radius=world.nearRadius(lens.start,lens.end)
      margin=Infinity
      box.makeEmpty().expandByPoint(lens.start).expandByPoint(lens.end).expandByScalar(.42)
      world.bvh.shapecast(checks)
      visible.shapecast(checks)
      minimum=Math.min(minimum,margin)
      return margin
    },
    get clearance(){return +clearance.toFixed(5)},
    get margin(){return +minimum.toFixed(5)}
  }
}

const approaches=[
  ['Podium sleeve',22.189,24.646,12.289,22.071,24.22],
  ['F glazing',-19.933,112.136,11.301,-25.038,110.816],
  ['H frame',-79.954,81.216,11.418,-79.417,79.139],
  ['H menu',-79.956,82.34,11.418,-77.056,81.536],
  ['J core',-27.977,59.923,11.31,-31.395,63.401],
  ['VS letters',-84.076,1.269,11.31,-86.759,-1.368],
  ['P post',141.459,35.336,10.896,144.341,36.081],
  ['W frontage',28.67,-168.072,12.171,34.377,-166.596],
  ['X terrace',-7.999,-146.592,14.514,-8.988,-142.769],
  ['X mullion',-22.062,-164.013,19.095,-19.499,-166.621]
]
const c=Math.cos(.27053),s=Math.sin(.27053)
const point=(u,v,h)=>new Vector3(u*c-v*s,h,u*s+v*c)

function checkColumn(world,gauge,failed){
  const center=point(21.873,24.153,12.29),west=point(19,24,12.29),east=point(32,25,12.29)
  let count=0
  for(const [start,target] of [[east,west],[west,east]]){
    for(const fast of [false,true])for(const key of ['KeyA','KeyD','KeyS']){
      const actor=new Motion(),feet=start.clone()
      actor.grounded=true
      actor.press('KeyW',0)
      if(fast)actor.press('ControlLeft',0)
      gauge.start(feet,actor)
      let margin=Infinity
      function advance(yaw){
        world.step(feet,actor,1/120,yaw)
        margin=Math.min(margin,gauge.measure(feet,actor))
      }
      const face=p=>Math.atan2(feet.x-p.x,feet.z-p.z)
      for(let i=0;i<350&&feet.distanceTo(center)>.523;i++)advance(face(target))
      for(let i=0;i<24;i++)advance(face(center))
      const origin=feet.clone(),distance=feet.distanceTo(center),yaw=face(center)
      actor.lift('KeyW')
      actor.press(key,3000)
      for(let i=0;i<25;i++)advance(yaw)
      const angle=yaw+(key==='KeyS'?Math.PI:key==='KeyA'?Math.PI*.5:-Math.PI*.5)
      const movement=feet.clone().sub(origin).dot(new Vector3(-Math.sin(angle),0,-Math.cos(angle)))
      if(distance<.48||distance>.518||movement<.52||feet.distanceTo(center)<.65||margin<0||Math.abs(feet.y-12.29)>.05){
        failed.push({issue:'column release',start,key,fast,distance,movement,margin,feet})
      }
      count++
    }
  }
  return count
}

export function checkClearance(world,visible){
  const gauge=cameraGauge(world,visible),failed=[]
  for(const [object,u,v,h,toU,toV] of approaches){
    const feet=point(u,v,h),target=point(toU,toV,h)
    const yaw=Math.atan2(feet.x-target.x,feet.z-target.z)
    const count=40+feet.distanceTo(target)*32,actor=new Motion()
    actor.grounded=true
    actor.press('KeyW',0)
    gauge.start(feet,actor)
    for(let i=0;i<count;i++){
      world.step(feet,actor,1/120,yaw)
      const margin=gauge.measure(feet,actor)
      if(margin<0||Math.abs(feet.y-h)>.42){
        failed.push({issue:'face clearance',object,margin,frame:i,feet})
        break
      }
    }
  }
  const columnReleases=checkColumn(world,gauge,failed)
  return {failed,columnReleases,facadeApproaches:approaches.length,facadeClearance:gauge.clearance,facadeMargin:gauge.margin}
}
