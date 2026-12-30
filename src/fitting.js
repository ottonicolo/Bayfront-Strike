import * as T from 'three'
import {createFrames} from './frames.js'
import {outfitMaps} from './maps.js'
import {clamp} from './arena.js'
import {fxColors} from './suit-colors.js'

export async function fitting(canvas){
  await outfitMaps()
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.032,18)
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.14
  const sky=new T.HemisphereLight(0xeaf6ff,0xffdab1,1.64)
  scene.add(sky)
  function lamp(color,level,x,y,z){
    const l=new T.DirectionalLight(color,level)
    l.position.set(x,y,z);scene.add(l)
    return l
  }
  lamp(0xfff4e4,2.66,-3,6,4)
  lamp(0xff934d,4.2,-2,2,-2)
  lamp(0x6bcfff,3.01,3,2,-1)
  const shine=lamp(0x4fffe9,0,0,-1,1)
  const dummy={alive:true,team:0,id:0,preview:true,yaw:Math.PI,pitch:0,position:new T.Vector3(),grounded:true,
    hit:11,fire:11,crouch:0,speed:0,sprint:false,weapon:'rifle',reload:0,draw:1,ads:0,moveX:0,moveZ:0}
  const frame=createFrames(1),actors=[dummy],suits=[]
  const floor=new T.Mesh(new T.PlaneGeometry(1.36,1.06),new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    vertexShader:'varying vec2 xy;void main(){xy=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 xy;void main(){float s=max(0.,1.-dot(xy,xy));gl_FragColor=vec4(.005,.009,.022,s*s*.76);}'
  }))
  floor.rotation.x=-Math.PI/2
  scene.add(frame.group,floor)
  let frameId=0,last=0,tick=0,drag=-1,lastX=0
  let w=0,h=0,spin=0,target=.37,zoom=1,desired=1,focus=.92,to=.92
  const measure=new T.Vector3()
  function loop(now){
    const dt=last?Math.min(.08,(now-last)*.001):0
    last=now;tick+=dt
    const cw=canvas.clientWidth,ch=canvas.clientHeight
    if(cw!==w||ch!==h){
      w=Math.max(cw,1);h=Math.max(ch,1)
      renderer.setDrawingBufferSize(w,h,Math.min(devicePixelRatio,2,Math.sqrt(1980000/(w*h))))
      camera.aspect=w/h
      camera.updateProjectionMatrix()
    }
    const change=1-Math.exp(-13*dt)
    spin+=(target-spin)*(drag===-1?change:1)
    zoom+=(desired-zoom)*change
    focus+=(to-focus)*change
    dummy.yaw=Math.PI+spin
    const distance=Math.max(3.85,1.88/camera.aspect)/zoom
    camera.position.set(0,focus+distance*.067,distance)
    camera.lookAt(0,focus,0)
    measure.copy(camera.position)
    frame.update(actors,tick,dt,suits,measure)
    renderer.render(scene,camera)
    frameId=requestAnimationFrame(loop)
  }
  function focusOn(kind){
    if(kind==='face'||kind==='head'){desired=2.6;to=1.532}
    else if(kind==='body'||kind==='pack'){desired=1.63;to=1.215}
    else if(kind==='pants'){desired=1.56;to=.568}
    else{desired=1;to=.936}
    const aim=kind==='pack'?Math.PI+.22:kind==='face'?.042:.316
    target=aim+2*Math.PI*Math.round((spin-aim)/(2*Math.PI))
  }
  function dress(look,section,refocus){
    suits[0]=look
    shine.color.set(fxColors[look.fx]);shine.intensity=look.fx?.375:0
    if(refocus)focusOn(section)
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag!==-1)return
    canvas.setPointerCapture(e.pointerId)
    drag=e.pointerId;lastX=e.clientX;target=spin
  })
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==drag)return
    target+=(e.clientX-lastX)*7/Math.max(200,w)
    lastX=e.clientX
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
    if(drag===e.pointerId)drag=-1
  })
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    desired=clamp(desired*Math.exp(-e.deltaY*.00148),.91,2.85)
  },{passive:false})
  return {dress,spin(){target+=Math.PI},start(look,category){
    if(frameId)cancelAnimationFrame(frameId)
    dress(look,category,true)
    spin=target;last=0;zoom=desired;focus=to
    loop(performance.now())
  },stop(){
    cancelAnimationFrame(frameId)
    frameId=0;drag=-1
  }}
}
