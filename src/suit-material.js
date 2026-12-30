import * as T from 'three'
import {maps} from './maps.js'
import {dyeColors,fxColors} from './suit-colors.js'

const colors=hexes=>hexes.map(hex=>new T.Color(hex))
const dyes=colors(dyeColors),effects=colors(fxColors)
const skinTones=colors([0xc99070,0x875844,0xb98163,0xd9a188,0xe2a184,0x8f5a46,0xc48967,0xe8af95])
const hairTones=colors([0x241e1c,0x211c1d,0x292020,0x654837,0x2c201c,0x27191a,0x382723,0x58341f])
const landmarks=[
  [224,199,1.675,1.789],[667,197,1.915,1.789],[1111,200,1.769,1.764],[1554,200,1.708,1.752],
  [224,644,1.661,1.804],[667,646,1.874,1.786],[1110,644,1.865,1.755],[1555,645,1.794,1.76]
].map(points=>new T.Vector4(...points))

const radiance=`
uniform float suitTime;
uniform vec3 fxTones[8];
vec3 spectrum(float kind,float phase){
  vec3 base=fxTones[int(kind+.5)];
  if(kind>.5&&kind<1.5)base=mix(base,vec3(.076,.241,1.),.36+.32*sin(phase+suitTime));
  if(kind>1.5&&kind<2.5)base=mix(base,vec3(1.,.132,.009),.39+.23*sin(phase-suitTime));
  if(kind>3.5&&kind<4.5)base=mix(base,vec3(.871,.062,.483),.32+.28*cos(phase+suitTime));
  if(kind>4.5&&kind<5.5)base=mix(base,vec3(1.,.626,.041),.35+.35*cos(phase-suitTime*4.));
  if(kind>5.5&&kind<6.5)base=.38+.57*cos(vec3(.7,2.8,4.8)+phase+suitTime*2.5);
  return max(vec3(.025),base);
}
`

const common=`
varying vec4 finish, panel, thread;
varying vec2 effect;
varying vec3 localMm, squad, idPortrait;
`

export function suitMaterial(){
  const material=new T.MeshStandardMaterial({vertexColors:true})
  const clock={value:0},portraits={value:null},fabric={value:null},available={value:false}
  function advance(time){
    clock.value=time
    portraits.value=maps.faces||null;fabric.value=maps.fabric||null
    available.value=!!(portraits.value&&fabric.value)
  }
  advance(0)
  material.customProgramCacheKey=()=> 'equipped-operators'
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{suitTime:clock,facesMap:portraits,clothMap:fabric,outfitMapsReady:available,
      fxTones:{value:effects},dyeTones:{value:dyes},complexion:{value:skinTones},
      hairTones:{value:hairTones},landmarks:{value:landmarks}})
    shader.vertexShader=common+`
      attribute vec4 coating, margins, pulse, textile, outfit;
      attribute vec3 travel;
      uniform vec3 dyeTones[16];
      uniform vec3 complexion[8], hairTones[8];
      uniform vec4 landmarks[8];
      `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(textile.z>6.5&&textile.z<7.5){
        float jaw=1.-smoothstep(-.124,-.021,position.y);
        float female=step(3.5,outfit.z);
        transformed.x*=1.+jaw*(.046-.147*female);
        transformed.y+=.004*female*jaw;
        transformed.z+=.005*female*max(0.,-position.z*10.-.72);
      }
      float grab=smoothstep(.04,.26,pulse.w)*(1.-smoothstep(.79,.98,pulse.w));
      float slide=smoothstep(.28,.45,pulse.w)*(1.-smoothstep(.52,.75,pulse.w));
      transformed.yz+=travel.xy*grab+vec2(-.136,.014)*travel.z*slide;`)
      .replace('#include <color_vertex>',`
      #include <color_vertex>
      squad=mix(vec3(.076,.82,.633),vec3(1.,.177,.056),pulse.x);
      vColor.rgb*=mix(vec3(1.),squad,coating.x);
      vec3 chosen=dyeTones[int(outfit.x+.5)];
      int identity=int(outfit.z+.5);
      float role=textile.z;
      float occlusion=vColor.r;
      if(role>.5&&role<1.5)vColor.rgb*=chosen;
      else if(role>1.5&&role<2.5)vColor.rgb*=vec3(.026,.039,.052)+.413*chosen;
      else if(role>2.5&&role<3.5)vColor.rgb*=vec3(.023,.032,.042)+.668*chosen;
      else if(role>3.5&&role<4.5)vColor.rgb*=vec3(.67,.683,.711)+.183*chosen;
      else if(role>5.5&&role<7.5)vColor.rgb*=complexion[identity]*.837;
      else if(role>7.5&&role<8.5)vColor.rgb*=hairTones[identity];
      else if(role>12.5){
        float tapered=1.-smoothstep(-.089,-.043,position.y-.014*abs(position.x)*10.);
        vColor.rgb*=mix(hairTones[identity],complexion[identity]*.438,tapered);
      }
      else if(role>11.5)vColor.rgb*=vec3(.026,.033,.042)+.716*chosen;
      vec4 mark=landmarks[identity];
      float headX=textile.x/94.;
      vec2 facePx=mark.xy-vec2(textile.x*mark.z*(1.-.185*headX*headX),textile.y*mark.w);
      idPortrait=vec3(facePx.x/1774.,1.-facePx.y/887.,occlusion);
      thread=vec4(role,textile.w,outfit.y,outfit.w);
      finish=coating;
      panel=margins;
      localMm=position*1000.;
      effect=pulse.yz;`)
    shader.fragmentShader=common+radiance+`
      uniform sampler2D clothMap,facesMap;
      uniform bool outfitMapsReady;
      float suitNoise(vec3 p){
        p=fract(p*vec3(.1069,.1137,.0933));
        p+=dot(p,p.yzx+46.43);
        return fract((p.x+p.y)*p.z);
      }
      `+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        float value=max(max(gl_FragColor.r,gl_FragColor.g),gl_FragColor.b);
        vec3 pigment=vColor.rgb/max(.001,max(vColor.r,max(vColor.g,vColor.b)));
        float chroma=finish.x*mix(.68,.48,step(.5,finish.y))*(1.-.16*effect.x);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,pigment*value,chroma);`)
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if(effect.y>0.){
          float pattern=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(pattern<effect.y)discard;
        }
        float gap=min(min(panel.x,panel.y),min(panel.z,panel.w));
        float pixel=max(.06,length(fwidth(localMm))*.58);
        float fine=1.-smoothstep(.5,3.7,pixel);
        float grain=(suitNoise(floor(localMm*1.12))-.5)*fine;
        float edge=(1.-smoothstep(.0,.82+pixel,gap))*min(1.,1.1/pixel);
        float wear=(.009+finish.z*.072)*edge;
        diffuseColor.rgb=diffuseColor.rgb*(1.+grain*.124-.109*edge)+wear;
        float role=thread.x,kind=thread.z;
        float woven=step(.5,role)*(1.-step(4.5,role))+step(10.5,role)*(1.-step(12.5,role));
        vec2 fibres=vec2(localMm.x+localMm.z*.69,localMm.y-.283*localMm.z);
        vec2 twill=sin(fibres*vec2(4.1,5.7));
        vec2 fabricUV=fibres/426.;
        float weave=0.,relief=0.;
        if(woven>.5&&outfitMapsReady){
          float roughnessSample=texture2D(clothMap,fabricUV).r;
          weave=clamp(roughnessSample-.445,-.244,.321);
          float detail=1.-smoothstep(2.,11.,pixel);
          vec2 slant=fibres*vec2(.0368,.0992);
          float fold=sin(slant.y+.61*slant.x+1.84*sin(.84*slant.x-.61*slant.y));
          float lift=cos(.63*slant.y-.82*slant.x+1.37*fold);
          relief=detail*(.083*fold+.059*lift-.223*pow(max(0.,fold*lift),5.));
          vec2 check=abs(fract(fibres/10.)-.5);
          float ripstop=1.-smoothstep(.018,.087,min(check.x,check.y));
          if(role>11.5){
            float disruption=fold*.52+lift*.32+.31*sin(1.43*slant.x-.49*slant.y);
            float shade=.618+.43*smoothstep(-.27,-.23,disruption)+.39*step(.518,disruption);
            diffuseColor.rgb*=mix(1.,shade,detail*.83+.17);
          }else if(role>10.5){
            float hi=step(77.,localMm.y)*(1.-smoothstep(11.,14.,abs(abs(localMm.x)-40.)));
            float reflectors=max(hi,1.-smoothstep(10.,12.,abs(localMm.y-4.)));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.716,.728,.693),reflectors*.89);
          }
          diffuseColor.rgb*=1.+weave*1.083+relief+.064*fine*(twill.x+twill.y-ripstop);
        }else if(role>6.5&&role<7.5&&outfitMapsReady){
          vec2 gaze=vec2(abs(localMm.x)-34.,localMm.y);
          vec2 eyelid=gaze/vec2(19.,8.7);
          float eye=1.-smoothstep(.64,1.21,length(eyelid));
          float blink=(fract(suitTime*.243+thread.w)-.51)*46.;
          float closed=eye*exp(-blink*blink);
          vec2 skinUV=idPortrait.xy+vec2(0.,(.018-.00198*gaze.y)*closed);
          vec3 face=texture2D(facesMap,skinUV).rgb;
          float lash=1.-smoothstep(.55,1.9,abs(gaze.y+1.6-1.32*eyelid.x*eyelid.x));
          float brim=.208*smoothstep(11.,55.,localMm.y);
          float jawShade=.138*(1.-smoothstep(-126.,-79.,localMm.y));
          float shaper=.627+.204*min(1.,1.31*idPortrait.z)-brim-jawShade;
          float temple=1.-.179*smoothstep(51.,91.,abs(localMm.x));
          face*=shaper*temple*(1.-closed*lash*.72);
          diffuseColor.rgb=mix(diffuseColor.rgb,face,thread.y);
          totalEmissiveRadiance+=face*.019*thread.y;
        }else if((role>7.5&&role<8.5)||role>12.5){
          float locks=sin(localMm.x*1.7+localMm.z*.43+sin(localMm.y*.128)*1.68);
          diffuseColor.rgb*=1.+.23*locks*fine+.26*grain;
        }else if(role>9.5&&role<10.5){
          float tooth=sin(fibres.y*1.44+3.14*step(0.,fibres.x));
          diffuseColor.rgb*=1.+.62*tooth*fine;
        }
        float phase=dot(localMm,vec3(.023,.034,.011))+thread.w*11.5;
        float travelTime=suitTime*(2.34+kind*.703);
        float wave=.5+.5*sin(phase+travelTime);
        float hot=pow(wave,4.);
        vec3 glowColor=spectrum(kind,phase*.31+thread.w);
        if(role>4.5&&role<5.5){
          if(kind>.5){
            float power=.58+hot*1.91;
            if(abs(kind-3.)<.25)power*=.78+.56*step(.46,fract(suitTime*7.41));
            diffuseColor.rgb=glowColor;
            totalEmissiveRadiance+=glowColor*power;
          }else diffuseColor.rgb*=vec3(.101,.141,.154);
        }
        totalEmissiveRadiance+=diffuseColor.rgb*(finish.y+effect.x*.18);`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=finish.z;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(finish.w+grain*.107-.057*edge+weave*.16+.075*woven,.11,.949);')
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        if(woven>.5)normal=normalize(normal+vec3(twill*.035*fine,0.)+vec3(.143,-.12,.06)*weave+vec3(.47,-.68,.15)*relief);`)
      .replace('#include <emissivemap_fragment>',`
        vec3 viewer=normalize(vViewPosition);
        float rim=pow(1.-clamp(dot(normal,viewer),0.,1.),3.);
        totalEmissiveRadiance+=(.009+.043*finish.z)*rim*vec3(.75,.89,1.);
        vec3 signal=mix(squad,vec3(1.,.95,.89),.145);
        totalEmissiveRadiance+=signal*effect.x*(.042+.209*edge+.51*rim);
        if(role>8.5&&role<9.5){
          vec3 reflected=reflect(-viewer,normal);
          float stripe=smoothstep(-.04,.11,reflected.y)*(.72+.21*reflected.x);
          totalEmissiveRadiance+=mix(vec3(.004,.006,.012),vec3(.049,.127,.196),stripe);
          totalEmissiveRadiance+=vec3(.36,.48,.59)*pow(max(0.,dot(reflected,normalize(vec3(.57,.47,.54)))),61.);
        }
        if(kind>.5&&woven>.5){
          float streak=pow(wave,15.)*(.36+.64*rim);
          totalEmissiveRadiance+=glowColor*(.033*streak+.031*rim)*(.43+.57*wave);
        }`)
  }
  return {material,clock,advance}
}

export function suitEffects(clock){
  const geo=new T.BufferGeometry()
  const positions=[],uv=[],indices=[]
  for(let i=0;i<34;i++){
    const a=i*4
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      positions.push(x,y,i)
      uv.push(x,y)
    }
    indices.push(a,a+1,a+2,a,a+2,a+3)
  }
  const samples=52
  for(let band=0;band<2;band++){
    for(let i=0;i<=samples;i++){
      const n=positions.length/3,t=i/samples
      for(const side of [-1,1]){
        positions.push(t,side,48+band)
        uv.push(t,side)
      }
      if(i)indices.push(n-2,n-1,n+1,n-2,n+1,n)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    side:T.DoubleSide,forceSinglePass:true,
    uniforms:{suitTime:clock,fxTones:{value:effects}},
    vertexShader:radiance+`
      attribute vec4 outfit,pulse;
      varying vec2 mark;
      varying float energy,kind,ribbon;
      varying vec3 spark;
      void main(){
        kind=outfit.y;
        ribbon=step(47.,position.z);
        if(ribbon>.5){
          float band=position.z-48.;
          float t=position.x,s=position.y,side=band*2.-1.;
          float time=suitTime+outfit.w*19.;
          float phi=time*.87+band*3.14159+t*4.18;
          float a=sin(t*3.14159265);
          vec3 center,span;
          float strength=1.;
          if(kind<1.5){
            float u=phi+sin(t*6.28+time)*.27;
            center=vec3(.376*cos(u),-.245+.453*t+.063*cos(phi*2.),.371*sin(u)+.036);
            span=vec3(.004*cos(phi),.09+.026*cos(5.*phi+time),.016*sin(phi));
            strength=.95;
          }else if(kind<2.5){
            float v=(t*6.283185+time*.47)*side;
            float radius=.429+band*.019+.009*sin(v*9.+time*2.3);
            center=vec3(cos(v)*radius,.127+sin(v)*radius,.057+.11*sin(v+time));
            span=vec3(cos(v),sin(v),0.)*mix(.059,.026,band);
            strength=(.76+.24*sin(v*4.+time*2.))*mix(1.03,.589,band);
            a=1.;
          }else if(kind<3.5){
            float f=floor(time*9.13);
            float noise=fract(sin(971.24*t+6.4*f+19.61*band)*319.37)-.5;
            float j=sin(t*6.28+time*2.16);
            center=vec3(side*(.383+.057*j+.078*noise),-.28+.625*t,.068+.142*sin(phi)+.096*noise);
            span=vec3(.038,0.,.008);
            strength=.78+.51*fract(sin(232.7*f+band)*2678.699);
          }else if(kind<4.5){
            float u=phi+t*1.21+time*.51;
            float radius=.334+.148*t;
            center=vec3(radius*cos(u),-.128+.128*band+.144*sin(u+time*.63),radius*sin(u));
            span=vec3(.036*cos(u),.045,.031*sin(u));
            strength=.916;
          }else if(kind<5.5){
            float u=7.6*t-time*4.;
            center=vec3(side*(.366+.059*sin(u)+t*.041),-.23+t*.684,.042+.103*cos(u*.86));
            span=vec3(side*(.086-.053*t),.022,.009);
            strength=(1.-t*.31)*(.963+.197*sin(time*4.+t*7.));
          }else if(kind<6.5){
            float u=phi+time*.34;
            center=vec3(.413*cos(u),-.273+t*.584,.411*sin(u));
            span=vec3(.016*sin(u),.068,.021*cos(u));
          }else{
            float u=phi-time*.37;
            center=vec3(.396*cos(u),.232-.435*t+.064*sin(u*3.+time),.385*sin(u));
            span=vec3(.012*cos(u),.035,.014*sin(u));
            strength=.7;
          }
          vec4 point=modelViewMatrix*instanceMatrix*vec4(center+s*span,1.);
          gl_Position=projectionMatrix*point;
          mark=uv;
          spark=spectrum(kind,phi);
          energy=max(0.,a)*strength*(1.-smoothstep(8.,19.,-point.z))*(1.-pulse.z)*mix(1.,1.45,pulse.x);
          return;
        }
        float id=position.z,seed=fract(sin(id*84.648+outfit.w*6.283)*439.31);
        float age=fract(id*.618034+suitTime*(.51+.26*seed)+outfit.w);
        float drift=seed*6.283185+age*2.14;
        float side=mod(id,2.)>.4?1.:-1.;
        float power=mix(.042,.014,seed);
        vec3 origin=vec3((.249+.076*age)*side,-.231+.736*age,.19*seed+.026);
        float lengthY=1.;
        if(kind<1.5){
          origin.z=.191+.13*cos(drift);
          origin.x+=.044*sin(age*8.+seed);
          lengthY=2.4;
        }else if(kind<2.5){
          origin=vec3(.387*cos(drift+2.*age),.073+.343*sin(drift+2.*age),.175+.15*seed);
          power*=1.33;
        }else if(kind<3.5){
          origin=vec3(side*(.37+.037*cos(id*1.67+floor(suitTime*12.))),.096+.282*sin(seed*6.28),.127*seed);
          lengthY=1.9;
        }else if(kind<4.5){
          drift+=suitTime*.77;
          origin=vec3(.4*sin(drift),.409*age-.097,.347*cos(drift)+.05);
        }else if(kind<5.5){
          origin.x=side*(.312+.183*seed*age);
          origin.z=.038+.159*seed;
          origin.y=.966*age-.457;
          lengthY=2.78;
        }else if(kind<6.5){
          origin=vec3(.392*cos(drift),.552*age-.189,.372*sin(drift));
          lengthY=1.38;
        }else{
          origin=vec3(side*(.26+.195*seed)+.035*sin(drift),.486-.956*age,.147+.117*seed);
          power*=1.07;
        }
        vec4 center=modelViewMatrix*instanceMatrix*vec4(origin,1.);
        float meters=length(instanceMatrix[0].xyz);
        float opacity=clamp(1.-smoothstep(9.,24.,-center.z),0.,1.);
        center.xy+=position.xy*vec2(power,power*lengthY)*meters*mix(1.,1.176,pulse.x);
        gl_Position=projectionMatrix*center;
        mark=uv;
        spark=spectrum(kind,id*.793+age);
        energy=sin(age*3.14159265)*(.52+.45*seed)*opacity*(1.-pulse.z)*mix(1.,1.18,pulse.x);
      }
    `,
    fragmentShader:`
      uniform float suitTime;
      varying vec2 mark;
      varying float energy,kind,ribbon;
      varying vec3 spark;
      void main(){
        vec2 p=abs(mark);
        float r=length(p);
        float a=0.,flare=0.;
        if(ribbon>.5){
          float x=mark.x,y=mark.y,core=exp(-p.y*21.);
          float soft=pow(max(0.,1.-p.y),2.);
          float travel=x*23.-suitTime*4.3;
          if(kind<1.5){
            float curtain=1.-smoothstep(-.43,-.16,y);
            float rays=.66+.21*sin(travel*11.)+.13*cos(travel*39.+4.*y);
            a=(.28*soft+.41*curtain*(1.-smoothstep(-.81,-.42,y))+.31*exp(-13.*abs(y+.51)))*rays;
          }else if(kind<2.5){
            float wave=.6+.38*sin(travel*5.+sin(7.*travel)+6.*y);
            a=.84*core+soft*(.19+.45*wave);
            flare=core;
          }else if(kind<3.5){
            a=core*1.74+soft*.26+.47*exp(-28.*abs(y-.456*sin(travel)));
            flare=core;
          }else if(kind<4.5){
            float cosmic=sin(travel*.87+y*39.)*sin(travel*1.44-y*23.);
            a=soft*(.35+.15*cosmic)+.54*pow(max(0.,cosmic),13.)+.256*core;
            flare=cosmic*cosmic*.54;
          }else if(kind<5.5){
            float tongues=.48*sin(travel*.69+.55*cos(2.6*travel));
            float flame=exp(-5.6*abs(y-tongues));
            a=soft*(.41+.34*sin(travel+.73*y))+.6*flame;
            flare=flame*.59;
          }else if(kind<6.5){
            float dx=2.*fract(x*7.)-1.;
            float edge=abs(dx)+p.y;
            float facet=step(y,.46*dx);
            a=(.18+.19*facet+.41*core)*(1.-smoothstep(.66,.8,edge))+.47*exp(-23.*abs(edge-.74));
            flare=.58*step(y,.31)*facet;
          }else{
            float ice=abs(sin(travel*.7));
            a=soft*.25+core*.33+.18*exp(-17.*abs(p.y-ice*.48));
            flare=.47*core;
          }
        }else{
          float spot=pow(max(0.,1.-r),2.);
          float line=pow(max(0.,1.-min(p.x,p.y)),19.)*max(0.,1.-r);
          a=spot*1.21+line*.573;
          if(kind>2.5&&kind<3.5)a+=.51*exp(-abs(mark.x-.16*sin(7.*mark.y))*32.)*max(0.,1.-r);
          else if(kind>4.5&&kind<5.5)a+=.48*exp(-7.*r);
          else if(kind>5.5&&kind<6.5)a+=.38*(1.-smoothstep(.23,.32,p.x+p.y));
          else if(kind>6.5){
            float theta=atan(p.y,p.x+.0001);
            a+=.65*pow(abs(cos(3.*theta)),19.)*(1.-smoothstep(.38,.89,r));
            a+=.31*exp(-27.*abs(r-.41));
          }
          flare=spot;
        }
        gl_FragColor=vec4(mix(spark,vec3(1.),.57*flare),energy*a);
        #include <colorspace_fragment>
      }
    `
  })
  return [geo,material]
}

export function suitVisor(line){
  const geo=new T.BufferGeometry()
  const positions=[],uv=[],indices=[]
  for(let i=0;i<=30;i++){
    const a=1.36*(i/15-1)
    for(let j=0;j<2;j++){
      positions.push(...line(a,!j).map(v=>v*.001))
      uv.push(i/30,j)
    }
    if(i){
      const n=2*i
      indices.push(n-2,n-1,n+1,n-2,n+1,n)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute vec4 pulse;
      varying vec3 faceNormal,toEye;
      varying vec2 lens;
      varying float alpha;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        faceNormal=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        toEye=-p.xyz;
        lens=uv;
        alpha=1.-pulse.z;
      }`,
    fragmentShader:`
      varying vec3 faceNormal,toEye;
      varying vec2 lens;
      varying float alpha;
      void main(){
        vec3 N=normalize(faceNormal),V=normalize(toEye);
        float grazing=pow(1.-clamp(abs(dot(V,N)),0.,1.),2.2);
        vec3 direction=reflect(-V,N);
        float sky=smoothstep(-.12,.06,direction.y+.25*lens.y-.22);
        float glare=pow(max(0.,dot(direction,normalize(vec3(.68,.31,.56)))),24.);
        float line=1.-smoothstep(.016,.036,abs(direction.x+.69-lens.y*.16));
        float fine=pow(abs(sin(232.*lens.x+sin(lens.y*2.))),38.);
        float edge=1.-smoothstep(.01,.027,min(lens.y,1.-lens.y));
        vec3 reflection=mix(vec3(.012,.031,.064),vec3(.312,.537,.637),sky);
        reflection+=vec3(.6,.791,.98)*(.36*glare+.28*line+.166*edge);
        gl_FragColor=vec4(reflection,alpha*min(.75,.204+.39*grazing+.42*glare+.199*line+.21*edge+.025*fine));
        #include <colorspace_fragment>
      }`
  })
  return [geo,material]
}
