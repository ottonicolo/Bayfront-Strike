import {languages,t} from './language.js'
import {controls} from './controls.js'
import {polishedRooms} from './polished.js'
import {visibility} from './visibility.js'
import {reflections} from './reflections.js'
import {assemble,loadModels} from './assembly.js'
import {maps,prepareMaps,environment} from './maps.js'
import {recovery,restore,fence} from './preload.js'
import {lightField,lightSurfaces} from './lighting.js'
import * as T from 'three'
import {Motion,eyeHeight} from './motion.js'
import {World} from './physics.js'
const $=id=>document.getElementById(id)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(72,1,.146,2200)
const player=new Motion(),feet=new T.Vector3(),campus=new T.Group()
const touch=matchMedia('(pointer:coarse)').matches
const dialog=document.querySelector('dialog')
const mac=window.webkit?.messageHandlers?.campus
let edgeSpeed=0,tiltSpeed=0,tiltDistance=0
function verticalTurn(y,dy){
  const margin=Math.min(154,innerHeight*.21)
  const gap=innerHeight-1-y
  const direction=gap<margin?1:y<margin?-1:0
  if(!direction||dy*direction<0){
    tiltDistance=0
    return 0
  }
  tiltDistance+=Math.abs(dy)
  if(tiltDistance<12)return 0
  const depth=Math.max(0,Math.min(1,(margin-Math.min(y,gap))/(margin*.55)))
  return direction*depth*depth*(3-2*depth)*1.85
}
function edgeTurn(x,dx){
  const margin=Math.min(36,innerWidth*.055)
  const side=x<margin?-1:x>innerWidth-1-margin?1:0
  if(!side||side*dx<0)return 0
  if(!dx)return edgeSpeed
  const amount=1-Math.max(0,Math.min(x,innerWidth-1-x))/margin
  return side*amount*amount*2.65
}
function resetLook(){
  edgeSpeed=tiltSpeed=tiltDistance=0
  if(!touch)lookX=lookY=undefined
}
const sky=new T.Color(0xc5deea)
let renderer,world,running=false,yaw=0,pitch=0,eye=eyeHeight,lookId,lookX,lookY,previous=0,acc=0
function setup(){
  $('world').append(renderer.domElement)
  T.ShaderChunk.tonemapping_pars_fragment=T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',`vec3 CustomToneMapping(vec3 col){
    col=max(col,vec3(0.));
    vec3 film=ACESFilmicToneMapping(col);
    vec3 raw=clamp(col*toneMappingExposure,0.,1.);
    vec3 graded=mix(raw,film,.683);
    float l=dot(graded,vec3(.2126,.7152,.0722));
    return mix(vec3(l),graded,.87)*vec3(.973,1.,1.018)+vec3(.0017,.0021,.0033);
  }`)
  renderer.toneMapping=T.CustomToneMapping
  renderer.toneMappingExposure=1.054
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  scene.background=sky
  scene.fog=new T.Fog(0xd1dee5,225,829)
  scene.add(campus,new T.HemisphereLight(0xe0efff,0xffdcc0,1.92))
  const sun=new T.DirectionalLight(0xfff3de,3.44)
  sun.position.set(110,199,70)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize,touch?2048:6144))
  Object.assign(sun.shadow.camera,{left:-245,right:245,top:245,bottom:-245,near:.5,far:520})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.095;sun.shadow.bias=-.00013;sun.shadow.radius=2
  scene.add(sun)
  const horizon=new T.Mesh(new T.SphereGeometry(2040,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{skyMap:{value:maps.sky},cirrus:{value:maps.cirrus}},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:environment+`varying vec3 v;uniform sampler2D cirrus;
    void main(){
      vec3 d=normalize(v);
      float a=atan(d.x,-d.z)*.159154943+.5;
      float r=asin(clamp(d.y,-1.,1.))*.558+.12;
      float edge=smoothstep(.428,.499,abs(a-.5));
      vec3 wisps=texture2D(cirrus,vec2(a,r)).rgb;
      vec3 extension=texture2D(cirrus,vec2(.5+.42*(fract(a+.5)-.5),r)).rgb;
      float cap=smoothstep(.947,.998,d.y);
      vec3 air=mix(wisps,extension,edge);
      air=mix(air,vec3(.023,.146,.423),cap);
      vec3 blend=cloudLight(d)*.36+air*.73;
      vec3 col=mix(vec3(.764,.821,.836),blend,smoothstep(-.07,.20,d.y));
      col+=vec3(1.,.85,.7)*.23*pow(max(dot(normalize(vec3(110.,199.,70.)),d),0.),18.);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }))
  horizon.onBeforeRender=(renderer,scene,eye)=>{horizon.position.copy(eye.position);horizon.updateMatrixWorld()}
  horizon.renderOrder=300
  scene.add(horizon)
  const ground=new T.Mesh(new T.PlaneGeometry(3000,3000),new T.MeshBasicMaterial({color:0xdce4e3}))
  ground.renderOrder=290
  ground.rotation.x=-Math.PI/2;ground.position.y=-2.85;scene.add(ground)
  resize()
}
let statsTime=0,frames=0
function monitor(now){
  if(!running||document.hidden)return
  frames++
  if(now-statsTime>=1000){
    $('fps').textContent=Math.round(1000*frames/(now-statsTime))+' FPS'
    statsTime=now;frames=0
  }
}
let frustumScale=1
function resize(){
  resetLook()
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight)
  camera.aspect=w/h
  const side=Math.tan(camera.fov*Math.PI/360)
  frustumScale=1/Math.hypot(1,side,side*camera.aspect)
  camera.near=Math.min(.154,.282*frustumScale)
  camera.updateProjectionMatrix()
  const budget=touch?1890000:4096000
  const ratio=Math.min(devicePixelRatio,touch?1.75:2,Math.sqrt(budget/(w*h)))
  if(renderer.domElement.width!==Math.floor(w*ratio)||renderer.domElement.height!==Math.floor(h*ratio))renderer.setDrawingBufferSize(w,h,ratio)
}
const beforeStep=new T.Vector3()
const step=1/120
function savePosition(){
  beforeStep.copy(feet)
  beforeStep.y+=player.viewHeight(eye)
}
let aerial=null
function home(){
  aerial=null
  player.reset()
  feet.set(-39,20,90)
  feet.y=(world.floor(feet)??11.5)+.015
  pitch=.347;yaw=-.421;eye=eyeHeight
  savePosition()
}
function overview(){
  clearInput()
  if(aerial){
    yaw=aerial.yaw;pitch=aerial.pitch;aerial=null
    keys.hint('return')
  }else{
    aerial={yaw,pitch}
    const wide=innerWidth>innerHeight*1.29
    pitch=wide?-.874:-.83;yaw=wide?1.035:-1.05
    if(running)keys.hint('overview')
  }
  acc=0
  savePosition()
  dirty=true
}
function orient(){
  pitch=T.MathUtils.clamp(pitch,-Math.PI*.495,Math.PI*.495)
  camera.rotation.set(pitch,yaw,0,'YXZ')
  camera.position.copy(feet);camera.position.y+=player.viewHeight(eye)
  if(aerial){
    if(innerWidth>innerHeight*1.29)camera.position.set(201,216.62,93)
    else camera.position.set(-205,211.62,125)
  }
  const radius=running&&!aerial&&world?world.nearRadius(beforeStep,camera.position):.282
  const near=Math.min(.154,radius*frustumScale)
  if(near!==camera.near){
    camera.near=near
    camera.updateProjectionMatrix()
  }
  if(running&&!aerial&&!free)camera.position.lerp(beforeStep,1-acc/step)
  const a=((Math.round(-yaw*180/Math.PI)%360)+360)%360
  const heading=t('compass')[Math.round(a/45)%8]+'  '+a+'°'
  const mode=t(aerial?'overview':player.flying?'flight':player.grounded?'walk':'air')
  if($('heading').textContent!==heading)$('heading').textContent=heading
  if($('mode').textContent!==mode)$('mode').textContent=mode
}
function render(now){
  const delta=T.MathUtils.clamp((now-previous)/1000,0,.09)
  previous=now
  monitor(now)
  if(running&&!free&&!document.pointerLockElement){
    yaw-=edgeSpeed*delta
    pitch-=tiltSpeed*delta
  }
  if(running&&!aerial&&!free){
    acc+=delta
    while(acc>=step){
      savePosition()
      world.step(feet,player,step,yaw)
      eye+=((player.crouched?1.31:eyeHeight)-eye)*(1-Math.exp(-step*17))
      acc-=step
    }
    if(feet.y< -3)home()
  }
  if(running||dirty){
    orient()
    animate(now)
    renderer.render(scene,camera)
    renderer.shadowMap.autoUpdate=false
    dirty=false
  }
  requestAnimationFrame(render)
}
let dirty=true,animate,keys
let free=false,held=false,unlocking=false,locked=false,turnAmount=0,cursorShown=false
const down=new Map()
function clearInput(){
  resetLook()
  down.clear()
  player.release()
  lookId=null
  $('stick').firstElementChild.style.transform=''
}
function releaseCursor(){
  mac?.postMessage('release')
  free=true
  locked=false
  held=true
  clearInput()
  document.body.classList.add('free')
  keys.hint('free')
  if(document.pointerLockElement){
    unlocking=true
    document.exitPointerLock()
  }
}
function pause(){
  if(running)mac?.postMessage('release')
  free=held=unlocking=locked=running=false
  clearInput()
  document.body.classList.remove('playing','free')
  keys?.hint('stop')
  if(document.pointerLockElement)document.exitPointerLock()
}
function resume(){
  if(dialog.open||!world||document.hidden)return
  const wasFree=free
  free=held=unlocking=false
  resetLook()
  savePosition()
  running=true;previous=statsTime=performance.now();frames=0;acc=0
  document.body.classList.remove('free')
  document.body.classList.add('playing')
  entered=true
  $('enter').firstChild.nodeValue=t('resume')+' '
  keys.hint(wasFree?'stop':aerial?'overview':'enter')
}
function enter(){
  if(!world||held||dialog.open||document.hidden)return
  const canvas=renderer.domElement
  if(running&&!free&&(touch||document.pointerLockElement===canvas))return
  if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur()
  if(!running||free)resume()
  if(mac)return mac.postMessage('play')
  if(touch||!canvas.requestPointerLock)return
  resetLook()
  try{
    canvas.requestPointerLock()?.catch(()=>{})
  }catch{}
}
function explain(credit){
  pause()
  $('instructions').hidden=credit;$('credits').hidden=!credit
  dialog.showModal()
}
function fullscreen(){
  if(mac)return mac.postMessage('fullscreen')
  if(document.fullscreenElement)document.exitFullscreen()
  else document.documentElement.requestFullscreen?.()
}
function action(code){
  if(aerial)overview()
  const flight=player.flying
  player.press(code,performance.now())
  if(code==='Space'){
    if(player.flying!==flight)keys.hint(player.flying?'fly':'stop')
    else if(!flight)keys.hint('jump')
  }else if(['KeyW','KeyS','KeyA','KeyD'].includes(code))keys.hint('walk')
}
function bind(){
  keys=controls()
  document.body.classList.toggle('touch',touch)
  if(!mac&&!document.fullscreenEnabled)$('full').hidden=true
  $('overview').onclick=overview
  $('home').onclick=()=>{home();dirty=true}
  $('full').onclick=fullscreen
  $('enter').onclick=enter
  $('info').onclick=()=>explain(true)
  $('help').onclick=()=>explain(false)
  $('pause').onclick=pause
  const canvas=renderer.domElement
  canvas.onclick=enter
  canvas.onmouseenter=canvas.onmouseleave=resetLook
  if(mac){
    window.campusInput=turn
    window.campusPause=pause
    window.campusSpace=pressed=>{
      if(running&&(!free||!pressed)&&!dialog.open)dispatchEvent(new KeyboardEvent(pressed?'keydown':'keyup',{code:'Space',key:' ',cancelable:true}))
    }
  }
  addEventListener('resize',()=>{resize();dirty=true})
  document.addEventListener('pointerlockchange',()=>{
    resetLook()
    if(document.pointerLockElement===canvas){
      if(!running||free||dialog.open||document.hidden)return document.exitPointerLock()
      locked=true
      return
    }
    if(unlocking&&free){
      unlocking=false
      if(!held)enter()
    }else if(locked)pause()
  })
  addEventListener('mousemove',e=>{
    if(mac||touch||!running||free)return
    const native=document.pointerLockElement===canvas
    if(!native&&(locked||e.target!==canvas))return
    const relative=native||lookX===undefined
    const dx=relative?e.movementX:e.clientX-lookX
    const dy=relative?e.movementY:e.clientY-lookY
    lookX=e.clientX;lookY=e.clientY
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return
    edgeSpeed=native?0:edgeTurn(e.clientX,dx)
    tiltSpeed=native?0:verticalTurn(e.clientY,dy)
    turn(dx,dy)
  })
  function turn(dx,dy){
    if(!running||free||!Number.isFinite(dx)||!Number.isFinite(dy))return
    yaw-=dx*.0022;pitch-=dy*.0022
    if(!cursorShown&&!aerial){
      turnAmount+=Math.abs(dx)+Math.abs(dy)
      if(turnAmount>460&&$('guide').hidden){keys.hint('cursor');cursorShown=true}
    }
  }
  addEventListener('keydown',e=>{
    if(dialog.open||e.defaultPrevented||e.metaKey||e.target===$('language'))return
    if(running&&!free&&e.code==='Space'){
      e.preventDefault()
      e.stopPropagation()
    }else if(e.isComposing)return
    if(e.code==='Escape'&&running){pause();return}
    const code=keys.resolve(e.code)
    if(!code||code==='Escape')return
    if(!running&&e.target.closest?.('button')&&['Space','Enter'].includes(e.code))return
    if(code==='AltLeft'){
      if(running&&!touch){
        e.preventDefault()
        if(!e.repeat&&!held)releaseCursor()
      }
      return
    }
    if(free||e.altKey&&!e.code.startsWith('Alt'))return
    if(e.ctrlKey&&!running)return
    if(e.repeat){if(running)e.preventDefault();return}
    if(code==='KeyH'){e.preventDefault();return explain(false)}
    if(code==='F3'){e.preventDefault();$('fps').hidden=!$('fps').hidden;return}
    if(code==='KeyF'){e.preventDefault();return fullscreen()}
    if(code==='KeyM'){e.preventDefault();return overview()}
    if(code==='KeyR'){e.preventDefault();home();dirty=true;keys.hint('stop');return}
    if(!running)return
    e.preventDefault()
    if(down.has(e.code))return
    down.set(e.code,code)
    action(code)
  },true)
  addEventListener('keyup',e=>{
    if(running&&!free&&e.code==='Space'&&!e.metaKey){
      e.preventDefault()
      e.stopPropagation()
    }
    if(held&&keys.resolve(e.code)==='AltLeft'){
      e.preventDefault()
      held=false
      if(!unlocking||!document.pointerLockElement)enter()
      return
    }
    const code=down.get(e.code)
    down.delete(e.code)
    if(code&&![...down.values()].includes(code))player.lift(code)
  },true)
  addEventListener('blur',pause)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  if(!touch)return
  canvas.onpointerdown=e=>{
    if(!running||free||document.pointerLockElement)return
    lookId=e.pointerId;lookX=e.clientX;lookY=e.clientY;canvas.setPointerCapture(lookId)
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==lookId)return
    yaw-=(e.clientX-lookX)*.005;pitch-=(e.clientY-lookY)*.005;lookX=e.clientX;lookY=e.clientY
  }
  canvas.onlostpointercapture=()=>lookId=null
  for(const [id,code] of [['up','Space'],['down','ShiftLeft']]){
    const el=$(id)
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);action(code)}
    el.onlostpointercapture=()=>player.lift(code)
  }
  const stick=$('stick')
  function move(x,y){
    if(Math.hypot(x,y)>12){
      if(aerial)overview()
      keys.hint('walk')
    }
    const dist=Math.max(1,Math.hypot(x,y)/36)
    stick.firstElementChild.style.transform='translate('+x/dist+'px,'+y/dist+'px)'
    for(const [key,on] of Object.entries({KeyA:x< -12,KeyD:x>12,KeyS:y>12,KeyW:y< -12})){
      if(on)player.keys.add(key);else player.lift(key)
    }
  }
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
  stick.onpointermove=e=>{
    if(!stick.hasPointerCapture(e.pointerId))return
    const r=stick.getBoundingClientRect();move(e.clientX-r.left-54,e.clientY-r.top-54)
  }
  stick.onlostpointercapture=()=>move(0,0)
}
let entered=false,loadState='loading'
function showProgress(state){
  loadState=state
  const value=$('load').querySelector('progress').value
  $('message').textContent=t(state)+(state==='loading'&&value?'  '+Math.floor(value)+'%':'')
}
languages(()=>{
  $('enter').firstChild.nodeValue=t(entered?'resume':'enter')+' '
  showProgress(loadState)
  keys?.translate()
  if(free)keys.hint(held?'free':'stop')
  dirty=true
})
function progress(value){
  if(!$('retry').hidden)return
  const bar=$('load').querySelector('progress')
  if(value<=bar.value)return
  bar.value=value
  showProgress(value>=95?'preparing':'loading')
}
async function main(){
  renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  const gl=renderer.getContext()
  const small=touch||renderer.capabilities.maxTextureSize<7680
  progress(3)
  const primary=Promise.all([lightField(small,gl.getParameter(gl.MAX_3D_TEXTURE_SIZE),renderer.capabilities.maxTextureSize),loadModels(progress),prepareMaps()])
  const prepare=touch?null:reflections(renderer)
  const [volume,models]=await primary
  const decoded=Promise.all(Object.values(maps).map(t=>t.image.decode?.().catch(()=>{})))
  setup()
  recovery(renderer,()=>{
    pause()
    $('panel').hidden=true
    $('load').hidden=false
    showProgress('recovering')
    return world?[feet.x,feet.y,feet.z,aerial?.yaw??yaw,aerial?.pitch??pitch,Number(player.flying)]:null
  })
  progress(49)
  const campusDetails=await assemble(scene,campus,maps,touch,progress,true,models)
  animate=campusDetails.animate
  scene.traverse(o=>{
    if(!o.isMesh)return
    if(o.material?.userData.detail?.startsWith('T'))o.renderOrder=200
    if(o.name.startsWith('Skyline ')||o.name==='District embankments')o.renderOrder=231
  })
  lightSurfaces(scene,volume)
  const starts=new Map([
    ['station',[173.43,9.86,70.63,-Math.PI*.03,-.028,0]],
    ['hhb',[534,4.70,14,-2.63,.095,0]]
  ])
  const state=restore()??starts.get(new URLSearchParams(location.search).get('start'))
  if(state)feet.fromArray(state)
  else feet.set(-39,12,90)
  await decoded
  const stream=prepare?await prepare(campusDetails,feet):null
  if(stream)animate=t=>{campusDetails.animate(t);stream(t)}
  progress(87)
  const hidden=[]
  scene.traverse(obj=>{
    if(obj.isMesh&&obj.frustumCulled){hidden.push(obj);obj.frustumCulled=false}
  })
  const ready=renderer.compileAsync(scene,camera)
  world=new World(campus)
  home()
  if(state){
    feet.fromArray(state)
    yaw=state[3];pitch=state[4];player.flying=Boolean(state[5])
    savePosition()
  }
  orient()
  progress(91)
  await ready
  progress(93)
  await new Promise(resolve=>requestAnimationFrame(resolve))
  renderer.render(scene,camera)
  hidden.forEach(obj=>obj.frustumCulled=true)
  progress(96)
  renderer.shadowMap.autoUpdate=false
  visibility(scene,camera)
  polishedRooms(renderer,scene,camera,small)
  await fence(renderer)
  bind()
  progress(100)
  $('load').hidden=true;$('panel').hidden=false
  requestAnimationFrame(render)
}
main().catch(e=>{
  console.error(e)
  $('load').querySelector('progress').hidden=true
  showProgress('failed')
  $('retry').onclick=()=>location.reload()
  $('retry').hidden=false
})
