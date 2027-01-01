import * as T from 'three'
import {SuitPart,tone,tau,deg} from './suit-geometry.js'
import {compactMargins,packed} from './animal-mesh.js'

const role=(n,m=.021,r=.73,l=0)=>tone(0xffffff,n,m,r,0,l)
export const cloth=role(17),contrast=role(18),trim=role(19,.083,.48,.048)
export const silk=role(20,.024,.598),glove=role(21),hide=role(22,.038,.524),trouser=role(23)
export const shoe=role(24,.046,.514),rib=role(25),stripe=role(26,.158,.34,.31),fur=role(27)
export const flying=role(28,.024,.598),paw=role(30),metal=role(31,.546,.375),badge=role(32,.074,.42,.033)
export const seam=tone(0x24212c,0,.03,.677),sole=tone(0x201d2a,0,.045,.74),thread=tone(0xd5c8b8,0,.075,.659)
export const silver=tone(0xc4c4ca,0,.488,.328),bright=tone(0xfff5d4,0,.042,.678)
export const sides=[-1,1]
export const tint=(c,k)=>[c[0]*k,c[1]*k,c[2]*k,...c.slice(3)]
export const dark=tint(hide,.532),shadow=tint(cloth,.539),piping=tint(trim,.713)
const side=new T.Vector3(1,0,0),along=new T.Vector3(),across=new T.Vector3(),normal=new T.Vector3()
const point=new T.Vector3(),matrix=new T.Matrix4(),angle=new T.Euler(0,0,0,'YXZ')
const unit=(v,p)=>Math.abs(v)<1e-8?0:Math.sign(v)*Math.abs(v)**p
function signed(data,scale=1){
  const values=new Int16Array(data.length)
  for(let i=0;i<data.length;i++)values[i]=Math.round(data[i]*scale)
  return values
}

export class Tailor extends SuitPart{
  steps(h,m,f=5){return this.high?h:this.far?f:m}
  vertex(p,c,v=1){
    const i=super.vertex(p,c,v)
    if(c[7]===28||c[7]===29){
      this.moving=true
      this.tex[4*i]=p.drift??0
      if(c[7]===29)this.tex[4*i+1]=p.radial
    }
    return i
  }
  enclosure(){}
  contact(){}
  finish(){
    const g=super.finish(),{attributes:a}=g
    g.setAttribute('normal',new T.BufferAttribute(signed(a.normal.array,32767),3,true))
    for(const key of ['color','coating'])g.setAttribute(key,packed(a[key].array,a[key].itemSize))
    g.setAttribute('travel',new T.BufferAttribute(new Uint8Array(this.p.length),3))
    g.setAttribute('margins',compactMargins(a.margins.array))
    if(!this.moving)g.setAttribute('textile',new T.BufferAttribute(signed(this.tex),4))
    else if(typeof Float16Array!=='undefined')g.setAttribute('textile',new T.Float16BufferAttribute(this.tex,4))
    return g
  }
  turn(from,x,y,z,rx,ry,rz){
    if(!(rx||ry||rz))return
    matrix.makeRotationFromEuler(angle.set(rx*deg,ry*deg,rz*deg))
    for(let i=from;i<this.p.length;i+=3){
      point.fromArray(this.p,i)
      point.set(point.x-x*.001,point.y-y*.001,point.z-z*.001).applyMatrix4(matrix)
      this.p[i]=point.x+x*.001
      this.p[i+1]=point.y+y*.001
      this.p[i+2]=point.z+z*.001
    }
  }
  panelLine(index,lo,hi,relief=1.68){
    const {start,count}=this.shell
    const at=(row,col)=>new T.Vector3().fromArray(this.p,(start+row*count+(col+count)%count)*3).multiplyScalar(1000)
    const path=[],i=Math.floor(index)
    const angle=tau*index/count
    for(let row=lo;row<=hi;row++){
      const p=at(row,i).lerp(at(row,i+1),index-i)
      path.push([p.x+relief*Math.sin(angle),p.y,p.z-relief*Math.cos(angle)])
    }
    return path
  }
  puff(c,rows,f=1,p=.842,n=this.steps(20,10,6)){
    if(this.high&&!this.shell)this.shell={start:this.p.length/3+n,count:n}
    this.loft(c,rows,n,p,(pt,t,j,u,v)=>{
      const k=f*(this.high?1:.58)*Math.min(1,j*.73,(rows.length-1-j)*.73)
      const phase=pt.y*.046+Math.cos(t*2.6)
      const wave=.61*Math.sin(phase+3*t)+.39*Math.sin(phase*.72-4*t)
      const crease=Math.max(0,Math.cos(phase*1.36+3*t)-.46)**2
      const relief=k*(4.68*wave-11.5*crease)
      pt.x+=relief*u;pt.z-=relief*v
      pt.y+=k*(3.96*Math.sin(2*t+pt.y*.029)+2.1*wave)
      pt.shade=1+k*(.071*wave-.423*crease)
    })
  }
  pad(c,x,y,z,w,h,d,r=10,rx=0,ry=0,rz=0){
    if(!this.detail||!this.high&&Math.min(w,h,d)<13)return this.block(c,x,y,z,w,h,d,rx,ry,rz)
    const start=this.p.length
    const radius=Math.min(w*.484,h*.484,r),b=Math.min(radius*.767,d*.453)
    const steps=this.high&&radius>8?4:2
    const sections=this.high&&radius>8&&d>15?
      [[-d/2,b,.976],[-d/2+.276*b,.28*b,1],[-d/2+b,0,.96],[d/2-b,0,.837],[d/2,b,.721]]:
      [[-d/2,b*.623,1],[-d/2+b,0,.931],[d/2,b*.206,.784]]
    for(let j=0;j<sections.length;j++){
      const [offset,shrink,factor]=sections[j],pts=[]
      for(let k=0;k<4;k++)for(let i=0;i<steps;i++){
        const t=(k+i/(steps-1))*tau*.25
        pts.push(new T.Vector3(x+(k<2?1:-1)*(w*.5-radius)+(radius-shrink)*Math.sin(t),
          y+(k===0||k===3?1:-1)*(h*.5-radius)+(radius-shrink)*Math.cos(t),z+offset))
      }
      if(!j)this.face(c,pts)
      this.grid(c,pts,factor,j>0)
      if(j===sections.length-1)this.face(c,pts.reverse(),.858)
    }
    this.turn(start,x,y,z,rx,ry,rz)
  }
  belt(c,path,w,d=9,axis=side){
    const n=this.steps(8,6,4),nodes=path.map(p=>new T.Vector3(...p))
    along.subVectors(nodes[1],nodes[0]).normalize()
    if(Math.abs(along.dot(axis))>.765)across.set(0,1,0)
    else across.copy(axis)
    for(let j=0;j<path.length;j++){
      const pts=[],p=nodes[j],width=path[j][3]??w
      along.subVectors(nodes[Math.min(j+1,path.length-1)],nodes[Math.max(0,j-1)]).normalize()
      across.addScaledVector(along,-across.dot(along))
      if(across.lengthSq()<1e-6)across.set(0,0,1).cross(along)
      across.normalize()
      normal.crossVectors(across,along)
      for(let i=0;i<n;i++){
        const t=tau*(i+.5)/n
        pts.push(p.clone().addScaledVector(across,.5*width*unit(Math.cos(t),.32)).addScaledVector(normal,.5*d*unit(Math.sin(t),.3)))
      }
      if(!j)this.face(c,pts,.65)
      this.grid(c,pts,1,j>0)
      if(j===path.length-1)this.face(c,pts.reverse(),.86)
    }
  }
  band(c,y,w,d,h,z=0,p=.854,x=0){
    const r=Math.min(h*.29,6)
    this.loft(c,this.high&&h>12?
      [[y-h*.5,w-r,d-r,z,x,.618],[y-h*.5+r,w,d,z,x,.909],[y+h*.5-r,w,d,z,x],[y+h*.5,w-r,d-r,z,x,.834]]:
      [[y-h*.5,w,d,z,x,.773],[y+h*.5,w,d,z,x]],this.steps(18,10,6),p)
  }
  arc(c,y,w,d,z,x,r,from=-.5,to=.5,p=.87){
    if(!this.high)return super.arc(c,y,w,d,z,x,r,from,to,p)
    const points=[],segments=Math.max(5,Math.round(32*(to-from)))
    for(let i=0;i<=segments;i++){
      const t=tau*(from+(to-from)*i/segments)
      points.push([x+unit(Math.sin(t),p)*w*.5,y,z-unit(Math.cos(t),p)*d*.5])
    }
    this.pipe(c,points,r,4)
  }
  collarStitch(c,y,w,d,z=0,n=48,p=.854,height=2.4){
    if(!this.high)return
    for(let i=0;i<n;i++){
      const t0=tau*(i+.081)/n,t1=tau*(i+.794)/n
      const point=(t,v)=>new T.Vector3(unit(Math.sin(t),p)*w*.5,y+v*height*.5,z-unit(Math.cos(t),p)*d*.5)
      this.face(c,[point(t0,-1),point(t0,1),point(t1,1),point(t1,-1)],.93+.07*Math.cos(t0))
    }
  }
  cord(c,path,r=2.1,steps=5){
    if(!this.high)return
    this.pipe(c,path,r,steps)
  }
  buckle(c,x,y,z,w=58,h=41,ry=0,rz=0){
    const n=this.p.length
    if(this.high){
      const u=w*.5-4,v=h*.5-4,b=Math.min(7,h*.178)
      this.pipe(c,[[x-u+b,y-v,z],[x+u-b,y-v,z],[x+u,y-v+b,z],[x+u,y+v-b,z],[x+u-b,y+v,z],
        [x-u+b,y+v,z],[x-u,y+v-b,z],[x-u,y-v+b,z],[x-u+b,y-v,z]],4.57,6)
      this.pad(hide,x,y,z-1,w-22,h*.584,10,4)
      this.block(c,x,y+2,z-7,w*.493,3,3)
    }else{
      this.block(c,x,y,z,w,h,9)
      this.block(hide,x,y,z-4,w-14,h-12,5)
    }
    this.turn(n,x,y,z,0,ry,rz)
  }
  pocket(c,x,y,z,w,h,d,ry=0,rz=0,kind=0){
    const n=this.p.length,front=z-.5*d,tab=w*.221
    this.pad(c,x,y,z,w,h,d,Math.min(15,w*.167))
    if(this.detail){
      this.pad(tint(c,.756),x,y+h*.274,front,w+1,h*.421,18,9,-6)
      this.pad(kind===1?stripe:kind===2?badge:trim,x,y+h*.213,front-11,kind===1?w*.59:tab,kind===1?11:h*.402,8,5)
      if(this.high){
        for(const side of sides){
          const u=x+side*w*.408
          this.stitch(tint(thread,.615),[[u,y-h*.279,front-1.14],[u,y+h*.053,front-1.14]],1.57,8.6)
        }
        if(kind!==1)this.oval(metal,x,y+h*.121,front-15,10,10,6,6)
        this.pipe(tint(c,.51),[[x-w*.345,y-h*.29,front+1],[x+w*.345,y-h*.29,front+1]],2.16,5)
        this.stitch(thread,[[x-w*.391,y-h*.337,front-.65],[x+w*.391,y-h*.337,front-.65]],1.14,6.8)
      }
    }
    this.turn(n,x,y,z,0,ry,rz)
  }
}
