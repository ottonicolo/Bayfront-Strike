import {confine} from './bounds.js'
import {eyeHeight} from './motion.js'
import {Box3,Vector3,Line3,Ray,DoubleSide} from 'three'
import {MeshBVH,StaticGeometryGenerator} from 'three-mesh-bvh'
const normal=new Vector3(),low=new Vector3(),high=new Vector3(),diff=new Vector3(),box=new Box3(),segment=new Line3()
const sample=new Vector3()
const radius=.29, maxStep=.36, down=new Vector3(0,-1,0)
export class World {
  constructor(root){
    root.updateMatrixWorld(true)
    const gen=new StaticGeometryGenerator(root)
    gen.attributes=['position']
    gen.useGroups=false
    this.bvh=new MeshBVH(gen.generate(),{maxLeafSize:10})
  }
  floor(p,limit=120){
    return this.bvh.raycastFirst(new Ray(p,down),DoubleSide,0,limit)?.point.y
  }
  support(p,y,height){
    segment.start.set(p.x,y-.22,p.z)
    segment.end.set(p.x,y+maxStep+.001,p.z)
    box.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(radius)
    let top=-Infinity
    this.bvh.shapecast({
      intersectsBounds:b=>box.intersectsBox(b),
      intersectsTriangle:t=>{
        if(t.closestPointToSegment(segment,low,high)>radius||low.y<=top||low.y>y+maxStep+.0001||low.y<y-.22)return
        if(Math.abs(t.getNormal(diff).y)<.75)return
        top=low.y
      }
    })
    if(top<=y+.001)return top
    segment.start.set(p.x,top+radius,p.z)
    segment.end.set(p.x,top+height-radius,p.z)
    box.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(radius)
    const blocked=this.bvh.shapecast({
      intersectsBounds:b=>box.intersectsBox(b),
      intersectsTriangle:t=>t.closestPointToSegment(segment,low,high)<radius-.0001
    })
    return blocked?(low.y>top+height-radius?null:-Infinity):top
  }
  lowCeiling(p){
    segment.start.set(p.x,p.y+1.5-radius,p.z)
    segment.end.set(p.x,p.y+1.8-radius,p.z)
    box.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(radius)
    return this.bvh.shapecast({
      intersectsBounds:b=>box.intersectsBox(b),
      intersectsTriangle:t=>t.closestPointToSegment(segment,low,high)<radius-.0001
    })
  }
  limitView(p,m){
    const target=eyeHeight+Math.max(0,m.stepOffset)
    segment.start.set(p.x,p.y+(m.crouched?1.5:1.8)-radius,p.z)
    segment.end.set(p.x,p.y+target,p.z)
    box.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(radius)
    this.bvh.shapecast({
      intersectsBounds:b=>box.intersectsBox(b),
      intersectsTriangle:t=>{
        if(t.closestPointToSegment(segment)>=.288)return
        let a=segment.start.y,b=segment.end.y
        while(b-a>.001){
          segment.end.y=(a+b)*.5
          if(t.closestPointToSegment(segment)<.288)b=segment.end.y
          else a=segment.end.y
        }
        segment.end.y=a
      }
    })
    const cap=segment.end.y-p.y
    m.eyeLimit=cap<target-.00001?cap:Infinity
  }
  nearRadius(from,to){
    if(from.distanceToSquared(to)<.012)return .282
    segment.set(from,to)
    box.makeEmpty().expandByPoint(from).expandByPoint(to).expandByScalar(.284)
    let gap=.284
    this.bvh.shapecast({
      intersectsBounds:b=>box.intersectsBox(b),
      intersectsTriangle:t=>{
        gap=Math.min(gap,t.closestPointToSegment(segment))
      }
    })
    return gap>=.284?.282:Math.max(.01,Math.floor((gap-.002)*200)/200)
  }
  step(p,m,dt,yaw){
    m.crouched=(!m.flying&&(m.keys.has('ShiftLeft')||m.keys.has('ShiftRight')))||(m.crouched&&this.lowCeiling(p))
    m.update(dt,yaw)
    const count=Math.max(1,Math.ceil(Math.hypot(m.vx,m.vy,m.vz)*dt/(radius*.8)))
    for(let i=0;i<count;i++)this.move(p,m,dt/count)
    this.limitView(p,m)
  }
  guardEdge(p,prior,m){
    if(p.x===prior.x&&p.z===prior.z)return
    const y=prior.y+maxStep+.01
    const floor=(x,z)=>this.floor(sample.set(x,y,z),y+3)
    if(floor(p.x,p.z)!==undefined||floor(prior.x,prior.z)===undefined)return
    if(p.x!==prior.x&&floor(p.x,prior.z)!==undefined){
      p.z=prior.z
      m.vz=0
    }else if(p.z!==prior.z&&floor(prior.x,p.z)!==undefined){
      p.x=prior.x
      m.vx=0
    }else{
      p.x=prior.x
      p.z=prior.z
      m.vx=m.vz=0
    }
  }
  move(p,m,dt){
    const grounded=m.grounded
    const prior=p.clone()
    p.x+=m.vx*dt;p.y+=m.vy*dt;p.z+=m.vz*dt
    confine(p,m)
    this.guardEdge(p,prior,m)
    m.grounded=false
    const crouch=m.crouched
    if(grounded&&!m.flying&&m.vy<=0){
      const support=this.support(p,prior.y,crouch?1.5:1.8)
      if(support===null||(crouch&&support===-Infinity)){
        p.copy(prior)
        m.grounded=true
        m.vy=0
      }else if(Number.isFinite(support)){
        p.y=support
        m.grounded=true
        m.vy=0
      }
    }
    for(let pass=0;pass<3;pass++){
      segment.start.copy(p);segment.start.y+=radius
      segment.end.copy(p);segment.end.y+=(crouch?1.5:1.80)-radius
      box.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(radius+.002)
      let changed=false
      this.bvh.shapecast({
        intersectsBounds:b=>box.intersectsBox(b),
        intersectsTriangle:t=>{
          const d=t.closestPointToSegment(segment,low,high)
          if(d>radius+.0001||d<1e-8)return
          diff.subVectors(high,low).normalize()
          if(m.flying&&m.vy<0&&diff.y>.75&&Math.abs(t.getNormal(normal).y)>.75)m.flying=false
          if(diff.y>.62&&!m.flying&&m.vy<=0){m.grounded=true;m.vy=0}
          if(diff.y<-.6&&m.vy>0)m.vy=0
          if(d>=radius)return
          if(m.grounded&&diff.y>.75&&Math.abs(m.vx)+Math.abs(m.vz)<.01&&Math.abs(t.getNormal(normal).y)>.75){
            diff.set(0,1/diff.y,0)
          }else if(m.grounded&&Math.abs(diff.y)<.60){
            diff.y=0
            diff.normalize()
          }
          diff.multiplyScalar(radius-d+.00001)
          segment.start.add(diff);segment.end.add(diff)
          p.add(diff)
          changed=true
        }
      })
      if(!changed)break
      confine(p,m)
    }
    if(m.flying&&m.vy<0){
      const floor=this.floor(new Vector3(p.x,p.y+.04,p.z),.065)
      if(floor!==undefined){m.flying=false;m.grounded=true;m.vy=0;p.y=floor}
    }
    const dy=p.y-prior.y
    if(m.flying||!m.grounded){
      m.stepOffset*=Math.exp(-dt*23)
      m.stepVelocity=0
    }
    else{
      const rise=grounded&&m.vy===0&&Math.abs(dy)<=maxStep+.001?dy:0
      const w=32,decay=Math.exp(-w*dt)
      const offset=Math.max(-maxStep,Math.min(maxStep,m.stepOffset-rise))
      const impulse=(m.stepVelocity+w*offset)*dt
      m.stepOffset=(offset+impulse)*decay
      m.stepVelocity=(m.stepVelocity-w*impulse)*decay
    }
  }
}
