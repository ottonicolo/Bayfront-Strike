import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DoubleSide,Group,Scene,Texture,Vector3,Ray} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {terraces} from '../src/terraces.js'
import {World} from '../src/physics.js'
import {Motion} from '../src/motion.js'

const c=.66013171,s=.75114987
const at=(d,t,h)=>new Vector3(16.677+c*d+s*t,h,-152.536-s*d+c*t)
async function model(){
  const scene=new Scene(),campus=new Group(),loader=new GLTFLoader()
  scene.add(campus)
  for(const id of ['B365951848901063A0','B365931850802063A0','B365861850301063A0']){
    const b=readFileSync(new URL('../site/models/'+id+'.glb',import.meta.url))
    const file=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
    file.scene.name=id
    file.scene.traverse(o=>{if(o.isMesh)o.material.side=DoubleSide})
    campus.add(file.scene)
  }
  const keys=['lawn','ficus','banyan','sky','steel','mulch','glass']
  const maps=Object.fromEntries(keys.map(k=>[k,new Texture()]))
  const probe=terraces(scene,campus,maps)
  return {scene,campus,probe,world:new World(campus)}
}

function walk(world,path,sprint){
  const feet=at(...path[0],14.51),m=new Motion()
  m.grounded=true
  m.press('KeyW',0)
  if(sprint)m.press('ControlLeft',0)
  for(const pt of path.slice(1)){
    const target=at(...pt,14.51)
    let frames=0
    while(Math.hypot(feet.x-target.x,feet.z-target.z)>.10){
      assert.ok(++frames<480,'Blocked near '+feet.toArray()+' approaching '+pt)
      world.step(feet,m,1/120,Math.atan2(feet.x-target.x,feet.z-target.z))
      assert.ok(Math.abs(feet.y-14.51)<.045,'Unexpected deck elevation '+feet.y)
      assert.ok(m.grounded)
    }
  }
}

test('X podium glazing, roof and planter remain clear of the public route',async()=>{
  const {campus,scene,world,probe}=await model()
  assert.equal(probe.resolution,512)
  let bytes=0
  scene.traverse(o=>{
    if(!o.isMesh||!o.name.startsWith('Terraces · '))return
    const g=o.geometry
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
    bytes+=g.attributes.position.count*(o.material.map?24:16)+g.index.count*2
  })
  assert.ok(bytes>0&&bytes<1e6)
  const sash=campus.getObjectByName('Terraces · glass')
  const guard=campus.getObjectByName('Terraces · rails')
  assert.ok(sash.geometry.index.count>120&&guard.geometry.index.count>800)
  const roof=scene.getObjectByName('Terraces · green roof').geometry
  assert.ok(roof.index.count>200)
  const path=[[-6.22,3],[-6.22,11.19],[-5.11,14.9],[-2,15.1],[3.2,16.2],[7,16.95],[9.22,18.19],[13.12,19.07],[14.5,19.3]]
  for(const sprint of [false,true]){
    walk(world,path,sprint)
    walk(world,[...path].reverse(),sprint)
  }
  const toward=at(0,1,0).sub(at(0,0,0)).normalize()
  for(const d of [8.72,9.72]){
    const p=at(d,18,16.13)
    const hit=world.bvh.raycastFirst(new Ray(p,toward),DoubleSide,0,4)
    assert.ok(hit&&hit.distance>2.1&&hit.distance<2.71)
    const normal=at(-.3,1,0).sub(at(0,0,0)).normalize()
    const pane=hit.point.clone().setY(14.51)
    for(const flying of [false,true]){
      const feet=pane.clone().addScaledVector(normal,-2.32),m=new Motion()
      m.flying=flying
      m.grounded=!flying
      m.press('KeyW',0)
      m.press('ControlLeft',0)
      const yaw=Math.atan2(-normal.x,-normal.z)
      for(let i=0;i<132;i++)world.step(feet,m,1/120,yaw)
      const depth=()=>pane.clone().sub(feet).dot(normal)
      assert.ok(depth()>.287&&depth()<.311,'Door separation '+depth())
      m.lift('KeyW')
      m.press('KeyS',1200)
      for(let i=0;i<37;i++)world.step(feet,m,1/120,yaw)
      assert.ok(depth()>1,'Stuck against door')
    }
  }
})

test('X curved terrace end walls stop a flyer on the open side',async()=>{
  const {world}=await model()
  const a=Math.cos(.27053),b=Math.sin(.27053)
  const p=(u,v,h)=>new Vector3(a*u-b*v,h,a*v+b*u)
  for(const [u,v,x,z,y] of [[9.12,-160.393,8.231,-159.404,17.812],[10.214,-158.885,9.325,-157.896,17.822]]){
    const start=p(u,v,y),target=p(x,z,y),dir=target.clone().sub(start).normalize()
    const wall=world.bvh.raycastFirst(new Ray(start,dir),DoubleSide,0,2)
    assert.ok(wall&&wall.distance>.91&&wall.distance<1.36&&Math.abs(wall.face.normal.dot(dir))>.99,'Missing fascia '+[x,z])
    const m=new Motion(),feet=start.clone().setY(y-1.62)
    m.flying=true
    m.press('KeyW',0)
    m.press('ControlLeft',0)
    for(let i=0;i<80;i++)world.step(feet,m,1/120,Math.atan2(-dir.x,-dir.z))
    assert.ok(wall.point.clone().sub(feet).dot(dir)>.275,'Fly-through '+[x,z])
  }
})
