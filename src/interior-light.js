import * as T from 'three'
import {maps} from './maps.js'

const joinery=`
  varying vec4 cutEdge;
  vec2 edgePolish(vec4 corners){
    vec2 gap=min(corners.xy,corners.zw);
    float dist=min(gap.x,gap.y);
    float px=max(.00011,fwidth(dist));
    float resolved=1.-smoothstep(.003,.024,px);
    float trim=(1.-smoothstep(.0018,.0038+px,dist))*resolved;
    float recess=(1.-smoothstep(.002,.014+px,dist))*resolved;
    return vec2(trim,recess);
  }
`
const surfaceDetail=`
  #ifdef USE_MAP
    vec2 sheetUv=vMapUv*weave.x;
    float tone;
    if(weave.z>.5&&weave.z<2.5){
      vec2 leaf=vec2(sheetUv.x,sheetUv.y*2.);
      vec2 coord=vec2(leaf.x,abs(fract(leaf.y*.5)*2.-1.)*.488+(weave.z<1.5?.506:.006));
      float sampleTone=textureGrad(map,coord,dFdx(sheetUv),dFdy(sheetUv)).r;
      tone=weave.z<1.5?.96+(sampleTone-.161)*1.782:.98+(sampleTone-.37)*1.17;
    }else{
      float coarse=texture2D(map,sheetUv).r;
      float fine=texture2D(map,sheetUv*3.37).r;
      float center=weave.z==3.?.221:weave.z==4.?.737:weave.z==5.?.769:.483;
      tone=.982+((coarse-center)+.219*(fine-center))*weave.w;
    }
    if(weave.y>0.){
      vec2 tileUv=vMapUv*weave.y;
      vec2 edge=abs(fract(tileUv+.5)-.5);
      vec2 spread=max(fwidth(tileUv),vec2(.0001));
      float grout=weave.z==1.?.0032:.004;
      vec2 seam=(1.-smoothstep(vec2(.001),grout+.57*spread,edge))*min(vec2(1.),grout*2./spread);
      vec2 tile=floor(tileUv);
      float shift=fract(52.982*fract(dot(tile,vec2(.06711,.005838))));
      tone*=(1.-.336*max(seam.x,seam.y))*(1.+(shift-.5)*(weave.z==1.?.181:.054));
    }
    vec2 detail=edgePolish(cutEdge);
    if(weave.z==3.){
      float endGrain=.5+.5*cos(sheetUv.y*108.+.5*tone);
      float visible=1.-smoothstep(.003,.024,length(fwidth(sheetUv)));
      tone*=1.+visible*(.031*endGrain-.019);
      float side=1.-abs(hallNormal.y);
      float chamfer=min(cutEdge.y,cutEdge.w);
      float returnLip=1.-smoothstep(.0015,.003+fwidth(chamfer),abs(chamfer-.008));
      tone*=1.+side*visible*(-.146*returnLip);
    }
    if(weave.z==4.){
      vec2 texel=sheetUv*57.;
      float aperture=1.-smoothstep(.113,.188+length(fwidth(texel))*.42,length(fract(texel)-.5));
      float strength=1.-smoothstep(.16,.83,length(fwidth(texel)));
      tone*=1.-aperture*.457*strength;
    }
    diffuseColor.rgb*=clamp(tone,.36,1.62)*(1.-.091*detail.y);
    diffuseColor.rgb+=vec3(.09,.082,.069)*detail.x;
  #endif`

export function lacquer(){
  const mat=new T.MeshLambertMaterial()
  mat.customProgramCacheKey=()=>'Enamel and upholstery'
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec4 cutEdge; varying vec3 fibreCoord;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec2 measure=vec2(abs(normal.x)>.5?dim.z:dim.x,abs(normal.y)>.5?dim.z:dim.y);
      cutEdge=vec4(uv,1.-uv)*measure.xyxy;
      fibreCoord=dim*position;
    `)
    s.fragmentShader=joinery+'varying vec3 fibreCoord;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 edgeTrim=edgePolish(cutEdge);
      float closeUp=1.-smoothstep(.001,.007,length(fwidth(fibreCoord)));
      vec2 mm=fibreCoord.xy+vec2(.76,-.49)*fibreCoord.z;
      float yarn=cos(dot(mm,vec2(764.,421.)))*sin(dot(mm,vec2(-543.,820.)));
      diffuseColor.rgb*=1.+yarn*closeUp*.054-.133*edgeTrim.y;
      diffuseColor.rgb+=vec3(.048,.057,.062)*edgeTrim.x;
    `)
  }
  return mat
}

export function grained(name,scale,grid=0,mode=0,relief=1){
  const material=new T.MeshLambertMaterial({map:maps[name]??null})
  material.customProgramCacheKey=()=>'Hall finish'
  material.onBeforeCompile=shader=>{
    shader.uniforms.weave={value:new T.Vector4(scale,grid,mode,relief)}
    shader.vertexShader='varying vec4 cutEdge;\n'+shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      #if defined(USE_MAP) && defined(USE_INSTANCING)
        vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vec2 measure=vec2(abs(normal.x)>.5?dim.z:dim.x,abs(normal.y)>.5?dim.z:dim.y);
        vMapUv*=measure;
        cutEdge=vec4(uv,1.-uv)*measure.xyxy;
      #endif`)
    shader.fragmentShader=joinery+'uniform vec4 weave;\n'+shader.fragmentShader.replace('#include <map_fragment>',surfaceDetail)
  }
  return material
}

const vary=`
  varying vec3 hallSurface;
  varying vec3 hallNormal;
  varying vec3 hallEye;
`
const local=`#include <begin_vertex>
  vec4 localSurface=instanceMatrix*vec4(position,1.);
  hallSurface=localSurface.xyz;
  mat3 hallRotation=mat3(instanceMatrix);
  vec3 hallScale=vec3(dot(hallRotation[0],hallRotation[0]),dot(hallRotation[1],hallRotation[1]),dot(hallRotation[2],hallRotation[2]));
  hallNormal=normalize(hallRotation*(normal/max(hallScale,vec3(.000001))));
  hallEye=(cameraPosition-(modelMatrix*localSurface).xyz)*mat3(modelMatrix);`

const shading=`
  vec3 hp=hallSurface;
  vec3 hn=normalize(hallNormal);
  vec3 viewDir=normalize(hallEye);
  float stairSide=1.-smoothstep(-5.73,-5.47,hp.x);
  float sideEdge=min(abs(hp.x-9.95),abs(hp.x+9.95));
  if(hp.z<2.48)sideEdge=min(sideEdge,abs(hp.x+5.6));
  float depthEdge=min(abs(hp.z-8.96),abs(hp.z+mix(8.96,5.45,stairSide)));
  if(hp.z>9.12){
    sideEdge=min(abs(hp.x-hallWalls.x),abs(hp.x-hallWalls.y));
    depthEdge=min(abs(hp.z-9.),abs(hp.z-hallWalls.z));
  }
  float upEdge=min(abs(hp.y),abs(hallHeight-.17-hp.y));
  vec3 bounds=vec3(sideEdge,upEdge,depthEdge);
  vec3 fringe=(exp2(-bounds*3.4)*.72+exp2(-bounds*11.)*.28)*(1.-abs(hn));
  float shade=clamp(1.-dot(fringe,vec3(.5,.57,.48)),.265,1.);
  float pool=.5+.25*cos((hp.x+.71)*2.159)+.25*cos((hp.z-.46)*2.465);
  float overhead=1.-smoothstep(0.,1.1,abs(hp.y-hallHeight+.19));
  float behind=smoothstep(-5.4,-2.8,hp.x)*(1.-smoothstep(8.88,9.07,hp.z));
  float daylight=smoothstep(.2,8.68,hp.z)*behind;
  float bounceLight=.58+.42*hn.z;
  float gloss=1.-clamp(dot(viewDir,hn),0.,1.);
  float underside=mix(1.,.707,max(-hn.y,0.));
  float occludedFoot=1.-smoothstep(.0,.146,hp.y);
  shade*=1.-.29*occludedFoot*(1.-max(0.,hn.y));
  float sunny=(1.-.854*skyTone.x)*(1.-skyTone.w);
  float clear=(1.-skyTone.x)*(1.-skyTone.w);
  vec3 hue=mix(vec3(1.034,1.,.962),vec3(.938,1.04,1.158),daylight*sunny);
  vec3 sunlight=mix(vec3(.978,1.,1.062),vec3(1.3,.745,.313),skyTone.z);
  float outsideDistance=8.77-hp.z;
  float t=hp.y+outsideDistance*mix(.542,.284,skyTone.z);
  float k=hp.x+outsideDistance*hallWalls.w;
  float aperture=smoothstep(-5.37,-5.17,k)*(1.-smoothstep(9.61,9.84,k));
  aperture*=smoothstep(.82,1.,t)*(1.-smoothstep(hallHeight-.663,hallHeight-.413,t));
  aperture*=smoothstep(.91,1.23,abs(k-5.18));
  float bars=abs(fract((k+5.34)/1.1375+.5)-.5);
  float penumbra=.015+max(0.,outsideDistance)*.012;
  float direct=aperture*(.23+.77*smoothstep(.004,.041+penumbra,bars));
  direct*=.5+.5*smoothstep(.012,.079+penumbra,abs(t-hallHeight*.424));
  direct*=1.-.35*smoothstep(hallHeight-.963,hallHeight-.725,t)*(.5+.5*cos(77.56*t));
  direct*=clamp(dot(hn,vec3(hallWalls.w,.67,.86)),0.,1.)*behind;
  outgoingLight*=shade*underside*hue*(.696+.32*pool+.16*overhead);
  outgoingLight*=mix(1.,.885-.21*daylight,skyTone.w);
  outgoingLight+=outgoingLight*sunlight*(direct*clear*.98);
  outgoingLight+=vec3(.045,.058,.068)*bounceLight*daylight*shade*sunny;
  vec3 reflected=reflect(-viewDir,hn);
  float sheen=.019*gloss*gloss*(.25+.75*pool);
  if(hn.y>.38&&reflected.y>.04){
    vec2 ceiling=hp.xz+reflected.xz*((hallHeight-.25-hp.y)/reflected.y);
    vec2 beam=abs(fract((ceiling+vec2(.83,.52))/vec2(2.55,3.2))-.5);
    float strips=(1.-smoothstep(.019,.148,beam.x))*(1.-smoothstep(.26,.493,beam.y));
    sheen+=strips*(.021+.075*gloss)*specularGain;
    if(reflected.z>.08&&behind>.001){
      vec2 point=hp.xy+reflected.xy*(outsideDistance/reflected.z);
      float footprint=smoothstep(-5.81,-5.03,point.x)*(1.-smoothstep(9.6,10.1,point.x));
      footprint*=smoothstep(.57,1.,point.y)*(1.-smoothstep(hallHeight-.62,hallHeight-.25,point.y));
      footprint*=smoothstep(.823,1.455,abs(point.x-5.18));
      float bays=smoothstep(.0,.145,abs(fract((point.x+5.34)/1.1375+.5)-.5));
      sheen+=specularGain*footprint*(.51+.49*bays)*(.041+.179*gloss*gloss)*sunny;
    }
  }
  outgoingLight+=vec3(1.036,1.01,.967)*sheen*shade;
  #include <opaque_fragment>`

export function bounce(material,height,view,shine){
  const program=material.onBeforeCompile,cache=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>'PolyU indoor · '+cache
  material.onBeforeCompile=shader=>{
    program(shader)
    shader.uniforms.hallHeight=height
    shader.uniforms.hallWalls={value:view.walls}
    shader.uniforms.skyTone={value:view.climate}
    shader.uniforms.specularGain={value:shine}
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',local)
    shader.fragmentShader='uniform float hallHeight; uniform vec4 hallWalls; uniform vec4 skyTone; uniform float specularGain;'+vary+shader.fragmentShader.replace('#include <opaque_fragment>',shading)
  }
}

export function partitionGlass(){
  const glass=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.227,side:T.FrontSide})
  glass.customProgramCacheKey=()=>'Hall glazing'
  glass.onBeforeCompile=shader=>{
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',local)
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 look=normalize(hallEye);
      vec3 face=normalize(hallNormal);
      float rim=1.-clamp(dot(look,face),0.,1.);
      vec3 ray=reflect(-look,face);
      vec2 angle=abs(face.x)>.7?ray.zy/max(.08,abs(ray.x))+hallSurface.zy*.16:ray.xy/max(.08,abs(ray.z))+hallSurface.xy*.16;
      vec2 stripe=abs(fract(angle*vec2(1.1,1.74))-.5);
      float shine=(1.-smoothstep(.015,.074,stripe.y))*(1.-smoothstep(.25,.33,stripe.x))*smoothstep(.0,.32,ray.y);
      outgoingLight=mix(outgoingLight,vec3(.92,.963,1.),rim*rim*.54+shine*.38);
      diffuseColor.a+=rim*rim*.252+shine*.162;
      #include <opaque_fragment>`)
  }
  return glass
}
export function displayAtlas(name,split){
  const display=new T.MeshBasicMaterial({map:maps[name]??null,toneMapped:false})
  display.customProgramCacheKey=()=>'Print series'
  display.onBeforeCompile=shader=>{
    shader.uniforms.divider={value:split}
    shader.vertexShader='uniform float divider;\n'+shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
      #if defined(USE_INSTANCING_COLOR) && defined(USE_MAP)
        float top=instanceColor.y;
        vMapUv.x=.004+instanceColor.x*.5+vMapUv.x*.492;
        vMapUv.y=.008+top*divider+vMapUv.y*(mix(divider,1.-divider,top)-.016);
        vColor.rgb=instanceColor.bbb;
      #endif`)
  }
  return display
}
