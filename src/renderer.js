import * as T from 'three'
import {city,environmentMaps,yieldStage} from './city.js'
import {daylight} from './daylight.js'
import {field} from './field.js'
import {campusField,supplies} from './campus-field.js'
import {createArsenal} from './arsenal.js'
import {createFrames} from './frames.js'
import {createFrameShadows} from './frame-shadows.js'
import {createImpact} from './impact.js'
import {gear,chamber} from './ordnance.js'
import {createGame,rules} from './battle.js'
import {followCamera} from './perspective.js'
import {freshLocker,matchLooks} from './wardrobe.js'
import {maps,outfitMaps} from './maps.js'
import {frameTiming} from './frame-timing.js'
import {isRoyale} from './lobby-menu.js'
import {getArena} from './arena.js'
import {weatherAt} from './weather.js'
import {skipDrop} from './drop.js'
import {createAirlift,airCamera} from './airlift.js'
import {atmosphere} from './atmosphere.js'
import {warmGeometry} from './visibility.js'
import {building as findHouse,buildings} from './places.js'
import {sameSpace,storey} from './storeys.js'
import {createHalls} from './halls.js'
import {createAccess} from './roof-access.js'
import {doorView,opening} from './door-view.js'

const capacity=rules.royale.players
const slot=id=>id===0?capacity-1:id-1
const live=a=>a?.alive&&!a.inactive&&a.active!==false

export function participants(){
  const roster=new Array(capacity),looks=new Array(capacity)
  const volume=new T.Sphere(new T.Vector3(),1.88)
  function update(game,frustum,third,defaults,house){
    roster.fill(null)
    const observer=game.view
    const floor=house?storey(house,observer.position):0
    let count=0
    for(const a of game.actors){
      if(!live(a)||a.drop?.stage==='plane'&&a!==observer||!sameSpace(observer,a))continue
      if(house&&Math.abs(storey(house,a.position)-floor)>1)continue
      const key=slot(a.id)
      looks[key]=game.outfits?.[a.id]??defaults[key]
      if(a===observer){
        if(!third)continue
      }else{
        volume.center.copy(a.position)
        volume.center.y+=.94
        if(!frustum.intersectsSphere(volume))continue
      }
      roster[key]=a
      count++
    }
    return count
  }
  return {roster,looks,update}
}

function fieldFor(fields,layout){
  return fields[layout.id]??=(layout.id==='campus'?campusField(layout):field(layout))
}

export function mountField(scene,fields,layout,previous,...moving){
  if(previous?.layout===layout)return previous
  if(previous)scene.remove(previous.group)
  const stage=fieldFor(fields,layout)
  if(moving.length)stage.group.add(...moving)
  scene.add(stage.group)
  stage.group.updateWorldMatrix(true,false)
  return stage
}

export function interiorStage(halls=createHalls()){
  const scene=new T.Scene(),basis=new T.Group(),stock=supplies(basis)
  const batches=basis.children.slice()
  scene.name='Campus · indoor scene'
  scene.background=new T.Color(0x323c41)
  basis.name='Campus · interior origin'
  basis.matrixAutoUpdate=false
  for(const item of basis.children)item.visible=false
  basis.add(halls.group)
  scene.add(basis)
  let active,current,level=-1,primed,primedLevel,pending=0,next=0
  const location=new T.Vector3()
  function align(field){
    if(active===field)return
    active=field
    basis.matrix.copy(field.group.matrixWorld)
    basis.matrixWorldNeedsUpdate=true
    basis.updateMatrixWorld(true)
    cancel()
    next=0
  }
  function cancel(){
    if(pending)globalThis.cancelIdleCallback?.(pending)
    pending=0
  }
  function prepare(house,i){
    if(!house||primed===house&&primedLevel===i)return
    location.set(house.x-7.8,i?house.y:house.base,house.z+4.5)
    halls.update(house,location,i)
    primed=house;primedLevel=i
  }
  function prefetch(game){
    if(!globalThis.requestIdleCallback||pending||game.time<next)return
    next=game.time+.26
    const a=game.view,p=a.position
    let h=a.place?findHouse(game.arena,a.place):null
    const top=!!h
    if(!h&&p.y>25)return
    if(!h){
      let best=81
      for(const b of buildings(game.arena)){
        const d=(p.x-b.door.x)**2+(p.z-b.door.z)**2
        if(d<best&&Math.abs(p.y-b.door.y)<2.35){best=d;h=b}
      }
    }
    if(!h)return
    const i=top?h.floors:0
    if(primed===h&&primedLevel===i)return
    pending=globalThis.requestIdleCallback(()=>{
      pending=0
      if(!current&&active.layout===game.arena)prepare(h,i)
    },{timeout:220})
  }
  function warm(field){
    align(field)
    const h=buildings(field.layout)[0]??buildings(getArena('campus'))[0]
    prepare(h,0)
    return !!h
  }
  function update(field,game,eye,clip,bodies,effects,door=null){
    align(field)
    const a=game.view,h=a.inside?findHouse(game.arena,a.place):null
    const parent=h?basis:field.group
    if(bodies.parent!==parent)parent.add(bodies,effects)
    if(h){
      cancel()
      level=storey(h,a.position)
      halls.update(h,eye,level)
      primed=h;primedLevel=level
      stock(game,eye,clip)
    }else{
      if(current){halls.reset();primed=null;next=0}
      if(door){
        cancel()
        prepare(door.h,door.roof?door.h.floors:0)
        for(const item of batches)item.visible=false
      }
      level=-1
    }
    current=h
    return h
  }
  function visible(observer,source){
    if(!source)return !observer.inside
    if(!sameSpace(observer,source))return false
    return !current||storey(current,source.position)===level
  }
  function reset(){
    cancel()
    next=0
    if(current){halls.reset();primed=current=null}
  }
  return {scene,basis,warm,update,visible,prefetch,reset,get floor(){return level}}
}

export async function flushUploads(gl,software=false,budget=1500){
  const check=()=>{
    if(gl.isContextLost?.())throw Error('WebGL context lost during upload')
  }
  check()
  const fence=software?null:gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  try{
    gl.flush()
    if(!fence)await yieldStage()
    else{
      const end=performance.now()+budget
      while(performance.now()<end&&gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
        await new Promise(resolve=>setTimeout(resolve,12))
        check()
      }
    }
    check()
  }finally{if(fence)gl.deleteSync(fence)}
}

export async function initStage(canvas,options,progress=()=>{},locker=freshLocker()){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(72,1,.065,2200)
  const small=matchMedia('(pointer:coarse)').matches||navigator.deviceMemory<4
  const r=new T.WebGLRenderer({canvas,antialias:!small,powerPreference:'high-performance',alpha:false})
  const gl=r.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  const basic=!!info&&/SwiftShader|llvmpipe|software rasterizer|Microsoft Basic Render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const reduced=basic&&options.quality!=='ultra'
  const compact=small||reduced
  r.info.autoReset=false
  let quality='',active,width=0,height=0
  const stats={fps:0,calls:0,triangles:0,width:0,height:0,basic}
  const timing=frameTiming(stats,resize)
  function resize(mode=quality){
    quality=mode
    const scale=timing.quality(mode)
    width=canvas.clientWidth||innerWidth
    height=canvas.clientHeight||innerHeight
    const cap=basic?(quality==='ultra'?2100000:480000):quality==='performance'?1140000:quality==='ultra'?4800000:small?1500000:2640000
    const ratio=Math.min(devicePixelRatio||1,Math.sqrt(cap/(width*height)),r.capabilities.maxTextureSize/Math.max(width,height))*scale
    const w=Math.floor(width*ratio),h=Math.floor(height*ratio)
    if(w!==stats.width||h!==stats.height){
      r.setDrawingBufferSize(width,height,ratio)
      stats.width=w;stats.height=h
    }
    camera.aspect=width/height
    camera.updateProjectionMatrix()
  }
  resize(options.quality)
  progress(4)
  const fonts=globalThis.document?.fonts
  let [resources]=await Promise.all([environmentMaps(compact,progress),outfitMaps(),
    fonts?.load?.('700 44px Harbor','李嘉誠樓'),fonts?.load?.('700 92px Badge','EF')])
  const reflections=resources.cube
  const light=daylight(scene,r,compact)
  r.shadowMap.autoUpdate=false
  if(reduced)r.shadowMap.enabled=false
  await yieldStage()
  const bodies=createFrames(capacity),ensemble=participants()
  await yieldStage()
  const weapon=createArsenal(),effects=createImpact(),rig=followCamera(),airlift=createAirlift()
  const indoors=interiorStage()
  const passage=doorView(compact)
  let door=null
  const clip=new T.Frustum(),matrix=new T.Matrix4(),projected=new T.Vector3()
  const fields=Object.create(null)
  let env,sky,building,shadows,wardrobe,selected,previewKey,shoulder=false,readyForPlay=false
  const prepared=()=>readyForPlay
  async function build(){
    const scenery=new T.Scene()
    const ready=await city(scenery,camera,r,compact,resources,progress,reduced?()=>quality!=='ultra':false)
    scene.add(scenery)
    scene.onBeforeRender=(renderer,scene,eye)=>{
      if(renderer.shadowMap.enabled&&renderer.shadowMap.needsUpdate)ready.reset()
      else scenery.onBeforeRender(renderer,scene,eye)
    }
    sky=atmosphere(scenery,getArena('campus'),light.climate,resources.cube,scene.fog,compact)
    scene.add(sky.group)
    shadows=createFrameShadows(r,scene,fields,bodies,compact)
    try{
      await yieldStage()
      progress(91)
      const initial=createGame(options,1879)
      select(initial)
      const alternate=getArena(initial.mode==='royale'?'canopy':'campus')
      const other=fieldFor(fields,alternate)
      const roomReady=indoors.warm(active)
      await yieldStage()
      await Promise.all([
        r.compileAsync(scene,camera),
        r.compileAsync(other.group,camera,scene),
        roomReady&&r.compileAsync(indoors.scene,camera),
        weapon.warm((layer,cam)=>r.compileAsync(layer,cam))
      ])
      if(roomReady)await r.compileAsync(bodies.group,camera,indoors.scene)
      await yieldStage()
      const passages=roomReady?passage.warm(r,camera,scene,indoors):null
      progress(93)
      let start=performance.now()
      for(const texture of [resources.cube,...Object.values(maps)]){
        if(texture?.isTexture)r.initTexture(texture)
        if(performance.now()-start<10)continue
        await yieldStage()
        start=performance.now()
      }
      await passages
      progress(95)
      await yieldStage()
      env=ready
      position(initial,0,[])
      r.setViewport(0,0,24,24)
      try{
        weapon.warm((layer,cam)=>reduced?warmGeometry(layer,()=>r.render(layer,cam)):r.render(layer,cam))
        if(roomReady)warmGeometry(indoors.scene,()=>r.render(indoors.scene,camera))
        await yieldStage()
        progress(96)
        function draw(){
          if(r.shadowMap.enabled)r.render(scene,camera)
          const cull=scene.onBeforeRender
          try{
            if(reduced)cull(r,scene,camera)
            else ready.reset()
            scene.onBeforeRender=T.Scene.prototype.onBeforeRender
            warmGeometry(scene,()=>r.render(scene,camera))
          }finally{scene.onBeforeRender=cull}
        }
        bodies.warm(()=>effects.warm(()=>airlift.warm(draw)))
        progress(98)
        await flushUploads(gl,basic)
      }finally{r.setViewport(0,0,width,height)}
      progress(99)
    }catch(error){
      passage.dispose()
      shadows.dispose()
      sky.dispose()
      if(active)scene.remove(active.group)
      scene.remove(scenery,bodies.group,effects.group,airlift.group)
      scene.onBeforeRender=T.Scene.prototype.onBeforeRender
      active=env=selected=null
      throw error
    }
    resources=null
    readyForPlay=true
  }
  function prepareCity(){
    return building??=build().catch(error=>{building=null;throw error})
  }
  function attach(game){
    if(active?.layout===game.arena)return
    rig.reset()
    effects.reset()
    airlift.reset()
    active=mountField(scene,fields,game.arena,active,bodies.group,effects.group,airlift.group)
    if(!active.access){
      active.access=createAccess(game.arena,buildings(game.arena),reflections)
      active.group.add(active.access.group)
    }
    shadows?.attach?.(active.access.group)
    stats.area=game.arena.id
    light(active.group.position,game.mode==='royale')
    timing.reset()
  }
  function position(game,dt,events){
    const a=game.view
    const flight=airCamera(game,camera,camera.aspect,options.fov)
    const pose=flight??rig.update(game,locker.third,dt,camera.aspect,options.fov)
    if(flight)rig.reset()
    stats.flight=flight?a.drop.stage:null
    shoulder=pose.third
    if(stats.third!==shoulder){
      stats.third=shoulder
      canvas.dataset.view=shoulder?'third':'first'
    }
    camera.position.copy(pose.position).applyMatrix4(active.group.matrixWorld)
    camera.rotation.set(pose.pitch,pose.yaw+active.angle,pose.roll,'YXZ')
    const fov=flight?.fov??360/Math.PI*Math.atan(Math.tan(options.fov*Math.PI/360)/(1+(gear[a.weapon].zoom-1)*a.ads))
    const near=flight ? .065+.482*T.MathUtils.smoothstep(pose.position.y-(a.drop.y??12),7,54) : .065
    if(Math.abs(camera.fov-fov)>.001||camera.near!==near){
      camera.fov=fov;camera.near=near;camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(active.group.matrixWorld)
    clip.setFromProjectionMatrix(matrix)
    const weather=weatherAt(game)
    stats.weather=weather.kind
    stats.light=weather.time
    door=opening(game,pose.position,clip)
    const house=indoors.update(active,game,pose.position,clip,bodies.group,effects.group,door)
    stats.inside=!!house
    stats.place=a.place||0
    stats.floor=indoors.floor
    if(!house||door){
      light.update(weather,game.time,pose.position.y)
      sky.update(game,pose.position)
      active.update(game,pose.position,clip)
      active.access.update(game.time,light.climate)
      airlift.update(game,pose.position,clip)
      if(readyForPlay&&!door)indoors.prefetch(game)
    }
    if(house)r.toneMappingExposure=1.02
    stats.actors=ensemble.update(game,clip,shoulder,wardrobe,house)
    bodies.update(ensemble.roster,game.drop?.time??game.time,dt,ensemble.looks,pose.position,game.view)
    if(!house)shadows.update(active,game.arena,quality,pose.position,light.climate)
    effects.update(game,events,dt,bodies,shoulder)
    if(live(a)&&!shoulder&&!flight)weapon.update({
      dt,time:game.time,aspect:camera.aspect,weapon:a.weapon,ads:a.ads,speed:a.speed,
      grounded:a.grounded,crouch:a.crouch,sprint:a.sprint,reload:a.reload,draw:a.draw,fire:a.fire,
      ammo:chamber(a)[0],maxAmmo:gear[a.weapon].mag,suit:ensemble.looks[slot(a.id)]
    })
    if(!house||door)env.animate(game.time*1000)
  }
  function select(game,lineup=locker.roll||game.startingSeed||game.seed){
    selected=game
    previewKey=null
    effects.reset()
    rig.reset()
    airlift.reset()
    indoors.reset()
    passage.reset()
    wardrobe=matchLooks(lineup,locker.worn)
    attach(game)
    timing.reset()
  }
  function render(game,dt=0,events=[]){
    if(selected!==game)select(game)
    else attach(game)
    r.info.reset()
    position(game,dt,events)
    passage.render(r,camera,active,door,scene,indoors)
    r.render(stats.inside?indoors.scene:scene,camera)
    if(live(game.view)&&!shoulder&&!stats.flight){
      r.autoClear=false;r.clearDepth()
      try{r.render(weapon.scene,weapon.camera)}
      finally{r.autoClear=true}
    }
    stats.calls=r.info.render.calls
    stats.triangles=r.info.render.triangles
  }
  function project(x,y,z,source){
    if(!active||!indoors.visible(selected.view,source))return null
    projected.set(x,y,z).applyMatrix4(active.group.matrixWorld).project(camera)
    if(projected.z>1||projected.z< -1||Math.abs(projected.x)>.98||Math.abs(projected.y)>.965)return null
    projected.x=(1+projected.x)*.5*width;projected.y=(1-projected.y)*.5*height
    return projected
  }
  function previewGame(values){
    const initial=createGame(values,1879)
    skipDrop(initial)
    return initial
  }
  function preview(values){
    const id=isRoyale(values.mode)?'campus':values.arena
    const key=[id,values.mode,values.weapon,locker.third,options.fov,width,height].join('/')
    if(key===previewKey)return
    const initial=previewGame(values)
    select(initial)
    render(initial)
    previewKey=key
  }
  return {select,render,resize,measure:timing.measure,project,stats,prepared,prepareCity,preview,
    suspendCity(){},
    configure(values,outfit=locker){
      options=values;locker=outfit;resize(values.quality)
      if(wardrobe)wardrobe[capacity-1]=locker.worn
    }
  }
}
