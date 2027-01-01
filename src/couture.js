import * as T from 'three'
import {payload} from './payload.js'
import {celestialLight} from './celestial-body-light.js'
import {airPosture} from './airlift.js'

const loaded=new Map(),pending=new Map()
const sizes=['GPT','Gemini','Claude']
const layouts=[
  [[-1,0,150],[-11,-8,144],[-12,-10,121],[14,6,143],[21,1,124],[-3,-5,94],[-19,-8,54],[-33,-8,10],[14,5,94],[12,6,54],[10,7,10],[-21,-14,89],[33,-14,149]],
  [[0,0,142],[-10,-6,137],[-22,-10,119],[15,5,138],[25,-5,126],[-10,-4,93],[-22,-5,54],[-35,-6,10],[6,5,93],[12,5,54],[13,6,10],[-7,-12,107],[21,-13,147]],
  [[-8,0,150],[-18,5,144],[-27,-3,118],[6,-6,144],[14,-9,122],[-15,4,94],[-15,3,54],[-19,3,10],[2,-4,94],[9,-7,54],[24,-10,10],[-36,-28,129],[26,-11,97]]
]
const vector=([x,y,z])=>new T.Vector3(-x*.01,z*.01,y*.01)
const roots=[-1,0,1,1,3,1,5,0,7,8,0,10,11,0,13,2,1,0,0,2,2]
const sat=x=>Math.min(1,Math.max(0,x))

export function decodeCouture(data){
  const bytes=new Uint8Array(data),[magic,size,indices,rows]=new Uint32Array(data,0,4)
  const start=16+rows*384,end=start+20*size
  if(magic!==0x37314350||!size||!indices||indices%3||!rows||rows>506||end+4*indices!==bytes.length)throw Error('Invalid couture data')
  const pos=new Float32Array(3*size),normal=new Float32Array(pos.length),color=new Uint8Array(pos.length)
  const joint=new Uint8Array(4*size),weight=new Uint8Array(joint.length),trim=new Uint8Array(2*size),uv=new Uint16Array(2*size)
  const column=Array.from({length:20},(_,i)=>new Uint8Array(data,start+size*i,size))
  for(let i=0;i<size;i++){
    for(let j=0;j<3;j++){
      pos[i*3+j]=((column[j*2][i]|column[j*2+1][i]<<8)<<16>>16)/15000
      normal[i*3+j]=(column[6+j][i]<<24>>24)/127
      color[i*3+j]=column[9+j][i]
    }
    trim[i*2]=column[12][i]
    trim[i*2+1]=column[13][i]
    joint[i*4]=column[14][i]
    joint[i*4+1]=column[15][i]
    weight[i*4]=255-column[16][i]
    weight[i*4+1]=column[16][i]
    uv[i*2]=(column[17][i]|(column[18][i]&15)<<8)*8
    uv[i*2+1]=(column[18][i]>>4|column[19][i]<<4)*8
  }
  const geo=new T.BufferGeometry()
  for(const [name,array,n,norm] of [['position',pos,3],['normal',normal,3],['color',color,3,true],['skinIndex',joint,4],['skinWeight',weight,4,true],['trim',trim,2],['uv',uv,2,true]]){
    geo.setAttribute(name,new T.BufferAttribute(array,n,norm))
  }
  geo.setIndex(new T.BufferAttribute(new Uint32Array(data,end,indices),1))
  const rgba=new Uint8Array(rows*512)
  for(let i=0;i<rows*128;i++){
    rgba[i*4]=bytes[16+i*3]
    rgba[i*4+1]=bytes[17+i*3]
    rgba[i*4+2]=bytes[18+i*3]
    rgba[i*4+3]=255
  }
  const ramps=new T.DataTexture(rgba,128,rows)
  ramps.magFilter=ramps.minFilter=T.LinearFilter
  ramps.needsUpdate=true
  return {geo,ramps}
}
export function loadCouture(id){
  if(loaded.has(id))return Promise.resolve()
  if(!pending.has(id)){
    const task=payload('couture-'+id.toLowerCase()).then(data=>{
      loaded.set(id,decodeCouture(data))
    }).finally(()=>pending.delete(id))
    pending.set(id,task)
  }
  return pending.get(id)
}

const vertexShader=`
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
attribute vec2 trim;
varying vec2 tile,role;
varying vec3 pigment,N,V,P;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <fog_vertex>
  N=normalMatrix*objectNormal;
  V=-mvPosition.xyz;
  P=position*100.;
  pigment=2.*color*color;
  tile=uv;
  role=trim;
}`
const fragmentShader=`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D atlas,ramps,weave;
uniform vec4 pose;
uniform vec3 spark,ambient;
varying vec2 tile,role;
varying vec3 pigment,N,V,P;
vec3 ramp(float t,float row){
  vec3 x=texture2D(ramps,vec2((.5+127.*saturate(t))/128.,(row+.5)/float(textureSize(ramps,0).y))).rgb;
  return x*x*4.;
}
void main(){
  if(pose.z>0.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<pose.z)discard;
  vec3 n=normalize(N),eye=normalize(V);
  if(dot(n,eye)<0.)n=-n;
  float d=saturate(dot(n,eye));
  vec3 col=pigment;
  float m=floor(role.x+.5),type=floor(role.y+.5);
  if(type==5.){
    float lid=floor(pose.x*3.+.5);
    col=texture2D(atlas,tile+vec2(.5*mod(lid,2.),lid<2.?.5:0.),-.45).rgb;
  }
  float light=dot(n,vec3(-.28,.72,.67));
  if(m==255.){
    col*=.745+.355*light;
    col+=vec3(.66,.309,.35)*pow(1.-d,3.5)*max(0.,dot(n,vec3(-.42,.78,-.35)));
  }else if(m==253.){
    col+=vec3(.4,.6,.85)*pow(saturate(dot(n,vec3(-.45,.53,.71))),7.);
  }else if(m<253.){
    col=col*ramp(light*.5+.5,m*2.)+ramp(dot(n,vec3(-.35,.5,.79)),m*2.+1.);
    float l=saturate(dot(n,vec3(-.89,.884,-.218))*1.85);
    float r=saturate(dot(n,vec3(.895,.815,-.17)));
    vec3 band=mix(vec3(1.),vec3(1.4,1.5,1.46),saturate(d/.25));
    band=mix(band,vec3(.491,.437,.384),saturate((d-.25)/.027));
    col+=band*(1.-saturate((d-.277)/.24))*vec3(1.,.483,.26)*(l+r);
    col*=mix(vec3(.091,.041,.07),vec3(1.),saturate((d-.134)/.113));
    if(type>0.&&type<5.){
      vec3 w=abs(n);w*=w;w*=w;w/=max(.00001,w.x+w.y+w.z);
      float scale=type==1.?10.5:type==2.?16.8:type==3.?11.4:10.2;
      vec2 shift=vec2(mod(type,2.)>.5?.02:.52,type<3.?.02:.52);
      vec3 q=abs(fract(P/(2.*scale))-.5)*.92;
      vec3 yarn=vec3(texture2D(weave,q.zy+shift).r,texture2D(weave,q.xz+shift).r,texture2D(weave,q.xy+shift).r);
      col*=1.+(type==3.?.99:1.52)*(dot(yarn,w)-.512);
    }
  }
  col*=ambient;
  col+=spark*pose.w*(.028+.35*pow(1.-d,3.));
  col+=pose.y*(vec3(.4,.074,.034)+col*.43);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

function animate(id,bones,rest,pose,ambient){
  const index=sizes.indexOf(id),gem=index===1,gpt=index===0
  const hip=bones[0],body=bones[1],head=bones[2],air={}
  const v=new T.Vector3(),axis=v.clone(),pole=v.clone(),toe=v.clone(),knee=v.clone()
  const q=new T.Quaternion(),r=q.clone(),e=new T.Euler()
  const arms=[3,5].map((i,j)=>{
    const up=rest[i+1].clone().sub(rest[i]).normalize()
    const fore=vector(layouts[index][j+11]).sub(rest[i+1]).normalize()
    const sign=j?-1:1
    const upper=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(.66*sign,.72,-.213).normalize())
    const lower=new T.Quaternion().setFromUnitVectors(fore,new T.Vector3(-.11*sign,.94,-.32).normalize().applyQuaternion(upper.clone().invert()))
    return {upper,lower}
  })
  const legs=[7,10].map(i=>{
    const thigh=rest[i+1].clone().sub(rest[i]),calf=rest[i+2].clone().sub(rest[i+1])
    const length=thigh.length(),shin=calf.length()
    return {i,length,shin,thigh:thigh.normalize(),calf:calf.normalize()}
  })
  let phase=0,walk=0,lift=0,cast=0,previous=-1
  return (a,time,dt,weather)=>{
    celestialLight(ambient,a.inside,weather)
    const t=time+.71*(a.id||0)+index*.53
    const step=Math.min(.1,dt||0)
    const fresh=previous<0||time<previous||time-previous>1
    const blend=fresh?1:1-Math.exp(-step*15)
    previous=time
    const flight=airPosture(a,time,air)
    const dive=flight?.dive||0,open=flight?.open||0
    const death=a.alive===false?a.death??2:0,fall=sat(death*1.45)
    const alive=1-fall,crouch=sat(a.crouch||0)*alive
    const speed=flight||a.preview?0:Math.min(9,a.speed||0)
    const pitch=Math.max(-1,Math.min(1,a.pitch||0))
    const power=a.channel>0?1:sat(1-(a.fire??9)/(gpt?.25:.58))
    cast+=(power*alive-cast)*(fresh?1:1-Math.exp(-step*31))
    lift+=((!flight&&a.flying?alive:0)-lift)*blend
    walk+=(sat(speed/1.7)*(1-lift)*alive-walk)*blend
    phase+=step*(.87+speed*.226)*walk*6.283
    const wave=Math.cos(phase),stride=wave*walk,breath=Math.sin(t*2.5),hit=sat(1-(a.hit??1)*5)
    const blink=(t+1.34)%4.06
    pose.set(Math.max(fall,sat(Math.min(blink/.061,(.205-blink)/.091)),hit*.54),hit,sat((death-.8)*2.4),cast)
    const motion=walk+lift+.6*cast+dive
    hip.position.copy(rest[0])
    hip.position.y=flight?flight.hip:.94-.462*crouch-.728*fall+.064*lift+.014*lift*breath-(.058+.018*Math.sin(2*phase))*walk
    hip.position.x+=.018*stride
    hip.position.z+=.078*crouch
    hip.rotation.set(-.88*dive+.46*fall,.079*stride,flight?.bank||0)
    body.rotation.set((flight?flight.lean+.88*dive:-.23*crouch-.19*walk-.048*cast+.003*breath)+.97*fall,-.186*stride,.009*breath-.021*stride)
    body.position.y=rest[1].y-rest[0].y+.0022*breath
    head.rotation.set(pitch*.62+.142*walk+.17*crouch+.018*breath+.54*dive,.066*stride+.031*Math.sin(t*1.52),.017*Math.sin(t))
    for(let side=0;side<2;side++){
      const s=side?1:-1,active=gpt||gem?side:!side,idx=3+side*2
      const gesture=cast+.28*sat(a.ads||0)
      bones[idx].rotation.set((active?.09:gem?-.11:-.36)*stride*s+.016*breath+.31*dive+(active?.33*gesture+.29*pitch:0),
        active?s*.38*gesture:0,-s*(.092*lift+.14*cast+(active?.73:1.07)*dive))
      bones[idx+1].rotation.set((active?-.46*gesture:.16*walk)+.019*Math.sin(t*2.8+s),.035*stride,0)
      if(open){
        bones[idx].quaternion.slerp(arms[side].upper,open)
        bones[idx+1].quaternion.slerp(arms[side].lower,open)
      }
      const {i,length,shin,thigh,calf}=legs[side]
      const moving=Math.max(walk,fall,lift,dive,open,crouch)
      const foot=rest[i+2]
      toe.copy(foot).lerp(v.set(-.136*s,.10,0),moving)
      const swing=walk*Math.max(0,Math.sin(phase)*s)
      const dx=a.moveX||0,dz=a.moveZ||0,yaw=a.yaw||0,speed2=Math.hypot(dx,dz)
      const forward=speed2<.01?1:-(dx*Math.sin(yaw)+dz*Math.cos(yaw))/speed2
      const lateral=speed2<.01?0:(dx*Math.cos(yaw)-dz*Math.sin(yaw))/speed2
      const reach=stride*s*(.105+.024*speed)*(1-.56*crouch)
      toe.z-=reach*forward
      toe.x+=reach*lateral
      toe.y+=swing*(.128+.012*speed)+lift*(active?.226:.095)+open*.079+dive*.46
      toe.z+=.19*lift+.71*dive+.18*open-.78*fall
      toe.x-=.14*dive*s
      v.copy(bones[i].position).applyQuaternion(hip.quaternion).add(hip.position)
      axis.subVectors(toe,v)
      const span=Math.min(length+shin,Math.max(.02,axis.length()))
      axis.normalize()
      const along=(length*length-shin*shin+span*span)/(2*span)
      const bend=Math.sqrt(Math.max(0,length*length-along*along))
      pole.set(-.21*s,0,-1)
      pole.addScaledVector(axis,-pole.dot(axis)).normalize()
      knee.copy(axis).multiplyScalar(along).addScaledVector(pole,bend)
      q.setFromUnitVectors(thigh,knee.normalize())
      r.setFromUnitVectors(calf,axis.multiplyScalar(span).addScaledVector(knee,-length).normalize())
      bones[i].quaternion.copy(hip.quaternion).invert().multiply(q)
      bones[i+1].quaternion.copy(q).invert().multiply(r)
      bones[i+2].quaternion.copy(r).invert().multiply(q.setFromEuler(e.set(-.53*swing-.48*lift-.82*dive,.092*stride,0)))
      const tw=(t+s+4)%4.4-.29
      bones[19+side].rotation.z=s*(.035*breath+.18*Math.exp(-tw*tw*84))
    }
    const wind=.5+motion
    bones[13].rotation.set(-.13*motion-.45*crouch,.086*Math.sin(t*2.1),.054*breath)
    bones[14].rotation.set(.17*wind*Math.sin(t*2.1-.5),.19*Math.cos(t*2.3-.34),.09*wind*Math.sin(t*2.6))
    bones[15].rotation.set(.046*wind*Math.sin(t*2.3),.092*wind*Math.sin(t*2),.043*wind*breath)
    bones[16].rotation.set(-.19*motion,.19*Math.sin(t*1.83),.097*Math.cos(t*2.42))
    bones[17].rotation.set(-.31*motion-.24*crouch,.072*breath,.038*stride)
    bones[17].scale.y=1-.46*crouch-.75*fall
  }
}

export function coutureModel(id,textures,shadow){
  const shared=loaded.get(id)
  if(!shared)return null
  const {geo,ramps}=shared
  const layout=layouts[sizes.indexOf(id)]
  const rest=[[0,0,94],[0,0,108],...layout.slice(0,11),[0,8,96],[-32,17,90],[0,5,158],[-3,8,140],[0,4,108],[0,0,96],[-8,0,162],[8,0,162]].map(vector)
  const group=new T.Group(),pose=new T.Vector4(),ambient=new T.Vector3(1,1,1)
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),pose:{value:pose},ambient:{value:ambient},
    atlas:{value:textures['couture-'+id.toLowerCase()]},ramps:{value:ramps},weave:{value:textures['couture-weave']},
    spark:{value:new T.Color(id==='GPT'?0x69c7ff:id==='Gemini'?0xd482ff:0xffba36)}}
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,vertexColors:true,side:T.DoubleSide,fog:true,toneMapped:false})
  const figure=new T.SkinnedMesh(geo,material)
  figure.name=id
  group.name='Celestial / '+id
  const bones=rest.map(()=>new T.Bone())
  bones.forEach((bone,i)=>{
    const parent=roots[i]
    bone.position.copy(rest[i])
    if(parent>=0)bone.position.sub(rest[parent])
    const anchor=parent<0?figure:bones[parent]
    anchor.add(bone)
  })
  figure.bind(new T.Skeleton(bones))
  figure.boundingSphere=new T.Sphere(new T.Vector3(0,.93,0),1.96)
  const disc=shadow()
  group.add(figure,disc)
  const anim=animate(id,bones,rest,pose,ambient)
  const targets=layout.slice(11).map((xyz,i)=>vector(xyz).sub(rest[4+i*2]))
  let disposed=false
  function mount(hand,out=new T.Vector3()){
    if(disposed||!figure.visible||!group.visible)return null
    const i=hand==='left'||hand===-1?1:0
    out.copy(targets[i])
    for(let j=4+i*2;j>=0;j=roots[j])out.applyQuaternion(bones[j].quaternion).add(bones[j].position)
    return out.multiply(group.scale).applyQuaternion(group.quaternion).add(group.position)
  }
  function update(a,t=0,dt=0,weather){
    figure.visible=a.alive!==false||(a.death??2)<1.23
    disc.visible=figure.visible&&!a.flying&&a.grounded!==false&&(!a.drop||a.drop.stage==='landed')
    if(figure.visible)anim(a,t,dt,weather)
  }
  function dispose(){
    if(disposed)return
    disposed=true
    figure.skeleton.dispose()
    material.dispose()
    disc.geometry.dispose()
    disc.material.dispose()
    group.clear()
  }
  update({preview:true})
  return {group,mount,update,dispose,castingHand:id==='Claude'?'right':'left'}
}
