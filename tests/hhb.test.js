import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {hhb,hhbRoute,hhbStreetRoute} from '../src/hhb.js'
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
  assert.ok(triangles>25000&&triangles<=57400&&draws<=14)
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
    assert.ok(d<.066&&Math.abs(p.y-y)<.36,[i,x,y,z,p.toArray()])
  }
}

test('B1, Royal Peninsula, 1/F of the Student Halls and Hung Lok Road on foot',()=>{
  assert.deepEqual(hhbRoute[0],[355.069,9.713,-1.574])
  assert.deepEqual(hhbRoute[3],[436.586,10.668,-124.141])
  const junction=hhbRoute.findIndex(([x])=>x===635.64)
  assert.deepEqual(hhbRoute[junction],[635.64,10.668,-16.859])
  assert.deepEqual(hhbRoute.slice(0,junction+1),hhbStreetRoute.slice(0,junction+1))
  assert.deepEqual(hhbRoute.at(-1),[523.65,10.11,50.175])
  assert.ok(hhbRoute.every(([,y])=>y>=9.33))
  assert.deepEqual(hhbStreetRoute.at(-1),[517.505,4.1,35.471])
  for(const line of [hhbRoute,hhbStreetRoute]){
    walk(line,4)
    walk([...line].reverse(),5.5)
  }
})

test('Stair flights and intermediate landing support each tread',()=>{
  for(const [lower,upper,count,landing] of [
    [[636.94,4.139,-10.814],[649.128,10.668,-1.565],40,1.5],
    [[631.4,9.76,-11.407],[632.08,10.368,-12.28],4,0],
    [[627.85,9.33,-6.82],[628.4,9.76,-7.54],3,0]
  ]){
    const a=new T.Vector3(...lower),b=new T.Vector3(...upper)
    const rise=(b.y-a.y)/count
    const dir=b.clone().sub(a).setY(0)
    const run=(dir.length()-landing)/count
    dir.normalize()
    const elevation=(u,h)=>world.floor(a.clone().addScaledVector(dir,u).setY(a.y+h+.5),1)
    for(let i=0;i<count;i++){
      const u=run*(i+.5)+(i>=count/2?landing:0),h=(i+1)*rise
      assert.ok(Math.abs(elevation(u,h)-a.y-h)<.005,i)
    }
    if(landing)for(const u of [.12,.75,1.38])assert.ok(Math.abs(elevation(20*run+u,20*rise)-a.y-20*rise)<.005)
  }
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
    assert.ok(d>2.1&&d<2.44&&Math.abs(p.y-center.y)<.23,p.toArray())
  }
})

test('Hung Lai Road lamp columns and side glazing at the halls stop lateral approaches',()=>{
  for(const [start,end,u,distance] of [
    [[619.381,4.157,-21.947],[607.484,3.924,-31.388],7.59,1.82],
    [[589.528,3.92,-16.261],[575.77,4.194,-9.845],7.59,1.82],
    [[617.609,9.33,-9.88],[609.689,9.33,-4.606],1.49,1.12]
  ]){
    const a=new T.Vector3(...start),b=new T.Vector3(...end)
    const dir=b.clone().sub(a).setY(0).normalize()
    const origin=a.clone().addScaledVector(dir,u).setY(a.y+1.61)
    const hit=world.bvh.raycastFirst(new T.Ray(origin,new T.Vector3(-dir.z,0,dir.x)),T.DoubleSide,0,distance+.12)
    assert.ok(hit&&Math.abs(hit.distance-distance)<.12,[start,hit?.distance])
  }
})
