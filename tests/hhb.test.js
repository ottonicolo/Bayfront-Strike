import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {hhb,hhbRoute} from '../src/hhb.js'
import {World} from '../src/physics.js'

const scene=new T.Scene(),root=new T.Group()
scene.add(root)
hhb(scene,root)
const world=new World(root)

test('Hung Hom Bay bridge and campus use bounded geometry batches',t=>{
  let triangles=0,draws=0
  scene.traverse(o=>{
    if(!o.isMesh)return
    for(const attr of Object.values(o.geometry.attributes))assert.ok(attr.array.every(Number.isFinite),o.name)
    triangles+=o.geometry.index.count/3
    draws++
  })
  assert.ok(triangles>15000&&triangles<=52000&&draws<=15)
  t.diagnostic(JSON.stringify({triangles,draws}))
})

function walk(line,speed){
  const p=new T.Vector3(...line[0])
  const m={grounded:true,flying:false,vy:0,stepVelocity:0,stepOffset:0}
  for(const [i,[x,y,z]] of line.slice(1).entries()){
    let d=Math.hypot(p.x-x,p.z-z)
    const budget=Math.ceil((d+1.45)*120/speed)
    for(let k=0;k<budget&&d>.04;k++){
      m.vx=(x-p.x)*speed/d
      m.vz=(z-p.z)*speed/d
      m.vy=m.grounded?0:Math.max(-50,m.vy-29/120)
      world.move(p,m,1/120)
      d=Math.hypot(p.x-x,p.z-z)
    }
    assert.ok(d<.066&&Math.abs(p.y-y)<.29,[i,x,y,z,p.toArray()])
  }
}

test('B1 to the HHB entrance on foot and back',()=>{
  assert.deepEqual(hhbRoute[0],[354.5,11.64,-.8])
  assert.deepEqual(hhbRoute.at(-1),[519.3,10.11,51.3])
  walk(hhbRoute,4)
  walk([...hhbRoute].reverse(),5.5)
})

test('Hung Lok Road has two real flights of steps with a level landing',()=>{
  const a=new T.Vector3(...hhbRoute.at(-4)),b=new T.Vector3(...hhbRoute.at(-3))
  const step=(b.y-a.y)/32
  const dir=b.clone().sub(a).setY(0)
  const run=(dir.length()-2.65)/32
  dir.normalize()
  const elevation=(u,h)=>world.floor(a.clone().addScaledVector(dir,u).setY(a.y+h+.5),1)
  for(let i=0;i<32;i++){
    const u=run*(i+.5)+(i>=16?1.2:0),h=(i+1)*step
    assert.ok(Math.abs(elevation(u,h)-a.y-h)<.005,i)
  }
  for(const u of [.12,.6,1.08])assert.ok(Math.abs(elevation(16*run+u,16*step)-a.y-16*step)<.005)
})

test('Bridge rails contain sideways movement',()=>{
  const a=new T.Vector3(...hhbRoute[1]),b=new T.Vector3(...hhbRoute[2])
  const dir=new T.Vector3(a.z-b.z,0,b.x-a.x).normalize()
  const center=a.lerp(b,.42)
  for(const sign of [-1,1]){
    const p=center.clone()
    const m={flying:false,grounded:true,vy:0,stepVelocity:0,stepOffset:0}
    for(let i=0;i<115;i++){
      m.vx=dir.x*4*sign
      m.vz=dir.z*4*sign
      world.move(p,m,1/120)
    }
    const d=p.distanceTo(center)
    assert.ok(d>1.6&&d<2.2&&Math.abs(p.y-center.y)<.23,p.toArray())
  }
})

test('Lamp columns and entrance glazing block lateral approaches',()=>{
  for(const [x,y,z,endX,endZ] of [
    [550.153,5.209,-117.24,550.153,-115.2],
    [599.863,5.183,-82.48,602.347,-78.177],
    [519.3,10.11,51.3,516,50.82],
    [519.3,10.11,51.3,516.31,53.06]
  ]){
    const from=new T.Vector3(x,y+1.61,z)
    const delta=new T.Vector3(endX-x,0,endZ-z)
    const len=delta.length()
    const ray=new T.Ray(from,delta.normalize())
    const hit=world.bvh.raycastFirst(ray,T.DoubleSide,0,len+.12)
    assert.ok(hit&&hit.distance<=len+.12,[x,y,z,hit?.distance])
  }
})
