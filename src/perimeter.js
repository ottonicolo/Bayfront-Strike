import {lettering,signGroup} from './lettering.js'
import * as T from 'three'
import {environment} from './maps.js'

const exterior=environment+`
uniform sampler2D cityStone;
uniform sampler2D cityRoof;
uniform sampler2D cityCement;
uniform samplerCube cityProbe;
uniform float captured;
varying vec3 place;
float rcell(vec2 q){
  vec3 b=fract(vec3(q.xyx)*vec3(.1031,.103,.0973));
  b+=dot(b,b.yzx+33.33);
  return fract((b.x+b.y)*b.z);
}
float seam(float x,float w){
  float dx=max(.0002,fwidth(x));
  float d=abs(fract(x+.5)-.5);
  return (1.-smoothstep(w-.54*dx,w+.54*dx,d))*min(1.,2.*w/dx);
}
float panel(vec2 q,float w){
  return max(seam(q.x,w),seam(q.y,w));
}
vec3 mirrorFacade(vec3 N,vec2 q,float pink,float dark){
  vec3 V=normalize(cameraPosition-place);
  float key=rcell(floor(q));
  vec3 T=normalize(vec3(N.z,0.,-N.x)+.00001);
  vec3 R=reflect(-V,normalize(N+T*(.014*(key-.5)+.003*sin(6.28*q.x))));
  float f=pow(1.-min(1.,abs(dot(V,N))),3.);
  vec3 view=mix(vec3(.073,.083,.101),cloudLight(R),smoothstep(-.35,.18,R.y));
  if(captured>0.)view=mix(view,brushedReflection(cityProbe,R),captured*(.78-.64*smoothstep(-.15,.21,R.y)));
  vec3 dye=mix(vec3(.62,.88,1.),vec3(1.,.473,.362),pink);
  vec3 inside=mix(vec3(.015,.029,.038),vec3(.159,.044,.034),pink);
  float blind=step(.72,key)*smoothstep(.54,.63,fract(q.y))*(1.-.48*seam(q.y*26.,.135));
  float division=max(seam(q.x,.014),seam(q.y,.006));
  float glow=seam(q.x-.019,.008);
  vec3 tint=(inside*(.81+.31*key)+view*dye*(.276+.42*f+.078*key)+dye*.029*blind)*dark;
  tint*=.91+.09*smoothstep(.01,.26,fract(q.y));
  return mix(tint,vec3(.044,.052,.057),division)+glow*vec3(.107,.112,.118);
}
vec3 finishDistrict(vec3 lit,vec3 N){
  float h=place.y;
  float A=DISTRICT<2?.273667:.09424778;
  mat2 basis=mat2(cos(A),-sin(A),sin(A),cos(A));
  vec2 p=basis*place.xz,n=basis*N.xz;
  float s=abs(n.x)>.94?p.y:(abs(n.y)>.94?p.x:dot(p,normalize(vec2(n.y,-n.x)+.00001)));
  if(abs(dot(n,vec2(-.538,.842)))>.992)s=dot(p,vec2(.842,.538));
  if(abs(dot(n,vec2(.842,.538)))>.992)s=dot(p,vec2(-.538,.842));
  vec2 uv=vec2(s,h);
  vec2 xy=abs(N.y)>.55?p:uv;
  vec3 grain=texture2D(cityCement,xy*.56).rgb;
  vec3 rock=texture2D(cityStone,xy*.87).rgb;
  vec3 render=lit*(.62+grain*.64);
  if(abs(N.y)>.55){
    if(N.y<0.)return render*.46*(1.-.28*panel(p,.005));
    #if DISTRICT == 4
      float z=mod(p.y-43.43,16.47);
      float seamline=max(seam(p.x*1.54,.018),seam(z*.72,.007));
      vec3 zinc=render*vec3(.73,.745,.75)*(1.-.38*seamline);
      if(z>2.17&&z<4.04&&p.x<291.7&&p.x>242.){
        vec2 glass=vec2(p.x/1.23,(z-2.17)*1.07);
        return mix(vec3(.059,.126,.16),vec3(.45,.47,.48),panel(glass,.022));
      }
      return zinc;
    #else
      vec3 roof=render*(1.-.49*panel(p/1.22,.004))*.62;
      return roof*(.635+.67*texture2D(cityRoof,p*.718).rgb);
    #endif
  }
  #if DISTRICT == 0
    if(h>24.97&&h<101.84){
      vec2 q=vec2(s*2./3.,(h-25.18)/3.676);
      float rose=step(201.5,p.x+p.y);
      vec3 glass=mirrorFacade(N,q,rose,1.);
      float bevel=max(seam(q.x,.019),.29*seam(q.y,.016));
      vec3 mullion=mix(vec3(.242,.272,.296),vec3(.305,.157,.13),rose);
      return mix(glass,mullion*lit,bevel*.8);
    }
    return render*(.31-.08*panel(uv/.55,.007));
  #elif DISTRICT == 1
    vec3 stone=lit*rock*(.64-.27*panel(uv/.61,.008));
    vec2 stair=mat2(-.9606,.278,-.278,-.9606)*(place.xz-vec2(-127.6073,204.0701));
    if(stair.x>-.05&&stair.x<9.3&&stair.y>-.55&&stair.y<.043&&h<12.59){
      float joint=seam(stair.x/.982,.005);
      return (lit*vec3(.092,.109,.115)+mirrorFacade(N,vec2(stair.x*.063,h*.04),0.,.17)*.093)*(1.-joint*.53);
    }
    vec2 sq=vec2(s/1.36,(h-5.3)/5.22);
    if(h<17.65&&fract(sq.y)>.14&&fract(s*.096)>.255){
      vec3 glass=mirrorFacade(N,sq,0.,.61);
      float brass=max(seam(sq.x,.029),seam(sq.y-.14,.011));
      brass=max(brass,.64*seam(sq.y*4.,.012));
      return mix(glass,vec3(.65,.414,.142)*lit,brass);
    }
    float trim=max(seam((h-18.1)/5.48,.012),seam((h-18.28)/5.48,.006));
    return mix(stone,lit*vec3(.66,.416,.156),trim);
  #elif DISTRICT == 2
    vec2 q=vec2(s/1.68,(h-24.32)/3.046);
    vec3 concrete=render*vec3(.674,.631,.598)*(1.-.27*panel(uv/vec2(1.2,.42),.004));
    float level=fract(q.y);
    if(h>43.28&&h<49.32){
      vec3 glass=mirrorFacade(N,vec2(s/2.04,h/3.05),0.,.83);
      return mix(glass,lit*.42,max(seam(s/2.04,.014),seam(h/3.05,.014)));
    }
    if(h>49.32)return concrete;
    if(h<24.32)return mirrorFacade(N,q,0.,.49);
    if(p.x<181.&&p.y>100.1&&p.y<109.8&&h<41.)return concrete*.79;
    float band=1.-.49*seam(q.y-.19,.022)-.29*seam(q.y-.29,.011);
    if(level<.44||level>.937)return concrete*band;
    vec3 dark=mirrorFacade(N,q,0.,.33);
    float pier=seam(s/5.95,.021);
    return mix(dark,concrete*.46,pier);
  #elif DISTRICT == 3
    vec2 q=vec2(s/7.41,(h-21.85)/4.023);
    vec3 stone=render*vec3(.706,.589,.559)*(1.-.29*panel(uv/.68,.005));
    if(h>30.){
      float vent=seam(h*8.,.15);
      return render*(.31-.18*vent);
    }
    if(h<29.13&&fract(q.y)>.14&&fract(q.y)<.79&&fract(q.x)>.22&&fract(q.x)<.918){
      vec3 glass=mirrorFacade(N,vec2(q.x*5.,q.y),0.,.57);
      return mix(glass,lit*.18,seam(q.x*7.,.022));
    }
    return stone;
  #elif DISTRICT == 5
    vec2 q=vec2((s-43.04)/1.64,(h-9.86)/3.24);
    vec3 doors=mirrorFacade(N,q,0.,.69);
    float stripe=seam(q.y-.311,.011)+.68*seam(q.y-.288,.004);
    return mix(doors,vec3(.66,.49,.18),stripe);
  #else
    vec2 q=vec2(s/1.826,(h-13.58)/2.936);
    vec3 front=mirrorFacade(N,q,0.,.58);
    float frame=max(seam(q.x,.024),seam(q.y,.028));
    if(h>18.32&&h<19.08)return render*.35;
    if(h<14.05)return render*.24;
    return mix(front,render*.31,frame);
  #endif
}
`
function facing(material,kind,maps,probe,active){
  material.customProgramCacheKey=()=>'perimeter-'+kind
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{cityProbe:probe,captured:active,skyMap:{value:maps.sky},cityStone:{value:maps.stone},cityCement:{value:maps.concrete},cityRoof:{value:maps.roof}})
    shader.vertexShader='varying vec3 place;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n place=(modelMatrix*vec4(position,1.)).xyz;')
    shader.fragmentShader='#define DISTRICT '+kind+'\n'+exterior+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=vec3(1.);')
      .replace('#include <opaque_fragment>','outgoingLight=finishDistrict(outgoingLight,inverseTransformDirection(normal,viewMatrix));\n#include <opaque_fragment>')
  }
}

const rotor=-.09424778
const ivory=0xeee9dc,pearl=0xc4c3bc,zinc=0xa5acae,ink=0x293941,rib=0x687880,grey=0x737673
function bundle(){
  const p=[],rgb=[],uv=[],ix=[]
  const unit=new T.BoxGeometry(),v=new T.Vector3(),tone=new T.Color()
  const pos=unit.attributes.position
  function block(x,y,z,w,h,d,col,angle=0){
    const start=p.length/3
    tone.set(col)
    const cos=Math.cos(angle),sin=Math.sin(angle)
    for(let j=0;j<pos.count;j++){
      v.fromBufferAttribute(pos,j)
      const dx=v.x*w,dz=v.z*d
      p.push(x+cos*dx+sin*dz,y+v.y*h,z-sin*dx+cos*dz)
      rgb.push(tone.r,tone.g,tone.b)
      const i=Math.floor(j/8)
      uv.push(i===0?dz:dx,i===1?dz:v.y*h)
    }
    for(const idx of unit.index.array)ix.push(start+idx)
  }
  function mount(group,name,map){
    if(!ix.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(ix);geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,new T.MeshLambertMaterial({map:map||null,vertexColors:true}))
    mesh.name=name
    mesh.receiveShadow=mesh.castShadow=true
    group.add(mesh)
    return mesh
  }
  return {block,mount}
}
function concordia(scene){
  const root=new T.Group()
  root.rotation.y=-.273667
  const frames=bundle()
  const contour=[[-101.08,253.55],[-99.42,254.99],[-99.48,267.95],[-97.72,269.10],[-97.72,271.89],[-92.13,275.48],[-81.87,275.55],[-81.88,279.95],[-80.02,281.17],[-78.26,281.18],[-78.25,284.39],[-76.37,285.62],[-63.62,285.69],[-62.22,287.08],[-60.82,285.71],[-44.07,285.76],[-42.52,284.19],[-42.37,267.49],[-40.94,266.15],[-42.37,264.74],[-42.37,252.07],[-43.90,250.54],[-50.02,250.53],[-49.90,245.70],[-51.47,244.12],[-54.13,244.11],[-54.12,237.20],[-57.55,233.72],[-60.41,233.73],[-62.18,232.61],[-76.68,232.50],[-78.03,231.09],[-79.54,232.49],[-85.36,232.45],[-89.40,236.42],[-89.39,242.33],[-95.32,242.30],[-99.37,246.32],[-99.42,252.21]]
  for(let i=0;i<contour.length;i++){
    const [a,b]=contour[i],[x,z]=contour[(i+1)%contour.length]
    const u=x-a,v=z-b,len=Math.hypot(u,v)
    const angle=-Math.atan2(v,u)
    const alloy=(a+b+x+z)>403?0xa66e5d:0x86929a
    const h=a+b>197?61.92:68.64
    frames.block((x+a)*.5,25.16,(z+b)*.5,len+.06,.22,.24,alloy,angle)
    const n=Math.max(1,Math.round(len/1.5))
    for(let j=0;j<n;j++){
      const t=j/n
      frames.block(a+t*u-v/len*.024,25.18+h*.5,b+t*v+u/len*.024,j?.046:.089,h,.104,alloy,angle)
    }
  }
  frames.mount(root,'Concordia Plaza / mullions')
  scene.add(root)
  const gold=bundle()
  const u=.6656,v=.7463,a=-Math.atan2(v,u)
  for(const y of [19.13,19.31,22.11]){
    gold.block(-149.24,y,256.36,49.98,.086,.16,0xc2a053,a)
  }
  for(let j=0;j<13;j++){
    const d=j*3.96
    gold.block(-165.82+u*d,12.06,237.78+v*d,.142,13.93,.2,0xb99f65,a)
  }
  gold.block(-138.34,23.18,268.80,16.18,2.16,.28,0x5d5c57,a)
  gold.block(-138.47,24.24,268.92,16.2,.097,.143,0xbda474,a)
  gold.block(-138.47,22.12,268.92,16.2,.097,.143,0xbda474,a)
  gold.mount(scene,'Concordia Plaza / bronze trim')
  const legend=new T.Group()
  legend.name='Concordia Plaza · fascia'
  legend.position.set(-138.49,23.18,268.93)
  legend.rotation.y=a
  lettering(legend,'Concordia Plaza',15.31,1.328,(x,y,z)=>new T.Vector3(x+.19*y,y,z),0xecd28d,18,.092)
  scene.add(legend)
}

function station(scene,campus,maps,probe,active){
  const group=new T.Group(),shell=new T.Group()
  group.rotation.y=shell.rotation.y=rotor
  scene.add(group);campus.add(shell)
  const podium=bundle(),trim=bundle(),supports=bundle(),panes=bundle()
  const pier=podium.block,bar=trim.block,frame=panes.block
  const apron=campus.userData.districtReady
  if(!apron){
  pier(264,8.02,118.33,47.54,11.22,151.21,0x988e84)
  pier(209.25,6.09,118.33,61.99,7.47,151.21,0xaca698)
  pier(209.52,17.61,118.33,61.12,8.48,151.21,0xbcb3aa)
  }
  pier(210.9,11.57,118.33,57.72,3.65,151.11,0x475c65)
  pier(178.37,9.5,118.33,7.72,.72,151.2,0xebdaca)
  pier(178.45,13.24,118.33,7.72,.5,151.2,0xb6b9b7)
  for(const v of [43.02,193.57])pier(178.4,11.37,v,7.66,3.25,.56,0x9c9c90)
  for(let j=0;j<19;j++){
    const v=43.95+j*8.26
    if(Math.abs(v-54)>4.25){
      supports.block(175.3,6.67,v,.68,12.64,.72,0xd9d3c8)
      supports.block(175.3,12.72,v,.87,.59,1.29,0x777d7d)
    }
    if(!apron)for(const u of [179,287.95]){
      bar(u,7.06,v,.54,4.25,.42,0x827f78)
      bar(u,7.12,v+3.76,.14,2.54,7.43,0x465862)
    }
  }
  if(!apron)for(const v of [43,194]){
    for(let j=0;j<20;j++){
      const u=181.14+j*5.35
      frame(u,7.57,v,4.95,3.05,.6,0x364a54)
      bar(u,9.27,v,5.14,.37,.73,zinc)
    }
  }
  for(let i=0;i<91;i++){
    const v=43.86+1.64*i
    frame(182.03,11.51,v,.15,3.29,1.58,0x35505d)
    supports.block(181.94,11.47,v+.8,.11,3.21,.063,zinc)
    supports.block(181.9,10.81,v,.1,.115,1.63,0xccb855)
    if(!apron)bar(178.97,17.12,v,.43,4.48,1.59,ink)
    if(!apron)bar(178.61,17.12,v,.26,4.5,.09,zinc)
    if(i%2===0)bar(178.48,12.93,v,4.87,.063,.16,ivory)
    if(!apron&&i%5===0)bar(178.61,17.12,v,.57,4.65,.28,pearl)
  }
  if(!apron)for(const h of [15.3,15.68,16.06,16.44,16.82,17.2,17.58,17.96,18.34,18.72,19.1]){
    bar(178.63,h,118.32,.24,.093,150.97,rib)
  }
  if(!apron)for(const h of [14.58,19.41,21.54])bar(178.85,h,118.32,.76,.3,151.19,zinc)
  for(const u of [180.02,230.07]){
    for(let j=0;j<7;j++){
      const h=24.32+3.046*j
      bar(u,h,81.35,.43,.24,65.45,0x918e86)
      bar(u,h+.55,81.35,.41,.094,65.45,rib)
    }
    for(let j=0;j<33;j++){
      const v=48.64+j*2.041
      bar(u,46.23,v,.39,7.16,.082,rib)
      if(j%3===0)bar(u,33.71,v,.34,18.76,.146,pearl)
    }
    for(const h of [42.57,44.13,47.08,49.52,51.67])bar(u,h,81.37,.52,.117,65.58,zinc)
  }
  for(const v of [48.34,114.23]){
    for(let j=0;j<7;j++){
      const h=24.32+3.046*j
      bar(205.05,h,v,50.07,.24,.43,0x918e86)
      bar(205.05,h+.55,v,50.07,.094,.41,rib)
    }
    for(let j=0;j<25;j++)bar(180.29+2.04*j,46.23,v,.082,7.16,.39,rib)
  }
  for(const u of [183.78,226.45]){
    for(const h of [21.91,25.87,29.83])bar(u,h,155.2,.38,.305,76.86,pearl)
    for(let j=0;j<11;j++)bar(u,25.89,117.84+j*7.41,.49,8.24,.37,ivory)
  }
  for(const u of [239.66,287.33]){
    for(const h of [13.61,16.46,19.21,21.97,24.41])bar(u,h,118.34,.57,.19,151.42,zinc)
    for(let j=0;j<83;j++)bar(u,19.16,43.46+j*1.827,.323,10.81,.092,grey)
  }
  for(let j=0;j<10;j++){
    const v=43.43+j*16.47
    bar(266.8,24.56,v,54.3,.22,.24,rib)
    if(j===9)continue
    bar(266.85,27.42,v+5.73,53.95,.195,.25,ivory)
    bar(266.7,26.02,v+3.12,53.58,.18,.14,zinc)
    for(let k=0;k<10;k++)bar(241.42+5.44*k,26.19,v+3.39,.106,.131,1.63,zinc)
  }
  for(const u of [290.2,292.18]){
    for(const v of [44,192.38])supports.block(u,12.5,v,.48,23.65,.48,pearl)
  }
  for(const v of [42.58,194.13]){
    for(let j=0;j<25;j++)bar(241.01+1.83*j,19.19,v,.119,10.82,.33,zinc)
    for(const h of [14.04,16.47,18.72,22.3,24.46])bar(263.51,h,v,47.8,.23,.4,zinc)
  }
  for(const [a,b] of [[43,51.89],[57.37,193.72]]){
    for(const h of [10.03,10.49,11.02])supports.block(174.89,h,(a+b)*.5,.077,.084,b-a,zinc)
    const count=Math.ceil((b-a)/1.85)
    for(let i=0;i<=count;i++)supports.block(174.89,10.43,a+(b-a)*i/count,.08,1.15,.078,zinc)
  }
  for(const v of [51.64,53.29,54.93,56.57]){
    supports.block(181.917,10.93,v,.079,2.15,.098,pearl)
    supports.block(181.914,10.01,v-.81,.079,.202,1.53,rib)
    for(const side of [-.18,.18]){
      supports.block(181.817,10.93,v+side,.041,.65,.043,pearl)
      for(const y of [10.646,11.214])bar(181.884,y,v+side,.144,.032,.036,pearl)
    }
  }
  supports.block(181.861,12.28,53.91,.2,.97,5.84,ink)
  if(!apron)for(let i=0;i<20;i++){
    const v=43.16+7.884*i
    bar(287.9,11.35,v,.18,3.74,.42,rib)
    bar(287.82,11.29,v+3.72,.19,2.87,7.53,ink)
    for(let j=0;j<5;j++)bar(287.97,11.31,v+.52+j*1.476,.16,3.25,.084,pearl)
  }
  if(!apron)for(const y of [9.1,9.7,12.86,13.46])bar(287.91,y,118.4,.445,.23,151.3,zinc)
  podium.mount(shell,'Hung Hom / podium',maps.concrete)
  supports.mount(shell,'Hung Hom / supports')
  trim.mount(group,'Hung Hom / cladding')
  facing(panes.mount(shell,'Hung Hom / bays').material,5,maps,probe,active)
  const deck=bundle(),arch=bundle(),lights=bundle(),edge=bundle()
  deck.block(160.151,9.515,70.78,17.93,.68,5.5,0xe5d8ce)
  arch.block(160.22,12.36,70.78,17.97,.315,5.83,0xcccebd)
  for(const sign of [-1,1]){
    const z=70.78+sign*2.63
    edge.block(160.22,10.02,z,17.94,.33,.16,zinc)
    for(const h of [10.32,10.71,11.04])edge.block(160.22,h,z,17.94,.056,.068,pearl)
    for(let j=0;j<11;j++){
      const x=151.59+1.62*j
      edge.block(x,10.45,z,.078,1.23,.085,zinc)
      if(j%2===0){
        edge.block(x,11.08,z,.17,2.39,.17,zinc)
        lights.block(x,12.16,70.78+sign,1.28,.045,.123,0xffeed6)
      }
    }
    for(let j=0;j<93;j++)arch.block(151.42+j*.19,10.58,z,.025,.97,.031,rib)
    arch.block(160.15,12.37,z+.21*sign,17.98,.446,.31,0x678775)
  }
  for(let i=0;i<=28;i++)arch.block(151.45+i*.615,9.857,70.78,.009,.008,5.18,0x878684)
  for(let i=-4;i<=4;i++)arch.block(160.12,9.857,70.78+i*.577,17.65,.008,.009,0x898783)
  for(let i=0;i<6;i++){
    arch.block(160.12,9.864,70.635+i*.058,17.65,.017,.035,0xc9aa57)
  }
  for(let i=0;i<6;i++){
    arch.block(171.94,9.869,70.635+.058*i,6.02,.017,.035,0xc9aa57)
  }
  deck.mount(campus,'Hung Hom / link',maps.stone)
  edge.mount(campus,'Hung Hom / railing')
  const bulbs=lights.mount(scene,'Hung Hom / lamps')
  bulbs.material.emissive.setHex(0xfff5df)
  for(let i=0;i<16;i++){
    arch.block(151.52+i*1.1,12.196,70.78,.045,.054,5.47,0x878d8d)
  }
  arch.mount(scene,'Hung Hom / canopy')
  signboard(group,shell)
}
function signboard(parent,shell){
  const sign=new T.Group()
  sign.name='Hung Hom · station sign'
  const panel=bundle()
  panel.block(0,0,0,5.72,.894,.079,0x183047)
  panel.block(-2.766,0,.051,.179,.895,.028,0xba2640)
  panel.block(0,.446,.013,5.74,.025,.091,0x87939b)
  panel.block(0,-.446,.013,5.74,.025,.091,0x87939b)
  const plate=panel.mount(shell,'Hung Hom · enamel')
  for(const [text,x,w,h] of [['紅磡',-1.905,1.131,.518],['Hung Hom',.618,3.598,.491]]){
    lettering(sign,text,w,h,(u,v,r)=>new T.Vector3(x+u,v,.04+r),0xffffff,0,.006)
  }
  signGroup(sign)
  sign.rotation.y=-Math.PI/2
  sign.position.set(181.724,12.28,53.91)
  plate.rotation.copy(sign.rotation)
  plate.position.copy(sign.position)
  parent.add(sign)
}

export function perimeter(scene,campus,maps){
  const sectors=[[-127,23,191],[141,18,74]].map(coords=>{
    const env={value:null},active={value:0}
    return {center:new T.Vector3(...coords),env,active,resolution:768,activate(t,power=1){env.value=t;active.value=power}}
  })
  const blocks=['B364251812','B364381810','B367591824','B367551816','B368071821','B367821818','B367881829']
  const present=new Set()
  campus.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material,id=m.userData.detail||''
    const kind=blocks.findIndex(prefix=>id.startsWith(prefix))
    if(kind===-1)return
    present.add(kind)
    const probe=sectors[kind<2?0:1]
    facing(m,kind>4?6:kind,maps,probe.env,probe.active)
  })
  if(present.has(0))concordia(scene)
  if(present.has(2)&&present.has(3)&&present.has(4))station(scene,campus,maps,sectors[1].env,sectors[1].active)
  return sectors
}
