import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {airCamera,airPosture,createAirlift} from '../src/airlift.js'
import {beginDrop,dropPlane,dropRules,stepDrop} from '../src/drop.js'
import {createFrames} from '../src/frames.js'
import {createGame} from '../src/battle.js'

const nearly=(a,b,epsilon=1e-5)=>assert.ok(Math.abs(a-b)<epsilon,a+' ≠ '+b)
const mesh=(rig,name)=>rig.group.getObjectByName(name)
const model=(rig,name,index=0)=>{
  const m=mesh(rig,name),out=new T.Matrix4()
  assert.ok(m?.visible&&m.count>index,name+' '+index)
  m.getMatrixAt(index,out)
  return out
}
const position=(rig,name,index)=>new T.Vector3().setFromMatrixPosition(model(rig,name,index))
function planeGame(){
  const game={drop:{time:0},mode:'royale',squadSize:4}
  const path=dropPlane(game),s=Math.sin(path.yaw),c=Math.cos(path.yaw)
  const a={alive:true,id:0,team:0,yaw:path.yaw,pitch:-.55,vy:0,moveX:0,moveZ:0,weapon:'rifle',
    position:new T.Vector3(path.x+s*dropRules.tail,path.y-dropRules.deck,path.z+c*dropRules.tail),
    drop:{stage:'plane',elapsed:0,exit:2}}
  return Object.assign(game,{hero:a,view:a,actors:[a]})
}
function lens(pose,aspect=16/9){
  const cam=new T.PerspectiveCamera(pose.fov,aspect,.065,2200)
  cam.position.copy(pose.position)
  cam.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ')
  cam.updateMatrixWorld()
  return cam
}
function triangles(rig){
  let n=0
  rig.group.traverseVisible(o=>{if(o.isMesh)n+=o.geometry.index.count/3*(o.isInstancedMesh?o.count:1)})
  return n
}

test('The transport has an open ramp at the simulated exit and finite geometry at every LOD',()=>{
  const rig=createAirlift()
  assert.equal(rig.group.visible,false)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  const aircraft=mesh(rig,'Aircraft')
  const tint=aircraft.geometry.attributes.color
  for(const tone of [0xa02337,0xfffaf1]){
    const sample=new T.Color(tone)
    let found=false
    for(let i=0;i<tint.count&&!found;i++){
      found=Math.abs(tint.getX(i)-sample.r)+Math.abs(tint.getY(i)-sample.g)+Math.abs(tint.getZ(i)-sample.b)<.00001
    }
    assert.ok(found)
  }
  const bounds=aircraft.geometry.boundingBox
  assert.ok(bounds.max.x>12&&bounds.min.x< -12&&bounds.min.z< -10&&bounds.max.z>dropRules.tail)
  const ray=new T.Raycaster(new T.Vector3(0,.24,dropRules.tail),new T.Vector3(0,-1,0))
  const hits=ray.intersectObject(aircraft,false)
  assert.ok(hits.length)
  nearly(hits[0].point.y,-dropRules.deck,.034)
  rig.group.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry,index=g.index.array,p=g.attributes.position
    assert.equal(index.length%3,0)
    assert.ok(g.boundingSphere.radius>0)
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite),o.name)
    for(let i=0;i<index.length;i+=3){
      a.fromBufferAttribute(p,index[i]);b.fromBufferAttribute(p,index[i+1]);c.fromBufferAttribute(p,index[i+2])
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-13,o.name)
    }
  })
  rig.dispose()
})

test('The chase camera frames the wings and the campus, rotates freely, and yields to normal play',()=>{
  const game=planeGame(),a=game.hero
  const rig=createAirlift(),path=dropPlane(game)
  const camera=airCamera(game,null,16/9,72)
  assert.equal(camera.third,true)
  assert.ok(camera.pitch<-.45)
  const cam=lens(camera)
  rig.update(game,camera.position)
  rig.group.updateMatrixWorld()
  const close=mesh(rig,'Aircraft'),rotor=mesh(rig,'Propeller 0')
  assert.equal(close.visible,true)
  assert.ok(triangles(rig)<7000)
  const p=new T.Vector3(),v=close.geometry.attributes.position
  for(let i=0;i<v.count;i++){
    p.fromBufferAttribute(v,i).applyMatrix4(close.matrixWorld).project(cam)
    assert.ok(Math.abs(p.x)<.86&&Math.abs(p.y)<.86&&p.z<1)
  }
  const first=rotor.rotation.z
  game.drop.time=.73
  rig.update(game,camera.position)
  assert.notEqual(rotor.rotation.z,first)
  nearly(rotor.parent.position.z,dropPlane(game).z)
  rig.update(game,new T.Vector3(path.x,180,path.z+130))
  assert.equal(close.visible,false)
  assert.equal(mesh(rig,'Distant aircraft').visible,true)
  assert.ok(triangles(rig)<1000)
  for(const turn of [-7,-2,0,3,12]){
    a.yaw=turn*2*Math.PI+.61
    a.pitch=-1.57
    const pose=airCamera(game,cam)
    nearly(pose.yaw,a.yaw)
    assert.ok(pose.pitch< -1.38&&pose.position.toArray().every(Number.isFinite))
  }
  a.drop.stage='landed'
  assert.equal(airCamera(game,cam),null)
  rig.update(game,cam.position)
  assert.equal(rig.group.visible,false)
  a.drop.stage='fall'
  game.mode='relay'
  assert.equal(airCamera(game,cam),null)
  rig.update(game,cam.position)
  assert.equal(rig.group.visible,false)
  rig.dispose()
})

test('Freefall, canopy opening, sling lines and recovery preserve the shoulder attachment',()=>{
  const game=planeGame(),a=game.hero,rig=createAirlift()
  const camera=new T.PerspectiveCamera()
  const start=airCamera(game,camera,16/9,72).position.clone()
  a.drop.stage='fall'
  nearly(start.distanceTo(airCamera(game,camera,16/9,72).position),0)
  game.drop.time=3.6
  a.drop.elapsed=1.6
  a.position.set(0,99,0)
  a.vy=-34
  const pose=airCamera(game,camera,16/9,72)
  rig.update(game,pose.position)
  assert.ok(pose.fov>75)
  assert.ok(mesh(rig,'Slipstream').count>=24)
  assert.equal(mesh(rig,'Cellular parafoils').count,0)
  a.drop.stage='chute'
  a.vy=-8
  const width=[]
  for(const elapsed of [.001,.16,.31,.5,.7,1.64]){
    a.drop.elapsed=elapsed
    game.drop.time=3.6+elapsed
    rig.update(game,airCamera(game,camera,16/9,72).position)
    assert.equal(mesh(rig,'Slipstream').count,0)
    const matrix=model(rig,'Cellular parafoils')
    assert.ok(matrix.determinant()>0&&matrix.elements.every(Number.isFinite))
    width.push(new T.Vector3().setFromMatrixScale(matrix).x)
    const origin=position(rig,'Cellular parafoils')
    nearly(origin.y-a.position.y,airPosture(a,game.drop.time).hip+.488)
    nearly(origin.x,a.position.x)
    nearly(origin.z,a.position.z)
  }
  assert.ok(width[0]<.08&&width[0]<width[1]&&width[1]<width[2]&&width[2]<width[3])
  nearly(width.at(-1),1,.003)
  a.position.y=7
  game.arena={wallDistance:()=>.53}
  const limited=airCamera(game,camera,16/9,72)
  assert.ok(limited.origin.distanceTo(limited.position)<5)
  game.drop.done=true
  assert.equal(airCamera(game,camera),null)
  rig.update(game,limited.position)
  assert.equal(rig.group.visible,false)
  rig.dispose()
})

test('Two hundred players share bounded canopy batches and squad colors',()=>{
  const game=planeGame(),rig=createAirlift()
  game.hero.drop.stage='chute'
  game.hero.drop.elapsed=1.4
  game.hero.position.set(0,91,0)
  game.drop.time=12
  for(let i=1;i<200;i++)game.actors.push({...game.hero,id:i,team:Math.floor(i/4),position:new T.Vector3(i*.1,91,0)})
  const eye=new T.Vector3(0,96,5)
  rig.update(game,eye)
  const near=mesh(rig,'Cellular parafoils'),mid=mesh(rig,'Parafoils'),far=mesh(rig,'Distant parafoils')
  assert.deepEqual([near.count,mid.count,far.count],[8,24,168])
  const tint=i=>{const c=new T.Color();near.getColorAt(i,c);return c.getHex()}
  assert.equal(tint(0),tint(3))
  assert.notEqual(tint(0),tint(4))
  assert.ok(triangles(rig)<50000)
  const references=[near.geometry,mid.geometry,far.geometry]
  rig.update(game,eye,{intersectsSphere:()=>false})
  assert.deepEqual([near.count,mid.count,far.count],[1,0,0])
  rig.update(game,eye)
  assert.deepEqual([near.geometry,mid.geometry,far.geometry],references)
  rig.reset()
  assert.equal(triangles(rig),0)
  rig.dispose()
})

test('The operator spreads arms to dive, grips the risers and only draws a weapon after landing',()=>{
  const game=planeGame(),a=game.hero,frames=createFrames(1)
  a.yaw=0
  a.drop.stage='fall';a.drop.elapsed=1
  a.position.set(0,20,0)
  a.grounded=false
  const eye=new T.Vector3(0,24,4)
  const update=()=>frames.update([a],4,1/120,null,eye,a)
  update()
  assert.equal(frames.muzzle(0),null)
  assert.equal(mesh(frames,'rifle').visible,false)
  assert.equal(mesh(frames,'Contact').count,0)
  const spread=()=>position(frames,'Glove 1').distanceTo(position(frames,'Glove -1'))
  assert.ok(spread()>1.25)
  const head=()=>position(frames,'Close Helmet')
  assert.ok(head().y-a.position.y<1.33)
  assert.ok(position(frames,'Close Boots').z>head().z+.9)
  a.drop.stage='chute'
  update()
  assert.ok(spread()<.73)
  assert.ok(position(frames,'Glove 1').y>head().y)
  assert.ok(head().y-a.position.y>1.55)
  assert.equal(mesh(frames,'Contact').count,0)
  a.drop.stage='landed'
  a.grounded=true
  update()
  assert.ok(frames.muzzle(0))
  assert.ok(mesh(frames,'rifle').visible)
  assert.equal(mesh(frames,'Contact').count,3)
  frames.dispose()
})

test('Real release and auto-deployment keep the local operator in sight and eventually return the camera',()=>{
  const game=createGame({mode:'royale'},131)
  if(!game.drop)beginDrop(game)
  const a=game.hero,rig=createAirlift(),camera=new T.PerspectiveCamera()
  const center=new T.Vector3(),line=new T.Vector3(),ray=new T.Raycaster()
  const seen=new Set()
  for(let i=0;i<dropRules.duration*120+1;i++){
    if(i%15===0){
      const pose=airCamera(game,camera,16/9,72)
      if(!pose)break
      seen.add(a.drop.stage)
      rig.update(game,pose.position)
      rig.group.updateMatrixWorld()
      center.copy(a.position);center.y+=1.06
      const p=center.clone().project(lens(pose))
      assert.ok(Math.abs(p.x)<.79&&Math.abs(p.y)<.8&&p.z<1,JSON.stringify([i,p]))
      ray.set(pose.position,line.subVectors(center,pose.position).normalize())
      ray.far=pose.position.distanceTo(center)-.27
      if(mesh(rig,'Aircraft').parent.visible&&mesh(rig,'Aircraft').visible)
        assert.equal(ray.intersectObject(mesh(rig,'Aircraft'),false).length,0,'Plane blocks exit at '+i)
    }
    if(!stepDrop(game,{jump:i===180}))break
  }
  assert.deepEqual([...seen],['plane','fall','chute'])
  assert.equal(a.drop.stage,'landed')
  assert.equal(airCamera(game,camera),null)
  rig.dispose()
})

test('Warmup and disposal restore visibility and release each shared geometry once',()=>{
  const rig=createAirlift(),seen=new Set()
  let disposed=0
  rig.group.traverse(o=>{
    if(!o.geometry||seen.has(o.geometry))return
    seen.add(o.geometry)
    o.geometry.addEventListener('dispose',()=>disposed++)
  })
  assert.throws(()=>rig.warm(()=>{
    assert.equal(rig.group.visible,true)
    rig.group.traverse(o=>{if(o.isInstancedMesh)assert.ok(o.visible&&o.count>0)})
    throw Error('Interrupted')
  }),/Interrupted/)
  assert.equal(rig.group.visible,false)
  rig.group.traverse(o=>{if(o.isInstancedMesh)assert.equal(o.count,0)})
  rig.dispose()
  assert.equal(disposed,seen.size)
})

test('Approach cameras stay clear of the campus roofs through full turns near touchdown',()=>{
  const camera=new T.PerspectiveCamera(72,16/9,.065,2200),point=new T.Vector3()
  let samples=0
  for(const seed of [1,8,12]){
    const game=createGame({mode:'royale'},seed),a=game.hero,arena=game.arena
    if(!game.drop)beginDrop(game)
    for(let i=1;i<=dropRules.duration*120&&!game.drop.done&&a.drop.stage!=='landed';i++){
      stepDrop(game)
      if(i%8||a.drop.stage!=='chute'||a.position.y>48)continue
      for(let j=0;j<12;j++)for(const pitch of [-1.49,-.55,0,.3]){
        a.yaw=j*Math.PI/6
        a.pitch=pitch
        const pose=airCamera(game,camera,16/9,72),p=pose.position
        const k=arena.indexOf(p.x,p.z)
        const top=.01*Math.max(arena.floor[k]||0,arena.wall[k]||0,arena.ceiling[k]||0,arena.roof?.[k]||0)
        assert.ok(p.y>top+.16,'Roof collision '+[seed,i,j,pitch])
        assert.ok(p.distanceTo(a.position)>2)
        camera.position.copy(p)
        camera.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ')
        camera.updateMatrixWorld()
        point.copy(a.position)
        point.y+=1.1
        point.project(camera)
        assert.ok(Math.abs(point.x)<.82&&Math.abs(point.y)<.82&&point.z<1)
        samples++
      }
    }
  }
  assert.ok(samples>3000)
})

test('Canopies upload visible transforms and keep colors until their order or team changes',()=>{
  const game=planeGame(),rig=createAirlift(),eye=new T.Vector3()
  const a=game.hero
  a.position.set(0,0,0)
  a.drop.stage='chute'
  const b={...a,id:1,team:1,position:new T.Vector3(107,0,0)}
  const c={...a,id:2,team:2,position:new T.Vector3(128,0,0)}
  game.actors.push(b,c)
  const far=mesh(rig,'Distant parafoils')
  const m=far.instanceMatrix,tint=far.instanceColor
  try{
    rig.update(game,eye)
    assert.equal(far.count,2)
    assert.equal(m.updateRanges[0].count,32)
    assert.equal(tint.updateRanges[0].count,6)
    const v=tint.version,first=tint.array.slice(0,3)
    m.clearUpdateRanges()
    tint.clearUpdateRanges()
    b.position.x++
    rig.update(game,eye)
    assert.equal(tint.version,v)
    assert.equal(m.updateRanges[0].count,32)
    b.position.x=140
    rig.update(game,eye)
    assert.equal(tint.version,v+1)
    assert.deepEqual(tint.array.slice(3,6),first)
    c.team=b.team
    rig.update(game,eye)
    assert.equal(tint.version,v+2)
    assert.deepEqual(tint.array.slice(0,3),first)
    b.drop={stage:'fall'}
    rig.update(game,eye)
    assert.equal(far.count,1)
    assert.equal(m.updateRanges[0].count,16)
    assert.equal(tint.version,v+2)
  }finally{rig.dispose()}
})
