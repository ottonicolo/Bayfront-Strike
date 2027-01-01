export const layouts={
  campus:[-32,-6,128,194],
  canopy:[-6,78,34,44],
  switchyard:[-57,-60,44,36],
  highrise:[0,1,42,38]
}
export const stride=640
export const stepHeight=43
export const globalCell=(x,z)=>Math.floor(x*2+320)+stride*Math.floor(z*2+400)
export const clamp=(a,lo,hi)=>Math.max(lo,Math.min(a,hi))
const boundary=(x,z,w,d)=>x>=w||z>=d||x< -w||z< -d
const validStep=(a,b)=>a>0&&b>0&&Math.abs(a-b)<=stepHeight
const space=.11
const eps=.00001

export class Podium{
  constructor(id,floor,wall,ceiling){
    const [cx,cz,w,d]=layouts[id]
    this.id=id
    this.campusCenter=[cx,cz]
    this.width=w;this.depth=d
    this.origin=[cx,0,cz,-.27053,true]
    this.base=globalCell(cx,cz)
    this.floor=floor
    this.wall=wall
    this.ceiling=ceiling
  }
  indexOf(x,z){
    return this.base+Math.floor(x*2)+stride*Math.floor(z*2)
  }
  center(k){
    return [(k%stride)*.5-159.75-this.campusCenter[0],Math.floor(k/stride)*.5-199.75-this.campusCenter[1]]
  }
  walkable(x,z){
    return !boundary(x,z,this.width,this.depth)&&this.floor[this.indexOf(x,z)]>0
  }
  grade(k,base,weight){
    const y=this.floor[k]
    return validStep(y,base)?(y-base)*weight:0
  }
  elevation(x,z){
    if(boundary(x,z,this.width,this.depth))return 0
    const k=this.indexOf(x,z),v=this.floor[k]
    if(!v)return 0
    const a=x*2-Math.floor(x*2)-.5,b=z*2-Math.floor(z*2)-.5
    const u=a<0?-1:1,t=b<0?-stride:stride
    const dx=Math.abs(a),dz=Math.abs(b)
    let level=v+this.grade(k+u,v,dx*(1-dz))+this.grade(k+t,v,dz*(1-dx))
    const other=this.floor[k+u+t]
    if(validStep(this.floor[k+u],v)&&validStep(other,this.floor[k+u])&&validStep(this.floor[k+t],v)&&validStep(other,this.floor[k+t]))level+=(other-v)*dx*dz
    return level*.01
  }
  surface(p){return this.elevation(p.x,p.z)}
  fits(x,z,k=this.indexOf(x,z),padding=space){
    const ref=this.floor[k]
    if(!ref||Math.abs(x)>this.width-.36||Math.abs(z)>this.depth-.36)return false
    const dx=x*2-Math.floor(x*2),dz=z*2-Math.floor(z*2)
    const threshold=padding*2
    const a=dx<threshold?-1:dx>1-threshold?1:0,b=dz<threshold?-stride:dz>1-threshold?stride:0
    if(a&&!validStep(ref,this.floor[k+a])||b&&!validStep(ref,this.floor[k+b]))return false
    if(a&&b&&(!validStep(this.floor[k+a],this.floor[k+a+b])||!validStep(this.floor[k+b],this.floor[k+a+b])))return false
    return true
  }
  safe(x,z,pad=.44){
    if(Math.abs(x)>this.width-Math.max(.36,pad)||Math.abs(z)>this.depth-Math.max(.36,pad))return false
    if(pad<=.49)return this.fits(x,z,this.indexOf(x,z),Math.max(space,pad-.25))
    const reach=pad-.25
    const lo=Math.floor((x-reach)*2),hi=Math.floor((x+reach)*2)
    const a=Math.floor((z-reach)*2),b=Math.floor((z+reach)*2)
    for(let j=a;j<=b;j++){
      let k=this.base+stride*j+lo
      for(let i=lo;i<=hi;i++,k++){
        const y=this.floor[k]
        if(!y||i>lo&&!validStep(y,this.floor[k-1])||j>a&&!validStep(y,this.floor[k-stride]))return false
      }
    }
    return true
  }
  clear(x,z,a,b,pad=.44){
    const u=a-x,v=b-z
    const steps=Math.ceil(Math.max(Math.abs(u),Math.abs(v))/.17)
    if(!steps)return this.safe(x,z,pad)
    const margin=clamp(pad-.25,space,.235)
    for(let j=0;j<=steps;j++){
      const q=x+u*(j/steps),r=z+v*(j/steps)
      if(!this.fits(q,r,this.indexOf(q,r),margin))return false
    }
    return true
  }
  resolve(p,ox,oz){
    const x=clamp(p.x,.36-this.width,this.width-.36),z=clamp(p.z,.36-this.depth,this.depth-.36)
    if(this.fits(x,z)){p.x=x;p.z=z;return}
    if(ox!==undefined&&this.fits(ox,oz)){
      const moveX=this.fits(x,oz),moveZ=this.fits(ox,z)
      p.x=moveX&&(!moveZ||Math.abs(x-ox)>=Math.abs(z-oz))?x:ox
      p.z=moveZ&&p.x===ox?z:oz
      return
    }
    const k=this.indexOf(x,z)
    let nearest=-1,best=Infinity
    for(let r=0;r<5;r++){
      for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dz))!==r)continue
        const c=k+dx+dz*stride
        if(!this.floor[c])continue
        const [u,v]=this.center(c),d=(u-x)**2+(v-z)**2
        if(d<best&&this.fits(u,v,c)){best=d;nearest=c}
      }
      if(nearest>=0){
        const [u,v]=this.center(nearest)
        p.x=u;p.z=v
        return
      }
    }
    const n=this.nodes[this.nearest(x,z)]
    p.x=n.x;p.z=n.z
  }
  cap(p,height=1.79){
    const k=this.indexOf(p.x,p.z),upper=this.ceiling[k]
    if(!upper||p.y+height<=upper*.01)return false
    p.y=Math.max(this.elevation(p.x,p.z),upper*.01-height)
    return true
  }
  wallDistance(p,dir,limit=138,sky=false){
    const {x,y,z}=p,dx=dir.x,dy=dir.y,dz=dir.z
    let i=Math.floor(x*2),j=Math.floor(z*2)
    const sx=dx>0?1:-1,sz=dz>0?1:-1
    const stepX=dx===0?Infinity:.5/Math.abs(dx),stepZ=dz===0?Infinity:.5/Math.abs(dz)
    let tx=dx===0?Infinity:((i+(dx>0))*.5-x)/dx
    let tz=dz===0?Infinity:((j+(dz>0))*.5-z)/dz
    const w=this.width*2,d=this.depth*2
    for(let t=0;t<limit;){
      if(i< -w||i>=w||j< -d||j>=d)return t
      const k=this.base+i+stride*j
      const floor=this.floor[k],end=Math.min(tx,tz,limit)
      let low=(floor||this.wall[k])*.01,high=floor&&this.ceiling[k]*.01
      if(sky&&!floor)low=Math.max(low,(this.roof?.[k]||0)*.01)
      const startY=y+dy*t
      if(high&&startY>high+eps){
        const top=this.roof?.[k]
        if(!top||startY<top*.01-eps)return t
        low=top*.01
        high=0
      }
      if(startY<low-eps)return t
      if(dy<0&&y+dy*end<=low)return Math.max(t,(low-y)/dy)
      if(dy>0&&high&&y+dy*end>=high)return Math.max(t,(high-y)/dy)
      if(end===limit)return limit
      t=end
      if(tx<tz){i+=sx;tx+=stepX}
      else{j+=sz;tz+=stepZ}
    }
    return limit
  }
}
