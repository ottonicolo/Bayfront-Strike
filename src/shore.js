import * as T from 'three'
import {Batch} from './fabric.js'

const bindings=new WeakMap()
export function shoreMap(campus){
  if(!bindings.has(campus))bindings.set(campus,{value:null})
  return bindings.get(campus)
}

export const riverfront=`
  uniform sampler2D coastMap;
  uniform sampler2D bankGrain;
  float quayRule(float x,float s){
    float d=max(.02,fwidth(x));
    return min(1.,2.*s/d)*(1.-smoothstep(s-.5*d,s+.5*d,abs(x)));
  }
  float quayRepeat(float x,float stepSize){
    return abs(mod(x+stepSize*.5,stepSize)-stepSize*.5);
  }
  vec3 harbourFloor(vec3 position3){
    vec2 p=position3.xz;
    vec2 grid=clamp(p/2736.+.5,.00031,.99969);
    float band=texture2D(coastMap,grid*vec2(1.,.8)).r*255.;
    float halfBand=step(.5,grid.y);
    vec2 shadowUV=vec2((grid.x+halfBand)*.5,.8+clamp(grid.y-halfBand*.5,.00055,.49945)*.4);
    float coverShade=texture2D(coastMap,shadowUV).r;
    if(textureSize(coastMap,0).x<2)band=position3.y<1.54&&p.y>460.?255.:115.;
    float drive=(band-64.)/6.;
    float coast=(band-164.)/8.8;
    float d=length(position3-cameraPosition);
    float rho=length(p);
    vec3 n=normalize(cross(dFdx(position3),dFdy(position3)));
    vec3 shrub=texture2D(bankGrain,p*.044).rgb;
    float drift=textureLod(bankGrain,p*.0063,5.8).g;
    vec3 lawn=vec3(.023,.048,.021)+shrub*vec3(.45,.4,.34);
    vec3 earth=vec3(.223,.213,.189)*(.67+.63*drift+.3*shrub.g);
    float scatter=.038*sin(.061*p.x+.048*p.y)+.035*cos(.057*p.y-.011*p.x);
    float cover=smoothstep(.193,.368,scatter+drift+.124*smoothstep(6.,32.,position3.y));
    cover=max(cover,.52*(1.-smoothstep(-420.,-370.,p.y))*(1.-smoothstep(31.,67.,abs(p.x+18.))));
    cover=max(cover,.51*(1.-smoothstep(51.,91.,abs(p.y-391.)))*(1.-smoothstep(41.,78.,abs(p.x-195.))));
    float hillside=.68*smoothstep(7.,24.,position3.y);
    vec3 land=mix(earth,lawn,max(cover,hillside*.83));
    float lane=quayRule(drive+1.,.14);
    float strip=quayRule(quayRepeat(drive+1.,3.45),.145)*step(quayRepeat(p.x+p.y,7.),1.56);
    vec3 road=vec3(.073,.079,.087)*(.81+.69*shrub.g);
    road+=vec3(.42,.352,.197)*lane+vec3(.264)*strip;
    vec3 pavement=vec3(.24,.238,.221)*(.81+.52*shrub.g);
    land=mix(land,pavement,1.-smoothstep(1.48,2.76,drive));
    land=mix(land,road,1.-smoothstep(-.54,.22,drive));
    if(p.y>244.&&p.y<446.&&p.x> -24.&&p.x<148.){
      float t=p.y;
      float center=t<300.?45.33+(t-254.33)*.33577:t<363.?60.67+(t-300.)*.184:72.26+(t-363.)*.157;
      float width=mix(12.68,10.68,smoothstep(361.,441.,t));
      float offset=abs(p.x-center);
      float lip=offset-width;
      float hatch=quayRule(offset-3.84,.131)+quayRule(offset-7.68,.131);
      float dash=hatch*step(quayRepeat(t,6.99),1.58);
      float centerBand=quayRule(offset-.155,.122);
      float shoulder=quayRule(lip+.77,.151);
      float mouth=1.-.76*smoothstep(409.,440.,t);
      vec3 express=vec3(.096,.101,.108)*(.77+shrub.g)+vec3(.494)*(centerBand+dash)+vec3(.71,.48,.12)*shoulder;
      express=mix(express,vec3(.188,.18,.156),smoothstep(-.23,.12,lip));
      float seam=smoothstep(244.,256.,t)*(1.-smoothstep(438.,445.,t));
      land=mix(land,express*mouth,seam*(1.-smoothstep(1.51,2.73,lip)));
      float flare=1.-smoothstep(258.,334.,t);
      float marge=1.-smoothstep(15.6+flare*31.,17.+flare*31.,offset);
      float taper=smoothstep(258.+offset*.74,288.+offset*.71,t);
      float margin=smoothstep(.84,2.3,lip)*marge*(1.-smoothstep(405.,431.,t));
      vec3 mergeRoad=vec3(.102,.109,.113)*(.81+.71*shrub.g);
      float a=quayRepeat(offset-width-.71-(t-245.)*.18,3.74);
      mergeRoad+=vec3(.48)*quayRule(a,.117)*step(quayRepeat(t,6.88),1.28);
      land=mix(land,mix(mergeRoad,lawn,taper),margin*seam);
      float wall=abs(offset-width-.43);
      land=mix(land,vec3(.25,.24,.228),quayRule(wall,.54)*seam);
      float track=abs(p.x-112.-(300.-t)*.097);
      if(t<360.&&p.x>86.)land=mix(land,road,(1.-smoothstep(15.33,17.1,track))*(1.-smoothstep(291.,360.,t)));
      if(t>430.&&t<441.&&offset<width)land*=.16+.14*abs(n.y);

    }
    float face=smoothstep(-4.1,-2.92,coast);
    land=mix(land,pavement,face);
    land=mix(land,vec3(.098,.113,.114),smoothstep(-1.86,-.67,coast));
    vec2 l=vec2(.86*p.x+.43*p.y,.86*p.y-.43*p.x);
    float ripple=texture2D(bankGrain,l*vec2(.015,.172)).g;
    float swell=texture2D(bankGrain,l*vec2(.0031,.029)).g;
    float crest=textureLod(bankGrain,l*vec2(.0025,.0059),4.).g;
    vec3 water=mix(vec3(.018,.109,.136),vec3(.042,.239,.251),swell*.76+ripple*.76+crest*.5);
    water+=vec3(.077,.083,.089)*smoothstep(.3,.5,ripple+swell*.42);
    water+=vec3(.163,.224,.24)*(1.-smoothstep(.0,5.6,coast))*smoothstep(.0,.71,coast);
    water+=vec3(.087,.128,.161)*pow(1.-abs(position3.y-cameraPosition.y)/max(d,1.),4.);
    vec3 color=mix(land*(1.-coverShade*.81),water,smoothstep(-.38,.48,coast));
    float quay=step(145.,band)*(1.-step(182.,band))*step(3.955,position3.y);
    color=mix(color,vec3(.354,.354,.312),quay);
    float air=.023+.56*smoothstep(109.,1215.,d);
    vec3 haze=mix(vec3(.594,.721,.772),vec3(.764,.821,.836),smoothstep(1000.,1422.,rho));
    return mix(color,haze,mix(air,1.,smoothstep(998.,1367.,rho)));
  }
`

function elevated(scene,paths){
  const slab=new Batch()
  const point=(x,y,z)=>new T.Vector3(x,y,z)
  const concrete=0xb0ac9d,deck=0x575957,light=0xddd7bf
  function span(id,points){
    const curve=new T.CatmullRomCurve3(points.map(v=>point(v.x,0,v.y)))
    const count=Math.ceil(curve.getLength()/11.9)
    const route=curve.getSpacedPoints(count)
    const wide=id===20865||id===28232?8.9:4.85
    const v=(i,y,x)=>{
      const q=route[i],d=route[Math.min(i+1,count)].clone().sub(route[Math.max(0,i-1)]).normalize()
      const edge=id===20865?Math.min(1,i*10./175.):Math.min(1,(count-i)*10./121.)
      const h=4.23+9.2*edge*edge*(3.-2.*edge)
      return point(q.x-d.z*x,h+y,q.z+d.x*x)
    }
    for(let i=0;i<count;i++){
      const strip=(a,u,b,t,color)=>slab.face(v(i,a,u),v(i+1,a,u),v(i+1,b,t),v(i,b,t),color)
      strip(0,wide,0,-wide,deck)
      strip(-1.42,-wide,-1.42,wide,concrete)
      for(const s of [-1,1]){
        const w=wide*s
        strip(-1.42,w,.89,w,concrete)
        strip(.89,w,.89,w-s*.387,light)
        strip(.88,w-s*.387,0,w-s*.387,0x8e877b)
        strip(.077,w-s*.811,.077,w-s*1.028,light)
        if(i%2===0)strip(.077,w-s*4.14,.077,w-s*4.38,light)
      }
      if(wide>5.)strip(.079,-.33,.079,.33,light)
      if(i%3===2){
        const c=v(i,-1.37,0)
        const r=wide>5?1.37:1.024
        const a=(j,h)=>point(c.x+Math.cos(j*Math.PI*.25)*r,h,c.z+Math.sin(j*Math.PI*.25)*r)
        for(let j=0;j<8;j++)slab.face(a(j,-1),a(j,c.y),a(j+1,c.y),a(j+1,-1),0x96978d)
      }
    }
  }
  for(const [id,points] of paths){
    if(id===28231)points.reverse()
    span(id,points)
  }
  function tunnel(){
    const center=t=>t<363?60.67+(t-300)*.184:72.26+(t-363)*.157
    const width=t=>12.64-1.95*Math.max(0,Math.min(1,(t-361)/80))
    const at=(t,x,h)=>point(center(t)+x,h,t)
    const concrete=0x948f84
    for(let t=306;t<438;t+=6){
      const a=t,b=t+6,h=Math.max(2.5,Math.min(4.83,(a-301)*.072+2.5))
      const next=Math.max(2.5,Math.min(4.83,(b-301)*.072+2.5))
      for(const side of [-1,1]){
        const x=side*width(a),y=side*width(b)
        const ribbon=(offset,topA,topB)=>[at(a,x+side*offset,topA),at(b,y+side*offset,topB)]
        const strip=(p,q,c)=>slab.face(p[0],p[1],q[1],q[0],c)
        strip(ribbon(0,-.51,-.51),ribbon(0,h,next),concrete)
        strip(ribbon(0,h,next),ribbon(.74,h,next),light)
        strip(ribbon(.74,h,next),ribbon(.74,-.51,-.51),0x777267)
        strip(ribbon(-.046,h-.29,next-.29),ribbon(-.046,h-.52,next-.52),0x505354)
      }
      if(t<321)continue
      slab.face(at(a,-.24,.33),at(b,-.24,.33),at(b,.24,.33),at(a,.24,.33),0xded9cd)
      for(const x of [-.24,.24])slab.face(at(a,x,.33),at(b,x,.33),at(b,x,-.5),at(a,x,-.5),concrete)
    }
    const arch=(t,x,y,u,v,color)=>slab.face(at(t,x,y),at(t,u,y),at(t,u,v),at(t,x,v),color)
    arch(435,-11.22,-.49,11.22,5.47,0x141719)
    arch(432.8,-11.37,4.54,11.37,5.61,concrete)
    arch(432.75,-.52,-.47,.52,4.61,concrete)
    for(const x of [-11.21,11.21])arch(432.8,x-.5,-.48,x+.5,4.8,concrete)
    slab.face(at(432.8,-11.7,5.61),at(432.8,11.7,5.61),at(442.2,11.7,5.61),at(442.2,-11.7,5.61),0xb4afa3)
    for(const x of [-8.5,-3.1,3.1,8.5])arch(432.66,x-.47,4.83,x+.47,5.15,0x55ac87)
  }
  tunnel()
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,side:T.DoubleSide})
  m.name='Harbour viaduct'
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
      float distance3=length(vViewPosition);
      float air=.56*smoothstep(109.,1215.,distance3);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.84,.889,.918),air);
    `)
  }
  m.customProgramCacheKey=()=> 'harbour-viaduct'
  const part=slab.flush(scene,m,'Harbour viaduct')
  if(part){part.castShadow=false;part.receiveShadow=false}
}

export async function shoreline(scene,campus){
  const response=await fetch('shore.bin')
  if(!response.ok)throw Error('Shore '+response.status)
  const data=await response.arrayBuffer(),view=new DataView(data)
  if(view.getUint32(0)!==0x4f505332)throw Error('Shore version')
  const size=view.getUint32(4,true),count=view.getUint32(8,true)
  if(size!==2048||count>16)throw Error('Shore size')
  let ptr=12
  const paths=[]
  for(let i=0;i<count;i++){
    const id=view.getUint32(ptr,true),n=view.getUint32(ptr+4,true)
    ptr+=8
    const path=[]
    for(let j=0;j<n;j++,ptr+=8)path.push(new T.Vector2(view.getFloat32(ptr,true),view.getFloat32(ptr+4,true)))
    paths.push([id,path])
  }
  elevated(scene,paths)
  if(typeof DecompressionStream==='undefined')return null
  const stream=new Blob([data.slice(ptr)]).stream().pipeThrough(new DecompressionStream('gzip'))
  const array=new Uint8Array(await new Response(stream).arrayBuffer())
  if(array.length!==size*size*1.25)throw Error('Shore extent')
  const t=new T.DataTexture(array,size,size*1.25,T.RedFormat)
  t.name='Harbour and street distances'
  t.minFilter=t.magFilter=T.LinearFilter
  t.needsUpdate=true
  shoreMap(campus).value=t
  return array
}
