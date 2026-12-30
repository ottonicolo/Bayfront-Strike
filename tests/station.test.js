import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {streets} from '../src/streets.js'
import {World} from '../src/physics.js'

const root=new T.Group(),scene=new T.Scene(),up=new T.Vector3(0,1,0)
const place=(x,y,z)=>new T.Vector3(x,y,z).applyAxisAngle(up,-Math.PI*.03)
const local=p=>p.clone().applyAxisAngle(up,Math.PI*.03)
scene.add(root)
const fetch0=globalThis.fetch
try{
  globalThis.fetch=async url=>{
    assert.equal(url,'district.bin')
    return new Response(await readFile(new URL('../site/district.bin',import.meta.url)))
  }
  const maps=Object.fromEntries(['bark','banyan','mulch','sprig','lawn','sky','concrete','asphalt'].map(k=>[k,new T.Texture()]))
  await streets(scene,root,maps)
}finally{
  globalThis.fetch=fetch0
}
scene.updateMatrixWorld(true)
const world=new World(root)

test('Hung Hom adds solid shelters and shares fleet meshes',t=>{
  const fleet=root.getObjectByName('Hung Hom / parked buses')
  assert.equal(fleet.children.length,4)
  assert.equal(new Set(fleet.children.map(m=>m.geometry)).size,2)
  let count=0,draws=0
  scene.traverse(o=>{
    if(!o.isMesh||!(/^(Hung Hom \/|Double decker \/)/).test(o.name))return
    count+=o.geometry.index.count/3
    draws++
    for(const buffer of Object.values(o.geometry.attributes))assert.ok(buffer.array.every(Number.isFinite))
  })
  assert.ok(count>6000&&count<=15000&&draws<=11)
  const bay=root.getObjectByName('Hung Hom / platform furniture')
  assert.ok(bay)
  const platforms=[[214.52,237.58,-17.04],[211.24,237.5,-7.26],[207.86,237.51,-1.43],[207.88,237.47,4.54],
    [260.73,275.11,-17.03],[267.16,285.12,-7.19],[268.68,293.83,-1.34],[278.22,303.46,4.59]]
  let checked=0
  for(const [a,b,z] of platforms){
    const x=(a+b)*.5
    for(const dx of [-2.35,0,2.35]){
      for(const d of [-.738,.738]){
        const roof=world.floor(place(x+dx,18,z+d),3)
        assert.ok(roof>16.23&&roof<16.78)
        const deck=world.floor(place(x+dx,15,z+d),2)
        assert.ok(deck>13.69&&deck<13.73)
        checked++
      }
    }
  }
  t.diagnostic(JSON.stringify({draws,count,checked}))
})

test('First person paths cross the terminus and stop at the parked buses',()=>{
  function walk(x,z,x2,z2){
    const p=place(x,13.6,z)
    const velocity=place(x2-x,0,z2-z).normalize().multiplyScalar(3.2)
    const m={grounded:true,flying:false,vy:0}
    for(let i=0;i<Math.ceil(Math.hypot(x2-x,z2-z)*120/3.2);i++){
      m.vx=velocity.x
      m.vz=velocity.z
      world.move(p,m,1/120)
      assert.ok(p.y>13.43&&p.y<13.77)
    }
    return local(p)
  }
  assert.ok(walk(241.6,-30,241.6,10).z>9.9)
  assert.ok(walk(241.6,10,241.6,-30).z< -29.9)
  assert.ok(walk(201.1,-6.47,239.6,-6.47).x>239.54)
  for(const [x,z] of [[228.8,-4.36],[225,7.72],[279.07,-4.34],[275.3,-13.81]]){
    const pos=walk(x+9,z,x,z)
    assert.ok(pos.x>x+6.28&&pos.x<x+6.5,[x,z,pos.x])
    for(const dx of [-4.289,-2.723,3.268])for(const side of [-1.148,1.148]){
      const foot=place(x+dx,13.7,z+side)
      const surface=root.getObjectByName('Station podium')
      const ground=new T.Raycaster(foot,new T.Vector3(0,-1,0),0,.32).intersectObject(surface)[0]
      const vehicle=root.getObjectByName('Hung Hom / parked buses').children.find(m=>m.position.x===x)
      const tyre=new T.Vector3(dx,.003,side).applyMatrix4(vehicle.matrixWorld)
      assert.ok(ground&&Math.abs(ground.point.y-tyre.y)<.012,[x,z,dx,tyre.y,ground?.point.y])
    }
  }
})

test('Rail heads follow surveyed terrain and retain paired spacing',async t=>{
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const terrain=new T.Group(),loader=new GLTFLoader()
  for(const id of ['T36000180000106E12','T36750180000106E13']){
    const bytes=await readFile(new URL('../site/models/'+id+'.glb',import.meta.url))
    const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
    terrain.add(gltf.scene)
  }
  const ground=new World(terrain)
  const rails=scene.getObjectByName('Hung Hom / steel rails')
  const {position}=rails.geometry.attributes
  const heads=new Map()
  let lowest=Infinity,highest=-Infinity,samples=0
  for(let i=4;i<position.count;i+=12){
    const p=new T.Vector3().fromBufferAttribute(position,i)
    const q=new T.Vector3().fromBufferAttribute(position,i+3)
    const center=p.add(q).multiplyScalar(.5)
    const z=center.z
    const row=heads.get(z)||[]
    row.push(center.x)
    heads.set(z,row)
    const end=new T.Vector3().fromBufferAttribute(position,i+1)
    end.add(new T.Vector3().fromBufferAttribute(position,i+2)).multiplyScalar(.5)
    const n=Math.ceil((end.z-z)*4)
    for(let j=0;j<=n;j++){
      const tip=center.clone().lerp(end,j/n)
      const y=ground.floor(place(tip.x,15,tip.z),20)
      const gap=tip.y-y
      assert.ok(Number.isFinite(gap))
      lowest=Math.min(lowest,gap)
      highest=Math.max(highest,gap)
      samples++
    }
  }
  let pairs=0
  for(const row of heads.values()){
    row.sort((a,b)=>a-b)
    for(let i=0;i<row.length;i+=2){
      assert.ok(Math.abs(row[i+1]-row[i]-1.498)<.0001)
      pairs++
    }
  }
  t.diagnostic(JSON.stringify({lowest,highest,pairs,samples}))
  assert.ok(pairs>170&&samples>11000&&lowest>.052&&highest<.46)
})
