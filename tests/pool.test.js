import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {District,location3} from '../src/fabric.js'
import {poolNorth} from '../src/poolNorth.js'

async function fixture(){
  const bytes=await readFile(new URL('../site/models/B365561835502063A0.glb',import.meta.url))
  const {scene:platform}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
  const campus=new T.Group(),scene=new T.Scene(),maps=new Proxy({},{get:()=>new T.Texture()})
  campus.add(platform)
  campus.updateMatrixWorld(true)
  const originals=new Map()
  platform.traverse(o=>{
    if(!o.isMesh)return
    o.material.side=T.DoubleSide
    originals.set(o,[o.geometry,o.geometry.index.count])
  })
  const zone=new District('Pool',maps,[-115.65,5,-52.06],[14,12,35])
  poolNorth(zone,campus,maps)
  zone.finish(scene,campus)
  for(const [o,[geometry,n]] of originals){
    assert.equal(o.geometry,geometry)
    assert.equal(o.geometry.index.count,n)
  }
  return {platform,zone}
}

test('Pool service doors, grilles and fins follow the surveyed platform',async()=>{
  const {platform,zone}=await fixture()
  const cast=zone.buildings.getObjectByName('Pool · cast')
  const frames=zone.buildings.getObjectByName('Pool · frame')
  const ray=new T.Raycaster()
  for(const [x,z,degrees,points] of [
    [-114.5,-87.1,0,[[.33,6],[-.44,6.767],[-2.03,7.063],[2.811,7.264]]],
    [-106.3,-93.1,97.5,[[2.349,6],[2.344,6.884]]],
    [-119.4,-94.3,-112,[[-5.31,5.2],[-5.31,6.81],[-1.914,5.366],[-1.912,6.902],[2.73,6.778]]],
    [-111.9,-99.3,164,[[-3.801,5.713],[-2.985,6.76],[-2.167,5.71],[-1.352,7.131],[-.533,5.813]]]
  ]){
    const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
    for(const [u,y] of points){
      ray.ray.origin.copy(location3(x+c*u+s*1.2,y,z-s*u+c*1.2))
      ray.ray.direction.copy(location3(-s,0,-c))
      const [base,cladding,frame]=[platform,cast,frames].map(o=>ray.intersectObject(o,true)[0]?.distance)
      assert.ok(frame<cladding&&cladding<base,'surface order at '+[x,z,u,y,base,cladding,frame])
      assert.ok(base-cladding<.046&&cladding-frame<.285,'depth at '+[x,z,u,y])
    }
  }
})

test('Equipment yard has continuous fencing, working clearance and bounded geometry',async()=>{
  const {zone}=await fixture()
  const wire=zone.hard.getObjectByName('Pool · wire/solid')
  const slab=zone.hard.getObjectByName('Pool · plaster/solid')
  const boxes=zone.hard.getObjectByName('Pool · frame/solid')
  const a=-112*Math.PI/180,s=Math.sin(a),c=Math.cos(a)
  const point=(u,y,d)=>location3(-119.4+u*c+s*d,y,-94.3-u*s+c*d)
  const ray=new T.Raycaster()
  for(const x of [-1.51,.481,3.97,5.985]){
    ray.ray.origin.copy(point(x,5.34,4))
    ray.ray.direction.copy(location3(-s,0,-c))
    const hits=ray.intersectObject(boxes)
    assert.ok(hits.length&&hits[0].distance>1.2,'equipment setback')
    ray.ray.origin.copy(point(x,7.53,1.01))
    ray.ray.direction.set(0,-1,0)
    const support=ray.intersectObject(slab)[0]
    assert.ok(Math.abs(support.point.y-4.83)<.001)
  }
  const mid=6.126
  for(let i=-56;i<=56;i++){
    ray.ray.origin.copy(point(i*.116+.024,mid+.024,3.94))
    ray.ray.direction.copy(location3(-s,0,-c))
    const front=ray.intersectObject(wire)[0]
    assert.ok(front&&Math.abs(front.distance-.954)<.004,'west fencing at '+i)
  }
  for(const k of [-1,1])for(let j=-14;j<=14;j++){
    ray.ray.origin.copy(point(k*7.14,mid+.024,1.28+j*.116+.024))
    ray.ray.direction.copy(location3(-k*c,0,k*s))
    const side=ray.intersectObject(wire)[0]
    assert.ok(side&&Math.abs(side.distance-.562)<.004,'return fencing at '+[k,j])
  }
  const bounds=new T.Box3().setFromObject(wire)
  assert.ok(bounds.max.y>7.3&&bounds.min.y<4.94)
  let triangles=0
  for(const root of [zone.buildings,zone.hard])root.traverse(o=>{
    if(!o.isMesh)return
    for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
    assert.ok(o.geometry.index.array.every(i=>i<o.geometry.attributes.position.count))
    triangles+=o.geometry.index.count/3
  })
  assert.ok(triangles<6500)
})

test('Pool service room cladding returns over the corner and soffit',async()=>{
  const {zone}=await fixture()
  const cast=zone.buildings.getObjectByName('Pool · cast')
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,1,0)
  for(const [x,z] of [[-115,-90],[-117,-96],[-111,-97],[-107.6,-95]]){
    ray.ray.origin.copy(location3(x,9.01,z))
    const [roof]=ray.intersectObject(cast)
    assert.ok(roof&&Math.abs(roof.point.y-10.12)<.001)
    assert.ok(roof.normal.y<-.99)
  }
  for(const [x,y] of [[-106.75,8.35],[-106.48,9.24],[-106.3,9.81]]){
    ray.ray.origin.copy(location3(x,y,-95.1))
    ray.ray.direction.copy(location3(0,0,-1))
    const [corner]=ray.intersectObject(cast)
    assert.ok(corner&&corner.distance<5,'turned corner at '+[x,y])
  }
})
