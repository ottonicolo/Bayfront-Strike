import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Vector3} from 'three'
import {createFrames} from '../src/frames.js'

const weapons=['rifle','smg','marksman','pistol']
const actor=(i=0)=>({position:new Vector3(i,0,-i),yaw:0,pitch:0,team:i%2,alive:true,speed:0,fire:10,hit:10,weapon:weapons[i%4]})
const at=(frames,name,index=0)=>{
  const matrix=new Matrix4()
  const mesh=frames.group.getObjectByName(name)
  assert.ok(mesh.visible&&index<mesh.count)
  mesh.getMatrixAt(index,matrix)
  return matrix
}
const position=(frames,...args)=>new Vector3().setFromMatrixPosition(at(frames,...args))
const near=(value,target,epsilon=1e-5)=>assert.ok(Math.abs(value-target)<epsilon,value+' vs '+target)

test('Nine frames share all armor, weapon and effect batches',()=>{
  const frames=createFrames(9),actors=Array.from({length:9},(_,i)=>({...actor(i),fire:.01}))
  frames.update(actors,.5,1/120)
  const visible=frames.group.children.filter(mesh=>mesh.visible)
  assert.ok(visible.length<=16)
  let triangles=0
  for(const mesh of visible){
    assert.ok(mesh.isInstancedMesh)
    assert.equal(mesh.frustumCulled,false)
    const geo=mesh.geometry
    assert.ok(mesh.count<=geo.attributes.pulse.count)
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    for(const a of Object.values(geo.attributes))assert.ok(a.array.every(Number.isFinite))
    assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count))
    triangles+=mesh.count*geo.index.count/3
  }
  assert.ok(triangles<120000)
  for(const key of weapons)assert.equal(frames.group.getObjectByName(key).count,actors.filter(a=>a.weapon===key).length)
  const head=frames.group.getObjectByName('Helmet')
  for(let i=0;i<actors.length;i++)assert.equal(head.geometry.attributes.pulse.getX(i),actors[i].team)
})

test('Preheating covers every effect and restores the previous scene on failure',()=>{
  const frames=createFrames(1)
  frames.group.visible=false
  assert.equal(frames.warm(()=>frames.group.visible&&frames.group.children.every(m=>m.visible&&m.count>0)),true)
  assert.equal(frames.group.visible,false)
  assert.ok(frames.group.children.every(m=>!m.visible&&!m.count))
  frames.update([actor()],0,.01)
  const snapshot=frames.group.children.map(m=>[m.visible,m.count])
  assert.throws(()=>frames.warm(()=>{throw Error('render failed')}),/render failed/)
  assert.deepEqual(frames.group.children.map(m=>[m.visible,m.count]),snapshot)
  assert.equal(frames.group.visible,false)
})

test('The muzzle stays in actor coordinates and follows the flash at every yaw',()=>{
  const frames=createFrames(1),a=actor(),out=new Vector3()
  assert.equal(frames.muzzle(0,out),null)
  frames.group.position.set(33,9,25)
  frames.group.rotation.y=.58
  a.position.set(8,9,27)
  a.fire=.021
  for(const weapon of weapons)for(const yaw of [0,1.57,-.7,Math.PI]){
    a.weapon=weapon
    a.yaw=yaw
    a.pitch=.27
    frames.update([a],0,1/120)
    assert.equal(frames.muzzle(0,out),out)
    near(position(frames,'Muzzle flash').distanceTo(out),0)
    assert.ok(out.sub(a.position).dot(new Vector3(-Math.sin(yaw),0,-Math.cos(yaw)))>.55)
    const high=out.y
    a.pitch=-.31
    frames.update([a],0,1/120)
    assert.ok(frames.muzzle(0,out).y-a.position.y<high-.25)
  }
  a.fire=.11
  frames.update([a],1,.01)
  assert.equal(frames.group.getObjectByName('Muzzle flash').visible,false)
  frames.update([],1,.01)
  assert.equal(frames.muzzle(0),null)
  assert.equal(frames.muzzle(1),null)
})

test('Standing and crouching align with the eye position, soles and floor',()=>{
  const frames=createFrames(1),a=actor()
  function range(name,i=0){
    const vertices=frames.group.getObjectByName(name).geometry.attributes.position
    const transform=at(frames,name,i),v=new Vector3()
    let low=Infinity,high=-Infinity
    for(let k=0;k<vertices.count;k++){
      v.fromBufferAttribute(vertices,k).applyMatrix4(transform)
      low=Math.min(low,v.y)
      high=Math.max(high,v.y)
    }
    return [low,high]
  }
  a.weapon='marksman'
  frames.update([a],0,0)
  near(range('Helmet')[1],1.84,.016)
  for(const crouch of [0,.5,1])for(const pitch of [0,.75,-1]){
    a.crouch=crouch
    a.pitch=pitch
    frames.update([a],0,0)
    near(position(frames,'Helmet').y,1.61-.6*crouch,.02)
    for(let i=0;i<2;i++){
      near(range('Boots',i)[0],0)
      assert.ok(range('Shins',i)[0]>0)
    }
    assert.ok(range(a.weapon)[0]>0)
  }
  a.grounded=false
  frames.update([a],0,0)
  assert.equal(frames.group.getObjectByName('Contact').count,0)
})

test('Movement preserves separation between paired knees and feet while strafing',()=>{
  const frames=createFrames(1),a=actor()
  const vector=new Vector3(),point=new Vector3()
  let t=0
  for(let d=0;d<24;d++){
    for(const speed of [1.4,3,5.4,7.1]){
      a.speed=speed
      a.moveX=Math.sin(d*Math.PI/12)*speed
      a.moveZ=-Math.cos(d*Math.PI/12)*speed
      for(let j=0;j<96;j++){
        frames.update([a],t+=1/120,1/120)
        const left=position(frames,'Boots'),right=position(frames,'Boots',1)
        assert.ok(left.distanceTo(right)>.245)
        assert.ok(position(frames,'Shins').distanceTo(position(frames,'Shins',1))>.18)
        for(let k=0;k<2;k++){
          const thigh=at(frames,'Thighs',k)
          assert.ok(vector.setFromMatrixColumn(thigh,1).length()<1.09)
          assert.ok(point.set(0,-.416,0).applyMatrix4(thigh).distanceTo(position(frames,'Shins',k))<1e-5)
        }
      }
    }
  }
})

test('Reload, damage, collapse, fade and respawn do not change the batches',()=>{
  const frames=createFrames(1),a=actor(),meshes=frames.group.children.slice()
  frames.update([a],0,0)
  const quiet=position(frames,'Forearms'),standing=position(frames,'Helmet')
  a.reload=.45
  frames.update([a],1,.016)
  assert.ok(position(frames,'Forearms').distanceTo(quiet)>.06)
  assert.ok(frames.group.getObjectByName('rifle').geometry.attributes.travel.array.some(v=>v>0))
  a.reload=0
  a.hit=0
  frames.update([a],2,.016)
  const pulse=frames.group.getObjectByName('Helmet').geometry.attributes.pulse
  assert.ok(pulse.getY(0)>.85)
  a.alive=false
  a.hit=1
  a.death=1
  frames.update([a],3,.016)
  assert.equal(frames.muzzle(0),null)
  assert.ok(position(frames,'Helmet').y<standing.y-.9)
  assert.ok(pulse.getZ(0)>0&&pulse.getZ(0)<1)
  a.death=1.3
  frames.update([a],3.3,.016)
  assert.ok(meshes.every(m=>!m.visible&&m.count===0))
  a.alive=true
  frames.update([a],4,.016)
  assert.ok(frames.muzzle(0))
  assert.equal(pulse.getZ(0),0)
  assert.ok(meshes.every((mesh,i)=>frames.group.children[i]===mesh))
})

test('Moving batches keep static gear on the GPU and refresh only affected channels',()=>{
  const frames=createFrames(200)
  const crowd=Array.from({length:200},(_,i)=>({...actor(i),id:i}))
  const clothes=crowd.map((_,i)=>({dye:i%16}))
  const head=frames.group.getObjectByName('Helmet')
  const {pulse,outfit}=head.geometry.attributes
  const matrix=head.instanceMatrix
  const update=()=>frames.update(crowd,2,1/60,clothes)
  try{
    update()
    const versions=[matrix.version,pulse.version,outfit.version]
    const range=matrix.updateRanges[0]
    for(const a of [matrix,pulse,outfit])a.clearUpdateRanges()
    for(const a of crowd)a.yaw+=.6
    update()
    assert.deepEqual([matrix.version,pulse.version,outfit.version],[versions[0]+1,versions[1],versions[2]])
    assert.equal(range,matrix.updateRanges[0])
    assert.equal(range.count,3200)
    crowd[57].hit=0
    update()
    assert.equal(pulse.version,versions[1]+1)
    assert.ok(pulse.getY(57)>.9)
    assert.equal(outfit.version,versions[2])
    clothes[57].dye=12
    update()
    assert.equal(outfit.version,versions[2]+1)
    assert.equal(outfit.getX(57),12)
    assert.equal(pulse.version,versions[1]+1)
    const other=crowd.pop()
    update()
    assert.equal(matrix.updateRanges[0].count,199*16)
    crowd.push(other)
    update()
    assert.equal(outfit.updateRanges[0].count,200*4)
    assert.equal(pulse.updateRanges[0].count,200*4)
    const seed=outfit.getW(0)
    crowd[0]=null
    update()
    assert.notEqual(outfit.getW(0),seed)
    assert.equal(pulse.getX(0),1)
    assert.equal(outfit.getX(56),12)
  }finally{frames.dispose()}
})
