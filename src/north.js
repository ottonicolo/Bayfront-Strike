import {lettering,signGroup} from './lettering.js'
import * as T from 'three'
import {environment} from './maps.js'

const {sin,cos,PI,round,hypot}=Math
const v=(x,y,z)=>new T.Vector3(x,y,z)
const steelGray=0x67777a,clay=0xedddd1,shade=0x5d4438,iron=0x303a3c,silver=0xb1b6b3
const metal=0,wall=1,windowPane=2,clear=3,lawn=4
const levels=[20.23,24.43,28.64,32.84,37.04]
const palette=[0x33444c,0x2c3d46,0x324249,0x41545a,0x3a4950,0x25353e]

function bucket(material){
  const xyz=[],uv=[],tints=[],idx=[],color=new T.Color()
  function face(a,b,c,d,tint,repeat=1.3){
    const i=xyz.length/3
    color.setHex(tint)
    const w=a.distanceTo(b)/repeat,h=a.distanceTo(d)/repeat
    for(const p of [a,b,c,d]){
      xyz.push(p.x,p.y,p.z)
      tints.push(color.r,color.g,color.b)
    }
    uv.push(0,0,w,0,w,h,0,h)
    idx.push(i,i+1,i+2)
    if(c!==d)idx.push(i,i+2,i+3)
  }
  function attach(root){
    if(!idx.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,material)
    mesh.castShadow=!material.transparent
    mesh.receiveShadow=true
    root.add(mesh)
  }
  return {face,attach}
}

function glazing(maps){
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const cube={value:null},enabled={value:0}
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{skyMap:{value:maps.sky},courtMap:cube,hasCourt:enabled})
    s.vertexShader='varying vec2 glassUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n glassUV=uv;')
    s.fragmentShader=environment+'uniform float hasCourt;uniform samplerCube courtMap;varying vec2 glassUV;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 V=normalize(vViewPosition);
      vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
      float edge=pow(max(0.,1.-abs(dot(V,normal))),4.);
      vec3 outside=mix(vec3(.12,.165,.19),cloudLight(R),smoothstep(-.13,.27,R.y));
      if(hasCourt>.5)outside=mix(outside,brushedReflection(courtMap,R),.85*(1.-smoothstep(-.08,.36,R.y)));
      float fade=1.-smoothstep(.004,.055,fwidth(glassUV.y));
      float slat=sin(glassUV.y*146.+V.y*13.)*fade;
      float lit=step(.071,vColor.g);
      outgoingLight=outgoingLight*.47+outside*vec3(.088,.117,.142)*(.68+.82*edge)+vec3(.036,.032,.026)*lit*(.96+.4*slat);
      if(vColor.b<vColor.g&&vColor.g<.065){
        vec3 facing=inverseTransformDirection(V,viewMatrix);
        vec2 window=glassUV*1.3+vec2(dot(facing.xz,vec2(.97,.28)),facing.y)*.7;
        vec2 inner=vec2(1.-smoothstep(.0,.18,abs(window.x-.6)),smoothstep(.34,.75,window.y)*(1.-smoothstep(1.7,2.08,window.y)));
        float light=1.-smoothstep(.17,.235,length(vec2((window.x-.42)*1.45,(window.y-2.05)*2.8)));
        outgoingLight=outgoingLight*vec3(.57,.72,.523)+vec3(.017,.017,.014)*inner.x+vec3(.034,.022,.013)*inner.y+vec3(.14,.10,.06)*light;
      }
      #include <opaque_fragment>
    `)
  }
  return {mat,probe(t){cube.value=t;enabled.value=t?1:0}}
}

function openAtrium(m){
  const previous=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'-atrium'
  m.onBeforeCompile=function(s,r){
    previous.call(this,s,r)
    s.vertexShader='varying vec3 northLocal;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 wp=(modelMatrix*vec4(position,1.)).xyz;
      vec2 planW=mat2(.96363,-.26724,.26724,.96363)*wp.xz;
      northLocal=vec3(planW.x,wp.y,planW.y);
    `)
    s.fragmentShader='varying vec3 northLocal;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      if(northLocal.x>47.07&&northLocal.x<65.9&&northLocal.y>41.11&&northLocal.y<42.53&&northLocal.z> -183.63&&northLocal.z< -164.60)discard;
    `)
  }
}

export function north(scene,campus,maps){
  const ids=new Set(),patched=new Set(),root=new T.Group()
  campus.traverse(o=>{
    if(!o.isMesh)return
    const name=o.material.name||o.material.userData.detail||''
    ids.add(name.slice(0,11))
    if(name.startsWith('B3666818521')&&!patched.has(o.material)){
      patched.add(o.material)
      openAtrium(o.material)
    }
  })
  if(!['B3666818521','B3669418502','B3658618440','B3664018430'].some(id=>ids.has(id)))return ()=>{}
  const lambert=map=>new T.MeshLambertMaterial({map:map||null,vertexColors:true,side:T.DoubleSide})
  const glass=glazing(maps)
  glass.mat.name='North campus · glass'
  const skylight=new T.MeshPhongMaterial({color:0x87b9ba,transparent:true,opacity:.49,depthWrite:false,side:T.DoubleSide,specular:0xd2e1eb,shininess:78})
  const b=[lambert(),lambert(maps.brick),glass.mat,skylight,lambert(maps.lawn)].map(bucket)
  root.rotation.y=-.27053
  root.name='North campus'
  function beam(a,c,t,color=iron){
    const along=c.clone().sub(a).normalize()
    const axis=Math.abs(along.y)>.92?v(1,0,0):v(0,1,0)
    const side=along.clone().cross(axis).setLength(t/2),up=side.clone().cross(along).setLength(t/2)
    const corner=(p,k)=>p.clone().addScaledVector(side,k===1||k===2?1:-1).addScaledVector(up,k>1?1:-1)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      b[metal].face(corner(a,i),corner(c,i),corner(c,j),corner(a,j),color)
    }
  }
  function axis(x,z,x1,z1){
    const width=hypot(x1-x,z1-z),dx=(x1-x)/width,dz=(z1-z)/width
    const p=(u,y,d)=>v(x+dx*u-dz*d,y,z+dz*u+dx*d)
    function strip(u,w,low,high,d,color,kind=metal,back){
      const a=p(u,low,d),c=p(u+w,low,d),e=p(u+w,high,d),f=p(u,high,d)
      b[kind].face(a,c,e,f,color)
      if(back===undefined)return
      const g=p(u,low,back),i=p(u+w,low,back),j=p(u+w,high,back),k=p(u,high,back)
      if(high-low>.09){
        b[kind].face(g,a,f,k,color)
        b[kind].face(c,i,j,e,color)
      }
      if(w>.14){
        b[metal].face(g,i,c,a,kind===wall?shade:color)
        b[metal].face(f,e,j,k,kind===wall?0xaf9486:color)
      }
    }
    function windows(h,high,count,d=.10,start=0,len=width,vent=true){
      const step=len/count
      for(let i=0;i<count;i++){
        const u=start+i*step
        strip(u,step,h,high,d,palette[(i*7+round(h*10)+round(x))%6],windowPane)
        if(i)strip(u-.026,.052,h,high,d+.044,iron,metal,d)
      }
      if(vent)strip(start,len,high-.47,high-.423,d+.04,0x30383b)
      strip(start,len,h-.054,h+.038,d+.109,silver,metal,d-.015)
      strip(start,len,high-.05,high+.069,d+.12,iron,metal,d-.02)
    }
    function grid(bays,tier=levels,height=1.62,depth=.12){
      const bottom=tier[0]-3.06,top=tier[tier.length-1]+1.14
      for(const y of tier){
        const lo=y-height/2
        strip(0,width,lo-1.24,lo,depth+.062,0xe7c5b4,wall,depth-.06)
        strip(0,width,y-3.06,lo-1.24,depth+.095,clay,wall,depth-.04)
        windows(lo,y+height/2,bays*3,depth)
        strip(0,width,y-3.03,y-2.942,depth+.14,shade)
      }
      for(let i=0;i<=bays;i++){
        const u=i*width/bays
        const w=i===0||i===bays?.24:.39
        strip(u-w*.5,w,bottom,top,depth+.38,clay,wall,depth-.08)
      }
      strip(0,width,top-.14,top,depth+.36,clay,wall,-.03)
    }
    function sign(u,h,d,text,w,height,vertical=false,ink=0xefe9d9){
      if(d>.48){
        for(const k of [-.18,.18]){
          const y=h+k*height
          strip(u-w*.491,w*.982,y-.021,y+.021,d+.003,0x765346,metal,d-.056)
          const n=Math.ceil(w/1.42)
          for(let j=0;j<n;j++)strip(u+((j+.5)/n-.5)*w-.024,.048,y-.023,y+.023,d-.035,0x674638,metal,.154)
        }
      }
      const word=(label,y,size)=>lettering(root,label,w,size,(i,j,k)=>p(u+i,y+j,d+k),ink)
      if(vertical){
        const gap=height/text.length
        Array.from(text).forEach((char,i)=>word(char,h+height/2-gap*(i+.5),Math.min(w,gap*.82)))
      }else word(text,h,height)
    }
    return {width,strip,windows,grid,sign,p}
  }
  if(ids.has('B3666818521')){
    const west=axis(34.43,-201,34.53,-160.54)
    west.grid(10,levels,1.71)
    west.sign(20.15,34.99,.55,'何 耀 光 樓    HO  IU  KWONG  BUILDING',21.7,1.13)
    const westBay=axis(36.20,-158.83,52.77,-158.89)
    westBay.grid(4)
    westBay.sign(7.6,34.97,.56,'HO  IU  KWONG  BUILDING',14.25,1.01)
    axis(34.51,-160.53,36.2,-158.83).sign(1.18,34.24,.009,'何耀光樓',1.17,7.05,true)
    axis(60.26,-158.88,72.74,-158.92).grid(3)
    const center=axis(58.48,-160.7,60.26,-158.88)
    center.sign(1.32,26.82,.009,'工業中心',1.02,6.16,true)
    center.sign(1.32,23.47,.009,'Industrial',1.86,.42)
    center.sign(1.32,23.02,.009,'Centre',1.52,.42)
    axis(52.72,-202.75,36.18,-202.71).grid(4)
    axis(76.53,-202.84,60.06,-202.80).grid(4)
    axis(78.41,-176.82,78.35,-200.98).grid(6,[32.84,37.04])
    for(const coords of [[50.91,-166.98,50.87,-183.41],[62.07,-183.46,62.11,-167],[50.87,-183.41,62.07,-183.46]]){
      const a=axis(...coords)
      a.grid(round(a.width/4),levels,1.62)
    }
    for(const h of [16.832,22.531,28.583,34.634]){
      const s=axis(50.9,-166.95,58.49,-166.95)
      s.strip(0,s.width,h-.34,h+.04,.08,0x98978d,metal,-.13)
      s.strip(0,s.width,h+.92,h+1.01,.084,steelGray,metal,.008)
      s.strip(0,s.width,h+.053,h+.905,.04,0x96b8b0,clear)
      for(let k=0;k<=6;k++)s.strip(k*s.width/6-.025,.05,h,h+.96,.09,iron)
    }
    axis(54.46,-166.9,58.49,-166.9).sign(2.01,16.68,.041,'W',.34,.27)
    for(let i=0;i<4;i++){
      const z=-183.52+4.688*i
      for(const sign of [-1,1]){
        const edge=z+(sign===1?4.688:0),crest=z+2.344
        const peak=i===1?42.18:42.38
        const a=v(47.18,41.204,edge),c=v(65.78,41.204,edge)
        const d=v(65.78,peak,crest),e=v(47.18,peak,crest)
        b[clear].face(a,c,d,e,0xffffff)
        if(sign===1)beam(e,d,.102,steelGray)
        if(sign===-1||i===3)beam(a,c,.13,steelGray)
        for(let j=0;j<=24;j++){
          const p=a.clone().lerp(c,j/24),q=e.clone().lerp(d,j/24)
          beam(p,q,j%6?.047:.105,steelGray)
        }
      }
    }
    for(let i=0;i<5;i++){
      const z=-183.52+i*4.688
      for(const x of [47.25,65.71])beam(v(x,39.18,z),v(x,41.21,z),.25,steelGray)
    }
  }
  if(ids.has('B3669418502')){
    const lower=levels.slice(0,3)
    const front=axis(95.28,-158.99,115.75,-159.04)
    front.grid(5,lower)
    front.sign(13.42,26.08,.54,'REALINK BUILDING',10.82,.94)
    axis(115.75,-159.04,117.4,-160.66).sign(1.23,25.84,.027,'匯信樓',1.11,5.16,true)
    const side=axis(117.4,-160.66,117.4,-170.82)
    side.grid(3,lower,2.01)
    side.sign(5.24,26.07,.58,'REALINK BUILDING',9.42,.91)
    const q=a=>[83.572+33.874*cos(a),-169.036-33.874*sin(a)]
    for(let i=0;i<13;i++){
      const a=.052+i*.117,b=a+.117
      axis(...q(a),...q(b)).grid(1,lower,1.97,.189)
    }
    axis(84.5,-202.84,79.95,-202.87).grid(1,lower)
    const center=v(95.394,30.423,-180.947)
    const ring=(i,h)=>center.clone().add(v(5.09*cos(i*PI/4+PI/8),h,5.09*sin(i*PI/4+PI/8)))
    for(let i=0;i<8;i++){
      beam(ring(i,.18),ring(i+1,.18),.163,steelGray)
      beam(ring(i,.21),ring(i+1,.21),.076,silver)
    }
  }
  if(ids.has('B3658618440')){
    for(const c of [[-18.19,-75.41,20.88,-75.58],[-18.37,-114.87,-18.19,-75.41],
                     [20.75,-114.89,-18.37,-114.87],[20.88,-75.58,20.8,-113.68]]){
      const s=axis(...c)
      for(const y of [19.27,23.11]){
        s.windows(y-.77,y+.79,round(s.width/1.48),.119,0,s.width,false)
        s.strip(0,s.width,y+.755,y+.865,.315,0x8a6049,metal,-.014)
        for(let k=0;k<round(s.width/4.6);k++){
          const step=s.width/round(s.width/4.6)
          s.strip(k*step+.86,1.25,y-.751,y+.65,.169,0x3e4341)
          s.strip(k*step+.894,1.19,y-.71,y+.601,.179,0x394649,windowPane)
        }
      }
    }
    for(const c of [[-15.73,-78.2,-9.47,-78.23],[-.78,-78.26,18.06,-78.34],
                     [-15.86,-112.06,-15.73,-78.2],[18.06,-78.34,18.03,-112.16],
                     [18.03,-112.16,-15.86,-112.06]]){
      const s=axis(...c)
      s.windows(26.28,27.59,round(s.width/1.84),.114)
      for(let i=1;i<round(s.width/8.5);i++)s.strip(i*8.5-.19,.38,25.86,27.77,.28,0xadaba2,metal,-.031)
    }
    axis(-.78,-78.20,18.08,-78.29).windows(12.18,15.44,12)
    const turf=(x,z,x1,z1,h)=>b[lawn].face(v(x,h,z),v(x1,h,z),v(x1,h,z1),v(x,h,z1),0xddd4af,2.31)
    turf(-12.42,-108.13,-1.12,-94.58,29.056)
    turf(-1.12,-108.13,16.07,-90.85,29.056)
    turf(2.69,-90.85,16.07,-88.34,29.056)
    for(let i=0;i<3;i++)turf(-10.44+i*9.19,-110.04,-3.2+i*9.19,-108.13,29.056)
  }
  if(ids.has('B3664018430')){
    const cap=0x242324
    const pos=(a,r)=>[56.57+r*sin(a),-105.55+r*cos(a)]
    const point=(a,r,h)=>{const [x,z]=pos(a,r);return v(x,h,z)}
    for(let i=0;i<64;i++){
      const start=PI*(i/64-.5),end=PI*((i+1)/64-.5)
      const arc=axis(...pos(start,16.21),...pos(end,16.21))
      const w=arc.width
      arc.strip(0,w,15.41,16.946,0,i%3?cap:0x282627)
      arc.strip(0,.014,15.42,16.94,.013,0x100f0d)
      arc.strip(0,w,15.34,15.41,.013,0x918979)
      b[metal].face(point(start,15.7,15.34),point(start,16.23,15.34),point(end,16.23,15.34),point(end,15.7,15.34),0xe7d8b6)
      b[metal].face(point(start,15.09,16.947),point(end,15.09,16.947),point(end,16.21,16.947),point(start,16.21,16.947),steelGray)
      b[metal].face(point(start,15.09,16.57),point(end,15.09,16.57),point(end,15.09,16.947),point(start,15.09,16.947),steelGray)
    }
    for(let i=0;i<24;i++){
      const a=(i-12)*.06545
      const s=axis(...pos(a,15.929),...pos(a+.06545,15.929)),w=s.width
      const door=i%4===1||i%4===2
      s.strip(0,w,12.09,15.35,0,door?0x23332d:i%2?0x2e433b:0x303e39,windowPane)
      s.strip(0,w,12.09,12.19,.05,cap,metal,-.02)
      s.strip(0,w,14.42,14.493,.035,cap,metal,-.02)
      s.strip(-.037,.074,12.09,15.37,.068,0x191e1f,metal,-.004)
      if(door){
        s.strip(0,w,14.20,14.42,.082,0x232a2a,metal,-.012)
        for(const u of [.14,w-.14])s.strip(u,.063,14.25,14.35,.09,steelGray)
        const x=i%4===1?w-.105:.105
        for(const y of [12.86,13.36])beam(s.p(x,y,.008),s.p(x,y,.157),.033,0xbdb296)
        beam(s.p(x,12.847,.157),s.p(x,13.377,.157),.037,0xd7cbad)
      }
    }
    for(const outline of [[42.84,-91.3,45.64,-94.09],[67.42,-94.01,70.38,-91.3]]){
      const s=axis(...outline)
      const x=s.width/2
      s.strip(0,s.width,12.08,15.25,.07,0xdfc4b4,wall,-.13)
      s.strip(0,s.width,14.076,14.096,.078,shade)
      s.strip(x-.01,.02,12.09,15.241,.079,shade)
      s.strip(0,s.width,15.23,15.287,.105,0x564840,metal,-.27)
      s.sign(x,14.73,.082,'賽 馬 會 綜 藝 館',2.16,.306,false,'#342723')
      s.sign(x,14.38,.082,'JOCKEY CLUB AUDITORIUM',2.64,.212,false,'#342723')
    }
    const lights=[
      [[52.242,-100.837],[49.26,-100.57],[53.34,-102.95],[54.35,-101.95],[51.98,-97.86]],
      [[55.007,-99.207],[52.58,-97.56],[54.91,-101.59],[56.33,-101.24],[56.29,-96.55]],
      [[58.275,-99.278],[56.97,-101.24],[58.32,-101.62],[60.7,-97.56],[56.98,-96.54]],
      [[61.04,-100.896],[58.95,-101.95],[59.99,-102.97],[64.06,-100.59],[61.3,-97.91]]
    ]
    for(const [top,...rect] of lights){
      const peak=v(top[0],18.279,top[1])
      const at=(i,h=17.808)=>v(rect[i%4][0],h,rect[i%4][1])
      for(let i=0;i<4;i++){
        const a=at(i),c=at(i+1)
        b[metal].face(at(i,16.57),at(i+1,16.57),c,a,0x71797b)
        b[windowPane].face(a,c,peak,peak,0x5b7673)
        beam(a,c,.082,iron)
        beam(a,peak,.05,steelGray)
        if(a.distanceTo(c)>3)beam(a.clone().lerp(c,.5),peak,.039,steelGray)
      }
    }
    for(const a of [-.982,-.493,0,.493,.982]){
      const foot=point(a,12.2,16.573),top=point(a,12.2,17.03)
      beam(foot,top,.083)
      for(let i=0;i<4;i++){
        const p=top.clone().add(v(.74*sin(i*PI/2+a),0,.74*cos(i*PI/2+a)))
        beam(top,p,.041)
        const light=p.clone().add(v(0,.12,0))
        beam(p,light,.225,steelGray)
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>light.clone().add(v(x*.113,0,z*.113)))
        b[metal].face(...corners,0xc0baa4)
      }
    }
  }
  for(const layer of b)layer.attach(root)
  signGroup(root)
  scene.add(root)
  return t=>{
    glass.probe(t)
    skylight.envMap=t
    skylight.combine=T.MixOperation
    skylight.reflectivity=.45
    skylight.needsUpdate=true
  }
}
