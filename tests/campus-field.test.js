import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {getArena} from '../src/arena.js'
import {createGame} from '../src/battle.js'
import {campusField} from '../src/campus-field.js'
import {maps} from '../src/maps.js'
import {eliminateRoyale,refreshZone,royaleRules} from '../src/royale.js'

for(const key of ['stone','brick','concrete','limestone','mulch','wood','roof','glass','steel','zoysia','asphalt','aggregate'])maps[key]??=new T.Texture()
const arena=getArena('campus')
const field=campusField(arena,false,null,false)
const compact=campusField(arena,true,null,true)
const {group}=field
group.updateMatrixWorld(true)

function triangles(mesh,visit){
  const {index,attributes:{position}}=mesh.geometry
  const tri=new T.Triangle()
  for(let i=0;i<index.count;i+=3){
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
    tri.a.fromBufferAttribute(position,a).applyMatrix4(mesh.matrixWorld)
    tri.b.fromBufferAttribute(position,b).applyMatrix4(mesh.matrixWorld)
    tri.c.fromBufferAttribute(position,c).applyMatrix4(mesh.matrixWorld)
    visit(tri,a,b,c)
  }
}

test('campus meshes have finite vertex data, valid triangles, normals and usable texture coordinates',()=>{
  for(const mesh of group.children){
    const {geometry,material,name}=mesh
    const {index,attributes}=geometry,{position,normal,uv}=attributes
    assert.ok(index.count>0&&index.count%3===0&&index.array.every(i=>i<position.count),name)
    for(const [key,attr] of Object.entries(attributes)){
      assert.equal(attr.count,position.count,name+' '+key)
      assert.ok(attr.array.every(Number.isFinite),name+' '+key)
    }
    if(material.map)assert.ok(uv&&uv.itemSize===2,name)
    if(name.endsWith(' · ink'))assert.ok(uv.array.every(n=>n>=0&&n<=1),name)
    if(normal){
      const n=new T.Vector3()
      for(let i=0;i<normal.count;i++)assert.ok(Math.abs(n.fromBufferAttribute(normal,i).lengthSq()-1)<.001,name)
    }
    const u=new T.Vector2(),v=u.clone(),w=u.clone()
    triangles(mesh,(tri,a,b,c)=>{
      assert.ok(tri.getArea()>0,name)
      if(!uv)return
      u.fromBufferAttribute(uv,a)
      v.fromBufferAttribute(uv,b).sub(u)
      w.fromBufferAttribute(uv,c).sub(u)
      assert.ok(Math.abs(v.cross(w))>0,name+' UV')
    })
  }
})

test('visible walls face outwards at collision planes and porticos span their walkable footprint',()=>{
  const probes=new Map(),normal=new T.Vector3()
  const key=(axis,sign,value)=>axis+sign+'/'+Math.round(value*1000)
  function probe(axis,sign,point){
    const id=key(axis,sign,point[axis])
    if(!probes.has(id))probes.set(id,new Set())
    probes.get(id).add(point)
  }
  for(const b of arena.blocks){
    if(b.style==='tree')continue
    for(const side of [-1,1])for(const edge of [-1,1])for(const y of [b.y0+.1,b.y1-.1]){
      probe('x',side,new T.Vector3(side>0?b.x1:b.x0,y,b.z+edge*(b.d/2-.04)))
      probe('z',side,new T.Vector3(b.x+edge*(b.w/2-.04),y,side>0?b.z1:b.z0))
    }
  }
  for(const {x,z,w,d,h} of arena.canopies){
    for(const dx of [-.49,0,.49])for(const dz of [-.49,0,.49])probe('y',-1,new T.Vector3(x+w*dx,h,z+d*dz))
  }
  assert.ok(probes.size)
  for(const mesh of group.children){
    if(!mesh.name.startsWith('Campus · ')||mesh.isInstancedMesh)continue
    triangles(mesh,tri=>{
      tri.getNormal(normal)
      const axis=Math.abs(normal.x)>.99999?'x':Math.abs(normal.z)>.99999?'z':'y'
      if(Math.abs(normal[axis])<.99999)return
      const pending=probes.get(key(axis,Math.sign(normal[axis]),tri.a[axis]))
      if(pending?.size)for(const point of pending)if(tri.containsPoint(point))pending.delete(point)
    })
  }
  for(const [id,pending] of probes)assert.equal(pending.size,0,id+' missing '+pending.values().next().value?.toArray())
})

test('campus ground, painted surfaces and roofs cover the same world coordinates as the game map',()=>{
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,-1,0)
  function covers(name,x,z,y){
    ray.ray.origin.set(x,y+1,z)
    const hits=ray.intersectObject(group.getObjectByName(name),false)
    assert.ok(hits.some(hit=>Math.abs(hit.point.y-y)<.05),[name,x,y,z].join(' '))
  }
  const materials={track:'sport',court:'sport',lawn:'lawn',water:'water',paving:'path'}
  for(const b of [...arena.districts,...arena.surfaces]){
    const name='Plaza · '+(b.id===undefined?materials[b.kind]:'pavers')
    const floor=b.kind==='water'?arena.blocks.find(block=>block.x===b.x&&block.z===b.z).y1:arena.elevation(b.x,b.z)
    for(const dx of [-.49,0,.49])for(const dz of [-.49,0,.49])covers(name,b.x+b.w*dx,b.z+b.d*dz,floor)
  }
  for(const r of arena.roads)for(const offset of [-.99,0,.99]){
    covers('Plaza · road',r,offset*arena.depth,0)
    covers('Plaza · road',offset*arena.width,r,0)
  }
  for(const b of arena.blocks)if(b.style==='building')covers('Campus · roof',b.x,b.z,b.y1)
})

function shadows(scene){
  let texture
  for(const surface of ['road','lawn','pavers','path','sport','sidewalk']){
    const mat=scene.group.getObjectByName('Plaza · '+surface).material
    const shader={...T.ShaderLib.standard,uniforms:{}}
    mat.onBeforeCompile(shader)
    texture??=shader.uniforms.contactMap.value
    assert.ok(texture.isDataTexture&&texture===shader.uniforms.contactMap.value)
    assert.ok(shader.uniforms.aggregate.value===maps.aggregate)
  }
  const {data,width,height}=texture.image
  assert.equal(data.length,width*height)
  return (x,z)=>data[Math.floor((z/(2*arena.depth)+.5)*height)*width+Math.floor((x/(2*arena.width)+.5)*width)]
}

test('contact shading follows footprints and the basic renderer bakes shade under porticos',()=>{
  const sample=shadows(field),baked=shadows(compact)
  const open=arena.roads.flatMap(x=>arena.roads.map(z=>sample(x,z)))
  const dark=arena.blocks.map(b=>sample(b.x,b.z))
  assert.ok(Math.min(...open)-Math.max(...dark)>50)
  const clear=arena.canopies.filter(c=>sample(c.x,c.z)>=Math.min(...open))
  assert.ok(clear.length>0)
  for(const c of clear)assert.ok(baked(c.x,c.z)<sample(c.x,c.z))
  for(const b of arena.blocks)assert.ok(baked(b.x,b.z)<=sample(b.x,b.z))
})

function frame(scene,game,eye,target){
  const camera=new T.PerspectiveCamera(72,16/9,.065,2200)
  camera.position.copy(eye)
  camera.lookAt(target)
  camera.updateMatrixWorld(true)
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  scene.update(game,camera,frustum)
  scene.group.updateMatrixWorld(true)
  return frustum
}

test('visible supplies and beacons stay paired through pickup, a fresh drop and turning away',()=>{
  const game=createGame({mode:'royale'},817)
  const packs=group.getObjectByName('Supplies · packs'),beacons=group.getObjectByName('Supplies · beacons')
  assert.ok(packs.isInstancedMesh&&beacons.isInstancedMesh)
  assert.ok(beacons.material.transparent&&!beacons.material.depthWrite)
  const eye=game.hero.position.clone()
  eye.y+=1.61
  const center=box=>new T.Vector3(box.x,box.y+.56,box.z)
  const first=game.loot[0],look=center(first)
  function draw(target){
    const frustum=frame(field,game,eye,target)
    assert.equal(packs.count,beacons.count)
    assert.equal(packs.visible,packs.count>0)
    assert.equal(beacons.visible,packs.visible)
    assert.equal(beacons.material.uniforms.clock.value,game.time)
    const visible=new Set()
    for(let i=0;i<packs.count;i++){
      const a=new T.Matrix4(),b=new T.Matrix4()
      packs.getMatrixAt(i,a)
      beacons.getMatrixAt(i,b)
      a.premultiply(packs.matrixWorld)
      b.premultiply(beacons.matrixWorld)
      assert.ok(a.equals(b)&&Math.abs(a.determinant()-1)<.0001)
      const pos=new T.Vector3().setFromMatrixPosition(a)
      const box=game.loot.find(item=>Math.hypot(pos.x-item.x,pos.z-item.z)<.001)
      assert.ok(box&&Math.abs(pos.y-box.y)<.05&&!visible.has(box))
      assert.ok(frustum.intersectsSphere(new T.Sphere(center(box),1.2)))
      visible.add(box)
    }
    return {visible,frustum}
  }
  const {visible,frustum}=draw(look)
  assert.ok(visible.has(first))
  const hidden=game.loot.filter(box=>{
    const p=center(box)
    return p.distanceTo(eye)<100&&frustum.containsPoint(p)&&field.hidden(p.x,p.y,p.z,1.2)
  })
  assert.ok(hidden.length&&hidden.every(box=>!visible.has(box)))
  game.hero.position.copy(first)
  for(let i=0;i<24&&game.loot.includes(first);i++)game.step()
  assert.ok(!game.loot.includes(first))
  assert.ok(!draw(look).visible.has(first))
  game.actors[1].position.copy(first)
  eliminateRoyale(game,game.actors[1])
  const drop=game.loot.find(box=>box.drop)
  assert.ok(drop&&draw(look).visible.has(drop))
  assert.equal(draw(eye.clone().add(new T.Vector3(0,1,0))).visible.size,0)
  const groundEye=eye.clone()
  eye.y+=arena.width
  const distant=draw(look)
  assert.ok(distant.frustum.containsPoint(look)&&distant.visible.size===0)
  eye.copy(groundEye)
  assert.ok(draw(look).visible.has(drop))
})

test('the compact field shows the current playable zone through every shrinking phase',()=>{
  const game=createGame({mode:'royale'},162)
  const wall=compact.group.getObjectByName('Safe zone'),{position}=wall.geometry.attributes
  const p=new T.Vector3(),eye=game.hero.position.clone(),stages=new Set()
  eye.y+=1.61
  assert.ok(wall.material.transparent&&!wall.material.depthWrite&&wall.material.side===T.DoubleSide)
  for(let time=0;time<=royaleRules.time;time++){
    game.ticks=time*120
    game.time=time
    game.remaining=royaleRules.time-time
    refreshZone(game)
    const {zone}=game
    frame(compact,game,eye,new T.Vector3(zone.x,eye.y,zone.z))
    const far=Math.hypot(arena.width+Math.abs(zone.x),arena.depth+Math.abs(zone.z))
    if(zone.radius===0||zone.radius>far+.5)assert.equal(wall.visible,false)
    if(zone.radius>.01&&zone.radius<=far)assert.equal(wall.visible,true)
    if(!wall.visible)continue
    if(zone.closing)stages.add(zone.stage)
    assert.equal(wall.material.uniforms.time.value,time)
    assert.equal(wall.material.uniforms.radius.value,zone.radius)
    let low=Infinity,high=-Infinity
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(wall.matrixWorld)
      assert.ok(Math.abs(Math.hypot(p.x-zone.x,p.z-zone.z)-zone.radius)<.0001)
      low=Math.min(low,p.y)
      high=Math.max(high,p.y)
    }
    assert.ok(low<=0&&high>=eye.y)
  }
  assert.equal(stages.size,royaleRules.stages)
  assert.ok(!wall.visible)
})
