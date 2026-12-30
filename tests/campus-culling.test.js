import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {campusPlan} from '../src/campus.js'
import {campusKit} from '../src/campus-kit.js'
import {campusGround} from '../src/campus-ground.js'
import {campusBuildings} from '../src/campus-buildings.js'
import {campusCulling} from '../src/campus-culling.js'
import {maps} from '../src/maps.js'

for(const name of ['stone','brick','concrete','limestone','mulch','wood','roof','glass','steel','zoysia','asphalt'])maps[name]??=new T.Texture()

function city(compact){
  const plan=campusPlan(),group=new T.Group(),kit=campusKit(plan,null,compact)
  campusGround(kit,group,plan)
  campusBuildings(kit,group,plan)
  const original=group.children.filter(m=>m.isMesh&&m.geometry.index).map(mesh=>({
    mesh,material:mesh.material,vertices:mesh.geometry.attributes.position,indices:mesh.geometry.index.array.slice(),
    shadow:mesh.castShadow,rank:mesh.renderOrder
  }))
  const cull=campusCulling(group,compact)
  const batches=original.filter(b=>b.mesh.geometry.index.usage===T.DynamicDrawUsage)
  assert.ok(batches.length>=8)
  assert.equal(campusCulling(group,compact),cull)
  return {group,cull,original,batches}
}

function view(x,z,yaw,pitch=0,aspect=16/9,fov=72,y=1.61){
  const camera=new T.PerspectiveCamera(fov,aspect,.065,2200)
  camera.position.set(x,y,z)
  camera.rotation.set(pitch,yaw,0,'YXZ')
  camera.updateMatrixWorld()
  return new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
}

const size=g=>Math.min(g.drawRange.count,g.index.count)
const drawn=g=>g.index.array.subarray(0,size(g))
const point=new T.Vector3(),second=new T.Vector3(),last=new T.Vector3()

function checkFaces({mesh,indices,vertices},frustum){
  const data=drawn(mesh.geometry)
  let k=0
  for(let i=0;i<indices.length;i+=3){
    if(k<data.length&&data[k]===indices[i]&&data[k+1]===indices[i+1]&&data[k+2]===indices[i+2]){
      k+=3
      continue
    }
    point.fromBufferAttribute(vertices,indices[i]).applyMatrix4(mesh.matrixWorld)
    second.fromBufferAttribute(vertices,indices[i+1]).applyMatrix4(mesh.matrixWorld)
    last.fromBufferAttribute(vertices,indices[i+2]).applyMatrix4(mesh.matrixWorld)
    let outside=false
    for(const p of frustum.planes){
      if(p.distanceToPoint(point)<-.4&&p.distanceToPoint(second)<-.4&&p.distanceToPoint(last)<-.4){
        outside=true
        break
      }
    }
    if(!outside)assert.fail(mesh.name+' clipped face '+i/3)
  }
  assert.equal(k,data.length)
}

for(const compact of [false,true]){
  test('Campus visibility keeps every on-screen triangle, material and draw order at '+(compact?'compact':'full')+' detail',()=>{
    const {group,cull,original,batches}=city(compact)
    const children=group.children.slice()
    let sum=0,full=0
    const aspect=compact?.48:16/9
    for(let i=0;i<64;i++){
      if(i===41){
        group.rotation.y=.29
        group.position.set(-33,4,22)
        group.scale.set(1.08,.93,.99)
      }
      const frustum=view(170*Math.cos(i*.47),151*Math.sin(i*.31),i*.934,.34*Math.cos(i*2.19),aspect,58+i%37)
      cull(frustum)
      for(const b of original){
        const g=b.mesh.geometry
        assert.equal(g.index.count,b.indices.length)
        assert.equal(b.vertices,g.attributes.position)
        assert.equal(b.mesh.material,b.material)
        assert.equal(b.mesh.castShadow,b.shadow)
        assert.equal(b.mesh.renderOrder,b.rank)
        sum+=size(g)
        full+=g.index.count
      }
      if(i%10===0||i===41)for(const b of batches)checkFaces(b,frustum)
      const versions=batches.map(b=>b.mesh.geometry.index.version)
      cull(frustum)
      assert.deepEqual(batches.map(b=>b.mesh.geometry.index.version),versions)
    }
    assert.ok(sum<full*.60)
    assert.equal(group.children.length,children.length)
    assert.ok(children.every((mesh,i)=>group.children[i]===mesh))
    cull(null)
    for(const b of original)assert.deepEqual(drawn(b.mesh.geometry),b.indices)
  })
}

test('Shadow passes see the complete campus even when the main camera sees nothing',()=>{
  const {cull,batches}=city(false)
  for(const frustum of [view(720,0,-Math.PI/2),view(-105,-69,.937),view(0,0,0,-1.48,1,58,103)]){
    cull(frustum)
    for(const {mesh,indices} of batches){
      const g=mesh.geometry,current=drawn(g).slice()
      assert.ok(mesh.visible)
      for(let pass=0;pass<2;pass++){
        mesh.onBeforeShadow()
        assert.deepEqual(drawn(g),indices)
        mesh.onAfterShadow()
        assert.deepEqual(drawn(g),current)
      }
    }
  }
})

test('Dirty index ranges recover after skipped draws, shadow updates and repeated camera turns',()=>{
  const {cull,batches}=city(true)
  const gpu=batches.map(b=>b.indices.slice())
  function upload(i){
    const g=batches[i].mesh.geometry,buffer=g.index
    for(const r of buffer.updateRanges){
      assert.ok(r.start>=0&&r.count>0&&r.start+r.count<=buffer.count)
      gpu[i].set(buffer.array.subarray(r.start,r.start+r.count),r.start)
    }
    buffer.clearUpdateRanges()
    assert.deepEqual(gpu[i].subarray(0,size(g)),drawn(g))
  }
  for(let frame=0;frame<90;frame++){
    cull(view(4+frame*.07,-7,frame*(frame<40?.008:.175)))
    for(let i=0;i<batches.length;i++){
      const m=batches[i].mesh
      if(frame%29===0&&m.castShadow){
        m.onBeforeShadow()
        upload(i)
        m.onAfterShadow()
      }
      if((i+frame)%4===0)upload(i)
    }
  }
  cull(null)
  for(let i=0;i<batches.length;i++)upload(i)
})

test('The culler leaves instanced, shared, transparent and pre-partitioned geometry alone',()=>{
  const group=new T.Group(),opaque=new T.MeshBasicMaterial()
  const grid=()=>new T.PlaneGeometry(20,20,50,50)
  const shared=grid()
  const meshes=[new T.Mesh(shared,opaque),new T.Mesh(shared,opaque),new T.InstancedMesh(grid(),opaque,2),
    new T.Mesh(grid(),new T.MeshBasicMaterial({transparent:true})),new T.Mesh(grid(),opaque),new T.Mesh(grid(),opaque)]
  meshes[4].geometry.setDrawRange(90,6600)
  meshes[5].geometry.addGroup(0,7200,0)
  for(const m of meshes){m.name='Campus · stone';group.add(m)}
  campusCulling(group)(view(900,0,-Math.PI/2))
  for(const m of meshes)assert.equal(m.geometry.index.usage,T.StaticDrawUsage)
  assert.deepEqual(meshes[4].geometry.drawRange,{start:90,count:6600})
})
