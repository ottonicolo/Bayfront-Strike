import * as T from 'three'
import {createFrames} from './frames.js'
import {outfitMaps} from './maps.js'
import {clamp} from './arena.js'
import {fxColors} from './suit-colors.js'
import {isAnimal,species} from './species.js'
import {animalAngle} from './animal-poses.js'

const portraitZoom=[2.55,2.46,2.2,2.49,2.14,1.74,2.27,2.47,2.3,2.42,2.51,2.04]

export function mirrorLens(face,kind){
  const animal=isAnimal(face)
  const aim=animal?animalAngle(face-8,kind):null
  const angle=aim??(kind==='pack'?Math.PI+.22:kind==='face'?.021:kind==='head'?.694:.316)
  if(animal){
    const rabbit=face===13
    if(kind==='face'||kind==='head')return {zoom:portraitZoom[face-8],focus:rabbit?1.642:1.555,angle}
    if(kind==='pack'||kind==='body')return {zoom:rabbit?1.27:1.42,focus:rabbit?1.296:1.219,angle}
    if(kind==='pants')return {zoom:rabbit?.94:1.042,focus:rabbit?1.027:.948,angle}
    return {zoom:rabbit?.942:1,focus:rabbit?1.042:.978,angle}
  }
  if(kind==='face'||kind==='head'){
    return {zoom:2.83,focus:1.584,angle}
  }
  if(kind==='body'||kind==='pack')return {zoom:1.63,focus:1.222,angle}
  if(kind==='pants')return {zoom:1.56,focus:.568,angle}
  return {zoom:1,focus:.936,angle}
}

export function mirrorDistance(zoom,aspect){
  const width=2.56+.78*clamp((zoom-1.15)/.59,0,1)
  return Math.max(3.85,width/aspect)/zoom
}

const pitch=.067,cosine=1/Math.hypot(1,pitch),halfFov=Math.tan(16.5*Math.PI/180)
const portraitShift=(head,focus)=>head.x*.64*clamp((focus-1.31)*4.1,0,1)
function portraitDistance(group,head){
  const names=new Set(species.map(s=>'Close Animal '+s.replaceAll('-',' ')))
  const parts=group.children.filter(m=>names.has(m.name)||m.name.startsWith('Close Animal hat'))
  const matrix=new T.Matrix4(),point=new T.Vector3()
  let shift=0
  function required(focus,aspect){
    point.applyMatrix4(matrix)
    const y=point.y-focus,z=point.z
    const extent=Math.max(Math.abs(point.x-shift)/aspect,Math.abs(y-pitch*z)*cosine)
    return cosine*(extent/(halfFov*.934)+(z+pitch*y)*cosine)
  }
  return (focus,aspect,distance=0)=>{
    for(const mesh of parts){
      if(!mesh.visible||!mesh.count)continue
      const g=mesh.geometry
      if(!g.boundingBox)g.computeBoundingBox()
      const {min,max}=g.boundingBox
      mesh.getMatrixAt(0,matrix)
      if(names.has(mesh.name)){
        head.setFromMatrixPosition(matrix)
        shift=portraitShift(head,focus)
      }
      for(let i=0;i<8;i++){
        point.set(i&1?min.x:max.x,i&2?min.y:max.y,i&4?min.z:max.z)
        if(required(focus,aspect)<=distance)continue
        const p=g.attributes.position
        for(let j=0;j<p.count;j++){
          point.fromBufferAttribute(p,j)
          distance=Math.max(distance,required(focus,aspect))
        }
        break
      }
    }
    return distance
  }
}

export async function fitting(canvas){
  await outfitMaps()
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1,.032,18)
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.086
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const sky=new T.HemisphereLight(0xf0f2ff,0xffc39d,1.07)
  scene.add(sky)
  function lamp(color,level,x,y,z){
    const l=new T.DirectionalLight(color,level)
    l.position.set(x,y,z);scene.add(l)
    return l
  }
  const key=lamp(0xffe6d2,3.08,-3.48,5.56,4.71)
  key.target.position.y=1.01
  scene.add(key.target)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow,{bias:-.00021,normalBias:.0038,intensity:.68,radius:3.1})
  Object.assign(key.shadow.camera,{left:-1.23,right:1.23,top:1.23,bottom:-1.23,near:5.31,far:9.49})
  key.shadow.camera.updateProjectionMatrix()
  lamp(0xb1d4ff,.78,3.64,1.54,3.12)
  const rim=lamp(0xff9b4d,6.17,2.45,2.78,-3.14)
  lamp(0xb7d4ff,3.08,-3.07,2.39,-3.22)
  const shine=lamp(0x4fffe9,0,0,-1,1)
  const dummy={alive:true,team:0,id:0,preview:true,yaw:Math.PI,pitch:0,position:new T.Vector3(),grounded:true,
    hit:11,fire:11,crouch:0,speed:0,sprint:false,weapon:'rifle',reload:0,draw:1,ads:0,moveX:0,moveZ:0}
  const frame=createFrames(1),actors=[dummy],suits=[]
  const center=new T.Vector3(0,1.53,0)
  const fitHead=portraitDistance(frame.group,center)
  const sleeves=frame.group.children.filter(m=>m.name.startsWith('Close Cuff sleeve'))
  const arm=new T.Matrix4()
  for(const mesh of frame.group.children){
    mesh.castShadow=mesh.receiveShadow
    const studio=mesh.material.userData.studioLight
    if(studio)studio.value=1
    const head=mesh.material.userData.studioHead
    if(head)head.value=center
  }
  const floor=new T.Mesh(new T.PlaneGeometry(2.42,1.78),new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    vertexShader:'varying vec2 xy;void main(){xy=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 xy;
      void main(){
        vec2 footprint=xy*vec2(2.7,3.72);
        vec2 penumbra=(xy-vec2(.164,.092))*vec2(1.88,2.63);
        float contact=.39*exp(-dot(footprint,footprint));
        float shade=.28*exp(-dot(penumbra,penumbra));
        float fade=1.-smoothstep(.54,.99,dot(xy,xy));
        gl_FragColor=vec4(.026,.014,.033,(contact+shade)*fade);
      }`
  }))
  floor.rotation.x=-Math.PI/2
  floor.renderOrder=-2
  scene.add(frame.group,floor)
  let frameId=0,last=0,tick=0,drag=-1,lastX=0,face=-1,lens
  let w=0,h=0,spin=0,target=.37,zoom=1,desired=1,focus=.92,to=.92,clearance=0
  const measure=new T.Vector3()
  function loop(now){
    const dt=last?Math.min(.08,(now-last)*.001):0
    last=now;tick+=dt
    rim.position.set(2.45+.61*Math.sin(tick*.68),2.78+.49*Math.sin(tick*.51+1.32),-3.14)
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
    let distance=mirrorDistance(zoom,camera.aspect)
    measure.set(0,focus+distance*pitch,distance)
    frame.update(actors,tick,dt,suits,measure)
    let shift=0
    if(isAnimal(face)){
      const safe=fitHead(focus,camera.aspect,distance)
      shift=portraitShift(center,focus)
      for(const sleeve of sleeves){
        if(!sleeve.visible||sleeve.count!==2)continue
        const points=sleeve.material.userData.studioSleeves.value
        for(let i=0;i<2;i++){
          sleeve.getMatrixAt(i,arm)
          points[i*2].set(0,-.016,0).applyMatrix4(arm)
          points[i*2+1].set(0,-.288,0).applyMatrix4(arm)
        }
      }
      clearance=clearance>distance?clearance+(distance-clearance)*change:0
      if(safe>distance)clearance=Math.max(clearance,safe)
      distance=Math.max(distance,clearance)
    }
    camera.position.set(shift,focus+distance*pitch,distance)
    camera.lookAt(shift,focus,0)
    renderer.render(scene,camera)
    if(canvas.dataset.ready==='false'&&Math.abs(spin-target)+Math.abs(zoom-desired)+Math.abs(focus-to)<.013){
      const phase=(tick*(isAnimal(face)?.233:.243)+face*.067)%1
      if(phase<.396||phase>.564)canvas.dataset.ready='true'
    }
    frameId=requestAnimationFrame(loop)
  }
  function focusOn(kind){
    lens=mirrorLens(face,kind)
    desired=lens.zoom
    to=lens.focus
    target=lens.angle+2*Math.PI*Math.round((spin-lens.angle)/(2*Math.PI))
  }
  function dress(look,section,refocus){
    suits[0]=look
    const changed=face!==look.face
    face=look.face
    if(changed)clearance=0
    canvas.dataset.ready='false'
    canvas.dataset.face=String(face)
    canvas.dataset.hat=String(look.head)
    shine.color.set(fxColors[look.fx]);shine.intensity=look.fx?.375:0
    if(refocus||changed)focusOn(section)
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
    canvas.dataset.ready='false'
    desired=clamp(desired*Math.exp(-e.deltaY*.00148),.91,2.85)
    if(isAnimal(face)){
      const edge=mirrorLens(face,desired>lens.zoom?'face':'sets')
      const span=1/lens.zoom-1/edge.zoom
      const mix=span?clamp((1/lens.zoom-1/desired)/span,0,1):0
      to=lens.focus+mix*(edge.focus-lens.focus)
    }
  },{passive:false})
  return {dress,spin(){canvas.dataset.ready='false';target+=Math.PI},start(look,category){
    if(frameId)cancelAnimationFrame(frameId)
    dress(look,category,true)
    spin=target;last=0;zoom=desired;focus=to;clearance=0
    loop(performance.now())
  },stop(){
    cancelAnimationFrame(frameId)
    frameId=0;drag=-1
  }}
}
