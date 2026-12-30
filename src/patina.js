import {DataTexture,RedFormat,LinearFilter,BufferAttribute} from 'three'

export function surfaceKey(o){
  const g=o.geometry,p=g.attributes.position
  const a=p.array
  let hash=23
  const add=x=>{hash=Math.imul(hash^Math.round(x*1000),16777619)}
  for(let i=0;i<a.length;i+=Math.max(1,Math.floor(a.length/53)))add(a[i])
  for(const x of o.matrixWorld.elements)add(x)
  return [o.name,p.count,g.index?.count,hash>>>0].join('/')
}
export function readPatina(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const head=new Uint32Array(bytes.buffer,bytes.byteOffset,4)
  const [tag,w,h,len]=head
  if(tag!==0x52504f31||w<4||h<4||w>4096||h>4096)throw Error('Invalid relief data')
  const entries=JSON.parse(new TextDecoder().decode(bytes.subarray(16,16+len)))
  const sections=new Map()
  let at=16+len+3&~3
  for(const [id,count,paint] of entries){
    const tone=bytes.subarray(at,at+count)
    at=at+count+3&~3
    const coords=paint?new Uint16Array(bytes.buffer,bytes.byteOffset+at,count*2):null
    if(paint)at+=count*4
    sections.set(id,{tone,coords})
  }
  if(at+w*h!==view.byteLength||sections.size!==entries.length)throw Error('Invalid relief length')
  const atlas=new DataTexture(bytes.subarray(at),w,h,RedFormat)
  atlas.minFilter=atlas.magFilter=LinearFilter
  atlas.needsUpdate=true
  return {sections,atlas}
}
export function finishPatina(scene,relief){
  if(!relief)return
  const touched=new Set(),applied=new Set(),mapped=new Set()
  const meshes=[]
  scene.traverseVisible(o=>{
    if(!o.isMesh||o.isInstancedMesh||!o.geometry.attributes.color)return
    const {geometry:g,material:m}=o
    if(!m.vertexColors||applied.has(g))return
    meshes.push(o)
    const entry=relief.sections.get(surfaceKey(o))
    if(!entry)return
    applied.add(g)
    const {tone,coords}=entry
    const c=g.attributes.color
    if(c.count!==tone.length)throw Error('Mismatched relief data')
    if(coords){
      g.setAttribute('reliefUV',new BufferAttribute(coords,2,true))
      mapped.add(m)
    }
    if(!touched.has(c)){
      touched.add(c)
      const a=c.array
      for(let i=0,k=0;i<c.count;i++,k+=c.itemSize){
        const r=tone[i]/255
        if(r===1)continue
        for(let j=k;j<k+3;j++)a[j]=c.normalized?Math.round(a[j]*r):a[j]*r
      }
    }
  })
  for(const {geometry:g,material:m} of meshes){
    if(mapped.has(m)&&!g.attributes.reliefUV)g.setAttribute('reliefUV',new BufferAttribute(new Uint16Array(g.attributes.position.count*2),2,true))
  }
  for(const m of mapped){
    const old=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-relief'
    m.onBeforeCompile=function(s,renderer){
      old.call(this,s,renderer)
      s.uniforms.reliefAtlas={value:relief.atlas}
      s.vertexShader='attribute vec2 reliefUV; varying vec2 nearTexture;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        nearTexture=reliefUV;
      `)
      s.fragmentShader='uniform sampler2D reliefAtlas; varying vec2 nearTexture;\n'+s.fragmentShader.replace('#include <aomap_fragment>',`
        #include <aomap_fragment>
        float cornerOcclusion=texture2D(reliefAtlas,nearTexture).r;
        reflectedLight.indirectDiffuse*=cornerOcclusion;
        reflectedLight.indirectSpecular*=.24+.76*cornerOcclusion;
        reflectedLight.directDiffuse*=.69+.31*cornerOcclusion;
        reflectedLight.directSpecular*=.48+.52*cornerOcclusion;
      `)
    }
  }
  return {applied:applied.size,mapped:mapped.size}
}
