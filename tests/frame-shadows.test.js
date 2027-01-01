import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createFrames} from '../src/frames.js'
import {createFrameShadows,preheatFrameShadows} from '../src/frame-shadows.js'
import {arenas,getArena} from '../src/arena.js'
import {placement} from '../src/field.js'
import {createAccess} from '../src/roof-access.js'
import {buildings} from '../src/places.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b)
const actor=i=>({position:v(i-4,12.68,i%3-1),team:i&1,alive:true,grounded:true,yaw:.71*i,pitch:.14,
  weapon:['rifle','smg','marksman','pistol'][i%4],reload:0,hit:10,fire:.02,speed:2.3,moveX:1,moveZ:2})
function fixture(count=9){
  const scene=new T.Scene(),sun=new T.DirectionalLight()
  sun.castShadow=true
  sun.position.set(110,199,70)
  scene.add(sun,sun.target)
  const fields={},items=[]
  function add(parent,name,material){
    const mesh=new T.Mesh(new T.BoxGeometry(),material)
    mesh.name=name;mesh.receiveShadow=true
    parent.add(mesh);items.push(mesh)
  }
  add(scene,'University Square · lawn',new T.MeshStandardMaterial())
  const grass=new T.MeshLambertMaterial()
  for(let i=0;i<3;i++)add(scene,'University Square · grass blades',grass)
  for(const name of ['Stair flights','B365561835502063A0 · envelope','Shaw / arcade paving','Eastern wings · limestone/solid']){
    add(scene,name,new T.MeshStandardMaterial())
  }
  for(const id of [...arenas,'campus'])fields[id]=placement(getArena(id))
  const current={target:{name:'prior'},face:3,mip:2}
  const renderer={
    autoClear:true,shadowMap:{enabled:true,needsUpdate:true},capabilities:{maxTextureSize:8192},calls:0,
    getRenderTarget:()=>current.target,getActiveCubeFace:()=>current.face,getActiveMipmapLevel:()=>current.mip,
    setRenderTarget(target,face=0,mip=0){Object.assign(current,{target,face,mip})},
    clear(...args){assert.deepEqual(args,[false,true,false])},
    render(layer){
      this.calls++
      assert.equal(this.autoClear,false)
      assert.notEqual(layer,scene)
      assert.equal(layer.children.length,1)
      this.proxy=layer.children[0]
      this.buffer=current.target
    }
  }
  const bodies=createFrames(count),actors=Array.from({length:count},(_,i)=>actor(i))
  bodies.update(actors,.32,1/120)
  function start(compact=false){return createFrameShadows(renderer,scene,fields,bodies,compact)}
  function apply(shadows,id='canopy',quality='auto',eye,climate){
    shadows.update(fields[id],getArena(id),quality,eye,climate)
  }
  return {scene,sun,items,fields,renderer,bodies,actors,start,apply,current}
}
function compile(material){
  const target=material.isMeshStandardMaterial?T.ShaderLib.standard:T.ShaderLib.lambert
  const shader={vertexShader:target.vertexShader,fragmentShader:target.fragmentShader,uniforms:{}}
  material.onBeforeCompile(shader)
  return shader
}

function referenceGroups(mesh){
  const {position,travel}=mesh.geometry.attributes,ids=mesh.geometry.index.array
  if(!['rifle','smg','marksman','pistol'].includes(mesh.name))return [Array.from(new Set(ids))]
  const groups=new Map()
  for(let i=0;i<ids.length;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2]
    const y=(position.getY(a)+position.getY(b)+position.getY(c))/3
    const z=(position.getZ(a)+position.getZ(b)+position.getZ(c))/3
    let group=5+Math.floor((.05-z)/.245)
    if(travel.getZ(a))group=travel.getX(a)===0?1:2
    else if(y>.067)group=3
    else if(y<-.082)group=4
    if(!groups.has(group))groups.set(group,new Set())
    groups.get(group).add(a).add(b).add(c)
  }
  return Array.from(groups.values(),set=>Array.from(set))
}

test('Sliced fitting preserves every ordered support point and keeps moving tails out of the reload groups',async()=>{
  const {start,apply,bodies,actors,renderer}=fixture(200)
  const gear=actors.map((a,i)=>({face:i%20,head:i%8,body:i%8,pack:i%8,pants:i%8}))
  for(const a of actors)a.reload=.45
  bodies.update(actors,1.25,1/60,gear,v(1,14,0))
  await assert.rejects(preheatFrameShadows(bodies,async()=>{throw Error('interrupted')},0),/interrupted/)
  let slices=0
  const warming=preheatFrameShadows(bodies,async()=>{slices++},0)
  assert.equal(warming,preheatFrameShadows(bodies))
  await warming
  assert.ok(slices>200)
  const shadows=start()
  try{
    apply(shadows)
    const {proxy}=renderer
    const {position:basis,pose}=proxy.geometry.attributes
    const {width,height,data}=proxy.material.uniforms.frameHulls.value.image
    assert.equal(width,42)
    let row=0,instances=0,tails=0
    for(const source of bodies.group.children){
      if(!source.isInstancedMesh||!source.receiveShadow)continue
      const xyz=source.geometry.attributes.position.array
      for(const points of referenceGroups(source)){
        for(let i=0;i<width;i++){
          const x=basis.getX(i),y=basis.getY(i),z=basis.getZ(i)
          let best=-Infinity,winner=0
          for(let j=0;j<points.length;j++){
            const k=points[j]*3,d=x*xyz[k]+y*xyz[k+1]+z*xyz[k+2]
            if(d>best){best=d;winner=k}
          }
          const at=4*(row*width+i)
          for(let k=0;k<3;k++)assert.equal(data[at+k],xyz[winner+k],source.name)
          assert.equal(data[at+3],1)
        }
        if(source.visible)for(let i=0;i<source.count;i++){
          assert.equal(pose.getX(instances),row)
          if(source.name.includes('Tail')){
            assert.equal(pose.getZ(instances),0)
            assert.equal(pose.getW(instances),0)
            tails++
          }
          instances++
        }
        row++
      }
    }
    assert.equal(row,height)
    assert.equal(instances,proxy.count)
    assert.equal(tails,110)
  }finally{shadows.dispose();bodies.dispose()}
})

test('A changed position buffer invalidates its cached support points while independent maps stay intact',async()=>{
  const {start,apply,bodies,renderer}=fixture()
  const mesh=bodies.group.children.find(m=>m.isInstancedMesh&&m.receiveShadow)
  const g=mesh.geometry,position=g.attributes.position.clone()
  g.setAttribute('position',position)
  await preheatFrameShadows(bodies)
  const prior=start()
  apply(prior)
  const original=renderer.proxy.material.uniforms.frameHulls.value.image.data
  prior.dispose()
  const first=g.index.getX(0)
  position.setX(first,5)
  position.needsUpdate=true
  const changed=start()
  try{
    apply(changed)
    const updated=renderer.proxy.material.uniforms.frameHulls.value.image.data
    assert.notEqual(original,updated)
    assert.ok(!original.subarray(0,42*4).includes(5))
    assert.ok(updated.subarray(0,42*4).includes(5))
    assert.deepEqual(original.subarray(42*4),updated.subarray(42*4))
  }finally{changed.dispose();bodies.dispose()}
})

test('All nine rigs cast in one lightweight pass through a dedicated depth map',()=>{
  const {start,renderer,bodies,items,current,apply}=fixture()
  const initial=current.target,shadows=start()
  const matrices=bodies.group.children.map(o=>o.instanceMatrix.array.slice())
  apply(shadows)
  assert.equal(renderer.calls,1)
  const {buffer,proxy}=renderer
  assert.ok(buffer.width*buffer.height<=2000000)
  assert.equal(buffer.depthTexture.compareFunction,T.LessEqualCompare)
  assert.equal(buffer.depthTexture.magFilter,T.LinearFilter)
  assert.equal(proxy.material.colorWrite,false)
  assert.ok(proxy.count>=9*14&&proxy.count*proxy.geometry.index.count/3<20000)
  assert.equal(proxy.castShadow,false)
  assert.deepEqual(proxy.instanceMatrix.updateRanges,[{start:0,count:proxy.count*16}])
  assert.deepEqual(proxy.geometry.attributes.pose.updateRanges,[{start:0,count:proxy.count*4}])
  assert.ok(proxy.instanceMatrix.array.every(Number.isFinite))
  const shapes=proxy.material.uniforms.frameHulls.value.image
  assert.equal(shapes.width,proxy.geometry.attributes.position.count)
  assert.ok(shapes.data.every(Number.isFinite))
  assert.deepEqual(bodies.group.children.map(o=>o.instanceMatrix.array),matrices)
  assert.ok(bodies.group.getObjectByName('Contact').visible)
  assert.equal(current.target,initial)
  assert.equal(current.face,3)
  assert.equal(current.mip,2)
  assert.equal(renderer.autoClear,true)
  assert.equal(renderer.shadowMap.needsUpdate,true)
  for(const {material} of items){
    const shader=compile(material)
    assert.equal(shader.uniforms.frameDepth.value,buffer.depthTexture)
    assert.equal(shader.fragmentShader.match(/uniform highp sampler2DShadow frameDepth/g).length,1)
    assert.match(shader.vertexShader,/frameProject\*modelMatrix/)
  }
})

test('Local rig points and world receivers coincide along the real sun vector in every arena',()=>{
  const {start,sun,fields,bodies,items,renderer,apply}=fixture()
  bodies.group.position.set(.14,.23,-.08)
  bodies.group.rotation.y=.64
  const shadows=start(),uniforms=compile(items[0].material).uniforms
  for(const id of [...arenas,'campus']){
    const field=fields[id].group
    for(const light of [v(110,199,70),v(-18,50,17)]){
      sun.target.position.copy(field.position)
      sun.position.copy(light).add(field.position)
      apply(shadows,id)
      const local=v(2.32,15.64,-3.173)
      const world=local.clone().applyMatrix4(bodies.group.matrix).applyMatrix4(field.matrixWorld)
      const cast=local.applyMatrix4(renderer.proxy.material.uniforms.frameCast.value)
      const ground=world.clone().addScaledVector(light,-(world.y-field.position.y-13.8)/light.y)
      const receive=ground.applyMatrix4(uniforms.frameProject.value)
      close(cast.x,receive.x);close(cast.y,receive.y)
      for(const value of [...cast,...receive])assert.ok(value>0&&value<1)
      assert.ok(cast.z<receive.z)
      const top=world.clone().addScaledVector(light,1/light.y).applyMatrix4(uniforms.frameProject.value)
      assert.ok(top.z<cast.z)
    }
  }
})

test('Reload, fading, spectating and empty batches do not leave stale silhouettes',()=>{
  const {start,actors,bodies,renderer,items,apply}=fixture()
  const shadows=start()
  const power=compile(items[0].material).uniforms.framePower
  const a=actors[0]
  a.reload=.45
  bodies.update([a],2,.08)
  apply(shadows)
  const proxy=renderer.proxy,pose=proxy.geometry.attributes.pose
  assert.ok(Array.from({length:proxy.count},(_,i)=>pose.getZ(i)).some(x=>x<-.13))
  assert.equal(power.value,1)
  a.alive=false;a.death=1.02
  bodies.update([a],3,.01)
  apply(shadows)
  for(let i=0;i<proxy.count;i++)assert.ok(pose.getY(i)>.05&&pose.getY(i)<.95)
  a.death=2
  bodies.update([a,null],4,.01)
  apply(shadows)
  assert.equal(proxy.count,0)
  assert.equal(power.value,0)
  assert.equal(renderer.calls,2)
  bodies.update([null,actors[1]],5,.01)
  apply(shadows,'canopy','performance')
  assert.equal(power.value,0)
  assert.equal(renderer.calls,2)
  apply(shadows,'canopy','ultra')
  assert.equal(power.value,1)
  assert.equal(renderer.calls,3)
})

test('Receivers preserve material customizations, even when a render fails',()=>{
  const {start,renderer,current,items,apply}=fixture()
  const material=items[0].material,original=()=> 'original'
  const hook=shader=>{shader.uniforms.prior={value:17}}
  material.onBeforeCompile=hook
  material.customProgramCacheKey=original
  const shadows=start()
  assert.equal(compile(material).uniforms.prior.value,17)
  assert.match(material.customProgramCacheKey(),/^original-/)
  renderer.render=()=>{throw Error('aborted')}
  assert.throws(()=>apply(shadows),/aborted/)
  assert.equal(renderer.autoClear,true)
  assert.deepEqual(current,{target:{name:'prior'},face:3,mip:2})
  shadows.dispose();shadows.dispose()
  assert.equal(material.onBeforeCompile,hook)
  assert.equal(material.customProgramCacheKey,original)
  apply(shadows)
})

test('Compact, software and unsupported devices keep the existing contact-only path',()=>{
  const {start,items,renderer,bodies,apply}=fixture()
  const before=items.map(o=>o.material.onBeforeCompile)
  const compact=start(true)
  renderer.capabilities.maxTextureSize=1024
  const small=start()
  renderer.capabilities.maxTextureSize=8192
  renderer.shadowMap.enabled=false
  const basic=start()
  for(const variant of [compact,small,basic]){
    assert.equal(variant.enabled,false)
    apply(variant)
    variant.dispose()
  }
  assert.equal(renderer.calls,0)
  assert.deepEqual(items.map(o=>o.material.onBeforeCompile),before)
  assert.ok(bodies.group.getObjectByName('Contact').visible)
})

test('The shadow map follows the observer across the entire campus at the measured height',()=>{
  const {start,renderer,apply}=fixture()
  const shadows=start(),arena=getArena('campus')
  for(const [x,z] of arena.starts){
    const feet=v(x,arena.elevation(x,z),z)
    apply(shadows,'campus','auto',feet)
    const projected=feet.applyMatrix4(renderer.proxy.material.uniforms.frameCast.value)
    assert.ok(Math.abs(projected.x-.5)<.001&&Math.abs(projected.y-.5)<.001)
    assert.ok(projected.z>.1&&projected.z<1)
  }
})

test('Rooftops receive the observer shadow even at the highest tower and restore their material on disposal',()=>{
  const {start,renderer,apply}=fixture()
  const shadows=start(),arena=getArena('campus'),access=createAccess(arena)
  const surface=access.group.getObjectByName('Roof · decks')
  const original=surface.material.onBeforeCompile
  shadows.attach(access.group)
  shadows.attach(access.group)
  const shader=compile(surface.material)
  assert.equal(shader.fragmentShader.match(/uniform highp sampler2DShadow frameDepth/g).length,1)
  assert.match(shader.vertexShader,/attribute vec2 slabSize;/)
  assert.match(shader.fragmentShader,/fwidth\(panel\)/)
  assert.equal(surface.geometry.attributes.position.count,surface.geometry.attributes.slabSize.count)
  for(const mesh of access.group.children){
    assert.equal(mesh.castShadow,!!mesh.material.isMeshStandardMaterial)
    assert.equal(mesh.castShadow,mesh.receiveShadow)
  }
  for(const h of buildings(arena)){
    const feet=v(h.x,h.y,h.z)
    apply(shadows,'campus','auto',feet)
    const cast=renderer.proxy.material.uniforms.frameCast.value
    const head=feet.clone().add(v(0,1.92,0)).applyMatrix4(cast)
    feet.applyMatrix4(cast)
    assert.ok(head.z>0&&head.z<feet.z&&feet.z<1)
    assert.ok(Math.abs(feet.x-.5)<.001&&Math.abs(feet.y-.5)<.001)
  }
  shadows.dispose()
  assert.equal(surface.material.onBeforeCompile,original)
  access.dispose()
})

test('Cloud cover and rain soften live shadows on the roof and courtyard together',()=>{
  const {start,items,apply}=fixture()
  const shadows=start(),arena=getArena('campus'),access=createAccess(arena)
  shadows.attach(access.group)
  const deck=access.group.getObjectByName('Roof · decks')
  const roof=compile(deck.material).uniforms.framePower
  const court=compile(items[0].material).uniforms.framePower
  assert.equal(roof,court)
  const position=v(3,14,35)
  for(const night of [0,1]){
    let last=2
    for(const [cover,rain] of [[0,0],[.5,0],[1,0],[1,.5],[1,1]]){
      const climate=new T.Vector4(cover,rain,0,night)
      apply(shadows,'campus','auto',position,climate)
      assert.ok(court.value>0&&court.value<last)
      last=court.value
    }
  }
  apply(shadows,'campus','performance',position)
  assert.equal(court.value,0)
  shadows.dispose()
  access.dispose()
})
