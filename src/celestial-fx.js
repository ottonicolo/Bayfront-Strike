import * as T from 'three'
import {divinities,powers} from './divinity.js'
import {spellInView} from './divine-combat.js'
import {sameSpace,surfaceAt,spaceRay} from './storeys.js'
import {building} from './places.js'
import {weatherAt} from './weather.js'
import {celestialLight} from './celestial-body-light.js'
import {aimPoint} from './perspective.js'
import {armSculpture,celestialObjects,celestialFinish} from './celestial-fx-form.js'
import {spells} from './celestial-fx-light.js'

const {sin,cos,PI,min,max,exp}=Math
const turn=2*PI
const point=()=>new T.Vector3()
const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0)
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)
const clamp=x=>min(1,max(0,x))
const curve=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)
const title=['Prism','Astral star','Solar codex']
const live=a=>a?.alive&&a.active!==false&&!a.inactive&&(!a.drop||a.drop.stage==='landed')
const meteorInView=(a,view)=>a?.meteor&&a.divinity==='Gemini'&&sameSpace(a,view)&&sameSpace(a.meteor,view)
const hash=x=>{const r=sin(x*73.231+16.12)*4235.825;return r-Math.floor(r)}

function rig(kind,geometries,textures,arm){
  const group=new T.Group(),material=celestialFinish(textures,kind),pose=material.uniforms
  const artifact=new T.Mesh(geometries[kind],material)
  const leaf=kind===2&&new T.Mesh(geometries[3],material)
  const hand=arm&&new T.Mesh(arm,material),assist=arm&&new T.Mesh(armSculpture(kind,true),material)
  artifact.name=title[kind]
  group.name=divinities[kind]+(arm?' · First person':' · Relic')
  group.add(artifact)
  if(leaf){
    leaf.name='Turning page'
    artifact.add(leaf)
  }
  if(arm){
    hand.name='Casting hand'
    assist.name='Guiding hand'
    group.add(hand,assist)
  }
  group.visible=false
  const mount=point(),focus=point(),d=point(),ray=point()
  let act=0,ready=1,force=0,release=0,tilt=0
  function gesture(a,t){
    const power=powers[divinities[kind]]
    const cd=min(power.cooldown,max(0,a.cooldown||0)),age=power.cooldown-cd
    const holding=a.channel>0?1:0
    ready=1-cd/power.cooldown
    const charge=curve(ready,.62,1)
    const wind=1-curve(age,.045,.149)
    release=curve(age,.018,.12)*(1-curve(age,.18,.69))
    act=max(holding*(.92+.08*sin(t*27)),min(1,wind*.62+release*.87))
    force=release-.56*wind
    tilt=curve(age,.05,.47)*(1-curve(age,.51,.58))
    pose.act.value=act
    pose.charge.value=max(.16+.13*ready+.71*charge,act)
    pose.flex.value=clamp((kind===1?.01:.13)+.043*sin(t*2.21)+(kind===1?1.14:.78)*act+.164*(a.ads||0))
    pose.stamp.value=t
    if(leaf){
      leaf.visible=age<.484
      const progress=curve(age,0,.48)
      leaf.rotation.z=2.663*progress
      pose.turn.value=sin(progress*PI)
    }
  }
  function arrange(a,t,k,yaw,light){
    const air=a.flying?1:0
    const h=pose.charge.value
    const pulse=.5+.5*sin(2.5*t)
    const spin=t*(.89+air*.37)
    const flare=kind===1?max(.11,1-curve(1-ready,.01,.045)*(1-curve(ready,.18,.98))):1
    const scale=k*(kind===2?1:(.81+.19*h+.027*pulse+.16*act)*flare)
    artifact.position.copy(mount)
    artifact.scale.setScalar(scale)
    if(kind===0)artifact.rotation.set(.37+.24*sin(spin),spin+.41*act,.22+sin(t*1.47)*.18)
    if(kind===1)artifact.rotation.set(.13*cos(t*1.7),yaw-.24+.21*sin(t*1.71),.17*sin(spin*2)+.43*release,'YXZ')
    if(kind===2)artifact.rotation.set((arm?.51:.31)+.03*sin(spin)-.136*release,yaw-.22,.024*sin(spin)-.084*tilt,'YXZ')
    focus.copy(mount)
    if(kind===2){
      focus.y+=.083*k
      focus.z-=.018*k
    }
    const halo=(kind===2?.064:.12)*k
    const size=halo*(.84+h*.17+act*.58)
    light.glow(focus,size,kind,(.18+.22*pulse)*h+.27*act)
    const ring=kind===2?.052:kind===0?.078:.084
    d.copy(focus)
    d.y-=(kind===2?.045:.049)*k
    const active=(.31+.36*h+.23*act)*(.87+.13*pulse)
    light.seal(d,ring*k*(.74+ready*.31+act*.31),kind,active,spin,up)
    if(act>.02||kind===2){
      light.seal(focus,(.084+.034*act)*k,kind,kind===2?.39*h+.42*act:.61*act,-spin)
    }
    if(kind===2)light.glint(focus,k*(.012+.004*pulse+.029*act),kind,.51+.5*h,.078*sin(spin))
    if(kind===1){
      ray.set(.11,1,.37).normalize()
      light.ring(focus,.073*k,kind,.48*h,spin,ray)
    }
    const count=arm?12:7
    for(let j=0;j<count;j++){
      const seed=j*2.4+.3,phase=(j/count+t*(.24+.11*hash(j)))%1
      const angle=spin*1.46+seed
      const radius=k*(.046+.05*hash(j))*(1+.36*act)*(.76+.17*cos(phase*turn))
      const lum=sin(phase*PI)
      d.set(radius*cos(angle),k*(phase-.51)*.16,radius*sin(angle)).add(focus)
      const r=(.003+.008*hash(j+5.16))*k*(.78+h*.32+.49*act)
      if(j%3===0)light.petal(d,r,kind,lum*active,angle)
      else light.glint(d,r,kind,lum*active*1.53,.16*sin(angle))
    }
  }
  function first(a,t,camera,motion,light,daylight){
    pose.ambient.value.copy(daylight)
    gesture(a,t)
    group.visible=true
    const air=motion.air,run=motion.run,ads=clamp(a.ads||0)
    const side=kind===0?-1:1
    const w=min(camera.aspect,2.17),span=Math.tan(camera.fov*PI/360)
    const k=min(1,w/1.25)*(.987-.075*ads)
    const bob=sin(t*1.92)*.003+sin(motion.phase*2)*motion.walk*.005
    const sway=cos(t*1.62)*.004+cos(motion.phase)*motion.walk*.011
    const reach=force*.047+.015*ads
    const z=(kind===2?.535:.471)+reach
    const x=w*z*span*((kind===2?.649:kind===1?.581:.637)+.05*ads-.068*force+.064*air)+sway*k
    const y=-z*span*((kind===2?.713:kind===1?.732:.684)+.082*run+.094*ads-.054*act+.024*air)+bob*k
    hand.position.set(x*side,y,-z)
    hand.scale.set(k*side,k,k)
    hand.rotation.set((kind===2?-.12:kind===1?.016:.11)+.035*act+.045*air,side*((kind===1?.735:.86)+force*.045+.045*sin(t*1.44)),side*((kind===2?.095:kind===1?.28:.447)+motion.walk*.021*sin(motion.phase)),'YXZ')
    const assisting=max(.75*air,act,release)
    assist.visible=assisting>.02
    if(assist.visible){
      assist.scale.set(-side*k*.93,k*.93,k*.93)
      assist.position.set(-side*w*span*.527*(.78-.12*assisting),-.527*span*(1.48-.6*assisting)+bob,-.527-.046*release)
      assist.rotation.set(.246+.07*force,-side*(.78+.04*release),side*(-1.31+.19*act),'YXZ')
    }
    mount.set(side*(x-k*(kind===2?.051:.072)),y+k*(kind===2?.077:.131)+.004*sin(t*2.53),-z-k*(kind===2?.088:.066))
    if(kind===1){
      hand.updateMatrix()
      mount.set(.032+.016*pose.flex.value,.054,-.137).applyMatrix4(hand.matrix)
      mount.y+=k*(.082+.004*sin(t*2.6))
    }
    arrange(a,t,k,0,light)
    return focus
  }
  function third(a,t,position,light,daylight){
    pose.ambient.value.copy(daylight)
    gesture(a,t)
    group.visible=true
    mount.copy(position)
    mount.y+=(kind===2?.045:kind===1?.151:.136)+.009*sin(t*2.6)+.018*act
    arrange(a,t,kind===2?1.14:1.32,a.yaw||0,light)
    if(a.flying){
      const x=cos(a.yaw||0),z=-sin(a.yaw||0)
      d.copy(a.position)
      d.y-=.041
      light.seal(d,.518,kind,.47+.081*sin(t*3.13),t*.69,up)
      for(let i=0;i<9;i++){
        const phase=(i/9+t*.73)%1,theta=i*2.4+t*1.22
        const spread=.262+.15*hash(i)
        ray.set(spread*cos(theta),.11-.73*phase,spread*sin(theta)).add(d)
        ray.x-=(a.moveX||0)*.043*phase
        ray.z-=(a.moveZ||0)*.043*phase
        light.glint(ray,.023+.026*hash(i*7.27),kind,.69*sin(phase*PI),theta)
      }
      for(const side of [-1,1]){
        d.copy(a.position)
        d.x+=side*x*.122
        d.z+=side*z*.122
        d.y+=.104
        ray.copy(d)
        ray.x-=(a.moveX||0)*.064
        ray.z-=(a.moveZ||0)*.064
        ray.y-=.45+max(0,a.vy||0)*.03
        light.tail(ray,d,.121,kind,.56,t)
      }
    }
    return focus
  }
  return {kind,group,first,third,focus}
}

function trailState(){
  return {
    age:0,duration:0,id:-1,kind:-1,phase:'',solid:false,radius:0,hit:-1,
    start:point(),point:point(),origin:point(),dir:point(),length:0,floor:undefined
  }
}

export function createCelestialFx(textures={}){
  const group=new T.Group(),scene=new T.Scene(),camera=new T.PerspectiveCamera(57,16/9,.017,6)
  group.name='Celestial rites'
  scene.name='Celestial casting'
  const atlas=textures['celestial-fx-relay']
  const light=spells(group,atlas),glints=spells(scene,atlas,96)
  const objects=celestialObjects()
  const first=divinities.map((name,k)=>{
    const view=rig(k,objects,textures,armSculpture(k))
    scene.add(view.group)
    return view
  })
  const remote=new Map(),origins=new Map(),local=point(),daylight=new T.Vector3(1,1,1)
  const events=Array.from({length:32},trailState)
  const motion={air:0,walk:0,phase:0,run:0}
  const cache=new T.Matrix4(),eye=point(),probe=point(),mount=point(),a=point(),b=point(),u=point(),n=point(),r=point()
  let selected=null,used=0,room=null,warming=0
  function reset(){
    selected=null
    used=0
    room=null
    origins.clear()
    for(const item of first)item.group.visible=warming>0
    for(const item of remote.values())item.group.visible=false
    motion.air=motion.run=motion.phase=motion.walk=0
    light.clear()
    glints.clear()
  }
  function project(focus,world){
    const distance=.44*group.matrixWorld.getMaxScaleOnAxis()
    const half=distance*Math.tan(world.fov*PI/360)
    local.copy(focus).project(camera)
    local.set(local.x*half*world.aspect,local.y*half,-distance)
    return local.applyMatrix4(world.matrixWorld).applyMatrix4(cache)
  }
  function equip(actor){
    const k=divinities.indexOf(actor?.divinity)
    if(k<0)return
    const key=actor.id*3+k
    if(!remote.has(key)){
      const view=rig(k,objects,textures,null)
      group.add(view.group)
      remote.set(key,view)
    }
    return remote.get(key)
  }
  function models(game,dt,third,world,roster,weather){
    const viewer=game.view,t=game.time||0
    const aspect=world?.aspect||16/9
    if(aspect>0&&Number.isFinite(aspect)&&camera.aspect!==aspect){
      camera.aspect=aspect
      camera.fov=57+14*clamp((1.3-aspect)/.93)
      camera.updateProjectionMatrix()
    }
    selected=third||!live(viewer)?null:first[divinities.indexOf(viewer.divinity)]
    for(const view of first)view.group.visible=warming>0||view===selected
    for(const view of remote.values())view.group.visible=false
    origins.clear()
    if(world?.isPerspectiveCamera){
      group.updateWorldMatrix(true,false)
      cache.copy(group.matrixWorld).invert()
      eye.setFromMatrixPosition(world.matrixWorld).applyMatrix4(cache)
    }else eye.copy(viewer.position).y+=1.61
    const sky=weather??(game.serverTime!=null||game.seed!=null||game.startingSeed!=null?weatherAt(game):null)
    celestialLight(daylight,viewer.inside,sky)
    if(selected){
      const recovery=1-exp(-min(.1,dt)*12)
      motion.phase+=dt*min(12,(viewer.speed||0)*2.23)
      motion.walk+=((viewer.grounded?clamp((viewer.speed||0)/5):0)-motion.walk)*recovery
      motion.air+=((viewer.flying?1:0)-motion.air)*recovery
      motion.run+=((viewer.sprint?1:0)-motion.run)*recovery
      const tip=selected.first(viewer,t,camera,motion,glints,daylight)
      if(world?.isPerspectiveCamera)origins.set(viewer.id,project(tip,world))
    }
    if(roster?.mount)for(const actor of game.actors){
      const k=divinities.indexOf(actor?.divinity)
      if(k<0||!live(actor)||actor===viewer&&!third||!sameSpace(actor,viewer))continue
      const hand=roster.castingHand?.(actor.id)??(k===0?'left':'right')
      const place=roster.mount(actor.id,hand,mount)
      if(!valid(place))continue
      const view=equip(actor)
      origins.set(actor.id,view.third(actor,t,place,light,daylight))
    }
    glints.upload()
  }

  function discard(i){
    const removed=events[i]
    events[i]=events[--used]
    events[used]=removed
  }
  function active(id,phase){
    for(let i=0;i<used;i++)if(events[i].id===id&&events[i].phase===phase)return i
    return -1
  }
  function consume(game,e){
    const actor=game.actors[e.id],k=divinities.indexOf(e.divinity)
    if(k<0||!actor||!spellInView(game,e)||!valid(e.start)||!valid(e.point))return
    if(k===0?e.phase!=='beam':e.phase!=='impact'&&(k!==1||e.phase!=='launch'))return
    if(e.phase==='launch'&&!meteorInView(actor,game.view))return
    const previous=active(e.id,k===0?'beam':'launch')
    if(previous>=0)discard(previous)
    if(used===events.length)discard(0)
    const item=events[used++]
    const power=powers[e.divinity]
    item.id=e.id
    item.kind=k
    item.phase=e.phase
    item.solid=!!e.solid
    item.hit=e.target??-1
    item.start.copy(e.start)
    item.point.copy(e.point)
    const target=game.actors[item.hit]
    item.floor=e.phase==='impact'?(target&&sameSpace(target,game.view)?target.position.y:floorAt(game,item.point)):undefined
    item.dir.subVectors(item.point,item.start)
    item.length=item.dir.length()
    if(item.length>.00001)item.dir.multiplyScalar(1/item.length)
    else item.dir.copy(down)
    item.radius=power.radius
    item.age=min(.04,max(0,game.time-e.t||0))
    item.duration=e.phase==='beam'?power.interval+.062:e.phase==='launch'?item.length/power.speed:power.duration+.31
    const joint=origins.get(e.id)
    if(joint)item.origin.copy(joint)
    else{
      const yaw=actor.yaw||0
      r.set(cos(yaw),0,-sin(yaw))
      u.crossVectors(r,item.dir).normalize()
      item.origin.copy(item.start).addScaledVector(item.dir,.45).addScaledVector(r,k===0?-.24:.24).addScaledVector(u,-.138)
    }
  }
  function beam(e,t){
    const tip=origins.get(e.id)??e.origin
    const strength=1-curve(e.age,.095,e.duration)
    const pulse=.56+.43*sin(t*26)
    light.beam(tip,e.point,.083+.025*pulse,0,strength,t)
    if(!e.solid&&e.hit<0)return
    a.copy(e.point).addScaledVector(e.dir,-.072)
    light.glow(a,.48,0,.53*strength)
    light.flare(a,.446+.087*pulse,0,.85*strength,t*2.1)
    light.seal(a,.31+.114*pulse,0,.57*strength,-t*3,e.dir)
    for(let i=0;i<11;i++){
      const angle=i*2.4+t*1.56
      const age=(t*3.3+i/11)%1
      const radius=age*(.42+hash(i)*.27)
      b.set(cos(angle)*radius,.37*age+sin(i*23)*radius-age*age*.34,sin(angle)*radius).add(a)
      light.petal(b,.024+.017*age,0,strength*(1-age),angle)
    }
  }
  function comet(e,t){
    const phase=clamp(e.age/max(.0001,e.duration))
    const reach=min(1,phase*e.length/8)
    a.copy(e.start).lerp(e.point,phase)
    a.lerp(e.origin,(1-curve(e.age,0,.093))*(1-reach))
    b.copy(e.origin).lerp(a,max(0,1-8/max(1,phase*e.length)))
    light.tail(b,a,.387,1,.95,t)
    light.glow(a,.57,1,.67)
    light.flare(a,.448+.071*sin(t*11.6),1,1,t*2.17)
    light.glint(a,.245,1,1,t*4.03)
    light.seal(a,.352,1,.67,t*4.1,e.dir)
    r.crossVectors(e.dir,Math.abs(e.dir.y)>.915?b.set(1,0,0):up).normalize()
    u.crossVectors(e.dir,r).normalize()
    for(let j=0;j<13;j++){
      const f=(t*3.4+j/13)%1,offset=f*turn*1.2-t*8
      const scale=(.123+f*.19)*reach
      b.copy(a).addScaledVector(e.dir,-4.34*reach*f)
      b.addScaledVector(r,cos(offset)*scale).addScaledVector(u,sin(offset)*scale)
      light.glint(b,.059,1,1-f,offset)
    }
  }
  function floorAt(game,p){
    const house=game.view.inside&&game.arena?.id&&building(game.arena,game.view.place)
    const floor=house?surfaceAt(house,p):game.arena?.surface?.(p)??game.arena?.elevation?.(p.x,p.z)
    if(game.arena?.wallDistance&&!(Math.abs(p.y-floor)<.21)){
      probe.copy(p)
      probe.y+=.121
      const gap=spaceRay(game.arena,game.view,probe,down,.31)
      if(gap>.02&&gap<.26)return probe.y-gap
    }
    return floor
  }
  function placeSeal(p){
    const shift=min(.034,.047/max(.01,eye.y-p.y))
    p.lerp(eye,shift)
    return 1-shift
  }
  function sight(game,t){
    const viewer=game.view
    if(viewer.divinity!=='Claude'||game.phase!=='live'||!live(viewer)||viewer.cooldown>0||viewer.progress||
       !game.arena?.wallDistance||!Number.isFinite(viewer.pitch)||viewer.pitch>-.023)return
    const center=aimPoint(game)
    if(!valid(center))return
    const y=floorAt(game,center)
    if(!Number.isFinite(y)||Math.abs(center.y-y)>.21||eye.y<=center.y+.18)return
    const scale=placeSeal(center),radius=powers.Claude.radius*scale
    const pulse=.5+.5*sin(t*3.61)
    light.ring(center,radius/.905,2,.33+.12*pulse,-t*.15)
    light.seal(center,radius*.19,2,.41+.11*pulse,t*.36,up)
  }
  function impact(e,t){
    const k=e.kind,sun=k===2
    const age=e.age/e.duration,fade=1-curve(age,.32,1)
    const heat=1-curve(age,.073,.5)
    const bloom=curve(age,-.05,.42)
    const reach=1-(1-age)**4
    const radius=e.radius
    a.copy(e.point).addScaledVector(e.dir,-.104)
    b.copy(a)
    const floor=e.floor
    const level=Number.isFinite(floor)&&Math.abs(e.point.y-floor)<2.18
    const ground=level&&Math.abs(e.point.y-floor)<.21
    let scale=1
    if(ground){
      n.copy(up)
      b.copy(e.point)
      scale=placeSeal(b)
    }else{
      n.copy(e.dir).negate()
      if(level)b.y=floor+.078
    }
    const center=ground?b:a
    light.glow(center,(1.4+.86*bloom)*(sun?1.44:1),k,.61*heat+.21*fade,ground?up:null)
    light.flare(center,(.71+1.41*bloom)*(sun?1.43:1),k,.47*heat+.51*fade,sun?age*.34:age*3.4,ground?up:null)
    light.seal(center,(.72+reach*radius*.35),k,.58*fade,sun?-.41*age:.87*age,n)
    light.ring(b,(sun?1:.31+.69*reach)*radius*scale/.905,k,.82*fade,sun?-.81*age:.67*age)
    light.seal(b,(sun?.76+.24*reach:.51+.49*reach)*radius*scale,k,.81*fade,sun?.29*age:-.47*age,up)
    if(age<.7){
      light.ring(b,(.13+.87*curve(age,-.061,.67))*radius*.77,k,(1-curve(age,.27,.7))*.62,age*.55)
    }
    if(sun){
      if(age<.24)light.tail(origins.get(e.id)??e.origin,center,.168,k,.63*(1-curve(age,.068,.24)),t)
      r.copy(b)
      r.y+=4.34*(1-.39*age)
      light.seal(r,1.15+.56*bloom,k,fade*.78,-age*.9,up)
      r.y+=7.1*(1-age)
      light.tail(r,b,.82,2,.83*fade,t)
      light.beam(r,b,.112,2,.88*heat,t)
      for(let j=0;j<8;j++){
        const angle=j*PI*.25-.18*age
        const arc=radius*scale*(.63+.37*reach)*.87
        r.set(cos(angle)*arc,0,sin(angle)*arc).add(b)
        u.copy(r)
        u.y+=(1.29+hash(j)*2.42)*min(1,reach*3)*(1-age*.79)
        light.tail(r,u,.122,2,fade*.73,t)
        light.glint(u,.14,2,.97*fade,t*.21)
      }
    }
    for(let i=0;i<(sun?34:32);i++){
      const delay=hash(i+43)*.24
      const f=clamp((age-delay)/(1-delay))
      if(f<.001)continue
      const angle=i*2.4+(sun?.24:1.2)*f
      const h=hash(i*1.5+.384),dist=(.21+hash(i+15)*.69)*radius
      const d=dist*(1-(1-f)**(sun?1.7:2.93))
      const height=(.42+2.1*h)*(sun?f:sin(PI*f))+.53*h
      u.set(cos(angle)*d,height,sin(angle)*d).add(b)
      const alpha=(1-f*f)*fade*curve(f,0,.061)
      const length=.047+.123*hash(i*172.87)
      if(i%3===2)light.petal(u,length,k,alpha,angle)
      else light.glint(u,length,k,alpha,angle*.231)
    }
  }
  function update(game,batch=[],dt=0,third=false,world,roster,weather){
    const next=game.view.inside?game.view.place:0
    let from=0
    for(let i=batch.length-1;i>=0;i--){
      if(batch[i].kind==='prepare'||batch[i].kind==='start'){from=i+1;break}
    }
    if(room!==next||from){reset();room=next}
    const elapsed=max(0,dt||0)
    const t=game.time||0
    models(game,elapsed,third,world,roster,weather)
    sight(game,t)
    for(let i=used-1;i>=0;i--){
      const e=events[i]
      e.age+=elapsed
      const actor=game.actors[e.id]
      if(e.age>=e.duration||actor?.divinity!==divinities[e.kind]||e.phase==='launch'&&!meteorInView(actor,game.view))discard(i)
    }
    for(let i=from;i<batch.length;i++)if(batch[i].kind==='divine')consume(game,batch[i])
    for(const actor of game.actors){
      const m=actor?.meteor
      if(!meteorInView(actor,game.view))continue
      let index=active(actor.id,'launch')
      if(index<0&&active(actor.id,'impact')<0){
        const end=a.copy(m.start).addScaledVector(m.dir,m.length)
        consume(game,{divinity:'Gemini',id:actor.id,phase:'launch',start:m.start,point:end})
        index=active(actor.id,'launch')
      }
      if(index>=0)events[index].age=m.travel/powers.Gemini.speed
    }
    for(let i=0;i<used;i++){
      const e=events[i]
      if(e.phase==='beam')beam(e,t)
      else if(e.phase==='launch')comet(e,t)
      else impact(e,t)
    }
    light.upload()
  }
  function warm(fn){
    warming++
    for(const view of first)view.group.visible=true
    const restore=()=>{
      if(--warming)return
      for(const view of first)view.group.visible=view===selected
    }
    try{
      const result=fn(scene,camera)
      if(result&&typeof result.then==='function')return Promise.resolve(result).finally(restore)
      restore()
      return result
    }catch(error){restore();throw error}
  }
  function dispose(){
    const resources=new Set()
    function release(item){
      if(item.isMesh){
        resources.add(item.geometry)
        resources.add(item.material)
      }
    }
    scene.traverse(release)
    group.traverse(release)
    for(const item of resources)item.dispose()
    group.removeFromParent()
  }
  reset()
  return {group,scene,camera,update,reset,warm,equip,dispose}
}
