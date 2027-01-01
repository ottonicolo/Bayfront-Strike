import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {arenas,getArena} from '../src/arena.js'
import {Battle} from '../src/battle.js'
import {placement} from '../src/field.js'
import {buildings} from '../src/places.js'
import {body} from '../src/ordnance.js'
import {opening,throughCamera,cropDoor,doorView} from '../src/door-view.js'
import {validPlace} from '../src/storeys.js'
import {travelBuilding} from '../src/indoor-ai.js'

test('Both sides of every street and roof door preserve the view and clip only the near side',()=>{
  for(const id of ['campus',...arenas]){
    const arena=getArena(id),field=placement(arena),a=body(0,0,'Walker')
    const basis=field.group.matrixWorld
    for(const h of buildings(arena))for(const roof of [true,false])for(const inside of [true,false]){
      const {c,s,yaw}=h.plan,gate=roof?h.plan.hatch:h.door
      const at=(d,u=0)=>new T.Vector3(gate.x+d*s+u*c,gate.y,gate.z+d*c-u*s)
      a.place=roof||inside?h.id:0
      a.inside=inside
      for(const distance of [1.85,.4,.025]){
        const eye=new T.PerspectiveCamera(72,1.78,.065,2200)
        a.position.copy(at(inside?-distance:distance))
        const p=a.position.clone()
        p.y+=1.6
        eye.position.copy(p).applyMatrix4(basis)
        eye.rotation.set(0,yaw+field.angle+(inside?Math.PI:0),0,'YXZ')
        eye.updateMatrixWorld(true)
        const vp=new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse).multiply(basis)
        const door=opening({arena,view:a},p,new T.Frustum().setFromProjectionMatrix(vp))
        assert.ok(door&&door.h===h&&door.roof===roof,h.code)
        const linked=throughCamera(eye,field,door)
        assert.ok(linked&&linked.projectionMatrix.elements.every(Number.isFinite))
        const point=at(inside?1:-1,.34)
        point.y+=1.28
        point.applyMatrix4(basis)
        const original=point.clone().project(eye),other=point.project(linked)
        assert.ok(Math.hypot(original.x-other.x,original.y-other.y)<1e-7)
        assert.ok(Math.abs(other.z)<1)
        assert.ok(at(0).applyMatrix4(basis).project(linked).z< -1)
      }
    }
  }
})

test('An isolated rooftop patrol keeps moving along the ledge without walking into a wall or taking a lethal drop',()=>{
  const arena=getArena('campus'),h=buildings(arena).find(b=>b.code==='AG')
  const a=body(1,0,'Patrol'),guide=body(0,0,'Guide')
  const game=Object.assign(Object.create(Battle.prototype),{arena,mode:'relay',phase:'live',squadSize:2,
    actors:[guide,a],hero:guide,remotes:new Map(),time:0,send(){}})
  a.position.set(-52,35.75,149)
  a.place=h.id
  const start=a.position.clone()
  let travelled=0
  for(let j=0;j<120*12;j++){
    game.time=j/120
    if(!(j%6))travelBuilding(game,a,.05)
    game.move(a,1/120)
    assert.ok(validPlace(arena,a)&&a.alive)
    travelled=Math.max(travelled,a.position.distanceTo(start))
  }
  assert.ok(travelled>4)
})
test('A doorway uses only its projected pixels while preserving screen positions at every campus entrance',()=>{
  const target=new T.WebGLRenderTarget(1440,810)
  for(const id of ['campus',...arenas]){
    const arena=getArena(id),field=placement(arena),matrix=field.group.matrixWorld
    for(const h of buildings(arena))for(const roof of [true,false])for(const inside of [true,false]){
      const gate=roof?h.plan.hatch:h.door
      const {s,c,yaw}=h.plan
      const door={gate,h,roof,inside}
      const eye=new T.PerspectiveCamera(72,1440/810,.065,2200)
      const d=inside?-6:6
      eye.position.set(gate.x+d*s,gate.y+1.61,gate.z+d*c).applyMatrix4(matrix)
      eye.rotation.set(-.08,yaw+field.angle+(inside?Math.PI:0)+.26,0,'YXZ')
      eye.updateMatrixWorld(true)
      const other=throughCamera(eye,field,door)
      assert.ok(cropDoor(other,field,door,target))
      const {x,y,z:w,w:height}=target.viewport
      assert.ok(target.scissorTest&&target.scissor.equals(target.viewport))
      assert.ok(w*height<.12*1440*810)
      for(const u of [-1,0,1])for(const dy of [.01,1,2.09]){
        const p=new T.Vector3(gate.x+c*u,gate.y+dy,gate.z-s*u).applyMatrix4(matrix)
        const q=p.clone().project(eye),a=p.project(other)
        assert.ok(Math.abs(a.x)<1&&Math.abs(a.y)<1)
        assert.ok(Math.abs((q.x+1)*720-x-(a.x+1)*w*.5)<1e-6)
        assert.ok(Math.abs((q.y+1)*405-y-(a.y+1)*height*.5)<1e-6)
      }
    }
  }
  target.dispose()
})

test('Street and roof views share the main screen, preserve the doorway depth and restore renderer state on failure',()=>{
  const arena=getArena('campus'),field=placement(arena),h=buildings(arena)[0]
  const outside=new T.Scene(),scene=new T.Scene(),basis=new T.Group(),rooms={scene,basis}
  outside.add(field.group)
  scene.add(basis)
  const eye=new T.PerspectiveCamera(72,1.78,.065,2200),link=doorView()
  const full=new T.Vector4(0,0,1280,720),bounds=new T.Vector4(2,9,112,41)
  const viewport=full.clone(),scissor=bounds.clone()
  let enabled=false
  const renderer={
    autoClearColor:true,
    getPixelRatio:()=>1.5,
    getDrawingBufferSize:v=>v.set(1920,1080),
    getViewport:v=>v.copy(viewport),getScissor:v=>v.copy(scissor),getScissorTest:()=>enabled,
    setViewport:v=>viewport.copy(v),setScissor:v=>scissor.copy(v),setScissorTest:setting=>enabled=setting,
    clear:(color,depth)=>assert.ok(color&&depth)
  }
  for(const inside of [false,true])for(const roof of [false,true]){
    const gate=roof?h.plan.hatch:h.door
    const door={h,gate,inside,roof}
    const active=inside?scene:outside
    const dist=inside?-3:3
    eye.position.set(gate.x+h.plan.s*dist,gate.y+1.5,gate.z+h.plan.c*dist).applyMatrix4(field.group.matrixWorld)
    eye.rotation.set(0,h.plan.yaw+field.angle+(inside?Math.PI:0),0,'YXZ')
    eye.updateMatrixWorld(true)
    for(const fail of [0,1,2]){
      let count=0
      renderer.render=(where,cam)=>{
        if(++count===1){
          assert.equal(where,inside?outside:scene)
          assert.notEqual(cam,eye)
          assert.ok(enabled&&scissor.equals(viewport)&&viewport.z>0&&viewport.z<1280)
          assert.equal(renderer.autoClearColor,true)
        }else{
          assert.equal(where,active)
          assert.equal(cam,eye)
          assert.ok(!enabled&&viewport.equals(full)&&scissor.equals(bounds))
          assert.equal(renderer.autoClearColor,false)
          const mask=active.getObjectByName('Open passage')
          assert.ok(mask.visible&&mask.material.depthWrite&&!mask.material.colorWrite&&mask.renderOrder<0)
        }
        if(count===fail)throw Error('test interruption')
      }
      const render=()=>link.render(renderer,eye,field,door,outside,rooms,active)
      if(fail)assert.throws(render,/test interruption/)
      else render()
      assert.equal(count,fail||2)
      assert.equal(active.getObjectByName('Open passage'),undefined)
      assert.ok(!enabled&&viewport.equals(full)&&scissor.equals(bounds)&&renderer.autoClearColor)
    }
  }
  link.dispose()
})
