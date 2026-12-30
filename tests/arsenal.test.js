import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createArsenal} from '../src/arsenal.js'
import {gear} from '../src/ordnance.js'

const arms=Object.keys(gear)
const title=k=>gear[k].name.toUpperCase()
const model=(view,k)=>view.scene.getObjectByName(title(k))
const visible=view=>arms.filter(k=>model(view,k).visible)
const meshes=view=>{
  const list=[]
  view.scene.traverseVisible(o=>{if(o.isMesh)list.push(o)})
  return list
}
function aim(view,weapon,aspect){
  view.update({weapon,ads:1,aspect,time:1.72,dt:1/120,speed:4.4,crouch:true})
  view.scene.updateMatrixWorld()
  view.camera.updateMatrixWorld()
  const active=model(view,weapon)
  const target=active.getObjectByName('Reflex')
  const center=target?target.getWorldPosition(new Vector3()):active.localToWorld(new Vector3(0,46,-153))
  const ndc=center.project(view.camera)
  assert.ok(Math.abs(ndc.x)<1e-6&&Math.abs(ndc.y)<1e-6)
  assert.ok(ndc.z>-1&&ndc.z<1)
  assert.equal(view.camera.aspect,aspect)
}

test('Every loadout has a complete finite first-person model and one active silhouette',()=>{
  const view=createArsenal()
  const counts=new Set()
  for(const weapon of arms){
    view.update({weapon})
    assert.deepEqual(visible(view),[weapon])
    const pieces=meshes(view)
    assert.ok(pieces.length>=5&&pieces.length<=7)
    assert.ok(model(view,weapon).getObjectByName('Support glove'))
    counts.add(model(view,weapon).getObjectByName('Frame').geometry.index.count)
    for(const piece of pieces){
      const {geometry}=piece
      for(const attr of Object.values(geometry.attributes)){
        assert.equal(attr.count,geometry.attributes.position.count)
        assert.ok(attr.array.every(Number.isFinite))
      }
      if(geometry.index)assert.ok(geometry.index.array.every(i=>i<geometry.attributes.position.count))
    }
  }
  assert.equal(counts.size,arms.length)
})

test('Open sights and optics point to the viewport center across aspect ratios',()=>{
  const view=createArsenal()
  for(const weapon of arms){
    for(const aspect of [21/9,16/9,1,9/16])aim(view,weapon,aspect)
  }
  view.update({width:1600,height:0})
  assert.ok(view.camera.projectionMatrix.elements.every(Number.isFinite))
  view.update({width:1100,height:800})
  assert.equal(view.camera.aspect,1.375)
})

test('Prewarming includes every material and restores visibility after completion or failure',async()=>{
  const view=createArsenal(),flash=view.scene.getObjectByName('Discharge')
  const check=()=>{
    assert.deepEqual(visible(view),arms)
    assert.equal(flash.visible,true)
    return 17
  }
  view.update({weapon:'pistol'})
  assert.equal(view.warm(check),17)
  assert.deepEqual(visible(view),['pistol'])
  assert.equal(flash.visible,false)
  assert.throws(()=>view.warm(()=>{check();throw Error('compile failure')}),/compile failure/)
  assert.deepEqual(visible(view),['pistol'])
  assert.equal(flash.visible,false)
  view.update({weapon:'smg',fire:.012})
  assert.equal(await view.warm(async()=>check()),17)
  await assert.rejects(view.warm(async()=>{check();throw Error('async failure')}),/async failure/)
  assert.deepEqual(visible(view),['smg'])
  assert.equal(flash.visible,true)
  const pending=view.warm(async()=>check())
  view.update({weapon:'marksman'})
  assert.equal(view.warm(check),17)
  assert.equal(await pending,17)
  assert.deepEqual(visible(view),['marksman'])
  assert.equal(flash.visible,false)
})

test('Charge, recoil, support hand and magazine animate in place and return to rest',()=>{
  const view=createArsenal(),flash=view.scene.getObjectByName('Discharge')
  for(const weapon of arms){
    const arg={weapon,ammo:gear[weapon].mag,maxAmmo:gear[weapon].mag}
    view.update(arg)
    const active=model(view,weapon)
    const hand=active.getObjectByName('Support glove'),clip=active.getObjectByName('Cell')
    const grip=hand.position.clone(),socket=clip.position.clone()
    const label=active.getObjectByName('Identification').geometry
    const {uv,position}=label.attributes
    const full=uv.array.slice(),bar=position.array.slice()
    const version=uv.version
    view.update(arg)
    assert.equal(uv.version,version)
    view.update({...arg,ammo:1,fire:.013})
    assert.equal(flash.visible,true)
    assert.notDeepEqual(uv.array,full)
    assert.notDeepEqual(position.array,bar)
    assert.ok(active.getObjectByName('Action').position.z>0)
    view.update({...arg,ammo:1,reload:.5})
    assert.equal(flash.visible,false)
    assert.ok(clip.position.distanceTo(socket)>80)
    assert.ok(hand.position.distanceTo(grip)>80)
    view.update({...arg,draw:.1,fire:.01})
    assert.equal(flash.visible,false)
    view.update(arg)
    assert.ok(hand.position.distanceTo(grip)<.001)
    assert.ok(clip.position.distanceTo(socket)<.001)
    assert.equal(label.attributes.uv,uv)
    assert.equal(label.attributes.position,position)
    assert.deepEqual(uv.array,full)
    assert.deepEqual(position.array,bar)
  }
})
