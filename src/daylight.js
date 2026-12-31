import * as T from 'three'
import {maps,environment} from './maps.js'

export function daylight(scene,renderer,compact){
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
  scene.background=new T.Color(0xc5deea)
  scene.fog=new T.Fog(0xd1dee5,225,829)
  const dome=new T.HemisphereLight(0xe0efff,0xffdcc0,1.92)
  scene.add(dome)
  const sun=new T.DirectionalLight(0xfff3de,3.44)
  sun.position.set(110,199,70)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize,compact?1536:3072))
  Object.assign(sun.shadow.camera,{left:-63,right:63,top:63,bottom:-63,near:.5,far:520})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.059;sun.shadow.bias=-.00013;sun.shadow.radius=2
  scene.add(sun)
  const focus=new T.Vector3(),dir=new T.Vector3(),lightDir=new T.Vector3()
  const reference=new T.Vector3(110,199,70).normalize()
  const climate=new T.Vector4(),solar=reference.clone()
  const atmosphere={
    skyMap:{value:maps.sky},cirrus:{value:maps.cirrus},weather:{value:climate},
    sunAxis:{value:solar},hazeColor:{value:scene.fog.color},clock:{value:0}
  }
  const horizon=new T.Mesh(new T.SphereGeometry(2040,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:atmosphere,
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:environment+`
    varying vec3 v;
    uniform sampler2D cirrus;
    uniform vec4 weather;
    uniform vec3 sunAxis;
    uniform vec3 hazeColor;
    uniform float clock;
    float star(vec3 p){
      vec3 cell=fract(floor(p)*vec3(.1271,.1298,.1329));
      cell+=dot(cell,cell.yzx+39.32);
      return smoothstep(.9981,1.,fract((cell.x+cell.y)*cell.z));
    }
    void main(){
      vec3 d=normalize(v);
      float a=atan(d.x,-d.z)*.159154943+.5;
      float r=asin(clamp(d.y,-1.,1.))*.558+.12;
      float edge=smoothstep(.428,.499,abs(a-.5));
      vec2 wind=vec2(clock*.00071,clock*.000021);
      vec3 upper=texture2D(cirrus,vec2(a,r)+wind).rgb;
      vec3 lower=texture2D(cirrus,vec2(.5+.42*(fract(a+.5)-.5),r)+wind).rgb;
      vec3 puffs=mix(upper,lower,edge);
      float cap=smoothstep(.947,.998,d.y);
      float cloud=weather.x,rain=weather.y,amber=weather.z,night=weather.w;
      float light=max(0.,1.-amber-night);
      float slope=smoothstep(.035,.65,d.y);
      vec3 daylight=cloudLight(d)*.36+mix(puffs,vec3(.023,.146,.423),cap)*.73;
      float toward=max(dot(d,sunAxis),0.);
      float glow=pow(toward,6.);
      vec3 peach=mix(vec3(1.,.371,.124),vec3(.116,.099,.236),slope);
      vec3 sunset=peach*(.89+.28*puffs.r)+glow*vec3(.97,.386,.068);
      vec3 evening=mix(vec3(.046,.092,.164),vec3(.005,.012,.05),slope)+.027*puffs;
      vec3 air=daylight*light+sunset*amber+evening*night;
      vec3 scroll=normalize(d+vec3(clock*.00054,0.,clock*.00031));
      float cloudShape=dot(cloudLight(scroll),vec3(.16,.38,.07))+.26*puffs.g;
      vec3 cloudLightness=mix(vec3(.54,.603,.68),vec3(.208,.27,.35),rain);
      cloudLightness=mix(cloudLightness,vec3(.518,.297,.235),amber*.87);
      cloudLightness=mix(cloudLightness,vec3(.036,.058,.104),night);
      vec3 overcast=cloudLightness*(.64+.56*cloudShape+.17*glow);
      air=mix(air,overcast,cloud);
      float disc=smoothstep(.999855,.999952,toward);
      vec3 tint=vec3(1.,.845,.635)*light+vec3(1.,.525,.16)*amber+vec3(.31,.453,.73)*night;
      float strength=.165*pow(toward,18.)+.496*pow(toward,172.)+disc*1.72;
      float stars=star(d*369.)*(1.-smoothstep(.21,.92,length(fwidth(d))*250.));
      air+=(1.-cloud)*(strength*tint+night*stars*.48);
      vec3 col=mix(hazeColor,air,smoothstep(-.079,.162,d.y));
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  }))
  horizon.onBeforeRender=(renderer,scene,eye)=>{horizon.position.copy(eye.position);horizon.updateMatrixWorld()}
  horizon.renderOrder=300
  scene.add(horizon)
  const ground=new T.Mesh(new T.PlaneGeometry(3000,3000),new T.MeshBasicMaterial({color:0xdce4e3}))
  ground.renderOrder=290
  ground.rotation.x=-Math.PI/2;ground.position.y=-2.85;scene.add(ground)
  scene.add(sun.target)
  const colors=[0xe0efff,0xfec395,0x9ec2ff,0xd4dfeb,0xa3bdd8,
    0xffdcc0,0xd59984,0x8c93af,0xc2c1bd,0x8491a1,
    0xfff3de,0xffa052,0xb6d5ff,0xd8eaff,0xacccf0,
    0xd1dee5,0xffa46d,0x344d74,0xa6b6c3,0x788c9e].map(c=>new T.Color(c))
  let wide=false
  const scratch=new T.Color()
  function aim(){
    sun.position.copy(lightDir).multiplyScalar(wide?452:238).add(focus)
    sun.target.position.copy(focus)
    sun.target.updateMatrixWorld()
    renderer.shadowMap.needsUpdate=true
  }
  function configure(target,large=false){
    wide=large
    const range=large?272:73
    Object.assign(sun.shadow.camera,{left:-range,right:range,top:range,bottom:-range,far:large?935:520})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias=large?.11:.059
    focus.copy(target)
    focus.y+=12
    lightDir.copy(reference)
    aim()
  }
  configure.climate=climate
  configure.update=(weather,time,height)=>{
    const {from,to,mix,day,dusk,night}=weather
    const rain=(from==='rain'?1-mix:0)+(to==='rain'?mix:0)
    const cover=(from==='clear'?0:1-mix)+(to==='clear'?0:mix)
    climate.set(cover,rain,dusk,night)
    atmosphere.clock.value=time
    const elevation=Number.isFinite(weather.elevation)?weather.elevation:day*55+dusk*8
    const azimuth=weather.azimuth??2.138
    const altitude=T.MathUtils.degToRad(Math.max(.28,elevation)+night*39)
    const facing=azimuth+night*Math.PI
    solar.set(Math.sin(facing)*Math.cos(altitude),Math.sin(altitude),-Math.cos(facing)*Math.cos(altitude))
    dir.copy(solar)
    dir.y=Math.max(dir.y,.364)
    dir.normalize()
    if(lightDir.dot(dir)<.9986){
      lightDir.copy(dir)
      aim()
    }
    function tint(color,i){
      const add=(source,power)=>color.add(scratch.copy(source).multiplyScalar(power))
      color.setRGB(0,0,0)
      add(colors[i],day*(1-cover))
      add(colors[i+1],dusk*(1-cover*.52))
      add(colors[i+2],night)
      const grey=day+dusk*.52
      add(colors[i+3],(cover-rain)*grey)
      add(colors[i+4],rain*grey)
    }
    tint(dome.color,0)
    tint(dome.groundColor,5)
    tint(sun.color,10)
    tint(scene.fog.color,15)
    ground.material.color.copy(scene.fog.color)
    dome.intensity=(1.92*day+1.65*dusk+1.27*night)*(1+.38*cover)
    sun.intensity=(3.44*day+3.17*dusk+.89*night)*(1-.72*cover-.137*rain)
    const sky=T.MathUtils.smoothstep(height,22,162)
    scene.fog.near=(wide?146:225)*(1-.24*cover-.32*rain)+sky*149
    scene.fog.far=(wide?588:829)*(1-.13*cover-.245*rain-.083*night)+sky*328
    renderer.toneMappingExposure=1.054+.114*dusk+.293*night+.073*rain
  }
  return configure
}
