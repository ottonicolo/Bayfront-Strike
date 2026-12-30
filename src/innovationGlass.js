import * as T from 'three'
import {environment} from './maps.js'

const vertex = `
varying vec3 at;
varying vec3 facet;
attribute vec3 panel;
`

const glazing = `
varying vec3 at;
varying vec3 facet;
uniform sampler2D grain;
uniform sampler2D turf;
uniform sampler2D stoneMap;
uniform samplerCube surroundings;
uniform float reflected;
` + environment + `
float seed(vec2 a){
  vec3 b=fract(vec3(a.xyx)*vec3(.1031,.1030,.0973));
  b+=dot(b,b.yzx+33.33);
  return fract((b.x+b.y)*b.z);
}
float joint(float f,float width,float footprint){
  float a=abs(fract(f+.5)-.5);
  return (1.-smoothstep(width-footprint*.55,width+footprint*.55,a))*min(1.,2.*width/footprint);
}
float slot(vec2 p,float s,vec2 span,float taper){
  vec2 q=p-vec2(s,0.);
  return (1.-smoothstep(span.x-.024,span.x+.024,abs(q.x)))*
    (1.-smoothstep(span.y-.013,span.y+.013,abs(q.y-.12*max(q.x,0.))+taper*abs(q.x)));
}
vec3 exterior(vec3 lit,vec3 N){
  vec3 V=normalize(cameraPosition-at);
  vec2 uv=facet.xy;
  vec2 fw=max(fwidth(uv),vec2(.0001));
  float nearEye=1.-smoothstep(55.,165.,distance(at,cameraPosition));
  float y=at.y,x=at.x,z=at.z;
  float kind=facet.z;
  float skyLight=0.;
  if(kind>11.5){
    vec3 ray=reflect(-V,N);
    vec3 tint=mix(vec3(.154,.239,.262),vec3(.017,.039,.053),smoothstep(15.4,17.22,y));
    vec3 surrounding=cloudLight(ray)*.34;
    if(reflected>.5)surrounding=mix(surrounding,brushedReflection(surroundings,ray),.76);
    float bar=joint(uv.x,.043,fw.x);
    float edge=smoothstep(.0,.185,min(uv.y,1.-uv.y));
    float light=.09+.315*pow(max(.0,1.-abs(dot(N,V))),3.);
    float room=seed(vec2(floor(uv.x),floor(y*.25)));
    vec3 lights=vec3(.52,.36,.143)*step(.77,room)*joint(uv.y-.832,.012,fw.y);
    if(x< -54.||z< -137.){
      tint=mix(vec3(.025,.042,.052),vec3(.093,.12,.126),room*.52);
      light+=.158;
      tint*=.67+.29*smoothstep(.16,.19,uv.y+.15*V.y);
      tint+=vec3(.033,.031,.017)*smoothstep(.42,.61,room)*smoothstep(.6,.67,uv.y+.23*V.y);
    }
    return (tint+surrounding*light+lights)*(.54+.46*edge)*(1.-bar*.76);
  }
  if(kind>10.5){
    float jointLine=max(joint(uv.x,.0027,fw.x),joint(uv.y,.0033,fw.y));
    vec2 a=abs(fract(uv)-.5)-vec2(.381,.327);
    float holes=(1.-smoothstep(.005,.011+length(fw)*.6,length(a)))*(1.-smoothstep(.01,.046,length(fw)));
    vec3 cement=texture2D(grain,uv*vec2(.361,.245)).rgb;
    float marks=texture2D(grain,uv*vec2(.071,.961)).g;
    float powder=texture2D(grain,uv*2.69).r;
    float swath=texture2D(grain,vec2(uv.x*1.68,uv.y*.051)).g;
    float wash=.734+.27*marks+.11*powder+.123*swath+.11*seed(floor(uv));
    float shade=.77+.23*smoothstep(.015,.22,fract(uv.y));
    return lit*vec3(.916,.983,1.051)*(.83+cement*.412)*wash*(1.-.39*jointLine-.51*holes*nearEye)*mix(1.,shade,.26);
  }
  if(kind>9.5){
    float r=seed(floor(uv));
    float joints=max(joint(uv.x,.003,fw.x),joint(uv.y,.006,fw.y));
    vec3 paving=texture2D(stoneMap,vec2(uv.x*.74,uv.y*.37)).rgb;
    return lit*paving*vec3(.86,.89,.94)*(.8+.16*r)*(1.-.59*joints);
  }
  if(kind>8.5){
    vec2 center=y>57.?vec2(-13.8,-139.3):vec2(-26.7,-125.5);
    vec2 q=(at.xz-center);
    vec2 l=abs(vec2(q.x*.884-q.y*.467,q.y*.884+q.x*.467));
    float verge=max(l.x-(y>57.?4.6:6.2),l.y-(y>57.?1.9:3.52));
    return lit*mix(texture2D(turf,uv*.6).rgb,vec3(.53,.54,.53),smoothstep(-.05,.0,verge));
  }
  if(kind>3.5&&kind<4.5){
    float u=.799*x+.601*z+63.3;
    float v=-.601*x+.799*z+57.08;
    skyLight=slot(vec2(u,v+1.5),-3.5,vec2(5.2,.69),.103)
      +slot(vec2(u,v+.52),-10.1,vec2(6.,.79),.106)
      +slot(vec2(u,v-.77),-16.8,vec2(5.7,.84),.112);
  }
  if(kind>4.5&&kind<5.5){
    float h=y+.26*(x+36.);
    skyLight=slot(vec2(x,h-18.7),-30.,vec2(5.,.32),.058)
      +slot(vec2(x,h-16.5),-32.,vec2(5.,.32),.055);
  }
  if(kind>6.5&&kind<7.5){
    float start=-36.+5.*smoothstep(64.5,65.75,y)+4.*smoothstep(66.,66.6,y)+5.*smoothstep(68.,69.2,y)+6.*smoothstep(71.,71.54,y)+4.*smoothstep(73.1,73.6,y);
    if(x<start&&(y>64.2))kind=2.;
    else kind=0.;
  }
  if(kind<.5||skyLight>.5){
    float floorIndex=(y-19.32)*.25;
    float u=uv.x;
    float h=fract(floorIndex);
    float r=seed(vec2(floor(u),floor(floorIndex)));
    vec3 tangent=normalize(vec3(N.z,0.,-N.x));
    vec3 R=reflect(-V,normalize(N+tangent*((r-.5)*.019+.003*sin(6.283*u))));
    vec3 reflection=cloudLight(R);
    reflection=mix(vec3(.12,.161,.197),reflection,smoothstep(-.22,.15,R.y));
    if(reflected>.5)reflection=mix(reflection,brushedReflection(surroundings,R),1.-smoothstep(-.17,.35,R.y));
    float fres=pow(max(.0,1.-abs(dot(N,V))),3.);
    float shade=mix(.69,1.,smoothstep(.04,.35,h))*(1.-.3*smoothstep(.85,.99,h));
    vec2 inside=vec2(u,h)-vec2(dot(tangent,V),V.y*.37)*.42/(.3+abs(dot(N,V)));
    float jamb=joint(inside.x,.033,fw.x);
    float slat=joint(inside.y*24.,.14,fw.y*7.);
    float ceiling=smoothstep(.65,.82,fract(inside.y));
    float blind=smoothstep(.60,.63,r)*smoothstep(.64-.58*(r-.63),.68-.58*(r-.63),fract(inside.y));
    vec3 room=mix(vec3(.014,.026,.037),vec3(.123,.16,.175),blind*(1.-.50*slat)+.16*ceiling);
    room=mix(room,vec3(.035,.05,.06),jamb*.8);
    room+=vec3(.48,.39,.23)*step(.89,r)*joint((inside.y-.81),.012,fw.y*.34)*smoothstep(.08,.2,fract(inside.x))*smoothstep(.08,.2,1.-fract(inside.x));
    float frame=max(joint(u,.015,fw.x),joint(floorIndex,.008,fw.y*.25));
    float glint=joint(u-.018,.006,fw.x);
    float weight=(.163+.059*r+.35*fres)*shade;
    vec3 color=room*shade+reflection*vec3(.69,.87,1.)*weight;
    color=mix(color,vec3(.021,.035,.041),frame*.92);
    color+=glint*vec3(.097,.113,.13);
    return color*(.81+lit*.21);
  }
  if(kind>7.5)return lit;
  float stone=1.-step(1.5,kind);
  vec3 base=mix(vec3(.71,.736,.789),vec3(.47,.461,.444),stone);
  float grainValue=texture2D(grain,uv*.61).g;
  float seams=max(joint(uv.x,.0029+.0018*stone,fw.x),joint(uv.y,.0035+.002*stone,fw.y));
  float bead=max(joint(uv.x-.006,.0015,fw.x),joint(uv.y-.006,.0015,fw.y));
  float variation=seed(floor(uv));
  float lines=1.-.59*seams+.095*bead;
  if(kind>1.5&&kind<2.5&&N.x>.62&&N.z>.21&&y<28.41){
    float row=(y-20.105)*.46948;
    float edge=joint(row,.011,fw.y*.5);
    float bright=joint(row-.022,.01,fw.y*.5);
    lines*=1.-.29*edge+.088*bright;
  }
  if(kind>2.5&&kind<3.5){
    float roll=y>62.?uv.x:uv.y;
    float spread=y>62.?fw.x:fw.y;
    lines*=1.-.52*joint(roll*.25,.015,spread*.25);
    lines*=.8+.2*smoothstep(.0,.084,fract(roll*.25));
  }
  if(kind>3.5&&kind<4.5)lines*=1.-.46*joint(uv.x*.24,.016,fw.x*.24);
  if(stone>.5){
    float anchor=length(abs(fract(uv)-.5)-.398);
    lines*=.98-.38*(1.-smoothstep(.006,.009+max(fw.x,fw.y),anchor))*nearEye;
  }
  return lit*base*lines*(.983+.034*variation+(grainValue-.54)*(.042+.47*stone));
}
`

export function towerSurface(maps){
  const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const probe={value:null},enabled={value:0}
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      skyMap:{value:maps.sky},grain:{value:maps.concrete},turf:{value:maps.lawn},stoneMap:{value:maps.stone},
      surroundings:probe,reflected:enabled
    })
    shader.vertexShader=vertex+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n at=position;facet=panel;').replace('#include <shadowmap_vertex>',`
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        vec4 surfacePoint=worldPosition;
        worldPosition.xyz+=transformNormalByInverseViewMatrix(transformedNormal,viewMatrix)*.092;
      #endif
      #include <shadowmap_vertex>
      #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        worldPosition=surfacePoint;
      #endif
    `)
    shader.fragmentShader=glazing+shader.fragmentShader.replace('#include <aomap_fragment>',`
      vec3 skyBounce=reflectedLight.indirectDiffuse;
      #include <aomap_fragment>
      if(facet.z>1.5&&at.y<28.4){
        float exposed=(1.-smoothstep(.44,.77,abs(inverseTransformDirection(normal,viewMatrix).y)))*smoothstep(12.6,16.35,at.y);
        float eave=smoothstep(12.8,17.,at.y);
        reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,skyBounce*(.57+.32*eave),.84*exposed);
      }
    `).replace('#include <opaque_fragment>',
      'outgoingLight=exterior(outgoingLight,inverseTransformDirection(normal,viewMatrix));\n#include <opaque_fragment>')
  }
  return {material,reflect(texture){probe.value=texture;enabled.value=texture?1:0}}
}
