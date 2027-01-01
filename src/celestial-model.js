import {loadCouture,coutureModel} from './couture.js'
import * as T from 'three'
import {airPosture} from './airlift.js'
import {atelier,mix,tau,ease,sat} from './celestial-body-mesh.js'
import {celestialLight} from './celestial-body-light.js'
import {finish} from './celestial-body-finish.js'
import {makeHead} from './celestial-body-head.js'
import {makePlumes} from './celestial-body-plumes.js'
import {makeCoat} from './celestial-body-coat.js'
import {anchors,makeLimbs} from './celestial-body-limbs.js'

const types=['GPT','Gemini','Claude']
export const celestialBodyMaps=types.map(id=>'celestial-body-'+id.toLowerCase())
const templates=new Map()
const sides=[-1,1]
const pi=Math.PI
const down=new T.Vector3(0,-1,0)

const pending=new Map()
function* assembleTemplate(id){
  const mesh=atelier()
  anchors(mesh)
  yield
  makeCoat(mesh,id)
  yield
  makeLimbs(mesh,id)
  yield
  const head=makeHead(mesh,id)
  yield
  makePlumes(mesh,id,head)
  yield
  if(!templates.has(id)){
    const source=mesh.result()
    source.references=0
    templates.set(id,source)
  }
}

export function prepareCelestialModel(id){
  if(!types.includes(id))return Promise.reject(new RangeError('Unknown celestial character'))
  if(typeof document!=='undefined')return loadCouture(id)
  if(templates.has(id))return Promise.resolve()
  if(!pending.has(id)){
    const build=async()=>{
      const parts=assembleTemplate(id)
      do{
        await (globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0)))
      }while(!templates.has(id)&&!parts.next().done)
    }
    pending.set(id,build().finally(()=>pending.delete(id)))
  }
  return pending.get(id)
}

function template(id){
  if(!templates.has(id)){
    const parts=assembleTemplate(id)
    while(!parts.next().done){}
  }
  const source=templates.get(id)
  source.references++
  return source
}

function assemble(figure,layout){
  const nodes={},origins={}
  const bones=layout.map(({key,parent,at})=>{
    const bone=nodes[key]=new T.Bone()
    bone.name=key
    const origin=origins[key]=new T.Vector3(...at).multiplyScalar(.001)
    bone.position.copy(origin)
    if(parent)bone.position.sub(origins[parent])
    const base=nodes[parent]??figure
    base.add(bone)
    return bone
  })
  figure.bind(new T.Skeleton(bones))
  figure.boundingSphere=new T.Sphere(new T.Vector3(0,.91,0),1.86)
  return nodes
}

function shadowDisk(){
  const shadow=new T.Mesh(new T.PlaneGeometry(1.14,.8).rotateX(-pi*.5),
    new T.ShaderMaterial({
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      vertexShader:`
        varying vec2 delta;
        void main(){
          delta=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 delta;
        void main(){
          float a=clamp(1.-dot(delta,delta),0.,1.);
          gl_FragColor=vec4(.011,.007,.017,a*a*.38);
          #include <colorspace_fragment>
        }`
    }))
  shadow.position.y=.021
  shadow.renderOrder=-1
  return shadow
}

function animator(id,b,pose,palms){
  const euler=new T.Euler(0,0,0,'YXZ')
  const q1=new T.Quaternion(),q2=new T.Quaternion(),spin=new T.Quaternion(),inverse=new T.Quaternion()
  const a=new T.Vector3(),z=new T.Vector3(),pole=new T.Vector3(),axis=new T.Vector3()
  const stop=new T.Vector3(),elbow=new T.Vector3(),arm=new T.Vector3(),center=new T.Vector3(),goal=new T.Vector3()
  const air={},gpt=id==='GPT',gem=id==='Gemini',active=gpt?-1:1
  let walk=0,float=0,gait=0,cast=0,previous=-1
  function solve(upper,lower,base,len1,len2,px,py,pz){
    axis.subVectors(z,a)
    const reach=Math.max(.045,Math.min(len1+len2-.00018,axis.length()))
    axis.normalize()
    stop.copy(a).addScaledVector(axis,reach)
    const along=(len1**2-len2**2+reach**2)/(2*reach)
    const bend=Math.sqrt(Math.max(0,len1**2-along**2))
    pole.set(px,py,pz)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    elbow.copy(a).addScaledVector(axis,along).addScaledVector(pole,bend)
    q1.setFromUnitVectors(down,arm.subVectors(elbow,a).normalize())
    q2.setFromUnitVectors(down,arm.subVectors(stop,elbow).normalize())
    upper.quaternion.copy(inverse.copy(base).invert()).multiply(q1)
    lower.quaternion.copy(inverse.copy(q1).invert()).multiply(q2)
  }
  function end(node,x,y,r){
    node.quaternion.setFromEuler(euler.set(x,y,r))
    node.quaternion.premultiply(inverse.copy(q2).invert())
  }
  function update(actor,time,dt){
    const t=Number.isFinite(time)?time:0,step=Math.min(.1,Math.max(0,dt||0))
    const seed=types.indexOf(id)*.81+(actor.id??0)*1.91,clock=t+seed
    const preview=actor.preview===true
    const flight=actor.drop&&airPosture(actor,t,air)
    const open=flight?.open??0,dive=flight?.dive??0
    const dying=actor.alive===false?(actor.death??2):0
    const fall=ease(.055,.72,dying),alive=1-fall
    const crouch=sat(actor.crouch||0)*alive
    const speed=preview||flight?0:Math.min(9,Math.max(actor.speed??0,0))
    const lift=actor.flying&&!flight?1:0
    const feet=alive*(1-lift)
    const fast=ease(2.4,6.1,speed)
    const fire=actor.fire??9
    const pulse=actor.channel>0?1:1-ease(gpt?.082:.12,gpt?.26:.59,fire)
    const aim=sat(actor.ads||0)
    const fresh=previous<0||t<previous||t-previous>1
    const blend=fresh?1:1-Math.exp(-step*16)
    previous=t
    walk+=(ease(.06,1.33,speed)*feet-walk)*blend
    float+=(lift*alive-float)*blend
    cast+=(pulse*alive-cast)*(fresh?1:1-Math.exp(-step*(pulse>cast?36:12)))
    gait=(gait+step*(.91+speed*.214)*walk)%1
    const wave=Math.cos(gait*tau),bounce=Math.sin(gait*2*tau)
    const breath=Math.sin(clock*2.44),pulseTime=Math.sin(clock*3.37)
    const blink=(t+seed*.53+1.44)%(3.8+.13*seed)
    const hit=1-ease(.02,.199,actor.hit??8)
    pose.set(Math.max(ease(0,.061,blink)*(1-ease(.103,.203,blink)),hit*.47,fall),hit,ease(.82,1.23,dying),cast)
    const pitch=Math.max(-1,Math.min(1,actor.pitch||0)),yaw=actor.yaw||0
    const vx=actor.moveX||0,vz=actor.moveZ||0,len=Math.hypot(vx,vz)
    const ahead=len<.01?1:-(vx*Math.sin(yaw)+vz*Math.cos(yaw))/len
    const sideways=len<.01?0:(vx*Math.cos(yaw)-vz*Math.sin(yaw))/len
    const jumping=actor.grounded===false&&!flight?(1-float)*alive:0
    const hipY=flight?flight.hip:.9315+.0021*breath-(.036+.035*fast+.019*bounce)*walk-.497*crouch+
      .062*float+.02*float*breath-.037*jumping-.728*fall
    const lean=flight?flight.lean:(-.013-.12*walk-.123*fast*walk-.23*crouch-.19*float*fast-.071*cast+.096*hit)*alive+1.46*fall
    const twist=flight?0:active*(-.154-.041*breath+.102*cast)+.106*wave*walk
    const roll=flight?flight.bank:-active*.037*(1-walk)+.033*wave*walk-.103*sideways*(walk+float)
    const hips=b.hips,chest=b.chest
    hips.position.set(.024*wave*walk+.022*active*(1-walk),hipY,crouch*.093+.085*fall)
    hips.rotation.set(.67*dive*lean+.41*fall,flight?0:active*.077-.074*wave*walk,.015*wave*walk,'YXZ')
    spin.setFromEuler(euler.set(lean,twist,roll))
    chest.quaternion.copy(hips.quaternion).invert().multiply(spin)
    center.copy(chest.position).applyQuaternion(hips.quaternion).add(hips.position)
    b.head.quaternion.setFromEuler(euler.set(
      flight?lean*.57:Math.max(-.51,Math.min(.55,pitch*.77))-.029+.012*breath+.061*hit+1.43*fall,
      -.034*wave*walk+.032*Math.sin(clock*1.35)+(preview?.072*active:0),
      roll*.29+active*(preview?.052:.021)+.022*Math.sin(clock*.85)))
    b.head.quaternion.premultiply(inverse.copy(spin).invert())
    for(const s of sides){
      const hero=s===active
      const shoulder=b['arm'+s],lower=b['fore'+s],hand=b['hand'+s]
      a.copy(shoulder.position).applyQuaternion(spin).add(center)
      const swing=s*wave*walk
      let angle=.18,yawHand=s*1.24,rollHand=s*.01,curl=.12
      if(flight){
        z.set(s*(.248+.399*dive),.396+.277*dive+s*flight.sway*dive,-.214+.158*dive)
        z.lerp(goal.set(s*.309,hipY+.825,-.117),open)
        angle=.15-.91*dive-2.65*open
        yawHand=s*.07
        rollHand=-s*(.21+.82*dive)
        curl=.48+.65*open
      }else if(hero){
        const level=Math.max(cast,.52*aim)
        const advance=gpt?.513:gem?.491:.415
        const distance=mix(gpt?.267:gem?.29:.343,advance,level)
        z.set(s*mix(gpt?.337:gem?.30:.247,.211,level)+float*(.129-.048*level),
          a.y+mix(gpt?-.135:gem?-.013:-.175,-.044,level)+float*.041+.014*pulseTime+.032*swing+distance*Math.sin(pitch)*(.51+.49*level),
          a.z-distance*Math.cos(pitch*.8)+.037*swing)
        angle=(gem?2.68:1.63)+(gpt?-.49:gem?-1.37:.052)*level+.49*pitch+.028*breath
        yawHand=-s*(.231-.165*level)
        rollHand=s*(.043+.038*pulseTime)
        curl=gem?1.14-.95*level:.14+.11*cast
      }else{
        z.set(s*(.256+.034*breath+.241*float+.142*cast),a.y-.502+.048*walk+.122*float+.104*cast,a.z-.066+.261*swing+.214*float)
        if(gem){
          const rest=(1-walk)*(1-float)*(1-cast)
          z.lerp(goal.set(s*.171,hipY+.113,-.077),rest)
          angle+=rest*.69
          rollHand-=s*.74*rest
        }
        if(!gpt&&!gem){
          z.lerp(goal.set(s*.343,a.y+.266+.213*Math.sin(pitch),a.z-.336),cast)
          angle+=1.79*cast
          yawHand*=1-.66*cast
          rollHand+=s*.22*cast
        }
        angle+=.36*walk-.59*swing-.45*float
        rollHand+=s*.43*float
        curl+=.56*walk
      }
      z.lerp(goal.set(.39*s,.16,.39),fall)
      solve(shoulder,lower,spin,.274,.262,s*(gem&&!hero?1.4:.62),hero?-1:-.56,.63)
      end(hand,angle,yawHand,rollHand)
      q1.copy(q2).multiply(hand.quaternion)
      palms[s].set(gem&&hero?-.015:0,-.055,-.018).applyQuaternion(q1).add(stop)
      b['index'+s].rotation.set(.276-.18*cast,s*.094,s*.22*(1-cast))
      b['fingers'+s].rotation.x=curl
      b['tips'+s].rotation.x=curl*.8
      const thigh=b['thigh'+s]
      a.copy(thigh.position).applyQuaternion(hips.quaternion).add(hips.position)
      const phase=(gait+(s===1?.5:0))%1
      const stride=.546-fast*.167
      const pass=sat((phase-stride)/(1-stride)),up=Math.sin(pi*pass)*walk
      const advance=walk*(.157+.129*fast)*(phase<stride?1-2*phase/stride:2*ease(0,1,pass)-1)*(1-.61*crouch)
      const stance=.135+(hero?.014:.002)+.054*crouch
      z.set(s*Math.max(.10,stance+s*advance*sideways),.099+up*(.123+.132*fast),s*.039*(1-walk)+advance*ahead-(hero?.279:-.041)*crouch)
      let toe=(-.53+.69*pass)*up
      if(flight){
        z.set(s*(.151+.118*dive+.026*open),.103+dive*(1.106+s*flight.sway)+open*(.143-s*flight.sway),s*.13*(1-dive)+dive*.55-open*.157)
        toe=-1.64*dive-.22*open
      }else{
        const hover=float+jumping*.58
        z.lerp(goal.set(s*(.139+.027*pulseTime),hipY-(hero?.55:.74)+.046*pulseTime,.165+(hero?.22:.076)+.137*fast),hover)
        toe-=hover*(hero?.92:.63)
      }
      z.lerp(goal.set(.196*s,.136,-.642+s*.065),fall)
      solve(thigh,b['calf'+s],hips.quaternion,.419,.418,s*.193,-.93*dive+fall,-1+1.39*dive)
      end(b['foot'+s],toe,-.17*s+.10*walk*sideways,s*(.33*fall+.08*float))
      if(id==='Claude'){
        const breeze=.098*walk+.173*float
        const drape=crouch+fall,free=1-drape
        const coat=b['coat'+s]
        coat.rotation.set((-breeze-.033*breath+.11*swing)*free-.41*fall-.142*dive,.058*Math.sin(clock*1.94+s),s*(.048+.055*cast+.045*drape+.61*dive))
        coat.scale.set(1+.21*drape,1-(.482+.085*walk)*crouch-.745*fall-.21*dive,1+.154*drape)
        b['skirt'+s].rotation.set(-breeze*free+.066*Math.sin(clock*2.56+s)-.019*drape+.234*dive,.113*Math.cos(clock*1.91+s),s*(.054*breath+.05*drape))
        b['tip'+s].rotation.x=.16*Math.cos(clock*2.74+s)-.11*float-.079*drape
      }
      if(gem){
        const flick=Math.exp(-(((t+s+5)%4.63-.26)**2)*91)
        b['ear'+s].rotation.set(.04*breath-.117*cast,.076*s*pulseTime,s*(.19*flick+.045*breath))
      }
    }
    const wind=.44+walk*.47+.51*float+.17*cast
    for(let i=0;i<7;i++){
      const phase=clock*2.81-.77*i
      const mane=b['mane'+i],tail=b['tail'+i],wrap=b['wrap'+i]
      if(mane)mane.rotation.set(wind*.067*Math.cos(phase)-.064*walk-(i===0?fall*(gem?1.925:2.26):0),.063*wind*Math.sin(phase*.87)-(gem&&i===0?1.34*float:0),wind*.053*Math.sin(phase))
      if(tail)tail.rotation.set(wind*.082*Math.sin(phase*.84)-.055*float-(i===0?(gpt?.648:.126)*crouch+(gpt?1.71:1.17)*fall:0),.096*Math.sin(phase*.65)-.017*walk,.049*Math.cos(phase*.76))
      if(wrap)wrap.rotation.set(-.135*(walk+float)+.113*Math.sin(phase)-(i===0?2.47*fall:0),.112*Math.cos(phase*.66)-(i===0?.84*float:0),.127*Math.cos(phase+.36))
    }
  }
  return update
}

export function createCelestialModel(id,textures={}){
  const index=types.indexOf(id)
  if(index<0)throw new RangeError('Unknown celestial character')
  const fitted=coutureModel(id,textures,shadowDisk)
  if(fitted)return fitted
  const group=new T.Group(),source=template(id)
  const {material,pose,ambient}=finish(id,textures,celestialBodyMaps[index])
  const figure=new T.SkinnedMesh(source.geometry,material)
  const nodes=assemble(figure,source.bones),shadow=shadowDisk()
  const palms={1:new T.Vector3(),'-1':new T.Vector3()}
  const animate=animator(id,nodes,pose,palms)
  group.name='Celestial / '+id
  figure.name=id
  group.add(figure,shadow)
  let discarded=false
  function mount(hand,out=new T.Vector3()){
    if(!group.visible||!figure.visible||discarded)return null
    const which=hand==='left'||hand===-1?-1:hand==='right'||hand===1?1:id==='GPT'?-1:1
    return out.copy(palms[which]).multiply(group.scale).applyQuaternion(group.quaternion).add(group.position)
  }
  function update(actor,time=0,dt=0,weather){
    figure.visible=actor.alive!==false||(actor.death??2)<1.23
    shadow.visible=figure.visible&&!actor.flying&&actor.grounded!==false&&(!actor.drop||actor.drop.stage==='landed')
    if(figure.visible){
      celestialLight(ambient,actor.inside,weather)
      animate(actor,time,dt)
    }
  }
  function dispose(){
    if(discarded)return
    discarded=true
    figure.skeleton.dispose()
    material.dispose()
    shadow.geometry.dispose()
    shadow.material.dispose()
    if(!--source.references){
      source.geometry.dispose()
      templates.delete(id)
    }
    group.clear()
  }
  update({preview:true})
  return {group,update,mount,dispose}
}
