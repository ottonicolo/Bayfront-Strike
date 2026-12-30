import assert from 'node:assert/strict'
import {test} from 'node:test'
import {BoxGeometry,Group,InstancedMesh,Line3,Matrix4,Mesh,MeshBasicMaterial,PlaneGeometry,Scene,Vector3} from 'three'
import {World} from '../src/physics.js'
import {routeSurfaces} from './routes-surfaces.js'

test('trace detects a decorative pane and a low wall missing from the collision tree',()=>{
  const scene=new Scene(),solid=new Group(),entry=new Group()
  scene.add(solid,entry)
  solid.add(new Mesh(new BoxGeometry(2,3,4)))
  entry.name='Atrium'
  entry.position.set(4,0,-3)
  const pane=new Mesh(new PlaneGeometry(3,1),new MeshBasicMaterial({opacity:.5,transparent:true}))
  pane.name='Upper glazing'
  pane.position.set(0,1.92,0)
  entry.add(pane)
  const barrier=new InstancedMesh(new PlaneGeometry(3,.7),new MeshBasicMaterial(),2)
  barrier.name='Partition'
  barrier.setMatrixAt(0,new Matrix4().makeTranslation(0,.62,-1))
  barrier.setMatrixAt(1,new Matrix4().makeTranslation(0,.62,-3))
  entry.add(barrier)
  scene.position.y=10
  scene.updateMatrixWorld(true)
  const test=routeSurfaces(scene,solid)
  assert.equal(test.faces,6)
  function cross(z){
    const a=new Vector3(4,10,z+.03),b=new Vector3(4,10,z-.03)
    return test.cross(a,b,new Line3(a.clone().setY(11.62),b.clone().setY(11.62)))
  }
  assert.equal(cross(-3).object,'Atrium / Upper glazing')
  assert.equal(cross(-3).level,'eye')
  for(const z of [-4,-6]){
    assert.equal(cross(z).object,'Atrium / Partition')
    assert.equal(cross(z).level,'knee')
  }
  assert.equal(cross(-5),undefined)
})

test('a side approach walks from an existing route to a window and respects a solid door',()=>{
  const scene=new Scene(),solid=new Group()
  scene.add(solid)
  const floor=new Mesh(new BoxGeometry(20,1,20))
  floor.position.y=9.5
  solid.add(floor)
  const window=new Mesh(new PlaneGeometry(2,3))
  window.name='Side window'
  window.position.set(2,11.5,0)
  window.rotation.y=-Math.PI/2
  scene.add(window)
  scene.updateMatrixWorld(true)
  const surfaces=routeSurfaces(scene,solid)
  const anchors=[{route:'Hall',start:new Vector3(0,10,0)}]
  const result=surfaces.probe(new World(solid),anchors)
  assert.equal(result.sideRays,24)
  assert.ok(result.sideWalks>0)
  assert.equal(result.failed[0].hit.object,'Side window')
  assert.equal(result.failed[0].hit.level,'eye')
  const door=window.clone()
  door.position.x=1
  solid.add(door)
  const blocked=surfaces.probe(new World(solid),anchors)
  assert.equal(blocked.sideWalks,0)
  assert.deepEqual(blocked.failed,[])
})
