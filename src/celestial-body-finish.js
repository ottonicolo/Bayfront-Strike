import * as T from 'three'

const vertexShader=`
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
attribute vec4 finish;
varying vec3 pigment,viewNormal,toEye;
varying vec2 cell;
varying vec4 cloth;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <fog_vertex>
  viewNormal=normalMatrix*objectNormal;
  toEye=-mvPosition.xyz;
  pigment=color;
  cell=uv;
  cloth=finish;
}`

const fragmentShader=`
#include <common>
#include <fog_pars_fragment>
uniform sampler2D atlas;
uniform vec4 pose;
uniform vec3 spark,ambient;
uniform float loaded;
varying vec3 pigment,viewNormal,toEye;
varying vec2 cell;
varying vec4 cloth;
vec3 portrait(vec2 p){
  vec2 face=clamp(p,vec2(.017),vec2(.983));
  vec2 offset=vec2(.5,-.42857143);
  vec2 tex=face*offset+vec2(0.,1.);
  vec3 painted=texture2D(atlas,tex,-.72).rgb;
  float upper=smoothstep(.18,.39,face.y)*(1.-smoothstep(.54,.62,face.y));
  painted=mix(painted,pow(painted,vec3(1.27)),upper*(1.-smoothstep(.24,.48,painted.g)));
  painted*=mix(vec3(.83,.72,.76),vec3(1.),smoothstep(.06,.28,face.y));
  float horizontal=abs(face.x-.5);
  float eye=smoothstep(.058,.111,horizontal)*(1.-smoothstep(.419,.49,horizontal));
  eye*=smoothstep(.31,.35,face.y)*(1.-smoothstep(.521,.564,face.y));
  if(pose.x>.001&&eye>.0){
    float arc=clamp((horizontal-.25)*6.21,-1.,1.25);
    float open=.388+.046*arc*arc-.019*arc;
    float shut=.493-.023*arc*arc-.008*arc;
    float line=mix(open,shut,pose.x);
    vec2 lid=tex+vec2(.5,offset.y*(shut-line)*smoothstep(.287,line-.025,face.y));
    vec3 closed=texture2D(atlas,lid,-.36).rgb;
    float edge=1.-smoothstep(line+.005,line+.018,face.y);
    float mask=max(smoothstep(.81,.99,pose.x),edge*smoothstep(.0,.221,pose.x));
    painted*=1.-.43*eye*(1.-smoothstep(.0,.068,face.y-line))*smoothstep(.01,.38,pose.x)*(1.-smoothstep(.68,.99,pose.x));
    painted=mix(painted,closed,eye*mask);
  }
  return painted;
}
void main(){
  if(pose.z>.0&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<pose.z)discard;
  vec3 n=normalize(viewNormal);
  if(!gl_FrontFacing)n=-n;
  vec3 eye=normalize(toEye);
  float facing=clamp(dot(n,eye),0.,1.);
  float gloss=cloth.z;
  float hair=1.-step(.2,abs(cloth.x-1.));
  float face=step(6.5,cloth.x);
  vec3 albedo=pigment;
  if(loaded>.5&&cloth.x>.5){
    float index=floor(cloth.x+.5)-1.;
    vec2 tile=vec2(mod(index,3.),floor(index/3.));
    vec2 sampleAt=(tile+clamp(cell,.033,.967))*vec2(.33333333,-.285714286)+vec2(0.,.57142857);
    vec3 paint=face>.5?portrait(cell):texture2D(atlas,sampleAt).rgb;
    albedo*=mix(vec3(1.),paint,cloth.y);
  }
  vec3 key=normalize(vec3(-.51,.78,.48));
  vec3 rimLight=normalize(vec3(.92,.57,-.42));
  float side=dot(n,key);
  float diffuse=.80+.16*side+.11*n.y+.16*smoothstep(.1,.21,side);
  vec3 shadow=mix(vec3(.81,.745,.885),vec3(1.03,1.,.99),smoothstep(-.3,.3,side));
  vec3 lit=albedo*shadow*diffuse;
  lit=mix(lit,albedo*(.799+.129*side+.172*facing)*mix(vec3(.97,.867,.834),vec3(1.),smoothstep(.05,.56,facing)),face);
  vec3 h=normalize(eye+key);
  float highlight=pow(max(dot(n,h),0.),mix(45.,117.,gloss));
  lit+=gloss*(.33+albedo)*highlight*(.72+gloss);
  float shine=smoothstep(.30,.44,n.y)*(1.-smoothstep(.455,.52,n.y))*(.04+.4*max(0.,side));
  lit+=hair*shine*(.063+albedo)*.42;
  float rim=max(0.,dot(n,rimLight));
  float fresnel=pow(1.-facing,3.);
  float gold=pow(rim,2.2)*(.17+fresnel*2.1);
  float ink=1.-smoothstep(.048,.23,facing);
  lit*=1.-ink*(.70-.59*rim);
  lit+=(.19+sqrt(albedo))*(vec3(1.,.54,.31)*gold+vec3(.49,.63,1.)*fresnel*.12)*(1.-.67*face);
  lit*=mix(ambient,vec3(1.),.15*face);
  lit+=cloth.w*albedo*(1.3+fresnel);
  lit+=spark*pose.w*(.04+.47*fresnel+.17*cloth.w);
  lit+=pose.y*(vec3(.4,.074,.034)+albedo*.43);
  gl_FragColor=vec4(lit,1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

export function finish(id,maps,key){
  const pose=new T.Vector4(),ambient=new T.Vector3(1,1,1)
  const spark=new T.Color(id==='GPT'?0x69c7ff:id==='Gemini'?0xd482ff:0xffba36)
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),pose:{value:pose},ambient:{value:ambient},spark:{value:spark},
    atlas:{get value(){return maps[key]??null}},loaded:{get value(){return maps[key]?1:0}}}
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,vertexColors:true,side:T.DoubleSide,fog:true,toneMapped:false})
  material.name=id+' / painted satin'
  return {material,pose,ambient}
}
