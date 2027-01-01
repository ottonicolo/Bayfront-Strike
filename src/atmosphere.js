import * as T from 'three'
import {stride,globalCell} from './podium.js'
import {buildings} from './places.js'

const windowLight=`
  float wxOffice=roomScale.z;
  float wxWarm=smoothstep(.485,.55,wxOffice);
  float wxLight=min(1.,wxState.z*.59+wxState.w);
  vec2 wxPane=abs(fract(panePoint)-.5);
  float wxTrim=1.-smoothstep(.429,.499,max(wxPane.x,wxPane.y));
  vec3 wxLamp=mix(vec3(.408,.67,.92),vec3(1.,.624,.275),step(.618,wxOffice));
  float wxFacing=clamp(dot(normalize(glassNormal),normalize(cameraPosition-windowPoint)),0.,1.);
  gl_FragColor.rgb*=mix(vec3(1.),vec3(.231,.351,.526),wxLight)*(1.-.23*wxState.x);
  gl_FragColor.rgb+=wxLight*wxWarm*(.74+.26*wxTrim)*(.3+.7*wxFacing)*wxLamp*(.187+gl_FragColor.rgb*2.16);
  #include <tonemapping_fragment>
`
const northLight=`
  float wxLight=min(1.,wxState.z*.52+wxState.w);
  vec3 wxP=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
  vec3 wxBay=floor(wxP*vec3(.23,.24,.23));
  float wxLit=step(.6,fract(sin(dot(wxBay,vec3(13.5,34.8,7.5)))*7823.54));
  float wxSlat=.86+.14*sin(glassUV.y*146.);
  gl_FragColor.rgb*=1.-.51*wxLight;
  gl_FragColor.rgb+=vec3(.472,.321,.148)*wxLit*wxLight*wxSlat;
  #include <tonemapping_fragment>
`

const paving=`
  if(wxState.y>.001){
    vec3 wxP=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec3 wxN=normalize((vec4(normal,0.)*viewMatrix).xyz);
    vec2 wxPlan=mat2(.963629,-.267242,.267242,.963629)*wxP.xz;
    ivec2 wxCell=ivec2(floor(wxPlan*2.+vec2(320.,400.)));
    float wxH=texelFetch(wxGround,clamp(wxCell,ivec2(0),textureSize(wxGround,0)-1),0).r*25.5;
    float wxFilm=smoothstep(.61,.94,wxN.y)*(1.-smoothstep(.109,.292,abs(wxH-wxP.y)))*step(.2,wxH);
    if(wxFilm>.001){
      vec3 wxRay=normalize(wxP-cameraPosition);
      float wxAngle=pow(clamp(1.+dot(wxRay,wxN),0.,1.),3.);
      float wxPatch=sin(wxPlan.y*2.1+cos(wxPlan.x*1.35))*sin(wxPlan.x*2.54+wxPlan.y*.78);
      vec2 wxWave=sin(wxPlan*32.+wxClock*5.)+sin(wxPlan.yx*19.-wxClock*3.);
      vec3 wxNormal=normalize(wxN+vec3(wxWave.x,0.,wxWave.y)*.012);
      vec3 wxBounce=textureLod(wxMirror,reflect(wxRay,wxNormal),3.66+wxPatch*1.354).rgb;
      wxBounce=wxBounce*mix(vec3(.53,.611,.711),vec3(.126,.214,.398),wxState.w)+.12*wxHaze;
      float wxWet=wxFilm*wxState.y*(.84+.15*wxPatch);
      vec3 wxTone=mix(outgoingLight*.691,wxBounce,.118+.52*wxAngle);
      outgoingLight=mix(outgoingLight,wxTone,wxWet);
    }
  }
  #include <opaque_fragment>
`
const source=`uniform vec4 wxState;
uniform vec3 wxHaze;
uniform float wxClock;
`
const floors=/^(B3655618355|B3659318508|B3662618344|Stair flights|University Square · two granite steps|CDEF Court · (paving|brick)|J west \/ walkway|Shaw \/ arcade paving|Eastern wings · limestone|Li Ka Shing Tower · podium hall · finish)/

function respond(scene,uniforms){
  const hooks=[]
  const used=new Set()
  scene.traverse(o=>{
    const material=o.material
    if(!o.isMesh||!material||used.has(material))return
    const name=o.name||o.parent?.name||''
    const glass=material.name==='Bronze insulated glass'
    const north=material.name==='North campus · glass'
    const skyline=material.isShaderMaterial&&material.fragmentShader.includes('varying vec4 layoutData;')
    const ground=material.isShaderMaterial&&material.fragmentShader.includes('vec4(harbourFloor(site),')
    const wet=floors.test(name)&&(material.isMeshStandardMaterial||material.isMeshLambertMaterial||material.isMeshPhongMaterial)
    if(!glass&&!north&&!skyline&&!wet&&!ground)return
    used.add(material)
    const prior=material.onBeforeCompile,key=material.customProgramCacheKey,id=key.call(material)
    const tag=glass?'windows':north?'north':skyline?'horizon':ground?'shore':'paving'
    material.customProgramCacheKey=()=>id+'-weather-'+tag
    material.onBeforeCompile=function(s,r){
      prior.call(this,s,r)
      Object.assign(s.uniforms,uniforms)
      let code=s.fragmentShader
      if(glass||north)code=code.replace('#include <tonemapping_fragment>',glass?windowLight:northLight)
      if(wet)code='uniform sampler2D wxGround;\nuniform samplerCube wxMirror;\n'+code.replace('#include <opaque_fragment>',paving)
      if(skyline){
        code=code.replace('vec3 color=base;',`
          vec3 color=base;
          float wxPower=min(1.,wxState.z*.529+wxState.w);
          vec3 wxGlow=vec3(0.);`)
        code=code.replace('color=mix(base,glass,',`
          float wxLit=step(.641,phase);
          vec3 wxLamp=mix(vec3(.432,.579,.783),vec3(1.,.69,.323),step(.738,phase));
          wxGlow=wxLamp*window*(1.-beam*.73)*mix(wxLit,.36,smoothstep(.13,.63,u))*.665;
          color=mix(base,glass,`)
        code=code.replace('color*=lit;',`
          color*=lit*mix(vec3(1.),vec3(.067,.119,.193),wxPower)*(1.-.38*wxState.x);
          color+=wxGlow*wxPower;`)
        code=code.replace('color=mix(color,haze,',`
          haze=mix(haze,wxHaze,max(max(wxPower,wxState.z),wxState.x));
          color=mix(color,haze,`)
      }
      if(ground)code=code.replace('#include <tonemapping_fragment>',`
        gl_FragColor.rgb*=mix(vec3(1.),vec3(.097,.163,.256),wxState.w)*(1.-.387*wxState.x-.29*wxState.z);
        #include <tonemapping_fragment>`)
      s.fragmentShader=source+code
    }
    material.needsUpdate=true
    hooks.push(()=>{
      material.onBeforeCompile=prior
      material.customProgramCacheKey=key
      material.needsUpdate=true
    })
  })
  return ()=>{for(const undo of hooks)undo()}
}

const streaks=`
  attribute vec4 drip;
  uniform vec3 wxEye;
  uniform float wxReach;
  uniform float wxClock;
  uniform vec4 wxState;
  varying vec2 dropUV;
  varying float dropAlpha;
  varying float splash;
  varying float age;
  void main(){
    dropUV=position.xy;
    float seed=abs(drip.w);
    vec3 foot=drip.xyz;
    float span=16.;
    float rate=8.+seed*6.;
    float offset=max(0.,wxEye.y-foot.y-8.5);
    float phase=fract((wxClock*rate+offset)/span+seed*73.);
    float reach=distance(foot.xz,wxEye.xz);
    age=phase*(span/(rate*.238));
    splash=position.z;
    float density=1.-smoothstep(.12+.88*wxState.y,.24+.88*wxState.y,fract(seed*147.));
    dropAlpha=wxState.y*density;
    if(dropAlpha<.007||(splash>.5&&(age>1.||reach>15.||offset>.01||(splash<1.5&&drip.w<0.)))){
      gl_Position=vec4(2.,2.,2.,1.);
      return;
    }
    if(splash<.5){
      vec3 pos=foot+vec3(.065*(1.-phase),(1.-phase)*span+offset,.054*(1.-phase));
      vec4 center=modelViewMatrix*vec4(pos,1.);
      float len=.142+seed*.152;
      vec3 tangent=mat3(modelViewMatrix)*vec3(.035*len,len,.025*len);
      vec2 axis=tangent.xy*center.z-center.xy*tangent.z;
      vec2 side=vec2(-axis.y,axis.x)/max(.001,length(axis));
      center.xyz+=tangent*position.y*.5;
      center.xy+=side*position.x*clamp(-center.z*.000965,.0038,.019);
      dropAlpha*=.379*smoothstep(.221,.92,-center.z)*(1.-smoothstep(wxReach*.34,wxReach,reach));
      gl_Position=projectionMatrix*center;
    }else if(splash<1.5){
      float radius=.015+age*.137;
      vec3 pos=foot+vec3(position.x*radius,.028,position.y*radius);
      dropAlpha*=.47*(1.-age)*(1.-smoothstep(5.,15.,reach));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
    }else{
      float angle=seed*63.;
      vec3 pos=foot+vec3(cos(angle)*age*.139,.026+.38*age*(1.-age),sin(angle)*age*.139);
      vec4 center=modelViewMatrix*vec4(pos,1.);
      center.xy+=position.xy*vec2(.012,.018);
      dropAlpha*=.724*(1.-age)*(1.-smoothstep(4.,9.5,reach));
      gl_Position=projectionMatrix*center;
    }
  }`
const droplets=`
  uniform vec4 wxState;
  varying vec2 dropUV;
  varying float dropAlpha;
  varying float splash;
  varying float age;
  void main(){
    float d=length(dropUV);
    float shape=1.-smoothstep(.15,1.,d);
    if(splash>.5&&splash<1.5){
      float width=max(.065,fwidth(d));
      shape=1.-smoothstep(.025,width+.043,abs(d-.788));
    }
    float alpha=shape*dropAlpha;
    if(alpha<.006)discard;
    gl_FragColor=vec4(mix(vec3(.731,.831,.925),vec3(.367,.555,.86),wxState.w),alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

function weatherMap(arena){
  const cells=new Uint8Array(arena.floor.length)
  for(let k=0;k<cells.length;k++){
    if(arena.floor[k]&&!arena.ceiling[k])cells[k]=Math.min(255,Math.round(arena.floor[k]/10))
  }
  const mask=new T.DataTexture(cells,stride,cells.length/stride,T.RedFormat)
  mask.name='Outdoor paving'
  mask.needsUpdate=true
  return mask
}

function roofHeights(layout,arena){
  const heights=new Uint16Array(arena.roof??arena.floor.length)
  const [cx,cz]=layout.campusCenter
  for(const h of buildings(layout)){
    const x=cx+h.x,z=cz+h.z,w=h.width*.5,d=h.depth*.5
    for(let j=Math.ceil((z-d)*2-.5);j*.5+.25<z+d;j++)for(let i=Math.ceil((x-w)*2-.5);i*.5+.25<x+w;i++){
      const u=i*.5+.25,v=j*.5+.25,k=globalCell(u,v)
      const door=Math.abs(u-x)<=1.35&&v-z>=d-.9
      const wall=Math.abs(u-x)>=w-.17||Math.abs(v-z)>=d-.17
      heights[k]=Math.max(heights[k],Math.round((h.y+(door?2.5:wall?.95:0))*100))
    }
  }
  return heights
}

function rainSheet(arena,compact,uniforms){
  const radius=compact?16:24
  uniforms.wxReach={value:radius}
  const extent=radius*2+7
  const geometry=new T.InstancedBufferGeometry(),positions=[],indices=[]
  for(let i=0;i<(compact?2:3);i++){
    const n=positions.length/3
    positions.push(-1,-1,i,1,-1,i,1,1,i,-1,1,i)
    indices.push(n,n+1,n+2,n,n+2,n+3)
  }
  const drops=new T.InstancedBufferAttribute(new Float32Array(extent*extent*16),4).setUsage(T.DynamicDrawUsage)
  geometry.setIndex(indices)
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('drip',drops)
  geometry.instanceCount=0
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms,vertexShader:streaks,fragmentShader:droplets,
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true
  }))
  mesh.name='Rain · drops and splashes'
  mesh.frustumCulled=false
  mesh.rotation.y=arena.origin[3]
  mesh.visible=false
  mesh.renderOrder=5
  const decks=new WeakMap()
  let lastX,lastZ,lastY,lastArena
  function update(game,preparing=false){
    const eye=uniforms.wxEye.value
    const x=Math.round(eye.x/4)*4,z=Math.round(eye.z/4)*4
    const air=preparing||eye.y>26||!!game.view?.place
    mesh.visible=preparing||uniforms.wxState.value.y>.001
    if(!mesh.visible||x===lastX&&z===lastZ&&air===lastY&&lastArena===game.arena)return
    lastX=x;lastZ=z;lastY=air;lastArena=game.arena
    if(air&&!decks.has(lastArena))decks.set(lastArena,roofHeights(lastArena,arena))
    const roof=air&&decks.get(lastArena)
    const limit=(radius+3)**2
    let count=0
    for(let j=z*2-extent;j<z*2+extent;j++)for(let i=x*2-extent;i<x*2+extent;i++){
      const u=i*.5+.25,v=j*.5+.25
      if((u-x)**2+(v-z)**2>=limit)continue
      const k=globalCell(u,v)
      const inside=u>=-160&&u<160&&v>=-200&&v<240
      if(!air&&(!inside||!arena.floor[k]||arena.ceiling[k]))continue
      let bits=Math.imul(i,1597334677)^Math.imul(j,3812015801)
      bits=Math.imul(bits^bits>>>16,2246822507)
      bits=(bits^bits>>>13)>>>0
      if(compact&&(bits&1))continue
      const jitterX=((bits>>8&255)/255-.5)*.111
      const jitterZ=((bits>>16&255)/255-.5)*.111
      const floor=inside?(air?Math.max(arena.floor[k],arena.wall[k],roof[k],arena.ceiling[k]):arena.floor[k])*.01:0
      const lawn=Math.abs(floor-11.638)<.045&&u>-24.405&&u<11.865&&v>44.455&&v<100.245
      drops.setXYZW(count++,u+jitterX,floor,v+jitterZ,(lawn?-bits:bits)/4294967296)
    }
    geometry.instanceCount=count
    drops.clearUpdateRanges()
    if(count){
      drops.addUpdateRange(0,count*4)
      drops.needsUpdate=true
    }
  }
  function prepare(){
    if(mesh.visible||decks.has(arena))return
    update({arena},true)
    mesh.visible=false
    geometry.instanceCount=0
    lastArena=null
  }
  function warm(draw){
    const {visible}=mesh,{instanceCount}=geometry
    mesh.visible=true
    geometry.instanceCount=1
    try{return draw()}
    finally{
      mesh.visible=visible
      geometry.instanceCount=instanceCount
    }
  }
  return {mesh,update,prepare,warm}
}

export function atmosphere(scenery,arena,climate,cube,fog,compact=false){
  const mask=weatherMap(arena)
  const uniforms={
    wxState:{value:climate},wxClock:{value:0},wxEye:{value:new T.Vector3()},
    wxGround:{value:mask},wxMirror:{value:cube},wxHaze:{value:fog.color}
  }
  const restore=respond(scenery,uniforms)
  const rain=rainSheet(arena,compact,uniforms)
  return {group:rain.mesh,prepare:rain.prepare,warm:rain.warm,update(game,pose){
    const [cx,cz]=game.arena.campusCenter
    uniforms.wxEye.value.set(pose.x+cx,pose.y,pose.z+cz)
    uniforms.wxClock.value=game.time
    rain.update(game)
  },dispose(){
    restore()
    mask.dispose()
    rain.mesh.removeFromParent()
    rain.mesh.geometry.dispose()
    rain.mesh.material.dispose()
  }}
}
