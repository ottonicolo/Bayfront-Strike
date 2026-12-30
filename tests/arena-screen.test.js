import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,BoxGeometry,Matrix4,Mesh,MeshBasicMaterial,PerspectiveCamera,PlaneGeometry,Ray,Scene,Vector3} from 'three'
import {arenas,getArena} from '../src/arena.js'
import {arenaScreen} from '../src/arena-screen.js'
import {visibility} from '../src/visibility.js'

const v=(x,y,z)=>new Vector3(x,y,z)
const basis=new Matrix4().makeRotationY(-.27053)
function placement(layout){
  const [x,y,z,angle,local]=layout.origin
  const transform=new Matrix4().makeRotationY(angle)
  const p=v(x,y,z)
  if(local)p.applyMatrix4(transform)
  return transform.setPosition(p)
}
function lawn(layout){
  const mesh=new Mesh(new PlaneGeometry(layout.width*2+.4,layout.depth*2+.4).rotateX(-Math.PI/2),new MeshBasicMaterial())
  mesh.name='University Square · lawn'
  mesh.applyMatrix4(placement(layout))
  mesh.updateMatrixWorld(true)
  return mesh
}
function blockers(a){
  const out=[]
  const box=(x,y,z,w,h,d)=>out.push(new Box3().setFromCenterAndSize(v(x,y,z),v(w,h,d)))
  box(0,-.01,0,a.width*2,.02,a.depth*2)
  for(const s of [-1,1]){
    box(a.width*s,.655,0,.15,1.31,2*a.depth)
    box(0,.655,a.depth*s,2*a.width,1.31,.15)
  }
  for(const b of a.blocks){
    if(b.style==='tree'||b.style==='bench')continue
    box(b.x,b.h/2+b.y0,b.z,b.w-.104,b.h-.075,b.d-.104)
    for(const s of [-1,1]){
      box(b.x+s*(b.w/2-.068),b.y0+.135,b.z,.134,.269,b.d-.034)
      box(b.x,b.y0+.135,b.z+s*(b.d/2-.068),b.w-.034,.269,.134)
    }
  }
  return out
}

test('The horizon protects near, high and partly exposed geometry',()=>{
  const layout={id:'switchyard',width:20,depth:15,origin:[0,0,0,0,false],blocks:[]}
  const screen=arenaScreen(layout,new Matrix4(),new Scene())
  const hidden=(x,y,z)=>screen.hides(v(x,y,z),v(x,y,z))
  screen.prepare(v(0,1.61,0))
  assert.equal(hidden(0,.84,-20),true)
  assert.equal(hidden(0,1.43,-20),false)
  assert.equal(hidden(0,.84,-13),false)
  assert.equal(hidden(0,.84,-180),false)
  assert.equal(hidden(0,-1,-10),true)
  assert.equal(screen.hides(v(-.5,.6,-20),v(.5,1.5,-18)),false)
  screen.prepare(v(0,.46,0))
  assert.equal(hidden(0,.94,-180),true)
  assert.equal(hidden(0,1.45,-16),false)
  screen.prepare(v(20.2,.46,0))
  assert.equal(hidden(0,.3,-20),false)
})

test('Canopy requires a confirmed opaque lawn before using the floor',()=>{
  const a=getArena('canopy'),scene=new Scene(),grass=lawn(a)
  const at=v(0,-1,0)
  function below(){
    const screen=arenaScreen(a,placement(a),scene)
    screen.prepare(v(0,1.61,0))
    return screen.hides(at,at)
  }
  assert.equal(below(),false)
  scene.add(grass)
  assert.equal(below(),true)
  grass.material.transparent=true
  assert.equal(below(),false)
  grass.material.transparent=false
  grass.scale.x=.94
  grass.updateMatrixWorld(true)
  assert.equal(below(),false)
})

test('Switching levels and rendering a secondary camera restores the city',()=>{
  const a=getArena('switchyard'),scene=new Scene(),world=placement(a)
  const camera=new PerspectiveCamera(75,1,.065,2200)
  camera.position.copy(v(-18,1.61,-18).applyMatrix4(world))
  camera.lookAt(v(-18,.1,-42).applyMatrix4(world))
  camera.updateMatrixWorld(true)
  const target=new Mesh(new BoxGeometry(.08,.08,.08),new MeshBasicMaterial())
  target.position.copy(v(-18,.1,-42).applyMatrix4(world))
  scene.add(target)
  const reset=visibility(scene,camera)
  const draw=(eye=camera)=>scene.onBeforeRender(null,scene,eye)
  draw()
  assert.equal(target.visible,true)
  reset.setArena(a)
  draw()
  assert.equal(target.visible,false)
  draw(new PerspectiveCamera())
  assert.equal(target.visible,true)
  draw()
  assert.equal(target.visible,false)
  reset.setArena(getArena('highrise'))
  draw()
  assert.equal(target.visible,true)
  reset.setArena(null)
  draw()
  assert.equal(target.visible,true)
})

for(const id of arenas)test(id+' masked boxes are behind physical cover at all sampled rays',()=>{
  let seed=441
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const a=getArena(id),solids=blockers(a)
  const scene=new Scene()
  if(id==='canopy')scene.add(lawn(a))
  const screen=arenaScreen(a,basis,scene)
  const map=basis.clone().invert().multiply(placement(a))
  const back=map.clone().invert()
  const box=new Box3(),ray=new Ray(),hit=new Vector3(),p=new Vector3()
  const point=(x,y,z)=>v(x,y,z).applyMatrix4(map)
  let checked=0
  for(let j=0;j<48;j++){
    let x,z
    do{
      x=(rand()*2-1)*(a.width-.36)
      z=(rand()*2-1)*(a.depth-.36)
    }while(!a.safe(x,z,.36))
    if(j<4){
      x=(j&1?-1:1)*(a.width-.36001)
      z=(j&2?-1:1)*(a.depth-.36001)
    }
    const y=a.elevation(x,z)+[.4646,.64,1.01,1.61,2.409,5.2][j%6]
    screen.prepare(point(x,y,z))
    ray.origin.set(x,y,z)
    for(let k=0;k<72;k++){
      const reach=k%4===0?32:250
      const center=point((rand()*2-1)*reach,(rand()-.66)*(k%2?7:44),(rand()*2-1)*reach)
      const size=.04+rand()**4*9
      box.setFromCenterAndSize(center,v(size,size*.7,size))
      if(!screen.hides(box.min,box.max))continue
      checked++
      for(let c=0;c<=8;c++){
        if(c===8)p.copy(center)
        else p.set(c&1?box.min.x:box.max.x,c&2?box.min.y:box.max.y,c&4?box.min.z:box.max.z)
        p.applyMatrix4(back)
        ray.direction.subVectors(p,ray.origin).normalize()
        const d=ray.origin.distanceToSquared(p)
        const hidden=solids.some(s=>ray.intersectBox(s,hit)&&hit.distanceToSquared(ray.origin)<d)
        assert.ok(hidden,JSON.stringify([ray.origin.toArray(),p.toArray()]))
      }
    }
  }
  assert.ok(checked>450)
})
