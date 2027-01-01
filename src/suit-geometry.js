import * as T from 'three'

export const tau=Math.PI*2,deg=Math.PI/180
export const tone=(id,role=0,metal=.035,rough=.74,team=0,glow=0)=>[...new T.Color(id).toArray(),team,glow,metal,rough,role]
export const cloth=tone(0xffffff,1),fold=tone(0xbac0c4,1)
export const weave=tone(0xe7ecf0,2),strap=tone(0x919ca2,2),shade=tone(0x39424a,2)
export const panel=tone(0xe8edf3,3,.138,.631),pale=tone(0xe6e8de,4),rubber=tone(0x141b20,0,.043,.76)
export const pip=tone(0xfafaff,5,.17,.42),skin=tone(0xffffff,6,.012,.61),portrait=tone(0xffffff,7,.012,.61),hair=tone(0xe7e5e3,8,.02,.69)
export const patch=tone(0xfaffff,0,.065,.59,1,.092),reflector=tone(0xfaffff,0,.111,.316,.93,.513)
export const carbon=tone(0x252e35,0,.16,.5),nickel=tone(0x889497,0,.61,.349),steel=tone(0x586367,0,.52,.42)
export const glass=tone(0x182730,9,.31,.218),silk=tone(0xd3d5ce,2),clay=tone(0xc98d4b,2)
export const white=tone(0xe3e8dc,0,.067,.571),amber=tone(0xf5ab38,0,.13,.49),pine=tone(0x546765,2)
export const thread=tone(0x86918c,2,.04,.846),zipper=tone(0x87908e,10,.31,.586)
const unit=(t,p)=>Math.sign(t)*Math.pow(Math.abs(t)<1e-8?0:Math.abs(t),p)
const front=new T.Vector3(0,0,1),right=new T.Vector3(1,0,0)

function portraitU(x){
  const u=Math.abs(x)*(1-.185*(x/94)**2)
  const edge=Math.max(0,u-58)
  return Math.sign(x)*(u-edge*edge/(6.2+edge))
}

export class SuitPart{
  constructor(quality){
    this.high=quality>0
    this.far=quality<0
    this.detail=!this.far
    this.p=[];this.col=[];this.mat=[];this.tex=[];this.ids=[]
    this.size=this.high?24:this.far?6:10
    this.tiny=this.high?14:this.far?5:7
    this.pending=[]
    this.rectangles=[]
  }
  vertex(pos,c,v=1){
    const {x,y,z}=pos
    this.p.push(x*.001,y*.001,z*.001)
    this.col.push(c[0]*v,c[1]*v,c[2]*v)
    this.mat.push(c[3],c[4],c[5],c[6])
    this.tex.push(c===portrait?portraitU(x):x,y,c[7],pos.blend??1)
    return this.p.length/3-1
  }
  face(c,poly,v=1){
    const start=this.p.length/3
    if(this.high&&poly.length===4){
      const w=poly[0].distanceTo(poly[1]),h=poly[1].distanceTo(poly[2])
      if(w>4&&h>4)this.rectangles.push([start,w,h])
    }
    for(let i=0;i<poly.length;i++){
      this.vertex(poly[i],c,v)
      if(i>=2)this.ids.push(start,start+i-1,start+i)
    }
  }
  grid(c,pts,v,joint=true){
    const n=pts.length,start=this.p.length/3
    for(let i=0;i<n;i++){
      this.vertex(pts[i],c,v*(pts[i].shade??1))
      if(!joint)continue
      const a=start+i,b=start+(i+1)%n
      this.ids.push(a-n,a,b,a-n,b,b-n)
    }
  }
  enclosure(from){
    const end=this.p.length
    let u=Infinity,v=Infinity,w=Infinity,x=-Infinity,y=-Infinity,z=-Infinity
    for(let i=from;i<end;i+=3){
      u=Math.min(u,this.p[i]);x=Math.max(x,this.p[i])
      v=Math.min(v,this.p[i+1]);y=Math.max(y,this.p[i+1])
      w=Math.min(w,this.p[i+2]);z=Math.max(z,this.p[i+2])
    }
    const h=(x-u)*.5,k=(y-v)*.5,l=(z-w)*.5
    const r=Math.min(.057,(h+k+l-Math.max(h,k,l))*.55)
    if(r>.002) this.pending.push([from,end,x-h,y-k,z-l,h,k,l,r*r,r*3])
  }
  contact(g){
    const p=this.p,colors=g.attributes.color.array,n=g.attributes.normal.array
    const low=this.pending
    for(let i=0;i<p.length;i+=3){
      const x=p[i],y=p[i+1],z=p[i+2],nx=n[i],ny=n[i+1],nz=n[i+2]
      const a=Math.abs(nx),b=Math.abs(ny),c=Math.abs(nz)
      let occ=0
      for(let j=0;j<low.length;j++){
        const it=low[j]
        if(i>=it[0]&&i<it[1])continue
        const u=it[2]-x,v=it[3]-y,w=it[4]-z
        const dx=Math.max(0,Math.abs(u)-it[5]),dy=Math.max(0,Math.abs(v)-it[6]),dz=Math.max(0,Math.abs(w)-it[7])
        const d2=dx*dx+dy*dy+dz*dz
        if(d2>=it[8]*9)continue
        const side=nx*u+ny*v+nz*w
        const reach=a*it[5]+b*it[6]+c*it[7]
        if(side+reach<.0006)continue
        const facing=Math.min(1,(side+reach)/(reach+.001+Math.sqrt(d2)))
        occ+=facing*(1-d2/(it[8]*9))*it[8]/(d2+it[8])
      }
      const factor=.274+.726/(1+.737*occ)
      colors[i]*=factor;colors[i+1]*=factor;colors[i+2]*=factor
    }
  }
  loft(c,rows,steps=this.size,p=.889,warp){
    const from=this.p.length
    for(let j=0;j<rows.length;j++){
      const [y,w,d,z=0,x=0,shade=j===0?.78:1]=rows[j]
      const pts=[]
      for(let i=0;i<steps;i++){
        const a=tau*i/steps,u=unit(Math.sin(a),p),v=unit(Math.cos(a),p)
        const point=new T.Vector3(x+u*w*.5,y,z-v*d*.5)
        if(warp)warp(point,a,j,u,v)
        pts.push(point)
      }
      if(j===0)this.face(c,pts,.7*shade)
      this.grid(c,pts,shade,j>0)
      if(j===rows.length-1)this.face(c,pts.reverse(),shade)
    }
    this.enclosure(from)
  }
  drape(c,rows,strength=1,power=.835){
    const layers=[]
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i]
      const pieces=this.high?Math.max(1,Math.round((b[0]-a[0])/15)):1
      for(let j=0;j<pieces;j++){
        const t=j/pieces
        const mix=(k,f=0)=>(a[k]??f)*(1-t)+(b[k]??f)*t
        layers.push([mix(0),mix(1),mix(2),mix(3),mix(4),mix(5,1)])
      }
    }
    layers.push(rows.at(-1))
    this.loft(c,layers,this.size,power,(point,t,i,u,v)=>{
      const y=point.y
      const sin=Math.sin(3.0*t+y*.041)
      const fold=Math.cos(4*t-y*.085)+.47*Math.sin(y*.16+6*t)
      const wave=.56*sin+.39*fold+.25*Math.cos(5*t-y*.063)
      const edge=Math.min(i,layers.length-1-i,2)*.5
      const wrinkled=strength*edge*(this.high?1:.63)
      const relief=(4.6*wave-1.75*fold*fold)*wrinkled
      point.x+=relief*u;point.z-=relief*v
      point.y+=(3.24*sin+2.35*Math.cos(y*.037+2*t))*wrinkled
      point.shade=1+(.091*wave-.053*fold*fold)*wrinkled
    })
  }
  oval(c,x,y,z,w,h,d,steps=this.tiny){
    const count=this.high?7:this.far?3:4,rows=[]
    for(let i=0;i<=count;i++){
      const t=Math.PI*(i/count-.5)*.946,s=Math.cos(t)
      rows.push([y+h*.5*Math.sin(t),w*s,d*s,z,x,.8+.22*i/count])
    }
    this.loft(c,rows,steps,1)
  }
  block(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const from=this.p.length
    const transform=rx||ry||rz?new T.Euler(deg*rx,deg*ry,deg*rz,'YXZ'):null
    const corners=[]
    for(let i=0;i<8;i++){
      const v=new T.Vector3(i&1?w*.5:-w*.5,i&2?h*.5:-h*.5,i&4?d*.5:-d*.5)
      if(transform)v.applyEuler(transform)
      v.x+=x;v.y+=y;v.z+=z
      corners.push(v)
    }
    const [a,b,u,v,l,r,s,t]=corners
    this.face(c,[a,u,v,b])
    this.face(c,[r,t,s,l])
    this.face(c,[b,v,t,r],.95)
    this.face(c,[a,l,s,u],.95)
    this.face(c,[u,s,t,v],1.08)
    this.face(c,[b,r,l,a],.688)
    this.enclosure(from)
  }
  pouch(c,x,y,z,w,h,d,k=.128){
    const a=h*.5,b=Math.min(.42*a,k*Math.min(d,w,h))
    const rows=[[y-a,w-b*1.45,d-b,z,x,.73],[y-a+b,w,d,z,x,.88],[y+a-b,w,d,z,x],[y+a,w-b,d-b,z,x]]
    if(this.far)return this.block(c,x,y,z,w,h,d)
    this.loft(c,rows,this.high?12:8,.336)
  }
  pipe(c,path,radius,steps=6){
    const from=this.p.length
    const axis=new T.Vector3(),origin=new T.Vector3(),across=new T.Vector3(),normal=new T.Vector3(),last=new T.Vector3()
    const nodes=path.map(p=>new T.Vector3(...p))
    for(let j=0;j<nodes.length;j++){
      origin.copy(nodes[j])
      axis.subVectors(nodes[Math.min(j+1,nodes.length-1)],nodes[Math.max(0,j-1)]).normalize()
      if(!j)last.copy(Math.abs(axis.z)>.841?right:front)
      across.copy(last).addScaledVector(axis,-axis.dot(last))
      if(across.lengthSq()<1e-7)across.crossVectors(Math.abs(axis.z)>.85?right:front,axis)
      across.normalize();last.copy(across)
      normal.crossVectors(across,axis).normalize()
      const r=path[j][3]??radius
      const pts=[]
      for(let i=0;i<steps;i++){
        const t=tau*i/steps
        pts.push(origin.clone().addScaledVector(across,r*Math.cos(t)).addScaledVector(normal,r*Math.sin(t)))
      }
      if(j===0)this.face(c,pts,.71)
      this.grid(c,pts,1,j>0)
      if(j===nodes.length-1)this.face(c,pts.reverse())
    }
    if(path.length===2)this.enclosure(from)
  }
  stitch(c,points,size=1.14,spacing=5.2){
    if(!this.high)return
    const a=new T.Vector3(),b=new T.Vector3(),along=new T.Vector3()
    for(let i=1;i<points.length;i++){
      a.set(...points[i-1]);b.set(...points[i])
      along.subVectors(b,a)
      const n=Math.max(1,Math.round(along.length()/spacing))
      const side=Math.abs(along.y)>Math.abs(along.x)?new T.Vector3(size,0,0):new T.Vector3(0,size,0)
      if(along.clone().cross(side).z*points[i][2]<0)side.negate()
      for(let j=0;j<n;j++){
        const u=a.clone().addScaledVector(along,(j+.12)/n),v=a.clone().addScaledVector(along,(j+.81)/n)
        this.face(c,[u,v,v.clone().add(side),u.clone().add(side)])
      }
    }
  }
  arc(c,y,w,d,z,x,radius,from=-.5,to=.5,p=.87){
    const cord=this.constructor===SuitPart&&radius<=5
    const segments=cord&&Math.max(w,d)<225?24:32
    const path=[],count=Math.max(3,Math.round((to-from)*(this.high?segments:14)))
    for(let i=0;i<=count;i++){
      const angle=(from+(to-from)*i/count)*tau
      path.push([x+unit(Math.sin(angle),p)*w*.5,y,z-unit(Math.cos(angle),p)*d*.5])
    }
    this.pipe(c,path,radius,this.high?cord?5:6:4)
  }
  strap(c,nodes,width,bias=0){
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i]
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],h=Math.hypot(dx,dy,dz)
      this.block(c,a[0]+dx*.5,a[1]+dy*.5,a[2]+dz*.5+bias,width,h+2,7,Math.atan2(dz,dy)/deg,0,-Math.asin(dx/h)/deg)
    }
  }
  finish(){
    const g=new T.BufferGeometry(),count=this.p.length/3
    const human=this.constructor===SuitPart
    const wide=human&&this.rectangles.some(([,w,h])=>Math.max(w,h)>255)
    const Edges=human?(wide?Uint16Array:Uint8Array):Float32Array
    const shell=new Edges(count*4).fill(100)
    for(const [start,w,h] of this.rectangles){
      const x=human?Math.round(w):w,y=human?Math.round(h):h
      shell.set([0,0,x,y,x,0,0,y,x,y,0,0,0,y,x,0],start*4)
    }
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.col,3))
    const finish=human?new T.BufferAttribute(Uint8Array.from(this.mat,x=>Math.round(255*Math.max(0,Math.min(1,x)))),4,true):new T.Float32BufferAttribute(this.mat,4)
    g.setAttribute('coating',finish)
    g.setAttribute('textile',new T.Float32BufferAttribute(this.tex,4))
    g.setAttribute('margins',new T.BufferAttribute(shell,4))
    g.setAttribute('travel',new T.BufferAttribute(human?new Uint8Array(this.p.length):new Float32Array(this.p.length),3))
    g.setIndex(this.ids)
    g.computeVertexNormals()
    if(this.detail)this.contact(g)
    g.computeBoundingSphere()
    return g
  }
}
