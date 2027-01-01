import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Texture,Vector3} from 'three'
import {createCelestialModel,prepareCelestialModel,celestialBodyMaps} from '../src/celestial-model.js'
import {divinities} from '../src/divinity.js'

const vector=(...args)=>new Vector3(...args)
function pose(model,actor={},time=2,weather){
  model.update({id:1,grounded:true,alive:true,...actor},time,1/60,weather)
  model.group.updateWorldMatrix(true,true)
  const avatar=model.group.children.find(item=>item.isSkinnedMesh)
  avatar.skeleton.update()
  return avatar
}

test('Each silhouette is a separate single skinned draw with complete material and bone bindings',()=>{
  const meshes=new Set(),n=vector()
  for(const [i,id] of divinities.entries()){
    const maps={}
    const model=createCelestialModel(id,maps)
    const avatar=pose(model)
    const {geometry,skeleton,material}=avatar
    const a=geometry.attributes
    meshes.add(geometry)
    assert.equal(model.group.children.filter(x=>x.isSkinnedMesh).length,1)
    assert.ok(a.position.count<65536)
    assert.ok(geometry.index.array.every(k=>k<a.position.count))
    for(const attr of Object.values(a)){
      assert.equal(attr.count,a.position.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
    const tiles=new Set()
    for(let j=0;j<a.position.count;j++){
      tiles.add(a.finish.getX(j))
      assert.ok(Math.abs(n.fromBufferAttribute(a.normal,j).lengthSq()-1)<1e-5)
      let total=0
      for(let k=0;k<4;k++){
        const joint=a.skinIndex.getComponent(j,k),w=a.skinWeight.getComponent(j,k)
        assert.ok(joint<skeleton.bones.length&&w>=0&&w<=1)
        total+=w
      }
      assert.ok(Math.abs(total-1)<1e-6)
    }
    assert.deepEqual(tiles,new Set([0,1,2,3,4,5,6,7]))
    const {loaded,atlas}=material.uniforms
    assert.equal(loaded.value,0)
    const texture=maps[celestialBodyMaps[i]]=new Texture()
    assert.equal(loaded.value,1)
    assert.equal(atlas.value,texture)
    model.dispose()
    texture.dispose()
  }
  assert.equal(meshes.size,divinities.length)
  assert.throws(()=>createCelestialModel('unavailable'),RangeError)
})

test('Palm mounts match both animated wrists in arena coordinates independently of the arena transform',()=>{
  const arena=new Group()
  arena.position.set(-12,3,17)
  arena.rotation.set(.1,.88,-.16)
  arena.scale.setScalar(.65)
  const out=vector()
  for(const id of divinities){
    const model=createCelestialModel(id)
    arena.add(model.group)
    model.group.position.set(8,1.3,-16)
    model.group.rotation.y=-1.27
    model.group.scale.setScalar(1.11)
    let t=0
    for(const actor of [{},{speed:6,moveX:.8,moveZ:-.3},{crouch:1},{fire:0,pitch:.71},{ads:1,pitch:-.51},{flying:true,grounded:false},
      {drop:{stage:'fall',elapsed:.61}},{drop:{stage:'chute',elapsed:1.12}}]){
      const mesh=pose(model,actor,t+=2)
      for(const [hand,s] of [['left',-1],['right',1]]){
        const wrist=mesh.getObjectByName('hand'+s)
        const point=vector(id==='Gemini'&&s>0?-.015:0,-.055,-.018)
        arena.worldToLocal(wrist.localToWorld(point))
        assert.equal(model.mount(hand,out),out)
        assert.ok(point.distanceTo(out)<1e-6)
      }
    }
    model.group.visible=false
    assert.equal(model.mount('right',out),null)
    model.group.visible=true
    pose(model,{alive:false,death:1.3})
    assert.equal(model.mount('left',out),null)
    model.dispose()
    assert.equal(model.mount('right',out),null)
  }
})

test('Ground poses reach the floor and stay within culling bounds while climbing, gliding and casting',()=>{
  for(const id of divinities){
    const model=createCelestialModel(id)
    let t=2
    const p=vector()
    for(const actor of [{},{speed:6.7,moveZ:-1},{crouch:1},{crouch:.5,speed:1.6},{fire:0,channel:.7,pitch:.81},
      {grounded:false,flying:true},{grounded:false,drop:{stage:'fall',elapsed:.89}},
      {grounded:false,drop:{stage:'chute',elapsed:.74}}]){
      const avatar=pose(model,actor,t+=2)
      let floor=10,height=-10
      for(let k=0;k<avatar.geometry.attributes.position.count;k++){
        avatar.getVertexPosition(k,p)
        floor=Math.min(floor,p.y)
        height=Math.max(height,p.y)
        assert.ok(avatar.boundingSphere.containsPoint(p))
      }
      if(actor.grounded!==false){
        assert.ok(floor>=-.003&&floor<.009)
        if(actor.crouch===1)assert.ok(height<1.37)
        else if(!actor.crouch&&!actor.speed)assert.ok(height>1.64&&height<1.96)
      }
      assert.equal(model.group.children.find(x=>!x.isSkinnedMesh).visible,actor.grounded!==false)
    }
    model.dispose()
  }
})

test('Repeated characters share geometry, retain independent animation and release shared resources on last disposal',()=>{
  const one=createCelestialModel('Gemini'),two=createCelestialModel('Gemini')
  const a=pose(one,{fire:0,channel:.64}),b=pose(two,{preview:true})
  assert.equal(a.geometry,b.geometry)
  assert.notEqual(a.skeleton,b.skeleton)
  assert.notEqual(a.material,b.material)
  assert.equal(a.material.uniforms.pose.value.w,1)
  assert.equal(b.material.uniforms.pose.value.w,0)
  let disposed=0
  a.geometry.addEventListener('dispose',()=>disposed++)
  one.dispose()
  one.dispose()
  assert.equal(disposed,0)
  assert.ok(two.mount('right').z<-.18)
  two.dispose()
  assert.equal(disposed,1)
})

test('Cooperative preparation coalesces requests and preserves an avatar created before preparation finishes',async()=>{
  await assert.rejects(prepareCelestialModel('unavailable'),RangeError)
  const warm=prepareCelestialModel('GPT')
  assert.equal(prepareCelestialModel('GPT'),warm)
  await warm
  const ready=createCelestialModel('GPT')
  await prepareCelestialModel('GPT')
  assert.ok(pose(ready).geometry.index.count>0)
  ready.dispose()
  const pending=prepareCelestialModel('Claude')
  const immediate=createCelestialModel('Claude')
  const original=pose(immediate)
  await pending
  const later=createCelestialModel('Claude')
  const second=pose(later)
  assert.equal(second.geometry,original.geometry)
  assert.notEqual(second.skeleton,original.skeleton)
  immediate.dispose()
  later.dispose()
})

test('Daylight, rain, night, room and preview colors are evaluated independently of cast effects',()=>{
  const model=createCelestialModel('Claude')
  const weather={day:1,dusk:0,night:0,from:'clear',to:'rain',mix:0}
  const mesh=pose(model,{},1,weather)
  const light=mesh.material.uniforms.ambient.value
  const day=light.clone()
  pose(model,{},2,{...weather,mix:1})
  assert.ok(light.x<day.x&&light.z>light.x)
  const rain=light.clone()
  pose(model,{fire:0},3,{...weather,day:0,night:1})
  assert.ok(light.x<rain.x&&light.y<rain.y&&light.z>light.x)
  pose(model,{inside:true},4)
  assert.ok(light.x>light.z&&light.x<1)
  pose(model,{preview:true},5)
  assert.deepEqual(light.toArray(),[1,1,1])
  model.dispose()
})
