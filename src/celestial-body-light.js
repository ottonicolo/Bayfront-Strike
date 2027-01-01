export function celestialLight(out,inside,weather){
  if(inside)return out.set(.89,.863,.848)
  if(!weather)return out.set(1,1,1)
  const {day,dusk,night,from,to,mix}=weather
  const cloud=(from!=='clear'?1-mix:0)+(to!=='clear'?mix:0)
  const rain=(from==='rain'?1-mix:0)+(to==='rain'?mix:0)
  return out.set(
    day*(.986-.117*cloud-.173*rain)+dusk*.969+night*.303,
    day*(.98-.085*cloud-.115*rain)+dusk*.723+night*.407,
    day*(1-.041*cloud-.061*rain)+dusk*.574+night*.577
  )
}
