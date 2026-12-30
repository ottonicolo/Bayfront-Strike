import {EyeCheck} from './eye-check.js'
import {DoubleSide,Ray,Vector3} from 'three'
import {Motion} from '../src/motion.js'
import {flights} from '../src/stair-layout.js'
import {pDeck,xDeck} from '../src/bridges.js'

function stairLanes(id){
  return id===347?[.55,.67]:id<0?[.28,.72]:[.32,.67]
}

function checkSkylight(world,failed){
  const ray=new Ray(new Vector3(),new Vector3(0,1,0))
  let samples=0,minimum=Infinity
  for(const [id,n,y0,y1,x0,z0,x1,z1,x2,z2,x3,z3] of flights){
    if(id!==3202&&id!==3203)continue
    for(const side of [.32,.67]){
      const bottom=new Vector3(x0,0,z0).lerp(new Vector3(x1,0,z1),side)
      const top=new Vector3(x2,0,z2).lerp(new Vector3(x3,0,z3),side)
      for(let i=0;i<n;i++){
        const y=y0+.009+(y1-y0+.002)*(i+1)/n
        ray.origin.lerpVectors(bottom,top,(i+.5)/n).setY(y)
        const hit=world.bvh.raycastFirst(ray,DoubleSide,.001,4.4)
        if(!hit||hit.distance<2.7)failed.push({id,side,tread:i+1,clearance:hit?.distance})
        else minimum=Math.min(minimum,hit.distance)
        samples++
      }
    }
  }
  return {samples,minimum:Number(minimum.toFixed(3))}
}

function checkTreads(world,failed){
  let count=0
  for(const [id,n,y0,y1,x0,z0,x1,z1,x2,z2,x3,z3] of flights){
    count+=n
    for(const u of stairLanes(id)){
      const foot=new Vector3(x0,0,z0).lerp(new Vector3(x1,0,z1),u)
      const top=new Vector3(x2,0,z2).lerp(new Vector3(x3,0,z3),u)
      for(let i=0;i<n;i++){
        const y=y0+.009+(y1-y0+.002)*(i+1)/n
        for(const d of [.25,.75,.9]){
          const p=foot.clone().lerp(top,(i+d)/n).setY(y+.13)
          const actual=world.floor(p,.14)
          if(actual===undefined||Math.abs(actual-y)>.003){
            failed.push({id,tread:i+1,u,d,y,actual})
            break
          }
        }
      }
    }
  }
  return count
}

function traverse(world,flight,u,reverse,sprint=false){
  const [id,n,y0,y1,x0,z0,x1,z1,x2,z2,x3,z3]=flight
  const a=new Vector3(x0,0,z0).lerp(new Vector3(x1,0,z1),u)
  const b=new Vector3(x2,0,z2).lerp(new Vector3(x3,0,z3),u)
  if(reverse){const temp=a.clone();a.copy(b);b.copy(temp)}
  const dir=b.clone().sub(a).normalize()
  const length=a.distanceTo(b)
  const feet=a.clone().addScaledVector(dir,-.55)
  const yaw=Math.atan2(-dir.x,-dir.z)
  const from=reverse?y1:y0,to=reverse?y0:y1
  feet.y=from+.37
  const floor=world.floor(feet,.82)
  if(floor===undefined)return 'missing entry floor '+feet.toArray().map(x=>x.toFixed(2)).join()
  feet.y=floor+.0001
  const m=new Motion()
  m.grounded=true
  for(let i=0;i<12;i++)world.step(feet,m,1/120,yaw)
  m.keys.add('KeyW')
  if(sprint)m.keys.add('ControlLeft')
  let dist=-.55
  const eyes=new EyeCheck(world,feet)
  for(let i=0;i<(length+2.4)*120/(sprint?5.62:4.32);i++){
    world.step(feet,m,1/120,yaw)
    eyes.inspect(feet,m)
    dist=feet.clone().sub(a).dot(dir)
    if(dist>=length+.42)break
  }
  if(dist<length+.32||Math.abs(feet.y-to)>.32)return [dist,length,feet.y,to,feet.x,feet.z].map(x=>x.toFixed(2)).join()
  if(eyes.hit)return eyes.hit
  if(eyes.peak>.075||eyes.abrupt>.05)return 'jolt '+eyes.peak.toFixed(3)+' '+eyes.abrupt.toFixed(3)
}

function route(world,path,from,to,offset,sprint=false){
  const step=Math.sign(to-from)
  const a=path(from,offset),b=path(to,offset)
  const floor=world.floor(a.clone().add(new Vector3(0,.32,0)),.78)
  if(floor===undefined)return 'no floor at '+a.toArray()
  const p=a.clone().setY(floor+.001)
  const m=new Motion()
  m.grounded=true
  m.keys.add('KeyW')
  if(sprint)m.keys.add('ControlLeft')
  let d=from
  for(let j=0;j<Math.abs(to-from)*38+90;j++){
    const target=path(d+step*.47,offset)
    const dir=target.clone().sub(p).setY(0)
    if(dir.length()<.21)d+=step*.22
    world.step(p,m,1/120,Math.atan2(-dir.x,-dir.z))
    if((d-to)*step>=-.2&&Math.abs(p.y-b.y)<.45)return
    if(Math.abs(p.y-target.y)>1.2)break
  }
  return [d,...p.toArray()].map(x=>x.toFixed(2)).join(',')
}
function promenade(d,side){
  if(d<=0){
    const p=pDeck(68.55-d,0)
    const offset=Math.min(1,Math.max(0,(d+3.0)/3))
    const skirt=Math.max(0,Math.min(1,(p.x-113)/5,(131-p.x)/6))
    p.z+=.54*offset+1.79*skirt-side
    return p
  }
  const y=10.7+1.449*Math.max(0,Math.min(1,(d-10.02)/2.68))
  const u=Math.min(1,d/6)*.65+side
  return new Vector3(68.55-.866*d-.5*u,y,64+.5*d-.866*u)
}

function zApproach(d,offset){
  const u=offset-.65*Math.min(1,Math.max(0,d/14))
  const grade=(r,len)=>Math.max(0,Math.min(1,(d-r)/len))
  const h=5.89+.32*grade(-3.3,2.1)+1.504*grade(0,2.212)+1.054*grade(15.58,1.55)
  return new Vector3(-78.624+.967*d-.255*u,h,-212.642+.255*d+.967*u)
}

function zStair(d,offset){
  if(d<0)return xDeck(103.8+d,offset)
  const start=xDeck(103.8,offset)
  const bottom=new Vector3(-20.298+.96*offset,16.79,-271.133+.28*offset)
  if(d<3.85)return start.lerp(bottom,d/3.85)
  const run=d-3.85
  const h=Math.min(6.124,run*6.124/14.63)
  return bottom.add(new Vector3(.28074*run,h,-.95979*run))
}

function xEscalator(d,lane){
  const s=-3.1+lane*.52,h=14.52+4.57*Math.min(1,Math.max(0,(d-1.4)/9.6))
  return new Vector3(16.677+.66013171*d+.75114987*s,h,-152.536-.75114987*d+.66013171*s)
}
function campusPoint(u,v,h=11.32){
  const a=Math.cos(.27053),b=Math.sin(.27053)
  return new Vector3(a*u-b*v,h,b*u+a*v)
}
function clockNorth(d,lane){return campusPoint(d,38+lane)}
function clockSouth(d,lane){return campusPoint(d,60+lane)}
function centralWalk(d,lane){return campusPoint(-26.7+lane,d)}
function fjCorner(d,lane){return campusPoint(-36.2+lane,d)}
function westWalk(d,lane){return campusPoint(-44.93+lane,d)}
function southWalk(d,lane){return campusPoint(d,104.64+lane)}
function chanWalk(d,lane){
  if(d<122.19)return campusPoint(1.38+lane,d)
  if(d<129.32)return campusPoint(1.38+d-122.19+lane,122.19)
  return campusPoint(8.51+lane,d-7.13)
}
function northEscalator(d,side){
  const y=4.777+7.409*Math.max(0,Math.min(1,(d-21.38)/13.99))
  return campusPoint(d,-143.015+.52*side,y)
}
function southEscalator(d,side){
  return northEscalator(d,side).add(campusPoint(0,2.555,0))
}
function checkRail(world,start,end){
  const p=start.clone(),dir=end.clone().sub(start).setY(0)
  const m=new Motion()
  m.grounded=true
  m.keys.add('KeyW')
  m.keys.add('ControlLeft')
  const yaw=Math.atan2(-dir.x,-dir.z)
  for(let i=0;i<75;i++)world.step(p,m,1/120,yaw)
  const gap=p.distanceTo(end)
  if(gap>.39||gap<.25||Math.abs(p.y-start.y)>.14)return p.toArray()
}
function westCanopy(d,lane){return campusPoint(-41.72+lane,d)}
function eastCanopy(d,lane){
  const h=11.31+.98*Math.max(0,Math.min(1,(d+19.85)/1.68))
  return campusPoint(d,21.96+lane,h)
}
function northCanopy(d,lane){return campusPoint(d,-65.08+lane)}
function poolCanopy(d,lane){return campusPoint(-100.24+lane,d,9.1)}
function shawArcade(d,lane){
  const t=Math.min(1,Math.max(0,(d+16)/4))
  const u=-91.51-.72*t+lane*(1-t*.46)
  if(d<=-8.96)return campusPoint(u,d,9.113)
  const x=u+d+8.96
  return campusPoint(x,-8.96,9.101+2.209*Math.min(1,Math.max(0,(x+91.68)/4.1)))
}
function station(x,side){
  if(x<=154.2)return pDeck(x,side)
  const a=Math.PI*.03
  const u=x-154.2,r=2.023
  const theta=Math.min(u/r,Math.PI*.5-a)
  const along=Math.max(0,u-r*(Math.PI*.5-a))
  return new Vector3(154.2+(r+side)*Math.sin(theta)+Math.sin(a)*along,9.8,
    70.78-r+(r+side)*Math.cos(theta)-Math.cos(a)*along)

}

export function checkCampus(world,integrated=false){
  let total=0
  const failed=[]
  const treads=checkTreads(world,failed)
  const first=flights[0],second=flights[1]
  const gate=[-1,16,first[2],second[3],...first.slice(4,8),...second.slice(8,12)]
  for(const flight of [gate,...flights.slice(2)]){
    const id=flight[0]
    const lanes=stairLanes(id)
    for(const reverse of [false,true])for(const sprint of [false,true]){
      for(const lane of lanes){
        total++
        const result=traverse(world,flight,lane,reverse,sprint)
        if(result)failed.push({id,reverse,sprint,lane,result})
      }
    }
  }
  for(const [entry,exit] of [[-1,-4],[47,233],[248,234],[122,119],[155,135],[3000,3002],[3106,3104],[502,457],[562,595],[2157,157],[2581,581],[511,463]]){
    const low=flights.find(f=>f[0]===entry),high=flights.find(f=>f[0]===exit)
    const path=[entry,0,low[2],high[3],...low.slice(4,8),...high.slice(8)]
    for(const lane of [.31,.69])for(const reverse of [false,true]){
      for(const sprint of [false,true]){
        total++
        const result=traverse(world,path,lane,reverse,sprint)
        if(result)failed.push({entry,exit,reverse,sprint,lane,result})
      }
    }
  }
  const routes=[[promenade,-80,20],[xDeck,-4,104.72],[zApproach,-3.82,17.8],[zStair,-10,19.62],[xEscalator,-1.38,17.15],[northEscalator,18.6,44.5],[southEscalator,18.6,44.5]]
  if(integrated)routes.push([station,142,175.52],[clockNorth,-37,15],[clockSouth,-28,15],[centralWalk,33,103],[fjCorner,68,104],[westWalk,68.73,104.68],[southWalk,-62,-44.85],[chanWalk,98,145],[westCanopy,-64.2,50.5],[eastCanopy,-42.5,25.7],[northCanopy,-42,-14.7],[poolCanopy,-59.25,-31.75],[shawArcade,-62.5,-2.45])
  for(const [path,start,finish] of routes){
    for(const [a,b] of [[start,finish],[finish,start]])for(const offset of [-.4,0,.4]){
      for(const sprint of [false,true]){
        total++
        const result=route(world,path,a,b,offset,sprint)
        if(result)failed.push({route:path.name,a,b,offset,sprint,result})
      }
    }
  }
  if(integrated){
    for(const v of [72,77,83,88,94,100]){
      const result=checkRail(world,campusPoint(-44.83,v,11.38),campusPoint(-45.93,v,11.38))
      total++
      if(result)failed.push({rail:'J west',v,result})
    }
  }
  return {total,treads,skylight:checkSkylight(world,failed),failed}
}
