import {streetTrees} from './street-trees.js'
import {payload} from './payload.js'
import {station,stationProfiles,yardFinish,terminusFinish} from './station.js'
import {riverfront,shoreMap} from './shore.js'
import * as T from 'three'
import {environment} from './maps.js'

const surface=environment+`
uniform sampler2D cityGrain;
uniform sampler2D roadGrain;
varying vec3 xyz;
float lineWeight(float p,float w){
  float f=max(.0001,fwidth(p));
  return (1.-smoothstep(w-.54*f,w+.54*f,abs(fract(p+.5)-.5)))*min(1.,2.*w/f);
}
${terminusFinish}
float hcell(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
vec3 outer(vec3 light,vec3 N){
  float h=xyz.y;
  vec2 p=xyz.xz;
  vec2 n=normalize(N.xz+.00001);
  vec2 axis=vec2(n.y,-n.x);
  if(abs(n.y)>.99)axis=vec2(1.,0.);
  else if(abs(n.x)>.99)axis=vec2(0.,1.);
  vec2 q=abs(N.y)>.69?p:vec2(dot(p,axis),h);
  float dust=texture2D(cityGrain,q*.77).g;
  vec3 rock=light*(.63+dust*.64);
  float seam=max(lineWeight(q.x*.75,.005),lineWeight(q.y*.75,.005));
  float random=hcell(floor(q));
  if(KIND==4){
    float u=dot(p,vec2(.666,.746)),v=dot(p,vec2(-.746,.666));
    bool history=u<89.;
    bool flank=abs(dot(n,vec2(.666,.746)))>.66;
    float run=flank?v:u;
    float rise=v<325.?26.97:v<350.?24.14:v<375.?21.42:18.78;
    float panel=max(lineWeight(run/.99,.012),lineWeight(h/1.14,.012));
    vec3 stone=rock*(history?vec3(.562,.484,.432):vec3(.651,.352,.254))*(1.-.43*panel);
    if(N.y>.66){
      if(history&&h>rise+.51&&u<22.)return rock*vec3(.081,.137,.136)*(.94-.28*lineWeight(v/.49,.035));
      return rock*vec3(.436,.461,.468)*(1.-.3*seam);
    }
    if(N.y<-.68)return stone*.64;
    float frame=max(lineWeight(run/.95,.043),lineWeight(h/1.12,.043));
    vec3 glazing=mix(vec3(.032,.079,.096),vec3(.092,.178,.206),smoothstep(9.,32.,h));
    glazing=mix(glazing,vec3(.436,.49,.504),frame*.87);
    if(history){
      float bay=min(min(abs(v-304.34),abs(v-327.34)),min(abs(v-351.69),abs(v-375.15)));
      if(u<19.&&flank&&h>rise&&h<34.7)return glazing;
      if(flank&&u<.37*v-135.&&bay<2.6&&h<rise+1.){
        if(bay<1.73&&h>5.)return glazing;
        return rock*vec3(.183,.232,.245);
      }
      if(u>42.1&&v<347.8&&flank&&h>15.2&&h<19.4)return glazing;
      if(!flank&&u> -10.&&h>15.1&&h<16.37)return glazing;
      return stone;
    }
    if(h>28.4)return h<29.4?rock*vec3(.086,.139,.154):stone;
    if(h>8.9&&h<11.09||h>18.6&&h<20.15||h>24.84&&h<26.19)return glazing;
    if(h<8.9)return stone*.56;
    return stone;
  }
  if(KIND==1&&h>13.55&&h<41.&&abs(N.y)<.69&&p.x>316.){
    vec2 station=mat2(.995562,-.094108,.094108,.995562)*p;
    float x=station.x,z=station.y;
    if(x>341.87&&z> -46.&&z<88.){
      bool diagonal=z<.08;
      float run=diagonal?z*1.297:z-.052;
      float gap=max(lineWeight(run/1.834,.0055),lineWeight((h-22.45)/1.736,.006));
      float band=diagonal?lineWeight((h-22.45)/1.736,.092):lineWeight((h-22.45)/5.19,.017);
      vec3 panel=rock*(diagonal?vec3(.427,.412,.363):vec3(.463,.488,.519))*(1.-.54*gap-.411*band);
      bool portal=h<19.29&&z> -2.5&&z<32.&&x<347.;
      bool windows=h>27.24&&h<30.92&&(diagonal?z> -15.07&&z< -2.91:z>6.11&&z<27.9);
      bool lower=h>23.34&&h<25.25&&z< -4.77;
      if(portal||windows||lower){
        vec3 R=reflect(normalize(xyz-cameraPosition),N);
        float grid=max(lineWeight(run/1.84,.026),lineWeight((h-27.24)/1.84,.024));
        if(windows&&diagonal)grid=max(grid,lineWeight(run/1.84,.147));
        vec3 glass=mix(vec3(.027,.071,.068),vec3(.114,.175,.186),smoothstep(-.14,.26,R.y));
        glass+=cloudLight(R)*.109;
        return mix(light*glass*(portal?.57:1.),panel*.91,grid);
      }
      if(h<15.15)return panel*vec3(.422,.434,.403);
      return panel;
    }
  }
  if(KIND==1&&h>=13.53&&h<=17.4){
    vec2 q=mat2(.995562,-.094108,.094108,.995562)*p;
    if(q.x>202.&&q.x<325.&&q.y> -22.&&q.y<5.4&&h>14.52){
      if(N.y>.69&&h>16.1){
        float panel=max(lineWeight(q.x/.98,.026),lineWeight(q.y/.659,.031));
        return light*mix(vec3(.038,.069,.113),vec3(.352,.413,.429),panel*.87);
      }
      if(N.y>-.68&&N.y<.68){
        float slat=lineWeight(q.x/2.75,.017);
        float band=1.-smoothstep(.029,.061,abs(h-15.974));
        vec3 metal=mix(vec3(.136,.179,.183),vec3(.441,.46,.47),slat);
        return light*mix(metal,vec3(.725,.103,.055),band);
      }
    }
  }
  if(N.y>.69){
    if(KIND==2||(KIND==1&&h>12.9&&h<14.45)){
      float road=texture2D(roadGrain,q*1.24).g;
      vec3 asphalt=light*vec3(.89,.91,.94)*(.069+.67*road+.044*dust);
      if(KIND==2&&p.y>171.&&p.y<235.&&p.x<136.5&&p.x> -136.){
        float center=p.x< -46.?209.+(p.x+46.)*.277:213.77+.09*p.x;
        float crack=lineWeight((p.x+(p.y-center)*.101)/24.,.0035);
        float liner=lineWeight((p.x+(p.y-center)*.101+.176)/24.,.0013);
        asphalt*=1.-.74*crack-.46*liner;
        float distanceToLine=abs(p.y-center);
        float dash=1.-smoothstep(.43,.49,fract(p.x/6.8));
        float line=max(lineWeight((distanceToLine-.13)/50.,.0013),lineWeight((distanceToLine-3.53)/50.,.0016)*dash);
        asphalt=mix(asphalt,vec3(.72,.71,.65),line*.89);
      }
      if(KIND==1){
        vec2 station=mat2(.995562,-.094108,.094108,.995562)*p;
        float guide=0.;
        if(station.y<35.&&station.y> -34.&&station.x>162.&&station.x<332.)
          return terminus(asphalt,station,light,dust);
        if(station.x>287.5&&station.x<312.&&station.y>40.&&station.y<204.)
          guide=max(guide,lineWeight((station.x-287.8)/4.02,.019)*step(.48,fract(station.y/5.6)));
        asphalt=mix(asphalt,vec3(.71,.70,.65),guide*.86);
      }
      return asphalt;
    }
    vec3 top=KIND==3?vec3(.73,.76,.79):vec3(.48,.475,.46);
    return rock*top*(1.+.07*(random-.5)-.48*seam);
  }
  if(N.y<-.7)return rock*.51;
  if(KIND==2)return rock*vec3(.64,.64,.602)*(1.-.44*seam);
  if(KIND==1){
    float louvre=lineWeight(h*5.,.15);
    if(h>15.3&&h<19.07)return rock*(.21+.25*louvre-.12*lineWeight(q.x*.42,.02));
    return rock*vec3(.61,.58,.536)*(1.-.25*seam);
  }
  if(KIND==3){
    float ridge=lineWeight(q.x*.92,.042);
    float brace=lineWeight(h*.34,.014);
    return rock*vec3(.59,.60,.61)*(1.-.43*ridge-.24*brace);
  }
  vec2 unit=vec2(q.x/1.53,(h-4.6)/3.68);
  vec2 window=abs(fract(unit)-.5);
  float pane=(1.-smoothstep(.428,.446,window.x))*(1.-smoothstep(.27,.29,window.y));
  vec3 metal=KIND==5?vec3(.41,.39,.34):vec3(.66,.626,.57);
  if(KIND==7)metal=vec3(.65,.6,.49);
  vec3 wall=rock*metal*(1.-.32*seam);
  vec3 V=normalize(cameraPosition-xyz);
  vec3 R=reflect(-V,N);
  vec3 sky=cloudLight(R);
  vec3 reflection=mix(vec3(.066,.095,.116),sky,smoothstep(-.31,.16,R.y));
  vec3 glass=(vec3(.015,.034,.044)+reflection*.27)*(.86+.27*hcell(floor(unit)));
  glass*=1.-.36*lineWeight(unit.x-.5,.015);
  return mix(wall,glass,pane);
}
`
function material(kind,maps){
  const m=new T.MeshLambertMaterial({side:T.DoubleSide})
  m.customProgramCacheKey=()=>'streets-'+kind
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{skyMap:{value:maps.sky},cityGrain:{value:maps.concrete},roadGrain:{value:maps.asphalt}})
    shader.vertexShader='varying vec3 xyz;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n xyz=position;')
    shader.fragmentShader='#define KIND '+kind+'\n'+surface+shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=outer(outgoingLight,inverseTransformDirection(normal,viewMatrix));\n#include <opaque_fragment>')
  }
  return m
}

function district(data,campus,maps){
  const view=new DataView(data)
  if(view.getUint32(0)!==0x4f504431)throw Error('District version')
  const parts=view.getUint32(4,true)
  const groups=new Map()
  let offset=8
  for(let i=0;i<parts;i++){
    const kind=view.getUint32(offset,true),nv=view.getUint32(offset+4,true),nf=view.getUint32(offset+8,true)
    offset+=12
    const points=new Int16Array(data,offset,nv*3)
    offset+=points.byteLength
    const faces=new Uint16Array(data,offset,nf*3)
    offset+=faces.byteLength
    if(!groups.has(kind))groups.set(kind,[])
    groups.get(kind).push({points,faces})
  }
  if(offset!==data.byteLength&&offset+301*301*2!==data.byteLength)throw Error('District length')
  const names=['','Station podium','Flyovers','Coliseum','Museums','Science Museum Road','South approach','Western district']
  for(const [kind,meshes] of groups){
    const buffer=new Float32Array(meshes.reduce((n,m)=>n+m.faces.length*3,0))
    let j=0
    for(const {points,faces} of meshes){
      for(const id of faces){
        const k=id*3
        buffer[j++]=points[k]*.02
        buffer[j++]=points[k+1]*.005
        buffer[j++]=points[k+2]*.02
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(buffer,3))
    const index=buffer.length/3>65535?new Uint32Array(buffer.length/3):new Uint16Array(buffer.length/3)
    for(let k=0;k<index.length;k++)index[k]=k
    geo.setIndex(new T.BufferAttribute(index,1))
    geo.computeVertexNormals()
    const block=new T.Mesh(geo,material(kind,maps))
    block.name=names[kind]
    block.receiveShadow=block.castShadow=true
    campus.add(block)
  }
  campus.userData.districtReady=true
  return new Int16Array(data,offset)
}

export async function streets(scene,campus,maps){
  const r=await fetch('district.bin')
  if(!r.ok)throw Error('District '+r.status)
  const heights=district(await payload(r),campus,maps)
  streetscape(scene,campus,maps,heights)
}

const east=[[110,1323],[206,1424],[296,1465],[391,1479],[485,1469],[590,1435],[770,1351],[926,1289],[1062,1238],[1134,1207],[1234,1151],[1347,1081],[1432,1051],[1512,1034],[1585,1025],[1663,1036],[1800,1082]]
const west=[[48,627],[201,575],[337,534],[468,503],[642,463],[802,424],[881,402],[941,374],[1003,321],[1122,204],[1184,149],[1242,97],[1317,63],[1440,16]]
const south=[[158,1288],[246,1327],[372,1376],[495,1432],[590,1461],[700,1490],[811,1514],[965,1537],[1100,1549],[1267,1564],[1355,1572],[1501,1585],[1710,1591]]
const ramp=[[1080,1154],[1126,1118],[1196,1050],[1230,1023],[1258,1003],[1328,961],[1395,924],[1466,897],[1556,875],[1650,875]]
function centerline(path,v){
  const q=v*3+900
  let j=1
  while(j<path.length-1&&path[j][0]<q)j++
  const [a,x]=path[j-1],[b,y]=path[j]
  const t=Math.max(0,Math.min(1,(q-a)/(b-a)))
  return (x+(y-x)*t-900)/3
}
function at(path,z){
  let i=1
  while(i<path.length-1&&path[i][0]<z)i++
  const [a,h]=path[i-1],[b,k]=path[i]
  return h+(k-h)*Math.max(0,Math.min(1,(z-a)/(b-a)))
}
const coreA=[[-268,120.5],[-220,143.3],[-200,153.5],[-180,161.27],[-163,168.37],[-149,174.2],[-134,180.7],[-116,188.91],[-95,196.14],[-65,204.82],[-26,211.1]]
const frontage=[[-144,171.53],[-126,177.34],[-106,181.95],[-87,184.77],[-73,185.36],[-61,185.52],[-49,184.53],[-37,182.67],[-28,180.6],[-20,177.05],[-9,170.22],[0,162.93],[8,156.7]]
const stairWalk=[[68,87.83],[75,82.12],[84.35,74.13],[92,67.28],[103,56.4],[111,49.8],[122,42.2],[135,34.1],[146,28.2],[159,22.3],[170,18.8],[181,16.9],[189,16.5],[209,15.4]]
const southSide=[[180,-165.8],[190,-168.2],[204,-172.7],[218,-177],[225,-177.7],[237,-172.7],[252,-162.5]]
const westWidth=[[-201,11],[-131,14.2],[-40,14.3],[4,16.8],[26,22.6],[71,23.3],[107,19.1]]
const apronWest=[[-260,15],[-161,16.2],[-90,19.4],[-25,19.8],[16,20.6],[36,24.3],[59,30.9],[71,35.2]]
const northRoad=[[-295,-240],[-249,-219],[-199,-202],[-164,-192],[-134,-186],[-104,-182.1],[-82,-181.2],[-58,-184.5],[-39,-189.7],[-19,-198.1],[.1,-208.9],[17,-220.4],[42,-243.4],[63,-263],[102,-288]]
const stationWalk=[[41,132.7],[54,127.1],[71,121.],[80,119.3],[94,116.1],[109,112.7],[135,107.1],[166,101.6],[210,95.2],[262,94.7],[290,98.1]]
const platformWalk=[[29,145.4],[55,138.6],[71,134.4],[82,132.2],[92,130.6],[108,127.5],[137,122.4],[169,117.7],[205,111.1],[258,109.3],[290,111.4]]
const apronEast=[[-260,177],[-215,202],[-174,209],[-133,211],[-106,207],[-56,184],[-24,172],[0,161],[36,153],[70,149.5],[134,143.2],[193,138],[218,134],[254,133],[291,135]]
function limits(z){
  const center=centerline(east,z)
  const rampEdge=centerline(ramp,z)-5.4
  const left=z<71?center-at(apronWest,z):Math.min(rampEdge,center-14.4)
  return [left,Math.max(center+14.3,at(apronEast,z)),at(westWidth,z),0]
}
const roadShader=`
uniform highp sampler2D streetProfiles;
uniform sampler2D streetGrain;
uniform sampler2D streetTurf;
vec4 streetCoords(float v,float y){
  y=(floor(3.*y)+.5)/7.;
  float q=clamp((v+300.)*2.,.0,1200.);
  float s=(floor(q)+.5)/1202.;
  return mix(texture2D(streetProfiles,vec2(s,y)),texture2D(streetProfiles,vec2(s+1./1202.,y)),fract(q));
}
float pavement(float s,float r){
  float w=max(.002,fwidth(s));
  return (1.-smoothstep(r-w*.48,r+w*.48,abs(s)))*min(1.,2.*r/w);
}
float repeatStreet(float x,float size){
  return abs(mod(x+.5*size,size)-.5*size);
}
vec3 asphaltRoad(vec2 p,float lane){
  float grit=texture2D(streetGrain,p*.77).g;
  float pavingTone=texture2D(streetGrain,p*.083).g;
  float wheel=1.-smoothstep(.06,.58,abs(lane-.91));
  return vec3(.93,.952,.987)*(.046+.31*grit+.108*pavingTone-.008*wheel);
}
vec3 vergePlanting(vec2 p){
  vec3 leaves=texture2D(streetTurf,p*.49).rgb;
  float green=texture2D(streetTurf,p*.058).g;
  return leaves*vec3(.55,.66,.51)*(.74+green*.83);
}
${yardFinish}
vec3 roadDeck(vec3 p,int branch){
  vec3 tarmac=asphaltRoad(p.xz,.0);
  float seam=pavement(repeatStreet(p.z-p.x*.277,23.),.063);
  if(p.x< -97.&&p.z> -247.&&p.z< -1.5){
    float x=abs(p.x+164.5+.252*p.z);
    float line=max(pavement(x-.132,.067),pavement(x-3.46,.072)*step(repeatStreet(p.z,7.),1.42));
    float side=pavement(x-6.62,.093);
    tarmac=mix(tarmac,vec3(.674,.669,.638),line*.91);
    tarmac=mix(tarmac,vec3(.87,.637,.123),side*.89);
  }
  if(branch>0&&p.y>7.){
    vec2 q=depot(p.xz);
    vec4 section=streetCoords(q.x-230.,2.167);
    float x=q.x;
    if(branch==3){
      float from=q.x-streetCoords(q.y,1.83333).z;
      float scale=1.+.71*smoothstep(79.,126.,-q.y);
      float bend=smoothstep(251.,267.,x);
      float width=1.+.43*smoothstep(259.,283.,x)-.43*smoothstep(289.,321.,x);
      float u=mix(from/scale,(q.y-section.z)*width,bend);
      float fade=1.-smoothstep(354.,369.,x);
      if(q.y< -33.5&&q.y> -244.&&abs(u)<8.07){
        float merge=1.-smoothstep(265.,302.,x);
        float split=pavement(abs(u)-.145,.075)*merge;
        float along=mix(-q.y,121.+x-266.,bend);
        float stripe=3.34-.94*(1.-merge);
        float dash=pavement(abs(u)-stripe,.077)*step(repeatStreet(along,6.5),1.54);
        float curb=pavement(abs(u)-6.68,.081);
        tarmac=mix(tarmac,vec3(.733,.721,.681),max(split,dash)*.87*fade);
        tarmac=mix(tarmac,vec3(.83,.551,.088),curb*.84*fade);
      }
    }else{
      float center=branch==1?section.x:section.y;
      float width=branch==1?5.39+.94*smoothstep(230.,345.,x)+3.*smoothstep(345.,411.,x):
                  4.46+1.3*smoothstep(255.,326.,x)+6.1*smoothstep(331.,405.,x);
      float end=branch==1?418.:405.;
      float start=branch==1?165.:108.;
      float fade=(1.-smoothstep(end-14.,end,x))*smoothstep(start,start+12.,x);
      float h=abs(q.y-center);
      if(h<width+.46&&fade>.0){
        float dash=step(repeatStreet(x,5.74),1.24);
        float white=pavement(h-width/3.,.096)*dash;
        float curb=pavement(h-width,.112);
        tarmac=mix(tarmac,vec3(.74,.726,.694),white*.91*fade);
        tarmac=mix(tarmac,vec3(.87,.598,.115),curb*.89*fade);
      }
    }
  }
  return tarmac*(1.-.42*seam);
}
vec3 service(vec3 p,float left,float right){
  float road=p.x-left;
  float gap=min(road,right-p.x);
  float span=right-left;
  float z=p.z;
  float scale=3.74;
  float bay=repeatStreet(road,scale);
  float spot=repeatStreet(road-.5*scale,scale);
  vec3 tar=asphaltRoad(p.xz,spot);
  if(gap<.56){
    float grate=step(.065,gap)*step(gap,.398)*step(repeatStreet(z,8.5),.481);
    float joint=pavement(repeatStreet(z,1.14),.021);
    return mix(vec3(.22,.219,.207)*(1.-.61*joint),vec3(.047)+.069*pavement(repeatStreet(z,.088),.017),grate);
  }
  float roadEnd=span-road;
  float trim=min(road,roadEnd);
  float line=max(pavement(trim-.73,.067),pavement(trim-1.01,.061));
  float dash=step(repeatStreet(z,6.88),1.28)*step(1.34,trim)*pavement(bay,.078);
  if(span<4.7)return tar*1.24;
  float gore=step(1.22,trim)*step(road,2.9)*step(12.,span);
  float hatch=pavement(repeatStreet(z+road,3.3),.098);
  line=max(line,hatch*gore*.63);
  return mix(mix(tar,vec3(.74,.72,.664),dash*.88),vec3(.92,.62,.12),line*.93);
}
vec3 footpath(vec2 p,float u){
  vec2 joint=vec2(repeatStreet(u,.45),repeatStreet(p.y,.3));
  float gap=max(pavement(joint.x,.006),pavement(joint.y,.006));
  float fleck=texture2D(streetGrain,p*1.1).r;
  vec3 color=vec3(.27,.26,.234)*(.81+.93*fleck);
  float rib=1.-.36*pavement(repeatStreet(u,.058),.012);
  bool westStop=p.x>12.&&p.x<70.&&p.y>92.&&p.y<204.&&abs(p.x-streetCoords(p.y,1.16667).x)<4.2;
  bool eastStop=p.x>105.&&p.x<136.&&p.y>96.&&p.y<208.&&abs(p.x-streetCoords(p.y,.83333).y)<3.1;
  if((westStop||eastStop)&&repeatStreet(p.y,8.7)<.88)color*=vec3(.46,.798,1.27);
  if(abs(u)<.177)color=vec3(.65,.42,.079)*rib;
  return color*(1.-.47*gap);
}
vec3 redWalk(float t,float u){
  vec2 q=vec2(t/.223,u/.109);
  q.x+=.5*mod(floor(q.y),2.);
  float gap=max(pavement(repeatStreet(q.x,1.),.017),pavement(repeatStreet(q.y,1.),.031));
  float shade=fract(sin(dot(floor(q),vec2(3.29,7.78)))*713.74);
  vec3 stone=vec3(.386,.179,.121)*(.694+.296*shade+.68*texture2D(streetGrain,vec2(t,u)*.86).r);
  if(abs(u)<.172)return vec3(.738,.473,.124)*(1.-.28*pavement(repeatStreet(u,.061),.012));
  return mix(stone,vec3(.126,.117,.106),gap*.66);
}
vec3 paintRoad(vec3 base,vec3 p){
  if(p.x>151.&&p.x<222.&&p.z< -26.&&p.z> -253.){
    vec2 q=depot(p.xz);
    if(q.y> -237.&&q.y< -70.){
      float ledge=q.x-streetCoords(q.y,2.167).w;
      if(ledge>.0&&ledge<5.2){
        vec2 face=vec2(q.y,p.y);
        float grout=max(pavement(repeatStreet(face.x,3.2),.018),pavement(repeatStreet(face.y,1.21),.013));
        float blemish=texture2D(streetGrain,face*1.1).r;
        return vec3(.244,.236,.219)*(.79+.64*blemish-.42*grout);
      }
      if(ledge<=.0&&ledge> -1.36){
        float line=max(pavement(ledge+.52,.067),pavement(ledge+.79,.067));
        return mix(asphaltRoad(p.xz,ledge),vec3(.847,.609,.114),line*.91);
      }
    }
  }
  if(p.x>159.&&p.x<317.&&p.z<1.&&p.y<6.71){
    vec2 yard=depot(p.xz);
    if(yard.y> -265.&&yard.y< -29.){
      float bound=streetCoords(yard.y,1.5).x-2.16;
      float end=streetCoords(yard.y,1.83333).y+9.6;
      if(yard.x>bound&&yard.x<end)return trainYard(yard);
    }
  }
  if(p.y<.2)return base;
  if(p.x> -262.&&p.x<71.&&p.z< -147.&&p.z> -282.){
    float course=streetCoords(p.x,.83333).z;
    float f=abs(p.z-course);
    if(f<16.5){
      if(f<2.22)return vergePlanting(p.xz);
      if(f>15.87)return footpath(p.xz,f-17.41);
      return service(vec3(f,p.y,p.x),2.22,15.87);
    }
    if(f<18.55)return footpath(p.xz,f-17.41);
    if(f<35.)return mix(vergePlanting(p.xz),asphaltRoad(p.xz,.0),smoothstep(30.,35.,f));
    if(f<40.)return asphaltRoad(p.xz,.0);
  }
  if(p.z>116.&&p.x< -9.&&p.z<252.){
    vec4 layoutS=streetCoords(p.x,1.16667);
    float along=p.x;
    float shade=p.z-layoutS.z;
    float branch=layoutS.y;
    float taper=smoothstep(-141.,-113.,along);
    float trimIn=layoutS.z-7.76;
    if(along> -141.&&along< -9.){
      float halfLane=2.46+.91*smoothstep(-54.,-18.,along);
      float curb=mix(trimIn,branch-halfLane,smoothstep(-141.,-120.,along));
      float curve=p.z-curb;
      if(curve<0.&&curve> -mix(6.1,3.45,taper)){
        if(curve>-.24)return vec3(.34,.327,.289)*(1.-.5*pavement(repeatStreet(along,1.117),.027));
        return redWalk(along+shade*.38,-curve-mix(1.58,1.179,taper));
      }
      if(curve>=0.&&curve<halfLane*2.){
        float stripe=max(pavement(curve-.39,.065),pavement(curve-halfLane*2.+.38,.066)*taper);
        float crossing=step(-50.,along)*step(along,-44.9)*pavement(repeatStreet(along,.913),.223);
        return mix(asphaltRoad(p.xz,curve-halfLane),vec3(.789,.543,.135),max(stripe,crossing));
      }
      if(curve< -3.45&&curve> -12.5&&along> -125.)return vergePlanting(p.xz);
      if(curve>0.&&curve<13.7&&along> -102.)return vergePlanting(p.xz);
    }
    if(along< -126.&&shade< -7.76){
      vec2 offset=p.xz-vec2(-133.155,138.375);
      vec2 axes=normalize(vec2(12.34,21.75));
      float crossGate=dot(offset,axes);
      float enter=dot(offset,vec2(-axes.y,axes.x));
      if(enter>29.&&crossGate> -9.44&&crossGate<5.28){
        float stripe=-shade-9.34;
        if(enter>30.9&&stripe>.0&&abs(crossGate+3.79)<.15)
          return vec3(.738,.473,.124)*(1.-.28*pavement(repeatStreet(crossGate+3.79,.061),.012));
        if(stripe> -1.34)return redWalk(along+shade*.38,stripe);
      }
    }
    if(along< -141.&&along> -204.&&shade>.36){
      float zone=along+shade*.354;
      float inset=min(min(zone+175.3,-149.46-zone),min(shade-.83,13.22-shade));
      inset=min(inset,8.96+(zone+175.3)*.74-shade);
      if(inset>0.){
        float grid=min(repeatStreet(zone-shade,3.56),repeatStreet(zone+shade,3.56));
        return mix(asphaltRoad(p.xz,shade),vec3(.83,.572,.097),pavement(min(inset*.52,grid),.09));
      }
      if(shade>12.9&&p.z>177.){
        float access=p.x-streetCoords(p.z,.83333).w;
        float radius=4.69+3.47*(1.-smoothstep(12.9,17.94,shade));
        if(abs(access)<radius){
          float line=pavement(repeatStreet(p.z,7.1),1.62)*pavement(access,.075);
          float stopMark=pavement(shade-14.17,.158)*step(.0,access);
          return mix(asphaltRoad(p.xz,access),vec3(.73,.725,.672),max(line,stopMark));
        }
        if(abs(access)<radius+2.17)return footpath(p.xz,abs(access)-radius-1.18);
        if(abs(access)<radius+12.7&&p.z<223.)return vergePlanting(p.xz);
      }
    }
    if(along< -126.&&abs(shade)<19.){
      float strip=abs(shade);
      if(shade< -7.76){
        float depth=-shade-7.76;
        if(depth<6.1+4.1*(1.-smoothstep(9.,20.,abs(p.x+166.)))){
          if(depth<.24)return vec3(.34,.327,.289)*(1.-.5*pavement(repeatStreet(along,1.117),.027));
          return redWalk(along+shade*.38,depth-1.58);
        }
        return base;
      }
      if(shade>7.79)return shade<12.22?footpath(vec2(shade,along),shade-9.39):base;
      float center=pavement(strip-.133,.075);
      float edge=max(pavement(strip-7.22,.071),pavement(strip-7.466,.068));
      float dash=pavement(strip-3.56,.076)*step(repeatStreet(along,7.02),1.45);
      vec3 asphalt=asphaltRoad(p.xz,strip);
      asphalt=mix(asphalt,vec3(.684,.672,.636),max(center,dash));
      return mix(asphalt,vec3(.83,.572,.097),edge);
    }
  }
  if(p.z>66.5&&p.z<212.&&p.x>11.&&p.x<97.){
    float u=p.x-streetCoords(p.z,1.16667).x;
    float width=(4.05-1.16*smoothstep(90.,145.,p.z))*min(smoothstep(66.5,71.1,p.z),1.-smoothstep(207.,212.,p.z));
    if(abs(u)<width+.32){
      if(abs(u)>width)return vec3(.33,.324,.29)*(1.-.57*pavement(repeatStreet(p.z,1.31),.026));
      return footpath(p.xz,u+.74);
    }
  }
  if((p.z>191.&&p.z<213.&&p.x>1.2&&p.x<12.5)||
     (p.z>163.7&&p.z<175.3&&p.x>114.8&&p.x<125.2)||
     (p.z>230.5&&p.z<282.&&p.x>86.&&p.x<107.6)){
    return footpath(p.xz,p.x);
  }
  vec4 lines=streetCoords(p.z,.16667);
  vec4 margins=streetCoords(p.z,.5);
  float edge=p.x-lines.x,ew=p.x-lines.y,slipEdge=p.x-lines.w;
  float e=abs(edge),w=abs(ew);
  bool tunnel=p.z>=-253.&&p.z<=298.&&e<12.68;
  bool west=p.z>=-279.&&p.z<=111.&&w<7.61;
  bool slip=p.z>=72.&&p.z<=249.&&abs(slipEdge)<4.76;
  float t=p.z,u=abs(slipEdge),width=4.43,lanes=4.2;
  if(tunnel){u=e;width=11.86;lanes=3.84;}
  else if(west){u=w;width=7.37;lanes=3.58;}
  else if(!slip){
    if(p.z>94.&&p.z<170.&&slipEdge< -4.76&&slipEdge> -19.)return vergePlanting(p.xz);
    if(p.z> -253.&&p.z<286.&&edge>12.65&&p.x<margins.y){
      vec2 stop=streetCoords(p.z,.83333).xy;
      if(t>35.&&t<270.){
        float a=t<51.?0.:2.59;
        float b=t<39.?0.:2.98;
        if(abs(p.x-stop.x)<a)return footpath(p.xz,p.x-stop.x+2.12);
        if(abs(p.x-stop.y)<b)return footpath(p.xz,p.x-stop.y-2.43);
        if(p.x>stop.y+b){
          if(p.x>margins.y-2.24)return footpath(p.xz,p.x-margins.y+1.19);
          return service(p,stop.y+b,margins.y-2.24);
        }
        if(a>.1&&p.x>stop.x+a)return service(p,stop.x+a,stop.y-b);
        return service(p,lines.x+12.48,max(lines.x+12.53,a>.1?stop.x-a:stop.y-b));
      }
      return service(p,lines.x+12.5,margins.y);
    }
    if(t>32.9&&t<63.7&&p.x>82.&&p.x<111.5){
      float left=min(98.45,98.45-.88*(t-38.));
      left=max(left,82.24+1.09*(t-56.5));
      float right=min(lines.x-12.81,110.63-.396*(t-37.25));
      float inset=min(min(p.x-left,right-p.x),min(63.67-t,t-33.-.378*(p.x-98.45)));
      if(inset>0.){
        float cross=min(repeatStreet(p.x+t*.61,3.14),repeatStreet(p.x-t*1.44,3.91));
        return mix(asphaltRoad(p.xz,.0),vec3(.95,.666,.12),pavement(min(.5*inset,cross),.096)*.86);
      }
    }
    if(p.z> -253.&&p.z<286.&&edge< -12.65&&p.x>margins.x){
      if(t>72.&&t<249.&&p.x<lines.w-4.7)return base;
      if(t>71.1&&t<208.){
        float center=streetCoords(p.z,1.16667).x;
        float halfWidth=4.37-1.16*smoothstep(90.,145.,p.z);
        if(p.x<center){
          float separation=lines.w+4.18;
          float width=center-halfWidth-separation;
          float gap=center-halfWidth-p.x;
          if(width>6.9)return service(p,separation,center-halfWidth);
          if(gap<.49)return vec3(.226,.223,.205)*(1.-.53*pavement(repeatStreet(t,1.16),.019));
          float verge=pavement(gap-.67,.059);
          float hatch=pavement(repeatStreet(gap+t,1.93),.078)*step(.67,gap);
          return mix(asphaltRoad(p.xz,gap),vec3(.866,.563,.109),max(verge,hatch));
        }
        return service(p,center+halfWidth,lines.x-12.53);
      }
      return service(p,margins.x,lines.x-12.53);
    }
    if(t> -193.&&t<111.&&ew>margins.z&&ew<margins.z+4.3){
      return footpath(p.xz,ew-margins.z-2.3);
    }
    if(t> -193.&&t<111.&&w<max(11.,margins.z)){
      if(ew>7.5&&ew<margins.z)return service(p,lines.y+7.41,lines.y+margins.z);
      if(w<9.6)return asphaltRoad(p.xz,.0)*1.39;
    }
    if((t> -174.&&t<89.&&ew< -9.23&&ew> -42.)||(t> -125.&&t<90.&&ew>margins.z+4.3&&ew<margins.z+19.2))return vergePlanting(p.xz);
    if(p.z<111.||p.z>244.||p.x>130.||p.x< -266.)return base;
    t=p.x;
    u=abs(p.z-streetCoords(p.x,.16667).z);
    width=7.49;lanes=3.62;
    if(p.x> -126.){
      if(u<9.&&p.x< -9.)return asphaltRoad(p.xz,.0)*.95;
      if(p.x<12.&&abs(p.z-252.-p.x*.515)<9.2)return asphaltRoad(p.xz,.0);
      return base;
    }
    if(u>width+.36){
      if(u<14.3)return asphaltRoad(p.xz,.0)*1.12;
      return base;
    }
  }
  float center=pavement(u-.155,.063);
  float verge=max(pavement(u-width,.075),pavement(u-width+.256,.071));
  float divider=max(pavement(u-lanes,.081),pavement(u-lanes*2.,.081)*float(tunnel));
  float dash=1.-smoothstep(.36,.40,fract(t*.143));
  float strips=max(center,divider*dash);
  float lane=abs(mod(u,lanes)-lanes*.5);
  float ahead=mod(t*sign(edge)+20.,64.)-27.;
  float shaft=pavement(lane,.14)*step(-2.6,ahead)*step(ahead,.65);
  float tip=pavement(lane,.72*clamp(1.-(ahead-.25)*.57,.001,1.))*step(.25,ahead)*step(ahead,2.);
  strips=max(strips,max(shaft,tip)*float(tunnel));
  vec3 asphalt=asphaltRoad(p.xz,lane);
  float join=pavement(repeatStreet(t,37.),.03);
  asphalt*=1.-.56*join;
  vec3 markings=mix(asphalt,vec3(.67,.662,.614),strips*.87);
  return mix(markings,vec3(.93,.693,.166),verge*.93);
}
`
function mark(campus,maps){
  const pixels=new Float32Array(1202*28)
  for(let i=0;i<1202;i++){
    const v=i*.5-300
    pixels.set([centerline(east,v),centerline(west,v),centerline(south,v),centerline(ramp,v)],4*i)
    pixels.set(limits(v),4*(1202+i))
    pixels.set([at(stairWalk,v),at(frontage,v),at(coreA,v),0],4*(3606+i))
    pixels.set([at(stationWalk,v),at(platformWalk,v),at(northRoad,v),at(southSide,v)],4*(2404+i))
  }
  stationProfiles(pixels,at)
  const table=new T.DataTexture(pixels,1202,7,T.RGBAFormat,T.FloatType)
  table.needsUpdate=true
  const seen=new Set()
  campus.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    const name=m.userData.detail||''
    const deck=/^I36(384|495|778|782)/.test(name)
    if(!(name.startsWith('T')||deck)||seen.has(m))return
    seen.add(m)
    const prior=m.onBeforeCompile
    const key=m.customProgramCacheKey()
    const branch=name.startsWith('I3677818304')?1:name.startsWith('I3678218299')?2:name.startsWith('I3678218360')?3:0
    m.customProgramCacheKey=()=>key+'-marking'+branch
    m.onBeforeCompile=function(shader,renderer){
      prior.call(this,shader,renderer)
      shader.uniforms.streetProfiles={value:table}
      shader.uniforms.streetGrain={value:maps.asphalt}
      shader.uniforms.streetTurf={value:maps.lawn}
      const replacement=deck?'return roadDeck(surfacePoint,'+branch+');':'return paintRoad(road(p,vec3(.125),min(d,37.)),surfacePoint);'
      shader.fragmentShader=roadShader+shader.fragmentShader.replace('return road(p,base,d);',replacement)
      if(!deck){
        shader.uniforms.coastMap=shoreMap(campus)
        shader.uniforms.bankGrain={value:maps.lawn}
        shader.fragmentShader=riverfront+shader.fragmentShader.replace('#include <fog_fragment>',`
          #include <fog_fragment>
          vec2 city=surfacePoint.xz;
          float bound=max(max(-267.-city.x,city.x-352.),max(-402.-city.y,city.y-286.));
          bound=max(bound,min(city.x-190.,-250.-city.y));
          float blend=smoothstep(-48.,-6.,bound);
          if(blend>.0){
            vec3 extension=harbourFloor(surfacePoint);
            gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(extension,1.)).rgb,blend);
          }
        `)
      }
    }
  })
}
function cluster(){
  const positions=[],colors=[],indices=[],uv=[]
  const color=new T.Color()
  const v=new T.Vector3()
  function add(g,x,y,z,a,b,c,tint,q){
    const i=positions.length/3,at=g.attributes.position
    color.setHex(tint)
    for(let j=0;j<at.count;j++){
      v.fromBufferAttribute(at,j)
      v.x*=a;v.y*=b;v.z*=c
      if(q)v.applyQuaternion(q)
      positions.push(x+v.x,y+v.y,z+v.z)
      colors.push(color.r,color.g,color.b)
      uv.push(g.attributes.uv.getX(j),g.attributes.uv.getY(j))
    }
    if(g.index)for(const j of g.index.array)indices.push(i+j)
    else for(let j=0;j<at.count;j++)indices.push(i+j)
  }
  function face(a,b,c,d,tint){
    const i=positions.length/3
    color.setHex(tint)
    for(const p of d?[a,b,c,d]:[a,b,c]){
      positions.push(p.x,p.y,p.z)
      colors.push(color.r,color.g,color.b)
      uv.push(p.x,p.z)
    }
    indices.push(i,i+1,i+2)
    if(d)indices.push(i,i+2,i+3)
  }
  function make(root,name,map,mask=false){
    if(!indices.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    const m=new T.MeshLambertMaterial({map:map||null,vertexColors:true,side:mask?T.DoubleSide:T.FrontSide,alphaTest:mask?.45:0})
    const mesh=new T.Mesh(g,m)
    mesh.name=name;mesh.castShadow=!mask;mesh.receiveShadow=true
    root.add(mesh)
    return mesh
  }
  return {add,make,face}
}

function interchange(scene,height){
  const frame=cluster(),unit=new T.BoxGeometry()
  const post=new T.CylinderGeometry(1,1,1,8,1,true)
  const disc=new T.CylinderGeometry(1,1,1,10)
  const tube=new T.CylinderGeometry(1,1,1,5,1,true)
  const section=unit.clone()
  section.setIndex(Array.from(unit.index.array.slice(0,24)))
  const up=new T.Vector3(0,1,0),forward=new T.Vector3(0,0,1)
  const steel=0x9aa5a9,aluminium=0xc9ccca,rail=0x879598
  function longitudinal(g,a,b,w,h,tint){
    const axis=b.clone().sub(a),mid=a.clone().lerp(b,.5)
    const length=axis.length()
    const q=new T.Quaternion().setFromUnitVectors(forward,axis.normalize())
    frame.add(g,mid.x,mid.y,mid.z,w,h,length,tint,q)
  }
  for(const [path,start,end,count,half] of [[stairWalk,83.1,207.4,23,2.71],[platformWalk,89.05,212.35,21,2.58]]){
    const west=path===stairWalk
    function point(z){
      const x=at(path,z),y=height(x,z),dx=(at(path,z+3)-at(path,z-3))/6
      const scale=Math.hypot(1,dx)
      const normal=new T.Vector3(1/scale,0,-dx/scale)
      const yaw=new T.Quaternion().setFromAxisAngle(up,Math.atan(dx))
      const pos=(u,v)=>new T.Vector3(x+u/scale,y+v,z-u*dx/scale)
      const box=(u,v,w,h,d,color)=>{
        const p=pos(u,v)
        frame.add(unit,p.x,p.y,p.z,w,h,d,color,yaw)
      }
      return {pos,box,normal}
    }
    const rows=Array.from({length:count+1},(_,i)=>point(start+(end-start)*i/count))
    const profile=[[-half,3.16],[-half,3.5],[-half+.12,3.5],[-half+.12,3.444],[0,3.555],[half-.12,3.444],[half-.12,3.5],[half,3.5],[half,3.16]]
    const tones=[0x689a9d,0xb6c5c6,0x748789,0xc4c8c5,0xc2c8c7,0x748789,0xb6c5c6,0x689a9d,0xbbb9af]
    for(let i=0;i<count;i++){
      const a=rows[i].pos,b=rows[i+1].pos
      for(let j=0;j<profile.length;j++){
        const u=profile[j],v=profile[(j+1)%profile.length]
        frame.face(a(...u),b(...u),b(...v),a(...v),tones[j])
      }
      for(const s of [-1,1]){
        const p=a(1.46*s,3.104),q=b(1.46*s,3.104)
        longitudinal(section,p,q,.21,.118,steel)
        const left=a(1.46*s-.077,3.038),right=a(1.46*s+.077,3.038)
        const dl=b(1.46*s-.077,3.038),dr=b(1.46*s+.077,3.038)
        frame.face(left.clone().lerp(dl,.31),right.clone().lerp(dr,.31),right.lerp(dr,.69),left.lerp(dl,.69),0xfff5d8)
      }
      longitudinal(i&&i<count-1?section:unit,a(0,3.045),b(0,3.045),.42,.245,0x758285)
    }
    for(const i of [0,count]){
      const edges=profile.map(q=>rows[i].pos(...q))
      for(const [a,b,c] of [[0,1,3],[1,2,3],[0,3,4],[0,4,8],[4,5,8],[5,6,7],[5,7,8]])
        frame.face(edges[a],edges[i?c:b],edges[i?b:c],null,0x6c9496)
    }
    for(let i=1;i<count;i++){
      const {pos,box}=rows[i]
      for(const side of i===1?[-2.02,2.02]:[0]){
        const a=pos(side,1.38)
        frame.add(post,a.x,a.y,a.z,.182,3.43,.182,0xc2bdb4)
        frame.add(tube,a.x,a.y-1.202,a.z,.243,.436,.243,0x626f74)
      }
      box(0,3.073,half*1.947,.189,.189,steel)
      box(0,3.504,half*1.93,.147,.061,0xadb4b5)
      if(i!==1)box(0,2.91,.586,.176,.6,0x819299)
    }
    const openings=west?[102,119,137,154,171,189]:[103,119,137,153,181,198]
    for(const z of openings){
      const {pos,box,normal}=point(z)
      const u=west?2.15:1.86
      const p=pos(u,1.003)
      frame.add(post,p.x,p.y,p.z,.048,2.42,.048,rail)
      const head=pos(u,2.257)
      const twist=new T.Quaternion().setFromUnitVectors(up,normal)
      frame.add(disc,head.x,head.y,head.z,.218,.069,.218,0xb1323e,twist)
      box(u,1.366,.156,.677,.292,0xd8a12a)
      box(u+.081,1.366,.021,.569,.224,0xebdfbe)
      box(u,.114,.283,.249,.359,0x475050)
      for(const side of [u-.22,u-1.09]){
        let prev
        for(let j=0;j<3;j++){
          const k=point(z+1.08+2.59*j).pos(side,.47)
          frame.add(tube,k.x,k.y,k.z,.033,1.15,.033,rail)
          frame.add(unit,k.x,k.y-.439,k.z,.276,.139,.2,0x948f82)
          k.y+=.56
          if(prev)longitudinal(section,prev,k,.06,.06,aluminium)
          prev=k
        }
      }
    }
  }
  frame.make(scene,'Interchange / canopies')
}

function streetscape(scene,campus,maps,heights){
  mark(campus,maps)
  const height=(x,z)=>{
    const u=x*.5+150,v=z*.5+150
    const i=Math.floor(u),j=Math.floor(v),q=i+j*301
    const t=u-i,s=v-j
    return ((1-t)*((1-s)*heights[q]+s*heights[q+301])+t*((1-s)*heights[q+1]+s*heights[q+302]))*.01
  }
  interchange(scene,height)
  station(campus,scene,cluster,maps)
  const unit=new T.BoxGeometry(),pole=new T.CylinderGeometry(.7,1,1,6,1,true)
  const curbSection=unit.clone(),railSection=unit.clone()
  curbSection.setIndex(Array.from(unit.index.array.slice(0,18)))
  railSection.setIndex(Array.from(unit.index.array.slice(0,24)))
  const yAxis=new T.Vector3(0,1,0),zAxis=new T.Vector3(0,0,1)
  const metal=0xaab1b1,edge=0x778388,stone=0xc4bfb4
  for(const [name,path,from,to,side] of [['Tunnel',east,-212,242,12.64],['West',west,-161,94,8.59],['Link',ramp,94,204,4.71]]){
    const frame=cluster()
    const block=(x,y,z,w,h,d,tint,angle=0)=>frame.add(unit,x,y,z,w,h,d,tint,new T.Quaternion().setFromAxisAngle(yAxis,angle))
    function beam(a,b,width,depth,tint){
      const u=new T.Vector3(...a),v=new T.Vector3(...b)
      const mid=u.clone().lerp(v,.5),dir=v.sub(u),length=dir.length()
      frame.add(unit,mid.x,mid.y,mid.z,width,length,depth,tint,new T.Quaternion().setFromUnitVectors(yAxis,dir.normalize()))
    }
    for(let z=from;z<=to;z+=26){
      const center=centerline(path,z)
      for(const sign of [-1,1]){
        if(path===ramp&&sign===1)continue
        const width=path===west&&sign>0?at(westWidth,z)+.41:side
        const x=center+sign*width,h=height(x,z)
        if(!Number.isFinite(h)||h<0||Math.abs(z-70)<8||Math.abs(z-215)<10||path===west&&z< -119)continue
        if(path===east&&sign===1&&z>60&&z<172)continue
        const reach=path===west&&z< -5?10.1:7.9
        const top=h+reach
        frame.add(pole,x,h+reach*.5-.39,z,.105,reach+.78,.104,metal)
        frame.add(pole,x,h+.32,z,.215,1.7,.215,edge)
        beam([x,top-.48,z],[x-1.86*sign,top+.32,z],.114,.11,metal)
        block(x-2.1*sign,top+.32,z,1.01,.165,.43,edge)
        block(x-2.1*sign,top+.239,z,.843,.055,.34,0xf0e8d3)
      }
    }
    function curb(path,start,end,step,width,level,tint,guard){
      const count=Math.ceil((end-start)/step)
      let last
      for(let i=0;i<=count;i++){
        const t=start+(end-start)*i/count,location=path(t)
        const [x,z]=Array.isArray(location)?location:[location,t]
        const h=height(x,z)
        if(last){
          const [u,y,v]=last
          if(Math.abs(y-h)<1.3){
            const mid=new T.Vector3((x+u)*.5,(h+y)*.5,(z+v)*.5)
            const axis=new T.Vector3(x-u,h-y,z-v),length=axis.length()
            const orient=new T.Quaternion().setFromUnitVectors(zAxis,axis.normalize())
            frame.add(i===1||i===count?unit:curbSection,mid.x,mid.y+level-.36,mid.z,width,.72,length+.057,tint,orient)
            if(guard){
              frame.add(i===1||i===count?unit:railSection,mid.x,mid.y+level+.067,mid.z,width+.043,.137,length+.052,0xd2cabc,orient)
              frame.add(i===1||i===count?unit:railSection,mid.x,mid.y+level+.59,mid.z,.081,.101,length+.06,0x8c999f,orient)
              frame.add(unit,x,h+level+.302,z,.088,.62,.088,0x687781)
              if(i%3===0)block(x,h+level+.705,z,.097,.111,.093,0xf2b53b)
            }
          }
        }
        last=[x,h,z]
      }
    }
    if(path===east){
      for(const sgn of [-1,1]){
        curb(z=>at(stationWalk,z)+sgn*2.52,52,109,4.5,.21,.135,stone,false)
        curb(z=>at(stationWalk,z)+sgn*2.52,110,201,7.5,.27,.23,stone,sgn===-1)
        curb(z=>at(platformWalk,z)+sgn*2.91,40,109,5,.24,.145,stone,false)
        curb(z=>at(platformWalk,z)+sgn*2.91,110,207,7.8,.28,.186,stone,false)
      }
      curb(z=>limits(z)[1]-2.27,36,192,6.68,.25,.15,stone,false)
      curb(z=>centerline(east,z)+12.55,63,171,6,.33,.36,0xadada7,true)
      curb(z=>centerline(east,z)-12.55,79,181,6,.33,.36,0xadada7,true)
      for(const [a,b,c,d] of [[1.2,12.5,191,213],[114.8,125.2,163.7,175.3],[86,107.6,230.5,282]]){
        for(const x of [a,b])curb(()=>x,c,d,4.45,.239,.176,stone,false)
        for(const z of [c,d]){
          const h=height((a+b)*.5,z)
          for(const x of [a+1.5,b-1.5]){
            frame.add(pole,x,h+.31,z,.099,.99,.099,0x687273)
            frame.add(pole,x,h+.67,z,.1,.139,.1,0xf8d369)
          }
        }
      }
      {
        const z=48,x=at(platformWalk,z)+1.93,h=height(x,z)
        frame.add(pole,x,h+3.29,z,.092,7.35,.092,metal)
        frame.add(pole,x,h+.36,z,.191,1.1,.191,edge)
        beam([x,h+6.53,z],[x+1.6,h+7.11,z],.095,.108,metal)
        block(x+1.97,h+7.1,z,.93,.18,.4,edge)
        block(x+2,h+7.002,z,.85,.041,.32,0xfff4d1)
      }
      const z=126,x=at(platformWalk,z)+3.9,h=height(x,z)
      block(x,h+.14,z,1.12,.46,5.8,stone)
      block(x,h+.83,z,.52,1.19,.62,0xebaa24)
      block(x,h+1.226,z-.316,.393,.24,.035,0x2d393f)
      block(x,h+1.36,z,.561,.118,.7,0x344651)
      block(x+2.2,h+1.15,z,4.13,.14,.089,0xf3f0e8)
      for(let i=0;i<6;i++)block(x+.36+i*.71,h+1.15,z,.282,.149,.097,0xcd4030)
      for(let i=0;i<3;i++){
        const u=x+.028,b=z-1.16-i*.56
        frame.add(pole,u,h+.48,b,.072,.99,.072,0x454f4e)
        frame.add(pole,u,h+.88,b,.079,.16,.079,0xfcd441)
      }
      for(const [z,sgn] of [[-72,1],[21,-1],[145,1],[183,-1]]){
        const x=centerline(east,z)
        const u=x+sgn*11.97,h=height(u,z)+6.66
        block(u,h-3.49,z,.21,8.02,.21,0x6b787d)
        block(u-sgn*3.76,h,z+sgn*.178,7.73,.19,.208,0x47565d)
        block(u-sgn*4.81,h-.025,z,5.37,1.58,.18,edge)
        block(u-sgn*4.81,h-.025,z-sgn*.096,5.32,1.53,.023,0x216398)
        for(let j=0;j<2;j++){
          const a=u-sgn*(3.53+2.56*j),d=z-sgn*.115
          block(a,h-.18,d,.101,.676,.026,0xf4f3df)
          for(const sign of [-1,1])beam([a,h+.46,d],[a+sign*.36,h+.08,d],.102,.042,0xf4f3df)
        }
      }
    }
    if(path===ramp){
      const side=(z,s)=>at(stairWalk,z)+s*(4.14-1.16*T.MathUtils.smoothstep(z,90,145))
      for(const s of [-1,1])curb(z=>side(z,s),71.5,207,4.48,.247,.17,stone,false)
      for(const s of [-1,1])curb(z=>at(southSide,z)+s*4.73,189,224,4.25,.222,.146,stone,false)
      curb(z=>centerline(ramp,z)-4.92,81,171,4.37,.197,.22,stone,false)
      const lip=x=>[x,at(coreA,x)-7.84]
      curb(lip,-218,-168.4,4.4,.26,.156,stone,false)
      curb(lip,-168.4,-155.6,3.3,.26,.058,stone,false)
      curb(lip,-155.6,-141.,3.25,.26,.166,stone,false)
      curb(x=>[x,T.MathUtils.lerp(at(coreA,x)-7.84,at(frontage,x)-2.51-.91*T.MathUtils.smoothstep(x,-54,-18),T.MathUtils.smoothstep(x,-141,-120))],-141,-11.7,3.12,.233,.159,stone,false)
      for(const x of [-190.4,-184.4,-178.4,-172.4,-168.8,-166.2,-156.1,-153.5,-150.9,-147.2,-141.7]){
        const z=at(coreA,x)-8.49,h=height(x,z)
        frame.add(pole,x,h+.34,z,.114,1.116,.114,0x565a58)
        frame.add(pole,x,h+.77,z,.117,.11,.117,0xe7dfce)
        block(x,h+.892,z,.176,.046,.176,edge)
      }
    }
    if(path!==ramp){
      for(let z=from;z<to-5;z+=5){
        if(Math.abs(z-68)<7||Math.abs(z-217)<10)continue
        const x=centerline(path,z),b=centerline(path,z+5)
        const h=height(x,z),k=height(b,z+5)
        if(!Number.isFinite(h+k)||Math.abs(h-k)>1.2)continue
        beam([x,h+.66,z],[b,k+.66,z+5],.17,.195,metal)
        beam([x,h+.18,z],[b,k+.18,z+5],.48,.43,stone)
        block(x,h+.33,z,.095,1.12,.081,edge)
      }
    }
    if(path===west){
      for(const x of [-81,-61,-42,-20,3,23]){
        const z=at(northRoad,x),h=height(x,z)
        if(!Number.isFinite(h)||h<0||Math.abs(x)<10)continue
        frame.add(pole,x,h+3.76,z,.112,8.4,.112,metal)
        frame.add(pole,x,h+.34,z,.19,1.48,.19,edge)
        for(const sign of [-1,1]){
          beam([x,h+7.61,z],[x,h+8.41,z+sign*2.73],.101,.105,metal)
          block(x,h+8.41,z+sign*2.84,.37,.151,1.03,edge)
          block(x,h+8.32,z+sign*2.84,.3,.045,.83,0xf2ebd6)
        }
      }
      curb(z=>centerline(west,z)+at(westWidth,z)+.18,-117,91,6,.23,.17,stone,false)
      curb(z=>centerline(west,z)+at(westWidth,z)+4.42,-99,88,7,.34,.61,0xb5b3ab,false)
    }
    if(path===east||path===west){
      for(let z=from;z<to-7;z+=7){
        if(Math.abs(z-70)<10||Math.abs(z-213)<12||path===west&&z< -120||path===east&&z< -72)continue
        const sign=path===west?-1:1
        const x=centerline(path,z)+sign*side
        const b=centerline(path,z+7)+sign*side
        const h=height(x,z),k=height(b,z+7)
        if(Math.abs(h-k)>1.2)continue
        beam([x,h+.475,z],[b,k+.475,z+7],.23,.195,metal)
        beam([x,h+.86,z],[b,k+.86,z+7],.098,.078,metal)
        block(x,h+.38,z,.113,1.19,.108,edge)
      }
    }
    frame.make(scene,name+' / roadside')
  }
  streetTrees(scene,campus,maps)
}

export {centerline,at,east,west,south,southSide,ramp,coreA,frontage,stairWalk,westWidth,limits,northRoad,stationWalk,platformWalk}
