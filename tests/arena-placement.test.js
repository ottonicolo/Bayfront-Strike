import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {maps} from '../src/maps.js'
import {city,sharedTextures,cityTextures} from '../src/city.js'
import {createGame,rules} from '../src/battle.js'
import {getArena,arenas} from '../src/arena.js'
import {flushUploads,mountField} from '../src/renderer.js'
import {field,placement} from '../src/field.js'
import {atmosphere} from '../src/atmosphere.js'
import {airCamera} from '../src/airlift.js'
import {prepareVisibility} from '../src/visibility.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' vs '+b)
const basis=new T.Matrix4().makeRotationY(-.27053)

test('Software uploads flush once without waiting for a driver fence',async()=>{
  let flushed=0
  const gl={
    flush(){flushed++},
    fenceSync(){assert.fail('Software fence requested')},
    clientWaitSync(){assert.fail('Software fence polled')}
  }
  await flushUploads(gl,true)
  assert.equal(flushed,1)
  await flushUploads({...gl,fenceSync:()=>null})
  assert.equal(flushed,2)
})

test('GPU uploads finish on a signal, abandon stalled fences and always release them',async()=>{
  const events=[],fence={}
  const gl={
    SYNC_GPU_COMMANDS_COMPLETE:1,TIMEOUT_EXPIRED:2,CONDITION_SATISFIED:3,
    fenceSync(condition,flags){
      assert.equal(condition,this.SYNC_GPU_COMMANDS_COMPLETE)
      assert.equal(flags,0)
      events.push('create')
      return fence
    },
    flush(){events.push('flush')},
    clientWaitSync(sync,flags,timeout){
      assert.equal(sync,fence)
      assert.equal(flags,0)
      assert.equal(timeout,0)
      events.push('poll')
      return events.length===3?this.TIMEOUT_EXPIRED:this.CONDITION_SATISFIED
    },
    deleteSync(sync){assert.equal(sync,fence);events.push('delete')}
  }
  await flushUploads(gl)
  assert.deepEqual(events,['create','flush','poll','poll','delete'])
  events.length=0
  await flushUploads({...gl,clientWaitSync(){events.push('poll');return this.TIMEOUT_EXPIRED}},false,20)
  assert.deepEqual(events.slice(0,3),['create','flush','poll'])
  assert.equal(events.at(-1),'delete')
  events.length=0
  await assert.rejects(flushUploads({...gl,isContextLost:()=>events.includes('poll')}),/context lost/)
  assert.deepEqual(events,['create','flush','poll','delete'])
  events.length=0
  await assert.rejects(flushUploads({...gl,flush(){throw Error('driver error')}}),/driver error/)
  assert.deepEqual(events,['create','delete'])
})

function load(name){
  const file=readFileSync(new URL('../site/'+name+'.bin',import.meta.url))
  const data=file[0]===31&&file[1]===139?gunzipSync(file):file
  return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)
}

test('Campaign insets preserve the absolute elevation and main-campus position of every navigation node',()=>{
  const school=getArena('campus')
  const main=placement(school).group
  for(const id of arenas){
    const layout=getArena(id),stage=field(layout),[cx,cz]=layout.campusCenter
    assert.equal(stage.layout,layout)
    assert.equal(stage.scale,layout.scale)
    for(const {x,z} of layout.nodes){
      const h=layout.elevation(x,z)
      const p=v(x,h,z).applyMatrix4(stage.group.matrixWorld)
      const q=v(x+cx-school.campusCenter[0],h,z+cz-school.campusCenter[1]).applyMatrix4(main.matrixWorld)
      assert.ok(p.distanceTo(q)<1e-8)
      close(p.y,h)
      assert.ok(p.distanceTo(v(x+cx,h,z+cz).applyMatrix4(basis))<1e-8)
    }
  }
})

test('A and B follow real floors, update their pulses, and hide the inactive site',()=>{
  for(const id of arenas){
    const arena=getArena(id),stage=field(arena)
    const pads=stage.group.children
    assert.deepEqual(pads.map(o=>o.name),['Uplink A','Uplink B'])
    for(const [i,[x,z]] of arena.goals.entries()){
      const pad=pads[i]
      close(pad.position.y,arena.elevation(x,z)+.05)
      assert.ok(pad.position.y>1)
      pad.updateMatrix()
      const {position}=pad.geometry.attributes
      for(let j=0;j<position.count;j++){
        if(Math.hypot(position.getX(j),position.getY(j))>2.62)continue
        const p=new T.Vector3().fromBufferAttribute(position,j).applyMatrix4(pad.matrix)
        close(p.y,arena.elevation(p.x,p.z)+.05)
      }
      stage.update({linked:i,time:7})
      assert.equal(pad.visible,true)
      assert.equal(pads[1-i].visible,false)
      assert.equal(pad.material.uniforms.linked.value,1)
      close(pad.material.uniforms.clock.value,7*3.62)
    }
    stage.update({linked:-1,time:8})
    assert.ok(pads.every(o=>o.visible&&o.material.uniforms.linked.value===0))
  }
})

test('A single match can advance across campus and back without duplicating actors or effects',()=>{
  const scene=new T.Scene(),fields={},bodies=new T.Group(),effects=new T.Group()
  const model=new T.Group()
  scene.add(model)
  let active
  function mount(arena){
    const previous=active
    active=mountField(scene,fields,arena,active,bodies,effects)
    if(previous&&previous!==active)assert.equal(previous.group.parent,null)
    assert.equal(scene.children.length,2)
    assert.equal(model.parent,scene)
    assert.equal(bodies.parent,active.group)
    assert.equal(effects.parent,active.group)
    assert.equal(active.layout,arena)
    assert.equal(active.group.children.length,arena.id==='campus'?5:4)
    assert.equal(active.group.children.filter(o=>o.name==='Safe zone').length,Number(arena.id==='campus'))
  }
  for(const mode of ['royale','campaign','coop','squad']){
    const game=createGame({mode},439)
    mount(game.arena)
    mount(game.arena)
    if(game.mode==='royale')continue
    for(let round=2;round<=rules.relay.rounds;round++){
      game.roundStart()
      mount(game.arena)
      const i=Math.floor((round-1)%rules.relay.half/(rules.relay.half/arenas.length))
      assert.equal(active.layout.id,arenas[i])
      assert.equal(game.actors.length,mode==='campaign'?3+i:Math.min(9,8+i))
    }
  }
  assert.equal(Object.keys(fields).length,4)
})

test('The playable scene retains the surveyed tower, library precinct, clock, stairs and actual floors in all four maps',async t=>{
  const names=[...sharedTextures,...cityTextures]
  for(const key of names)maps[key]=new T.Texture()
  const context=new Proxy({measureText:()=>({width:16})},{get:(o,key)=>o[key]??(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>context})}
  t.after(()=>{
    delete globalThis.document
    for(const key of names)delete maps[key]
  })
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(72,16/9,.065,2200)
  const resources={
    cube:new T.CubeTexture(),geometry:load('city'),lighting:load('bounce'),
    layers:Object.fromEntries(['timber','district','skyline','shore'].map(k=>[k,load(k)]))
  }
  const renderer={capabilities:{max3DTextureSize:1024},getContext:()=>({})}
  let progress=0
  const env=await city(scene,camera,renderer,false,resources,n=>{
    assert.ok(n>=progress)
    progress=n
  })
  assert.equal(progress,90)
  await t.test('All live weather effects compose with the loaded campus and district shaders',()=>{
    const climate=new T.Vector4(1,1,0,1)
    const rain=atmosphere(scene,getArena('campus'),climate,resources.cube,new T.Fog(0x31455e))
    const materials=new Set(),checks={
      paving:/float wxFilm=/,
      north:/float wxSlat=/,
      windows:/float wxOffice=/,
      horizon:/color\+=wxGlow\*wxPower/,
      shore:/gl_FragColor.rgb\*=mix\(vec3\(1.\),vec3\(.097,.163,.256\),wxState.w\)/
    }
    const groups=new Set()
    scene.traverse(o=>{
      const m=o.material
      if(!o.isMesh||!m||materials.has(m))return
      materials.add(m)
      const tag=m.customProgramCacheKey().split('-weather-')[1]
      if(!tag)return
      const kind=m.isMeshStandardMaterial?'standard':m.isMeshBasicMaterial?'basic':m.isMeshLambertMaterial?'lambert':'phong'
      const base=m.isShaderMaterial?m:T.ShaderLib[kind]
      const shader={vertexShader:base.vertexShader,fragmentShader:base.fragmentShader,uniforms:{...base.uniforms}}
      m.onBeforeCompile(shader,renderer)
      assert.equal(shader.uniforms.wxState.value,climate)
      assert.match(shader.fragmentShader,checks[tag],o.name||o.parent.name)
      assert.equal(shader.fragmentShader.split('uniform vec4 wxState;').length,2)
      assert.ok(shader.fragmentShader.split('vec3 wxP=').length<=2)
      if(tag==='paving'){
        assert.equal(shader.uniforms.wxMirror.value,resources.cube)
        assert.equal(shader.uniforms.wxGround.value,rain.group.material.uniforms.wxGround.value)
      }
      groups.add(tag)
    })
    assert.deepEqual(groups,new Set(Object.keys(checks)))
    rain.dispose()
    for(const m of materials)assert.doesNotMatch(m.customProgramCacheKey(),/-weather-/)
  })
  for(const name of ['University Square · lawn','Pao Yue-kong Library · brick/solid','University Square · clock','Stair flights','B365321848401063A0','Li Ka Shing Tower · podium hall · finish/solid']){
    assert.ok(scene.getObjectByName(name),name)
  }
  scene.updateMatrixWorld(true)
  const beam=new T.Raycaster(v(0,0,0),v(0,-1,0),.16,.44)
  const floor=[]
  scene.traverseVisible(o=>{
    if(!o.isMesh||!o.material.visible||o.isInstancedMesh||!o.geometry.attributes.position)return
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
    const bounds=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
    floor.push({o,bounds})
  })
  assert.ok(floor.length>350)
  for(const id of [...arenas,'campus']){
    const arena=getArena(id),stage=placement(arena)
    const points=id==='campus'?arena.starts.slice(0,8):[...arena.goals,...arena.spawns.map(side=>side[0])]
    env.reset()
    for(const [x,z] of points){
      beam.ray.origin.set(x,arena.elevation(x,z)+.3,z).applyMatrix4(stage.group.matrixWorld)
      const hits=[]
      for(const {o,bounds} of floor){
        if(!beam.ray.intersectsBox(bounds))continue
        o.raycast(beam,hits)
        if(hits.length)break
      }
      assert.ok(hits.length,id+' floor at '+x+', '+z)
    }
    camera.position.copy(beam.ray.origin)
    camera.position.y+=1.31
    for(let step=0;step<8;step++){
      camera.rotation.y=step*Math.PI/4+stage.angle
      camera.updateMatrixWorld()
      env.animate(step*83)
      scene.onBeforeRender(renderer,scene,camera)
      const visible=floor.filter(({o})=>o.visible)
      assert.ok(visible.length>10&&visible.length<floor.length)
      assert.ok(visible.every(({o})=>o.geometry.drawRange.count>0))
    }
  }
  await t.test('The aircraft view retains the surveyed campus while software rendering cuts distant triangle cost',async()=>{
    const game=createGame({mode:'royale'},1879),stage=placement(game.arena)
    const pose=airCamera(game,camera,16/9,72)
    camera.position.copy(pose.position).applyMatrix4(stage.group.matrixWorld)
    camera.rotation.set(pose.pitch,pose.yaw+stage.angle,pose.roll,'YXZ')
    camera.updateMatrixWorld()
    const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    function visibleTriangles(){
      scene.onBeforeRender(renderer,scene,camera)
      let count=0
      scene.traverseVisible(o=>{
        if(!o.isMesh||o.frustumCulled&&!frustum.intersectsObject(o))return
        const g=o.geometry
        count+=Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
      })
      return count
    }
    env.reset()
    const original=floor.map(({o})=>[o,o.geometry,o.material])
    const high=visibleTriangles()
    env.reset()
    const restore=await prepareVisibility(scene,camera,async()=>{},true)
    const reduced=visibleTriangles()
    assert.ok(high>1_000_000)
    assert.ok(reduced>150_000&&reduced<high*.55,reduced+' of '+high)
    assert.equal(visibleTriangles(),reduced)
    for(const [o,g,m] of original){
      assert.equal(o.material,m)
      assert.equal(o.geometry.attributes.position,g.attributes.position)
    }
    restore()
    for(const [o,g] of original)assert.equal(o.geometry,g)
  })
})
