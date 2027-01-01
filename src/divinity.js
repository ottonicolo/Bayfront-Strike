import {validDivinity} from './species.js'
export {divinities,validDivinity} from './species.js'

export const powers=Object.freeze({
  GPT:Object.freeze({cooldown:3,duration:1.2,range:260,radius:.1,interval:.1,damage:60}),
  Gemini:Object.freeze({cooldown:3,duration:.48,range:160,radius:6,speed:85,damage:760,splash:315}),
  Claude:Object.freeze({cooldown:3,duration:.65,range:95,radius:8,inner:5.5,damage:680,splash:175})
})
export const maxHealth=a=>validDivinity(a?.divinity)?2000:100
export const flightLimit=145
export const flightSpeed=17
export const liftSpeed=12
export const doubleJump=.32

export function flightTaps(){
  let previous=-Infinity,first=false,second=false
  function reset(){
    previous=-Infinity
    first=second=false
  }
  function press(now=performance.now()){
    if(second)return
    if(now>=previous&&now-previous<=doubleJump*1000){
      second=true
      previous=-Infinity
    }else{
      first=true
      previous=now
    }
  }
  function take(){
    if(first){first=false;return 1}
    if(second){second=false;return 2}
    return 0
  }
  return {press,take,reset}
}

export function grantDivinity(a,name){
  if(!validDivinity(name))return
  a.divinity=name
  a.hp=maxHealth(a)
  a.shield=a.cooldown=a.channel=a.jumpWindow=a.reload=a.punch=a.sway=a.bloom=0
  a.flying=false
  a.meteor=null
  a.draw=1
}

export function endFlight(a){
  a.flying=false
  a.jumpWindow=a.channel=0
}

export function divineTimers(a,dt){
  a.cooldown=a.cooldown<=dt+1e-8?0:a.cooldown-dt
  a.channel=a.channel<=dt+1e-8?0:a.channel-dt
  a.jumpWindow=Math.max(0,a.jumpWindow-dt)
}

export function toggleFlight(a,input,using){
  if(!using&&input.jump){
    if(input.flightTap?input.flightTap===2:a.jumpWindow>0){
      a.flying=!a.flying
      a.grounded=false
      a.jumpWindow=a.vy=0
    }else a.jumpWindow=doubleJump
  }
  if(a.flying)a.vy=liftSpeed*(Number(!!input.ascend)-Number(!!input.crouch))
}
