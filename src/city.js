import * as T from 'three'
import {assemble} from './assembly.js'
import {maps,prepareMaps} from './maps.js'
import {lightSurfaces} from './lighting.js'
import {readCube} from './reflections.js'
import {bayBuilder} from './bay-materials.js'
import {bayExterior} from './bay-exterior.js'
import {wingPoint,towerPoint} from './bay-plan.js'
import {prepareVisibility} from './visibility.js'
import {payload,cityLayers} from './payload.js'

function* decodeModels(bytes){
  const size=new DataView(bytes.buffer,bytes.byteOffset).getUint32(0,true)
  const catalog=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+size)))
  let at=4+size
  function attribute(count,width,scale=1){
    const data=width===1?new Uint32Array(count):new Float32Array(count*width)
    for(let c=0;c<width;c++){
      let x=0
      for(let j=0,k=c;j<count;j++,k+=width){
        const i=at+j
        x+=(bytes[i]|bytes[i+count]<<8|bytes[i+2*count]<<16|bytes[i+3*count]<<24)
        data[k]=x*scale
      }
      at+=count*4
    }
    return new T.BufferAttribute(data,width)
  }
  for(const [id,matrix,parts] of catalog){
    const node=new T.Group()
    node.name=id
    node.applyMatrix4(new T.Matrix4().fromArray(matrix))
    for(const [name,detail,count,n] of parts){
      const g=new T.BufferGeometry()
      const position=attribute(count,3,1/1024)
      g.setAttribute('position',position)
      g.setIndex(attribute(n,1))
      const normals=new Float32Array(count*3)
      for(let j=0;j<3;j++){
        for(let k=j;k<normals.length;k+=3)normals[k]=(bytes[at++]<<24>>24)/127
      }
      g.setAttribute('normal',new T.BufferAttribute(normals,3))
      const m=new T.MeshStandardMaterial({name,roughness:.91})
      m.userData.detail=detail
      node.add(new T.Mesh(g,m))
    }
    const model=new T.Group()
    model.name=id
    model.add(node)
    yield model
  }
  if(bytes.length!==at)throw Error('Damaged geometry')
}

export function cityMeshes(bytes){
  return Array.from(decodeModels(bytes))
}

function illumination(bytes,depth){
  if(bytes.length!==240*320*96)throw Error('Damaged light field')
  const w=depth<320?192:240,h=depth<320?256:320
  let raw=bytes
  if(w!==240){
    raw=new Uint8Array(w*h*96)
    for(let k=0,z=0;z<96;z++)for(let v=0;v<h;v++)for(let u=0;u<w;u++){
      raw[k++]=bytes[(z*320+Math.floor(v*320/h))*240+Math.floor(u*240/w)]
    }
  }
  const t=new T.Data3DTexture(raw,w,h,96)
  t.format=T.RedFormat;t.minFilter=t.magFilter=T.LinearFilter
  t.unpackAlignment=1;t.needsUpdate=true
  return {volume:t}
}
export const sharedTextures=Object.freeze(['brick','bark','stone','leaf','sky','wood','concrete','aggregate','banyan','asphalt','hibiscus','roof','cirrus','glass','steel','fern','mulch','runoff','limestone','zoysia'])
export const cityTextures=Object.freeze(['lawn','gate','ficus','diner','sprig','pendant'])

export const yieldStage=()=>globalThis.scheduler?.yield?.()??new Promise(resolve=>setTimeout(resolve,0))

export async function environmentMaps(compact,progress){
  const textures=[...sharedTextures,...cityTextures]
  let loaded=4,geometryShare=0
  const add=n=>{loaded+=n;progress(loaded+16*geometryShare)}
  const item=(promise,weight)=>promise.then(value=>{add(weight);return value})
  const [cube,geometry,lighting,layers]=await Promise.all([
    item(readCube(0,compact),2),
    payload('city',fraction=>{geometryShare=fraction;add(0)}),
    item(payload('bounce'),2),
    cityLayers(()=>add(1)),
    prepareMaps(null,textures,()=>add(18/textures.length))
  ])
  cube.addEventListener('dispose',cube.onUpdate)
  cube.onUpdate=null
  return {cube,geometry,lighting,layers}
}

export async function city(scene,camera,renderer,compact,assets,progress,reduced=false){
  const district=new T.Group()
  district.name='PolyU · Hung Hom'
  scene.add(district)
  const {cube,geometry,lighting,layers}=assets
  const checkpoint=async n=>{
    progress(n)
    await yieldStage()
  }
  const models=[]
  let start=performance.now()
  for(const model of decodeModels(new Uint8Array(geometry))){
    models.push(model)
    if(performance.now()-start<11)continue
    await yieldStage()
    start=performance.now()
  }
  await checkpoint(48)
  const gl=renderer.getContext()
  const field=illumination(new Uint8Array(lighting),renderer.capabilities.max3DTextureSize||gl.getParameter(gl.MAX_3D_TEXTURE_SIZE))
  await checkpoint(49)
  const venue=await assemble(scene,district,maps,compact,checkpoint,true,models,{layers})
  await checkpoint(89)
  const skyline=bayBuilder(scene,district,maps)
  bayExterior(skyline,skyline.row(wingPoint,88.5),skyline.row(towerPoint,35.7))
  skyline.finish()
  venue.reflect(cube)
  for(const lab of venue.probes)lab?.activate(cube)
  scene.traverse(o=>{
    if(!o.isMesh)return
    if(o.material?.userData.detail?.startsWith('T'))o.renderOrder=200
    if(o.name.startsWith('Skyline ')||o.name==='District embankments')o.renderOrder=231
  })
  await checkpoint(90)
  renderer.initTexture?.(field.volume)
  lightSurfaces(scene,field)
  await checkpoint(90)
  const reset=await prepareVisibility(scene,camera,yieldStage,reduced)
  return {animate:venue.animate,reset}
}
