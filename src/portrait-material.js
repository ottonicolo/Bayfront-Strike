import * as T from 'three'
import {maps} from './maps.js'
import {forms} from './animal-forms.js'
import {spline} from './portrait-form.js'
import {napUniforms,napShader} from './animal-fur.js'

const smiles=[
  [711,92,16],[720,97,14],[697,101,16],[854,67,11],
  [863,103,17],[837,79,12],[835,112,9],[743,114,17],
  [665,71,12],[588,112,11],[707,103,16],[711,93,14]
].map(([y,w,h])=>new T.Vector3(y,w,h))
const eyes=[],tilt=[],earRoots=[],earFolds=[],earAxes=[]
for(const f of forms){
  const [cx,cy,mm]=f.center,s=mm*.001,bones=f.ears
  const first=bones[0],last=bones.at(-1),joint=(bones.length-1)*.48
  const dx=first[0]-last[0],dy=first[1]-last[1],span=Math.hypot(dx,dy)
  earRoots.push(new T.Vector4((500-first[0])*s,(cy-first[1])*s,first[2]*s,(cx-500)*s))
  earFolds.push(new T.Vector3((500-spline(bones,joint,0))*s,(cy-spline(bones,joint,1))*s,spline(bones,joint,2)*s))
  earAxes.push(new T.Vector2(dx/span,dy/span))
  for(let i=0;i<2;i++){
    const mark=f.eyes[i]??[-4000,-4000,10,10,0]
    eyes.push(new T.Vector4(...mark))
    tilt.push(mark[4])
  }
}
const data=`
uniform float studioLight;
uniform float groomTime;
varying vec2 skinUV,coatUV;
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
  float y0=site.y;
  vec2 origin=vec2(mod(id,6.),floor(id/6.));
  vec2 local=clamp((cell-vec2(500.,y0))/vec2(760.,380.)+.5,.009,.991);
  vec2 uv=(origin+local)/vec2(6.,2.);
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

const ears=`
  attribute vec4 views,layers,groom,outfit,pulse,earPose,expression;
  uniform vec4 earRoots[12];
  uniform vec3 earFolds[12];
  uniform vec2 earAxes[12];
  uniform vec3 smileSites[12];
  vec3 rotateFibre(vec3 v,vec3 angle){
    vec3 w=cross(angle,v);
    return v+(w+.5*cross(angle,w))/(1.+.25*dot(angle,angle));
  }
`
const animate=`
  int pet=clamp(int(outfit.z+.5)-8,0,11);
  float side=sign(position.x);
  float turn=expression.x;
  float settle=expression.y;
  float closeEye=expression.z;
  float sniff=expression.w;
  vec3 living=position;
  float cheek=abs(position.x);
  bool ear=abs(groom.w-.125)<.028;
  if(ear){
    vec4 anchor=earRoots[pet];
    vec3 root=vec3(anchor.w+anchor.x*side,anchor.yz);
    vec3 hinge=earFolds[pet];
    hinge.x=anchor.w+side*hinge.x;
    vec2 sweep=earAxes[pet];
    vec3 flex=vec3(sweep.y,-side*sweep.x,0.);
    vec3 fan=vec3(.0,-side*.39,-side*sign(sweep.y));
    vec2 state=side>0.?earPose.xz:earPose.yw;
    float freeEar=pulse.w>.5?.71:1.;
    float socket=freeEar*(.58+.42*smoothstep(.025,.535,groom.y));
    float flap=freeEar*smoothstep(.4,1.,groom.y);
    vec3 primary=socket*(flex*(.16*state.x+.047*settle)+fan*(.134*state.x+.047*settle)+vec3(0.,-.097*turn,0.));
    vec3 soft=flap*(flex*(.241*state.y+.04*settle)+fan*.164*state.y);
    living=hinge+rotateFibre(living-hinge,soft);
    living=root+rotateFibre(living-root,primary);
    objectNormal=rotateFibre(rotateFibre(objectNormal,soft),primary);
    vec2 plane=vec2(cheek,position.y);
    coatUV=vec2(dot(plane,vec2(sweep.y,-sweep.x))+.37*position.z,-dot(plane,sweep)+.23*position.z);
  }else{
    float arc=.176*atan(cheek+.00001,.008-position.z);
    float edge=smoothstep(.012,.151,arc)*(1.-smoothstep(.24,.45,arc));
    float sweep=(.56-.28*smoothstep(.001,.156,position.y))*edge;
    coatUV=vec2(arc+sweep*position.y,position.y-.22*arc+.21*position.z);
    if(groom.w<.04){
      float muzzle=(1.-groom.r)*(1.-layers.z)*smoothstep(.47,.62,layers.w);
      living.yz+=muzzle*sniff*vec2(.00184,-.00113);
    }else if(groom.w>.59){
      living.y+=groom.y*(.0035*sniff+.0026*settle);
      living.z+=groom.y*(.0034*turn*side+.00151*sniff);
    }else if(abs(groom.w-.25)<.03){
      if(pulse.w>.5)living*=vec3(.8,.57,.78);
      else living+=groom.y*vec3(-.038*turn,.009*sniff,.047*settle);
    }
  }
  coatUV=coatUV*4.27+vec2(.69*position.x,.219*outfit.w);
  living+=groom.b*vec3(-.00183*turn,.00074*sniff,.00154*settle);
  if(groom.b>.01){
    float bias=position.x*17.+position.y*9.+position.z*13.+6.28*outfit.w;
    float sway=sin(groomTime*3.9+bias);
    living+=groom.b*(.00031+.00062*abs(turn))*sway*vec3(side,.6,.49);
  }
`

export function portraitMaterial(clock){
  const material=new T.MeshStandardMaterial({metalness:0,roughness:.86})
  material.name='Fur and enamel'
  const studioLight={value:0}
  material.userData.studioLight=studioLight
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      ...napUniforms,
      smileSites:{value:smiles},earRoots:{value:earRoots},earFolds:{value:earFolds},earAxes:{value:earAxes},
      groomTime:clock,studioLight,eyeSites:{value:eyes},inclines:{value:tilt},
      blinkLight:{get value(){return maps.eyelids||null}},
      frontLight:{get value(){return maps.muzzles||null}},
      reverseLight:{get value(){return maps.manes||null}}
    })
    shader.vertexShader=data+ears+shader.vertexShader
    .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+animate)
    .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 glance=vec2(5.4*turn+2.86*(earPose.x-earPose.y),1.68*sniff-1.03*settle);
      if(layers.z>.002){
        float tick=groomTime*.731+outfit.w*4.56+float(pet)*.2786;
        float watch=smoothstep(.037,.097,fract(tick))-smoothstep(.575,.68,fract(tick));
        vec2 aim=vec2(3.17,-1.88)*sin(vec2(3.1395,1.716)*floor(tick)+float(pet));
        glance+=watch*aim;
      }
      skinUV=uv+glance*layers.z*(1.-closeEye)/vec2(3072.,4096.);
      if(groom.w<.04&&position.z<-.082&&abs(position.x)<.092){
        vec2 cell=(fract(vec2(uv.x,1.-uv.y)*vec2(3.,4.))*1024.-10.)/1.004;
        vec3 lip=smileSites[pet];
        float coast=abs(cell.x-500.)/lip.y;
        float strength=.739+.118*sniff+.13*closeEye+.125*sin(groomTime*1.66+outfit.w*9.);
        float curl=smoothstep(.05,1.08,coast)*(1.-smoothstep(1.15,1.78,coast));
        float area=1.-smoothstep(.24,.87,abs(cell.y-lip.x)/lip.y);
        float curve=area*curl*strength;
        skinUV.y-=curve*lip.z/4096.;
        living.y+=curve*.00088;
        living.z-=area*curve*.00062;
      }
      angles=views;
      weights=layers;
      plume=groom;
      localFace=position;
      transformed=living+normal*layers.z*.0019*closeEye;
      mood=vec4(pulse.yz,float(pet),closeEye);
    `)
    shader.fragmentShader=data+`
      uniform sampler2D frontLight,reverseLight,blinkLight;
      uniform vec4 eyeSites[24];
      uniform float inclines[24];
    `+blink+napShader+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        if(mood.y>0.){
          float mask=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(mask<mood.y)discard;
        }
        vec3 original=texture2D(frontLight,skinUV).rgb;
        int actor=int(mood.z+.5);
        vec4 pixelSize=vec4(dFdx(skinUV),dFdy(skinUV))*vec2(.671,5.368).xyxy;
        if(mood.w>.009&&plume.w<.05&&localFace.z<-.057){
          vec2 square=vec2(skinUV.x,1.-skinUV.y)*vec2(3.,4.);
          vec2 screen=(fract(square)*1024.-10.)/1.004;
          original=wink(actor*2,screen,original,mood.w,pixelSize);
          original=wink(actor*2+1,screen,original,mood.w,pixelSize);
        }
        vec3 sideColor=texture2D(reverseLight,angles.xy).rgb;
        vec3 backColor=texture2D(reverseLight,angles.zw).rgb;
        vec3 coat=mix(mix(original,backColor,weights.x),sideColor,weights.y);
        if(plume.w>.59)coat=mix(coat,vec3(.976,.869,.756),.891);
        float nap=plume.r;
        float enamel=weights.w*(1.-mood.w*weights.z);
        float fibre=plume.b;
        float ambient=1.-.143*(1.-smoothstep(-.203,-.121,localFace.y));
        vec2 footprint=max(vec2(.00032),vec2(length(dFdx(localFace)),length(dFdy(localFace))));
        float nearby=1.-smoothstep(.0016,.0065,max(footprint.x,footprint.y));
        float fuzz=coatGrain(coatUV,nearby*nap);
        float silk=1.+.234*fuzz+.101*fibre;
        diffuseColor.rgb=coat*silk*ambient*(.88+.06*studioLight);
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.89,.327,enamel);')
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec2 slope=.000154*vec2(dFdx(fuzz),dFdy(fuzz))/footprint;
        vec3 fibreBump=vec3(clamp(slope,vec2(-.125),vec2(.125)),0.)*nearby*nap;
        normal=normalize(normal-fibreBump+normal*dot(fibreBump,normal));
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
        if(weights.z>.015&&enamel>.01&&nearby>.03){
          vec2 pixels=(fract(vec2(skinUV.x,1.-skinUV.y)*vec2(3.,4.))*1024.-10.)/1.004;
          vec4 mark=eyeSites[actor*2+int(pixels.x>500.)];
          vec2 iris=(pixels-mark.xy)/mark.zw;
          float openLid=enamel*weights.z*nearby*(1.-smoothstep(.37,.8,mood.w));
          vec2 lens=iris+viewer.xy*.097;
          float shadow=smoothstep(.03,.245,length(coat));
          float pool=(1.-smoothstep(.46,.89,length(lens)))*smoothstep(-.12,.467,lens.y);
          vec3 pigment=coat/max(.059,max(coat.r,max(coat.g,coat.b)));
          vec3 tint=vec3(.071,.108,.169)*(1.-shadow);
          float flicker=sin(groomTime*1.46+float(actor)*.912);
          vec2 spot=(lens-vec2(-.245+.048*flicker,-.29))*vec2(1.4,1.);
          float sparkle=1.-smoothstep(.026,.081,length(spot));
          float glimmer=pow(max(0.,1.-length(spot)*1.33),7.);
          totalEmissiveRadiance+=openLid*(.202*pool*pigment+tint*.21+(.576*sparkle+.257*glimmer)*vec3(.921,.979,1.));
        }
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
