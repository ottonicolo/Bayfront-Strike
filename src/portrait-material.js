import * as T from 'three'
import {maps} from './maps.js'
import {forms} from './animal-forms.js'

const eyes=[],tilt=[]
for(const f of forms){
  for(let i=0;i<2;i++){
    const mark=f.eyes[i]??[-4000,-4000,10,10,0]
    eyes.push(new T.Vector4(...mark))
    tilt.push(mark[4])
  }
}
const data=`
uniform float studioLight;
uniform float groomTime;
varying vec2 skinUV;
varying vec4 angles,weights,plume;
varying vec3 localFace;
varying vec4 mood;
`
const blink=`
vec3 wink(int index,vec2 cell,vec3 base,float phase,vec4 pixels){
  vec4 site=eyeSites[index];
  vec2 d=cell-site.xy;
  d.y-=d.x*inclines[index];
  vec2 q=d/site.zw;
  if(abs(q.x)>1.48||abs(q.y)>1.55)return base;
  float id=floor(float(index)*.5);
  float y0=id==10.?471.:site.y;
  float tile=id-(id>=10.?2.:0.);
  vec2 origin=vec2(mod(tile,5.),floor(tile*.2));
  vec2 local=clamp((cell-vec2(500.,y0))/vec2(760.,380.)+.5,.009,.991);
  vec2 uv=(origin+local)/vec2(5.,2.);
  vec3 lid=textureGrad(blinkLight,vec2(uv.x,1.-uv.y),pixels.xy,pixels.zw).rgb;
  float curve=sqrt(max(0.,1.-q.x*q.x*.70));
  float extent=mix(1.38,-.14,smoothstep(.008,.824,phase));
  float line=.17+.29*curve*curve;
  float top=line-(.94+.48*curve)*extent;
  float bottom=line+(.38+.49*curve)*extent;
  float softness=.066;
  float gap=min(q.y-top,bottom-q.y);
  float closing=1.-smoothstep(-softness,softness,gap);
  float closed=smoothstep(.639,.856,phase);
  float margin=1.-smoothstep(1.135,1.48,length(q));
  float mask=margin*mix(closing,1.,closed)*smoothstep(.008,.09,phase);
  float edge=(1.-smoothstep(.02,.092,abs(q.y-top)))*(1.-smoothstep(.74,1.16,abs(q.x)));
  lid*=1.-edge*(1.-closed)*.75;
  return mix(base,lid,mask);
}
`

export function portraitMaterial(clock){
  const material=new T.MeshStandardMaterial({metalness:0,roughness:.86})
  material.name='Fur and enamel'
  const studioLight={value:0}
  material.userData.studioLight=studioLight
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      groomTime:clock,studioLight,eyeSites:{value:eyes},inclines:{value:tilt},
      blinkLight:{get value(){return maps.eyelids||null}},
      frontLight:{get value(){return maps.muzzles||null}},
      reverseLight:{get value(){return maps.manes||null}}
    })
    shader.vertexShader=data+`
      attribute vec4 views,layers,groom,outfit,pulse;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      skinUV=uv;
      angles=views;
      weights=layers;
      plume=groom;
      localFace=position;
      float id=outfit.z-8.;
      float side=sign(position.x);
      float cadence=groomTime*(2.15+.221*mod(id,5.))+outfit.w*39.+side*.91;
      float listening=pow(max(0.,sin(cadence*.92+.82)),12.);
      float motion=groom.y*(.71+.29*studioLight);
      float droop=1.-smoothstep(.02,.31,abs(id-2.));
      transformed.x+=motion*side*(.007*sin(cadence)+.011*listening);
      transformed.z+=motion*(.006*cos(cadence)+.013*listening+.013*droop*sin(cadence*1.19));
      transformed.y+=motion*(.006*sin(cadence+.3)-.013*listening);
      if(groom.w>.72){
        float wag=sin(groomTime*5.1+outfit.w*9.);
        transformed=position+groom.y*vec3(.008*wag,.011*wag,.012*cos(groomTime*4.35));
      }
      if(pulse.w>.5&&abs(groom.w-.25)<.03)transformed*=vec3(.8,.57,.78);
      float closeEye=1.-smoothstep(.14,1.,abs(fract(groomTime*.233+outfit.w)-.53)*38.);
      transformed+=normal*layers.z*.0019*closeEye;
      mood=vec4(pulse.yz,id,closeEye);
    `)
    shader.fragmentShader=data+`
      uniform sampler2D frontLight,reverseLight,blinkLight;
      uniform vec4 eyeSites[24];
      uniform float inclines[24];
    `+blink+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if(mood.y>0.){
          float mask=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(mask<mood.y)discard;
        }
        vec3 original=texture2D(frontLight,skinUV).rgb;
        int actor=int(mood.z+.5);
        vec4 pixelSize=vec4(dFdx(skinUV),dFdy(skinUV))*vec2(.80522,5.368).xyxy;
        if(mood.w>.009&&plume.w<.05&&localFace.z<-.057){
          vec2 square=vec2(skinUV.x,1.-skinUV.y)*vec2(3.,4.);
          vec2 screen=(fract(square)*1024.-10.)/1.004;
          original=wink(actor*2,screen,original,mood.w,pixelSize);
          original=wink(actor*2+1,screen,original,mood.w,pixelSize);
        }
        vec3 sideColor=texture2D(reverseLight,angles.xy).rgb;
        vec3 backColor=texture2D(reverseLight,angles.zw).rgb;
        vec3 coat=mix(mix(original,backColor,weights.x),sideColor,weights.y);
        float nap=plume.r;
        float enamel=weights.w*(1.-mood.w*weights.z);
        float fibre=plume.b;
        float ambient=1.-.143*(1.-smoothstep(-.203,-.121,localFace.y));
        float curve=3.71*sin(29.*localFace.y+14.*localFace.x);
        float strand=dot(localFace,vec3(1193.,-217.,-271.))+curve+6.*sin(dot(localFace,vec3(73.,-14.,51.)));
        float strandWeight=1.-smoothstep(.23,2.9,fwidth(strand));
        float fuzz=sin(strand)*strandWeight;
        float silk=1.+nap*(.043*fuzz+.068*fibre);
        diffuseColor.rgb=coat*silk*ambient*(.88+.06*studioLight);
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.89,.327,enamel);')
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3(.027,-.013,.018)*nap*fuzz);
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        vec3 viewer=normalize(vViewPosition);
        float incidence=clamp(dot(normal,viewer),0.,1.);
        float halo=pow(1.-incidence,2.65);
        float sheen=pow(1.-incidence,5.);
        vec3 sun=mix(vec3(.76,.91,1.),vec3(1.,.57,.268),smoothstep(-.52,.65,normal.x));
        float top=smoothstep(-.81,.66,normal.y);
        vec3 outline=sun*(.33+.88*top)*(.12+.78*studioLight);
        vec3 pigment=sqrt(coat+.002);
        totalEmissiveRadiance+=outline*nap*((.026+.59*halo)*pigment+.24*sheen+.083*fibre);
        totalEmissiveRadiance+=coat*(.097+.068*studioLight+.125*weights.z+.31*mood.x);
        totalEmissiveRadiance+=mood.x*vec3(.34,.124,.061)*(.11+.71*halo);
        vec3 ray=reflect(-viewer,normal);
        float glint=pow(clamp(dot(ray,normalize(vec3(-.21,.49,.91))),0.,1.),145.);
        totalEmissiveRadiance+=vec3(.93,.985,1.)*enamel*(.24*glint+.031*halo);
      `)
      .replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        float lensSpecular=1.-.913*enamel;
        reflectedLight.directSpecular*=lensSpecular;
        reflectedLight.indirectSpecular*=lensSpecular;
      `)
      .replace('#include <tonemapping_fragment>',`
        #include <tonemapping_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,coat,studioLight*(.215+.26*enamel)*(1.-halo));
      `)
  }
  return material
}
