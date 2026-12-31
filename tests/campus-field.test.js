import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {getArena} from '../src/arena.js'
import {campusField} from '../src/campus-field.js'
import {createGame} from '../src/battle.js'
import {skipDrop} from '../src/drop.js'
import {eliminateRoyale,refreshZone,royaleRules} from '../src/royale.js'
import {participants} from '../src/renderer.js'
import {looks,matchLooks} from '../src/wardrobe.js'

const arena=getArena('campus')
const field=campusField(arena)
const {group}=field

test('The campus layer draws supplies and one transparent safety boundary',()=>{
  assert.deepEqual(group.children.map(o=>o.name),['Supplies · packs','Supplies · beacons','Safe zone'])
  for(const mesh of group.children){
    const {attributes,index}=mesh.geometry
    for(const a of Object.values(attributes)){
      assert.equal(a.count,attributes.position.count)
      assert.ok(a.array.every(Number.isFinite))
    }
    for(const n of index.array)assert.ok(n<attributes.position.count)
    const triangle=new T.Triangle()
    for(let n=0;n<index.count;n+=3){
      triangle.setFromAttributeAndIndices(attributes.position,index.getX(n),index.getX(n+1),index.getX(n+2))
      assert.ok(triangle.getArea()>1e-9)
    }
  }
})

test('The roster preserves all 200 identities, remote outfits and spectator viewpoint changes',()=>{
  const game=createGame({mode:'squad'},821)
  const team=participants(),defaults=matchLooks(1024)
  const clip={intersectsSphere:()=>true}
  assert.equal(team.update(game,clip,true,defaults),1)
  assert.equal(team.roster[199],game.hero)
  skipDrop(game)
  game.outfits={0:looks[20],3:looks[17],199:looks[103]}
  assert.equal(team.update(game,clip,true,defaults),200)
  assert.equal(team.roster[199],game.hero)
  assert.equal(team.looks[199],looks[20])
  for(let i=1;i<200;i++){
    assert.equal(team.roster[i-1],game.actors[i])
    assert.equal(team.looks[i-1],game.outfits[i]??defaults[i-1])
  }
  game.watching=3
  game.hero.alive=false
  game.actors[4].inactive=true
  game.actors[5].active=false
  assert.equal(team.update(game,clip,false,defaults),196)
  for(const key of [199,2,3,4])assert.equal(team.roster[key],null)
  assert.equal(team.looks[2],looks[17])
  delete game.outfits[3]
  assert.equal(team.update(game,clip,true,defaults),197)
  assert.equal(team.roster[2],game.actors[3])
  assert.equal(team.looks[2],defaults[2])
  const campaign=createGame({mode:'campaign'},481)
  assert.equal(team.update(campaign,clip,true,defaults),3)
  assert.ok(team.roster.slice(2,199).every(a=>a===null))
})

function frame(scene,game,eye,target){
  const camera=new T.PerspectiveCamera(72,16/9,.065,2200)
  const placement=scene.group.matrixWorld
  camera.position.copy(eye).applyMatrix4(placement)
  camera.lookAt(target.clone().applyMatrix4(placement))
  camera.updateMatrixWorld(true)
  const local=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(placement)
  const frustum=new T.Frustum().setFromProjectionMatrix(local)
  scene.update(game,eye,frustum)
  scene.group.updateMatrixWorld(true)
  return frustum
}

test('visible supplies and beacons stay paired through pickup, a fresh drop and turning away',()=>{
  const game=createGame({mode:'royale'},817)
  skipDrop(game)
  const packs=group.getObjectByName('Supplies · packs'),beacons=group.getObjectByName('Supplies · beacons')
  assert.ok(packs.isInstancedMesh&&beacons.isInstancedMesh)
  assert.ok(beacons.material.transparent&&!beacons.material.depthWrite)
  const eye=game.hero.position.clone()
  eye.y+=1.61
  const center=box=>new T.Vector3(box.x,box.y+.56,box.z)
  const first=game.loot.find(o=>center(o).distanceTo(eye)<67),look=center(first)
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
      const pos=group.worldToLocal(new T.Vector3().setFromMatrixPosition(a))
      const box=game.loot.find(item=>Math.hypot(pos.x-item.x,pos.z-item.z)<.001)
      assert.ok(box&&Math.abs(pos.y-box.y)<.05&&!visible.has(box))
      assert.ok(frustum.intersectsSphere(new T.Sphere(center(box),1.2)))
      visible.add(box)
    }
    return {visible,frustum}
  }
  const {visible,frustum}=draw(look)
  assert.ok(visible.has(first))
  const hidden=game.loot.filter(box=>!frustum.intersectsSphere(new T.Sphere(center(box),1.2)))
  assert.ok(hidden.length&&hidden.every(box=>!visible.has(box)))
  const crew=participants()
  crew.update(game,frustum,false,matchLooks(11))
  for(const a of game.actors.slice(1)){
    const bound=new T.Sphere(a.position.clone().add(new T.Vector3(0,.94,0)),1.88)
    assert.equal(!!crew.roster[a.id-1],frustum.intersectsSphere(bound))
  }
  game.hero.position.copy(first)
  for(let i=0;i<24&&game.loot.includes(first);i++)game.step()
  assert.ok(!game.loot.includes(first))
  assert.ok(!draw(look).visible.has(first))
  game.actors[1].position.copy(first)
  eliminateRoyale(game,game.actors[1])
  const drop=game.loot.find(box=>box.drop)
  assert.ok(drop&&draw(look).visible.has(drop))
  assert.ok(!draw(eye.clone().add(new T.Vector3(0,1,0))).visible.has(drop))
  const groundEye=eye.clone()
  eye.y+=arena.width+30
  const distant=draw(look)
  assert.ok(distant.frustum.containsPoint(look)&&distant.visible.size===0)
  eye.copy(groundEye)
  assert.ok(draw(look).visible.has(drop))
})

test('The boundary follows the shrinking circle and disappears at full closure',()=>{
  const game=createGame({mode:'royale'},162)
  skipDrop(game)
  const wall=group.getObjectByName('Safe zone')
  for(const ticks of [0,111*120,167*120,400*120]){
    game.ticks=ticks
    game.time=ticks/120
    refreshZone(game,0,90*120)
    frame(field,game,game.hero.position,new T.Vector3())
    assert.equal(wall.visible,ticks>0&&ticks<400*120)
    if(!wall.visible)continue
    assert.equal(wall.position.x,game.zone.x)
    assert.equal(wall.scale.z,game.zone.r)
    assert.ok(wall.material.transparent&&!wall.material.depthWrite)
    assert.ok(wall.geometry.attributes.ground.array.every(Number.isFinite))
  }
})
