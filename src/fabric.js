import {microfacet,chiselled,aged} from './microfacet.js'
import {lettering,signGroup} from './lettering.js'
import * as T from 'three'
import {windows} from './glazing.js'
import {noiseGLSL} from './surface.js'
const c=Math.cos(.27053),s=Math.sin(.27053)
export const location3=(x,h,z)=>new T.Vector3(c*x-s*z,h,s*x+c*z)
const tones=new Map()
function rgb(color){
  if(!tones.has(color))tones.set(color,new T.Color(color))
  return tones.get(color)
}
export class Batch {
  constructor(){
    this.p=[];this.n=[];this.uv=[];this.colors=[];this.i=[]
  }
  face(q0,q1,q2,q3,color,uv){
    const start=this.p.length/3
    const a=q1.clone().sub(q0),b=q3.clone().sub(q0)
    const normal=a.clone().cross(b).normalize()
    const col=rgb(color)
    this.i.push(start,start+1,start+2,start,start+2,start+3)
    this.p.push(q0.x,q0.y,q0.z,q1.x,q1.y,q1.z,q2.x,q2.y,q2.z,q3.x,q3.y,q3.z)
    for(let i=0;i<4;i++){
      this.n.push(normal.x,normal.y,normal.z)
      this.colors.push(col.r,col.g,col.b)
    }
    if(uv)this.uv.push(...uv)
    else{
      const wide=a.length()/.9,high=b.length()/.9
      const x=(q0.x+q0.z)*.034,y=q0.y/.9
      this.uv.push(x,y,x+wide,y,x+wide,y+high,x,y+high)
    }
  }
  flush(target,mat,name){
    if(!this.i.length)return
    const geom=new T.BufferGeometry()
    geom.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    geom.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
    const colors=new T.Uint8BufferAttribute(this.colors.length,3,true)
    for(let i=0;i<this.colors.length;i++)colors.array[i]=Math.round(this.colors[i]*255)
    geom.setAttribute('color',colors)
    geom.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geom.setIndex(this.i)
    mat.describePanes?.(geom)
    geom.computeBoundingSphere()
    const obj=new T.Mesh(geom,mat)
    obj.name=name
    obj.castShadow=!mat.isMeshBasicMaterial
    obj.receiveShadow=!mat.isMeshBasicMaterial
    target.add(obj)
    this.p=this.n=this.uv=this.colors=this.i=null
    return obj
  }
}

export function masonry(maps){
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:maps.brick,roughness:.822})
  mat.name='Textured facing brick'
  mat.customProgramCacheKey=()=> 'kiln'
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{filler:{value:maps.concrete},grit:{value:maps.aggregate},drainage:{value:maps.runoff||maps.concrete}})
    s.fragmentShader=noiseGLSL+microfacet+'uniform sampler2D filler,grit,drainage;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      float groundLevel=cameraPosition.y-(vec4(vViewPosition,0.)*viewMatrix).y;
      diffuseColor.rgb*=claySurface(vMapUv,groundLevel,map,grit,filler,drainage);
    `).replace('#include <normal_fragment_maps>',chiselled).replace('#include <roughnessmap_fragment>',aged)
  }
  return mat
}

export function satin(maps){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.458,metalness:.264})
  mat.name='Satin aluminium'
  mat.customProgramCacheKey=()=> 'satin'
  mat.onBeforeCompile=s=>{
    s.uniforms.striae={value:maps.steel}
    s.vertexShader='varying vec2 milling;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      milling=uv*2.81;
    `)
    s.fragmentShader='uniform sampler2D striae; varying vec2 milling;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float brush=texture2D(striae,milling).g-.443;
      diffuseColor.rgb*=1.+brush*.927;
      roughnessFactor=clamp(roughnessFactor-.629*brush,.23,.83);
    `).replace('#include <opaque_fragment>',`
      float facing=1.-max(0.,dot(normal,normalize(vViewPosition)));
      outgoingLight+=vec3(.018,.024,.032)*(.31+pow(facing,3.)*3.11);
      #include <opaque_fragment>
    `)
  }
  return mat
}

export class District{
  constructor(name,maps,center,bounds){
    this.name=name
    this.buildings=new T.Group()
    this.buildings.name=name
    this.hard=new T.Group()
    this.hard.name=name+' · stonework'
    this.probe=windows(maps,location3(...center),new T.Vector3(...bounds))
    this.palette={
      glass:this.probe.glass,
      frame:satin(maps),
      brick:masonry(maps),
      stone:new T.MeshStandardMaterial({vertexColors:true,map:maps.stone,roughness:.85}),
      lamps:new T.MeshBasicMaterial({vertexColors:true}),
      pier:new T.MeshStandardMaterial({vertexColors:true,map:maps.aggregate,roughness:.82,bumpMap:maps.aggregate,bumpScale:.003}),
      plaster:new T.MeshStandardMaterial({vertexColors:true,map:maps.concrete,roughness:.88})
    }
    this.batches={}
    this.stats={panes:0,columns:0,doors:0,rows:0}
  }
  layer(name){
    return this.batches[name]??=new Batch()
  }
  axis(x,z,u,v){
    const length=Math.hypot(u-x,v-z)
    const a=(u-x)/length,b=(v-z)/length
    return new Bay(this,length,(t,h,off)=>location3(x+t*a-b*off,h,z+t*b+a*off))
  }
  finish(scene,solid){
    for(const [name,b] of Object.entries(this.batches)){
      const [type,collision]=name.split('/')
      const mat=this.palette[type]
      if(!mat.name)mat.name=type
      b.flush(collision?this.hard:this.buildings,mat,this.name+' · '+(type==='glass'?type:name))
    }
    signGroup(this.buildings)
    this.buildings.userData.stats=this.stats
    scene.add(this.buildings)
    if(this.hard.children.length)solid.add(this.hard)
    this.probe.resolution=this.name==='Pao Yue-kong Library'?1280:this.name.startsWith('University Square')?1024:this.name==='Li Ka Shing Tower'?896:640
    return this.probe
  }
}

export class Bay{
  constructor(zone,length,at){
    this.zone=zone
    this.length=length
    this.at=at
  }
  box(mat,x,y,z,w,h,d,color,mask='FRLTDB'){
    const group=this.zone.layer(mat)
    const a=x-w/2,b=x+w/2,l=y-h/2,r=y+h/2,f=z+d/2,g=z-d/2
    const at=this.at
    const p=at(a,l,f),q=at(b,l,f),u=at(b,r,f),v=at(a,r,f)
    if(mask.includes('F'))group.face(p,q,u,v,color)
    if(mask.length===1&&mask==='F')return
    const k=at(a,l,g),m=at(b,l,g),o=at(b,r,g),t=at(a,r,g)
    if(mask.includes('R'))group.face(q,m,o,u,color)
    if(mask.includes('L'))group.face(k,p,v,t,color)
    if(mask.includes('T'))group.face(v,u,o,t,color)
    if(mask.includes('D'))group.face(k,m,q,p,color)
    if(mask.includes('B'))group.face(m,k,t,o,color)
  }
  glass(x,y,z,w,h,tint,u0,u1,low=.08,high=.96,solid=false){
    const a=x-w/2,b=x+w/2,l=y-h/2,r=y+h/2
    const at=this.at
    const level=Math.floor(y)
    low+=level;high+=level
    this.zone.layer(solid?'glass/solid':'glass').face(at(a,l,z),at(b,l,z),at(b,r,z),at(a,r,z),tint,[u0,low,u1,low,u1,high,u0,high])
    this.zone.stats.panes++
  }
  post(mat,x,y,z,r,h,color,n=20,rt=r){
    const at=this.at
    const data=this.zone.layer(mat)
    const cap=(radius,alt,direction)=>{
      const start=data.p.length/3,col=rgb(color)
      for(let i=0;i<n;i++){
        const a=i*direction*2*Math.PI/n
        const u=radius*Math.sin(a),v=radius*Math.cos(a)
        const p=at(x+u,alt,z+v)
        data.p.push(p.x,p.y,p.z)
        data.n.push(0,direction,0)
        data.uv.push(u/.56,v/.56)
        data.colors.push(col.r,col.g,col.b)
        if(i>=2)data.i.push(start,start+i-1,start+i)
      }
    }
    cap(rt,y+h/2,1)
    cap(r,y-h/2,-1)
    const count=Math.max(1,Math.round(r*2*Math.PI/.56))
    const point=(a,b)=>at(x+Math.sin(a)*b[0],b[1],z+Math.cos(a)*b[0])
    let prev=point(0,[r,y-h/2]),peak=point(0,[rt,y+h/2])
    for(let i=1;i<=n;i++){
      const a=i*2*Math.PI/n
      const p=point(a,[r,y-h/2]),q=point(a,[rt,y+h/2])
      const u=(i-1)*count/n,v=i*count/n
      data.face(prev,p,q,peak,color,[u,0,v,0,v,h/.56,u,h/.56])
      if(mat.startsWith('pier')){
        for(let k=0;k<4;k++){
          const t=(i-1+(k===1||k===2?1:0))*2*Math.PI/n
          const normal=at(Math.sin(t),0,Math.cos(t)).sub(at(0,0,0)).normalize()
          const index=data.n.length-12+k*3
          data.n[index]=normal.x;data.n[index+1]=normal.y;data.n[index+2]=normal.z
        }
      }
      prev=p;peak=q
    }
  }
  title(text,x,y,z,width,height,style='white'){
    return lettering(this.zone.buildings,text,width*.986,height*.80,(u,v,r)=>this.at(x+u,y+v,z+r),style)
  }
}
