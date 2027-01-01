import * as T from 'three'
import {building,buildings} from './places.js'
import {storey} from './storeys.js'

const aperture=new T.Sphere(new T.Vector3(),1.61)
export function opening(game,eye,clip){
  const a=game.view,inside=a.inside
  if(a.drop&&a.drop.stage!=='landed')return null
  let best=inside?Infinity:15*15,visible=null
  function probe(h,roof){
    const gate=roof?h.plan.hatch:h.door
    const dx=eye.x-gate.x,dz=eye.z-gate.z,dy=eye.y-gate.y-1.05
    const dist=dx*dx+dz*dz+dy*dy
    if(dist>best||Math.abs(dy)>3.1)return
    const depth=dx*h.plan.s+dz*h.plan.c
    if(inside?depth>.005:depth<-.005)return
    aperture.center.set(gate.x,gate.y+1.05,gate.z)
    if(!clip.intersectsSphere(aperture))return
    visible={h,gate,roof,inside};best=dist
  }
  if(a.place){
    const h=building(game.arena,a.place)
    if(!h)return null
    const i=inside?storey(h,a.position):h.floors
    if(!i||i===h.floors)probe(h,i===h.floors)
  }else for(const h of buildings(game.arena))probe(h,false)
  return visible
}

const plane=new T.Plane(),view=new T.Vector4(),q=new T.Vector4(),center=new T.Vector3(),normal=new T.Vector3()
export function throughCamera(camera,field,door,other=new T.PerspectiveCamera()){
  const {gate,h,inside}=door
  other.copy(camera,false)
  center.set(gate.x,gate.y+1.05,gate.z).applyMatrix4(field.group.matrixWorld)
  normal.set(h.plan.s,0,h.plan.c).transformDirection(field.group.matrixWorld)
  if(!inside)normal.negate()
  center.addScaledVector(normal,.04)
  plane.setFromNormalAndCoplanarPoint(normal,center).applyMatrix4(other.matrixWorldInverse)
  view.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
  q.set(Math.sign(view.x),Math.sign(view.y),1,1).applyMatrix4(other.projectionMatrixInverse)
  const far=view.dot(q)
  if(far<=.00001)return null
  view.multiplyScalar(2/far)
  const m=other.projectionMatrix.elements
  m[2]=view.x;m[6]=view.y;m[10]=view.z+1;m[14]=view.w
  other.projectionMatrixInverse.copy(other.projectionMatrix).invert()
  return other
}

const frame=new T.Matrix4(),vertex=new T.Vector4()
export function cropDoor(camera,field,door,target){
  const {gate,h,roof}=door
  const {width,height}=target
  const {s,c}=h.plan
  const m=camera.projectionMatrix.elements
  camera.passageProjection=m[5]
  frame.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(field.group.matrixWorld)
  let left=width,right=0,bottom=height,top=0
  for(let k=0;k<4;k++){
    const d=(k&1?1:-1)*(roof?1:1.1)
    vertex.set(gate.x+c*d,gate.y+(k&2?2.1:0),gate.z-s*d,1).applyMatrix4(frame)
    if(vertex.w<=.001){
      left=bottom=0;right=width;top=height
      break
    }
    const x=(vertex.x/vertex.w+1)*width*.5,y=(vertex.y/vertex.w+1)*height*.5
    left=Math.min(left,Math.floor(x)-2)
    right=Math.max(right,Math.ceil(x)+2)
    bottom=Math.min(bottom,Math.floor(y)-2)
    top=Math.max(top,Math.ceil(y)+2)
  }
  left=Math.max(0,left);right=Math.min(width,right)
  bottom=Math.max(0,bottom);top=Math.min(height,top)
  if(left>=right||bottom>=top)return false
  target.viewport.set(left,bottom,right-left,top-bottom)
  target.scissor.copy(target.viewport)
  target.scissorTest=true
  const dx=width-left-right,dy=height-bottom-top
  for(let i=0;i<16;i+=4){
    m[i]=(m[i]*width+dx*m[i+3])/(right-left)
    m[i+1]=(m[i+1]*height+dy*m[i+3])/(top-bottom)
  }
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  return true
}

export function doorView(){
  const camera=new T.PerspectiveCamera(),size=new T.Vector2()
  const savedViewport=new T.Vector4(),savedScissor=new T.Vector4()
  const target={viewport:new T.Vector4(),scissor:new T.Vector4()}
  const surface=new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial({
    colorWrite:false,side:T.DoubleSide,
    vertexShader:`
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=max(-gl_Position.w+.000001,gl_Position.z);
      }`,
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
  }))
  surface.name='Open passage'
  surface.renderOrder=-1000
  surface.frustumCulled=false
  function reset(){
    surface.removeFromParent()
    surface.visible=false
  }
  function warm(r,eye,outside,rooms){
    return Promise.all([r.compileAsync(surface,eye,outside),r.compileAsync(surface,eye,rooms.scene)])
  }
  function sample(scene,draw){
    scene.add(surface)
    surface.visible=true
    try{return draw()}
    finally{reset()}
  }
  function render(r,eye,field,door,outside,rooms,primary){
    reset()
    if(!door||!throughCamera(eye,field,door,camera))return r.render(primary,eye)
    r.getDrawingBufferSize(size)
    target.width=size.x;target.height=size.y
    if(!cropDoor(camera,field,door,target))return r.render(primary,eye)
    const {inside,h,gate,roof}=door
    const enabled=r.getScissorTest(),clear=r.autoClearColor
    r.getViewport(savedViewport)
    r.getScissor(savedScissor)
    const crop=target.viewport.divideScalar(r.getPixelRatio())
    try{
      r.clear(true,true,false)
      r.setViewport(crop)
      r.setScissor(crop)
      r.setScissorTest(true)
      r.render(inside?outside:rooms.scene,camera)
    }finally{
      r.setViewport(savedViewport)
      r.setScissor(savedScissor)
      r.setScissorTest(enabled)
    }
    surface.position.set(gate.x,gate.y+1.05,gate.z)
    surface.rotation.y=h.plan.yaw
    surface.scale.set(roof?2:2.2,2.1,1)
    r.autoClearColor=false
    try{sample(inside?rooms.basis:field.group,()=>r.render(primary,eye))}
    finally{r.autoClearColor=clear}
  }
  function dispose(){
    reset()
    surface.geometry.dispose()
    surface.material.dispose()
  }
  return {render,reset,dispose,warm,sample}
}
