import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {streets} from '../src/streets.js'
import {concourse,subwayRoute} from '../src/concourse.js'
import {World} from '../src/physics.js'
import {Motion} from '../src/motion.js'

const root=new T.Group(),scene=new T.Scene(),up=new T.Vector3(0,1,0)
const at=(x,z,h=9.8)=>new T.Vector3(x,h,z).applyAxisAngle(up,-.03*Math.PI)
const local=p=>p.clone().applyAxisAngle(up,.03*Math.PI)
const original=globalThis.fetch
scene.add(root)
try{
  globalThis.fetch=async url=>{
    assert.equal(url,'district.bin')
    return new Response(await readFile(new URL('../site/district.bin',import.meta.url)))
  }
  const maps=Object.fromEntries(['bark','banyan','mulch','sprig','lawn','sky','concrete','asphalt'].map(k=>[k,new T.Texture()]))
  await streets(scene,root,maps)
}finally{
  globalThis.fetch=original
}
concourse(scene,root)
scene.updateMatrixWorld(true)
const world=new World(root)
const height=(x,z,y)=>world.floor(at(x,z,y+.12),.22)
const same=(a,b,tol=.002)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)

test('A1 ends at the U1 wall and A3 opens north of the eastbound passage',()=>{
  const points=subwayRoute.map(p=>local(new T.Vector3(...p)))
  for(const [i,x,z] of [[0,162.12,56.55],[1,162.12,15.31],[5,250.22,15.31],[6,250.22,-8.1],[7,309.5,-8.1]]){
    same(points[i].x,x)
    same(points[i].z,z)
    same(points[i].y,9.8)
  }
  for(const [z,y,x] of [[55.25,10.31,165.73],[56.23,11.42,165.612],[60.94,11.16,164.71],[64.92,11.16,164.85]]){
    const ray=new T.Ray(at(159.2,z,y),at(1,0,0))
    const wall=world.bvh.raycastFirst(ray,T.DoubleSide,0,12)
    same(local(wall.point).x,x)
  }
  for(const [x,z] of [[158.49,56.57],[170.62,-14.45],[176.5,14.18],[249.49,38.42],[236.18,34.1],[309.49,-8.1]])same(height(x,z,9.8),9.8)
})

test('A2, A3 and B2 have two solid flights and an open landing on the interchange deck',()=>{
  for(const [start,end,z,top] of [[175.2,182.88,16.84,13.6],[175.03,185.05,-16.43,13.6],[252.91,260.69,37.59,13.79]]){
    const tread=(end-start-.82)/22,rise=(top-9.8)/22
    for(let i=0;i<22;i++){
      const x=start+tread*(i+.5)+(i>=11?.82:0),y=9.8+(i+1)*rise
      same(height(x,z,y),y)
      assert.equal(world.lowCeiling(at(x,z,y)),false)
    }
    same(height((start+end)/2,z,9.8+11*rise),9.8+11*rise)
    same(height(end+1.31,z,top),top,.06)
  }
})

test('Covered B1 crossing joins the pedestrian network without gaps or head strikes',()=>{
  const points=subwayRoute.slice(-3).map(p=>new T.Vector3(...p))
  assert.deepEqual(points.at(-1).toArray(),[355.069,9.713,-1.574])
  for(let i=1;i<points.length;i++){
    const tangent=points[i].clone().sub(points[i-1]).normalize()
    const side=tangent.cross(up).normalize()
    for(let j=1;j<160;j++)for(const d of [-1.1,0,1.1]){
      const feet=points[i-1].clone().lerp(points[i],j/160).addScaledVector(side,d)
      same(world.floor(feet.clone().addScaledVector(up,.1),.3),feet.y,.02)
      assert.equal(world.lowCeiling(feet),false)
    }
  }
})

test('Public subway surfaces and fixtures stay in four finite geometry batches',()=>{
  let groups=0
  scene.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.name.startsWith('U1 / '))return
    groups++
    for(const buffer of Object.values(mesh.geometry.attributes))assert.ok(buffer.array.every(Number.isFinite))
  })
  assert.equal(groups,4)
})

test('Both pairs of escalators connect the lower passage and the A to D public concourse',()=>{
  for(const x of [171.55,173.47]){
    for(const [z,dir] of [[89.63,1],[147.01,-1]])for(let i=0;i<22;i++){
      const v=z+dir*(4.2+8.1*(i+.5)/22),h=9.8+4*(i+1)/22
      same(height(x,v,h),h)
      assert.equal(world.lowCeiling(at(x,v,h)),false)
    }
    for(const dir of [-1,1]){
      const actor=new Motion(),feet=at(x,dir===1?80.4:155.5),yaw=(dir===1?Math.PI:0)-Math.PI*.03
      actor.grounded=true
      actor.press('KeyW',0)
      if(dir<0)actor.press('ControlLeft',0)
      let reached=false
      for(let i=0;i<2300;i++){
        world.step(feet,actor,1/120,yaw)
        const pos=local(feet)
        if(pos.z>107&&pos.z<130)same(pos.y,13.8)
        if(dir===1?pos.z>155.45:pos.z<80.45){
          same(pos.y,9.8)
          reached=true
          break
        }
      }
      assert.ok(reached)
    }
  }
})
