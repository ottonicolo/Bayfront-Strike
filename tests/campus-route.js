import {skipDrop as quick} from './drop.js'
import {buildings as facs, indoorPoint as indoorPt} from './places.js'
import {storeyHeight as rise} from './floorplan.js'
let buildingsByCode
const beginTour=({seed=43018,mode='royale',arena='canopy',air=false,hour=12,players=200,third=false,quality='ultra'}={})=>{
  stop()
  display.unmap()
  configure({lang:'zh-Hans',quality,mode,arena,players})
  setView(third)
  game=createGame(profile.options,seed)
  game.serverTime=Date.UTC(2027,0,1,hour-8)
  body.dataset.gameMode=mode
  setState('playing')
  display.release(false)
  game.ready()
  if(!air&&game.mode==='royale')quick(game)
  game.drain()
  stage.select(game)
  buildingsByCode=Object.fromEntries(facs(game.arena).map(h=>[h.code,h]))
  const a=game.hero
  a.pitch=-.04
  return {places:Object.keys(buildingsByCode).length,levels:Object.values(buildingsByCode).reduce((n,h)=>n+h.floors,0),actors:game.actors.length}
}
const place=([code,i=0,u=2.2,v=6.3,turn=0,pitch=-.05,view='room'])=>{
  const h=buildingsByCode[code],a=game.hero
  a.place=0;a.inside=false;a.grounded=true;a.roofFall=false
  if(view==='room'){
    a.inside=true;a.place=h.id
    const p=indoorPt(h,u,v)
    a.position.set(p.x,h.base+i*rise(h),p.z);a.yaw=h.plan.yaw+turn
  }else if(view==='outside'||view==='inside'||view==='roof'){
    const d=view==='roof'?h.plan.hatch:h.door
    const x=d.x+h.plan.s*v+h.plan.c*u,z=d.z+h.plan.c*v-h.plan.s*u
    if(view==='roof'){a.place=h.id;a.inside=v<0}
    if(view==='inside'||v<0){a.inside=true;a.place=h.id}
    a.position.set(x,a.inside||view==='roof'?d.y:game.arena.elevation(x,z)||d.y,z);a.yaw=h.plan.yaw+turn
  }else if(view==='city'){
    const [cx,cz]=game.arena.campusCenter
    const x=u-cx,z=v-cz
    a.position.set(x,i??game.arena.elevation(x,z),z)
    a.yaw=turn
  }
  a.pitch=pitch
}
const paintTour=(dt=1/60,hud=false)=>{
  game.time+=dt;game.ticks+=Math.round(120*dt)
  stage.render(game,dt,[])
  if(hud)display.paint(game,stage,[])
  return {...stage.stats}
}
const ride=async name=>{
  let n=0,previous=performance.now(),last=glStats.progs
  const rows=[]
  const step=async(label,cfg)=>{
    await new Promise(requestAnimationFrame)
    const start=performance.now()
    if(cfg)place(cfg)
    const t=performance.now()
    const s=paintTour(1/60,name==='rain')
    const end=performance.now()
    rows.push([n++,label,Math.round((end-t)*100)/100,Math.round((start-previous)*100)/100,glStats.progs-last,s.calls,s.triangles,s.actors,glStats.upload,glStats.bytes])
    last=glStats.progs;previous=start;glStats.upload=0;glStats.bytes=0
  }
  for(let i=0;i<5;i++)await step('stabilize',null)
  if(name==='route'){
    for(const code of ['L','V','M','W','FG','JCA','VA','S','UG','GHX','P','QR']){
      for(let k=0;k<=40;k++)await step(code+' approach',[code,0,0,20-.53*k,0,-.055,'outside'])
      const p=buildingsByCode[code].plan
      for(let k=0;k<12;k++)await step(code+' passage',[code,0,p.entry+(-7.8-p.entry)*k/12,p.end-1-((p.end-10)*k/12),-.1,-.04])
      for(let k=0;k<9;k++)await step(code+' hall',[code,0,-7.8+7.6*k/9,5.3,-1.4+1.2*k/9,-.04])
      for(let k=0;k<Math.min(7,buildingsByCode[code].floors);k++)for(let j=0;j<6;j++)await step(code+' floor',[code,k,2.2,6.15,.2-j*.09])
    }
    for(let i=0;i<150;i++)await step('flight',['L',168-i*.86,-42,30,.018*i,-.57,'city'])
    for(let i=0;i<110;i++)await step('sweep',['L',null,0,40,i*.059,.045,'city'])
    for(const code of ['V','L','S','M','U','JCA','QT','FG'])for(let i=0;i<34;i++)await step(code+' roof',[code,0,0,5-i*.2,0,-.08,'roof'])
  }
  if(name==='rain'){
    for(const [code,h] of Object.entries(buildingsByCode)){
      for(const v of [26,20,16,14,12,8,5,3,2,1,0,-.5])await step(code+' street',[code,0,0,v,0,-.035,'outside'])
      await step(code+' pass',[code,0,h.plan.entry,h.plan.end-1.5,0,.025])
      await step(code+' stairs',[code,0,-7.8,5.94,-1.37,-.12])
      for(let i=0;i<h.floors;i++){
        for(const angle of [0,.72,3])await step(code+' '+i,[code,i,1.845,5.946,angle,-.042])
      }
      for(const v of [-1.3,-.75,0,1,1.75,2.3])await step(code+' roof',[code,0,0,v,Math.PI,-.01,'roof'])
    }
  }
  return rows.slice(5)
}

async function flight(){
  const rows=[]
  let previous=0,last=glStats.progs
  await Promise.all([display.prime?.(game.options,game.arena.id),stage.firstView?.(game)])
  glStats.upload=glStats.bytes=0
  for(let i=0;i<4200&&game.phase!=='end';i++){
    await new Promise(requestAnimationFrame)
    const start=performance.now()
    game.step({})
    game.step({})
    const events=game.drain()
    stage.measure(1/60)
    stage.render(game,1/60,events)
    const hudStart=performance.now()
    display.paint(game,stage,events)
    const end=performance.now(),s=stage.stats
    rows.push([i,game.view.drop?.stage??'ground',end-start,previous?start-previous:0,glStats.progs-last,s.calls,s.triangles,s.actors,glStats.upload,glStats.bytes,end-hudStart])
    last=glStats.progs;previous=start;glStats.upload=glStats.bytes=0
  }
  return rows
}

window.runCampus=async name=>{
  const air=name==='flight'
  const info=beginTour({air,mode:air?'squad':'royale',hour:name==='rain'?17:12,seed:name==='route'?43018:43019})
  const rows=air?await flight():await ride(name)
  return {info,rows,weather:stage.stats.weather,basic:stage.stats.basic}
}
