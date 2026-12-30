import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Group,Mesh,Vector3} from 'three'
import {Motion,eyeHeight} from '../src/motion.js'
import {World} from '../src/physics.js'

const dt=1/120
const floor=[0,-.002,0,30,.004,30]
function simulation(shapes,x=0,y=0,z=0){
  const root=new Group()
  for(const [x,y,z,w,h,d,tilt=0] of shapes){
    const mesh=new Mesh(new BoxGeometry(w,h,d))
    mesh.position.set(x,y,z)
    mesh.rotation.x=tilt*Math.PI/180
    root.add(mesh)
  }
  const world=new World(root),actor=new Motion(),feet=new Vector3(x,y,z)
  function run(count=1,yaw=0){
    for(let j=0;j<count;j++)world.step(feet,actor,dt,yaw)
    return feet.y+actor.viewHeight()
  }
  return {feet,actor,run}
}

test('high altitude falls stop at a thin deck for every impact phase',()=>{
  const missed=[]
  for(let phase=0;phase<43;phase++){
    const {actor,feet,run}=simulation([floor],0,141+.01*phase)
    run(600)
    if(Math.abs(feet.y)>.0001||!actor.grounded)missed.push(phase)
  }
  assert.deepEqual(missed,[])
})

test('releasing crouch under a lintel keeps the player low until clear',()=>{
  const {actor,run,feet}=simulation([floor,[0,1.60,-1.05,4,.04,1.1]])
  run(2)
  actor.press('ShiftLeft',0)
  actor.press('KeyW',0)
  run(98)
  assert(feet.z<-.8)
  actor.lift('ShiftLeft')
  run(5)
  assert(actor.crouched)
  assert(Math.abs(feet.y)<.001)
  run(124)
  assert(!actor.crouched)
  assert(feet.z< -2.5&&Math.abs(feet.y)<.001)
})

test('sprinting, flying and reversing along a tight glass corridor',()=>{
  for(const fly of [false,true]){
    const {actor,feet,run}=simulation([floor,[-.33,1.75,-4,.006,3.5,12],[.33,1.75,-4,.006,3.5,12],[0,1.75,-10,.66,3.5,.005]])
    run(3)
    actor.flying=fly
    actor.press('KeyW',0)
    actor.press('ControlLeft',0)
    for(let i=0;i<390;i++){
      run(1,.08*Math.sin(.075*i))
      assert(Math.abs(feet.x)<=.0371&&feet.z>=-9.708)
    }
    assert(feet.z< -9.69)
    run(110,Math.PI)
    assert(feet.z> -6)
  }
})

test('eye level changes smoothly for consecutive stair treads in both directions',()=>{
  const stairs=Array.from({length:20},(_,i)=>[0,.085*(i+1),-1.16-i*.32,5,.17*(i+1),.32])
  for(const reverse of [false,true])for(const sprint of [false,true]){
    const {actor,feet,run}=simulation([floor,...stairs,[0,1.7,-11.4,5,3.4,8]],0,reverse?3.4:0,reverse?-8.4:0)
    let prior=run(2),speed=0,peak=0,abrupt=0
    actor.press('KeyW',0)
    if(sprint)actor.press('ControlLeft',1)
    for(let j=0;j<260;j++){
      const eye=run(1,reverse?Math.PI:0)
      const delta=eye-prior
      peak=Math.max(peak,Math.abs(delta))
      abrupt=Math.max(abrupt,Math.abs(delta-speed))
      assert(reverse?delta<.0001:delta>-.0001,JSON.stringify({reverse,sprint,delta,j,feet,prior,eye,actor}))
      speed=delta
      prior=eye
    }
    assert(Math.abs(feet.y-(reverse?0:3.4))<.0001)
    assert(peak<.045&&abrupt<.012,JSON.stringify({reverse,sprint,peak,abrupt}))
    assert(Math.abs(actor.stepOffset)<.001)
  }
})

test('a flying player settles on a tread even near its edge',()=>{
  const stairs=Array.from({length:20},(_,i)=>[0,.085*(i+1),-1.16-i*.32,5,.17*(i+1),.32])
  const failed=[]
  for(let phase=0;phase<32;phase++){
    const {actor,feet,run}=simulation([floor,...stairs],0,3.6,-3.56-.01*phase)
    actor.flying=true
    actor.press('ShiftLeft',0)
    run(138)
    if(actor.flying||!actor.grounded||feet.y<1.34||feet.y>1.88)failed.push([phase,feet.y,actor.flying])
  }
  assert.deepEqual(failed,[])
})

test('camera clearance is preserved under low beams when stepping down',()=>{
  const {actor,feet,run}=simulation([floor,[0,.087,-.2,4,.174,1.8],[0,2.065,-1,4,.07,5]])
  feet.y=.174
  run(4)
  actor.press('KeyW',0)
  actor.press('ControlLeft',0)
  for(let j=0;j<73;j++){
    const height=run()
    assert(height+.282<2.03)
  }
  assert(feet.z< -2.8)
  assert(Math.abs(actor.viewHeight()-eyeHeight)<.005)
})

test('flying down onto a ramp stops the descent instead of sliding downhill',()=>{
  for(const degrees of [6,15,23,28,35,40]){
    const {actor,feet,run}=simulation([[0,0,0,20,.01,30,degrees]],0,3,0)
    actor.flying=true
    actor.press('ShiftLeft',0)
    run(165)
    assert(!actor.flying&&actor.grounded&&Math.abs(feet.z)<.3,degrees+' degrees')
    actor.lift('ShiftLeft')
    const rest=feet.clone()
    run(240)
    assert(feet.distanceTo(rest)<.025)
  }
})
