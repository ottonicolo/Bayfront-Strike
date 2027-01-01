import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {daylight} from '../src/daylight.js'
import {atmosphere} from '../src/atmosphere.js'
import {getArena,arenas} from '../src/arena.js'
import {globalCell} from '../src/podium.js'
import {buildings} from '../src/places.js'
import {windows} from '../src/glazing.js'
import {conditions,forecast,solarLight,weatherAt} from '../src/weather.js'

function illumination(){
  const scene=new T.Scene()
  const renderer={shadowMap:{},capabilities:{maxTextureSize:4096}}
  const sun=daylight(scene,renderer,false)
  sun(new T.Vector3(),true)
  const beam=scene.children.find(o=>o.isDirectionalLight)
  const dome=scene.children.find(o=>o.isHemisphereLight)
  const sky=scene.children.find(o=>o.geometry?.type==='SphereGeometry')
  return {sun,renderer,scene,beam,dome,sky}
}
const clear={day:1,dusk:0,night:0,from:'clear',to:'clear',mix:0,azimuth:1.33,elevation:51}
const close=(a,b,t=.00001)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)

test('Solar azimuth, golden hour, moonlight and cloud cover affect the actual lights and shadow maps',()=>{
  const {sun,renderer,scene,beam,dome,sky}=illumination()
  sun.update(clear,7,12)
  const aim=beam.position.clone().sub(beam.target.position).normalize()
  close(Math.atan2(aim.x,-aim.z),clear.azimuth)
  close(aim.y,Math.sin(clear.elevation*Math.PI/180))
  const midday=beam.intensity,hemi=dome.intensity,far=scene.fog.far
  renderer.shadowMap.needsUpdate=false
  for(let j=0;j<=60;j++){
    const mix=j/60
    sun.update({...clear,to:'rain',mix,azimuth:1.33+j*.0001},8+mix,13)
    assert.equal(renderer.shadowMap.needsUpdate,false)
    close(sky.material.uniforms.weather.value.y,mix)
    close(sky.material.uniforms.clock.value,8+mix)
  }
  assert.ok(beam.intensity<midday*.2&&dome.intensity>hemi)
  assert.ok(scene.fog.far<far)
  const wet=scene.fog.near
  sun.update({...clear,from:'rain',to:'rain'},19,185)
  assert.ok(scene.fog.near>wet+100)
  sun.update({...clear,from:'overcast',to:'overcast'},20,12)
  assert.equal(sun.climate.x,1)
  assert.equal(sun.climate.y,0)
  sun.update({...clear,dusk:1,day:0,elevation:8,azimuth:4.2},28,10)
  assert.ok(beam.color.r>beam.color.b*2&&dome.color.r>dome.color.b)
  assert.ok(renderer.shadowMap.needsUpdate)
  sun.update({...clear,night:1,day:0,elevation:-28},36,11)
  assert.ok(dome.color.b>dome.color.r)
  assert.ok(beam.intensity>0&&beam.intensity<midday)
  assert.ok(dome.intensity>1&&dome.intensity<hemi)
  assert.ok(renderer.toneMappingExposure>1)
  assert.ok([...scene.fog.color].every(Number.isFinite))
})

test('Almost identical clock samples keep lighting continuous at every weather transition',()=>{
  const {sun,dome,scene,beam}=illumination()
  for(let seed=1;seed<=12;seed++){
    const game={time:0,startingSeed:seed}
    let prior=null
    for(let j=0;j<=1650;j++){
      game.time=forecast(seed).start-34+j*.1
      const reading=weatherAt(game,Date.UTC(2027,6,19,10,4)+j*100)
      sun.update(reading,game.time,11.4)
      const values=[...sun.climate,...dome.color,...beam.color,beam.intensity,...scene.fog.color]
      if(prior)for(let k=0;k<values.length;k++)assert.ok(Math.abs(values[k]-prior[k])<.034)
      prior=values
    }
  }
})

for(const compact of [false,true])test('Rain and wet paving share the measured roof mask in all areas at '+(compact?'compact':'full')+' quality',()=>{
  const campus=getArena('campus'),scene=new T.Scene()
  const weather=new T.Vector4(1,1,0,0)
  const air=atmosphere(scene,campus,weather,new T.CubeTexture(),new T.Fog(0xffffff),compact)
  const {group}=air,{drip}=group.geometry.attributes
  const {wxGround}=group.material.uniforms
  assert.equal(wxGround.value.image.data.length,campus.floor.length)
  let open=0,covered=0
  for(let k=0;k<campus.floor.length;k++){
    const value=wxGround.value.image.data[k]
    if(campus.floor[k]&&!campus.ceiling[k]){
      close(value*.1,campus.floor[k]*.01,.051)
      open++
    }else{
      assert.equal(value,0)
      if(campus.floor[k])covered++
    }
  }
  assert.ok(open>60000&&covered>30000)
  for(const id of [...arenas,'campus']){
    const arena=getArena(id),game={time:1.2,arena}
    let count=0
    for(const node of arena.nodes.filter((_,i)=>i%173===0)){
      const p=new T.Vector3(node.x,arena.elevation(node.x,node.z)+1.61,node.z)
      air.update(game,p)
      assert.ok(group.visible)
      assert.ok(group.geometry.instanceCount<=drip.count)
      count+=group.geometry.instanceCount
      for(let i=0;i<group.geometry.instanceCount;i++){
        const x=drip.getX(i),z=drip.getZ(i),k=globalCell(x,z)
        assert.equal(campus.ceiling[k],0)
        assert.ok(campus.floor[k]>0)
        close(drip.getY(i),campus.floor[k]*.01)
        for(const sign of [-1,1])assert.equal(globalCell(x+sign*.16,z-sign*.16),k)
      }
      const revision=drip.version
      air.update(game,p)
      assert.equal(drip.version,revision)
    }
    assert.ok(count>100)
  }
  const game={arena:campus,time:100}
  air.update(game,new T.Vector3(35,13.23,80))
  let lawn=0,paving=0
  for(let i=0;i<group.geometry.instanceCount;i++){
    const x=drip.getX(i),z=drip.getZ(i)
    if(x>-23&&x<11&&z>46&&z<99){
      assert.ok(drip.getW(i)<0)
      lawn++
    }else if(x>13){
      assert.ok(drip.getW(i)>=0)
      paving++
    }
  }
  assert.ok(lawn>200&&paving>20)
  assert.match(group.material.vertexShader,/splash<1.5&&drip.w<0./)
  air.update(game,new T.Vector3(30,182,118))
  assert.ok(group.geometry.instanceCount>200)
  const limit=group.material.uniforms.wxReach.value
  assert.equal(limit,compact?16:24)
  function cloud(delta){
    air.update(game,new T.Vector3(30+delta,103,116+delta))
    const visible=new Map()
    for(let j=0;j<group.geometry.instanceCount;j++){
      const x=drip.getX(j),z=drip.getZ(j),k=globalCell(x,z)
      if(Math.hypot(x+2,z-110)>limit)continue
      const base=.01*Math.max(campus.floor[k],campus.roof[k],campus.wall[k],campus.ceiling[k])
      const y=drip.getY(j)
      assert.ok(y>=base-.00001)
      if(y>base+.00001){
        const [u,v]=campus.center(k)
        const h=buildings(campus).find(h=>Math.abs(u-h.x)<=h.width*.5&&Math.abs(v-h.z)<=h.depth*.5)
        assert.ok(h)
        assert.ok([0,.95,2.5].some(offset=>Math.abs(y-h.y-offset)<.00001))
      }
      visible.set(k,[x,z,drip.getW(j)])
    }
    return visible
  }
  const before=cloud(-.001),after=cloud(.001)
  assert.ok(before.size>1200)
  assert.deepEqual(before,after)
  for(const id of ['campus',...arenas]){
    const arena=getArena(id)
    for(const h of buildings(arena)){
      air.update({arena,time:151,view:{place:h.id}},new T.Vector3(h.x,h.y+1.61,h.z))
      const [cx,cz]=arena.campusCenter
      let surface=0
      for(let j=0;j<group.geometry.instanceCount;j++){
        const x=drip.getX(j)-cx-h.x,z=drip.getZ(j)-cz-h.z
        if(Math.abs(x)>h.width/2-.45||Math.abs(z)>h.depth/2-1.34)continue
        assert.ok(drip.getY(j)>h.y-.006,h.code)
        if(Math.abs(drip.getY(j)-h.y)<.006)surface++
      }
      assert.ok(surface>8,h.code)
    }
  }
  weather.y=0
  air.update(game,new T.Vector3(10,15,0))
  assert.equal(group.visible,false)
  air.dispose()
})

test('Windows respond pane by pane and exposed paving uses height-aware reflections without losing material hooks',()=>{
  const glass=windows({glass:new T.Texture(),sky:new T.Texture()},new T.Vector3(),new T.Vector3(1,1,1)).glass
  const paving=new T.MeshStandardMaterial()
  paving.onBeforeCompile=s=>{s.uniforms.original={value:17}}
  const base=glass.onBeforeCompile,prior=paving.onBeforeCompile
  const scene=new T.Scene()
  for(const [material,name] of [[glass,'Library · glass'],[paving,'Stair flights']]){
    const mesh=new T.Mesh(new T.BoxGeometry(),material)
    mesh.name=name
    scene.add(mesh)
  }
  const climate=new T.Vector4(1,1,0,1)
  const air=atmosphere(scene,getArena('campus'),climate,new T.CubeTexture(),new T.Fog(0xbdd1e0))
  for(const [material,lib] of [[glass,T.ShaderLib.basic],[paving,T.ShaderLib.standard]]){
    const shader={...lib,uniforms:{}}
    material.onBeforeCompile(shader)
    assert.equal(shader.uniforms.wxState.value,climate)
    if(material===glass){
      assert.match(shader.fragmentShader,/wxOffice=roomScale.z/)
      assert.match(shader.fragmentShader,/vec3 inside=offices/)
    }else{
      assert.equal(shader.uniforms.original.value,17)
      assert.match(shader.fragmentShader,/texelFetch\(wxGround/)
      assert.match(shader.fragmentShader,/textureLod\(wxMirror/)
    }
  }
  air.dispose()
  assert.equal(glass.onBeforeCompile,base)
  assert.equal(paving.onBeforeCompile,prior)
})
test('Weather is uniform at insertion and changes no more than once over a full match',()=>{
  const pairs=Object.fromEntries(conditions.map(c=>[c,Object.fromEntries(conditions.map(k=>[k,0]))]))
  const windows=new Set()
  for(let seed=1;seed<=12*1096;seed++){
    const {from,to,start,span}=forecast(seed)
    pairs[from][to]++
    if(from===to)continue
    assert.ok(start>=135&&start+span<1230+19)
    windows.add(start)
    if(seed%43)continue
    const game={time:0,startingSeed:seed,seed}
    const now=Date.UTC(2027,6,23,5,15)
    let previous=from,changes=0
    for(let t=0;t<=3650;t+=3){
      game.time=t
      game.seed=game.seed*13>>>0
      const w=weatherAt(game,now+t*1000)
      if(previous!==w.kind)changes++
      previous=w.kind
      assert.deepEqual(w,weatherAt({time:t,startingSeed:seed,seed:1},now+t*1000))
    }
    assert.equal(changes,1)
    assert.equal(previous,to)
  }
  assert.equal(windows.size,1096)
  for(const from of conditions)for(const to of conditions)assert.equal(pairs[from][to],from===to?2192:1096)
})

test('Hong Kong time drives all three lighting states, including across local midnight',()=>{
  for(const month of [0,3,6,9,11]){
    const midnight=Date.UTC(2027,month,11,16)
    const state=h=>solarLight(midnight+3600000*h).time
    assert.equal(state(-.5),'night')
    assert.equal(state(0),'night')
    assert.equal(state(12),'day')
    assert.equal(state(22),'night')
    const states=[]
    for(let t=12*60;t<22*60;t++)if(state(t/60)!==states.at(-1))states.push(state(t/60))
    assert.deepEqual(states,['day','dusk','night'])
  }
})

test('Rain prewarming uploads a single drop without changing clear skies or the first wet frame',()=>{
  const layout=getArena('campus')
  const climate=new T.Vector4(),fog=new T.Fog(0xffffff)
  const warm=atmosphere(new T.Scene(),layout,climate,null,fog)
  const cold=atmosphere(new T.Scene(),layout,climate,null,fog)
  const game={arena:layout,view:{place:0},time:12}
  const pose=new T.Vector3(1.5,45,3)
  try{
    warm.prepare()
    assert.equal(warm.group.visible,false)
    assert.equal(warm.group.geometry.instanceCount,0)
    assert.throws(()=>warm.warm(()=>{
      assert.equal(warm.group.visible,true)
      assert.equal(warm.group.geometry.instanceCount,1)
      throw Error('cancelled')
    }),/cancelled/)
    assert.equal(warm.group.visible,false)
    assert.equal(warm.group.geometry.instanceCount,0)
    warm.update(game,pose)
    assert.equal(warm.group.visible,false)
    climate.y=1
    for(const y of [45,12,60]){
      pose.y=y
      warm.update(game,pose);cold.update(game,pose)
      const src=warm.group.geometry,ref=cold.group.geometry
      assert.equal(src.instanceCount,ref.instanceCount)
      assert.deepEqual(src.attributes.drip.array.subarray(0,src.instanceCount*4),ref.attributes.drip.array.subarray(0,ref.instanceCount*4))
    }
  }finally{
    warm.dispose();cold.dispose()
  }
})
