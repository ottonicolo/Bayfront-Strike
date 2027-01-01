import {DynamicDrawUsage,InstancedInterleavedBuffer,InterleavedBufferAttribute} from 'three'

export const animalProfiles=[
  [.69,1.42,28,2.17,.054],[.93,1.72,24,2.37,.111],[1.21,1.32,17,5.46,.168],
  [1.02,2.39,31,1.78,.084],[1.04,1.91,26,2.84,.119],[1.15,2.16,19,3.21,.046],
  [.91,1.88,27,2.66,.103],[1.12,1.58,20,1.67,.107],[.95,1.53,18,3.14,.073],
  [.81,1.65,27,1.91,.098],[.88,2.03,29,2.32,.102],[.64,1.19,22,0,0]
].map(([flex,alert,spring,tempo,wag])=>({flex,alert,spring,tempo,wag}))
const tau=2*Math.PI
const clamp=x=>Math.max(-1,Math.min(1,x))
const packed=x=>Math.round(32767*clamp(x))
const fract=x=>x-Math.floor(x)
function ramp(x){
  const t=Math.min(1,Math.max(0,x))
  return t*t*(3-2*t)
}
function blink(t){
  return ramp((t+.065)/.056)*(1-ramp((t-.019)/.102))
}
function listen(t,seed){
  const k=Math.floor(t)
  const noise=fract(k*.61803399+seed*8.241)
  const phase=t-k-.23-.41*noise
  const flick=ramp((phase+.062)/.062)*(1-ramp((phase-.013)/.129))
  const reply=noise>.72?ramp((phase-.137)/.046)*(1-ramp((phase-.19)/.087)):0
  return (.49+.51*noise)*flick+.52*reply
}

export function bindExpression(geometry,count){
  const data=new InstancedInterleavedBuffer(new Int16Array(count*8),8)
  data.setUsage(DynamicDrawUsage)
  geometry.setAttribute('earPose',new InterleavedBufferAttribute(data,4,0,true))
  geometry.setAttribute('expression',new InterleavedBufferAttribute(data,4,4,true))
  return {data,range:{start:0,count:0},pending:false}
}

export class AnimalMotion{
  constructor(){
    this.id=-1
    this.seed=this.time=this.yaw=this.pitch=this.vy=0
    this.turn=this.sag=this.target=this.nose=this.blink=0
    this.left=this.right=this.softLeft=this.softRight=0
    this.vLeft=this.vRight=this.fall=this.vFall=0
    this.wag=this.lift=0
  }
  update(actor,id,seed,time,step,walk,wave,bounce,standing,recoil,hit,detail){
    const profile=animalProfiles[id]
    const yaw=actor.yaw??0,pitch=actor.pitch??0,vy=actor.vy??0
    const fresh=this.id!==id||this.seed!==seed||time<this.time||time-this.time>.18
    const rest=1-walk,phase=seed*tau+id*.493
    const beat=time*profile.tempo+phase
    this.wag=profile.wag*(Math.sin(beat)+.23*Math.sin(beat*1.72+.41)+.42*walk*wave)*standing
    this.lift=.067*walk*wave
    if(!detail){
      this.id=-1
      return
    }
    const dt=fresh?0:Math.min(.1,Math.max(step,time-this.time))
    const inv=dt>0?1/dt:0
    const spin=(yaw-this.yaw)/tau
    const twist=clamp((spin-Math.round(spin))*tau*inv*.193)
    const nod=clamp((pitch-this.pitch)*inv*.25)
    const impulse=clamp((vy-this.vy)*.12)
    this.id=id;this.seed=seed;this.time=time
    this.yaw=yaw;this.pitch=pitch;this.vy=vy
    const breath=Math.sin(time*(2.42+profile.alert*.27)+phase)
    const idle=time*profile.alert
    const sniff=ramp((Math.cos(idle*.67+phase)-.57)*2.34)
    const sway=rest*breath*.086+walk*(.41+.29*bounce)+.37*recoil+.47*hit
    const target=clamp(sway+clamp(-vy*.065)*.55-.27*pitch-.44*nod)
    if(fresh){
      this.turn=this.fall=this.vFall=0
      this.sag=target
    }else if(dt){
      this.turn+=(twist-this.turn)*(1-Math.exp(-13*dt))
      const blend=1-Math.exp(-19*dt)
      this.sag+=blend*(target-this.sag)+(target-this.target)*(1-blend*(1+inv/19))
    }
    this.target=target
    const n=Math.max(1,Math.ceil(dt*120-.00001)),h=dt/n
    const stiffness=profile.spring,rate=stiffness*stiffness*h
    const damping=1/(1+stiffness*h*(1.03+stiffness*h))
    const impact=Math.abs(impulse)>.32
    for(let i=0;i<n;i++){
      if(dt)this.vFall+=impulse*18*(impact?Number(i===n-1):1/n)
      this.vFall=(this.vFall-this.fall*rate)*damping
      this.fall+=this.vFall*h
    }
    const weight=standing*profile.flex
    const flickTime=idle*.184
    const left=listen(flickTime+seed,id*.407+seed)
    const right=listen(flickTime*.893+phase*.097+.52,id*.271+seed+.39)
    const twitch=sniff*profile.flex*.074*Math.sin(idle*8.23+phase)
    const swing=.48*this.sag+.47*this.fall+twitch
    const balance=.34*this.turn+.16*walk*wave
    const previousLeft=this.left,previousRight=this.right
    this.left=weight*clamp(swing+balance+.13*Math.sin(idle+phase)+.88*left)
    this.right=weight*clamp(swing-balance+.12*Math.cos(idle*1.13+phase)+.89*right)
    if(fresh){
      this.softLeft=this.left;this.softRight=this.right
      this.vLeft=this.vRight=0
    }
    for(let i=1;i<=n;i++){
      const l=previousLeft+(this.left-previousLeft)*i/n
      const r=previousRight+(this.right-previousRight)*i/n
      this.vLeft=(this.vLeft+rate*(l-this.softLeft))*damping
      this.vRight=(this.vRight+rate*(r-this.softRight))*damping
      this.softLeft+=h*this.vLeft
      this.softRight+=h*this.vRight
    }
    const perk=.44*left+.32*right+.21*sniff
    this.wag+=standing*(-.081*this.turn+profile.wag*perk*Math.sin(beat*2.71-.29))
    this.lift+=.102*this.fall+.023*rest*breath+standing*profile.wag*(perk-.33*this.sag)
    this.nose=standing*(.27*breath+.61*sniff*Math.sin(idle*6+phase)+.12*bounce*walk)
    const rateEye=actor.preview?.233:.191+.021*profile.alert+.024*seed
    const cycle=time*rateEye+seed,k=Math.floor(cycle)
    const jitter=actor.preview?-.083+.084*fract(id*.618034+k*.382):(fract(k*.381966+seed*7)-.5)*.324
    const since=(cycle-k-.53-jitter)/rateEye
    const repeat=!actor.preview&&fract(k*.618034+phase)>.83?blink(since-.263):0
    this.blink=Math.max(1-standing,blink(since),repeat,.48*hit)
  }
  write(buffer,i,detail){
    const data=buffer.data.array,p=i*8
    if(!detail){
      if(data[p]|data[p+1]|data[p+2]|data[p+3]|data[p+4]|data[p+5]|data[p+6]|data[p+7]){
        data.fill(0,p,p+8)
        buffer.pending=true
      }
      return
    }
    buffer.pending=true
    data[p]=packed(this.left*detail)
    data[p+1]=packed(this.right*detail)
    data[p+2]=packed((this.softLeft-.65*this.left)*1.52*detail)
    data[p+3]=packed((this.softRight-.65*this.right)*1.52*detail)
    data[p+4]=packed(this.turn*detail)
    data[p+5]=packed((this.fall+this.sag)*detail)
    data[p+6]=packed(this.blink*detail)
    data[p+7]=packed(this.nose*detail)
  }
}
