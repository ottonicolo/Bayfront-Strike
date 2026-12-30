import {EyeCheck,checkLandings} from './eye-check.js'
import {Vector3} from 'three'
import {routes} from './routes-layout.js'
import {Motion} from '../src/motion.js'

const c=Math.cos(.27053),s=Math.sin(.27053)
const fixed=x=>Number(x.toFixed(3))
const local=p=>[c*p.x+s*p.z,c*p.z-s*p.x,p.y].map(fixed)
const point=([u,v,h=11.31])=>new Vector3(u*c-v*s,h,u*s+v*c)
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const dt=1/120

export function walk(world,itinerary,fast=false,trace=false,surfaces){
  const feet=new Vector3(-39,20,90)
  const y0=world.floor(feet)
  if(y0===undefined||Math.abs(y0-11.638)>.12)return {issue:'spawn',floor:y0}
  feet.y=y0+.015
  const actor=new Motion(),origin=feet.clone(),points=[origin,...itinerary.map(point)]
  const eyes=new EyeCheck(world,feet),delta=new Vector3(),prev=new Vector3()
  let yaw=-.421,frames=0,length=0,offGround=0,airborne=0,stop=0,raw=0
  const steps=[],turnarounds=[]
  let issue
  for(const returning of [false,true]){
    if(returning)points.reverse()
    if(fast)actor.press('ControlLeft',frames*dt*1000)
    for(let j=1;j<points.length;j++){
      const target=points[j],prior=points[j-1]
      delta.copy(target).sub(prior).setY(0)
      const span=delta.length()
      const budget=(span+3)*120/(fast?5.62:4.32)+60
      let count=0,nearest=dist(feet,target),worst=0
      for(;count<budget;count++){
        const gap=dist(feet,target)
        if(gap<.19)break
        const aim=Math.atan2(feet.x-target.x,feet.z-target.z)
        const angle=Math.atan2(Math.sin(aim-yaw),Math.cos(aim-yaw))
        yaw+=Math.max(-.091,Math.min(.091,angle))
        if(Math.abs(angle)>.67)actor.lift('KeyW')
        else if(fast||frames*dt*1000-actor.lastForward>=280)actor.press('KeyW',frames*dt*1000)
        prev.copy(feet)
        world.step(feet,actor,dt,yaw)
        length+=dist(feet,prev)
        frames++
        if(trace&&frames%12===0)steps.push([...local(feet),fixed(yaw)])
        const progress=Math.min(1,Math.max(0,1-gap/Math.max(span,.001)))
        const expect=prior.y+(target.y-prior.y)*progress
        worst=Math.max(worst,Math.abs(feet.y-expect))
        if(gap<nearest-.05){stop=0;nearest=gap}
        else stop++
        offGround=actor.grounded?0:offGround+1
        airborne=Math.max(airborne,offGround)
        raw=Math.max(raw,Math.abs(feet.y-prev.y))
        if(!Number.isFinite(feet.lengthSq())||actor.flying||worst>1.05||stop>90||offGround>33){
          issue=stop>90?'stuck':offGround>33?'fall':'wrong floor'
          break
        }
        eyes.inspect(feet,actor)
        const hit=surfaces?.cross(prev,feet,eyes.path)
        if(hit)return {issue:'visual obstruction',at:local(hit.point),object:hit.object,level:hit.level,returning,j,frames,length:fixed(length)}
        if(eyes.hit){issue='camera clearance';break}
      }
      stop=0
      if(!issue&&(count>=budget||Math.abs(target.y-feet.y)>.42))issue=count>=budget?'timeout':'wrong height'
      if(issue)return {issue,hit:eyes.hit,returning,j,at:local(feet),target:local(target),start:local(prior),length:fixed(length),frames,steps}
    }
    actor.release()
    for(let j=0;j<36;j++){world.step(feet,actor,dt,yaw);eyes.inspect(feet,actor);frames++}
    if(eyes.hit)return {issue:'turnaround clearance',hit:eyes.hit,frames,steps}
    turnarounds.push(local(feet))
  }
  return {frames,change:fixed(eyes.abrupt),length:fixed(length),bump:fixed(eyes.peak),raw:fixed(raw),airborne,turnarounds,steps}
}

function checkClosure(world,from,to,fast,flying=false){
  const feet=point(from),actor=new Motion()
  const y0=world.floor(feet.clone().setY(from[2]+.26),.52)
  if(!Number.isFinite(y0))return {issue:'missing floor',from}
  feet.y=y0+.015
  const eyes=new EyeCheck(world,feet)
  actor.flying=flying
  actor.press('KeyW',0)
  if(fast)actor.press('ControlLeft',0)
  const dest=point(to),yaw=Math.atan2(feet.x-dest.x,feet.z-dest.z)
  for(let frame=0;frame<145;frame++){
    world.step(feet,actor,dt,yaw)
    eyes.inspect(feet,actor)
  }
  const pos=local(feet)
  if((flying?!actor.flying:!actor.grounded)||dist(feet,dest)>.43||pos[0]>=to[0]+.03)return {issue:'library barrier',from,at:pos,target:to,flying}
  const behind=feet.clone()
  for(let frame=0;frame<55;frame++){
    world.step(feet,actor,dt,yaw+Math.PI)
    eyes.inspect(feet,actor)
  }
  if(dist(feet,behind)<1.1)return {issue:'cannot back away',from,at:local(feet),flying}
  if(eyes.hit)return {issue:'glass clearance',from,hit:eyes.hit,flying}
}

export function checkRoutes(world,surfaces){
  const {failed,checked}=checkLandings(world),passed=[],anchors=new Map()
  let distance=0,change=0,frames=0,bump=0,vertical=0,flight=0,barriers=0,panes=0
  for(const fast of [false,true]){
    for(const [route,path] of Object.entries(routes)){
      const result=walk(world,path,fast,fast&&!!surfaces,surfaces)
      if(fast&&surfaces&&!result.issue){
        for(const step of result.steps){
          const [u,v,h]=step
          const key=[Math.floor(u),Math.floor(v),Math.floor(h*2)].join()
          if(!anchors.has(key))anchors.set(key,{route,start:point(step)})
        }
      }
      delete result.steps
      const info={route,fast,length:result.length}
      if(!result.issue&&(result.bump>.075||result.change>.05||result.raw>.36||result.airborne>22))result.issue='uneven surface'
      if(result.issue){
        failed.push({...info,...result})
        continue
      }
      passed.push(info)
      frames+=result.frames
      change=Math.max(change,result.change)
      distance+=result.length
      bump=Math.max(bump,result.bump)
      vertical=Math.max(vertical,result.raw)
      flight=Math.max(flight,result.airborne)
    }
    for(const v of [52.48,53.50,54.52,57.60,58.62,59.64]){
      for(const flying of [false,true]){
        const error=checkClosure(world,[17.91,v,11.31],[19.81,v,11.35],fast,flying)
        if(error)failed.push({...error,fast})
        else panes++
      }
    }
    for(const [from,to] of [
      [[17.91,59,11.31],[19.81,59,11.35]],
      [[22,56.06,11.35],[24.31,56.06,11.35]]
    ]){
      const error=checkClosure(world,from,to,fast)
      if(error)failed.push({...error,fast})
      else barriers++
    }
  }
  const {failed:sideErrors,...coverage}=surfaces?.probe(world,anchors)??{failed:[]}
  const {failed:stationErrors,...station}=surfaces?.station(world)??{failed:[]}
  const {failed:facadeErrors,...facades}=surfaces?.facades(world)??{failed:[]}
  failed.push(...sideErrors,...stationErrors,...facadeErrors)
  return {...coverage,...station,...facades,roundTrips:passed.length,visualFaces:surfaces?.faces,landings:checked,change,barriers,panes,meters:fixed(distance),frames,bump,vertical,airborneFrames:flight,failed,passed}
}
