import {subwayRoute} from '../src/concourse.js'
import {hhbRoute} from '../src/hhb.js'
import {bayRoutes,teachingStart} from '../src/bay-plan.js'

export const campusWalk=[
  [-10,80],[-10,43,11.63],[-10,38],[-12,34],[-12,32,12.3],[-12,23,12.29],
  [10,23,12.29],[19,24,12.29],[21.87,24.93,12.29],[32,25,12.29],[32,29.35,12.3],[32,30.7,11.69],
  [32,32.31,11.69],[37.68,32.31,11.69],[38.65,32.31,12.22],[40.66,32.31,12.22],[40.66,31.81,12.22],
  [40.63,26.3,8.8],[40.63,24.71,8.8],[44.2,24.71,8.8],[50.8,21.5,8.8],[51,16,8.8],[55,15,8.8],
  [58,12,8.8],[60,9,8.8],[66,1.8,8.8],[72.8,1.8,12.2],[74,2,12.2],[74,23.7,12.2],[74,26.5,10.72],[74,34,10.72],
  [82.25,42.25,10.72],[89,42.5,10.84],[102,42.5,11.54],[112,42,11.54],[126,39,11.3],
  [136,37,11.12],[145,34.25,10.73],[159.5,28,10.1],[165,28.05,9.86],[167.5,27.65,9.8]
]

const c=Math.cos(.27053),s=Math.sin(.27053),dt=1/120
const worldPoint=([u,v,h=11.31])=>[c*u-s*v,h,s*u+c*v]
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a))
const clamp=(x,limit)=>Math.max(-limit,Math.min(limit,x))
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

function pathFrom(feet){
  const route=[],looks=[],campus=campusWalk.map(worldPoint)
  const focus=new Map([
    [campus[11],[0,5,.435,-.159]],
    [subwayRoute[2],[-1.25,4.3,-.355,.009]],
    [subwayRoute[5],[-25,10,-.284,.019]],
    [subwayRoute[7],[-39,9,-.381,.025]],
    [hhbRoute[1],[11,15,-.557,.045]],
    [hhbRoute[8],[9,17,.433,.039]],
    [hhbRoute[14],[-8,17,.37,.025]],
    [hhbRoute[29],[-31,11,.674,-.029]],
    [bayRoutes.HHB106[2],[-9.72,7.43,-.361,.059]],
    [bayRoutes.HHB106.at(-3),[-3.48,4.74,-.091,.117]],
    [teachingStart,[0,6.9,.635,-.059]]
  ])
  let x=feet.x,y=feet.y,z=feet.z,heading=-.421,length=0
  function append(stage,points){
    for(const point of points){
      const [u,h,v]=point
      const span=Math.hypot(u-x,v-z)
      if(span<.01)continue
      const metres=Math.hypot(span,h-y)
      heading+=shortest(Math.atan2(x-u,z-v)-heading)
      const slope=Math.atan2(h-y,span)
      route.push({stage,x:u,y:h,z:v,heading,pitch:-.058+clamp(.69*slope,.296),at:length,span,metres})
      x=u;y=h;z=v
      length+=metres
      if(focus.has(point)){
        const [offset,width,yaw,pitch]=focus.get(point)
        looks.push({centre:length+offset,width,yaw,pitch})
      }
    }
  }
  const hall=hhbRoute.reduce((best,[u],i)=>u>hhbRoute[best][0]?i:best,0)
  append('campus',campus)
  append('station',subwayRoute.slice(0,-1))
  append('bridge',hhbRoute.slice(0,hall+1))
  append('halls',hhbRoute.slice(hall+1))
  append('hhb',bayRoutes.HHB106.slice(0,-3))
  append('106',[...bayRoutes.HHB106.slice(-3),teachingStart])
  return {route,length,looks}
}

export function createBayTour(world,feet,player){
  const {route,length,looks}=pathFrom(feet)
  const state={yaw:-.421,pitch:.347,stage:'campus',distance:length,done:false,failed:false}
  let drive=state.yaw,index=0,tick=0,stall=0,air=0,nearest=Infinity
  let stop=0,fromYaw,fromPitch,yawRate=0,pitchRate=0
  function finish(failed=false){
    if(state.done)return {...state}
    player.release()
    state.failed=failed
    state.done=true
    return {...state}
  }
  function view(progress){
    let i=Math.min(index,route.length-1)
    while(i>0&&route[i].at>progress-2.48)i--
    let yaw=route[i].heading,pitch=route[i].pitch
    for(i++;i<route.length&&route[i].at<progress+4.72;i++){
      const change=route[i],last=route[i-1]
      const blend=smooth((progress+4.72-change.at)/7.2)
      yaw+=blend*(change.heading-last.heading)
      pitch+=blend*(change.pitch-last.pitch)
    }
    for(const focus of looks){
      const blend=smooth(1-Math.abs(progress-focus.centre)/focus.width)
      yaw+=focus.yaw*blend
      pitch+=focus.pitch*blend
    }
    pitch=.347+(pitch-.347)*smooth(tick/151)
    yawRate=clamp(yawRate+dt*clamp(196*shortest(yaw-state.yaw)-28*yawRate,7.6),1.7)
    pitchRate=clamp(pitchRate+dt*clamp(196*(pitch-state.pitch)-28*pitchRate,3.6),.565)
    state.yaw+=yawRate*dt
    state.pitch+=pitchRate*dt
  }
  function arrive(){
    if(!stop){
      player.release()
      state.distance=0
    }
    world.step(feet,player,dt,drive)
    if(++stop<=30){
      view(length)
      fromYaw=state.yaw
      fromPitch=state.pitch
      return {...state}
    }
    const turn=smooth((stop-30)/215)
    state.yaw=fromYaw+shortest(teachingStart[3]-fromYaw)*turn
    state.pitch=fromPitch+(teachingStart[4]-fromPitch)*turn
    return turn===1?finish():{...state}
  }
  function step(){
    if(state.done)return {...state}
    tick++
    while(index<route.length){
      const target=route[index]
      const dx=feet.x-target.x,dz=feet.z-target.z,gap=Math.hypot(dx,dz)
      if(gap<.19){
        if(Math.abs(feet.y-target.y)>.53)return finish(true)
        index++
        nearest=Infinity
        stall=0
        continue
      }
      if(!Number.isFinite(gap+feet.y)||player.flying||air>48||stall>135)return finish(true)
      if(gap<nearest-.04){nearest=gap;stall=0}
      else stall++
      const delta=shortest(Math.atan2(dx,dz)-drive)
      drive+=clamp(delta,.091)
      const now=tick*dt*1000
      if(Math.abs(delta)>.67)player.lift('KeyW')
      else if(now-player.lastForward>=280)player.press('KeyW',now)
      world.step(feet,player,dt,drive)
      air=player.grounded?0:air+1
      const progress=target.at+target.metres*Math.max(0,1-gap/target.span)
      state.distance=Math.min(state.distance,length-progress)
      state.stage=target.stage
      view(length-state.distance)
      return {...state}
    }
    return arrive()
  }
  return {step,cancel:()=>finish(),get state(){return {...state}}}
}
