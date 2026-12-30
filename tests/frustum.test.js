import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Box3,BoxGeometry,Group,Line3,Mesh,PerspectiveCamera,Vector3} from 'three'
import {Motion,eyeHeight} from '../src/motion.js'
import {World} from '../src/physics.js'

const floor=[0,-.003,0,30,.006,30]
const beam=[0,3.1,-.51,4,.01,1.02]
const dt=1/120

function build(...boxes){
  const root=new Group()
  for(const [x,y,z,w,h,d] of boxes){
    const mesh=new Mesh(new BoxGeometry(w,h,d))
    mesh.position.set(x,y,z)
    root.add(mesh)
  }
  return new World(root)
}

const coverage=new Map()
function corners(radius){
  if(coverage.has(radius))return coverage.get(radius)
  let largest=0
  for(const aspect of [9/20,4/3,16/9,21/9,32/9,64/9,12]){
    const camera=new PerspectiveCamera(72,aspect,.146,2200)
    const k=Math.tan(camera.fov*Math.PI/360)
    camera.near=Math.min(.154,radius/Math.hypot(1,k,k*aspect))
    camera.updateProjectionMatrix()
    for(const x of [-1,1])for(const y of [-1,1]){
      const point=new Vector3(x,y,-1).applyMatrix4(camera.projectionMatrixInverse)
      largest=Math.max(largest,point.length())
    }
  }
  assert.ok(largest<=radius+1e-10)
  coverage.set(radius,largest)
  return largest
}

function probe(world,start,velocity,flying,keys){
  const m=new Motion(),feet=new Vector3(...start),path=new Line3(),box=new Box3()
  m.flying=flying
  m.grounded=!flying&&feet.y===0
  ;[m.vx,m.vy,m.vz]=velocity
  for(const key of keys)m.keys.add(key)
  world.limitView(feet,m)
  path.end.copy(feet)
  path.end.y+=m.viewHeight()
  let eye=eyeHeight,min=Infinity
  function update(yaw=0){
    path.start.copy(path.end)
    world.step(feet,m,dt,yaw)
    eye+=((m.crouched?1.31:eyeHeight)-eye)*(1-Math.exp(-dt*17))
    path.end.copy(feet)
    path.end.y+=m.viewHeight(eye)
    const radius=world.nearRadius(path.start,path.end)
    const span=corners(radius)
    assert.ok(radius>.2&&radius<=.282)
    box.makeEmpty().expandByPoint(path.start).expandByPoint(path.end).expandByScalar(.3)
    world.bvh.shapecast({
      intersectsBounds:b=>box.intersectsBox(b),
      intersectsTriangle:t=>{
        const gap=t.closestPointToSegment(path)
        min=Math.min(min,gap)
        assert.ok(gap>=span-.00001,'Camera clearance '+gap+' below '+span+' at '+path.end.toArray())
      }
    })
    return radius
  }
  return {m,feet,update,minimum:()=>min}
}

test('near plane clears thin edges between physics frames on ultrawide displays',()=>{
  const fly=build(beam),corner=build([.05,2,-.05,.1,6,.1])
  const cases=[
    [fly,[0,1.506,.29],[0,-10,-21.6],true,['ShiftLeft']],
    [fly,[0,3.32,.342],[0,-52,-21.6],false,[]],
    [corner,[.014,0,.316],[0,0,-21.6],true,[]],
    [build(floor,[.3,1.92,0,1.6,.24,.56],[0,1.31,-.41,.22,3.44,.22]),
      [-.283873956,1.918856145,1.121489374],[0,-39.10744584,-21.19776834],false,['ShiftLeft'],-.263910406]
  ]
  for(const [world,start,velocity,flight,keys,yaw] of cases){
    for(let i=-8;i<=8;i++){
      const origin=[...start]
      origin[2]+=.0015*i
      const run=probe(world,origin,velocity,flight,['KeyW','ControlLeft',...keys])
      for(let j=0;j<28;j++)run.update(yaw)
      assert.ok(Number.isFinite(run.minimum()))
    }
  }
})

test('crouch and stand preserve near-plane clearance next to a thin sidewall',()=>{
  const world=build(floor,[0,1.613,-1.2,4,.045,1.5],[.297,1,-1.9,.006,2,5])
  const run=probe(world,[0,0,0],[0,0,0],false,['ShiftLeft','KeyW'])
  for(let j=0;j<105;j++)run.update(-.13)
  assert.ok(run.feet.z<-.7)
  run.m.lift('ShiftLeft')
  for(let j=0;j<20;j++)run.update(-.13)
  assert.ok(run.m.crouched)
  for(let j=0;j<160;j++)run.update(-.13)
  assert.ok(!run.m.crouched&&run.feet.z< -3)
})

test('ordinary walking and travel through open space retain the full near-plane radius',()=>{
  const world=build(floor)
  for(const flying of [false,true]){
    const run=probe(world,[0,flying?3:0,0],[0,0,0],flying,['KeyW','ControlLeft'])
    for(let i=0;i<60;i++)assert.equal(run.update(),.282)
  }
})
