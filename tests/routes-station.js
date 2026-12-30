import {Vector3} from 'three'
import {cameraGauge} from './routes-clearance.js'
import {Motion} from '../src/motion.js'

export function checkStation(world,visible){
  const angle=.09424778,u=new Vector3(Math.cos(angle),0,Math.sin(angle)),v=new Vector3(-u.z,0,u.x)
  const gauge=cameraGauge(world,visible),failed=[]
  let attempts=0
  const frames={walk:105,sprint:82,crouch:295,fly:38}
  for(const z of [51.64,52.47,53.11,53.29,53.47,54.11,54.75,54.93,55.11,55.75,56.57]){
    for(const offset of [-.78,0,.78]){
      const dir=u.clone().multiplyScalar(2.16).addScaledVector(v,offset)
      const yaw=Math.atan2(-dir.x,-dir.z)
      for(const [mode,count] of Object.entries(frames)){
        attempts++
        const actor=new Motion()
        actor.flying=mode==='fly'
        actor.grounded=!actor.flying
        const feet=u.clone().multiplyScalar(163.18).addScaledVector(v,z-offset).setY(actor.flying?10.1:9.8)
        actor.press('KeyW',0)
        if(mode==='crouch')actor.press('ShiftLeft',0)
        if(mode==='sprint'||actor.flying)actor.press('ControlLeft',0)
        gauge.start(feet,actor)
        for(let i=0;i<count;i++){
          world.step(feet,actor,1/120,yaw)
          const margin=gauge.measure(feet,actor)
          if(margin<0){
            failed.push({issue:'station camera',z,offset,mode,margin,frame:i})
            break
          }
        }
        const position=feet.dot(u)
        if(position<165.26||position>165.49)failed.push({issue:'station entrance wall',z,mode,offset,position})
      }
    }
  }
  return {stationApproaches:attempts,stationClearance:gauge.clearance,stationMargin:gauge.margin,failed}
}
