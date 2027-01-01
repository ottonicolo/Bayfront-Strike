import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {createCelestialFx} from '../src/celestial-fx.js'
import {divinities,powers} from '../src/divinity.js'
import {body} from '../src/ordnance.js'
import {followCamera,aimPoint} from '../src/perspective.js'
import {castDivinity} from '../src/divine-combat.js'
import {createGame} from '../src/battle.js'
import {skipDrop} from '../src/drop.js'
import {buildings} from '../src/places.js'
import {spellCue} from '../src/spell-cue.js'
import {matchFrame,readFrame} from '../src/match-wire.js'
import {captureRoyale,restoreRoyale} from '../src/royale-save.js'
import {createSession} from '../src/session.js'

const v=(...coordinates)=>new Vector3(...coordinates)
const camera=(aspect=16/9)=>{
  const eye=new PerspectiveCamera(72,aspect,.065,2000)
  eye.position.set(0,1.61,0)
  eye.updateMatrixWorld()
  return eye
}
const role=(divinity,id=0)=>({alive:true,divinity,id,position:v(),yaw:0,fire:8,grounded:true})
const fixture=(divinity='GPT')=>{
  const view=role(divinity),fx=createCelestialFx(),world=camera()
  const game={view,actors:[view],time:5,arena:{elevation:()=>0}}
  const field=fx.group.getObjectByName('Celestial light').geometry
  const surface=fx.scene.getObjectByName('Celestial light').geometry
  function shot(phase,point=v(0,1.61,-15),id=0){
    return {kind:'divine',phase,id,divinity:game.actors[id].divinity,target:-1,t:game.time,start:v(0,1.61,0),point,solid:true}
  }
  return {fx,game,world,view,field,surface,shot}
}
const rigs=fx=>fx.scene.children.filter(item=>item.isGroup&&item.visible)
const near=(a,b,epsilon=.0001)=>assert.ok(a.distanceTo(b)<epsilon)
function shapes(geometry,shape){
  const {origin,axis,light}=geometry.attributes
  const list=[]
  for(let i=0;i<geometry.instanceCount;i++){
    if(light.getX(i)===shape)list.push({position:v().fromBufferAttribute(origin,i),end:v().fromBufferAttribute(axis,i),radius:origin.getW(i)})
  }
  return list
}

test('One sculpted relic per first-person view leaves the center clear in portrait and landscape',()=>{
  const {fx,game,view,surface}=fixture()
  const meshes=new Set()
  for(const divinity of divinities)for(const aspect of [9/16,1,16/9,21/9])for(const ads of [0,1]){
    Object.assign(view,{divinity,ads})
    fx.update(game,[],1/60,false,camera(aspect))
    assert.equal(fx.camera.aspect,aspect)
    assert.equal(rigs(fx).length,1)
    const [active]=rigs(fx)
    const hand=active.getObjectByName('Casting hand')
    assert.ok(hand.geometry.attributes.position.count>2800)
    assert.ok(active.getObjectByName('Guiding hand'))
    assert.ok(surface.instanceCount>5)
    meshes.add(hand.geometry)
    fx.scene.updateMatrixWorld()
    const tip=active.children[0].getWorldPosition(v()).project(fx.camera)
    assert.ok(tip.z>-1&&tip.z<1&&tip.x* (divinity==='GPT'?-1:1)>.18&&Math.abs(tip.x)<.8)
    assert.ok(tip.y<.16&&tip.y>-.84)
    active.traverse(item=>{
      if(!item.isMesh)return
      const {index,attributes}=item.geometry
      assert.ok(index.array.every(k=>k<attributes.position.count))
      for(const attr of Object.values(attributes)){
        assert.equal(attr.count,attributes.position.count)
        assert.ok(attr.array.every(Number.isFinite))
      }
    })
  }
  assert.equal(meshes.size,3)
  for(const change of [{divinity:''},{divinity:'Claude',alive:false},{alive:true,drop:{stage:'chute'}}]){
    Object.assign(view,change)
    fx.update(game,[])
    assert.equal(rigs(fx).length,0)
    assert.equal(surface.instanceCount,0)
  }
  fx.dispose()
})

test('Beam starts on the projected ice crystal after field rotation, zoom and scale',()=>{
  const {fx,game,view,field,world,shot}=fixture()
  const pivot=new Group()
  pivot.position.set(-8,9,24)
  pivot.rotation.y=.41
  pivot.scale.setScalar(.78)
  pivot.add(fx.group)
  pivot.updateMatrixWorld()
  world.position.applyMatrix4(pivot.matrixWorld)
  world.rotation.set(.25,.37,.16,'YXZ')
  world.fov=51
  world.updateProjectionMatrix()
  world.updateMatrixWorld()
  const e=shot('beam')
  Object.assign(view,{channel:.95,cooldown:2.75,ads:.85})
  for(let i=0;i<5;i++){
    fx.update(game,[e],.03,false,world)
    const beams=shapes(field,4)
    assert.equal(beams.length,1)
    near(beams[0].end,e.point)
    const projected=beams[0].position.applyMatrix4(pivot.matrixWorld).project(world)
    const tip=fx.scene.getObjectByName('Prism').getWorldPosition(v()).project(fx.camera)
    assert.ok(Math.hypot(tip.x-projected.x,tip.y-projected.y)<.00001)
  }
  near(e.start,v(0,1.61,0))
  fx.update(game,[],.24,false,world)
  assert.equal(field.instanceCount,0)
  assert.ok(fx.scene.getObjectByName('Prism').parent.getObjectByName('Guiding hand').visible)
  fx.dispose()
})

test('Third-person models use visible matching palms and never show first-person gear',()=>{
  const {fx,game,world,field}=fixture()
  const actors=game.actors=divinities.map(role)
  const points=[v(-.32,1.13,-.345),v(.337,1.38,-.366),v(.244,1.22,-.329)]
  const observed=[]
  let hidden=false
  const roster={mount(id,hand,out){observed.push([id,hand]);return hidden?null:out.copy(points[id])}}
  fx.update(game,[],.016,true,world,roster)
  assert.deepEqual(observed,[[0,'left'],[1,'right'],[2,'right']])
  assert.equal(rigs(fx).length,0)
  for(const [id,name] of ['Prism','Astral star','Solar codex'].entries()){
    const object=fx.group.getObjectByName(name)
    assert.equal(object.position.x,points[id].x)
    assert.equal(object.position.z,points[id].z)
    assert.ok(object.position.y>points[id].y&&object.position.y<points[id].y+.22)
  }
  const idle=field.instanceCount
  actors[0].flying=true
  fx.update(game,[],.016,true,world,roster)
  assert.ok(field.instanceCount>idle)
  hidden=true
  fx.update(game,[],.016,true,world,roster)
  assert.ok(!fx.group.children.some(item=>item.visible))
  fx.dispose()
})

test('Gemini comet follows physical travel, resumes from a saved trajectory and expires on early impact',()=>{
  const {fx,game,world,view,field,shot}=fixture('Gemini')
  const launch=shot('launch',v(0,1.61,-145))
  const flight={start:launch.start,dir:v(0,0,-1),length:145,travel:21}
  view.meteor=flight
  fx.update(game,[launch],.016,false,world)
  const trail=shapes(field,6)
  assert.equal(trail.length,1)
  near(trail[0].end,v(0,1.61,-21))
  fx.reset()
  flight.travel=27
  fx.update(game,[],0,false,world)
  near(shapes(field,6)[0].end,v(0,1.61,-27))
  view.meteor=null
  const burst=shot('impact',v(0,.52,-28))
  fx.update(game,[burst],.016,false,world)
  assert.equal(shapes(field,6).length,0)
  const ring=shapes(field,5)[0]
  assert.ok(ring.position.y>=0&&ring.position.y<.15)
  fx.update(game,[],.43,false,world)
  assert.ok(shapes(field,5)[0].radius>ring.radius)
  fx.update(game,[],1,false,world)
  assert.equal(field.instanceCount,0)
  fx.dispose()
})

test('Casts on a doorway crossing stay in the source space after a save or a network frame',()=>{
  const {fx,field}=fixture()
  for(const divinity of divinities)for(const inside of [false,true]){
    const game=createGame({mode:'squad',players:100,divinity},342)
    skipDrop(game)
    const a=game.hero,h=buildings(game.arena)[0],{s,c}=h.plan,d=inside?-1:1,place=inside?h.id:0
    a.position.set(h.door.x+d*s*.01,h.door.y,h.door.z+d*c*.01)
    Object.assign(a,{inside,place,grounded:true,moveX:-4.89*s*d,moveZ:-4.89*c*d,yaw:h.door.yaw,pitch:.65,vy:0})
    game.drain()
    fx.reset()
    fx.update(game,[])
    game.step({fire:true,z:d})
    assert.equal(a.inside,!inside)
    assert.equal(a.meteor,null)
    const events=game.events.filter(e=>e.kind==='divine')
    assert.equal(events.length,1)
    const restored=restoreRoyale(captureRoyale(game))
    const bytes=matchFrame(game,events)
    assert.equal(bytes[0],8)
    assert.equal(bytes.length-matchFrame(game,[]).length,21)
    const frame=readFrame(bytes,'squad',1,100)
    assert.equal(frame.events[0].id,1)
    const remote={actors:frame.actors,view:frame.actors[1],arena:game.arena,...frame.state}
    for(const [g,e] of [[game,events[0]],[restored,restored.events.find(e=>e.kind==='divine')],[remote,frame.events[0]]]){
      assert.equal(e.inside,inside)
      assert.equal(e.place,place)
      assert.equal(g.view.inside,!inside)
      fx.update(g,[e],1/60)
      assert.equal(field.instanceCount,0)
      spellCue({play:()=>assert.fail('Cue crossed a doorway')},e,g)
    }
    game.watching=1
    Object.assign(game.view,{inside,place})
    fx.update(game,events,1/60)
    assert.equal(field.instanceCount>0,divinity!=='Gemini')
    const corrupt=bytes.slice()
    corrupt[corrupt.length-14]=2
    assert.equal(readFrame(corrupt,'squad',1,100),null)
    corrupt[corrupt.length-14]=1
    corrupt[corrupt.length-13]=0
    assert.equal(readFrame(corrupt,'squad',1,100),null)
  }
  fx.dispose()
})

test('Removing a Gemini party member clears a live comet and rejects delayed casts from that seat',()=>{
  const members=[{id:0,name:'Host',online:true},{id:1,name:'Guest',divinity:'Gemini',online:true}]
  const session=createSession({},{self:0,settings:{mode:'coop'},members},57)
  const {game}=session,a=game.actors[1]
  const {fx,field}=fixture()
  game.ready()
  game.drain()
  a.position.copy(game.hero.position)
  a.pitch=1.1
  assert.ok(game.fire(a))
  const launch=game.drain()
  fx.update(game,launch,1/60)
  assert.equal(shapes(field,6).length,1)
  session.roster({members:members.slice(0,1)})
  assert.ok(!a.divinity&&!a.meteor)
  fx.update(game,[],1/60)
  assert.equal(field.instanceCount,0)
  fx.update(game,launch,1/60)
  assert.equal(field.instanceCount,0)
  spellCue({play:()=>assert.fail('Departed caster replayed')},launch[0],game)
  assert.equal(matchFrame(game,[])[0],7)
  fx.dispose()
})

test('Solar book turns a page during a cast and its light clears on a room or round change',()=>{
  const {fx,game,world,view,field,shot}=fixture('Claude')
  const page=fx.scene.getObjectByName('Turning page')
  view.cooldown=powers.Claude.cooldown-.167
  fx.update(game,[shot('impact')],.052,false,world)
  assert.ok(page.visible&&page.rotation.z>.24)
  assert.ok(field.instanceCount>10)
  view.cooldown-=.6
  view.inside=true
  view.place=3
  fx.update(game,[],.016,false,world)
  assert.ok(!page.visible)
  assert.equal(field.instanceCount,0)
  const outdoor=role('GPT',1)
  game.actors.push(outdoor)
  fx.update(game,[shot('beam',v(0,1.61,-1),1)],.01,false,world)
  assert.equal(field.instanceCount,0)
  fx.update(game,[shot('impact')],.01,false,world)
  assert.ok(field.instanceCount>0)
  fx.update(game,[{kind:'prepare'}],.01,false,world)
  assert.equal(field.instanceCount,0)
  fx.dispose()
})

test('Particle buffers remain bounded under stress and warmup restores the current form',async()=>{
  const {fx,game,world,view,field,shot}=fixture('Claude')
  const many=Array.from({length:100},(_,i)=>shot('impact',v(.071*i,.013*i,-11)))
  fx.update(game,many,.016,false,world)
  const {data}=field.attributes.origin
  assert.ok(data.array.every(Number.isFinite))
  assert.ok(field.instanceCount>0&&field.instanceCount<=data.count)
  fx.update(game,[],2,false,world)
  assert.equal(field.instanceCount,0)
  assert.throws(()=>fx.warm(()=>{assert.equal(rigs(fx).length,3);throw Error('warm')}),/warm/)
  assert.equal(rigs(fx).length,1)
  const pending=fx.warm(async()=>rigs(fx).length)
  view.divinity='Gemini'
  fx.update(game,[],.01,false,world)
  assert.equal(await pending,3)
  assert.equal(rigs(fx)[0].name,'Gemini · First person')
  fx.reset()
  assert.equal(rigs(fx).length,0)
  fx.dispose()
})


test('A diving solar cast projects both the prediction and the strike onto the crosshair across camera transitions',()=>{
  const {fx,field}=fixture('Claude'),rig=followCamera(),view=body(0,0,'Sun')
  const arena={width:240,depth:240,elevation:()=>0,wallDistance(p,d,limit){
    return d.y<0?Math.min(limit,-p.y/d.y):limit
  }}
  const batch=[]
  const game={view,arena,phase:'live',time:0,actors:[view],send(kind,actor,data){batch.push({kind,id:actor.id,...data})}}
  Object.assign(view,{divinity:'Claude',flying:true,grounded:false,yaw:.83})
  view.position.set(-3,7,16)
  for(const aspect of [16/9,.5625])for(const fov of [58,72,94])for(const pitch of [-.12,-.39,-.76,-.87,-1.24]){
    view.cooldown=0
    view.pitch=pitch
    game.time+=3
    const pose=rig.update(game,true,.12,aspect,fov)
    const lens=new PerspectiveCamera(fov,aspect,.065,400)
    lens.position.copy(pose.position)
    lens.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ')
    lens.updateMatrixWorld()
    const target=aimPoint(game)
    const actual=target.clone().project(lens)
    assert.ok(Math.hypot(actual.x,actual.y)<1e-7)
    fx.reset()
    fx.update(game,[],.016,pose.third,lens)
    const [preview]=shapes(field,5)
    const center=preview.position.clone().project(lens)
    assert.ok(Math.hypot(center.x,center.y)<.00001)
    const scale=preview.position.distanceTo(lens.position)/target.distanceTo(lens.position)
    assert.ok(Math.abs(preview.radius*.905/scale-powers.Claude.radius)<.0001)
    assert.ok(castDivinity(game,view))
    near(batch[0].point,target)
    fx.update(game,batch.splice(0),.01,pose.third,lens)
    const [contact]=shapes(field,5)
    near(contact.position,preview.position)
    assert.ok(Math.abs(contact.radius-preview.radius)<.00001)
    const end=shapes(field,4)[0].end.project(lens)
    assert.ok(Math.hypot(end.x,end.y)<.00001)
  }
  fx.dispose()
})

test('Repeated channel ticks replace one another without accumulating old beams',()=>{
  const {fx,game,view,world,shot,field}=fixture()
  const initial=field.attributes.light.data
  for(let i=0;i<360;i++){
    const frame=i%180
    const actual=frame<72
    const packet=actual&&frame%6===0?[shot('beam',v(.3*Math.sin(i),1.61,-21))]:[]
    view.channel=actual?1.2-frame/60:0
    view.cooldown=3-frame/60
    game.time+=1/60
    fx.update(game,packet,1/60,false,world)
    assert.equal(field.attributes.light.data,initial)
    if(actual)assert.equal(shapes(field,4).length,1)
    if(frame>82)assert.equal(field.instanceCount,0)
    assert.ok(field.instanceCount<=16)
  }
  fx.dispose()
})

test('Hands respond to the local sky and return to neutral light in the static preview',()=>{
  const {fx,game,world}=fixture('Gemini')
  game.seed=2
  game.serverTime=Date.UTC(2027,0,1,4)
  fx.update(game,[],.016,false,world)
  const ambient=rigs(fx)[0].getObjectByName('Casting hand').material.uniforms.ambient.value
  const day=ambient.clone()
  game.serverTime+=12*3600000
  fx.update(game,[],.016,false,world)
  assert.ok(ambient.x<day.x&&day.x<1)
  assert.ok(ambient.z>ambient.x)
  const dusk={day:0,dusk:1,night:0,from:'clear',to:'clear',mix:0}
  const roster={mount:(id,hand,out)=>out.set(0,1.46,-.27)}
  fx.update(game,[],.016,false,world,roster,dusk)
  near(ambient,v(.969,.723,.574))
  fx.update(game,[],.016,true,world,roster,dusk)
  const gem=fx.group.getObjectByName('Astral star').material.uniforms.ambient.value
  near(gem,ambient)
  game.view.inside=true
  fx.update(game,[],.016,true,world,roster,dusk)
  near(gem,v(.89,.863,.848))
  game.view.inside=false
  delete game.seed
  delete game.serverTime
  fx.update(game,[],.016,false,world)
  near(ambient,v(1,1,1))
  fx.dispose()
})


test('A rooftop sight uses the upper deck, remains fixed as a target rises and clears on a new round',()=>{
  const {fx,game,view,world,field,shot}=fixture('Claude')
  const roof=12
  Object.assign(view,body(0,0,'Sun'),{divinity:'Claude',flying:true,pitch:-.63,cooldown:0})
  view.position.y=24
  game.phase='live'
  game.arena={
    width:160,depth:160,elevation:()=>0,
    wallDistance(p,d,limit){return d.y<0?Math.min(limit,(roof-p.y)/d.y):limit}
  }
  world.position.y=view.position.y+1.61
  world.rotation.x=view.pitch
  world.updateMatrixWorld()
  const target=aimPoint(game)
  assert.ok(Math.abs(target.y-roof)<1e-6)
  fx.update(game,[],.016,false,world)
  const [preview]=shapes(field,5)
  assert.ok(preview.position.y>roof&&preview.position.y<roof+.06)
  const opponent=role('GPT',1)
  opponent.position.copy(target)
  game.actors.push(opponent)
  view.cooldown=3
  const hit=shot('impact',target.clone().add(v(0,.76,0)))
  hit.target=1
  fx.update(game,[hit],.016,false,world)
  const [first]=shapes(field,5)
  opponent.position.y+=5
  fx.update(game,[],.15,false,world)
  const [again]=shapes(field,5)
  near(first.position,again.position)
  fx.update(game,[hit,{kind:'start'}],.01,false,world)
  assert.equal(field.instanceCount,0)
  fx.dispose()
})

test('Mismatched phases are ignored and a point blank cast has finite geometry',()=>{
  const {fx,game,world,field,shot}=fixture('Claude')
  fx.update(game,[shot('launch'),shot('beam')],.016,false,world)
  assert.equal(field.instanceCount,0)
  const e=shot('impact')
  e.point.copy(e.start)
  fx.update(game,[e],.016,false,world)
  assert.ok(field.instanceCount>0)
  assert.ok(field.attributes.origin.data.array.every(Number.isFinite))
  const normal=shapes(field,2)[0].end
  assert.ok(Math.abs(normal.length()-1)<1e-6)
  fx.dispose()
})
