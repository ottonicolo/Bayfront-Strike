import {sharedNodes} from './shared-nodes.js'
import {previewCoordinates} from './texel.js'
import {surfaceLighting,fineNormal} from './finish.js'
import {compactGeometry} from './vertex.js'
import {districtExport} from './district-export.js'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import {fileURLToPath} from 'node:url'
import {Matrix4,Matrix3,Vector3} from 'three'
import validator from 'gltf-validator'
import {centers} from '../src/surface.js'
const root=fileURLToPath(new URL('../',import.meta.url))
const sizes={Uint8Array,Uint16Array,Uint32Array,Float32Array,Int16Array,Int8Array}
const codes={Uint8Array:5121,Uint16Array:5123,Uint32Array:5125,Float32Array:5126,Int16Array:5122,Int8Array:5120}
const pad=(buffer,byte=0)=>Buffer.concat([buffer,Buffer.alloc((4-buffer.length%4)%4,byte)])
const u32=n=>{const buf=Buffer.alloc(4);buf.writeUInt32LE(n);return buf}
const matrix=new Matrix4().makeRotationY(.27053)
function input(directory){
  const doc=JSON.parse(fs.readFileSync(path.join(directory,'campus.json')))
  const file=fs.readFileSync(path.join(directory,'campus.bin'))
  if(file.length!==doc.bytes)throw Error('Scene size mismatch')
  const read=b=>b?new sizes[b.type](file.buffer,file.byteOffset+b.start,b.length):null
  return {doc,read,lighting:surfaceLighting(root)}
}
function normalized(v){
  return Math.min(1,Math.max(0,Number.isFinite(v)?v:0))
}
function rgb(values){
  return values.map(normalized)
}
function colorByte(value){
  return Math.round(255*normalized(value))
}
function pointsOf(data,read){
  const positions=read(data.position)
  let normals=read(data.normal||data.azimuth)
  const uv=read(data.uv)
  let colors
  const count=positions.length/3
  if(data.color){
    const source=read(data.color)
    const scale=data.color.normalized?(data.color.type==='Uint8Array'?1/255:1/65535):1
    colors=new Float32Array(3*count)
    for(let i=0;i<count;i++)for(let j=0;j<3;j++)colors[3*i+j]=normalized(source[i*data.color.size+j]*scale)
  }
  if(data.panel){
    const panel=read(data.panel)
    if(!colors)colors=new Float32Array(3*count).fill(1)
    const tints=[[.034,.082,.13],[.021,.052,.063],[.78,.807,.846],[.67,.72,.794],[.566,.598,.654],[.404,.445,.497],[.66,.731,.817],[.049,.116,.179],null,[.332,.368,.354],[.566,.542,.479]]
    for(let i=0;i<count;i++){
      const key=Math.round(panel[3*i+2])
      const c=tints[key]
      if(!c)continue
      const y=positions[3*i+1],n=normals?.[3*i+1]||0
      const shade=key===0||key===1||key===7?.87+.31*Math.sin(y*.123+1.7*n):1.
      for(let k=0;k<3;k++)colors[i*3+k]=normalized(shade*c[k])
    }
  }
  if(data.facade&&!data.color){
    const tone=read(data.facade)
    colors=new Float32Array(3*count)
    for(let i=0;i<count;i++){
      const code=tone[i*4+2]
      const shade=(.77+.23*tone[i*4+3])*(.82+.11*Math.cos(code*.124))
      const color=Math.abs(normals[i*3+1])>.9?[.56,.56,.526]:[.415,.466,.506]
      for(let j=0;j<3;j++)colors[i*3+j]=normalized(shade*color[j])
    }
  }
  const idx=read(data.index)
  const index=idx||Uint32Array.from({length:count},(_,i)=>i)
  if(!normals){
    normals=new Float32Array(positions.length)
    const a=new Vector3(),b=new Vector3(),c=new Vector3()
    for(let i=0;i<index.length;i+=3){
      a.fromArray(positions,index[i]*3)
      b.fromArray(positions,index[i+1]*3).sub(a)
      c.fromArray(positions,index[i+2]*3).sub(a)
      b.cross(c).normalize()
      if(b.y<0)b.negate()
      for(let j=i;j<i+3;j++){
        const k=index[j]*3
        normals[k]+=b.x;normals[k+1]+=b.y;normals[k+2]+=b.z
      }
    }
  }
  return {positions,normals,uv,colors,index}
}
function expand(n,geometry,read){
  if(!n.instances)return geometry
  const mat=read(n.instances),tint=read(n.colors)
  const count=mat.length/16
  const g=geometry,len=g.positions.length/3
  const positions=new Float32Array(count*len*3),normals=new Float32Array(positions.length)
  const colors=new Float32Array(positions.length),uv=new Float32Array(count*len*2)
  const index=new Uint32Array(count*g.index.length)
  const v=new Vector3()
  for(let i=0;i<count;i++){
    const transform=new Matrix4().fromArray(mat,16*i)
    const normal=new Matrix3().getNormalMatrix(transform)
    for(let j=0;j<len;j++){
      const k=i*len+j
      v.fromArray(g.positions,j*3).applyMatrix4(transform).toArray(positions,k*3)
      v.fromArray(g.normals,j*3).applyMatrix3(normal).normalize().toArray(normals,k*3)
      if(g.uv){uv[k*2]=g.uv[j*2];uv[k*2+1]=g.uv[j*2+1]}
      for(let a=0;a<3;a++)colors[k*3+a]=normalized((tint?tint[i*3+a]:1)*(g.colors?g.colors[j*3+a]:1))
    }
    for(let j=0;j<g.index.length;j++)index[i*g.index.length+j]=g.index[j]+i*len
  }
  return {positions,normals,colors,uv,index}
}
function metricSurfaces(n,g,source){
  const m=new Matrix4().fromArray(n.matrix).premultiply(matrix)
  const normal=new Matrix3().getNormalMatrix(m)
  const groups=new Map(),point=new Vector3(),direction=new Vector3()
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  const deck=source.startsWith('B36556'),drum=centers[source.slice(1,10)]
  for(let i=0;i<g.index.length;i+=3){
    a.fromArray(g.positions,g.index[i]*3).applyMatrix4(m)
    b.fromArray(g.positions,g.index[i+1]*3).applyMatrix4(m)
    c.fromArray(g.positions,g.index[i+2]*3).applyMatrix4(m)
    direction.fromArray(g.normals,g.index[i]*3).applyMatrix3(normal).normalize()
    const height=(a.y+b.y+c.y)/3
    let type='brick',axis=0,scale=.9
    if(direction.y<-.64){type='concrete';scale=.97}
    else if(direction.y>.66){
      type=height<(deck?16.7:13.8)?'stone':'roof'
      if(deck&&height<7)type='asphalt'
      scale=type==='stone'?.64:1.34
    }else axis=Math.abs(direction.x)>.987?1:Math.abs(direction.z)>.987?2:3
    let data=groups.get(type)
    if(!data){
      data={name:type,positions:[],normals:[],uv:[],index:[],vertices:new Map()}
      groups.set(type,data)
    }
    for(let j=0;j<3;j++){
      const ix=g.index[i+j]
      const projected=j===0?a:j===1?b:c
      const seam=drum&&axis&&projected.x<drum[0]&&(a.z+b.z+c.z)/3<drum[1]
      const id=ix*8+axis+(seam?4:0)
      let key=data.vertices.get(id)
      if(key===undefined){
        key=data.positions.length/3
        data.vertices.set(id,key)
        for(let k=0;k<3;k++){
          data.positions.push(g.positions[ix*3+k])
          data.normals.push(g.normals[ix*3+k])
        }
        point.copy(j===0?a:j===1?b:c)
        let u=axis===1?point.z:axis===3?point.x*direction.z-point.z*direction.x:point.x
        if(drum&&axis){
          let angle=Math.atan2(point.z-drum[1],point.x-drum[0])
          if(seam&&angle>1.58)angle-=Math.PI*2
          else if(!seam&&angle< -1.58)angle+=Math.PI*2
          u=angle*(42*.9/(2*Math.PI))
        }
        data.uv.push(u/scale,(axis?point.y:point.z)/scale)
      }
      data.index.push(key)
    }
  }
  return [...groups.values()]
}
const meters={brick:[1,.96,.915],roof:[.59,.65,.65],stone:[.86,.88,.91],asphalt:[.82,.86,.9],concrete:[.91,.89,.865]}
function groupsFor(n){
  const ancestor=n.parents[0]||n.name||'Details'
  if(/^B\d{8}/.test(ancestor))return ['Buildings',ancestor]
  if(/^I\d{8}/.test(ancestor))return ['Infrastructure',ancestor]
  if(/^T\d{8}/.test(ancestor))return ['Terrain',ancestor]
  if(/^(Skyline |District |Station |Western district|Museums|Flyovers|Coliseum|Science Museum|South approach)/.test(ancestor))return ['District']
  if(/Handrails|Stair |steps|escalator|balusters/i.test(ancestor))return ['Routes',ancestor]
  if(/University Square/.test(ancestor))return ['University Square',ancestor]
  if(/planting|trunks|trees/i.test(ancestor))return ['Planting',ancestor]
  if(ancestor==='Jockey Club Innovation Tower')return ['Buildings','B365321848401063A0',ancestor]
  return n.parents.length?['Architecture',ancestor]:['Details']
}
function includeSquare(n){
  const a=n.parents[0]||n.name||''
  return /^University Square/.test(a)&&!a.includes('EF and FJ')
}
function fallback(m,n){
  let color=rgb(m.color),rough=m.rough??.78,metal=m.metal??0,opacity=normalized(m.opacity)
  let name=m.name||n.name||n.parents[0]||'Finish'
  if(m.name==='Bronze insulated glass'){
    color=[.103,.182,.214];rough=.25;metal=.31
  }
  if(m.kind==='ShaderMaterial')rough=.61
  if(n.name==='District embankments'&&m.kind==='ShaderMaterial'&&!m.vertexColors)color=[.232,.252,.204]
  if(m.name==='Michael Clinton · water'){color=[.032,.382,.489];rough=.138;metal=.154}
  if(m.name==='Library · clear laminated glass'||m.name==='H Café · clear glass'||m.name==='Tower hall · laminated glass'){color=[.435,.685,.713];rough=.21;metal=.151}
  if(/· glass$/.test(m.name)){rough=.243;metal=.215}
  if(m.kind==='MeshBasicMaterial'&&m.map==null&&!/glass|skylight/i.test(name))name='Illuminated fittings'
  if(m.name==='Laminated skylight'){rough=.13;metal=.16}
  if(!m.name&&!m.vertexColors&&m.map==null&&/Station podium|South approach|Flyovers/.test(n.name))color=[.225,.23,.24]
  return {color,rough,metal,opacity,name,mask:m.mask,double:m.double,transparent:m.transparent}
}
class Asset{
  constructor(data,kind){
    this.high=kind!=='preview'
    this.square=kind==='square'
    this.kind=kind
    this.data=data
    this.nodes=[{name:'PolyU Battleground',children:[]}]
    this.meshes=[]
    this.materials=[]
    this.textures=[]
    this.images=[]
    this.samplers=[]
    this.bufferViews=[]
    this.accessors=[]
    this.buffers=[]
    this.length=0
    this.groups=new Map()
    this.materialKeys=new Map()
    this.textureKeys=new Map()
    this.sampleKeys=new Map()
    this.geometryKeys=new Map()
    this.basis=[]
    this.coordinates=new Map()
    this.imageJobs=[]
    this.faces=0
    this.omitted=0
    this.aligned=0
  }
  add(data,target){
    const item={buffer:0,byteOffset:this.length,byteLength:data.byteLength}
    if(target)item.target=target
    const b=Buffer.from(data.buffer,data.byteOffset,data.byteLength)
    this.buffers.push(b)
    this.length+=b.length
    if(this.length%4){
      const count=4-this.length%4
      this.buffers.push(Buffer.alloc(count))
      this.length+=count
    }
    return this.bufferViews.push(item)-1
  }
  accessor(data,type,position=false){
    const stride={VEC3:3,VEC2:2,VEC4:4,SCALAR:1}[type]
    const count=data.length/stride
    if(!Number.isSafeInteger(count)||count<1)throw Error('Invalid vertex data')
    const item={type,count,componentType:codes[data.constructor.name],bufferView:this.add(data,stride===1?34963:34962)}
    if(data instanceof Uint8Array&&stride>1)item.normalized=true
    if(position){
      const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
      for(let i=0;i<data.length;i++){
        const d=i%3,val=data[i]
        if(!Number.isFinite(val))throw Error('Non-finite vertex')
        if(val<min[d])min[d]=val
        if(val>max[d])max[d]=val
      }
      item.min=min;item.max=max
    }
    return this.accessors.push(item)-1
  }
  group(parts){
    let id=0,prefix=''
    for(const name of parts){
      prefix+='/'+name
      if(!this.groups.has(prefix)){
        const n=this.nodes.push({name,children:[]})-1
        this.nodes[id].children.push(n)
        this.groups.set(prefix,n)
      }
      id=this.groups.get(prefix)
    }
    return id
  }
  texture(ref){
    if(ref==null)return
    const key=typeof ref==='string'?ref:ref.source||ref.data.start
    if(this.textureKeys.has(key))return this.textureKeys.get(key)
    const name=String(typeof ref==='string'?ref:ref.name||ref.source||'Graphic')
    const wrap=typeof ref==='string'?(ref==='brick'?[1000,1000]:[1002,1002]):ref.wrap
    const modes=wrap.map(code=>({1000:10497,1001:33071,1002:33648})[code])
    const skey=modes.join(',')+(ref.linear?' linear':' mipmap')
    if(!this.sampleKeys.has(skey))this.sampleKeys.set(skey,this.samplers.push({wrapS:modes[0],wrapT:modes[1],magFilter:9729,minFilter:ref.linear?9729:9987})-1)
    const index=this.textures.length
    this.textures.push({name,sampler:this.sampleKeys.get(skey),source:index})
    this.textureKeys.set(key,index)
    this.imageJobs.push({name,ref})
    return index
  }
  material(meta,ref){
    const index=this.texture(ref)
    const {color,metal,rough,opacity,name,mask,double,transparent}=meta
    const pbrMetallicRoughness={baseColorFactor:[...color,opacity],metallicFactor:metal,roughnessFactor:rough}
    if(index!=null)pbrMetallicRoughness.baseColorTexture={index}
    const m={name,pbrMetallicRoughness}
    if(this.high){
      const map=fineNormal(root,ref)
      if(map)m.normalTexture={index:this.texture(map)}
    }
    if(meta.occlusion!=null)m.occlusionTexture={index:this.texture(this.data.lighting.mask),texCoord:meta.occlusion,strength:.82}
    if(name==='Illuminated fittings'||name==='lamps')m.emissiveFactor=[.815,.735,.518]
    if(double)m.doubleSided=true
    if(mask>0){m.alphaMode='MASK';m.alphaCutoff=mask}
    else if(transparent||opacity<1)m.alphaMode='BLEND'
    const key=JSON.stringify(m)
    if(!this.materialKeys.has(key))this.materialKeys.set(key,this.materials.push(m)-1)
    return this.materialKeys.get(key)
  }
  fit(positions,matrix){
    if(this.high)return null
    const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
    for(let i=0;i<positions.length;i++){
      const k=i%3,x=positions[i]
      if(!Number.isFinite(x))throw Error('Invalid position')
      min[k]=Math.min(min[k],x)
      max[k]=Math.max(max[k],x)
    }
    const span=Math.max(...max.map((v,k)=>v-min[k]))
    if(span>138||span<.8||Math.abs(new Matrix4().fromArray(matrix).determinant())*Math.pow(span/65534,3)<2e-15)return null
    const center=max.map((v,k)=>(v+min[k])*.5)
    const scale=span*.500001
    const transform=new Matrix4().makeScale(scale/32767,scale/32767,scale/32767).setPosition(...center)
    return {center,scale,transform}
  }
  packed(data,basis){
    const count=data.length/3
    const out=basis?new Int16Array(count*4):new Int8Array(count*4)
    const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
    for(let i=0;i<count;i++){
      for(let k=0;k<3;k++){
        const x=data[i*3+k]
        const v=basis?Math.round((x-basis.center[k])*32767/basis.scale):Math.round(x*127)
        if(!Number.isFinite(x)||Math.abs(v)>(basis?32767:127))throw Error('Invalid packing scale')
        out[i*4+k]=v
        if(basis){
          low[k]=Math.min(low[k],v)
          high[k]=Math.max(high[k],v)
        }
      }
    }
    const view=this.add(out,34962)
    this.bufferViews[view].byteStride=out.BYTES_PER_ELEMENT*4
    const attr={type:'VEC3',count,componentType:codes[out.constructor.name],normalized:!basis,bufferView:view}
    if(basis){attr.min=low;attr.max=high}
    return this.accessors.push(attr)-1
  }
  primitive(geom,material,flip,basis){
    const maps=this.materials[material]
    geom=compactGeometry(geom,flip,maps.pbrMetallicRoughness.baseColorTexture,maps.normalTexture)
    const count=geom.positions.length/3
    let normals=geom.normals
    const attrs={POSITION:basis?this.packed(geom.positions,basis):this.accessor(Float32Array.from(geom.positions),'VEC3',true)}
    if(normals){
      const normalizedArray=new Float32Array(count*3)
      for(let i=0;i<normalizedArray.length;i+=3){
        const l=Math.hypot(normals[i],normals[i+1],normals[i+2])
        if(l>1e-8)for(let j=0;j<3;j++)normalizedArray[i+j]=normals[i+j]/l
        else normalizedArray[i+1]=1
      }
      attrs.NORMAL=this.high?this.accessor(normalizedArray,'VEC3'):this.packed(normalizedArray,null)
      normals=normalizedArray
      if(!this.high)for(let i=0;i<normals.length;i++)normals[i]=Math.round(127*normals[i])/127
    }
    if(geom.uv&&this.materials[material].pbrMetallicRoughness.baseColorTexture){
      const uv=Float32Array.from(geom.uv)
      const tex=this.textures[maps.pbrMetallicRoughness.baseColorTexture.index]
      const sampler=this.samplers[tex.sampler]
      const period=mode=>mode===10497?1:mode===33648?2:0
      const packed=!this.high&&previewCoordinates(uv,geom.index,[period(sampler.wrapS),period(sampler.wrapT)])
      if(packed){
        attrs.TEXCOORD_0=this.accessor(packed.data,'VEC2')
        this.accessors[attrs.TEXCOORD_0].normalized=true
        const k=packed.scale
        if(k!==1){
          const tag=material+'/'+k
          if(!this.coordinates.has(tag)){
            const copy=structuredClone(maps)
            copy.pbrMetallicRoughness.baseColorTexture.extensions={KHR_texture_transform:{scale:[k,k]}}
            this.coordinates.set(tag,this.materials.push(copy)-1)
          }
          material=this.coordinates.get(tag)
        }
      }else attrs.TEXCOORD_0=this.accessor(uv,'VEC2')
    }
    if(geom.shade){
      const at=attrs.TEXCOORD_0==null?'TEXCOORD_0':'TEXCOORD_1'
      attrs[at]=this.accessor(geom.shade,'VEC2')
      this.accessors[attrs[at]].normalized=true
    }
    if(geom.tangent)attrs.TANGENT=this.accessor(geom.tangent,'VEC4')
    if(geom.colors&&!geom.colors.every(x=>x===1)){
      const col=new Uint8Array(count*4)
      for(let i=0;i<count;i++){
        for(let j=0;j<3;j++)col[4*i+j]=colorByte(geom.colors[3*i+j])
        col[4*i+3]=255
      }
      attrs.COLOR_0=this.accessor(col,'VEC4')
    }
    const cls=count<65535?Uint16Array:Uint32Array
    const kept=new cls(geom.index.length)
    let next=0
    const p=geom.positions
    const a=new Vector3(),b=new Vector3(),c=new Vector3(),sum=new Vector3(),tmp=new Vector3()
    const vertex=(v,j)=>{
      v.fromArray(p,3*j)
      if(basis){
        v.x=Math.round((v.x-basis.center[0])*32767/basis.scale)*basis.scale/32767
        v.y=Math.round((v.y-basis.center[1])*32767/basis.scale)*basis.scale/32767
        v.z=Math.round((v.z-basis.center[2])*32767/basis.scale)*basis.scale/32767
      }
      return v
    }
    for(let j=0;j<geom.index.length;j+=3){
      let x=geom.index[j],y=geom.index[j+1],z=geom.index[j+2]
      vertex(a,x)
      vertex(b,y).sub(a)
      vertex(c,z).sub(a)
      b.cross(c)
      if(b.lengthSq()<1e-16){this.omitted++;continue}
      if(normals){
        sum.fromArray(normals,x*3).add(tmp.fromArray(normals,y*3)).add(tmp.fromArray(normals,z*3))
        if(b.dot(sum)<-.7*Math.sqrt(b.lengthSq()*sum.lengthSq())){
          const v=y;y=z;z=v
          this.aligned++
        }
      }
      kept[next++]=x;kept[next++]=y;kept[next++]=z
    }
    this.faces+=next/3
    if(!next)throw Error('Empty primitive '+this.materials[material].name)
    if(next===count&&kept.subarray(0,next).every((v,i)=>v===i))return {attributes:attrs,material}
    return {attributes:attrs,indices:this.accessor(kept.subarray(0,next),'SCALAR'),material}
  }
  make(){
    const {doc,read}=this.data
    for(const n of sharedNodes(doc.nodes,read)){
      if(this.square&&!includeSquare(n))continue
      const data=doc.geometries[n.geo],m=doc.materials[n.mat]
      const entry=n.instances?null:this.data.lighting.sections.get(n.surface)
      const key=n.geo+'-'+n.mat+(entry?n.surface:'')
      const name=n.name||m.name||n.parents.at(-1)||'Surface'
      let mesh=this.geometryKeys.get(key)
      if(mesh==null){
        const g=expand(n,pointsOf(data,read),read)
        const basis=/Letters|lettering/.test(name)?null:this.fit(g.positions,n.matrix)
        let primitives=districtExport(this,n,g,m,data,read,basis)
        if(!primitives&&m.detail){
          const sections=metricSurfaces(n,g,m.detail)
          primitives=sections.map(p=>{
            const material=this.material({name:'PolyU · '+p.name,color:meters[p.name],rough:.915,metal:0,opacity:1,double:true},p.name)
            return this.primitive(p,material,true,basis)
          })
        }else if(!primitives){
          const tex=doc.textures[m.map]
          const desc=fallback(m,n)
          this.data.lighting.apply(g,entry,desc,this.high,!!tex)
          const material=this.material(desc,tex)
          primitives=[this.primitive(g,material,tex?.flip,basis)]
        }
        mesh=this.meshes.push({name,primitives})-1
        this.basis[mesh]=basis
        if(!n.instances)this.geometryKeys.set(key,mesh)
      }else for(const p of this.meshes[mesh].primitives)this.faces+=this.accessors[p.indices??p.attributes.POSITION].count/3
      const node={name,mesh}
      if(this.basis[mesh])node.matrix=new Matrix4().fromArray(n.matrix).multiply(this.basis[mesh].transform).toArray()
      else if(n.matrix.some((v,i)=>Math.abs(v-(i%5===0?1:0))>1e-10))node.matrix=n.matrix
      const id=this.group(groupsFor(n))
      const nodeId=this.nodes.push(node)-1
      this.nodes[id].children.push(nodeId)
    }
  }
  async convert({name,ref}){
    if(ref.encode)return ref.encode()
    let input
    if(ref.data)input=this.data.read(ref.data)
    else input=path.join(root,'sources','materials',path.basename(ref.source||ref)+'.png')
    const im=sharp(input)
    const info=await im.metadata()
    const max=this.high?4096:1024
    if(Math.max(info.width,info.height)>max)im.resize({width:max,height:max,fit:'inside',withoutEnlargement:true})
    const png=info.hasAlpha
    const bytes=await (png?im.png(this.high?{compressionLevel:8}:{palette:true,compressionLevel:9,quality:97,effort:7}):im.jpeg({quality:this.high?93:84,chromaSubsampling:this.high?'4:4:4':'4:2:0'})).toBuffer()
    return {name,mimeType:png?'image/png':'image/jpeg',bytes}
  }
  async embed(){
    for(let i=0;i<this.imageJobs.length;i+=5){
      const batch=await Promise.all(this.imageJobs.slice(i,i+5).map(job=>this.convert(job)))
      for(const {name,mimeType,bytes} of batch)this.images.push({name,mimeType,bufferView:this.add(bytes)})
    }
  }
  serialize(){
    const copyright='3D Visualisation Map, Buildings and Terrain: Lands Department, The Government of the Hong Kong SAR, CSDI Portal / Open3Dhk. Source rights retained by the Government and relevant organisations.'
    const extras={origin:[836560,818350,0],horizontalCRS:'EPSG:2326',elevation:'HKPD',axis:'east, up, south',units:'metres',terms:'https://portal.csdi.gov.hk/csdi-webpage/doc/TNC',quality:this.kind,triangles:this.faces}
    const doc={asset:{version:'2.0',copyright,extras},scene:0,scenes:[{name:this.square?'PolyU Battleground · Canopy':'PolyU Battleground · City',nodes:[0]}],buffers:[{byteLength:this.length}]}
    const used=new Map(),chosen=[]
    for(const mesh of this.meshes)for(const part of mesh.primitives){
      if(!used.has(part.material))used.set(part.material,chosen.push(this.materials[part.material])-1)
      part.material=used.get(part.material)
    }
    this.materials=chosen
    for(const key of ['nodes','meshes','materials','textures','images','samplers','bufferViews','accessors'])doc[key]=this[key]
    if(!this.high)doc.extensionsUsed=doc.extensionsRequired=['KHR_mesh_quantization']
    if(this.coordinates.size)doc.extensionsUsed.push('KHR_texture_transform')
    const json=pad(Buffer.from(JSON.stringify(doc)),32)
    return Buffer.concat([Buffer.from('glTF'),u32(2),u32(28+json.length+this.length),u32(json.length),Buffer.from('JSON'),json,u32(this.length),Buffer.from('BIN\0'),...this.buffers])
  }
}
export async function build(directory,target,kind){
  const scene=new Asset(input(directory),kind)
  scene.make()
  console.log(kind,'geometry',scene.meshes.length,scene.faces,scene.length,scene.textures.length)
  await scene.embed()
  const bytes=scene.serialize()
  const {issues}=await validator.validateBytes(new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.length),{maxIssues:2000})
  const messages=issues.messages.filter(i=>i.severity<2).slice(0,5)
  const result={kind,bytes:bytes.length,meshes:scene.meshes.length,triangles:scene.faces,skipped:scene.omitted,winding:scene.aligned,images:scene.images.length,errors:issues.numErrors,warnings:issues.numWarnings,messages}
  console.log(JSON.stringify(result))
  if(issues.numErrors||issues.numWarnings)throw Error('GLB did not pass validation')
  fs.mkdirSync(path.dirname(target),{recursive:true})
  fs.writeFileSync(target+'.part',bytes)
  fs.renameSync(target+'.part',target)
}
