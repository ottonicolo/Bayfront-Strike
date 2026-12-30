import * as T from 'three'

const installed=new WeakMap()

function streets(position,source,span){
  const sections=[]
  let box=new T.Box3(),start=0,x=0,z=0
  const corner=new T.Vector3()
  function finish(end){
    sections.push({local:box,bounds:new T.Box3(),indices:source.subarray(start,end),visible:true})
    box=new T.Box3()
    start=end
  }
  for(let i=0;i<source.length;i+=6){
    const a=source[i],b=source[i+2]
    const u=(position.getX(a)+position.getX(b))*.5
    const v=(position.getZ(a)+position.getZ(b))*.5
    if(!i||Math.abs(x-u)>span||Math.abs(z-v)>span){
      if(i)finish(i)
      x=u;z=v
    }
    const end=Math.min(i+6,source.length)
    for(let j=i;j<end;j++)box.expandByPoint(corner.fromBufferAttribute(position,source[j]))
  }
  finish(source.length)
  return sections
}

function partition(mesh,span){
  const g=mesh.geometry,index=g.index,buffer=index.array,source=buffer.slice()
  const sections=streets(g.attributes.position,source,span)
  const matrix=new T.Matrix4().makeScale(0,0,0)
  index.setUsage(T.DynamicDrawUsage)
  let restore=false
  function upload(start,end){
    g.setDrawRange(0,end)
    if(end<=start)return
    const dirty=Math.min(start,index.updateRanges[0]?.start??start)
    index.clearUpdateRanges()
    index.addUpdateRange(dirty,end-dirty)
    index.needsUpdate=true
  }
  function pack(first,start){
    let offset=start
    for(let i=first;i<sections.length;i++){
      const r=sections[i]
      if(!r.visible)continue
      buffer.set(r.indices,offset)
      offset+=r.indices.length
    }
    upload(start,offset)
  }
  mesh.onBeforeShadow=()=>{
    restore=g.drawRange.count<source.length
    if(!restore)return
    buffer.set(source)
    upload(0,source.length)
  }
  mesh.onAfterShadow=()=>{
    if(restore)pack(0,0)
    restore=false
  }
  return frustum=>{
    mesh.updateWorldMatrix(false,false)
    if(!matrix.equals(mesh.matrixWorld)){
      matrix.copy(mesh.matrixWorld)
      for(const r of sections)r.bounds.copy(r.local).applyMatrix4(matrix).expandByScalar(.42)
    }
    let first=sections.length,start=0
    for(let i=0;i<sections.length;i++){
      const r=sections[i]
      const visible=!frustum||frustum.intersectsBox(r.bounds)
      if(visible!==r.visible){
        r.visible=visible
        first=Math.min(i,first)
      }
      if(i<first&&visible)start+=r.indices.length
    }
    if(first<sections.length)pack(first,start)
  }
}

export function campusCulling(group,compact=false){
  if(installed.has(group))return installed.get(group)
  const batches=[],owners=new Map()
  group.traverse(m=>{
    const index=m.geometry?.index
    if(index)owners.set(index,owners.has(index)?null:m)
  })
  for(const m of group.children){
    if(!m.isMesh||m.isInstancedMesh||m.isSkinnedMesh||m.isBatchedMesh)continue
    if(!m.name.startsWith('Campus · ')&&!m.name.startsWith('Plaza · ')&&m.name!=='Harbor · hills')continue
    const g=m.geometry
    if(owners.get(g.index)!==m||g.index.count<5400||g.index.count%3||!g.attributes.position)continue
    if(g.groups.length||g.drawRange.start||g.drawRange.count<g.index.count||g.morphAttributes.position)continue
    if(Array.isArray(m.material)||m.material.transparent||m.material.wireframe)continue
    if(m.onBeforeShadow!==T.Mesh.prototype.onBeforeShadow||m.onAfterShadow!==T.Mesh.prototype.onAfterShadow)continue
    batches.push(partition(m,compact?32:26))
  }
  function update(frustum){
    group.updateWorldMatrix(true,false)
    for(let i=0;i<batches.length;i++)batches[i](frustum)
  }
  installed.set(group,update)
  return update
}
