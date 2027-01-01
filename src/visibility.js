import {Matrix4,Vector3,Box3,Frustum,BufferGeometry,BufferAttribute,DynamicDrawUsage} from 'three'

const walls=[
  [2,26,-14,17,18.85,60.9],[2,15.2,-13,15.4,18.8,61.4],[2,9.32,-11.73,13.92,12.48,18.17],[2,-10,-15,18,34.2,76],
  [0,15.6,-11,15,34.2,76],[0,-14.9,-11,15,34.2,76],
  [0,-30.6,66,104,11.69,36.5],[0,-41.8,68,106,11.7,36.4],[2,109,-26,11,16.42,36.32],
  [0,22,34.5,50.8,11.54,28.1],[0,22,61.13,105,11.54,28.1],[0,22,50,63,15.51,28.1],[0,53,34,79,11.8,28],[2,37,21.83,65,11.85,27.97],
  [2,63,20.91,65.2,11.86,27.97],[2,87,20.91,50.11,11.83,28.1],
  [2,164,-26,8,11.77,36.1],[0,16,122.9,157,11.69,36.1],[0,-36,123,157,11.75,36.1],
  [2,61,-80,-46,11.7,40.0],[0,-88,69,104,11.66,39.87],[2,114,-80,-46,16.45,40.11],
  [2,114,-80,-60.2,11.61,16.56],[2,110.56,-55,-21.9,11.6,15.9],[2,116.54,-55,-21.9,11.6,15.9],
  [0,35.12,52.1,60,11.48,15.01],[2,51.9,20.1,34.93,11.5,15],[2,60.25,20.1,34.93,11.5,15],
  [0,35.1,34,78,16.1,27.9],[0,-87.3,124,142,11.68,35.7],
  [2,166,-64,-43.2,11.69,36.3],
  [0,-76,-49,-11,11.65,19.86],[0,-46,-49,-11,11.65,19.86],[2,-16,-80,-46,11.62,19.96],
  [0,83.2,-54,-17,17.41,40],[0,83.2,-105,-78,17.5,40],[0,83.2,-162,-121.5,17.34,40],
  [2,-115,36,74,17.7,40],[2,-60,36,74,17.7,40]
]
const basis=new Matrix4().makeRotationY(-.27053)
const inverse=basis.clone().invert()

export function warmGeometry(scene,draw){
  const meshes=[],ranges=new Map()
  try{
    scene.traverseVisible(o=>{
      if(!o.isMesh||o.material.visible===false)return
      if(o.frustumCulled){
        meshes.push(o)
        o.frustumCulled=false
      }
      const g=o.geometry
      if(ranges.has(g)||g.drawRange.count<=3)return
      ranges.set(g,g.drawRange.count)
      g.setDrawRange(g.drawRange.start,3)
    })
    draw()
  }finally{
    for(const o of meshes)o.frustumCulled=true
    for(const [g,count] of ranges)g.setDrawRange(g.drawRange.start,count)
  }
}

export function warmPeripheral(scene,draw,budget=64*1024*1024){
  const candidates=[],enabled=[]
  scene.traverse(o=>{
    if(o.visible||!o.isMesh||!o.frustumCulled||o.material.visible===false)return
    let bytes=o.geometry.index?.array.byteLength??0
    for(const a of Object.values(o.geometry.attributes))bytes+=a.array.byteLength
    const map=o.material.map
    if(map?.isCanvasTexture)bytes+=map.image.width*map.image.height*16/3
    if(bytes>=256*1024)candidates.push({o,bytes})
  })
  candidates.sort((a,b)=>b.bytes-a.bytes)
  try{
    for(const {o,bytes} of candidates){
      if(bytes>budget)continue
      budget-=bytes
      o.visible=true
      enabled.push(o)
    }
    return draw()
  }finally{
    for(const o of enabled)o.visible=false
  }
}

function shade(origin,planes){
  let count=0
  for(const wall of walls){
    const [a,depth,l,r,b,t]=wall
    const x=a===2?origin.x:origin.z
    const y=origin.y
    const z=a===2?origin.z:origin.x
    const d=depth-z,abs=Math.abs(d)
    if(abs<.6)continue
    const n=planes[count++]
    n.v=a===2
    n.front=d>0
    n.depth=depth
    n.x=x;n.y=y;n.z=z
    n.left=(l+.14-x)/abs;n.right=(r-.14-x)/abs
    n.bottom=(b+.12-y)/abs;n.top=(t-.12-y)/abs
  }
  return count
}

function covered(lo,hi,planes,count){
  for(let i=0;i<count;i++){
    const p=planes[i]
    const near=p.v?lo.z:lo.x,far=p.v?hi.z:hi.x
    if(p.front?near<p.depth+.15:far>p.depth-.15)continue
    const a=p.front?near-p.z:p.z-far,b=p.front?far-p.z:p.z-near
    if(lo.y<p.y+p.bottom*(p.bottom>0?b:a))continue
    if(hi.y>p.y+p.top*(p.top<0?b:a))continue
    if((p.v?lo.x:lo.z)<p.x+p.left*(p.left>0?b:a))continue
    if((p.v?hi.x:hi.z)>p.x+p.right*(p.right<0?b:a))continue
    return true
  }
  return false
}

function clipped(box,frustum,lo,hi){
  lo.copy(box.min)
  hi.copy(box.max)
  for(const p of frustum.planes){
    const {x,y,z}=p.normal
    const a=x>0?hi.x:lo.x,b=y>0?hi.y:lo.y,c=z>0?hi.z:lo.z
    const d=x*a+y*b+z*c+p.constant+.012
    if(d<0)return false
    if(x>0)lo.x=Math.max(lo.x,a-d/x)
    else if(x<0)hi.x=Math.min(hi.x,a-d/x)
    if(y>0)lo.y=Math.max(lo.y,b-d/y)
    else if(y<0)hi.y=Math.min(hi.y,b-d/y)
    if(z>0)lo.z=Math.max(lo.z,c-d/z)
    else if(z<0)hi.z=Math.min(hi.z,c-d/z)
  }
  return true
}

const foyer=new Box3(new Vector3(20.5,11.69,52.32),new Vector3(34.61,14.68,59.81))
const opening=new Box3(new Vector3(19.93,11.26,51.8),new Vector3(20.17,15.19,60.33))
function throughDoor(lo,hi,eye,canSeeDoor){
  if(hi.x>19.86&&lo.x<35.27&&hi.z>51.73&&lo.z<60.41&&hi.y>11.19&&lo.y<15.26)return true
  if(!canSeeDoor||lo.x>20.17)return false
  const distance=(eye.x-lo.x)/(eye.x-20.17)
  return lo.y<eye.y+(15.19-eye.y)*distance&&hi.y>eye.y+(11.26-eye.y)*distance&&
    lo.z<eye.z+(60.33-eye.z)*distance&&hi.z>eye.z+(51.8-eye.z)*distance
}

const chunk=3*192,batch=3*24
function regions(g,matrix,corner,size){
  const pos=g.attributes.position,index=g.index,count=index?index.count:pos.count
  const parts=[]
  for(let start=0;start<count;start+=size){
    const part=new Box3(),end=Math.min(count,start+size)
    for(let i=start;i<end;i++)part.expandByPoint(corner.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(matrix))
    parts.push(part.expandByScalar(.054))
  }
  return parts
}

function bounds(o,matrix,corner,unique){
  const box=new Box3()
  if(o.isInstancedMesh){
    o.computeBoundingBox()
    box.copy(o.boundingBox).applyMatrix4(matrix).expandByScalar(.045)
    return {o,box,reach:o.userData.radius||0}
  }
  const moving=o.material.map?.isCanvasTexture||o.name.endsWith('hand')
  if(!unique){
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
    box.copy(o.geometry.boundingBox).applyMatrix4(matrix).expandByScalar(moving?1.35:.054)
    return {o,box,reach:o.userData.radius||0}
  }
  const {index,attributes,drawRange}=o.geometry
  const pos=attributes.position,count=index?index.count:pos.count
  const parts=!moving&&!o.material.transparent&&count>chunk&&drawRange.start===0&&drawRange.count===Infinity?
    regions(o.geometry,matrix,corner,chunk):null
  if(parts){
    for(const part of parts)box.union(part)
  }else{
    for(let i=0;i<pos.count;i++)box.expandByPoint(corner.fromBufferAttribute(pos,i).applyMatrix4(matrix))
    box.expandByScalar(moving?1.35:.054)
  }
  return {o,box,reach:o.userData.radius||0,parts,count}
}

function* sceneBounds(scene,prepare){
  const used=new Set(),shared=new Set(),meshes=[]
  const matrix=new Matrix4(),corner=new Vector3()
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
    if(!o.isMesh)return
    if(used.has(o.geometry))shared.add(o.geometry)
    used.add(o.geometry)
  })
  scene.traverseVisible(o=>{
    if(!o.isMesh||!o.frustumCulled||o.material.visible===false||o.material.isShaderMaterial&&!o.name.startsWith('Skyline '))return
    meshes.push(o)
  })
  for(const o of meshes){
    matrix.multiplyMatrices(inverse,o.matrixWorld)
    const item=bounds(o,matrix,corner,!shared.has(o.geometry))
    if(prepare)prepare(item,matrix,corner)
    yield item
  }
}

export function visibility(scene,camera){
  return attach(scene,camera,Array.from(sceneBounds(scene)))
}

function reducedDetail(item,optimizer){
  const {o,count}=item,m=o.material
  const name=o.name||o.parent.name
  const limit=/^(Letters · |.* · (fittings|enamel|frame[s]?|balusters)$)|canopy fittings/.test(name)?62:
    /ferns|sprays|Pendulous foliage|Street · bark|branches and roots|grass blades|shrubs/i.test(name)?79:
    /^Veteran trees · trunks/.test(name)?139:0
  if(limit)item.cutoff={limit,close:true}
  const g=o.geometry,p=g.attributes.position
  if(o.isInstancedMesh&&name.endsWith('Street · foliage')&&g.index?.count%6===0){
    const parts=g.index.array,subset=[]
    for(let j=0;j<parts.length;j+=18){
      for(let k=0;k<6;k++)subset.push(parts[j+k])
    }
    item.detail=detailIndex(g,new parts.constructor(subset),.512)
    return
  }
  if(!optimizer||!count||count<576||m.transparent||o.isInstancedMesh||g.groups.length||m.displacementMap||
    m.map?.isCanvasTexture||g.drawRange.start||g.drawRange.count!==Infinity||
    !(p?.array instanceof Float32Array)||p.itemSize!==3||count%3!==0)return
  if(limit&&(/Letters · |enamel|balusters/.test(name)||m.alphaTest>0))return
  const index=g.index?.array??Uint32Array.from({length:p.count},(_,i)=>i)
  const scale=o.matrixWorld.getMaxScaleOnAxis()
  const ground=m.userData.detail?.startsWith('T')||name==='District embankments'
  const tolerance=limit?.075:ground?.118:.274
  const target=3*Math.max(8,Math.floor(index.length*.012))
  const [ids,error]=optimizer.simplify(index,p.array,3,target,tolerance/scale,['ErrorAbsolute','Prune','Permissive'])
  if(ids.length<3||ids.length>index.length*.83)return
  item.detail=detailIndex(g,ids,error*scale)
  if(limit||ids.length<1800)return
  const distant=3*Math.max(8,Math.floor(index.length*.004))
  const [far,deviation]=optimizer.simplify(index,p.array,3,distant,(ground?.46:1.02)/scale,['ErrorAbsolute','Prune','Permissive'])
  if(far.length>=3&&far.length<ids.length*.82)item.detail.distant=detailIndex(g,far,deviation*scale)
}

function detailIndex(g,ids,error){
  const coarse=new BufferGeometry()
  for(const [name,a] of Object.entries(g.attributes))coarse.setAttribute(name,a)
  coarse.setIndex(new BufferAttribute(ids,1))
  coarse.boundingBox=g.boundingBox
  coarse.boundingSphere=g.boundingSphere
  return {coarse,full:g,error}
}

function batches(source,matrix,corner){
  const count=source.index?.count??source.attributes.position.count
  if(count<8*batch||source.groups.length)return
  const parts=regions(source,matrix,corner,batch)
  return {parts,source,count,mask:new Uint8Array(parts.length)}
}

function visibleBatches(group,visible){
  const {parts,source,count,mask}=group
  let first=parts.length,last=-1,total=0,changed=-1,prefix=0
  for(let i=0;i<parts.length;i++){
    const show=visible(parts[i])?1:0
    if(mask[i]!==show){
      if(changed<0){changed=i;prefix=total*batch}
      mask[i]=show
    }
    if(!show)continue
    if(!total)first=i
    last=i
    total++
  }
  if(!total||last-first+1===total){
    group.matching=false
    if(!total)return null
    source.setDrawRange(first*batch,Math.min(count,(last+1)*batch)-first*batch)
    return source
  }
  if(!group.filtered){
    const Index=source.attributes.position.count>65535?Uint32Array:Uint16Array
    group.filtered=detailIndex(source,new Index(count),0).coarse
    group.filtered.index.setUsage(DynamicDrawUsage)
  }
  if(changed>=0){
    const ids=source.index?.array,index=group.filtered.index
    const begin=group.matching?prefix:0
    let n=begin
    for(let i=group.matching?Math.max(changed,first):first;i<=last;i++){
      if(!mask[i])continue
      const end=Math.min(count,(i+1)*batch)
      for(let j=i*batch;j<end;j++)index.array[n++]=ids?ids[j]:j
    }
    if(n>begin){
      const dirty=Math.min(begin,index.updateRanges[0]?.start??begin)
      index.clearUpdateRanges()
      index.addUpdateRange(dirty,n-dirty)
      index.needsUpdate=true
    }
    group.filtered.setDrawRange(0,n)
    group.matching=true
  }
  return group.filtered
}

export async function prepareVisibility(scene,camera,pause,reduced=false){
  const items=[]
  let optimizer
  if(reduced&&globalThis.WebAssembly){
    try{
      const {MeshoptSimplifier}=await import('three/addons/libs/meshopt_simplifier.module.js')
      if(MeshoptSimplifier.supported){await MeshoptSimplifier.ready;optimizer=MeshoptSimplifier}
    }catch{optimizer=null}
  }
  const prepare=reduced?(item,matrix,corner)=>{
    const bounds=item.o.isInstancedMesh?item.o:item.o.geometry
    if(!bounds.boundingSphere)bounds.computeBoundingSphere()
    reducedDetail(item,optimizer)
    if(!item.parts||item.o.material.displacementMap)return
    item.batches=batches(item.o.geometry,matrix,corner)
    for(const level of [item.detail,item.detail?.distant]){
      if(level)level.batches=batches(level.coarse,matrix,corner)
    }
  }:null
  let next=performance.now()+10
  for(const item of sceneBounds(scene,prepare)){
    items.push(item)
    if(performance.now()<next)continue
    await pause()
    next=performance.now()+10
  }
  return attach(scene,camera,items,reduced)
}

function attach(scene,camera,items,reduced=false){
  const clip=new Matrix4(),position=new Vector3()
  const frustum=new Frustum(),planes=walls.map(()=>({}))
  function reset(){
    for(const {o,parts,detail,batches} of items){
      o.visible=true
      if(detail){o.geometry=detail.full;detail.level=null}
      else if(batches)o.geometry=batches.source
      if(parts)o.geometry.setDrawRange(0,Infinity)
    }
  }
  let n=0,inside=false,door=false,previous=false
  const lo=new Vector3(),hi=new Vector3()
  const visible=b=>clipped(b,frustum,lo,hi)&&(!inside||throughDoor(lo,hi,position,door))&&!covered(lo,hi,planes,n)
  scene.onBeforeRender=(renderer,scene,eye)=>{
    if(eye!==camera&&!eye.passageProjection)return reset()
    position.setFromMatrixPosition(eye.matrixWorld).applyMatrix4(inverse)
    clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse).multiply(basis)
    frustum.setFromProjectionMatrix(clip)
    inside=!eye.passageProjection&&foyer.containsPoint(position)
    door=inside&&frustum.intersectsBox(opening)
    n=eye.passageProjection?0:shade(position,planes)
    const focal=eye.passageProjection||eye.projectionMatrix.elements[5]
    const pixels=.5*(renderer?.domElement?.height||540)*focal
    const coarse=typeof reduced==='function'?reduced():reduced
    if(previous&&!coarse)reset()
    previous=coarse
    const zoom=Math.min(4,Math.max(.85,focal*.733))
    for(const {box,o,reach,parts,count,detail,cutoff,batches} of items){
      const distance=reach||detail||cutoff?box.distanceToPoint(position):0
      if(cutoff)cutoff.close=!coarse||distance<cutoff.limit*zoom*(cutoff.close?1.11:.89)
      o.visible=(!cutoff||cutoff.close)&&(!reach||distance<reach)&&visible(box)
      if(!o.visible)continue
      let level=null
      if(detail){
        const radius=Math.max(cutoff?11:21,detail.error*pixels*.565)
        if(coarse&&distance>radius*(detail.level?.91:1.08)){
          const far=detail.distant
          level=far&&distance>Math.max(62,far.error*pixels*.53)*(detail.level===far?.91:1.08)?far:detail
        }
        detail.level=level
        o.geometry=level?level.coarse:detail.full
      }
      const group=level?level.batches:batches
      if(coarse&&group){
        const visibleGeometry=visibleBatches(group,visible)
        if(visibleGeometry)o.geometry=visibleGeometry
        else o.visible=false
        continue
      }
      if(level||!parts)continue
      let first=0,last=parts.length-1
      while(first<=last&&!visible(parts[first]))first++
      if(first>last){
        o.visible=false
        continue
      }
      while(last>first&&!visible(parts[last]))last--
      o.geometry.setDrawRange(first*chunk,Math.min(count,(last+1)*chunk)-first*chunk)
    }
  }
  return reset
}
