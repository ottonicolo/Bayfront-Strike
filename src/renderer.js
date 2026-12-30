import * as T from 'three'
import {city,environmentMaps} from './city.js'
import {daylight} from './daylight.js'
import {getArena,arenas} from './arena.js'
import {field} from './field.js'
import {campusField} from './campus-field.js'
import {createArsenal} from './arsenal.js'
import {createFrames} from './frames.js'
import {createFrameShadows} from './frame-shadows.js'
import {createImpact} from './impact.js'
import {gear,chamber} from './ordnance.js'
import {createGame} from './battle.js'
import {followCamera} from './perspective.js'
import {freshLocker,matchLooks} from './wardrobe.js'
import {outfitMaps} from './maps.js'
import {frameTiming} from './frame-timing.js'

const up=new T.Vector3(0,1,0)
const next=()=>new Promise(resolve=>setTimeout(resolve,0))

export async function initStage(canvas,options,progress,locker=freshLocker()){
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
  const [cube]=await Promise.all([environmentMaps(compact,progress),outfitMaps()])
  let env,scenery,building,shadows,pauseCity,resumeCity
  const fields={}
  const prepared=mode=>mode==='royale'||!!env
  function prioritizeCampus(large){
    if(large&&building&&!env&&!pauseCity)pauseCity=new Promise(resolve=>{resumeCity=resolve})
    if(!large&&pauseCity){
      resumeCity()
      pauseCity=resumeCity=null
    }
  }
  async function waitForCity(){
    while(pauseCity)await pauseCity
  }
  function prepareCity(){
    prioritizeCampus(false)
    if(building)return building
    const backdrop=new T.Scene()
    building=city(backdrop,camera,r,compact,cube,progress,waitForCity).then(ready=>{
      scenery=backdrop
      env=ready
    }).catch(error=>{building=null;throw error})
    return building
  }
  const light=daylight(scene,r,compact)
  r.shadowMap.autoUpdate=false
  if(reduced)r.shadowMap.enabled=false
  await next()
  const bodies=createFrames(100),weapon=createArsenal(),effects=createImpact(),rig=followCamera()
  const team=new Array(100).fill(null),solo=new Array(100).fill(null)
  let wardrobe,shoulder=false
  const clip=new T.Frustum(),matrix=new T.Matrix4(),volume=new T.Sphere(new T.Vector3(),1.87)
  const projected=new T.Vector3()
  function position(game,dt,events){
    const a=game.view
    const pose=rig.update(game,locker.third,dt,camera.aspect,options.fov)
    shoulder=pose.third
    if(stats.third!==shoulder){
      stats.third=shoulder
      canvas.dataset.view=shoulder?'third':'first'
    }
    camera.position.copy(pose.position)
    camera.position.applyAxisAngle(up,active.angle).multiplyScalar(active.scale??1).add(active.group.position)
    camera.rotation.set(pose.pitch,pose.yaw+active.angle,pose.roll,'YXZ')
    const fov=360/Math.PI*Math.atan(Math.tan(options.fov*Math.PI/360)/(1+(gear[a.weapon].zoom-1)*a.ads))
    if(Math.abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix()}
    const large=game.mode==='royale'
    if(large){
      camera.updateMatrixWorld()
      clip.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      active.update(game,camera,clip)
      for(let i=0;i<99;i++){
        const bot=game.actors[i+1]
        solo[i]=null
        if(!bot||a===bot||!bot.alive&&bot.death>1.23)continue
        volume.center.copy(bot.position)
        volume.center.y+=.95
        const p=volume.center
        if(clip.intersectsSphere(volume)&&!active.hidden(p.x,p.y,p.z,volume.radius))solo[i]=bot
      }
    }else{
      active.update(game)
      for(let i=0;i<9;i++)team[i]=!shoulder&&a===game.actors[i+1]?null:game.actors[i+1]
    }
    const roster=large?solo:team
    roster[99]=shoulder&&a===game.hero?a:null
    bodies.update(roster,game.time,dt,wardrobe,pose.position)
    if(!large)shadows.update(active,game.arena,quality)
    effects.update(game,events,dt,bodies,shoulder)
    weapon.update({dt,time:game.time,aspect:camera.aspect,weapon:a.weapon,ads:a.ads,speed:a.speed,
      grounded:a.grounded,crouch:a.crouch,sprint:a.sprint,reload:a.reload,draw:a.draw,fire:a.fire,
      ammo:chamber(a)[0],maxAmmo:gear[a.weapon].mag,suit:wardrobe[a.id?a.id-1:99]})
    if(!large)env.animate(game.time*1000)
  }
  function select(game,lineup=locker.roll||game.seed){
    effects.reset()
    rig.reset()
    wardrobe=matchLooks(lineup,locker.worn)
    const large=game.mode==='royale'
    prioritizeCampus(large)
    if(large&&!fields.campus)fields.campus=campusField(game.arena,compact,cube,reduced)
    if(!large&&!fields[game.arena.id])for(const id of arenas)fields[id]=field(getArena(id))
    const arena=fields[game.arena.id]
    if(active===arena)return
    if(active)scene.remove(active.group)
    active=arena
    if(large){
      env?.reset()
      if(scenery)scene.remove(scenery)
      scene.onBeforeRender=T.Scene.prototype.onBeforeRender
    }else if(scenery.parent!==scene){
      scene.add(scenery)
      scene.onBeforeRender=scenery.onBeforeRender
      shadows??=createFrameShadows(r,scene,fields,bodies,compact)
    }
    env?.reset.setArena(large?null:game.arena,active.scale)
    active.group.add(bodies.group,effects.group)
    scene.add(active.group)
    light(active.group.position,large)
    position(game,0,[])
    const clipping=scene.onBeforeRender
    if(!large)scene.onBeforeRender=env.reset
    r.setViewport(0,0,32,32)
    const all=[]
    if(!basic&&!large)scene.traverse(o=>{if(o.frustumCulled&&o.isMesh){all.push(o);o.frustumCulled=false}})
    bodies.warm(()=>effects.warm(()=>r.render(scene,camera)))
    for(const o of all)o.frustumCulled=true
    scene.onBeforeRender=clipping
    r.setViewport(0,0,width,height)
    timing.reset()
  }
  function render(game,dt,events){
    r.info.reset()
    position(game,dt,events)
    r.render(scene,camera)
    if(game.view.alive&&!shoulder){
      r.autoClear=false;r.clearDepth()
      r.render(weapon.scene,weapon.camera)
      r.autoClear=true
    }
    stats.calls=r.info.render.calls
    stats.triangles=r.info.render.triangles
  }
  function project(x,y,z){
    projected.set(x,y,z).applyMatrix4(active.group.matrixWorld).project(camera)
    if(projected.z>1||projected.z< -1||Math.abs(projected.x)>.98||Math.abs(projected.y)>.965)return null
    projected.x=(1+projected.x)*.5*width;projected.y=(1-projected.y)*.5*height
    return projected
  }
  function preview(values){
    prioritizeCampus(values.mode==='royale')
    if(active&&fields[values.mode==='royale'?'campus':values.arena]===active)return
    const initial=createGame(values)
    select(initial)
    render(initial,0,[])
  }
  r.setViewport(0,0,32,32)
  weapon.warm((scene,cam)=>r.render(scene,cam))
  r.setViewport(0,0,width,height)
  await next()
  return {select,render,resize,measure:timing.measure,project,stats,prepared,prepareCity,preview,
    suspendCity(){prioritizeCampus(true)},
    configure(values,outfit=locker){
      options=values;locker=outfit;resize(values.quality)
      if(wardrobe)wardrobe[99]=locker.worn
    }
  }
}
