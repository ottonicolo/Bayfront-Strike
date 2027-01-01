import {microfacet,chiselled,aged} from './microfacet.js'
export const noiseGLSL=`
float hash2(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float valueNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);
}
`
const common=`
varying vec3 surfacePoint;
varying vec3 surfaceNormal;
uniform sampler2D redBrick;
uniform sampler2D quartz,drainage;
uniform sampler2D cement;
uniform sampler2D turf;
uniform sampler2D blacktop;
uniform sampler2D chips;
uniform sampler2D membrane;
uniform vec2 drum;
const mat2 school=mat2(.96363,-.26724,.26724,.96363);
const mat2 quarterTurn=mat2(.70710678,-.70710678,.70710678,.70710678);
vec2 joint(vec2 xy,vec2 radius,vec2 width){
  vec2 edge=.5-abs(fract(xy)-.5);
  return 1.-smoothstep(radius-width,radius+width,edge);
}
float edgeWeight(vec2 xy,vec2 radius,vec2 w){
  vec2 edge=joint(xy,radius,w);
  return max(edge.x,edge.y)*(1.-smoothstep(.2,.6,max(w.x,w.y)));
}
vec3 granite(vec2 p,bool red){
  vec2 xy=p/(red?vec2(.225,.1125):vec2(.6,.45));
  vec2 w=max(.6*fwidth(xy),vec2(.0001));
  if(red)xy.x+=.5*mod(floor(xy.y),2.);
  vec2 band=red?vec2(.017,.03):vec2(.004,.005);
  float gap=edgeWeight(xy,band,w);
  vec2 bevel=joint(xy,band*2.1,w)-joint(xy,band,w);
  float rim=dot(bevel*sign(fract(xy)-.5),vec2(.11,.19));
  float amount=1.-smoothstep(.04,.22,max(w.x,w.y));
  float var=(hash2(floor(xy))-.5)*amount;
  float layer=texture2D(chips,p*4.58).r-.267;
  vec3 rock=texture2D(quartz,p*1.95).rgb;
  vec3 dust=texture2D(cement,p*.42).rgb;
  float stain=valueNoise(p*.31);
  vec3 col=(red?vec3(.74,.33,.245):vec3(.84,.88,.91))*rock;
  col*=.68+dust*.48+.19*stain;
  float course=.84*rim-gap*.92;
  col*=1.+var*(red?.4:.191)+rim*amount+layer*.41;
  patinaDepth=amount*(.00266*course+.00048*layer+.0003*rock.g);
  patinaGloss=.756-.08*var-layer*.267+.123*gap;
  return mix(col,vec3(.085,.078,.064),gap*.84);
}
vec3 plaza(vec2 p,float y) {
  if(p.x> -30.7&&p.x<18.2&&p.y>31.8&&p.y<107.95){
    vec2 xy=p/vec2(.31,.62);
    vec2 w=max(fwidth(xy)*.64,vec2(.0001));
    float seam=edgeWeight(xy,vec2(.007,.0035),w);
    float amount=1.-smoothstep(.05,.39,max(w.x,w.y));
    vec2 toe=joint(xy,vec2(.014,.007),w)-joint(xy,vec2(.007,.0035),w);
    float roll=dot(toe*sign(fract(xy)-.5),vec2(.12,.2))*amount;
    float l=hash2(floor(xy));
    vec2 tri=fract(xy);
    float cut=mod(floor(xy.x)+floor(xy.y),2.)<1.?tri.x:1.-tri.x;
    float stone=l<.115&&tri.y>cut?.54:l>.937&&tri.y>1.-cut?.68:1.;
    if(abs(p.x+26.51)<.061||abs(p.x-13.72)<.052||abs(p.y-102.21)<.057||abs(p.y-39.94)<.056){
      float bar=mod((abs(p.x+26.51)<.061||abs(p.x-13.72)<.052)?p.y:p.x,.034);
      return vec3(bar>.007?.089:.026);
    }
    vec3 finish=texture2D(quartz,p*1.6).rgb;
    float grain=texture2D(chips,p*4.11).g-.23;
    patinaDepth=amount*(.00084*grain+.00038*finish.g-.00318*seam+.00152*roll);
    patinaGloss=.714-.09*l+.177*seam-.283*grain;
    return finish*vec3(.98,1.0,1.035)*(.83+l*.182+grain*.43+roll)*(1.-seam*.71)*stone;
  }
  vec2 q=p;
  bool diagonal=(p.x< -42.&&p.x> -85.&&p.y>119.&&p.y<163.)||
    (p.x> -48.&&p.x<31.&&p.y> -118.&&p.y<18.)||
    (p.x>19.&&p.x<82.&&p.y< -70.&&p.y> -116.);
  if(diagonal)q=quarterTurn*p;
  float grid=diagonal?3.12:4.8;
  vec2 seam=abs(fract(q/grid+.5)-.5)*grid;
  float line=min(seam.x,seam.y);
  float curb=diagonal?.146:.085;
  bool stripe=line<curb;
  vec3 tile=granite(q,stripe&&diagonal);
  if(stripe&&!diagonal)tile*=vec3(.58,.6,.64);
  if(line>curb&&line<curb+.014)tile*=.56;
  if(p.y>30.&&p.y<109.&&p.x> -31.&&p.x<20.)tile=granite(p,false);
  return tile;
}
vec3 road(vec2 p,vec3 base,float d){
  float asphalt=texture2D(blacktop,p*1.43).g;
  float variation=texture2D(cement,p*.22).g;
  float aggregateFade=1.-smoothstep(.004,.049,length(fwidth(p)));
  vec3 tarmac=vec3(.93,.95,.99)*(.029+asphalt*.72+variation*.094);
  float greenery=surfacePoint.x>61.&&surfacePoint.x<181.?0.:.48*smoothstep(.013,.09,min(base.g-base.r*1.04,base.g-base.b*1.15));
  float paint=.38*smoothstep(.21,.62,min(base.r,base.g));
  vec3 grass=texture2D(turf,p*.78).rgb*(.73+valueNoise(p*.54)*.3);
  float grit=texture2D(chips,p*6.04).r-.267;
  tarmac*=1.+aggregateFade*.49*grit;
  vec3 stone=mix(tarmac,granite(p,false),.69*paint);
  stone=mix(stone,grass,greenery);
  patinaDepth=mix(aggregateFade*(.00152*asphalt+.00063*grit),patinaDepth,.69*paint);
  patinaGloss=.865-aggregateFade*.173*asphalt;
  return stone;
}
vec3 ceramic(vec2 v,bool core){
  vec3 base=claySurface(v/.9,surfacePoint.y,redBrick,chips,cement,drainage);
  return base*(core?vec3(.725,.657,.742):vec3(1.,.976,.91));
}
vec3 ceiling(vec2 p){
  vec2 t=p/.945;
  vec2 v=abs(fract(t)-.5);
  float edge=max(v.x,v.y);
  float w=max(fwidth(edge)*.66,.001);
  float join=1.-smoothstep(.427-w,.47+w,edge);
  float occlusion=smoothstep(.23,.46,edge)*join;
  float lip=smoothstep(.4-w,.445+w,edge)-smoothstep(.455-w,.48+w,edge);
  vec3 plaster=texture2D(cement,p*1.12).rgb;
  patinaDepth=-.012*occlusion-.003*lip;
  patinaGloss=.79+plaster.g*.15;
  return (vec3(.535,.53,.492)+plaster*.27)*(1.-.4*occlusion-.18*lip-.3*smoothstep(.494-w,.5+w,edge));
}
vec3 roof(vec2 p,vec3 base,float d){
  vec2 tile=p/1.2;
  vec2 footprint=max(fwidth(tile),vec2(.0001));
  float seam=edgeWeight(tile,vec2(.004),footprint);
  float closeCut=1.-smoothstep(.009,.054,max(footprint.x,footprint.y));
  vec2 margins=.5-abs(fract(tile)-.5);
  vec2 cladding=abs(fract(tile/vec2(4.,3.)+.5)-.5);
  float jointLine=1.-smoothstep(.0009,.0027+footprint.x*.29,min(cladding.x,cladding.y));
  float edgeRoll=(1.-smoothstep(.004,.011,min(margins.x,margins.y)))*(1.-seam);
  vec3 concrete=texture2D(membrane,p*.73).rgb*vec3(.57,.647,.641);
  patinaDepth=.00131*concrete.g-.0026*seam-.002*jointLine*closeCut;
  patinaGloss=.847-.129*concrete.g;
  vec3 dampArea=texture2D(cement,p*.087).rgb;
  concrete*=.67+.45*dampArea+.183*valueNoise(p*.187);
  concrete*=.96+.23*(hash2(floor(tile))-.5)-.43*seam+closeCut*(.091*edgeRoll-.29*jointLine);
  return concrete;
}
vec2 planeUV(vec2 p,vec2 n,float y){
  vec2 axis=abs(n.x)>.987?vec2(0.,1.):abs(n.y)>.987?vec2(1.,0.):normalize(vec2(n.y,-n.x)+vec2(.0001));
  return vec2(dot(p,axis),y);
}
`
export const centers={
  '364311819':[-81.19,186.36],'364581832':[-90.15,59.58],
  '364431826':[-90.03,113.53],'364781819':[-35.9,167.41],
  '364121822':[-108.79,158.98],'364931824':[-36.07,113.43],
  '365471823':[17.95,113.37],'365071830':[-36.22,59.60],
  '365311818':[18.03,167.32],'366051839':[29.61,-60.76],
  '366181845':[29.56,-114.76],'366441833':[83.9,-6.81],
  '366581838':[83.74,-60.83],'366681843':[83.56,-114.87],
  '366851849':[83.47,-168.95]
}
const variant={
  terrain:'return road(p,base,d);',
  infrastructure:`
    if(n.y>.62)return road(p,base,d);
    if(n.y<-.62)return texture2D(cement,p*.7).rgb*.73;
    vec2 uv=planeUV(p,s,y);
    float div=edgeWeight(uv/vec2(2.8,.65),vec2(.002,.005),max(fwidth(uv)*.6,vec2(.001)));
    return texture2D(cement,uv*.95).rgb*(.76-.3*div);
  `,
  platform:`
    if(n.y>.66){
      if(y>16.7)return roof(p,base,d);
      if(y<7.)return road(p,base,d);
      return plaza(p,y);
    }
    if(n.y<-.68)return ceiling(p);
    vec2 uv=planeUV(p,s,y);
    return ceramic(uv,false);
  `,
  tower:`
    if(n.y>.7)return roof(p,base,d);
    if(n.y<-.7)return ceiling(p);
    vec2 q=p-drum;
    float a=atan(q.y,q.x);
    vec2 curve=vec2(a*(42.*.9/6.2831853),y);
    vec3 col=ceramic(curve,true);
    float attr=smoothstep(.0,.012,abs(fract((a+.015)*2.54648)-.5));
    return col*(.8+.2*attr);
  `,
  building:`
    if(n.y>.66)return y<13.8?plaza(p,y):roof(p,base,d);
    if(n.y<-.62)return ceiling(p);
    vec2 uv=planeUV(p,s,y);
    vec3 wall=ceramic(uv,false);
    return wall*(.95+.20*texture2D(cement,uv*.102).r);
  `,
}
export function detail(material,id,maps){
  const center=centers[id.slice(1,10)]
  const type=id[0]==='T'?'terrain':id[0]==='I'?'infrastructure':id.startsWith('B36556')?'platform':center?'tower':
    'building'
  material.onBeforeCompile=shader=>{
    for(const [key,value] of Object.entries({redBrick:maps.brick,drainage:maps.runoff||maps.concrete,quartz:maps.stone,cement:maps.concrete,turf:maps.lawn,blacktop:maps.asphalt,chips:maps.aggregate,membrane:maps.roof,drum:center||[0,0]})){
      shader.uniforms[key]={value}
    }
    shader.vertexShader='varying vec3 surfacePoint; varying vec3 surfaceNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      surfacePoint=(modelMatrix*vec4(position,1.)).xyz;
      surfaceNormal=normalize(mat3(modelMatrix)*normal);
    `)
    shader.fragmentShader=noiseGLSL+microfacet+common+`
    vec3 finishCampus(vec3 base){
      vec3 n=surfaceNormal;
      vec2 p=school*surfacePoint.xz;
      vec2 s=school*n.xz;
      float y=surfacePoint.y;
      float d=distance(cameraPosition,surfacePoint);
      ${variant[type]}
    }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb=finishCampus(diffuseColor.rgb);
    `)
    if(type!=='infrastructure')shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',chiselled).replace('#include <roughnessmap_fragment>',aged)
  }
  material.customProgramCacheKey=()=> 'campus-finish-'+type
}
