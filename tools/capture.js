import * as T from 'three'
import {surfaceKey} from '../src/patina.js'
import {assemble} from '../tools/scenery.js'
import {maps,prepareMaps} from '../src/maps.js'

async function collect(){
  const scene=new T.Scene(),solid=new T.Group()
  scene.add(solid)
  await prepareMaps()
  const {animate}=await assemble(scene,solid,maps)
  animate(0)
  scene.updateMatrixWorld(true)
  const materials=[],textures=[],nodes=[],geometries=[],chunks=[]
  const geomIndex=new Map(),materialIndex=new Map(),imageIndex=new Map()
  let bytes=0
  function buffer(data){
    if(!ArrayBuffer.isView(data))throw Error('Expected typed array')
    const start=bytes
    bytes+=data.byteLength
    chunks.push(data)
    if(bytes%4){
      const fill=4-bytes%4
      chunks.push(new Uint8Array(fill))
      bytes+=fill
    }
    return {start,length:data.length,type:data.constructor.name}
  }
  function geometry(g){
    if(geomIndex.has(g))return geomIndex.get(g)
    const attrs={}
    for(const key of ['position','normal','uv','color','azimuth','facade','panel']){
      let a=g.getAttribute(key)
      if(!a)continue
      if(a.isInterleavedBufferAttribute)a=a.clone()
      attrs[key]={...buffer(a.array),size:a.itemSize,normalized:a.normalized}
    }
    if(g.index)attrs.index=buffer(g.index.array)
    const id=geometries.length
    geometries.push(attrs)
    geomIndex.set(g,id)
    return id
  }
  function texture(t){
    if(imageIndex.has(t))return imageIndex.get(t)
    let data,source
    if(t.image instanceof HTMLCanvasElement){
      const bytes=atob(t.image.toDataURL('image/png').split(',')[1])
      data=buffer(Uint8Array.from(bytes,c=>c.charCodeAt(0)))
    }else if(Object.values(maps).includes(t)){
      source=t.name
    }else throw Error('Unexpected material '+t.name)
    const id=textures.length
    textures.push({name:t.name,source,data,repeat:t.repeat.toArray(),offset:t.offset.toArray(),flip:t.flipY,wrap:[t.wrapS,t.wrapT]})
    imageIndex.set(t,id)
    return id
  }
  function material(m){
    if(materialIndex.has(m))return materialIndex.get(m)
    const detail=m.userData.detail
    const id=materials.length
    materials.push({name:m.name,kind:m.type,detail,map:m.map&&!detail?texture(m.map):null,
      color:m.color?.toArray()||[1,1,1],metal:m.metalness,rough:m.roughness,opacity:m.opacity,
      transparent:m.transparent,mask:m.alphaTest,vertexColors:m.vertexColors,double:m.side===T.DoubleSide})
    materialIndex.set(m,id)
    return id
  }
  function visit(obj,parents,isSolid){
    if(!obj.visible)return
    if(obj===solid)isSolid=true
    let name=obj.name
    const next=name?[...parents,name]:parents
    if(obj.isMesh&&obj.material.visible!==false){
      if(Array.isArray(obj.material))throw Error('Multiple materials on '+name)
      const g=obj.geometry
      if(g.attributes.position.count&&(g.index?g.index.count:Infinity)>0){
        const instances=obj.isInstancedMesh?buffer(obj.instanceMatrix.array.subarray(0,obj.count*16)):null
        const colors=obj.instanceColor?buffer(obj.instanceColor.array.subarray(0,obj.count*3)):null
        nodes.push({name,surface:surfaceKey(obj),parents,matrix:obj.matrixWorld.toArray(),isSolid,instances,colors,
          shared:obj.userData.shared,geo:geometry(g),mat:material(obj.material),shadows:obj.castShadow})
      }
    }
    for(const child of obj.children)visit(child,next,isSolid)
  }
  visit(scene,[],false)
  const blob=new Blob(chunks)
  if(blob.size!==bytes)throw Error('Invalid byte count')
  window.readChunk=async ([start,end])=>{
    const view=new Uint8Array(await blob.slice(start,end).arrayBuffer())
    let text=''
    for(let i=0;i<view.length;i+=32768)text+=String.fromCharCode(...view.subarray(i,i+32768))
    return btoa(text)
  }
  return {nodes,geometries,materials,textures,bytes}
}
window.collectCampus=collect
