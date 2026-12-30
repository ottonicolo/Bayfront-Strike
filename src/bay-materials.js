import * as T from 'three'
import {Batch,Bay,masonry} from './fabric.js'

const solid=new Set(['slab','bayUG','bayFirst','ochre','curtain','granite','wall','floor','carpet','chair','case','desk','glazing','structure','terra','tile','baluster','parapet','frost'])
const finishes={bayUG:'aggregate',bayFirst:'aggregate',ochre:'stone',wood:'wood',carpet:'aggregate',fabric:'concrete',granite:'stone',floor:'aggregate',steel:'steel',tile:'limestone',structure:'concrete',parapet:'stone'}
function material(name,maps){
  if(name==='terra')return maps.brick?masonry(maps):new T.MeshBasicMaterial({vertexColors:true})
  if(name==='glazing'||name==='baluster')return new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:name==='glazing'?.28:.38,depthWrite:false,forceSinglePass:true})
  if(name==='frost')return new T.MeshBasicMaterial({vertexColors:true,opacity:.83,transparent:true,depthWrite:false,forceSinglePass:true})
  if(name==='poster'||name==='screen')return new T.MeshBasicMaterial({map:maps[name==='poster'?'harbour-print':'screen']||null,vertexColors:true})
  const mt=new T.MeshBasicMaterial({vertexColors:true,map:maps[finishes[name]]||null})
  if(['glow','ink'].includes(name))return mt
  const polished=name==='bayUG'||name==='bayFirst'
  const golden=name==='ochre',glass=name==='curtain'
  const surface={value:null},strength={value:0}
  if(polished){
    mt.userData.room=name
    mt.bindReflection=(texture,amount)=>{
      surface.value=texture
      strength.value=amount
    }
  }
  const floor=name==='floor'||polished,wood=name==='wood',grain=wood||name==='granite'||name==='tile',metal=name==='steel'||name==='fixture'
  const flat=name==='tile'||floor||name==='granite'
  const enamel=name==='lacquer'
  const ground=floor||name==='tile'||name==='carpet'
  const light=mt.bayLighting={}
  mt.customProgramCacheKey=()=>['bay',floor,wood,grain,metal,flat,ground,polished,golden,glass,enamel,!!light.field,!!light.floor].join('/')
  mt.onBeforeCompile=shader=>{
    const header='varying vec3 here; varying vec3 axis;\n'+(polished?'varying vec3 planePos;\n':'')
    shader.vertexShader=header+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      here=position;
      axis=normal;`)
    if(polished){
      shader.uniforms.foyerSurface=surface
      shader.uniforms.foyerPower=strength
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        planePos=gl_Position.xyw;`)
    }
    const volume=light.field,shadow=ground&&light.floor
    if(volume)shader.uniforms.bayIrradiance={value:volume}
    if(shadow)shader.uniforms.bayContact={value:shadow}
    const uniforms=(polished?'uniform sampler2D foyerSurface; uniform float foyerPower;\n':'')+(volume?'uniform highp sampler3D bayIrradiance;\n':'')+(shadow?'uniform sampler2D bayContact;\n':'')
    shader.fragmentShader=header+uniforms+shader.fragmentShader.replace('#include <color_fragment>','').replace('#include <map_fragment>',`
      #include <color_fragment>
      vec3 normalDir=axis*(gl_FrontFacing?1.:-1.);
      vec3 eyeRay=normalize(cameraPosition-here);
      vec2 deck=here.xz-vec2(512.85,29.9);
      vec2 local=vec2(dot(deck,vec2(.136782,.990601)),dot(deck,vec2(-.990601,.136782)));
      float light=.808+.214*normalDir.y+.098*normalDir.x+.069*normalDir.z;
      ${volume?`
      vec3 textureSizeM=vec3(57.6,86.4,12.);
      vec3 at=(here.xzy-vec3(491.6,29.,8.8))/textureSizeM;
      vec3 offset=normalDir.xzy/textureSizeM;
      vec3 start=smoothstep(vec3(0.),vec3(.012,.009,.05),min(at,1.-at));
      float inside=start.x*start.y*start.z;
      if(inside>0.){
        float close=texture(bayIrradiance,at+offset*.154).r;
        float farLight=texture(bayIrradiance,at+offset*.48).r;
        float glow=mix(close,farLight,.37);
        light*=mix(1.,.326+1.385*glow,inside);
        diffuseColor.rgb*=mix(vec3(.915,.969,1.021),vec3(1.045,1.014,.948),smoothstep(.24,.75,glow));
        ${shadow?`
        if(normalDir.y>.81){
          vec2 shadowUV=at.xy*vec2(1.,.5)+vec2(0.,step(14.,here.y)*.5);
          float contact=texture2D(bayContact,shadowUV).r;
          light*=1.-inside*.84*contact;
        }`:''}
      }`:'light*=.945+.055*cos(local.x*2.13)*cos(local.y*1.5);'}
      diffuseColor.rgb*=max(.089,light)*vec3(1.028,1.00,.95);
      #ifdef USE_MAP
        float tint=texture2D(map,vMapUv*${wood?'vec2(.39,.67)':'vec2(.55)'}).r;
        diffuseColor.rgb*=clamp(${wood?'.38+2.28*tint':grain?'.598+1.38*tint':'.721+1.07*tint'},.54,1.39);
      #endif
      ${golden?`
        vec2 stripUV=vec2(dot(here.xz,normalDir.zx*vec2(1.,-1.)),here.y)*vec2(4.4,13.2);
        stripUV.x+=mod(floor(stripUV.y),2.)*.5;
        vec2 uvCell=fract(stripUV);
        vec2 ds=min(uvCell,1.-uvCell);
        vec2 aa=max(vec2(.00001),fwidth(stripUV));
        vec2 joints=(1.-smoothstep(vec2(.0),vec2(.021,.045)+aa,ds))*min(vec2(1.),vec2(.032,.071)/aa);
        float hue=fract(52.982*fract(dot(floor(stripUV),vec2(.06711,.00584))));
        diffuseColor.rgb*=vec3(1.084,.985,.883)*(.924+.15*hue)*(1.-.403*max(joints.x,joints.y));
        diffuseColor.rgb*=.92+.08*normalDir.z;`:''}
      ${glass?`
        vec3 ray=reflect(-eyeRay,normalDir);
        float grazing=1.-max(0.,dot(eyeRay,normalDir));
        vec3 sky=mix(vec3(.08,.143,.166),vec3(.482,.689,.84),smoothstep(-.23,.56,ray.y));
        float band=smoothstep(.065,.093,abs(fract(here.y*.61)-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb*(.83+.16*band),sky,.18+.437*grazing*grazing);`:''}
      ${flat?`
        vec2 grid=(abs(normalDir.y)>.7?local:vec2(dot(here.xz,normalDir.zx*vec2(1.,-1.)),here.y))/.75;
        vec2 aa=max(vec2(.0001),fwidth(grid));
        vec2 ds=.5-abs(fract(grid)-.5);
        vec2 line=(1.-smoothstep(vec2(0.),aa+.005,ds))*min(vec2(1.),.009/aa);
        ${polished?'diffuseColor.rgb+=vec3(.092)*max(line.x,line.y);':'diffuseColor.rgb*=1.-.41*max(line.x,line.y);'}
        float varTile=fract(43.22*fract(dot(floor(grid),vec2(.12,.185))));
        diffuseColor.rgb*=.968+.064*varTile;`:''}
      ${polished?`
        float mu=clamp(dot(eyeRay,normalDir),0.,1.);
        float border=max(line.x,line.y);
        float grazing=pow(1.-mu,3.);
        float fleck=texture2D(map,vMapUv*.873).r;
        diffuseColor.rgb*=.67+1.4*fleck;
        diffuseColor.rgb+=.086*smoothstep(.43,.72,fleck);
        vec2 projectedUV=.5+.5*vec2(1.,-1.)*planePos.xy/planePos.z;
        projectedUV+=vec2(tint-.36,fleck-.32)*.002;
        float weight=(.097+.197*grazing)*foyerPower*(1.-.892*border)*step(.93,normalDir.y);
        vec3 reflected=textureLod(foyerSurface,projectedUV,.76+1.744*mu).rgb;
        diffuseColor.rgb=diffuseColor.rgb*(1.-weight*.431)+weight*reflected*1.128;`:floor?`
        vec2 projected=here.xz-eyeRay.xz*4.01/max(.079,eyeRay.y)-vec2(512.85,29.9);
        float bands=dot(projected,vec2(.136782,.990601));
        float reflection=pow(max(0.,cos(bands*2.13)),20.);
        float shallow=pow(1.-abs(dot(eyeRay,normalDir)),3.);
        diffuseColor.rgb+=vec3(.043,.044,.04)*(.44+shallow*2.6)*reflection*(1.-smoothstep(.085,1.,fwidth(bands)));
        diffuseColor.rgb+=vec3(.042,.057,.066)*shallow;`:''}
      ${enamel?`
        vec3 ray=reflect(-eyeRay,normalDir);
        float horizon=smoothstep(.01,.124,ray.y);
        float slats=pow(max(0.,cos(6.11*(here.x+here.z)+ray.x*7.3)),18.);
        float gloss=.012+.116*pow(1.-abs(dot(eyeRay,normalDir)),3.);
        diffuseColor.rgb+=vec3(1.,.9,.8)*(.39+slats*horizon*2.)*gloss;`:''}
      ${metal?`
        float edge=1.-abs(dot(normalDir,eyeRay));
        vec3 r=reflect(-eyeRay,normalDir);
        diffuseColor.rgb+=vec3(.049,.062,.062)*edge*edge+.043*pow(max(0.,r.y),7.);`:''}
    `)
  }
  return mt
}

export function bayBuilder(scene,campus,maps){
  const entries=new Map(),materials=new Map(),labels=[]
  let current
  const group=name=>{
    if(!entries.has(name))entries.set(name,new Map())
    current=entries.get(name)
  }
  const zone={layer(key){
    if(!current.has(key))current.set(key,new Batch())
    return current.get(key)
  }}
  const row=(point,width)=>new Bay(zone,width,(u,y,v)=>new T.Vector3(...point(u,y,v)))
  function panel(r,x,y,z,w,h,primary,secondary='',face=1,tone='#233339',ink='#fffffc'){
    if(typeof document==='undefined')return
    labels.push({r,x,y,z,w,h,primary,secondary,face,tone,ink})
  }
  function printSigns(detail){
    if(!labels.length)return
    const canvas=document.createElement('canvas'),batch=new Batch()
    const cols=4,width=768,height=164,gap=6
    canvas.width=width*cols;canvas.height=height*Math.ceil(labels.length/cols)
    const c=canvas.getContext('2d')
    c.textAlign='center'
    c.textBaseline='middle'
    for(const [index,k] of labels.entries()){
      const {x,y,z,r,face,primary,secondary,tone,ink,w,h}=k
      const a=width*(index%cols),b=height*Math.floor(index/cols)
      c.fillStyle=tone
      c.fillRect(a,b,width,height)
      c.save()
      if(tone==='transparent'){
        c.shadowColor='#211f1c'
        c.shadowOffsetX=1.76;c.shadowOffsetY=2.72;c.shadowBlur=2
      }
      c.fillStyle=ink
      c.translate(a+width*.5,b+height*.5)
      const aspect=w/h
      c.scale((width-gap*2)/((height-gap*2)*aspect),1)
      c.font='600 '+(secondary?'63':'83')+'px "PingFang HK",Arial,sans-serif'
      c.fillText(primary,0,secondary?-27:2,aspect*133)
      if(secondary){
        c.font='500 42px "PingFang HK",Arial,sans-serif'
        c.fillText(secondary,0,39,aspect*132)
      }
      c.restore()
      const u=(a+gap)/canvas.width,v=1-(b+height-gap)/canvas.height
      const q=(a+width-gap)/canvas.width,t=1-(b+gap)/canvas.height
      const p=(a,b)=>r.at(x+a*face*w/2,y+b*h/2,z)
      batch.face(p(-1,-1),p(1,-1),p(1,1),p(-1,1),0xffffff,[u,v,q,v,q,t,u,t])
    }
    const tex=new T.CanvasTexture(canvas)
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
    const mat=new T.MeshBasicMaterial({map:tex,alphaTest:.31})
    const mesh=batch.flush(detail,mat,'HHB / Directory')
    mesh.userData.radius=125
  }
  function finish(){
    for(const [name,parts] of entries){
      const detail=new T.Group(),hull=new T.Group()
      detail.name='HHB / '+name+' / interior'
      hull.name='HHB / '+name+' / solid'
      for(const [key,part] of parts){
        if(!materials.has(key)){
          const m=material(key,maps)
          m.side=T.DoubleSide
          m.name='HHB / '+key
          materials.set(key,m)
        }
        const mesh=part.flush(solid.has(key)?hull:detail,materials.get(key),name+' / '+key)
        if(mesh&&['105','106','107','109','110','UG06','UG12','UG13'].includes(name))mesh.userData.radius=95
      }
      campus.add(hull)
      scene.add(detail)
    }
    printSigns(scene)
  }
  return {row,group,panel,finish,zone}
}
