import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Group,Mesh,Vector3} from 'three'
import {Motion} from '../src/motion.js'
import {World} from '../src/physics.js'

function run(obstacles){
  const root=new Group()
  for(const [x,y,z,w,h,d] of [[0,-.5,0,30,1,30],...obstacles]){
    const mesh=new Mesh(new BoxGeometry(w,h,d))
    mesh.position.set(x,y,z)
    root.add(mesh)
  }
  const world=new World(root),motion=new Motion(),feet=new Vector3(0,.01,0)
  const walk=(ticks,yaw=0)=>{
    const heights=[]
    for(let i=0;i<ticks;i++){
      world.step(feet,motion,1/120,yaw)
      heights.push(feet.y)
    }
    return heights
  }
  walk(20)
  motion.press('KeyW',100)
  return {walk,feet,motion}
}

for(const h of [.08,.15,.2,.25,.35]){
  test('step up '+h+' metres and remain stable',()=>{
    const {walk,feet,motion}=run([[0,h/2,-4,8,h,6]])
    const heights=walk(120)
    assert(feet.z< -3.9)
    assert(Math.abs(feet.y-h)<.0001)
    assert(motion.grounded)
    assert(heights.every((v,i)=>v<=h+.0001&&(!i||v>=heights[i-1]-.0001)))
  })
}

test('climb and descend a staircase',()=>{
  const stairs=Array.from({length:6},(_,i)=>[0,.085*(i+1),-1.16-i*.32,6,.17*(i+1),.32])
  const {walk,feet}=run(stairs)
  walk(71)
  assert(Math.abs(feet.y-1.02)<.0001)
  walk(80,Math.PI)
  assert(feet.z>-.5&&Math.abs(feet.y)<.0001)
})

test('tall risers and a thin wall block forward motion',()=>{
  for(const h of [.4,.5,1.8,3]){
    const {walk,feet}=run([[0,h/2,-1.005,4,h,.01]])
    walk(150)
    assert(feet.z>=-.711&&Math.abs(feet.y)<.0001)
  }
})

test('low ceiling blocks stepping up',()=>{
  const {walk,feet,motion}=run([[0,.12,-4,8,.24,6],[0,2,-2,8,.2,8]])
  const heights=walk(150)
  assert(feet.z>=-.711&&Math.max(...heights)<.0001&&motion.grounded)
})

test('can back out of a corner',()=>{
  const {walk,feet}=run([[0,1,-3,10,2,.2],[1,1,0,.2,2,10]])
  walk(300,-Math.PI/4)
  assert(feet.x<=.611&&feet.z>=-2.611)
  walk(120,Math.PI*.75)
  assert(feet.x< -1&&feet.z>-.5)
})
