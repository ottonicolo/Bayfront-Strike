import * as T from 'three'
import {city,environmentMaps,yieldStage} from './city.js'
import {daylight} from './daylight.js'
import {field} from './field.js'
import {campusField,supplies} from './campus-field.js'
import {celestialStage} from './celestial-stage.js'
import {createArsenal} from './arsenal.js'
import {createFrames,preheatFrames} from './frames.js'
import {createFrameShadows,preheatFrameShadows} from './frame-shadows.js'
import {createImpact} from './impact.js'
import {gear,chamber} from './ordnance.js'
import {createGame,rules} from './battle.js'
import {followCamera} from './perspective.js'
import {freshLocker,matchLooks} from './wardrobe.js'
import {maps,outfitMaps,hallMaps} from './maps.js'
import {frameTiming} from './frame-timing.js'
import {isRoyale} from './lobby-menu.js'
import {getArena} from './arena.js'
import {weatherAt} from './weather.js'
import {skipDrop} from './drop.js'
import {createAirlift,airCamera} from './airlift.js'
import {atmosphere} from './atmosphere.js'
import {warmGeometry,warmPeripheral} from './visibility.js'
import {compileWorld,stageBuffers,sceneTextures,primePrograms,trackDraws} from './gpu-warmup.js'
import {building as findHouse,buildings} from './places.js'
import {sameSpace,stairProgress,storey} from './storeys.js'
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

export function interiorStage(halls=createHalls(),upload=null){
  const scene=new T.Scene(),basis=new T.Group(),stock=supplies(basis)
  const batches=basis.children.slice()
  scene.name='Campus · indoor scene'
  scene.background=new T.Color(0x323c41)
  basis.name='Campus · interior origin'
  basis.matrixAutoUpdate=false
  for(const item of basis.children)item.visible=false
  basis.add(halls.group)
  scene.add(basis)
  let active,current=null,level=-1,pending=null,portal=null,next=0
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
    if(!pending)return
    if(pending.idle)globalThis.cancelIdleCallback?.(pending.id)
    else clearTimeout(pending.id)
    pending=null
  }
  function prepare(house,i){
    if(!house)return
    location.set(house.x-7.8,i?house.y:house.base,house.z+4.5)
    halls.update(house,location,i)
  }
  function prefetch(game,dt=1/60){
    if(pending||game.time<next||dt<=0||dt>.04||!active)return
    next=game.time+.14
    const a=game.view,drop=a.drop
    let h=current,i
    if(h){
      const climb=stairProgress(h,a.position)-level
      if(Math.abs(climb)<.04)return
      i=level+(climb>0?2:-2)
      if(i<0||i>h.floors)return
    }else{
      const air=drop&&drop.stage!=='landed'
      if(air&&(drop.stage!=='chute'||a.position.y-drop.y>22||a.position.y-drop.y<1.7))return
      const p=air?drop:a.position
      h=findHouse(game.arena,air?drop.roof:a.place)
      if(h){
        if((p.x-h.plan.hatch.x)**2+(p.z-h.plan.hatch.z)**2>26**2)return
        i=h.floors
      }else{
        const speed=Math.hypot(a.moveX,a.moveZ)
        const vx=speed>.7&&!air?a.moveX/speed:0,vz=speed>.7&&!air?a.moveZ/speed:0
        let best=Infinity
        for(const b of buildings(game.arena)){
          const dx=p.x-b.door.x,dz=p.z-b.door.z,d=dx*dx+dz*dz
          if(d>26**2||Math.abs(p.y-b.door.y)>4||dx*b.plan.s+dz*b.plan.c< -1.5)continue
          const facing=Math.max(0,-vx*b.plan.s-vz*b.plan.c)
          const score=d-.95*Math.min(0,dx*vx+dz*vz)**2-25*facing
          if(score<best){best=score;h=b}
        }
        if(!h)return
        i=0
      }
      if(halls.cached(h,i))i+=i?-1:1
    }
    if(halls.cached(h,i))return
    const task={idle:!!globalThis.requestIdleCallback}
    pending=task
    function run(deadline){
      if(pending!==task)return
      pending=null
      if(active.layout!==game.arena||game.view!==a||globalThis.document?.hidden)return
      if(deadline&&deadline.timeRemaining()<2.5)return
      halls.prefetch(h,i,layer=>{
        if(!deadline||deadline.timeRemaining()>1.5)upload?.(layer)
      })
    }
    task.id=task.idle?globalThis.requestIdleCallback(run,{timeout:180}):setTimeout(run,0)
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
    if(portal!==door?.h){cancel();portal=door?.h;next=0}
    if(bodies.parent!==parent)parent.add(bodies,effects)
    if(h){
      const i=storey(h,a.position)
      if(current!==h||level!==i){cancel();next=0}
      level=i
      halls.update(h,eye,level)
      stock(game,eye,clip)
    }else{
      if(current){cancel();halls.reset();next=0}
      if(door){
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
    portal=null
    if(current){halls.reset();current=null}
  }
  return {scene,basis,warm,samples:halls.samples,climate:halls.climate,update,visible,prefetch,reset,get floor(){return level}}
}

function indoorUpload(renderer){
  const target=new T.WebGLRenderTarget(1,1)
  const stage=new T.Scene(),camera=new T.PerspectiveCamera()
  stage.add(new T.HemisphereLight(),new T.DirectionalLight())
  const simple=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,toneMapped:false})
  function draw(scene){
    const previous=renderer.getRenderTarget(),override=scene.overrideMaterial
    try{
      renderer.setRenderTarget(target)
      scene.overrideMaterial=simple
      warmGeometry(scene,()=>renderer.render(scene,camera))
    }finally{
      scene.overrideMaterial=override
      renderer.setRenderTarget(previous)
    }
  }
  function upload(layer){
    stage.add(layer)
    try{draw(stage)}
    finally{layer.removeFromParent()}
  }
  return {draw,upload}
}

export async function flushUploads(gl,software=false,budget=1500,onWait){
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
        onWait?.()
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
  const cityProgress=n=>progress(n<=46?3+39*n/46:42+12*(Math.min(90,n)-46)/44)
  progress(3)
  const fonts=globalThis.document?.fonts
  let [resources]=await Promise.all([environmentMaps(compact,cityProgress),outfitMaps(),hallMaps(),preheatFrames(yieldStage),
    fonts?.load?.('700 44px Harbor','李嘉誠樓'),fonts?.load?.('700 92px Badge','EF')])
  const reflections=resources.cube
  const light=daylight(scene,r,compact)
  r.shadowMap.autoUpdate=false
  if(reduced)r.shadowMap.enabled=false
  await yieldStage()
  const bodies=createFrames(capacity),ensemble=participants()
  await yieldStage()
  const weapon=createArsenal(),effects=createImpact(),rig=followCamera(),airlift=createAirlift()
  const buffer=indoorUpload(r)
  const indoors=interiorStage(createHalls(),buffer.upload)
  const passage=doorView()
  const divine=celestialStage(r,scene,indoors,camera,effects.group)
  let door=null
  const clip=new T.Frustum(),matrix=new T.Matrix4(),projected=new T.Vector3()
  const fields=Object.create(null)
  let env,sky,building,shadows,wardrobe,selected,previewKey,shoulder=false,readyForPlay=false
  const prepared=()=>readyForPlay
  async function build(){
    const scenery=new T.Scene()
    const [ready]=await Promise.all([
      city(scenery,camera,r,compact,resources,cityProgress,reduced?()=>quality!=='ultra':false),
      !compact&&r.shadowMap.enabled&&r.capabilities.maxTextureSize>=1664&&preheatFrameShadows(bodies,yieldStage)
    ])
    scene.add(scenery)
    scene.onBeforeRender=(renderer,scene,eye)=>{
      if(renderer.shadowMap.enabled&&renderer.shadowMap.needsUpdate)ready.reset()
      else scenery.onBeforeRender(renderer,scene,eye)
    }
    sky=atmosphere(scenery,getArena('campus'),light.climate,resources.cube,scene.fog,compact)
    scene.add(sky.group)
    shadows=createFrameShadows(r,scene,fields,bodies,compact)
    let removeSamples
    try{
      await yieldStage()
      progress(55)
      const initial=createGame({...options,divinity:undefined},1879)
      select(initial)
      const alternate=getArena(initial.mode==='royale'?'canopy':'campus')
      const other=fieldFor(fields,alternate)
      prepareAccess(other)
      const roomReady=indoors.warm(active)
      if(roomReady)removeSamples=indoors.samples()
      await yieldStage()
      await Promise.all([
        compileWorld(r,camera,scene,yieldStage,k=>progress(55+16*k)),
        r.compileAsync(other.group,camera,scene),
        roomReady&&r.compileAsync(indoors.scene,camera),
        weapon.warm((layer,cam)=>r.compileAsync(layer,cam))
      ])
      if(roomReady)await r.compileAsync(bodies.group,camera,indoors.scene)
      await yieldStage()
      const passages=roomReady?passage.warm(r,camera,scene,indoors):null
      progress(72)
      let start=performance.now()
      sky.prepare()
      const textures=[resources.cube,...Object.values(maps)]
      const selectedTextures=reduced?textures:[...sceneTextures(scene,textures)]
      let uploaded=0
      for(const texture of selectedTextures){
        if(texture?.isTexture)r.initTexture(texture)
        progress(72+5*(++uploaded/selectedTextures.length))
        if(performance.now()-start<10)continue
        await yieldStage()
        start=performance.now()
      }
      await passages
      progress(77)
      await primePrograms(r,yieldStage)
      progress(78)
      await yieldStage()
      env=ready
      position(initial,0,[])
      r.setViewport(0,0,24,24)
      try{
        if(roomReady)buffer.draw(indoors.scene)
        await yieldStage()
        if(!reduced)await stageBuffers(r,scenery,camera,yieldStage)
        weapon.warm((layer,cam)=>reduced?warmGeometry(layer,()=>r.render(layer,cam)):r.render(layer,cam))
        if(roomReady)passage.sample(indoors.scene,()=>warmGeometry(indoors.scene,()=>r.render(indoors.scene,camera)))
        progress(79)
        await flushUploads(gl,basic)
        function draw(){
          if(r.shadowMap.enabled)r.render(scene,camera)
          const cull=scene.onBeforeRender
          try{
            if(reduced)cull(r,scene,camera)
            else ready.reset()
            scene.onBeforeRender=T.Scene.prototype.onBeforeRender
            if(other!==active)scene.add(other.group)
            const upload=()=>sky.warm(()=>warmGeometry(scene,()=>{
              passage.sample(scene,()=>r.render(scene,camera))
            }))
            if(reduced)warmPeripheral(scenery,upload)
            else upload()
          }finally{
            if(other!==active)other.group.removeFromParent()
            scene.onBeforeRender=cull
          }
        }
        const frames=()=>bodies.warm(()=>effects.warm(()=>airlift.warm(draw)))
        if(basic){
          frames()
          await flushUploads(gl,true)
        }else{
          await trackDraws(gl,scene,frames,wait=>flushUploads(gl,false,12000,wait),k=>progress(79+20*k))
        }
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
    }finally{removeSamples?.()}
    resources=null
    readyForPlay=true
  }
  function prepareCity(){
    return building??=build().catch(error=>{building=null;throw error})
  }
  function prepareAccess(field){
    if(!field.access){
      field.access=createAccess(field.layout,buildings(field.layout),reflections)
      field.group.add(field.access.group)
    }
    shadows?.attach?.(field.access.group)
  }
  function attach(game){
    if(active?.layout===game.arena)return
    rig.reset()
    effects.reset()
    divine.reset()
    airlift.reset()
    active=mountField(scene,fields,game.arena,active,bodies.group,effects.group,airlift.group)
    prepareAccess(active)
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
    const fov=flight?.fov??360/Math.PI*Math.atan(Math.tan(options.fov*Math.PI/360)/(1+((a.divinity?1.66:gear[a.weapon].zoom)-1)*a.ads))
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
    if(house||door)indoors.climate?.(weather,game.time)
    stats.inside=!!house
    stats.place=a.place||0
    stats.floor=indoors.floor
    if(!house||door){
      light.update(weather,game.time,pose.position.y)
      sky.update(game,pose.position)
      active.update(game,pose.position,clip)
      active.access.update(game.time,light.climate)
      airlift.update(game,pose.position,clip)
    }
    if(readyForPlay)indoors.prefetch(game,dt)
    if(house)r.toneMappingExposure=1.02
    stats.actors=ensemble.update(game,clip,shoulder,wardrobe,house)
    divine.update(game,ensemble.roster,events,dt,shoulder||!!flight,weather)
    bodies.update(ensemble.roster,game.drop?.time??game.time,dt,ensemble.looks,pose.position,game.view)
    if(!house)shadows.update(active,game.arena,quality,pose.position,light.climate)
    effects.update(game,events,dt,bodies,shoulder)
    if(live(a)&&!shoulder&&!flight&&!a.divinity)weapon.update({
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
    divine.select(game)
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
    passage.render(r,camera,active,door,scene,indoors,stats.inside?indoors.scene:scene)
    if(live(game.view)&&!shoulder&&!stats.flight){
      r.autoClear=false;r.clearDepth()
      const held=game.view.divinity?divine.first:weapon
      try{if(held)r.render(held.scene,held.camera)}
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
  async function firstView(game){
    if(basic)return
    render(game)
    await flushUploads(gl,false,84)
  }
  function previewGame(values){
    const initial=createGame({...values,divinity:undefined},1879)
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
  return {select,render,resize,firstView,measure:timing.measure,project,stats,prepared,prepareCity,preview,
    prefetchDivinity:divine.prefetchDivinity,prepareDivinities:divine.prepareDivinities,
    suspendCity(){},
    configure(values,outfit=locker){
      options=values;locker=outfit;resize(values.quality)
      if(wardrobe)wardrobe[capacity-1]=locker.worn
    }
  }
}
