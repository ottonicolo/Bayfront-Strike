import {poolNorth} from './poolNorth.js'
import * as T from 'three'
import {District,location3} from './fabric.js'
import {environment} from './maps.js'
import {noiseGLSL} from './surface.js'

const cx=-115.65,cz=-52.06,surface=4.915,deck=5.031,half=9.58,lane=2.25
const white=0xf2f4eb,steel=0xa5b2b1,blue=0x146c9a,navy=0x274953

function poolWater(maps){
  const phase={value:0},reflection={value:null},weight={value:0}
  const material=new T.MeshLambertMaterial()
  material.name='Michael Clinton · water'
  material.customProgramCacheKey=()=> 'swimming-pool'
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{waterTime:phase,poolView:reflection,poolWeight:weight,skyMap:{value:maps.sky}})
    s.vertexShader='varying vec3 waterPosition;varying vec2 basin;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      waterPosition=(modelMatrix*vec4(position,1.)).xyz;
      basin=uv;
    `)
    s.fragmentShader=environment+noiseGLSL+`
      varying vec3 waterPosition;
      varying vec2 basin;
      uniform samplerCube poolView;
      uniform float poolWeight;
      uniform float waterTime;
      const mat2 fromCampus=mat2(.963628,.26724,-.26724,.963628);
      const mat2 toCampus=mat2(.963628,-.26724,.26724,.963628);
      float strokes(float d,float w){
        float aa=max(.001,.65*fwidth(d));
        return 1.-smoothstep(w-aa,w+aa,abs(d));
      }
      vec2 perturb(vec2 p,float t){
        float nearField=1.-smoothstep(.021,.18,max(fwidth(p.x),fwidth(p.y)));
        vec2 wobble=vec2(valueNoise(p*1.64+t*.21),valueNoise(p.yx*1.33-t*.38));
        vec2 q=p+wobble*.33;
        vec4 angles=vec4(dot(q,vec2(6.4,3.61)),dot(q,vec2(3.37,-10.86)),dot(q,vec2(-12.,2.8)),dot(q,vec2(16.,18.)))+t*vec4(2.6,3.17,-3.7,4.47);
        vec4 wave=sin(angles);
        vec2 small=vec2(valueNoise(p*16.+t*.89),valueNoise(q.yx*17.-t*.64))-.5;
        return (wobble-.5)*.096+vec2(.021,.013)*wave.x+vec2(.009,-.023)*wave.y+
          (.4+.6*nearField)*(vec2(-.026,.006)*wave.z+vec2(.013,.014)*wave.w)+small*nearField*.061;
      }
      vec3 below(vec3 ray,vec2 p,float t){
        vec2 side=vec2(9.58,25.);
        float depth=1.38+.72*smoothstep(-16.,21.,p.y);
        vec2 slope=ray.xz/max(.2,-ray.y);
        vec2 untilWall=(side-sign(slope)*p)/max(vec2(.0001),abs(slope));
        float lengthRay=min(depth,min(untilWall.x,untilWall.y));
        vec2 base=p+slope*lengthRay;
        bool wall=lengthRay<depth;
        vec2 tile=base;
        if(wall){
          if(untilWall.x<untilWall.y)tile.x=lengthRay;else tile.y=lengthRay;
        }
        float lx=mod(base.x,2.25)-1.125;
        float finish=abs(base.y)-23.;
        float bars=max(strokes(lx,.111)*step(finish,.025),strokes(finish,.104)*step(abs(lx),.52));
        if(wall)bars=max(strokes(lx,.116),strokes(lengthRay-.41,.111)*step(abs(lx),.49))*step(untilWall.y,untilWall.x);
        vec2 grid=tile*6.66;
        vec2 seam=.5-abs(fract(grid)-.5);
        float tileEdge=min(seam.x,seam.y);
        float detail=1.-smoothstep(.23,.91,max(fwidth(grid.x),fwidth(grid.y)));
        float grout=detail*(1.-smoothstep(0.,.038+fwidth(tileEdge),tileEdge));
        vec2 q=base*4.+vec2(.67,-.49)*t;
        q+=1.12*vec2(sin(q.y+t*.82),cos(q.x-t*1.35));
        float net=abs(sin(q.x)+sin(q.y)+.44*cos(q.x+q.y+t*.92));
        float sun=pow(1.-smoothstep(.04,.43,net),2.)*(.05+.13*detail);
        float shade=smoothstep(.0,1.52,min(9.58-abs(p.x),25.-abs(p.y)));
        vec3 water=mix(vec3(.052,.565,.735),vec3(.009,.118,.224),bars);
        water*=.92+.077*detail*hash2(floor(grid))-.18*grout;
        water+=vec3(.38,.88,1.)*sun*(1.-.69*bars);
        return water*(.74+.26*shade)*(wall?.75:1.);
      }
      vec3 ripple(vec3 light){
        vec2 p=basin;
        vec3 v=normalize(cameraPosition-waterPosition);
        vec2 wave=perturb(p,waterTime);
        vec2 w=fromCampus*wave;
        vec3 n=normalize(vec3(w.x,1.,w.y));
        float facing=clamp(dot(v,n),0.,1.);
        vec3 rr=reflect(-v,n);
        vec3 ray=refract(-v,n,.7503);
        ray.xz=toCampus*ray.xz;
        vec3 under=below(ray,p,waterTime)*mix(.54,1.,smoothstep(.32,1.13,light.g));
        vec3 dir=rr;
        dir.xz=toCampus*dir.xz;
        vec2 travel=(vec2(13.25,33.)-sign(dir.xz)*p)/max(abs(dir.xz),vec2(.0001));
        float eta=min(travel.x,travel.y);
        vec3 aim=vec3(fromCampus*(p+dir.xz*eta),dir.y*eta-1.38).xzy;
        vec3 sky=cloudLight(rr);
        vec3 sceneColor=brushedReflection(poolView,normalize(aim));
        vec3 mirror=mix(sky,sceneColor,poolWeight);
        float fresnel=.039+.91*pow(1.-facing,4.68);
        float glint=pow(max(0.,dot(rr,normalize(vec3(-.39,.79,.47)))),820.);
        return mix(under,mirror,fresnel)+vec3(1.,.91,.72)*glint*2.8*light.g;
      }
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight=ripple(outgoingLight);
      #include <opaque_fragment>
    `)
  }
  const update=now=>{phase.value=now*.001}
  update.probe={center:location3(cx,surface+1.38,cz),activate:(map,power=1)=>{reflection.value=map;weight.value=power}}
  return {material,update}
}

function dividers(d,b){
  const floats=new T.MeshLambertMaterial({vertexColors:true})
  floats.customProgramCacheKey=()=> 'lane-dividers'
  floats.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 bobbin;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n bobbin=uv;')
    s.fragmentShader='varying vec2 bobbin;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float end=abs(bobbin.x);
      float joint=abs(fract(bobbin.x*8.)-.5);
      float crisp=1.-smoothstep(.03,.26,fwidth(bobbin.x));
      vec3 rope=diffuseColor.rgb;
      if(end>20.||end<.39||abs(end-10.)<.22)rope=vec3(.86,.033,.015);
      else if(mod(end,2.)<.96)rope=vec3(.88,.90,.87);
      diffuseColor.rgb=rope*(.99-.49*crisp*smoothstep(.39,.485,joint));
    `)
  }
  d.palette.float=floats
  const layer=d.layer('float')
  const ends=36,rings=8
  for(let k=-4;k<=4;k++){
    const x=k*lane
    const colour=k===0?0xffbe09:Math.abs(k)===4?0x059880:0x006fc7
    function point(i,j){
      const z=-25+50*i/ends,a=j*Math.PI*2/rings
      return b.at(x+.061*Math.cos(a)+.032*Math.sin(i*1.74+k)*Math.sin(i*Math.PI/ends),surface+.018+.061*Math.sin(a)+.013*Math.cos(i*2.86+k),z)
    }
    for(let i=0;i<ends;i++){
      const z=-25+50*i/ends,v=-25+50*(i+1)/ends
      for(let j=0;j<rings;j++)layer.face(point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j),colour,[z,0,z,1,v,1,v,0])
    }
  }
}

function surround(d,b,maps){
  const floor=new T.MeshLambertMaterial({map:maps.stone,vertexColors:true})
  floor.customProgramCacheKey=()=> 'pool-deck'
  floor.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 tileLocation;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      tileLocation=mat2(.963628,-.26724,.26724,.963628)*position.xz;
    `)
    s.fragmentShader=noiseGLSL+'varying vec2 tileLocation;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 grid=tileLocation*2.5;
      vec2 d=.5-abs(fract(grid)-.5);
      vec2 blur=max(.0001+fwidth(grid),vec2(.0001))*.51;
      vec2 grout=1.-smoothstep(.006-blur,.006+blur,d);
      float mask=max(grout.x,grout.y)*(1.-smoothstep(.25,.82,max(blur.x,blur.y)));
      diffuseColor.rgb*=1.28+hash2(floor(grid))*.089-.51*mask;
    `)
  }
  d.palette.tiles=floor
  function pave(x0,z0,x1,z1){
    b.box('tiles/solid',(x0+x1)/2,deck-.215,(z0+z1)/2,x1-x0,.43,z1-z0,0xffe8c6,'TFRLB')
  }
  pave(-13.2,-33.62,13.28,-25)
  pave(-13.2,25,13.28,36.52)
  pave(-13.2,-25,-half,25)
  pave(half,-25,13.28,25)
  const edge=[[-half,-25,half,-25],[half,-25,half,25],[half,25,-half,25],[-half,25,-half,-25]]
  for(const [x,z,u,v] of edge){
    const a=d.axis(cx+x,cz+z,cx+u,cz+v)
    const w=a.length
    a.box('frame',w/2,deck-.075,-.063,w,.17,.135,white)
    a.box('frame',w/2,deck+.009,-.123,w+.23,.022,.25,white,'TFRL')
    a.box('frame',w/2,deck+.008,-.369,w+.47,.009,.226,0x727f7e,'T')
    const n=Math.round(w/.116)
    for(let i=0;i<n;i++)a.box('frame',(i+.5)*w/n,deck+.02,-.372,w/n-.013,.012,.218,0xe3e8e5,'T')
    a.box('frame',w/2,deck+.013,-.516,w+.82,.019,.071,0x348796,'T')
  }
  const guard=(x,z,u,v)=>{
    const run=d.axis(cx+x,cz+z,cx+u,cz+v)
    const n=Math.ceil(run.length/2.42)
    run.box('brick/solid',run.length/2,deck+.219,0,run.length,.475,.277,0xfff7e7)
    run.box('stone',run.length/2,deck+.467,0,run.length+.025,.056,.31,0xbcc5ba)
    for(let i=0;i<=n;i++)run.post('frame/solid',i*run.length/n,deck+.84,0,.033,.784,steel,8)
    for(const y of [.69,.94,1.229])run.box('frame',run.length/2,deck+y,0,run.length,.044,.042,steel)
  }
  guard(-12.98,-33.31,-12.98,36.28)
  guard(-12.98,-33.31,12.94,-33.31)
  guard(12.94,-33.31,12.94,-21.24)
}

function digits(b,x,i){
  const sides=[[0,.107],[.067,.053],[.067,-.053],[0,-.107],[-.067,-.053],[-.067,.053],[0,0]]
  for(const j of ['12','01346','01236','1256','02356','023456','012','0123456'][i]){
    const [u,v]=sides[j],w=u?.026:.137,h=u?.115:.024
    b.box('frame',x+u,deck+.331+v,25.666,w,h,.013,navy,'F')
    b.box('frame',x-u,deck+.331+v,25.232,w,h,.013,navy,'B')
  }
}

function ladder(d,b,k,z){
  const layer=d.layer('frame')
  for(const sign of [-1,1]){
    const at=z+sign*.29
    const count=10
    const bend=(j,i)=>{
      const t=Math.PI*j/count,a=Math.PI*i*.25
      const radius=.398+.026*Math.cos(a)
      return b.at(k*(9.834+Math.cos(t)*radius),deck+.389+Math.sin(t)*radius,at+.026*Math.sin(a))
    }
    for(let j=0;j<count;j++)for(let i=0;i<8;i++){
      const a=k===1?i:i+1,c=k===1?i+1:i
      layer.face(bend(j,a),bend(j+1,a),bend(j+1,c),bend(j,c),steel)
    }
    b.post('frame',k*9.436,deck+.106,at,.026,.572,steel,10)
    b.post('frame',k*10.232,deck+.196,at,.026,.395,steel,10)
    b.post('frame',k*10.232,deck+.028,at,.069,.056,steel,10)
  }
  b.box('frame',k*9.435,deck-.085,z,.104,.031,.622,steel)
}

function lookout(d,b,k,z){
  const x=k*11.37
  for(const s of [-1,1]){
    for(const side of [-1,1])b.post('frame/solid',x+s*.353,deck+.807,z+side*.383,.036,1.62,white,8)
    b.box('frame',x,deck+.82,z+s*.383,.76,.041,.055,white)
    b.box('frame',x+k*.138,deck+1.884,z+s*.383,.651,.045,.042,white)
    b.post('frame',x-k*.166,deck+1.717,z+s*.382,.019,.349,white,8)
  }
  for(let i=0;i<5;i++)b.box('frame',x-k*.343,deck+.268+i*.264,z,.087,.051,.786,white)
  b.box('frame',x,deck+1.574,z,.78,.062,.826,white)
  b.box('frame',x+k*.107,deck+1.62,z,.481,.064,.643,blue)
  b.box('frame',x+k*.371,deck+1.926,z,.091,.58,.698,blue)
  b.post('frame',x+k*.465,deck+1.596,z,.025,3.192,steel,10)
  const cloth=d.layer('frame')
  const pt=(i,r,y)=>b.at(x+Math.cos(i*Math.PI/4)*r,deck+y,z+Math.sin(i*Math.PI/4)*r)
  for(let i=0;i<8;i++){
    const a=pt(i,1.18,2.897),c=pt(i+1,1.18,2.897),t=pt(i,.035,3.293),u=pt(i+1,.035,3.293)
    const hue=i%2?0xb9d6de:white
    cloth.face(t,u,c,a,hue)
    cloth.face(a,c,u,t,hue)
    cloth.face(a,c,pt(i+1,1.18,2.784),pt(i,1.18,2.784),hue)
  }
  b.post('frame',x,deck+3.286,z,.061,.079,white,8)
  const ring=(i,j)=>{
    const a=i*Math.PI/10,v=j*Math.PI/3,r=.311+.063*Math.cos(v)
    return b.at(x+Math.sin(a)*r,deck+.82+Math.cos(a)*r,z+.481+.063*Math.sin(v))
  }
  for(let i=0;i<20;i++)for(let j=0;j<6;j++)
    cloth.face(ring(i,j),ring(i,j+1),ring(i+1,j+1),ring(i+1,j),i%5?0xf45f21:white)
}

function equipment(d,b){
  for(let i=0;i<8;i++){
    const x=(i-3.5)*lane
    digits(b,x,i)
    b.box('frame',x,deck+.026,25.469,.492,.052,.622,steel)
    b.box('frame/solid',x,deck+.308,25.449,.343,.562,.417,white)
    b.box('frame',x,deck+.586,25.364,.553,.066,.725,white)
    b.box('frame',x,deck+.629,25.364,.514,.027,.699,blue)
    b.box('frame',x,deck+.526,25.762,.487,.048,.225,steel)
    for(const k of [-1,1])b.post('frame',x+k*.205,deck+.272,25.061,.016,.554,steel,8)
    b.box('frame',x,deck+.155,25.061,.436,.032,.032,steel)
  }
  for(const k of [-1,1]){
    for(const z of [-21.8,0,21.8])ladder(d,b,k,z)
    lookout(d,b,k,k>0?-11.51:4.31)
    for(const z of [-17.42,.1,17.72]){
      const x=k*12.04
      b.post('frame/solid',x,deck+3.873,z,.063,7.73,steel,12,.048)
      b.post('frame',x,deck+.23,z,.146,.46,navy,12)
      b.box('frame',x,deck+7.724,z,.103,.094,1.135,navy)
      for(const dz of [-.34,.34]){
        b.box('frame',x,deck+7.92,z+dz,.19,.387,.54,navy)
        b.box('lamps',x-k*.1,deck+7.915,z+dz,.016,.328,.48,0xf6efcc)
      }
    }
    for(const z of [k>0?-6.42:-11,10.6]){
      const x=11.82*k
      for(let j=-2;j<=2;j++)b.box('frame',x+j*.097,deck+.468,z,.081,.043,3.24,white)
      for(const dz of [-1.275,1.275])b.box('frame/solid',x,deck+.239,z+dz,.43,.442,.106,steel)
    }
  }
  const end=d.axis(cx+13.21,cz-17.49,cx+13.27,cz+36.45)
  const side=d.axis(-102.45,-15.59,-128.79,-15.57)
  for(const [wall,offsets] of [[end,[6.2,22.02,41.77,49.81]],[side,[4.97,12.7,20.46]]]){
    for(const x of offsets){
      wall.box('frame',x,deck+1.19,.061,1.82,2.38,.18,navy)
      wall.box('frame',x,deck+2.41,.236,2.06,.084,.624,steel)
      for(const k of [-1,1]){
        wall.box('frame',x+k*.42,deck+1.131,.165,.819,2.224,.04,0x84938d)
        wall.box('frame',x+k*.42,deck+1.686,.204,.578,.832,.05,0x263f47)
        wall.box('frame',x+k*.111,deck+.963,.223,.034,.336,.081,white)
        for(let j=0;j<8;j++)wall.box('frame',x+k*.417,deck+.146+j*.067,.199,.644,.028,.046,0x465253,'FT')
      }
    }
  }
  side.box('plaster',13.19,deck+3.07,.12,17.224,1.121,.226,0xfef9f3)
  side.title('祁 廉 桐 游 泳 池     MICHAEL CLINTON SWIMMING POOL',13.19,deck+3.08,.266,15.813,.74,'#542c35')
}

function bank(d,maps){
  const b=d.axis(-134.62,-15.56,-134.62,-85.68)
  let seed=18293
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  d.palette.bank=new T.MeshLambertMaterial({map:maps.gate,vertexColors:true})
  d.palette.shrubs=new T.MeshLambertMaterial({map:maps.banyan,alphaTest:.41,vertexColors:true,side:T.DoubleSide})
  const bank=d.layer('bank'),leaves=d.layer('shrubs')
  const full=[0,0,1,0,1,1,0,1]
  b.box('stone/solid',34.97,5.197,.0,70.09,.673,.35,0x9b9384)
  b.box('frame',34.97,5.557,.016,70.11,.073,.392,0xb8b8ae)
  b.box('stone/solid',34.97,4.78,2.98,70.08,.54,5.79,0x898d8c,'TLR')
  b.box('frame',34.97,5.063,2.95,70.06,.018,3.22,0x759fa7,'T')
  for(const k of [-1,1]){
    b.box('frame',34.97,5.081,2.95+1.52*k,70.06,.011,.051,0xdecfba,'T')
  }
  function height(u,t){
    return 5.46+4.37*t+.75*Math.sin(t*2.89)+.73*t*u/70+.19*Math.sin(2.21*u+t)+.091*Math.cos(6.2*u)
  }
  const widths=35
  for(let i=0;i<widths;i++){
    for(let j=0;j<3;j++){
      const pt=(a,v)=>b.at(a*2,height(a*2,v/3),-v*1.927)
      const tint=[0x92a063,0x9aa969,0xb3ba72,0x90ae7f][Math.floor(4*random())]
      bank.face(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),tint,full)
      for(let p=0;p<10;p++){
        const u=(i+random())*2,t=(j+random())/3
        const eta=random()*.64-.32,theta=random()*3.125
        const size=.644+random()*.734
        const point=(x,y)=>{
          const along=x*size*Math.cos(theta)+y*size*Math.sin(theta)
          const down=y*size*Math.cos(theta)-x*size*Math.sin(theta)
          return b.at(u+along,height(u,t)+.24+down*(.67+eta),-t*5.78+.135-down*(.71-eta))
        }
        const green=[0x98b880,0xe2eca1,0xcad876,0xbadc88,0xa4c793][Math.floor(5*random())]
        leaves.face(point(-1,-1),point(1,-1),point(1,1),point(-1,1),green,full)
      }
    }
  }
}

export function pool(scene,campus,maps){
  const d=new District('Michael Clinton Swimming Pool',maps,[cx,surface,cz],[14,12,35])
  const b=d.axis(cx,cz,cx+1,cz)
  const water=poolWater(maps)
  d.palette.water=water.material
  const point=(x,z)=>b.at(x,surface,z)
  d.layer('water').face(point(-half,25),point(half,25),point(half,-25),point(-half,-25),white,[-half,25,half,25,half,-25,-half,-25])
  dividers(d,b)
  surround(d,b,maps)
  equipment(d,b)
  bank(d,maps)
  poolNorth(d,campus,maps)
  d.finish(scene,campus)
  return water.update
}
