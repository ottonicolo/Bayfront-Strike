export function frameTiming(stats,apply){
  let mode,scale=1,hold=0,span=0,count=0,quick=0,rapid=0,missed=0,high=0,linger=0
  function reset(delay=1.8){
    hold=delay
    span=count=quick=rapid=missed=high=linger=0
  }
  function quality(next){
    if(next!==mode){
      mode=next
      scale=1
      reset(2)
    }
    return scale
  }
  function measure(dt){
    if(!Number.isFinite(dt)||dt<=0||globalThis.document?.hidden)return
    hold-=dt
    span+=dt
    count++
    if(dt<.00925)rapid++
    if(dt<.01185)quick++
    if(span<.8)return
    const fps=stats.fps=Math.round(count/span)
    const cadence=rapid>=count*.21?120:quick>=count*.24?90:60
    if(cadence>60&&count>=20){
      high=cadence
      linger=3
    }else if((linger-=span)<=0)high=0
    const goal=high||60
    span=count=quick=rapid=0
    if(mode!=='auto')return
    missed=fps<(goal===60?49:goal*.875)?missed+1:0
    if(hold>0)return
    const next=missed>=2?Math.max(.69,scale-.11):fps>=goal*.98?Math.min(1,scale+.055):scale
    if(next===scale)return
    scale=next
    missed=0
    hold=3.8
    apply()
  }
  return {measure,quality,reset}
}
