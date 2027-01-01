import * as T from 'three'
import {prepareCelestialModel} from './celestial-model.js'
import {newCast} from './celestial-stage.js'
import {createCelestialFx} from './celestial-fx.js'
import {divinities,grantDivinity,maxHealth,powers} from './divinity.js'
import {body} from './ordnance.js'
import {celestialMaps,maps} from './maps.js'
import {t} from './language.js'

const $=id=>document.getElementById(id)
const previews=new WeakMap()

export function drift(node){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  for(let i=0;i<21;i++){
    const mote=document.createElement('i')
    mote.style.cssText='left:'+(40+(i*17%57))+'%;top:'+((i*41+28)%98)+'%;width:'+(7+i*9%16)+
      'px;animation-delay:-'+(i*1.561).toFixed(3)+'s;animation-duration:'+(6+i*5%8)+'s'
    node.append(mote)
  }
}

function pedestal(){
  const sign=new T.Mesh(new T.PlaneGeometry(1.86,1.86),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{atlas:{value:maps['celestial-fx-relay']},index:{value:0},angle:{value:0}},
    vertexShader:`
    varying vec2 cell;
    void main(){
      cell=uv-.5;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    uniform sampler2D atlas;
    uniform float index,angle;
    varying vec2 cell;
    void main(){
      float r=length(cell);
      if(r>.5)discard;
      mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
      vec4 sun=texture2D(atlas,(spin*cell+vec2(index+.5,2.5))/3.);
      vec3 rgb=pow(max(sun.rgb,vec3(0.)),vec3(.455));
      float light=max(max(rgb.r,rgb.g),rgb.b)*sun.a*(1.-smoothstep(.43,.5,r));
      float shadow=exp(-r*r*16.)*.79;
      gl_FragColor=vec4(rgb,clamp(shadow+light*.77,0.,1.));
    }`
  }))
  sign.rotation.x=-Math.PI/2
  sign.position.y=.002
  return sign
}

function studio(canvas){
  if(previews.has(canvas))return previews.get(canvas)
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.02,15)
  const cast=newCast(),fx=createCelestialFx(maps),disc=pedestal()
  scene.add(cast.group,fx.group,disc)
  const sky=new T.HemisphereLight(0xf3f4ff,0xffc3ac,1.39)
  const key=new T.DirectionalLight(0xffefd4,2.85),rim=new T.DirectionalLight(0xff9d76,3.65)
  key.position.set(-3.8,5.6,4.4)
  rim.position.set(3,3.4,-4.7)
  scene.add(sky,key,rim)
  const actor=body(0,0,'')
  actor.preview=true
  const game={actors:[actor],view:actor,hero:actor,time:0,phase:'live'}
  let model,width=0,height=0
  function select(id){
    grantDivinity(actor,id)
    actor.name=id
    cast.assign([actor])
    model=cast.equip(id)
    disc.material.uniforms.index.value=divinities.indexOf(id)
    fx.reset()
  }
  function paint(dt,rotation,zoom){
    if(width!==canvas.clientWidth||height!==canvas.clientHeight){
      width=canvas.clientWidth
      height=canvas.clientHeight
      if(!width||!height)return
      camera.aspect=width/height
      camera.updateProjectionMatrix()
      renderer.setDrawingBufferSize(width,height,Math.min(2,Math.max(1.2,devicePixelRatio||1),Math.sqrt(3480000/(width*height))))
    }
    if(!width||!height)return
    game.time+=dt
    const focus=.979+zoom*.49
    const distance=Math.max(4.22,2.86/camera.aspect)/(1+zoom*1.24)
    camera.position.set(0,focus+distance*(.125-.107*zoom),distance)
    camera.lookAt(0,focus,0)
    camera.updateMatrixWorld()
    disc.material.uniforms.angle.value=game.time*.17
    actor.yaw=rotation
    cast.show(actor,model,game.time,dt)
    fx.update(game,[],dt,true,camera,cast)
    renderer.render(scene,camera)
  }
  const view={select,paint}
  previews.set(canvas,view)
  return view
}

export function openSanctum(initial,input,actions){
  const overlay=$('sanctum'),canvas=$('divineView'),cards=$('divineRoster').querySelectorAll('button')
  const abort=new AbortController()
  const listen=(node,key,cb)=>node.addEventListener(key,cb,{signal:abort.signal})
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  let id,ticket=0,preview,frame=0,previous=0,spin=false,drag=null,zoom=0,target=0,yaw=Math.PI-.27
  function paint(now){
    frame=0
    if(abort.signal.aborted||!preview)return
    const dt=previous?Math.max(0,Math.min(.05,(now-previous)/1000)):0
    previous=now
    if(spin)yaw+=dt*.7
    zoom=reduce?target:zoom+(target-zoom)*(1-Math.exp(-dt*11))
    preview.paint(dt,yaw,zoom)
    frame=requestAnimationFrame(paint)
  }
  async function select(next){
    const request=++ticket
    id=next
    overlay.dataset.deity=id
    for(const b of cards)b.setAttribute('aria-pressed',b.dataset.deity===id)
    $('divineTitle').textContent=id
    $('powerTitle').textContent=t('power'+id)
    const power=powers[id]
    $('powerDesc').textContent=t('cast'+id,id==='GPT'?power.duration:power.radius)
    $('powerVitals').textContent=maxHealth({divinity:id})+' HP  ·  '+power.range+' m  ·  '+t('cooldown',power.cooldown)
    $('flyKeys').textContent=t('flyKey',input.label('Space'))
    $('flyMode').textContent=t('soar',input.label('Space'),input.label('ControlLeft'))
    $('figureWait').textContent=t('loading')
    $('figureWait').hidden=false
    canvas.style.opacity='0'
    cancelAnimationFrame(frame)
    try{
      await Promise.all([celestialMaps(id),prepareCelestialModel(id)])
      if(abort.signal.aborted||request!==ticket)return
      preview=studio(canvas)
      preview.select(id)
      previous=0
      yaw=Math.PI-.27
      paint(performance.now())
      canvas.style.opacity='1'
      $('figureWait').hidden=true
    }catch(e){
      if(abort.signal.aborted||request!==ticket)return
      console.error(e)
      $('figureWait').textContent=t('retry')
    }
  }
  function rotate(value){
    spin=value
    $('divineSpin').setAttribute('aria-pressed',value)
  }
  function enlarge(value){
    target=value
    $('divineZoom').setAttribute('aria-pressed',value>.45)
  }
  for(const b of cards)listen(b,'click',()=>select(b.dataset.deity))
  listen($('divineSpin'),'click',()=>rotate(!spin))
  listen($('divineZoom'),'click',()=>enlarge(target>.45?0:1))
  listen($('divineEquip'),'click',()=>actions.pick(id))
  listen($('divineLearn'),'click',()=>actions.learn(id))
  listen($('figureWait'),'click',()=>select(id))
  listen(canvas,'keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      rotate(false)
      yaw+=e.key==='ArrowLeft'?-.2:.2
    }
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault()
      enlarge(e.key==='ArrowUp'?1:0)
    }
  })
  listen(canvas,'pointerdown',e=>{
    if(e.button!==0||drag)return
    drag={pointer:e.pointerId,x:e.clientX}
    if(canvas.hasPointerCapture?.(e.pointerId)===false&&e.isTrusted)canvas.setPointerCapture(e.pointerId)
    rotate(false)
  })
  listen(canvas,'pointermove',e=>{
    if(!drag||drag.pointer!==e.pointerId)return
    yaw+=(e.clientX-drag.x)*.011
    drag.x=e.clientX
  })
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])listen(canvas,ev,()=>{drag=null})
  listen(canvas,'wheel',e=>{
    e.preventDefault()
    enlarge(Math.min(1,Math.max(0,target-e.deltaY*(e.deltaMode?.08:.003))))
  })
  rotate(false)
  enlarge(0)
  select(initial)
  return {close(){abort.abort();cancelAnimationFrame(frame)}}
}
