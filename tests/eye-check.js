import {Box3,Line3,Vector3} from 'three'
import {Motion,eyeHeight} from '../src/motion.js'

const fixed=x=>Number(x.toFixed(3))
const clearance=.282

export class EyeCheck {
  constructor(world,feet){
    this.world=world
    this.path=new Line3()
    this.path.end.copy(feet)
    this.path.end.y+=eyeHeight
    this.box=new Box3()
    this.frames=this.peak=this.abrupt=this.prior=0
    this.hit=null
    this.opt={
      intersectsBounds:b=>this.box.intersectsBox(b),
      intersectsTriangle:t=>{
        const d=t.closestPointToSegment(this.path)
        if(d>=clearance-.001||this.hit)return
        this.hit={at:this.path.end.toArray().map(fixed),distance:fixed(d),frame:this.frames}
      }
    }
  }
  inspect(feet,actor){
    const {path,box}=this
    path.start.copy(path.end)
    path.end.copy(feet)
    path.end.y+=actor.viewHeight()
    const dy=path.end.y-path.start.y
    this.peak=Math.max(this.peak,Math.abs(dy))
    this.abrupt=Math.max(this.abrupt,Math.abs(dy-this.prior))
    this.prior=dy
    this.frames++
    box.makeEmpty().expandByPoint(path.start).expandByPoint(path.end).expandByScalar(clearance)
    this.world.bvh.shapecast(this.opt)
  }
}

export function checkLandings(world){
  const failed=[]
  let checked=0
  for(let i=0;i<12;i++)for(let j=0;j<16;j++){
    const x=-157+i*26+.17*j,z=-263+j*30+.33*i
    const p=new Vector3(x,215,z)
    const y=world.floor(p,240)
    if(!Number.isFinite(y)||y<0||y>145)continue
    let stable=true
    for(const [a,b] of [[.33,0],[-.33,0],[0,.33],[0,-.33]]){
      const level=world.floor(new Vector3(x+a,215,z+b),240)
      if(!Number.isFinite(level)||Math.abs(level-y)>.04)stable=false
    }
    if(!stable)continue
    for(const flying of [false,true]){
      const actor=new Motion()
      actor.flying=flying
      p.set(x,flying?y+4:211+(i+.25*j)/6,z)
      if(flying)actor.press('ShiftLeft',0)
      const limit=flying?145:660
      for(let frame=0;frame<limit;frame++){
        world.step(p,actor,1/120,0)
        if(p.y<y-.08)break
      }
      if(actor.flying||!actor.grounded||Math.abs(p.y-y)>.08){
        failed.push({issue:'landing',flying,at:[x,y,z].map(fixed),feet:p.toArray().map(fixed)})
      }
      checked++
    }
  }
  return {checked,failed}
}
