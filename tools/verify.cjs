const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),validator=require('gltf-validator')
const base=path.resolve(process.argv[2]||'site/models')
const list=JSON.parse(fs.readFileSync(path.join(base,'index.json')))
function verifyTerrain(data,offset,d,f){
  const matrix=d.nodes[0].matrix
  assert.deepEqual(matrix.slice(0,12),[1,0,0,0,0,0,-1,0,0,1,0,0])
  assert.equal(matrix[12],Number(f.id.slice(1,6))+800000+375-836560)
  assert.equal(matrix[14],818350-Number(f.id.slice(6,11))-800000-300)
  const values=i=>{
    const a=d.accessors[i],view=d.bufferViews[a.bufferView]
    assert.equal(a.componentType,5126)
    return new Float32Array(data.buffer,data.byteOffset+offset+view.byteOffset+(a.byteOffset||0),view.byteLength/4)
  }
  for(const p of d.meshes.flatMap(m=>m.primitives)){
    const xyz=values(p.attributes.POSITION),uv=values(p.attributes.TEXCOORD_0)
    assert.equal(xyz.length/3,uv.length/2)
    assert(d.materials[p.material].extras.detail.startsWith(f.id))
    for(let i=0;i<uv.length/2;i++){
      const u=uv[2*i],v=uv[2*i+1]
      assert(u>=0&&u<=1&&v>=0&&v<=1)
      assert(Math.abs(u-.5-xyz[3*i]/750)<.003&&Math.abs(v-.5+xyz[3*i+1]/600)<.003,f.id+' terrain UV')
    }
  }
}
async function verify(){
  let bytes=0,triangles=0,errors=0
  const names=new Set(),used=new Set()
  assert(list.length>0)
  for(const f of list){
    assert(!names.has(f.id));names.add(f.id)
    const data=fs.readFileSync(path.join(base,f.id+'.glb'))
    assert.equal(f.bytes,data.length)
    const size=data.readUInt32LE(12)
    const d=JSON.parse(data.subarray(20,size+20))
    assert.equal(d.asset.extras.sourceID,f.id)
    assert.deepEqual(d.asset.extras.origin,[836560,818350,0])
    assert(d.asset.copyright.includes('Lands Department'))
    const count=d.meshes.flatMap(m=>m.primitives).reduce((s,p)=>s+d.accessors[p.indices].count/3,0)
    assert.equal(count,f.triangles)
    const check=await validator.validateBytes(new Uint8Array(data),{maxIssues:100})
    if(check.issues.numErrors)console.error(f.id,check.issues.messages.slice(0,3))
    errors+=check.issues.numErrors
    for(const key of ['images','textures','samplers'])assert(!d[key],f.id+' contains a raster survey')
    if(f.id.startsWith('T'))verifyTerrain(data,size+28,d,f)
    const entries=new Set()
    for(const mat of d.materials){
      const name=mat.extras?.detail
      assert(!mat.pbrMetallicRoughness.baseColorTexture)
      assert(name&&path.basename(name)===name&&name.startsWith(f.id+'_')&&/\.(jpe?g|png)$/i.test(name),String(name))
      entries.add(name)
      used.add(name)
    }
    assert.equal(entries.size,f.surveys)
    triangles+=f.triangles;bytes+=f.bytes
  }
  assert.equal(errors,0)
  assert.equal(used.size,422)
  assert.equal(fs.readdirSync(base).filter(n=>n.endsWith('.glb')).length,names.size)
  console.log({models:list.length,triangles,geometryBytes:bytes,surveys:used.size,errors})
}
verify().catch(e=>{console.error(e);process.exitCode=1})
