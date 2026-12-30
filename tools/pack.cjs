const fs=require('node:fs'),path=require('node:path')
const cache=path.resolve(process.argv[2]||'sources')
const out=process.env.MODELS?path.resolve(process.env.MODELS):path.resolve(__dirname,'../site/models')
const source="Lands Department, The Government of the Hong Kong SAR, CSDI Portal / Open3Dhk. Government and relevant organisations retain their intellectual property rights."
const pad=(b,c=0)=>Buffer.concat([b,Buffer.alloc((4-b.length%4)%4,c)])
const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
const from=name=>{if(path.basename(name)!==name)throw Error('invalid path');return path.join(cache,name)}
async function convert(name){
  const id=path.parse(name).name
  const d=JSON.parse(fs.readFileSync(from(name)))
  if(!fs.existsSync(from(d.buffers[0].uri)))throw Error('Missing geometry: '+name)
  const m=d.nodes[0].matrix
  if(!m || !Number.isFinite(m[12]))throw Error(name)
  m[12]-=836560
  m[14]+=818350
  d.asset={version:'2.0',copyright:source,extras:{origin:[836560,818350,0],horizontalCRS:'EPSG:2326',elevation:'HKPD',sourceID:id}}
  const bin=[require('./geometry.cjs')(d,fs.readFileSync(from(d.buffers[0].uri)),id[0]==='T')]
  let length=bin[0].length
  const old=d.images,tex=d.textures
  const images=new Set()
  for(const mat of d.materials){
    const p=mat.pbrMetallicRoughness
    const original=old[tex[p.baseColorTexture.index].source].uri
    if(!fs.existsSync(from(original)))throw Error('Missing survey '+original)
    images.add(original)
    mat.extras={detail:original}
    p.metallicFactor=0
    p.roughnessFactor=.91
    delete p.baseColorTexture
  }
  if(images.size!==old.length)throw Error('Invalid survey mapping '+id)
  delete d.images
  delete d.textures
  delete d.samplers
  delete d.extensionsUsed
  delete d.extensionsRequired
  d.buffers=[{byteLength:length}]
  const meta=pad(Buffer.from(JSON.stringify(d)),32)
  const glb=Buffer.concat([Buffer.from('glTF'),u32(2),u32(28+meta.length+length),u32(meta.length),Buffer.from('JSON'),meta,u32(length),Buffer.from('BIN\0'),...bin])
  const target=path.join(out,id+'.glb')
  if(!fs.existsSync(target)||!fs.readFileSync(target).equals(glb))fs.writeFileSync(target,glb)
  return {id,bytes:glb.length,surveys:images.size,triangles:d.meshes.flatMap(x=>x.primitives).reduce((s,p)=>s+d.accessors[p.indices].count/3,0)}
}
async function main(){
  const terrainOnly=process.argv.includes('--terrain')
  const index=path.join(out,'index.json')
  const list=terrainOnly?JSON.parse(fs.readFileSync(index)).filter(r=>!r.id.startsWith('T')):[]
  fs.mkdirSync(out,{recursive:true})
  for(const name of fs.readdirSync(cache).sort()){
    if(!name.endsWith('.gltf')||terrainOnly&&!name.startsWith('T'))continue
    const item=await convert(name)
    if(item)list.push(item)
  }
  list.sort((a,b)=>b.triangles-a.triangles)
  if(list.filter(r=>r.id.startsWith('T')).length!==3)throw Error('Expected three terrain sheets')
  fs.writeFileSync(index+'.part',JSON.stringify(list,null,2))
  fs.renameSync(index+'.part',index)
  console.log(list.length,list.reduce((s,x)=>s+x.bytes,0),list.reduce((s,x)=>s+x.triangles,0),list.reduce((s,x)=>s+x.surveys,0))
}
main().catch(e=>{console.error(e);process.exitCode=1})
