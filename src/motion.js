export const eyeHeight=1.62
export class Motion {
  constructor(){
    this.keys=new Set()
    this.reset()
  }
  reset(){
    this.stepOffset=this.stepVelocity=0
    this.crouched=false
    this.eyeLimit=Infinity
    this.flying=false
    this.grounded=false
    this.vx=this.vy=this.vz=0
    this.release()
  }
  viewHeight(eye=eyeHeight){
    return Math.min(this.eyeLimit,eye+this.stepOffset)
  }
  release(){
    this.keys.clear()
    this.lastSpace=this.lastForward=-Infinity
    this.sprint=false
  }
  press(code,now){
    if(this.keys.has(code))return
    this.keys.add(code)
    if(code==='KeyW'){
      this.sprint=now-this.lastForward<280
      this.lastForward=now
    }
    if(code==='Space'){
      if(now-this.lastSpace<300){
        this.flying=!this.flying
        this.grounded=false
        this.vy=0
        this.lastSpace=-Infinity
      }else{
        this.lastSpace=now
        if(this.grounded&&!this.flying){
          this.vy=8.65
          this.grounded=false
        }
      }
    }
  }
  lift(code){
    this.keys.delete(code)
    if(code==='KeyW')this.sprint=false
  }
  update(dt,yaw){
    const key=c=>Number(this.keys.has(c))
    const shift=key('ShiftLeft')||key('ShiftRight')
    const x=key('KeyD')-key('KeyA'),z=key('KeyS')-key('KeyW')
    const fast=key('ControlLeft')||key('ControlRight')||this.sprint
    const speed=(this.flying?(fast?21.6:10.9):shift||this.crouched?1.3:fast?5.62:4.32)/Math.max(1,Math.hypot(x,z))
    const blend=1-Math.exp(-dt*(this.flying?10:this.grounded?22:8))
    this.vx+=((x*Math.cos(yaw)+z*Math.sin(yaw))*speed-this.vx)*blend
    this.vz+=((z*Math.cos(yaw)-x*Math.sin(yaw))*speed-this.vz)*blend
    if(this.flying)this.vy+=(10*(key('Space')-shift)-this.vy)*blend
    else {
      if(this.grounded&&key('Space'))this.vy=8.65
      this.vy=Math.max(-52,this.vy-29*dt)
    }
  }
}
