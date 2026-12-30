import {Matrix4,Raycaster,Vector3} from 'three'

function floorCovered(scene,layout,world){
  if(layout.id!=='canopy')return true
  const floor=scene.getObjectByName('University Square · lawn')
  if(!floor||floor.material.transparent||floor.material.alphaTest>0||!floor.material.depthWrite)return false
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),.998,1.002)
  for(const side of [-1,1])for(const end of [-1,1]){
    ray.ray.origin.set((layout.width+.015)*side,0,(layout.depth+.015)*end).applyMatrix4(world)
    ray.ray.origin.y++
    if(!ray.intersectObject(floor,false).length)return false
  }
  return true
}

export function arenaScreen(layout,basis,scene,scale=1){
  const [x,y,z,angle,local]=layout.origin
  const world=new Matrix4().makeRotationY(angle)
  if(local)world.multiply(new Matrix4().makeTranslation(x,y,z))
  else world.setPosition(x,y,z)
  world.scale(new Vector3(scale,scale,scale))
  const floor=floorCovered(scene,layout,world)
  const e=world.invert().multiply(basis).elements
  const panels=[],faces=[[],[],[],[]]
  const {width,depth}=layout
  const sealHeight=.024*Math.hypot(width,depth)+.04
  let ox,oy,oz,rx,lx,rz,lz,valid,px,py,pz
  const panel=(axis,d,lo,hi,bottom,top)=>panels.push({axis,d,lo,hi,bottom,top,near:0,left:0,right:0,b:0,t:0})
  for(const b of layout.blocks){
    if(b.style==='tree'||b.style==='bench')continue
    const x0=b.x0+.084,x1=b.x1-.084,z0=b.z0+.084,z1=b.z1-.084
    if(x1<=x0||z1<=z0)continue
    const y=b.y0===0?.001:b.y0+.045,h=b.y1-.056
    panel(0,x0,z0,z1,y,h)
    panel(0,x1,z0,z1,y,h)
    panel(2,z0,x0,x1,y,h)
    panel(2,z1,x0,x1,y,h)
  }
  for(const sign of [-1,1]){
    panel(0,width*sign,-depth,depth,floor?-Infinity:0,1.302)
    panel(2,depth*sign,-width,width,floor?-Infinity:0,1.302)
  }
  const compare=(a,b)=>a.left-b.left
  function prepare(position){
    if(position.x===px&&position.y===py&&position.z===pz)return
    px=position.x;py=position.y;pz=position.z
    ox=position.x*e[0]+position.z*e[8]+e[12]
    oy=position.y*e[5]+e[13]
    oz=position.x*e[2]+position.z*e[10]+e[14]
    rx=width-ox;lx=width+ox;rz=depth-oz;lz=depth+oz
    valid=Math.min(lx,rx,lz,rz,oy)>.17
    if(!valid)return
    for(const list of faces)list.length=0
    for(const p of panels){
      const base=p.axis?ox:oz
      const d=p.d-(p.axis?oz:ox),distance=Math.abs(d)
      if(distance<.185)continue
      p.near=distance+.095
      p.left=(p.lo-base)/distance
      p.right=(p.hi-base)/distance
      p.b=floor&&p.bottom===.001&&oy>sealHeight?-Infinity:(p.bottom-oy)/distance
      p.t=(p.top-oy)/distance
      faces[p.axis+Number(d<0)].push(p)
    }
    for(const list of faces)list.sort(compare)
  }
  function covered(list,near,far,lo,hi,bottom,top){
    if(near<.219)return false
    let left=lo/(lo<0?near:far)
    const right=hi/(hi>0?near:far)
    const low=bottom/(bottom<0?near:far),high=top/(top>0?near:far)
    for(let i=0;i<list.length;i++){
      const s=list[i]
      if(s.left>left)return false
      if(s.right<=left||s.near>=near||s.t<high||s.b>low)continue
      if(s.right>=right)return true
      left=s.right
    }
    return false
  }
  function hides(min,max){
    if(!valid)return false
    const x=(min.x+max.x)*.5,z=(min.z+max.z)*.5
    const dx=(max.x-min.x)*.5,dz=(max.z-min.z)*.5
    const u=x*e[0]+z*e[8]+e[12]-ox,v=x*e[2]+z*e[10]+e[14]-oz
    const du=Math.abs(e[0])*dx+Math.abs(e[8])*dz+.015
    const dv=Math.abs(e[2])*dx+Math.abs(e[10])*dz+.015
    const x0=u-du,x1=u+du,z0=v-dv,z1=v+dv
    const low=min.y*e[5]+e[13]-oy-.015,high=max.y*e[5]+e[13]-oy+.015
    if(floor&&(high+oy<-.01||x0>rx||-x1>lx||z0>rz||-z1>lz)){
      if(oy<=1.302?high+oy<1.302:high<(1.302-oy)*Math.max(1,x1/rx,-x0/lx,z1/rz,-z0/lz))return true
    }
    return (x0>0?covered(faces[0],x0,x1,z0,z1,low,high):x1<0&&covered(faces[1],-x1,-x0,z0,z1,low,high))||
           (z0>0?covered(faces[2],z0,z1,x0,x1,low,high):z1<0&&covered(faces[3],-z1,-z0,x0,x1,low,high))
  }
  return {prepare,hides}
}
