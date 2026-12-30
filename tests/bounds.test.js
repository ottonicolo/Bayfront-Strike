import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Group,Mesh,Vector3} from 'three'
import {World} from '../src/physics.js'
import {Motion} from '../src/motion.js'
import {flightCeiling,withinBounds} from '../src/bounds.js'
import {flights} from '../src/stair-layout.js'
import {routes} from './routes-layout.js'

function simulation(x,y,z,width=1000){
  const root=new Group()
  const base=new Mesh(new BoxGeometry(width,1,width))
  base.position.y=-.5
  root.add(base)
  const world=new World(root),m=new Motion(),p=new Vector3(x,y,z)
  m.flying=y>0
  m.grounded=!m.flying
  function run(count,yaw=0){
    for(let i=0;i<count;i++){
      world.step(p,m,1/120,yaw)
      assert.ok(withinBounds(p.x,p.y,p.z))
    }
  }
  return {m,p,run}
}

test('flight ceiling arrests upward velocity and allows immediate descent',()=>{
  const {m,p,run}=simulation(-39,116,90)
  m.press('Space',0)
  m.press('KeyW',0)
  run(100)
  assert.equal(flightCeiling,120)
  assert.equal(p.y,flightCeiling)
  assert.equal(m.vy,0)
  const z=p.z
  run(120)
  assert.ok(p.z<z-10)
  assert.ok(m.flying)
  m.lift('Space')
  m.press('ShiftLeft',1000)
  run(1)
  assert.ok(p.y<flightCeiling)
})

test('outer walls slide on the tangent and stop fast travel through the terrain gap',()=>{
  for(const y of [0,90]){
    const {m,p,run}=simulation(155,y,-267)
    m.press('KeyW',0)
    m.press('ControlLeft',0)
    run(180,-Math.PI/4)
    assert.ok(Math.abs((p.x-44)*230-(p.z+370)*258)<1e-6)
    const old=p.clone()
    run(96,-Math.PI/2)
    assert.ok(p.x>old.x+1&&p.z>old.z+1)
    run(92,Math.PI)
    assert.ok((p.x-44)*230-(p.z+370)*258< -100)
  }
})

test('fast flight cannot escape through a corner or get stuck when reversing',()=>{
  const {m,p,run}=simulation(301,47,231)
  const yaw=-Math.PI*.58
  m.press('ControlLeft',0)
  m.press('KeyW',0)
  run(180,yaw)
  assert.ok(Math.hypot(p.x-302,p.z-232)<1e-6)
  const corner=p.clone()
  run(120,yaw)
  assert.ok(p.distanceTo(corner)<1e-6&&m.flying)
  run(20,yaw+Math.PI)
  assert.ok(p.x<301&&p.z<232)
})

test('missing terrain acts as a wall in walking, jumping and flying modes',()=>{
  for(const mode of ['walk','jump','flight']){
    const {p,m,run}=simulation(3,mode==='flight'?3:0,0,8)
    m.press('KeyD',0)
    if(mode==='jump')m.press('Space',0)
    run(10)
    m.lift('Space')
    run(250)
    assert.ok(p.x<=4&&p.x>3.80)
    assert.ok(mode==='flight'?m.flying:m.grounded)
    m.lift('KeyD')
    m.press('KeyA',2400)
    run(60)
    assert.ok(p.x<3)
  }
})

test('all public route anchors and stair corners remain inside the movement perimeter',()=>{
  const c=Math.cos(.27053),s=Math.sin(.27053)
  for(const list of Object.values(routes))for(const [x,z,h=11.31] of list)assert.ok(withinBounds(c*x-s*z,h,s*x+c*z))
  for(const [id,,h,,...v] of flights)for(let j=0;j<8;j+=2)assert.ok(withinBounds(v[j],h,v[j+1]),'stairs '+id)
  for(const [x,z] of [[320,0],[354.5,-.8],[463.5,-162],[660,-35],[560,110]])assert.ok(withinBounds(x,11,z))
  for(const invalid of [[0,215,0],[200,20,-260],[720,0,0],[NaN,0,0],[0,0,Infinity]])assert.ok(!withinBounds(...invalid))
})
