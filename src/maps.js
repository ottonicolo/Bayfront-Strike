import * as T from 'three'
export const maps={}
const textureLoader=new T.TextureLoader()
async function decodedImage(url){
  if(typeof globalThis.createImageBitmap==='function'&&globalThis.fetch){
    try{
      const res=await fetch(url)
      if(res.ok){
        const image=await createImageBitmap(await res.blob(),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})
        const texture=new T.Texture(image)
        texture.flipY=false
        texture.needsUpdate=true
        return texture
      }
    }catch{}
  }
  return textureLoader.loadAsync(url)
}
function materialSet(keys){
  let task
  return ()=>task??=Promise.all(keys.map(async key=>{
    const image=await decodedImage('materials/'+key+'.webp')
    image.name=key
    image.colorSpace=(key==='fur'||key==='couture-weave')?T.NoColorSpace:T.SRGBColorSpace
    image.anisotropy=key==='fur'||key==='ridge'?4:8
    if(key==='fabric'||key==='fur')image.wrapS=image.wrapT=T.RepeatWrapping
    if(key==='acoustic'||key==='textiles'||key==='rainbeads')image.wrapS=image.wrapT=T.MirroredRepeatWrapping
    if(key==='ridge')image.wrapS=T.MirroredRepeatWrapping
    maps[key]=image
  })).catch(e=>{task=null;throw e})
}
export const outfitMaps=materialSet(['faces','fabric','muzzles','manes','eyelids','fur'])
const divineBodies=new Map()
const divineFx=materialSet(['couture-weave','celestial-fx-relay','celestial-fx-folio','celestial-fx-atelier'])
export function celestialMaps(id){
  if(!divineBodies.has(id))divineBodies.set(id,materialSet(['couture-'+id.toLowerCase(),'celestial-body-'+id.toLowerCase()]))
  return Promise.all([divineBodies.get(id)(),divineFx()])
}
export const hallMaps=materialSet(['exhibits','acoustic','spines','studies','ridge','textiles','rainbeads','courttree','folio','panels','reliefs'])
export async function prepareMaps(urls,include=null,ready){
  const names=['brick','bark','lawn','stone','leaf','sky','wood','concrete','aggregate','banyan','gate','asphalt','hibiscus','roof','cirrus','glass','steel','fern','diner','ficus','mulch','runoff','limestone','sprig','zoysia','pendant','harbour-print','screen']
  await Promise.all(names.filter(k=>!include||include.includes(k)).map(async name=>{
    const t=await decodedImage(urls?urls[name]:name==='screen'?'square.jpg':'materials/'+name+'.webp')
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
