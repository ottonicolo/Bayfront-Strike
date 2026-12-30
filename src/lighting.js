import {readPatina,finishPatina} from './patina.js'
import {Data3DTexture,DataTexture,LinearFilter,RedFormat,RGFormat} from 'three'

async function decompress(name,bytes){
  const res=await fetch('lighting/'+name+'.bin')
  if(!res.ok)throw Error('Missing lighting data')
  const data=new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  if(bytes&&data.length!==bytes)throw Error('Invalid lighting data')
  return data
}
function resource(t){
  t.minFilter=t.magFilter=LinearFilter
  t.unpackAlignment=1
  t.needsUpdate=true
  return t
}
export async function lightField(small=false,depth=640,size=4096){
  if(typeof DecompressionStream==='undefined')return null
  const [data,detail,hall,surfaces,counter,hallway,bayCells,bayFloor]=await Promise.all([decompress('ambient',480*640*96),small?null:decompress('contact',3840*7680*2),decompress('foyer',256*144*66*4),size<4096?null:decompress('relief'),decompress('counter',176*144*72*4),decompress('tower',256*92*64*4),decompress('bay',288*432*60),small?null:decompress('bay-floor',1440*4320)])
  if(!data)return null
  let texels=data
  let w=480,h=640
  if(depth<640){
    w=depth>=320?240:192
    h=depth>=320?320:256
    texels=new Uint8Array(w*h*96)
    const scale=480/w
    for(let z=0,k=0;z<96;z++)for(let i=0;i<h;i++)for(let j=0;j<w;j++){
      const offset=(z*640+Math.floor((i+.5)*scale-1))*480+Math.floor((j+.5)*scale-1)
      texels[k++]=(data[offset]+data[offset+1]+data[offset+480]+data[offset+481]+2)>>2
    }
  }
  const texture=new Data3DTexture(texels,w,h,96)
  texture.format=RedFormat
  let voxels=bayCells
  if(depth<432){
    voxels=new Uint8Array(144*216*60)
    for(let z=0,k=0;z<60;z++)for(let i=0;i<432;i+=2)for(let j=0;j<288;j+=2){
      const a=(z*432+i)*288+j
      voxels[k++]=(bayCells[a]+bayCells[a+1]+bayCells[a+288]+bayCells[a+289]+2)>>2
    }
  }
  const bay=new Data3DTexture(voxels,depth<432?144:288,depth<432?216:432,60)
  bay.format=RedFormat
  return {bay:resource(bay),bayFloor:bayFloor?resource(new DataTexture(bayFloor,1440,4320,RedFormat)):null,tower:resource(new Data3DTexture(hallway,256,92,64)),counter:resource(new Data3DTexture(counter,176,144,72)),relief:surfaces?readPatina(surfaces):null,volume:resource(texture),foyer:hall?resource(new Data3DTexture(hall,256,144,66)):null,contact:detail?resource(new DataTexture(detail,3840,7680,RGFormat)):null}
}

const contactGLSL=`
float nearPatch(ivec2 p,float y,float hi){
  vec2 sampleAO=texelFetch(contactAtlas,p,0).rg;
  float dh=abs(sampleAO.g*21.25-y);
  return min(.76,1.84*sampleAO.r)*(1.-smoothstep(.083,hi,dh));
}
float patchShadow(vec2 tile,float y,float hi){
  vec2 uv=tile*vec2(3840.,7680.)-.5;
  ivec2 p=ivec2(floor(uv));
  vec2 f=fract(uv);
  return mix(mix(nearPatch(p,y,hi),nearPatch(p+ivec2(1,0),y,hi),f.x),
    mix(nearPatch(p+ivec2(0,1),y,hi),nearPatch(p+ivec2(1,1),y,hi),f.x),f.y);
}
`
const floorShade=`
  float proximity=0.;
  if(eyeWorld.y<21.4&&eyeWorld.y>-.2&&geoN.y>-.46){
    vec2 floorUV=(basis*(eyeWorld.xz+geoN.xz*(eyeWorld.y>8.375&&eyeWorld.y<14.47?.128:.214))+vec2(198.,264.))/vec2(360.,480.);
    if(all(greaterThan(floorUV,vec2(.0004)))&&all(lessThan(floorUV,vec2(.9996)))){
      vec2 tile=floorUV*vec2(1.,.66666667);
      if(eyeWorld.y<8.375)tile=tile*.5+vec2(0.,.66666667);
      if(eyeWorld.y>14.47)tile=tile*.5+vec2(.5,.66666667);
      float vertical=mix(.509,.245,smoothstep(.46,.94,geoN.y));
      float range=smoothstep(30.,75.,length(vViewPosition));
      if(range<1.)proximity=patchShadow(tile,eyeWorld.y,vertical);
      if(range>0.){
        vec2 sampleAO=textureLod(contactAtlas,tile,0.).rg;
        float fade=1.-smoothstep(.083,vertical,abs(sampleAO.g*21.25-eyeWorld.y));
        proximity=mix(proximity,min(.76,1.84*sampleAO.r)*fade,range);
      }
    }
  }
  reflectedLight.indirectDiffuse*=1.-proximity;
  reflectedLight.directDiffuse*=1.-.32*proximity;
  reflectedLight.indirectSpecular*=1.-.64*proximity;
`

const welcome=`
  {
    vec3 incident=eyeWorld+geoN*.064;
    vec2 grid=basis*incident.xz;
    vec3 roomPoint=(vec3(grid,incident.y)-vec3(19.54,51.58,11.1))/vec3(16.,9.,4.125);
    vec4 lamp=texture(localLamps,roomPoint);
    vec2 side=basis*geoN.xz;
    vec2 toward=lamp.ba*2.-1.;
    float lateral=dot(side,toward);
    float dir=clamp(lateral+.75*geoN.y,-1.,1.);
    float key=lamp.g*(.535+.725*max(.0,dir)-.21*max(.0,-dir));
    float ao=smoothstep(.146,.871,lamp.r);
    float lift=(.13+.62*key)*(.14+.86*ao);
    vec3 indoor=diffuseColor.rgb*vec3(1.,.927,.835)*lift;
    reflectedLight.directDiffuse+=indoor;
    reflectedLight.indirectDiffuse*=.34+.627*ao;
    vec3 spec=normalize(vec3(.964*toward.x-.267*toward.y,.68,.267*toward.x+.964*toward.y));
    vec3 visible=normalize(cameraPosition-eyeWorld);
    float highlight=max(0.,dot(geoN,normalize(visible+spec)));
    reflectedLight.directSpecular+=vec3(.115,.104,.088)*pow(highlight,14.)*lamp.g*ao;
  }
`
const atrium=welcome.replace('vec3(19.54,51.58,11.1)','vec3(-12.5,8.64,12.)').replace('vec3(16.,9.,4.125)','vec3(27.2,9.775,6.8)').replace('geoN*.064','geoN*.107')
const diner=`
  {
    vec3 a=eyeWorld+geoN*.051;
    vec2 delta=basis*a.xz-vec2(-75.42,83.13);
    const mat2 bar=mat2(.7140202,.7001251,-.7001251,.7140202);
    vec2 q=bar*delta;
    vec3 uvRoom=(vec3(q,a.y)-vec3(-.875,-6.75,10.986))/vec3(11.,9.,4.5);
    vec3 edge=min(uvRoom,1.-uvRoom);
    if(min(edge.x,min(edge.y,edge.z))>0.){
      vec4 light=texture(localLamps,uvRoom);
      float strength=smoothstep(0.,.065,min(edge.x,min(edge.y,edge.z)));
      vec2 side=bar*(basis*geoN.xz);
      float top=max(0.,geoN.y);
      float front=max(0.,side.y);
      float ao=.31+.69*smoothstep(.1,.86,light.r);
      float diffuse=.131+.32*light.g+.27*light.b+.14*light.a;
      vec3 tint=vec3(1.,.91,.776)*(.93*light.g+.17*diffuse)
        +vec3(1.,.64,.633)*.632*light.b+vec3(1.,.682,.376)*.42*light.a;
      vec3 key=tint*(.37+.48*top+.35*front)+vec3(.962,.913,.876)*diffuse;
      reflectedLight.directDiffuse+=diffuseColor.rgb*key*strength*ao;
      reflectedLight.indirectDiffuse*=mix(1.,.561+.47*ao,strength);
      vec3 sight=normalize(cameraPosition-eyeWorld);
      vec3 ray=reflect(-sight,geoN);
      vec2 dir=bar*(basis*ray.xz);
      float flash=pow(clamp(.93*ray.y+.35*dir.y,.0,1.),23.);
      reflectedLight.directSpecular+=strength*ao*tint*(.027+.162*flash);
    }
  }
`
const satinHighlights=`
  {
    vec3 v=normalize(vViewPosition);
    float mu=max(0.,dot(v,normal));
    vec3 outgoing=(vec4(reflect(-v,normal),0.)*viewMatrix).xyz;
    vec3 f0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
    float rp=roughnessFactor;
    float lights=smoothstep(-.13-rp*.32,.12+rp*.47,outgoing.y);
    vec3 sky=mix(vec3(.243,.187,.152),vec3(.689,.791,.891),lights);
    sky+=vec3(.45,.40,.34)*max(0.,1.-5.64*abs(outgoing.y));
    vec3 energy=f0+(max(vec3(1.-rp),f0)-f0)*pow(1.-mu,5.);
    reflectedLight.indirectSpecular+=sky*(.261+.79*bounce)*energy*(1.-.68*rp);
  }
`
export function lightSurfaces(scene,field){
  if(!field)return
  const installed=finishPatina(scene,field.relief)
  const {volume,contact}=field
  const lit=new Set()
  scene.traverse(object=>{
    if(!object.isMesh)return
    for(const m of [object.material].flat()){
      if(m.bayLighting){
        m.bayLighting.field=field.bay
        m.bayLighting.floor=field.bayFloor
      }
      if(lit.has(m)||!(m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial))continue
      lit.add(m)
      const old=m.onBeforeCompile
      const key=m.customProgramCacheKey()
      const tower=m.userData.towerHall&&field.tower
      const lobby=tower||m.userData.foyer&&field.foyer
      const cafe=m.userData.counter&&field.counter
      const polished=m.isMeshStandardMaterial&&(m.roughness<.706||m.metalness>.06)
      const ground=!lobby&&contact&&m.alphaTest<.01&&m.name!=='Rough bark'&&m.name!=='Enamel lettering'
      m.customProgramCacheKey=()=>key+(polished?'-specular':'')+(cafe?'-diner':'')+(tower?'-tower':lobby?'-lobby':ground?'-skylight-ao':'-skylight')
      m.onBeforeCompile=function(s,renderer){
        old.call(this,s,renderer)
        s.uniforms.localIrradiance={value:volume}
        if(cafe)s.uniforms.localLamps={value:field.counter}
        if(lobby)s.uniforms.localLamps={value:lobby}
        if(ground)s.uniforms.contactAtlas={value:contact}
        s.fragmentShader='uniform highp sampler3D localIrradiance,localLamps; uniform sampler2D contactAtlas;\n'+(ground?contactGLSL:'')+s.fragmentShader.replace('#include <aomap_fragment>',`
          #include <aomap_fragment>
          vec3 eyeWorld=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
          vec3 geoN=(vec4(nonPerturbedNormal,0.)*viewMatrix).xyz;
          vec3 lookup=eyeWorld+geoN*vec3(.58,.46,.58);
          const mat2 basis=mat2(.963629,-.267242,.267242,.963629);
          vec2 plan=basis*lookup.xz;
          vec3 uvLocal=vec3((plan+vec2(198.,264.))/vec2(360.,480.),
            (min(lookup.y,24.)*2.+max(lookup.y-24.,0.)/1.5)/96.);
          float freeSky=texture(localIrradiance,uvLocal).r;
          float bounce=smoothstep(.012,.93,freeSky);
          vec3 radiosity=mix(vec3(.347,.318,.30),vec3(1.115,1.17,1.224),bounce);
          reflectedLight.indirectDiffuse*=radiosity;
          reflectedLight.indirectSpecular*=.53+.57*bounce;
          ${polished?satinHighlights:''}
          ${tower?atrium:lobby?welcome:ground?floorShade:''}
          ${cafe?diner:''}
        `)
      }
    }
  })
  return installed
}
