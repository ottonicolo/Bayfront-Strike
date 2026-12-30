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
  scene.add(new T.HemisphereLight(0xe0efff,0xffdcc0,1.92))
  const sun=new T.DirectionalLight(0xfff3de,3.44)
  sun.position.set(110,199,70)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize,compact?1536:3072))
  Object.assign(sun.shadow.camera,{left:-63,right:63,top:63,bottom:-63,near:.5,far:520})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.059;sun.shadow.bias=-.00013;sun.shadow.radius=2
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
  scene.add(sun.target)
  return (target,large=false)=>{
    const range=large?308:63
    Object.assign(sun.shadow.camera,{left:-range,right:range,top:range,bottom:-range,far:large?935:520})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias=large?.128:.059
    scene.fog.near=large?127:225
    scene.fog.far=large?494:829
    sun.position.set(110,199,70).multiplyScalar(large?1.9:1).add(target)
    sun.target.position.copy(target)
    sun.target.updateMatrixWorld()
    renderer.shadowMap.needsUpdate=true
  }
}
