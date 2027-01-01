import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ShaderLib,Texture,Vector3} from 'three'
import {AnimalMotion} from '../src/animal-motion.js'
import {animalNames} from '../src/animal-head.js'
import {forms} from '../src/animal-forms.js'
import {createFrames} from '../src/frames.js'
import {maps} from '../src/maps.js'

const actor=id=>({id,alive:true,team:id%2,position:new Vector3(),grounded:true,weapon:'rifle',yaw:0,pitch:0,vy:0})
const link=mesh=>{
  const shader={...ShaderLib.standard,uniforms:{}}
  mesh.material.onBeforeCompile(shader)
  return shader
}
function sample(id,hz){
  const pet=actor(id),motion=new AnimalMotion(),result=[]
  for(let i=0;i<8*hz;i++){
    const time=i/hz
    pet.yaw=Math.sin(time*2.17)
    pet.pitch=.82*Math.cos(time*1.91)
    pet.vy=time>=4&&time<5?11-22*(time-4):0
    motion.update(pet,id,.12,time,1/hz,1,Math.sin(time*9),Math.sin(time*18),1,0,0,true)
    if(i%(hz/30)===0)result.push([motion.left,motion.right,motion.softLeft,motion.softRight,
      motion.fall,motion.turn,motion.sag,motion.wag,motion.blink])
  }
  return result
}

test('Ear springs and tail motion follow turns and landings consistently at 30, 60 and 120 Hz',()=>{
  for(const [id,name] of animalNames.entries()){
    const reference=sample(id,120)
    for(const fps of [30,60]){
      const actual=sample(id,fps)
      for(let k=0;k<reference[0].length;k++){
        const mean=actual.reduce((s,row,i)=>s+Math.abs(row[k]-reference[i][k]),0)/actual.length
        assert.ok(mean<.011,name+' '+fps+' Hz channel '+k+' drift '+mean)
      }
    }
    assert.ok(reference.some(row=>row[4]>.09),name+' impact')
    assert.ok(reference.some(row=>Math.abs(row[0]-row[2])>.052),name+' delayed ear')
    assert.ok(reference.some(row=>Math.abs(row[5])>.21),name+' turn')
    assert.ok(reference.flat().every(x=>Number.isFinite(x)&&Math.abs(x)<1.4),name)
  }
})

test('Idle attention, individual blinks and breath vary across the cast without moving the fitting pose',()=>{
  const timelines=new Set()
  for(const [id,name] of animalNames.entries()){
    const pet=actor(id),motion=new AnimalMotion(),blinks=[]
    let asymmetric=0,breathing=0,wasClosed=false
    for(let i=0;i<1200;i++){
      motion.update(pet,id,.17,i/60,1/60,0,1,0,1,0,0,true)
      if(motion.blink>.95&&!wasClosed)blinks.push(i)
      wasClosed=motion.blink>.95
      asymmetric=Math.max(asymmetric,Math.abs(motion.left-motion.right))
      breathing=Math.max(breathing,Math.abs(motion.nose))
    }
    assert.ok(asymmetric>.32&&breathing>.31,name)
    assert.ok(blinks.length>=3&&blinks.length<=9,name)
    timelines.add(blinks.join())
    pet.preview=true
    for(let i=0;i<600;i++){
      const phase=(i/60*.233+.17)%1
      motion.update(pet,id,.17,i/60,1/60,0,1,0,1,0,0,true)
      if(phase<.396||phase>.564)assert.equal(motion.blink,0,name+' mirror')
    }
  }
  assert.equal(timelines.size,animalNames.length)
})

test('A short yaw wrap, long pause and replacement actor leave no stale inertial kick',()=>{
  const m=new AnimalMotion(),a=actor(0)
  const tick=(time,id=5)=>m.update(a,id,.07,time,1/60,0,1,0,1,0,0,true)
  a.yaw=Math.PI-.002
  tick(0)
  a.yaw=-Math.PI+.002
  tick(1/60)
  assert.ok(m.turn>0&&m.turn<.02)
  a.yaw=0;a.vy=-15
  tick(2/60)
  assert.ok(Math.abs(m.turn)>.1&&Math.abs(m.fall)>.05)
  tick(3,2)
  assert.equal(m.turn,0)
  assert.equal(m.fall,0)
  assert.equal(m.left,m.softLeft)
  tick(3.01,6)
  assert.equal(m.right,m.softRight)
  assert.equal(m.vFall,0)
})

test('Visible animals stream one 16-byte expression per head and distant animals reuse a neutral pose',()=>{
  const f=createFrames(200)
  const cast=Array.from({length:200},(_,i)=>actor(i)),clothes=cast.map((a,i)=>({face:8+i%12}))
  const eye=new Vector3(0,1.62,4)
  const tick=t=>f.update(cast,t,1/60,clothes,eye)
  const mesh=(prefix,id)=>f.group.getObjectByName(prefix+'Animal '+animalNames[id])
  try{
    tick(.1)
    let total=0
    for(const [id,name] of animalNames.entries()){
      const {earPose,expression}=mesh('Close ',id).geometry.attributes
      assert.equal(earPose.data,expression.data)
      assert.ok(earPose.normalized&&expression.normalized&&earPose.data.isInstancedInterleavedBuffer)
      assert.notEqual(earPose.getX(0),earPose.getX(1),name+' independent seeds')
      total+=earPose.data.updateRanges[0].count*earPose.array.BYTES_PER_ELEMENT
    }
    assert.equal(total,200*16)
    eye.z=18
    tick(.2)
    eye.z=34
    tick(.3)
    const middle=mesh('',0).geometry.attributes.expression.data
    assert.ok(middle.array.every(v=>v===0))
    const version=middle.version
    tick(.4)
    assert.equal(middle.version,version)
    eye.z=52
    tick(.5)
    for(let id=0;id<animalNames.length;id++){
      const far=mesh('Distant ',id)
      assert.ok(far.visible)
      assert.equal(far.geometry.attributes.expression.data.version,0)
    }
  }finally{f.dispose()}
})

test('Ears follow their own anatomical pivots, and tails keep unit tangents and wrapped coat coordinates',()=>{
  const f=createFrames(1)
  try{
    const pet=f.group.getObjectByName('Close Animal panda')
    const {earRoots,earFolds,earAxes}=link(pet).uniforms
    for(const [id,form] of forms.entries()){
      const a=earRoots.value[id],s=form.center[2]*.001
      assert.ok(Math.abs(a.x+a.w-(form.center[0]-form.ears[0][0])*s)<1e-7)
      assert.ok(Math.abs(a.y-(form.center[1]-form.ears[0][1])*s)<1e-7)
      assert.ok(earFolds.value[id].distanceTo(new Vector3(a.x,a.y,a.z))>.015)
      assert.ok(Math.abs(earAxes.value[id].length()-1)<1e-6)
    }
    const tails=f.group.children.filter(m=>/^(Close |Distant )?Tail( |$)/.test(m.name))
    assert.equal(tails.length,33)
    const axis=new Vector3()
    for(const m of tails){
      const {travel,textile}=m.geometry.attributes
      for(let i=0;i<travel.count;i++){
        assert.ok(Math.abs(axis.fromBufferAttribute(travel,i).length()-1)<.008,m.name)
        assert.ok(textile.getX(i)>=0&&textile.getX(i)<=1,m.name)
        assert.ok(Math.abs(Math.hypot(textile.getY(i),textile.getW(i))-1)<.002,m.name)
      }
    }
  }finally{f.dispose()}
})

test('The two fur materials pick up a late texture without a shader rebuild and support the untextured fallback',()=>{
  const f=createFrames(1),saved=maps.fur,fur=new Texture()
  try{
    const shaders=['Close Animal panda','Close Tail'].map(name=>link(f.group.getObjectByName(name)))
    delete maps.fur
    for(const s of shaders){
      assert.equal(s.uniforms.napReady.value,false)
      assert.equal(s.uniforms.napMap.value,null)
      assert.match(s.fragmentShader,/textureGrad\(napMap/)
    }
    maps.fur=fur
    for(const s of shaders){
      assert.equal(s.uniforms.napReady.value,true)
      assert.equal(s.uniforms.napMap.value,fur)
    }
  }finally{
    if(saved)maps.fur=saved
    else delete maps.fur
    fur.dispose()
    f.dispose()
  }
})
