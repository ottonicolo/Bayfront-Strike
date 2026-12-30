import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Group,Scene,Texture,Ray,DoubleSide,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {World} from '../src/physics.js'
import {Motion} from '../src/motion.js'
import {location3} from '../src/fabric.js'
import {landmarks} from '../src/landmarks.js'

const title='Li Ka Shing Tower · podium hall'
const at=(x,z,y=12.305)=>location3(x,y,z)
const facing=at(0,-1).sub(at(0,0))
function walk(world,steps,sprint){
  const feet=at(...steps[0]),m=new Motion()
  m.grounded=true
  m.press('KeyW',0)
  if(sprint)m.press('ControlLeft',0)
  for(const point of steps.slice(1)){
    const end=at(...point)
    let frames=0
    while(Math.hypot(feet.x-end.x,feet.z-end.z)>.107){
      assert.ok(++frames<590,'Blocked approaching '+point)
      world.step(feet,m,1/120,Math.atan2(feet.x-end.x,feet.z-end.z))
      assert.ok(m.grounded&&Math.abs(feet.y-12.305)<.036,'Floor at '+point+' is '+feet.y)
    }
  }
}
test('The podium door opens to the tower lobby while side doors and the lift bank hold',async t=>{
  const loader=new GLTFLoader(),campus=new Group(),scene=new Scene()
  scene.add(campus)
  for(const id of ['B365581834201063A0','B365561835502063A0']){
    const bytes=readFileSync(new URL('../site/models/'+id+'.glb',import.meta.url))
    const file=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
    file.scene.name=id
    campus.add(file.scene)
  }
  scene.updateMatrixWorld(true)
  const floor=campus.children[1],original=[]
  floor.traverse(o=>{if(o.isMesh)original.push(o.geometry.index)})
  const maps={}
  for(const key of ['brick','aggregate','concrete','sky','stone','steel','glass'])maps[key]=new Texture()
  landmarks(scene,campus,maps)
  floor.traverse(o=>{if(o.isMesh)assert.equal(o.geometry.index,original.shift())})
  assert.equal(original.length,0)
  const world=new World(campus)
  const path=[[1.43,23,12.29],[1.43,18,12.29],[1.43,13.59],[-.02,11.43],[-.02,10.47],[-.02,11.54],[1.43,12.12],[8.5,11.76],[11.1,12.4],[11.1,14.48],[1.41,14.48],[-7.28,14.48],[-7.28,12.78]]
  for(const sprint of [false,true]){
    walk(world,path,sprint)
    walk(world,[...path].reverse(),sprint)
  }
  const pane=campus.getObjectByName(title+' · clear/solid')
  assert.ok(pane.material.transparent&&!pane.material.depthWrite)
  for(const x of [-7.94,-7.37,10.18,10.79]){
    const hit=world.bvh.raycastFirst(new Ray(at(x,17,13.91),facing),DoubleSide,0,4)
    assert.ok(hit&&hit.distance>.88&&hit.distance<1.18,'Missing glass at '+x)
  }
  for(const x of [-.02,1.41,2.79]){
    const hit=world.bvh.raycastFirst(new Ray(at(x,13,13.91),facing),DoubleSide,0,5)
    assert.ok(hit&&hit.distance>2.91&&hit.distance<3.46,'Lift wall at '+x)
  }
  for(const x of [-7.65,1.43,10.52]){
    const origin=at(x,25.67,14.17)
    const hit=world.bvh.raycastFirst(new Ray(origin,new Vector3(0,-1,0)),DoubleSide,0,3)
    assert.ok(hit&&hit.point.y<12.31&&hit.point.y>=12.21,'Tower pier hangs at '+x)
  }
  let bytes=0,triangles=0
  for(const name of [title,title+' · stonework'])scene.getObjectByName(name).traverse(o=>{
    if(!o.isMesh)return
    assert.ok(o.material.userData.towerHall,o.name)
    const g=o.geometry
    for(const a of [g.index,...Object.values(g.attributes)]){
      assert.ok(a.array.every(Number.isFinite))
      bytes+=a.array.byteLength
    }
    triangles+=g.index.count/3
  })
  assert.ok(bytes<1200000)
  t.diagnostic(JSON.stringify({bytes,triangles}))
})
