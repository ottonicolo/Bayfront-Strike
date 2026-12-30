import * as T from 'three'
import {city} from './city.js'
import {daylight} from './daylight.js'
import {getArena,arenas,clamp} from './arena.js'
import {field} from './field.js'
import {createArsenal} from './arsenal.js'
import {createFrames} from './frames.js'
import {createFrameShadows} from './frame-shadows.js'
import {createImpact} from './impact.js'
import {gear,chamber,eye} from './ordnance.js'
import {createGame} from './battle.js'

const up=new T.Vector3(0,1,0)
const next=()=>new Promise(resolve=>setTimeout(resolve,0))

export async function initStage(canvas,options,progress){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(72,1,.065,2200)
  const small=matchMedia('(pointer:coarse)').matches||navigator.deviceMemory<4
  const r=new T.WebGLRenderer({canvas,antialias:!small,powerPreference:'high-performance',alpha:false})
  const gl=r.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
  const basic=!!info&&/SwiftShader|llvmpipe|software rasterizer|Microsoft Basic Render/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const compact=small||basic
  r.info.autoReset=false
  let quality='',scale=1,active,width=0,height=0,framesSeen=0,interval=0,hold=0
  const stats={fps:0,calls:0,triangles:0,width:0,height:0,basic}
  function resize(mode=quality){
    if(mode!==quality){scale=1;quality=mode;hold=2}
    width=canvas.clientWidth||innerWidth
    height=canvas.clientHeight||innerHeight
    const cap=basic?480000:quality==='performance'?1140000:quality==='ultra'?4800000:small?1500000:2640000
    const ratio=Math.min(devicePixelRatio||1,Math.sqrt(cap/(width*height)),r.capabilities.maxTextureSize/Math.max(width,height))*scale
    const w=Math.floor(width*ratio),h=Math.floor(height*ratio)
    if(w!==stats.width||h!==stats.height){
      r.setDrawingBufferSize(width,height,ratio)
      stats.width=w;stats.height=h
    }
    camera.aspect=width/height
    camera.updateProjectionMatrix()
  }
  function measure(dt){
    if(dt<=0||dt>.35)return
    hold-=dt
    interval+=dt;framesSeen++
    if(interval<.8)return
    stats.fps=Math.round(framesSeen/interval)
    if(quality==='auto'&&hold<=0){
      const before=scale
      if(stats.fps<49)scale=Math.max(.69,scale-.11)
      if(stats.fps>=59)scale=Math.min(1,scale+.055)
      if(scale!==before){resize();hold=3.8}
    }
    framesSeen=interval=0
  }
  resize(options.quality)
  progress(4)
  const env=await city(scene,camera,r,compact,progress)
  const light=daylight(scene,r,compact)
  r.shadowMap.autoUpdate=false
  if(basic)r.shadowMap.enabled=false
  await next()
  const fields={}
  for(const id of arenas)fields[id]=field(getArena(id))
  progress(88)
  await next()
  const bodies=createFrames(9),weapon=createArsenal(),effects=createImpact()
  const shadows=createFrameShadows(r,scene,fields,bodies,compact)
  const actors=new Array(9)
  const projected=new T.Vector3()
  function position(game,dt,events){
    const a=game.view
    for(let i=0;i<9;i++)actors[i]=game.watching===i+1?null:game.actors[i+1]
    active.update(game)
    bodies.update(actors,game.time,dt)
    shadows.update(active,game.arena,quality)
    effects.update(game,events,dt,bodies)
    const drop=a.alive?0:Math.min(1,a.death*2.5)
    camera.position.copy(a.position)
    camera.position.y+=eye(a)*(1-drop*.54)
    camera.position.applyAxisAngle(up,active.angle).add(active.group.position)
    camera.rotation.set(clamp(a.pitch+a.punch,-1.5,1.5),a.yaw+a.sway+active.angle,-drop*.16,'YXZ')
    const fov=360/Math.PI*Math.atan(Math.tan(options.fov*Math.PI/360)/(1+(gear[a.weapon].zoom-1)*a.ads))
    if(Math.abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix()}
    weapon.update({dt,time:game.time,aspect:camera.aspect,weapon:a.weapon,ads:a.ads,speed:a.speed,
      grounded:a.grounded,crouch:a.crouch,sprint:a.sprint,reload:a.reload,draw:a.draw,fire:a.fire,
      ammo:chamber(a)[0],maxAmmo:gear[a.weapon].mag})
    env.animate(game.time*1000)
  }
  function select(game){
    effects.reset()
    const arena=fields[game.options.arena]
    if(active===arena)return
    if(active)scene.remove(active.group)
    active=arena
    env.reset.setArena(game.arena)
    active.group.add(bodies.group,effects.group)
    scene.add(active.group)
    light(active.group.position)
    position(game,0,[])
    const clipping=scene.onBeforeRender
    scene.onBeforeRender=env.reset
    r.setViewport(0,0,32,32)
    const all=[]
    if(!basic)scene.traverse(o=>{if(o.frustumCulled&&o.isMesh){all.push(o);o.frustumCulled=false}})
    bodies.warm(()=>effects.warm(()=>r.render(scene,camera)))
    for(const o of all)o.frustumCulled=true
    scene.onBeforeRender=clipping
    r.setViewport(0,0,width,height)
    hold=1.8
  }
  function render(game,dt,events){
    r.info.reset()
    position(game,dt,events)
    r.render(scene,camera)
    if(game.view.alive){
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
  progress(92)
  await next()
  const initial=createGame(options)
  select(initial)
  r.setViewport(0,0,32,32)
  weapon.warm((scene,cam)=>r.render(scene,cam))
  r.setViewport(0,0,width,height)
  env.close()
  progress(97)
  await next()
  render(initial,0,[])
  return {select,render,resize,measure,project,stats,configure(values){options=values;resize(values.quality)}}
}
