import * as T from 'three'
import {Batch,Bay,satin,masonry} from './fabric.js'
import {lettering,signGroup} from './lettering.js'

const V=(x,y,z)=>new T.Vector3(x,y,z)
const split=[436.586,10.668,-124.141],halls=[635.64,10.668,-16.859]
const deck=[
  [355.069,9.713,-1.574],[379.719,10.194,-43.214],[407.138,10.668,-82.233],split
]
const peninsula=[split,[445.835,10.616,-117.706],[455.741,10.56,-110.815],[457.924,10.543,-107.64],
  [466.722,10.501,-109.293],[484.912,10.417,-109.558],[503.255,10.332,-107.59],
  [514.744,10.356,-104.928],[523.872,10.376,-101.157],[537.895,10.409,-93.617],
  [563.824,10.474,-75.228],[589.756,10.545,-51.626],[592.272,10.552,-49.336],
  [625.7,10.64,-21.36],[628.467,10.649,-22.401],halls]
const landing=[652.996,10.668,-3.446]
const streetStair=[[636.94,4.139,-10.814],[649.128,10.668,-1.565]]
const pavement=[streetStair[0],[633.178,4.071,-11.476],[619.381,4.157,-21.947],[607.484,3.924,-31.388],
  [602.294,3.804,-25.985],[589.528,3.92,-16.261],[575.77,4.194,-9.845],[569.52,4.416,-6.118],
  [538.221,4.323,12.551],[537.383,4.49,17.129],[534.119,4.253,19.02],[529.073,4.238,21.944],
  [532.536,4.293,28.003],[525.357,3.984,32.031],[521.414,4.045,34.244],[519.009,4.051,30.066],
  [517.505,4.1,35.471]]
const vestibule=[[632.08,10.368,-12.28],[631.4,9.76,-11.407],[628.4,9.76,-7.54],[627.85,9.33,-6.82]]
const gallery=[vestibule[3],[625.728,9.33,-5.371],[624.33,9.33,-7.407],[621.175,9.33,-9.251],
  [617.609,9.33,-9.88],[609.689,9.33,-4.606],[609.349,9.53,-4.379],[559.87,9.53,28.57],
  [559.564,9.33,28.774],[552.057,10.045,33.773],[549.727,10.267,35.324]]
const link=[gallery.at(-1),[532.546,10.267,45.515],[525.495,10.267,49.697],[523.65,10.11,50.175]]
const trunk=[...deck,...peninsula.slice(1)]
export const hhbRoute=[...trunk,...vestibule,...gallery.slice(1),...link.slice(1)]
export const hhbStreetRoute=[...trunk,landing,[650.734,10.668,-.39],streetStair[1],...pavement]

const green=0x729c9a,light=0xdde2d9,chrome=0xb6c4c6,coal=0x35434a,red=0x9c2a32
const length=(a,b)=>Math.hypot(b[0]-a[0],b[2]-a[2])
const frame=(a,b)=>{
  const n=length(a,b)
  return [(b[0]-a[0])/n,(b[2]-a[2])/n]
}
function joint(track,k){
  const a=frame(track[Math.max(0,k-1)],track[Math.max(1,k)])
  const b=frame(track[Math.min(k,track.length-2)],track[Math.min(k+1,track.length-1)])
  const den=1+a[0]*b[0]+a[1]*b[1]
  return [-(a[1]+b[1])/den,(a[0]+b[0])/den]
}
const loose=new Set(['metal','lamp','marks','leaf','trim'])
function surface(maps){
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:maps.aggregate||null,roughness:.84})
  mat.customProgramCacheKey=()=> 'hhb-tiles'
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec2 tile=vMapUv*vec2(2.0,2.0);
        vec2 aa=max(vec2(.0003),fwidth(tile));
        vec2 gap=.5-abs(fract(tile)-.5);
        float seam=1.-min(smoothstep(.004,.008+aa.x,gap.x),smoothstep(.004,.008+aa.y,gap.y));
        float grain=texture2D(map,vMapUv*.59).r;
        float change=fract(sin(dot(floor(tile),vec2(13.143,75.412)))*492.71);
        float mask=1.-smoothstep(.2,.6,max(aa.x,aa.y));
        diffuseColor.rgb*=.84+.48*grain+(.067*change-.39*seam)*mask;
      #endif
    `)
  }
  return mat
}
const hallShade={2:5,3:6,4:7,6:8}
const shelterFloor=`
  float edge=max(0.,span-abs(v));
  float ambient=.35+.44*smoothstep(.0,span*.91,abs(v));
  float shadow=1.;
  if(kind<4.){
    if(kind==2.)ambient=.382;
    if(kind==3.)ambient=.39+.46*smoothstep(.0,span,-v);
    if(kind==0.&&v>0.)edge=span;
    vec2 pier=max(abs(vec2(d,edge-.164))-.114,0.);
    shadow-=.63*exp2(-18.*dot(pier,pier))+.23*exp2(-2.3*dot(pier,pier));
    float bar=max(0.,edge-.18);
    shadow*=1.-.26*exp2(-2.9*bar-.84*d*d);
  }else{
    ambient=.385;
    if(kind==5.){
      float pier=max(length(vec2(u-1.06,v-1.16))-.45,0.);
      shadow-=.66*exp2(-9.*pier*pier);
      shadow*=1.-.51*bayContact(vec2(u-1.85,v+1.36),vec2(1.52,.235));
    }
    if(kind==6.)shadow-=.59*bayContact(vec2(u-1.59,v-1.39),vec2(1.03,.23));
    if(kind==7.){
      shadow-=.64*bayContact(vec2(u-1.43,abs(v)-1.12),vec2(.72,.056));
      shadow*=1.-.62*bayContact(vec2(u-3.69,v-1.39),vec2(1.26,.37));
    }
    if(kind==8.&&v<0.)edge=length(vec2(edge,max(0.,min(u-13.,44.45-u))));
    if(kind==9.){
      edge=max(0.,min(min(u-13.,44.45-u),v+13.89));
      float row=step(6.47,-v);
      vec2 table=vec2(mod(u-16.02-.59*row+2.935,5.87)-2.935,v+4.46+4.02*row);
      vec2 footprint=table*vec2(.58,1.32);
      shadow-=.44*exp2(-1.3*dot(footprint,footprint));
      shadow*=1.-.54*bayContact(abs(table)-vec2(.954,0.),vec2(.05));
      shadow*=1.-.48*bayContact(table-sign(table.y)*vec2(.49,1.041),vec2(.2));
      shadow*=1.-.55*bayContact(vec2(u-24.15,v+12.38),vec2(11.5,.49));
    }
  }
  shadow*=1.-.19*exp2(-1.84*edge)-.37*exp2(-10.*max(0.,edge-.09));
  float light=.121*exp2(-1.35*(tube*tube+v*v));
  diffuseColor.rgb*=shadow*(ambient*vec3(.97,.99,1.)+light*vec3(1.,.94,.83));
`
const shelterShell=`
  vec2 panel=vec2(u,v)/vec2(1.2,.6);
  vec2 aa=max(vec2(.0005),fwidth(panel));
  vec2 seam=smoothstep(vec2(.001),aa+.006,.5-abs(fract(panel)-.5));
  float edge=span<0.?min(v,-span-v):max(0.,span-abs(v));
  float rib=max(0.,d-.063);
  float shade=1.-.35*exp2(-7.*edge)-.14*exp2(-2.1*edge);
  if(span>0.){
    shade*=1.-.28*(1.-min(seam.x,seam.y))*(1.-smoothstep(.09,.35,max(aa.x,aa.y)));
    shade*=1.-.28*exp2(-11.*rib);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.25,.6,.15))),.51);
    diffuseColor.rgb+=vec3(.225,.204,.159)*exp2(-2.3*abs(v)-2.7*tube*tube);
  }else{
    shade*=.79-.34*exp2(-7.*rib);
  }
  diffuseColor.rgb*=shade;
`
function shelter(mesh,band,floor){
  const mat=mesh.material,old=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  const data=new Float32Array(mesh.geometry.attributes.position.count*4)
  data.set(band)
  mesh.geometry.setAttribute('shelter',new T.BufferAttribute(data,4))
  mat.customProgramCacheKey=()=>key+(floor?'-bridge-floor':'-bridge-shell')
  mat.onBeforeCompile=function(shader,renderer){
    old.call(this,shader,renderer)
    shader.vertexShader='attribute vec4 shelter; varying vec4 vShelter;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vShelter=shelter;')
    shader.fragmentShader=`
      varying vec4 vShelter;
      float bayContact(vec2 p,vec2 extent){
        vec2 gap=max(abs(p)-extent,0.);
        return exp2(-13.*dot(gap,gap));
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(vShelter.w>.01){
        float u=vShelter.x,v=vShelter.y,span=vShelter.z;
        float kind=floor(vShelter.w*.1);
        float pitch=vShelter.w-kind*10.;
        float d=abs(fract(u/pitch)-.5)*pitch;
        float tube=max(d-.82,0.);
        ${floor?shelterFloor:shelterShell}
      }
    `)
  }
}
function shadeFace(layer,a,b,w,v,kind,pitch,height=0){
  const band=layer.band??=[]
  const [dx,dz]=frame(a,b)
  const start=layer.p.length-12
  while(band.length<start/3*4)band.push(0)
  for(let i=start;i<layer.p.length;i+=3){
    const x=layer.p[i]-a[0],z=layer.p[i+2]-a[2],u=x*dx+z*dz
    const h=layer.p[i+1]-a[1]-(b[1]-a[1])*u/length(a,b)
    band.push(u,height?h:z*dx-x*dz,height?-height:i<start+6?w:v,kind*10+pitch)
  }
}
function build(scene,campus,maps){
  const solid=new T.Group(),detail=new T.Group()
  solid.name='Hung Hom Bay / walkable'
  detail.name='Hung Hom Bay / fittings'
  const mats={
    tile:surface(maps),metal:satin(maps),brick:masonry({brick:null,...maps}),
    lamp:new T.MeshBasicMaterial({vertexColors:true}),
    glass:new T.MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.25}),
    marks:new T.MeshLambertMaterial({vertexColors:true}),
    bark:new T.MeshLambertMaterial({vertexColors:true,map:maps.bark||null}),
    leaf:new T.MeshLambertMaterial({vertexColors:true,map:maps.banyan||null,alphaTest:.43,side:T.DoubleSide}),
    trim:new T.MeshStandardMaterial({vertexColors:true,map:maps.concrete||null,roughness:.81}),
    stone:new T.MeshStandardMaterial({vertexColors:true,map:maps.stone||null,roughness:.8}),
    shell:new T.MeshStandardMaterial({vertexColors:true,map:maps.concrete||null,roughness:.82}),
    rail:new T.MeshStandardMaterial({vertexColors:true,metalness:.15,roughness:.45}),
    road:new T.MeshStandardMaterial({vertexColors:true,map:maps.asphalt||null,roughness:.92})
  }
  const layers={}
  const zone={layer:name=>layers[name]??=new Batch()}
  function flush(){
    for(const [name,layer] of Object.entries(layers)){
      const mat=mats[name]
      mat.side=T.DoubleSide
      if(!mat.name)mat.name='Bay / '+name
      const mesh=layer.flush(loose.has(name)?detail:solid,mat,'HHB / '+name)
      if(layer.band)shelter(mesh,layer.band,name==='tile')
    }
    signGroup(detail)
    scene.add(detail)
    campus.add(solid)
  }
  function row(a,b){
    const n=length(a,b),[dx,dz]=frame(a,b)
    const at=(u,h,v)=>V(a[0]+u*dx-v*dz,a[1]+(b[1]-a[1])*u/n+h,a[2]+u*dz+v*dx)
    return new Bay(zone,n,at)
  }
  function sign(strip,u,y,text,w,h,bg=0x23475d,reverseTurn=0){
    const q=strip.at(u,y,0),l=strip.at(u,0,1).sub(strip.at(u,0,0)),f=strip.at(u+1,0,0).sub(strip.at(u,0,0))
    f.y=0
    const anchor=(x,dy,d)=>q.clone().addScaledVector(l,x).addScaledVector(f,-d).add(V(0,dy,0))
    strip.box('metal',u,y,0,.083,h,w,bg)
    strip.box('metal',u,y+h*.5,0,.099,.036,w+.03,chrome)
    lettering(detail,text,w-.22,h*.52,(x,h,d)=>anchor(x,h,d+.048),0xfffee8,12,.007)
    if(text!=='Hung Lai Road')direction(detail,zone,strip,u,y,0,'B1',reverseTurn,-1)
  }
  return {row,zone,flush,sign,detail}
}

function along(a,b,u,h){
  const [dx,dz]=frame(a,b)
  return [a[0]+dx*u,h??a[1]+(b[1]-a[1])*u/length(a,b),a[2]+dz*u]
}

function guide(site,s,u,turn,z=0,y=2.13,label='HHB'){
  s.box('rail',u,y,z,.078,.49,1.65,0x14574f)
  for(const d of [-1,1])s.box('metal',u,y+d*.24,z,.092,.027,1.67,chrome)
  if(z===0&&y>=2.13){
    for(const v of [-.59,.59])s.box('metal',u,y+.442,v,.036,.378,.036,chrome)
  }
  direction(site.detail,site.zone,s,u,y,z,label,turn,1)
  if(z===0&&y>2)direction(site.detail,site.zone,s,u,y,z,label==='HHB'?'B1':'HHB',0,-1)
}
function direction(detail,zone,s,u,y,z,label,turn,f){
  lettering(detail,label,.94,.218,(x,h,d)=>s.at(u-f*(.052+d),y+h,z+f*(x-.215)),0xfffee9,18,.005)
  const point=(x,h)=>s.at(u-.056*f,y+(turn?h:x),z+f*(.52+(turn?turn*x:h)))
  const face=(a,b,c,d)=>zone.layer('marks').face(point(...a),point(...b),point(...c),point(...d),0xfffee9)
  face([-.165,-.032],[.1,-.032],[.1,.032],[-.165,.032])
  for(const side of [-1,1])face([.069,0],[-.031,.092*side],[.023,.146*side],[.169,0])
}
function path(site,route,style,width,opening=-1){
  const {zone,row}=site
  const wide=style==='street',hall=style==='hall',royal=style==='royal',last=style==='link'
  const roof=hall?3.52:last?3.21:royal?3.14:2.75
  const corners=route.map(([x,y,z],i)=>{
    const [dx,dz]=joint(route,i)
    return (h,w)=>V(x+w*dx,y+h,z+w*dz)
  })
  for(let i=0;i<route.length-1;i++){
    const a=route[i],b=route[i+1],s=row(a,b),L=s.length
    const w=Array.isArray(width)?width[i]:width,v=Array.isArray(width)?width[i+1]:width
    const p=corners[i],q=corners[i+1]
    const count=Math.max(1,Math.round(L/(hall?3.47:4.52))),step=L/count
    const gap=opening>=0&&(i===opening||i+1===opening)
    const kind=hall?hallShade[i]??4:gap?0:royal&&i<4?2:royal&&i<11?3:1
    const side=(mat,h,x,j,y,c)=>{
      zone.layer(mat).face(p(h,x*w),p(j,y*w),q(j,y*v),q(h,x*v),c,h===j?[0,x*w,0,y*w,L,y*v,L,x*v]:[0,h,0,j,L,j,L,h])
      if(!wide&&(mat==='tile'||mat==='shell'&&j>1))shadeFace(zone.layer(mat),a,b,w,v,kind,step,h===j?0:j)
    }
    const crossing=wide&&(i===10||i===12)
    side(crossing?'road':'tile',0,-1,0,1,crossing?0x737378:wide?0xd9c1a8:hall?0xeceade:royal?0xd8cbbe:last?0xdac4ac:0xcacdc4)
    side('shell',-.43,1,-.43,-1,0xb6bab0)
    for(const sign of [-1,1])side('shell',-.43,sign,0,sign,0xb3b8b3)
    if(crossing){
      for(let u=.56;u<L;u+=1.17)s.box('marks',u,.013,0,.57,.009,2.56,0xffda65,'T')
      continue
    }
    if(!hall&&!last){
      side('marks',.009,-.057,.009,.057,wide?0xe1b85c:0xb9934a)
      for(const sign of [-1,1])side('marks',.013,sign*.023,.013,sign*.033,wide?0xeecf88:0xd0b36e)
    }
    if(wide)continue
    side('shell',roof-.43,-1.035,roof-.43,1.035,0xdcded9)
    side('metal',roof,-1.035,roof,1.035,royal?0x93968a:green)
    const screen=royal&&i<4
    const entrance=hall&&i<4
    if(gap){
      const end=i===opening?L:0
      const z=(i===opening?v:w)*.94
      s.box('rail',end,.568,z,.077,1.105,.069,chrome)
    }
    for(const sign of [-1,1]){
      side('metal',roof-.43,1.035*sign,roof,1.035*sign,royal?0xc6b49b:0x88adb0)
      side('metal',roof-.09,1.038*sign,roof-.02,1.038*sign,0x426868)
      if(sign>0&&gap)continue
      if(hall&&i===6&&sign<0)continue
      if(entrance&&sign===1){
        side('brick',0,1,.885,1,0xf8dac5)
        side('brick',.885,1,.885,.879,0xd7b8a7)
        side('brick',.885,.879,0,.879,0xefddce)
        side('rail',.987,.945,1.064,.945,chrome)
        continue
      }
      if(hall||screen||royal&&sign>0&&i<11){
        const wall=hall?0xcfd3ce:screen?0xd4bba1:0xd9c6a4
        side(entrance?'brick':'shell',0,sign,roof-.43,sign,entrance?0xf6e0cf:hall?0xe6e6de:wall)
        side('stone',0,.989*sign,.19,.989*sign,0x6b6862)
        if(!hall||entrance)side('trim',.935,.99*sign,1.04,.99*sign,hall?0xb6815d:0xb59472)
        side('trim',roof-.57,.99*sign,roof-.47,.99*sign,0xb8aa92)
        continue
      }
      const h=royal?.67:.137
      side('stone',0,sign,h,sign,0xd1d3cf)
      side('stone',h,sign,h,sign*.943,0xc3c9c5)
      side('stone',h,sign*.943,0,sign*.943,0xbabfb7)
      for(const y of royal?[.79,1.04]:[.31,.72,1.065]){
        const z=sign*.94
        side('rail',y-.03,z,y+.03,z,chrome)
        side('rail',y+.03,z,y+.03,z-sign*.027,0xe4ebea)
        side('rail',y+.03,z-sign*.027,y-.03,z-sign*.027,0x93a6ab)
      }
    }
    for(let k=0;k<count;k++){
      const u=(k+.5)*step,half=w+(v-w)*u/L
      if(L<2.7)continue
      const h=roof-.43
      if(!hall)s.box('metal',u,h-.057,0,.125,.101,half*2,royal?0xb3b096:green)
      const overSign=style==='bridge'&&i===2&&k>=count-3||style==='public'&&(opening>=0&&i>=2&&k===0||opening<0&&L<4)
      if(entrance){
        for(const v of [-.73,.73]){
          s.post('metal',u,h-.034,v,.112,.046,0x6f695e,10)
          s.post('lamp',u,h-.065,v,.077,.016,0xffe7b2,10)
        }
      }else if(!overSign){
        s.box('metal',u,h-.121,0,1.69,.118,.218,0x899a9e)
        for(const z of [-.046,.046])s.box('lamp',u,h-.184,z,1.64,.018,.064,0xfff6ce,'DFB')
        for(const x of [-.59,.59])s.box('metal',u+x,h-.198,0,.017,.009,.197,0x92928e,'D')
      }
      if(hall){
        for(let j=-1;j<=1;j++)s.box('metal',u+step*j/3,h-.009,0,.021,.012,half*2,0x787f7e,'D')
        s.box('trim',u,h-.016,-.59,.37,.048,.33,0xb6bfb9,'D')
        for(let j=0;j<3;j++)s.box('marks',u-.088+j*.088,h-.043,-.59,.028,.011,.24,0x777c7a,'D')
      }
      for(const sign of [-1,1]){
        if(sign>0&&gap)continue
        const z=sign*(half-.164)
        s.box('metal',u,h-.034,z*.52,step,.063,.075,0x789497,'FLDB')
        if(hall){
          if(i===6&&sign>0){
            for(const t of [-.333,0,.333])s.box('trim',u+t*step,1.516,1.892,.024,3.032,.03,0x80817d,'B')
            if(k%3===2){
              s.box('rail',u,1.158,1.863,1.093,2.316,.09,0x48413d)
              s.box('rail',u,1.136,1.812,.975,2.256,.05,0xada99b)
              s.box('metal',u-.36,1.051,1.735,.154,.038,.073,0xd2c7a4,'BTD')
              s.box('rail',u,1.718,1.758,.29,.127,.033,0x947952)
              lettering(site.detail,String(109-(k-2)/3),.225,.077,(x,y,d)=>s.at(u-x,1.715+y,1.737-d),0xfffbdd,12,.004)
            }
          }
          continue
        }
        const rail=zone.layer('rail'),start=rail.colors.length
        s.box('rail',u,h*.5,z,.162,h,.165,last?red:royal?0x998568:green,'FLRB')
        for(let j=start;j<rail.colors.length;j++)rail.colors[j]*=(j-start)%12<6?.62:.91
        s.box('metal',u,.123,z,.23,.246,.24,0x7f898b)
        s.box('metal',u,.029,z,.265,.058,.27,0x3f4849,'FLRBT')
        if(!royal)for(let j=-1;j<=1;j+=2)s.box('metal',u+j*step*.25,.606,sign*half*.94,.04,.941,.04,0x82979a,'FLRB')
      }
      if(!hall&&!last&&a[1]>7&&k%5===1&&style!=='royal'&&i!==1){
        s.box('shell',u,-(a[1]-3)*.5-.55,0,1.18,a[1]-3,1.66,0xb2b5b0)
        s.box('shell',u,-.914,0,1.45,.9,half*1.56,0xc4c5bd)
      }
    }
    if(last){
      const tones=[0xdd7758,0xd59464,0xc09164,0x6e8e8f,0x50858c,0xce7260,0x954549]
      for(let j=0;j<Math.floor(L/1.1);j++)for(const sign of [-1,1]){
        s.box('rail',j*1.1+.55,1.76,sign*1.65,1.08,1.14,.051,tones[j%tones.length],'FB')
      }
    }
  }
}
function stairs(site,lower,upper,count,half,rest=0){
  const s=site.row(lower,[upper[0],lower[1],upper[2]]),d=(upper[1]-lower[1])/count
  const run=(s.length-rest)/count,mid=count/2
  for(let k=0;k<count;k++){
    const start=k*run+(k>=mid?rest:0)
    s.box('stone',start+run*.5,(k+1)*d-.235,0,run,.47,half*2,0xc9c8bc,'TFLBD')
    s.box('marks',start+.039,(k+1)*d+.004,0,.063,.008,half*2-.11,0xe0be70,'T')
    s.box('marks',start+.091,(k+1)*d+.004,0,.023,.008,half*2-.11,0x635f5c,'T')
  }
  if(rest)s.box('tile',run*mid+rest/2,mid*d-.235,0,rest,.47,half*2,0xd3cfbf)
  for(const sign of [-1,1]){
    const z=sign*(half-.063)
    for(const i of rest?[0,mid]:[0]){
      const n=rest?mid:count
      const u=i?mid*run+rest:0
      const sl=site.row(s.at(u,d*i,z).toArray(),s.at(u+n*run,(i+n)*d,z).toArray())
      for(const h of [.45,.85,1.12]){
        sl.box('rail',sl.length*.5,h,0,sl.length,.069,.069,chrome)
        if(rest&&i===0)s.box('rail',mid*run+rest*.5,mid*d+h,z,rest,.069,.069,chrome)
      }
      const posts=Math.ceil(n/4)
      for(let j=0;j<=posts;j++)sl.box('rail',sl.length*j/posts,.513,0,.073,1.209,.074,0x7a9194)
    }
  }
  if(!rest)return
  const roof=site.row(lower,upper)
  roof.box('shell',roof.length*.5,3.07,0,roof.length,.24,2*half+.31,0xbac4be)
  for(let j=0;j<=4;j++){
    const u=roof.length*j/4
    for(const sign of [-1,1])roof.box('rail',u,1.56,sign*(half-.071),.132,3.03,.126,green)
    roof.box('metal',u,2.94,0,.11,.175,2*half,green)
  }
}
function publicBranch(site){
  const [foot,top]=streetStair
  const [dx,dz]=frame(halls,landing)
  const axis=site.row(halls,landing)
  const end=(top[0]-halls[0])*dx+(top[2]-halls[2])*dz
  const side=-(top[0]-halls[0])*dz+(top[2]-halls[2])*dx
  const cut=along(halls,landing,end)
  const p=peninsula.at(-2)
  path(site,[p,along(halls,p,2.55),halls,along(halls,landing,2.55),cut],'public',[2.18,1.82,1.82,1.82,1.82],2)
  const w=side+3.64,L=axis.length-end+1.31
  axis.box('tile',end+L/2,-.215,side*.5,L,.43,w,0xbfc7bf)
  axis.box('shell',end+L/2,2.937,side*.5,L,.457,w+.12,0xb0bdb8)
  for(const sign of [-1,1]){
    const z=side*.5+sign*(w*.5-.077)
    axis.box('rail',end+L/2,.535,z,L,1.07,.146,0x8a9f98)
    axis.box('rail',end+L-.1,1.43,z,.19,2.88,.16,green)
  }
  axis.box('rail',end+L-.084,.565,side*.5,.162,1.13,w,0x8fa69f)
  guide(site,axis,end+L-.218,1,0,2.17)
  axis.box('metal',end+L-.193,2.55,0,.081,.51,.085,chrome)
  stairs(site,foot,top,40,1.82,1.5)
  path(site,pavement,'street',[1.82,1.84,2,2,1.9,1.86,1.96,1.98,1.78,1.72,1.6,1.61,1.61,1.81,1.75,1.42,1.42])
  for(const [i,turn,z,label] of [[2,-1,1.66,'Hung Lai Road'],[7,-1,-1.51,'Hung Lok Road'],[9,0,-1.43],[13,1,1.46]]){
    const s=site.row(pavement[i],pavement[i+1]),u=s.length-1.96
    s.post('rail',u,1.16,z,.065,2.32,0x6f807b,8)
    guide(site,s,u-.11,turn,z,2.12)
    if(label){
      s.box('rail',u-.107,1.647,z,.071,.32,1.77,0xf1f1ed)
      lettering(site.detail,label,1.54,.146,(x,h,d)=>s.at(u-.148-d,1.647+h,z+x),0x172330,7,.005)
    }
  }
}

function eastWing(site){
  const lobby=site.row(gallery[2],gallery[3])
  lobby.post('stone',1.208,-2.994,1.121,.469,5.614,0xbbb6ac,16)
  lobby.post('stone',1.06,1.536,1.16,.45,3.1,0xdfdacf,16)
  lobby.box('brick',1.85,.212,-1.36,3.04,.421,.47,0xf5e5d2)
  lobby.box('bark',1.85,.425,-1.36,2.931,.041,.343,0x584432,'T')
  for(let j=0;j<18;j++){
    const u=.54+.152*j
    const q=(x,h,z)=>lobby.at(u+x,h,-1.34+z)
    const h=.85+.15*Math.sin(j*1.82),w=j%2?.22:-.22
    site.zone.layer('leaf').face(q(-.4,.426,w),q(.4,.426,w),q(.38,h,-w),q(-.38,h,-w),0xc5edcb,[0,0,1,0,1,1,0,1])
  }
  const bench=site.row(gallery[3],gallery[4])
  bench.box('rail',1.59,.423,1.39,2.06,.085,.51,0x693c2d)
  bench.box('rail',1.59,.669,1.61,2.06,.537,.07,0x704432)
  for(const u of [.684,2.484]){
    bench.box('rail',u,.213,1.36,.063,.426,.44,coal)
    bench.box('rail',u,.645,1.36,.071,.068,.46,coal)
    bench.box('rail',u,.536,1.18,.043,.226,.046,coal)
  }
  for(let i=0;i<5;i++){
    bench.box('marks',1.59,.493+i*.093,1.565,1.99,.013,.029,0x442b23,'B')
    bench.box('marks',1.59,.467,1.16+i*.089,1.99,.009,.018,0x432a1e,'T')
  }
  const s=site.row(gallery[4],gallery[5])
  s.box('trim',5.19,.012,-.742,8.84,.016,1.74,0x8b2b40,'T')
  for(const i of [0,1]){
    const u=3.046+1.283*i,color=i?0x1f427a:0x9b2630
    s.box('rail',u,.963,1.392,1.235,1.926,.746,color)
    s.box('rail',u,.146,1.377,1.18,.171,.79,0x363736)
    s.box('lamp',u,1.395,1.008,1.106,.852,.03,0xcde2ed,'B')
    for(let k=0;k<3;k++){
      const h=1.053+k*.274
      s.box('metal',u,h,.97,1.16,.062,.107,chrome,'BTD')
      for(let j=0;j<8;j++){
        const x=u+.454-.13*j
        s.box('marks',x,h+.121,.97,.081,.159,.048,[0x285575,0xf3c049,0xa63c25,0x378c6b,0xe2dac3][(i+j*2+k)%5],'BLR')
        s.box('marks',x,h+.211,.968,.054,.028,.047,0x536779,'B')
      }
    }
    s.box('rail',u-.32,.686,.986,.323,.373,.111,0x343935)
    s.box('lamp',u-.32,.782,.928,.194,.068,.024,0x83dcb9,'B')
    s.box('rail',u+.085,.321,.992,.645,.207,.093,0x262c32)
    s.box('metal',u+.092,.433,.946,.669,.029,.068,chrome)
  }
}
function diningRoom(site){
  const s=site.row(gallery[6],gallery[7])
  const start=13,end=s.length-15,n=end-start
  for(const mask of ['FRLDB','T'])s.box('tile',start+n/2,-.179,-7.905,n,.358,11.99,0xe1daca,mask)
  shadeFace(site.zone.layer('tile'),gallery[6],gallery[7],1.91,1.91,9,2.414)
  s.box('shell',start+n/2,3.23,-7.9,n,.28,12.04,0x3a3836)
  s.box('shell',start+n/2,3.228,-3.28,n,.29,2.756,0xe0dccb)
  s.box('shell',start+n/2,1.527,-13.902,n,3.06,.13,0xb8ad9d)
  for(const [u,len] of [[0,start],[end,s.length-end]]){
    s.box('shell',u+len/2,1.543,-2.008,len,3.086,.196,0xe8dece)
    s.box('stone',u+len/2,.059,-1.883,len,.118,.054,0x736e65)
  }
  for(const u of [start,end]){
    s.box('shell',u,1.551,-7.967,.16,3.102,12.12,0xded1b9)
    s.box('rail',u,1.525,-2.114,.22,3.05,.364,chrome)
  }
  for(let k=0;k<13;k++){
    const x=start+.83+2.414*k
    s.box('metal',x,2.934,-8.8,.129,.234,8.98,coal)
    s.box('metal',x,3.067,-3.31,.024,.035,2.87,0x7a7a76,'D')
    if(k%2===0)s.box('lamp',x,3.024,-3.89,1.51,.034,.244,0xfffbe7,'D')
    for(const v of [-7.2,-11.28]){
      s.post('metal',x,2.822,v,.018,.53,coal,5)
      s.post('metal',x,2.509,v,.194,.196,0xbdb8a7,9,.074)
      s.post('lamp',x,2.404,v,.139,.047,0xffe6b4,8)
    }
  }
  for(const x of [start+2.48,start+8.26,start+14.04,start+19.82]){
    s.box('stone',x,.49,-12.38,5.61,.98,.982,0x726551)
    s.box('rail',x,1.018,-12.38,5.698,.093,1.153,0xada8a1)
    s.box('glass',x,1.445,-11.87,5.6,.695,.057,0x50666b)
    s.box('lamp',x,2.243,-12.84,5.54,.411,.116,0xffcf81,'F')
    for(let j=0;j<4;j++)s.box('metal',x-2.79+j*1.86,1.463,-11.826,.045,.885,.064,chrome)
  }
  for(const [i,v] of [[0,-4.46],[1,-8.48]])for(let k=0;k<5;k++){
    const x=start+3.02+k*5.87+i*.59
    const pale=(i+k)%2===0
    const table=site.row(s.at(x-1,0,v).toArray(),s.at(x+1,0,v).toArray())
    const shape=new Bay(site.zone,2,(u,y,z)=>table.at(u+1,y,z*.413))
    shape.post('rail',0,.739,0,1.88,.077,pale?0xdedcd2:0xb39360,20)
    for(const side of [-1,1]){
      table.post('rail',1+side*.954,.36,0,.051,.72,0x777673,7)
      const h=1+side*.49
      table.box('rail',h,.419,side*1.041,.422,.063,.426,0x26584c)
      table.box('rail',h,.671,side*1.226,.414,.326,.048,0x224d43)
      for(const d of [-1,1])for(const e of [-1,1]){
        const top=e===side?.725:.425
        table.box('rail',h+d*.182,top*.5,side*1.041+e*.184,.024,top,.03,coal,'FLRB')
      }
    }
  }
}

function hallsEntry(site){
  const [a,b,c,d]=vestibule
  const start=along(halls,a,1.69,halls[1]-.018)
  path(site,[start,a],'public',1.59)
  stairs(site,b,a,4,1.59)
  path(site,[b,c],'public',1.59)
  stairs(site,d,c,3,1.59)
  const entry=site.row([a[0],9.33,a[2]],d)
  entry.box('shell',entry.length*.5,3.99,0,entry.length,.67,4.77,0xa7654c)
  entry.box('brick',entry.length*.5,1.786,-2.02,entry.length,3.83,.54,0xf3dfcf)
  entry.box('stone',entry.length*.5,.67,-1.731,entry.length,1.27,.045,0x81564b)
  for(let i=0;i<18;i++)entry.box('trim',entry.length*.5,1.2+i*.14,-1.734,entry.length,.011,.031,0xc9957f,'F')
  for(const f of [1.45,5.82]){
    entry.box('brick',f,1.83,1.902,.545,3.75,.591,0xefdfd8)
    entry.box('stone',f,.47,1.897,.582,.954,.62,0x6f655e)
  }
  const kiosk=entry.length*.55
  entry.post('brick',kiosk,1.92,-1.826,1.09,3.84,0xf4dfd6,20)
  entry.post('glass',kiosk,2.01,-1.826,1.118,1.36,0x425964,20)
  for(let k=-4;k<=4;k++)entry.post('rail',kiosk+Math.sin(.238*k)*1.12,2.04,-1.826+Math.cos(.238*k)*1.12,.033,1.45,chrome,5)
  for(const y of [1.32,2.74])entry.post('metal',kiosk,y,-1.826,1.143,.084,0xd3c5a8,20)
  site.sign(entry,1.24,2.99,'Student Halls / HHB',2.86,.452,0x743d36,-1)
  const vestibuleRoof=site.row([d[0],9.33,d[2]],gallery[1])
  guide(site,vestibuleRoof,1.858,1,.152,2.494)
  for(const z of [-.47,.78])vestibuleRoof.box('metal',1.88,2.89,z,.044,.49,.044,chrome)
  path(site,gallery,'hall',[1.59,1.39,1.66,1.945,1.839,1.91,1.91,1.91,1.91,1.85,1.73])
  eastWing(site)
  diningRoom(site)
  const s=site.row(gallery[4],gallery[5])
  for(const j of [-1,1]){
    s.box('glass',.72,1.256,j*1.491,.097,2.51,.59,0x85989b)
    s.box('rail',.72,1.262,j*1.168,.124,2.524,.078,0xe6ce7a)
    for(const h of [.18,1.061,2.47])s.box('rail',.697,h,j*1.49,.128,.075,.662,0xcbb26a)
    s.box('glass',1.49,1.23,j*1.122,1.32,2.46,.064,0x52717c)
    s.box('rail',2.14,1.239,j*1.122,.058,2.478,.082,chrome)
  }
  s.box('rail',.694,2.541,0,.175,.14,3.58,0xb99c63)
  guide(site,s,1.1,0,0,2.29)
  path(site,link,'link',1.73)
  site.sign(site.row(link[0],link[1]),8.5,2.17,'Hung Hom Bay Campus',2.95,.46,0x79282f)
}
function guardOpening(site,center,target,depth,span,width){
  const s=site.row(center,target)
  for(const sign of [-1,1]){
    for(const z of [width,span])s.box('rail',depth,.56,z*sign,.079,1.12,.081,chrome)
    for(const h of [.31,.72,1.065]){
      s.box('rail',depth,h,(width+span)*.5*sign,.063,.061,span-width,chrome)
    }
    s.box('stone',depth,.067,(width+span)*.5*sign,.195,.134,span-width,0xbcc4ba)
  }
}

function decks(site){
  guardOpening(site,split,peninsula[1],2.57,2.64,2.04)
  guardOpening(site,halls,vestibule[0],1.72,2.55,1.49)
  const exit=site.row([vestibule[0][0],halls[1],vestibule[0][2]],halls)
  guide(site,exit,exit.length+1.722,-1,0,1.629,'B1')
  for(const z of [-.575,.575])exit.box('rail',exit.length+1.739,1.186,z,.06,.509,.055,chrome)
  const next=[462.935,10.668,-163.158]
  const ramp=[[468.213,10.668,-160.59],[528.036,4.426,-130.93]]
  path(site,[...deck.slice(0,-1),along(split,deck[2],2.64),split,along(split,next,2.64),next,...ramp],
    'bridge',[2.775,2.85,2.79,2.74,2.74,2.74,2.34,1.83,1.83],4)
  const bridge=site.row(peninsula[12],peninsula[13])
  for(const u of [3.25,33]){
    bridge.box('shell',u,-3.77,0,1.031,6.74,1.61,0xb9b9ae)
    bridge.box('stone',u,-.877,0,1.519,.909,3.973,0xc6c7c1)
  }
  const close=site.row(ramp[1],[543,4.72,-123.36])
  close.box('tile',close.length/2,-.235,0,close.length,.47,3.71,0xc3b2aa)
  close.box('stone',close.length-.42,.39,0,.83,.78,3.68,0x75685e)
  const route=[along(split,peninsula[1],2.59,split[1]-.015),...peninsula.slice(1,-1)]
  path(site,route,'royal',2.18)
  site.sign(site.row(deck[0],deck[1]),23,2.062,'Hung Hom Bay',3.02,.39)
  guide(site,site.row(deck[2],split),38.7,1)
  guide(site,site.row(peninsula[10],peninsula[11]),23.5,0)
  guide(site,site.row(peninsula[12],peninsula[13]),34,1)
  guide(site,site.row(peninsula[14],halls),5.75,1,0,2.062)
  guide(site,site.row(peninsula[1],split),4.81,-1,0,2.24,'B1')
  guide(site,site.row(gallery[7],gallery[6]),9.4,0,0,2.49,'B1')
  site.sign(site.row(halls,landing),4.45,2.09,'Hung Lai Road',2.64,.396)
}
function districtFronts(site){
  const rows=peninsula.slice(1,12),bases=rows.map(([x,,z],k)=>{
    const [dx,dz]=joint(rows,k)
    return (w,h)=>V(x+w*dx,h,z+w*dz)
  })
  for(let i=0;i<rows.length-1;i++){
    const a=rows[i],b=rows[i+1]
    const s=site.row(a,b),L=s.length
    const p=bases[i],q=bases[i+1]
    const slab=(layer,u,y,v,h,color)=>site.zone.layer(layer).face(p(u,y),q(u,y),q(v,h),p(v,h),color)
    slab('shell',-2.12,3.46,-2.12,10.03,0xb1a28f)
    slab('stone',-2.18,9.61,-2.18,10,0xcec7b4)
    slab('shell',2.27,3.39,2.27,14.79,0xb6aa98)
    const depth=i<4?8:22
    slab('shell',2.2,14.78,depth,14.78,0xc2b5a4)
    slab('shell',depth,14.78,depth,3.4,0xc4bca7)
    const n=Math.ceil(L/4.63)
    for(let j=0;j<n;j++){
      const u=(j+.5)*L/n
      s.box('stone',u,-3.18,-2.197,.37,6.02,.428,0xd4c4ac)
      if(i>2&&i<10&&L>7){
        s.box('trim',u,.566,2.119,2.73,.812,.058,0x816950,'B')
        s.box('glass',u,1.623,2.073,2.72,1.143,.059,0x53676e,'B')
        for(const x of [-1.35,0,1.35])s.box('rail',u+x,1.614,2.019,.045,1.213,.07,0xdabb90,'LBR')
        s.box('rail',u,1.02,2.019,2.89,.079,.155,0xd2c8b4)
      }
    }
  }
  const towers=[[622.55,-19],[657.85,7.75],[657.8,10.15],[588.95,57.4],[585.05,55.35],
    [585.3,59.45],[573.4,67.6],[568.75,67.25],[548.55,33.2],[550.4,32.15],[540.95,18.3],
    [551,9.25],[555.85,11.2],[560.65,20.95],[565.65,17.55],[563.05,9.3],[589.95,-9.05],
    [596.7,-3.65],[600.9,-6.5],[594.25,-13.4],[608.55,-23.15],[614.95,-13.8],[621.9,-12.5],[620.35,-16]]
  const roof=towers.map(([x,z])=>new T.Vector2(x,z))
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(roof,[])){
    const point=i=>V(towers[i][0],15.24,towers[i][1])
    const p=point(a),q=point(b),r=point(c)
    site.zone.layer('shell').face(p,q,q.clone().lerp(r,.5),r,0xaca593)
  }
  const wall=(i,l,r,y,h,v)=>{
    if(r<=l)return
    const [x,z]=towers[i],[u,w]=towers[(i+1)%towers.length]
    const s=site.row([x,0,z],[u,0,w]),m=(l+r)*.5
    s.box('brick',m,(y+h)/2,v,r-l,h-y,.238,0xf9e6d5)
    s.box('stone',m,y+.187,v-.04,r-l,.36,.31,0x73685e)
    s.box('trim',m,h-.169,v-.08,r-l,.33,.39,0xbeb6a8)
    if(r-l<2.96)return
    const n=Math.floor((r-l)/2.95),step=(r-l)/n
    for(let j=0;j<n;j++){
      const f=l+step*(j+.5)
      s.box('glass',f,y+2.54,v-.131,step-.29,2.41,.058,0x384d53,'B')
      for(const k of [-1,0])s.box('metal',f+k*step*.5,y+2.54,v-.172,.071,2.5,.11,0x978e84,'LBR')
      s.box('trim',f,y+1.32,v-.209,step-.16,.126,.305,0x7c786e,'BT')
    }
  }
  for(let i=0;i<towers.length;i++){
    const [x,z]=towers[i],[u,v]=towers[(i+1)%towers.length],L=Math.hypot(x-u,z-v)
    wall(i,0,L,3.48,9.1,[0,23].includes(i)?1.89:0)
    if(i===0){
      wall(i,0,8.4,9.1,15.24,0)
      wall(i,14.47,L,9.1,15.24,0)
    }else if(i===7)wall(i,0,L-5.59,9.1,15.24,0)
    else if(i===9)wall(i,.94,L,9.1,15.24,0)
    else if(i!==8&&i!==21&&i!==22)wall(i,0,L,9.1,15.24,0)
  }
}
function stream(site,a,b,width,split){
  const s=site.row(a,b),L=s.length
  s.box('road',L*.5,-.26,0,L+.18,.52,width,0x848488,'TFLRB')
  const n=Math.ceil(L/6)
  for(const side of [-1,1]){
    s.box('marks',L*.5,.014,side*(width*.5-.41),L,.02,.122,0xf9e39b,'T')
    if(width>10)for(let k=0;k<n;k++)s.box('marks',(k+.5)*L/n,.018,side*width*.25,2.1,.02,.11,0xe6e4d8,'T')
  }
  if(split)s.box('marks',L*.5,.016,0,L,.024,.137,0xeae7d8,'T')
}
function roads(site){
  const ways=[
    [17,[[463,4.32,-185],[515,4.32,-155],[554,4.66,-136],[601,4.7,-107],[637,4.69,-82],[676,4.65,-47]]],
    [12,[[639,3.85,-81],[614,3.79,-52],[594,3.74,-35],[578,3.8,-24],[538,4.05,0],[520,3.89,8],[487,3.95,20]]],
    [10.5,[[520,3.89,8],[530,3.87,25],[562,3.88,87],[580,3.84,134]]],
    [18,[[395,4.86,-143],[431,4.6,-97],[454,4.46,-51],[468,4.42,8],[472,4.49,77]]]
  ]
  for(const [width,points] of ways){
    for(let i=1;i<points.length;i++)stream(site,points[i-1],points[i],width,true)
  }
  for(const i of [2,3,4,5,6,7]){
    const a=pavement[i],s=site.row(a,pavement[i+1])
    for(let k=0;k<s.length-3;k+=8){
      s.box('rail',k+.5,.45,-1.83,.12,.92,.12,0x797e80)
      s.box('marks',k+.5,.71,-1.83,.125,.19,.125,0xe0bc6a)
    }
  }
  for(const [i,direction] of [[4,-1],[5,-1],[7,-1]]){
    const s=site.row(pavement[i],pavement[i+1])
    const z=2.44*direction
    for(let u=4.1;u<s.length-3.4;u+=8.2){
      s.box('stone',u,-.26,z,5.78,1.14,.73,0xac9d8d,'FLRB')
      s.box('trim',u,.31,z,5.94,.099,.81,0xddd5c4)
      s.box('bark',u,.374,z,5.69,.084,.57,0x645644,'T')
      for(let j=0;j<21;j++){
        const r=u-2.68+j*.27,d=(j%2===0?1:-1)*.31
        const height=.87+.13*Math.sin(j*i+u)
        const v=(x,y,h)=>s.at(r+x,y,z+h)
        site.zone.layer('leaf').face(v(-.55,.38,-d),v(.55,.38,d),v(.4,height,-d),v(-.4,height,d),0xd9e9b3,[0,0,1,0,1,1,0,1])
      }
    }
  }
  const trees=[
    [539,-108],[548,-105],[562,-99],[574,-90],[585,-83],[593,-74],
    [596,-67],[599,-70],[584,-39],[572,-34],[560,-27],[552,-21],[540,-14],
    [527,-5],[510,3],[499,9],[507,23],[496,28],[559,61],[566,77],[559,102],
    [449,-50],[442,-46],[419,-57],[395,-36],[391,-19],[383,-9],[377,-24],[412,-62]
  ]
  for(const [i,[x,z]] of trees.entries()){
    const s=site.row([x,3.59,z],[x+1,3.59,z])
    const H=4.1+(i%7)*.32
    s.post('bark',0,H/2,0,.223,H,0x8f7762,7,.136)
    for(let j=0;j<11;j++){
      const angle=j*2.4+i*1.21,radius=1.55*Math.sin(Math.PI*(j+.3)/11),w=2.1
      const t=j/10,ct=Math.cos(angle),st=Math.sin(angle)
      const at=(u,h,r)=>s.at(ct*(radius+r)-st*u,H-.9+t*2.5+h,st*(radius+r)+ct*u)
      site.zone.layer('leaf').face(at(-w,-1,1),at(w,-1,1),at(w,1.66,-1),at(-w,1.66,-1),
        [0xecf9c3,0xc9dec7,0xedfad3][(j+i)%3],[0,0,1,0,1,1,0,1])
    }
  }
  for(const i of [2,4,5,7]){
    const s=site.row(pavement[i],pavement[i+1])
    const at=Math.min(s.length*.5,8.3)
    s.post('rail',at,3.18,1.82,.095,6.36,0x989e98,8,.07)
    s.box('metal',at,6.21,1.04,.114,.128,1.66,chrome)
    s.box('metal',at,6.15,.24,.282,.126,.81,coal)
    s.box('lamp',at,6.073,.24,.245,.018,.74,0xfff7d1,'D')
  }
}
export function hhb(scene,campus,maps={}){
  const site=build(scene,campus,maps)
  decks(site)
  publicBranch(site)
  hallsEntry(site)
  roads(site)
  districtFronts(site)
  site.flush()
}
