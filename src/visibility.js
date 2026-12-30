import {Matrix4,Vector3,Box3,Frustum} from 'three'
import {arenaScreen} from './arena-screen.js'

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

function shade(origin,planes){
  let count=0
  for(const wall of walls){
    const [a,depth,l,r,b,t]=wall
    const x=a===2?origin.x:origin.z
    const y=origin.y
    const z=a===2?origin.z:origin.x
    const d=depth-z,abs=Math.abs(d)
    if(abs<.3)continue
    const n=planes[count++]
    n.v=a===2
    n.front=d>0
    n.depth=depth
    n.x=x;n.y=y;n.z=z
    n.left=(l-x)/abs;n.right=(r-x)/abs
    n.bottom=(b-y)/abs;n.top=(t-y)/abs
  }
  return count
}

function covered(lo,hi,planes,count){
  for(let i=0;i<count;i++){
    const p=planes[i]
    const near=p.v?lo.z:lo.x,far=p.v?hi.z:hi.x
    if(p.front?near<p.depth+.03:far>p.depth-.03)continue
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

const chunk=3*192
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
  const parts=!moving&&count>chunk&&drawRange.start===0&&drawRange.count===Infinity?[]:null
  if(parts){
    for(let start=0;start<count;start+=chunk){
      const part=new Box3(),end=Math.min(count,start+chunk)
      for(let i=start;i<end;i++)part.expandByPoint(corner.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(matrix))
      part.expandByScalar(.054)
      parts.push(part)
      box.union(part)
    }
  }else{
    for(let i=0;i<pos.count;i++)box.expandByPoint(corner.fromBufferAttribute(pos,i).applyMatrix4(matrix))
    box.expandByScalar(moving?1.35:.054)
  }
  return {o,box,reach:o.userData.radius||0,parts,count}
}

export function visibility(scene,camera){
  const items=[],corner=new Vector3()
  const matrix=new Matrix4(),clip=new Matrix4(),position=new Vector3()
  const frustum=new Frustum(),planes=walls.map(()=>({}))
  const used=new Set(),shared=new Set()
  scene.updateMatrixWorld(true)
  scene.traverse(o=>{
    if(!o.isMesh)return
    if(used.has(o.geometry))shared.add(o.geometry)
    used.add(o.geometry)
  })
  scene.traverseVisible(o=>{
    if(!o.isMesh||!o.frustumCulled||o.material.visible===false||o.material.isShaderMaterial&&!o.name.startsWith("Skyline "))return
    matrix.multiplyMatrices(inverse,o.matrixWorld)
    items.push(bounds(o,matrix,corner,!shared.has(o.geometry)))
  })
  function reset(){
    for(const {o,parts} of items){
      o.visible=true
      if(parts)o.geometry.setDrawRange(0,Infinity)
    }
  }
  let screen=null
  reset.setArena=(layout,scale)=>{screen=layout?arenaScreen(layout,basis,scene,scale):null}
  let n=0,inside=false,door=false
  const lo=new Vector3(),hi=new Vector3()
  const visible=b=>clipped(b,frustum,lo,hi)&&(!inside||throughDoor(lo,hi,position,door))&&!covered(lo,hi,planes,n)&&!screen?.hides(lo,hi)
  scene.onBeforeRender=(renderer,scene,eye)=>{
    if(eye!==camera)return reset()
    position.setFromMatrixPosition(eye.matrixWorld).applyMatrix4(inverse)
    clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse).multiply(basis)
    frustum.setFromProjectionMatrix(clip)
    inside=foyer.containsPoint(position)
    door=inside&&frustum.intersectsBox(opening)
    n=shade(position,planes)
    screen?.prepare(position)
    for(const {box,o,reach,parts,count} of items){
      o.visible=(!reach||box.distanceToPoint(position)<reach)&&visible(box)
      if(!o.visible||!parts)continue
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
