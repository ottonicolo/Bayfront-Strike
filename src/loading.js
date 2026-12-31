export function progressTrack(paint,schedule=requestAnimationFrame){
  let target=0,position=0,painted=0,frame=0,prior=null,resolve
  const complete=new Promise(done=>{resolve=done})
  function tick(now){
    frame=0
    const dt=prior===null?1/120:Math.max(0,Math.min(.05,(now-prior)/1000))
    prior=now
    const space=target-position
    const advance=Math.min(space,1,dt*Math.min(106,9+space*7))
    position+=advance
    const label=Math.floor(position+1e-8)
    if(label>painted||advance>0){
      painted=label
      paint(label,position)
    }
    if(position>=100)resolve()
    else if(position<target)frame=schedule(tick)
    else prior=null
  }
  function load(value){
    if(Number.isFinite(value))target=Math.min(100,Math.max(target,value))
    if(!frame&&target>position)frame=schedule(tick)
    return complete
  }
  return {load,get value(){return position},get done(){return position>=100}}
}
