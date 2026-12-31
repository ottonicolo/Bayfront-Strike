import * as T from 'three'
export const maps={}
let clothing
export function outfitMaps(){
  clothing??=Promise.all(['faces','fabric','exhibits','muzzles','manes','eyelids'].map(async key=>{
    const image=await new T.TextureLoader().loadAsync('materials/'+key+'.webp')
    image.name=key;image.colorSpace=T.SRGBColorSpace
    image.anisotropy=8
    if(key==='fabric')image.wrapS=image.wrapT=T.RepeatWrapping
    maps[key]=image
  })).catch(e=>{clothing=null;throw e})
  return clothing
}
export async function prepareMaps(urls,include=null,ready){
  const loader=new T.TextureLoader()
  const names=['brick','bark','lawn','stone','leaf','sky','wood','concrete','aggregate','banyan','gate','asphalt','hibiscus','roof','cirrus','glass','steel','fern','diner','ficus','mulch','runoff','limestone','sprig','zoysia','pendant','harbour-print','screen']
  await Promise.all(names.filter(k=>!include||include.includes(k)).map(async name=>{
    const t=await loader.loadAsync(urls?urls[name]:name==='screen'?'square.jpg':'materials/'+name+'.webp')
    t.name=name;t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=['leaf','ficus','fern','sprig','pendant','diner','sky','banyan','hibiscus','cirrus','harbour-print','screen'].includes(name)?T.ClampToEdgeWrapping:name==='brick'?T.RepeatWrapping:T.MirroredRepeatWrapping
    if(name==='sky'||name==='cirrus')t.wrapS=T.RepeatWrapping
    t.anisotropy=['brick','lawn','zoysia','stone','aggregate','diner','mulch','bark','limestone'].includes(name)?8:2
    maps[name]=t
    ready?.()
  }))
}
export const polish=`
vec3 brushedReflection(samplerCube field,vec3 dir){
  vec3 ray=normalize(dir);
  vec3 dx=dFdx(ray),dy=dFdy(ray);
  float w=max(1.,float(textureSize(field,0).x));
  float major=max(max(abs(ray.x),abs(ray.y)),abs(ray.z));
  float pitch=sqrt(max(dot(dx,dx),dot(dy,dy)))*w*.55/max(.559,major);
  float level=max(.03,log2(max(1.,pitch)));
  if(pitch>3.12)return textureLod(field,ray,level).rgb;
  float rough=max(1.351,w*.0015);
  float detail=.5*log2(rough*rough+pitch*pitch*.552);
  vec3 across=normalize(cross(ray,abs(ray.y)>.89?vec3(1.,0.,0.):vec3(0.,1.,0.)));
  vec3 along=cross(ray,across);
  float spread=major*1.572*rough/w*(1.-smoothstep(1.48,3.14,pitch));
  vec3 u=spread*(across*.928+along*.373);
  vec3 v=spread*(across*.373-along*.928);
  return .25*(textureLod(field,ray+u,detail).rgb+textureLod(field,ray-u,detail).rgb+
    textureLod(field,ray+v,detail).rgb+textureLod(field,ray-v,detail).rgb);
}
`
export const environment=polish+`
uniform sampler2D skyMap;
vec3 cloudLight(vec3 d){
  float a=atan(d.z,d.x)*.15915494+.5;
  float b=asin(clamp(d.y,-1.,1.))*.381972+.4;
  vec2 uv=vec2(a,b);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=floor(dx.x+.5);
  dy.x-=floor(dy.x+.5);
  return textureGrad(skyMap,uv,dx,dy).rgb;
}
`
