export const conditions=['clear','rain','overcast']
const hour=3600000,day=24*hour,radian=Math.PI/180,latitude=22.305*radian
const smooth=n=>n<=0?0:n>=1?1:n*n*(3-2*n)
const mix=(x,lo,hi)=>smooth((x-lo)/(hi-lo))
const forecasts=new WeakMap()
let lastSecond=-1,lastLight

export function forecast(seed){
  const value=(seed>>>0)-1>>>0
  const i=value%3
  const roll=Math.floor(value/3)
  const change=roll%2===1
  const next=change?(i+1+((roll>>>1)&1))%3:i
  const start=135+((roll>>>2)%1096)
  return {from:conditions[i],to:conditions[next],start,span:18}
}
export function solarLight(epoch){
  const second=Math.floor(epoch/1000)
  if(second===lastSecond&&lastLight)return lastLight
  const local=epoch+8*hour
  const year=new Date(local).getUTCFullYear(),first=Date.UTC(year,0,1)
  const angle=2*Math.PI*(local-first-day*.5)/(Date.UTC(year+1,0,1)-first)
  const c=Math.cos,s=Math.sin
  const offset=229.18*(.000075+.001868*c(angle)-.032077*s(angle)-.014615*c(2*angle)-.040849*s(2*angle))
  const dec=.006918-.399912*c(angle)+.070257*s(angle)-.006758*c(2*angle)+.000907*s(2*angle)-.002697*c(3*angle)+.00148*s(3*angle)
  const minute=local%day/60000
  const ha=(minute+offset+4*114.18-480)/4-180
  const elevation=Math.asin(s(latitude)*s(dec)+c(latitude)*c(dec)*c(ha*radian))/radian
  const azimuth=(Math.atan2(-s(ha*radian)*c(dec),s(dec)*c(latitude)-c(dec)*s(latitude)*c(ha*radian))+Math.PI*2)%(Math.PI*2)
  const light=mix(elevation,-6,1.5)
  const noon=ha>0?mix(elevation,1.5,18):1
  const sunlight=light*noon,dusk=light*(1-noon),night=1-light
  const time=sunlight>=.5?'day':night>=.5?'night':'dusk'
  lastSecond=second
  return lastLight=Object.freeze({day:sunlight,dusk,night,time,elevation,azimuth})
}
export function weatherAt(game,epoch=game.serverTime??Date.now()){
  let plan=forecasts.get(game)
  if(!plan){
    plan=forecast(game.startingSeed??game.seed??1)
    forecasts.set(game,plan)
  }
  const {from,to,start,span}=plan
  const ratio=from===to?0:mix(game.time,start,start+span)
  return {...solarLight(epoch),from,to,kind:ratio<.5?from:to,mix:ratio}
}
