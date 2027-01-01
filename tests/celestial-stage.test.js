import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {newCast,uploadCelestials} from '../src/celestial-stage.js'
import {body} from '../src/ordnance.js'
import {grantDivinity} from '../src/divinity.js'

test('The preflight draw stages hidden geometry without changing the scene, screen or active draw ranges',()=>{
  const scene=new T.Scene(),parent=new T.Group(),branch=new T.Group()
  scene.fog=new T.Fog(0,1,100)
  const camera=new T.PerspectiveCamera(),mesh=new T.Mesh(new T.BoxGeometry())
  const other=new T.Mesh(mesh.geometry)
  scene.add(parent)
  parent.add(branch)
  branch.add(mesh,other)
  branch.visible=other.visible=false
  const previous=new T.Vector4(1,2,700,505)
  for(const fail of [true,false]){
    const box=previous.clone()
    let limited=fail
    const renderer={
      getScissor:v=>v.copy(box),getScissorTest:()=>limited,
      setScissor:(...values)=>values[0].isVector4?box.copy(values[0]):box.set(...values),
      setScissorTest:v=>{limited=v},
      render(layer,view){
        assert.equal(view,camera)
        assert.equal(layer.fog,scene.fog)
        assert.equal(layer.children[0],branch)
        assert.equal(branch.parent,parent)
        assert.ok(branch.visible&&mesh.visible&&other.visible)
        assert.ok(!mesh.frustumCulled&&!other.frustumCulled)
        assert.equal(mesh.geometry.drawRange.count,3)
        assert.ok(limited)
        assert.equal(box.z*box.w,0)
        if(fail)throw Error('interrupted upload')
      }
    }
    const invoke=()=>uploadCelestials(renderer,scene,camera,[branch])
    if(fail)assert.throws(invoke,/interrupted upload/)
    else invoke()
    assert.ok(!other.visible&&!branch.visible&&mesh.visible)
    assert.ok(mesh.frustumCulled&&other.frustumCulled)
    assert.equal(mesh.geometry.drawRange.count,Infinity)
    assert.equal(branch.parent,parent)
    assert.deepEqual(box,previous)
    assert.equal(limited,fail)
  }
})

test('A four-person team can use duplicate and different characters without leaving ordinary bodies behind',()=>{
  const cast=newCast()
  const team=['GPT','Claude','GPT','Gemini'].map((id,i)=>{
    const a=body(i,0)
    grantDivinity(a,id)
    a.position.set(i*2,16,0)
    return a
  })
  cast.assign(team)
  const ordinary=body(4,1)
  const figures=[team[1],team[2],team[3],ordinary,null,team[0]]
  cast.pose(figures,7,1/60)
  assert.deepEqual(figures,[null,null,null,ordinary,null,null])
  const mount=new T.Vector3()
  assert.ok(cast.mount(0,'left',mount))
  const diff=mount.clone()
  assert.ok(cast.mount(2,'left',mount))
  assert.ok(mount.distanceTo(diff)>3.9)
  assert.equal(cast.group.children.filter(b=>b.visible).length,4)
  cast.pose(figures,8,1/60)
  assert.ok(!cast.mount(0,'left',mount))
  assert.equal(cast.group.children.filter(b=>b.visible).length,0)
  cast.assign([ordinary])
  cast.pose(figures,9,1/60)
  assert.equal(figures[3],ordinary)
})
