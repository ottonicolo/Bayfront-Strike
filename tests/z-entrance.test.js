import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {blockZ} from '../src/block-z.js'
import {xDeck} from '../src/bridges.js'
import {World} from '../src/physics.js'

async function fixture(){
  const scene=new T.Scene(),campus=new T.Group(),loader=new GLTFLoader()
  const maps=Object.fromEntries(['bark','banyan','concrete','lawn','wood','sky','mulch'].map(k=>[k,new T.Texture()]))
  for(const id of ['B365291865802063A0','B365301861101063A0']){
    const bytes=await readFile(new URL('../site/models/'+id+'.glb',import.meta.url))
    const model=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
    model.scene.name=id
    campus.add(model.scene)
  }
  campus.updateMatrixWorld(true)
  blockZ(scene,campus,maps)
  const root=scene.getObjectByName('Block Z')
  assert.ok(root)
  root.updateMatrixWorld(true)
  return {root,campus}
}

test('Z screens leave both sides of the X–Z footbridge landing open',async()=>{
  const {root}=await fixture()
  const world=new World(root)
  function occupied(a,b){
    const direction=b.clone().sub(a)
    const distance=direction.length()
    return world.bvh.raycastFirst(new T.Ray(a,direction.normalize()),T.DoubleSide,0,distance)
  }
  for(let i=-17;i<=17;i++)for(const y of [.04,.29,.74,1.26,1.62,1.80,2.02]){
    const a=xDeck(97,i*.1,y),b=xDeck(103.59,i*.1,y)
    assert.ok(!occupied(a,b)&&!occupied(b,a),'bridge clearance at '+[i*.1,y])
  }
  const local=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(root.matrixWorld)
  for(const x of [-99.89,-97.16,-90.05]){
    const a=local(x,17.68,-247.88),b=local(x,17.68,-249.39)
    const front=occupied(a,b),back=occupied(b,a)
    assert.ok(front&&back&&front.distance<.55&&back.distance<.55,'retained side screen at '+x)
  }
})

test('Z upper landing stops walking at front glazing and the west return',async()=>{
  const {root,campus}=await fixture()
  const world=new World(campus)
  const walls=campus.getObjectByName('Block Z · landing')
  assert.equal(walls.children.length,2)
  const inverse=root.matrixWorld.clone().invert()
  for(const [x,z,dx,dz] of [[-96.513,-276.591,0,-1],[-93.709,-276.591,0,-1],[-91.298,-276.591,0,-1],[-89.558,-273.52,1,0]]){
    const pos=new T.Vector3(x-dx*1.8,22.916,z-dz*1.8).applyMatrix4(root.matrixWorld)
    const velocity=new T.Vector3(dx,0,dz).transformDirection(root.matrixWorld)
    const player={vx:0,vy:0,vz:0,grounded:true,flying:false}
    for(let i=0;i<96;i++){
      player.vx=velocity.x*3.1
      player.vz=velocity.z*3.1
      world.move(pos,player,1/120)
    }
    pos.applyMatrix4(inverse)
    const gap=(x-pos.x)*dx+(z-pos.z)*dz
    assert.ok(gap>.209&&gap<.24,[x,z,gap])
    assert.ok(Math.abs(pos.y-22.916)<.09)
  }
})
