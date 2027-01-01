import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {getArena,arenas} from '../src/arena.js'
import {createGame} from '../src/battle.js'
import {deckSpot,skipDrop} from '../src/drop.js'
import {buildings,roofAt,indoorPoint,nearHatch} from '../src/places.js'
import {storeyHeight,roomName} from '../src/floorplan.js'
import {sameSpace,spaceRay,entrance,canStand,storey} from '../src/storeys.js'
import {aimPoint,followCamera} from '../src/perspective.js'
import {eye,look} from '../src/ordnance.js'
import {placement} from '../src/field.js'
import {supplies} from '../src/campus-field.js'
import {interiorStage,participants} from '../src/renderer.js'
import {createImpact} from '../src/impact.js'
import {createAccess,roofDoor} from '../src/roof-access.js'
import {MapView,roofPin,pinName,areaName,drawChart,tracked} from '../src/cartography.js'

const all=['campus',...arenas]
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const close=(x,y,eps=.00002)=>assert.ok(Math.abs(x-y)<eps,x+' vs '+y)
const clip={intersectsSphere:()=>true}

function lobby(mode='squad'){
  const game=createGame({mode},163)
  skipDrop(game)
  game.drain()
  return game
}
function roomPosition(a,h,i,u=-8.9,v=4.55){
  a.place=h.id;a.inside=true;a.alive=a.grounded=true
  const q=indoorPoint(h,u,v)
  a.position.set(q.x,h.base+storeyHeight(h)*i,q.z)
}

test('Roof slabs, parapets, access portals and direction markings agree with surveyed deck dimensions in each area',t=>{
  const letters=[]
  globalThis.document={createElement:()=>({getContext:()=>({fillText:code=>letters.push(code)})})}
  t.after(()=>{delete globalThis.document})
  for(const id of all){
    const arena=getArena(id),list=buildings(arena)
    assert.ok(list.length>0)
    const access=createAccess(arena),group=access.group
    assert.equal(group.children.length,7)
    const decks=group.getObjectByName('Roof · decks')
    const rails=group.getObjectByName('Roof · parapets')
    const arrows=group.getObjectByName('Access · arrows')
    assert.equal(arrows.geometry.index.count,12*list.length)
    const down=vec(0,-1,0)
    group.updateMatrixWorld(true)
    for(const h of list){
      assert.ok(letters.includes(h.code))
      assert.ok(letters.includes(h.names[0])&&letters.includes(h.names[2]))
      const door=roofDoor(h),entry=vec(door.x,door.y,door.z)
      const top=new T.Raycaster(vec(h.x,h.y+9,h.z),down)
      const slab=top.intersectObject(decks)[0]
      close(slab.point.y,h.y)
      for(const sign of [-1,1]){
        const lip=new T.Raycaster(vec(h.x+sign*(h.width*.5-.064),h.y+3,h.z),down)
        const hit=lip.intersectObjects(group.children,false).find(q=>q.object.name==='Access · doorways')
        close(hit.point.y,h.y+.14)
      }
      const front=new T.Raycaster(entry.clone().add(vec(-h.plan.s*.35,4,-h.plan.c*.35)),down)
      close(front.intersectObject(rails)[0].point.y,h.y+2.5)
      const hero={alive:true,grounded:true,position:entry.clone().add(vec(h.plan.s*1.36,0,h.plan.c*1.36)),place:h.id,inside:false}
      assert.equal(entrance(arena,hero)?.action,'down')
      const ground={alive:true,grounded:true,position:vec(h.door.x,h.base,h.door.z),place:0,inside:false}
      assert.equal(entrance(arena,ground)?.h,h)
    }
    let released=false
    group.getObjectByName('Access · block codes').material.map.addEventListener('dispose',()=>{released=true})
    access.update(2.25,new T.Vector4(1,1,0,0))
    assert.equal(arrows.material.uniforms.clock.value,2.25)
    assert.ok(decks.material.roughness<.5)
    access.dispose()
    assert.ok(released)
  }
})

test('Every building code and both title lines face the approach and fit the field of view beside the door prompt',t=>{
  globalThis.document={createElement:()=>({getContext:()=>({fillText(){}})})}
  t.after(()=>{delete globalThis.document})
  const camera=new T.PerspectiveCamera(72,16/9,.065,2000)
  for(const id of all){
    const arena=getArena(id),access=createAccess(arena)
    const letters=access.group.getObjectByName('Access · block codes')
    const {position,normal}=letters.geometry.attributes
    for(const [index,h] of buildings(arena).entries())for(const roof of [true,false]){
      const door=roof?roofDoor(h):h.door
      const dir=vec(-Math.sin(door.yaw),0,-Math.cos(door.yaw))
      const p=vec(door.x,door.y,door.z).addScaledVector(dir,roof?1.91:1.75)
      if(!roof){
        assert.ok(arena.walkable(p.x,p.z),h.code)
        p.y=arena.elevation(p.x,p.z)
      }
      const actor={place:roof?h.id:0,inside:false,alive:true,grounded:true,position:p}
      assert.equal(entrance(arena,actor)?.h,h,h.code)
      camera.position.copy(p).add(vec(0,1.61,0))
      camera.rotation.set(0,door.yaw+Math.PI,0,'YXZ')
      camera.updateMatrixWorld(true)
      for(let corner=0;corner<8;corner++){
        const i=index*20+(roof?4:12)+corner
        close(vec().fromBufferAttribute(normal,i).dot(dir),1)
        const target=vec().fromBufferAttribute(position,i).project(camera)
        assert.ok(Math.abs(target.x)<1&&Math.abs(target.y)<1&&target.z>0&&target.z<1,h.code)
      }
    }
    access.dispose()
  }
})

test('Every street and roof doorway leaves the full passage clear and has visible side panels',()=>{
  for(const id of all){
    const arena=getArena(id),access=createAccess(arena)
    const panes=access.group.getObjectByName('Access · laminated glass')
    access.group.updateMatrixWorld(true)
    for(const h of buildings(arena))for(const door of [h.door,h.plan.hatch]){
      const {x,z,y}=door,{s,c}=h.plan,top=door===h.plan.hatch
      for(const shift of [-.88,-.51,0,.51,.88])for(const eye of [.42,1.05,1.67,1.92]){
        const origin=vec(x+shift*c+s,y+eye,z-shift*s+c)
        const ray=new T.Raycaster(origin,vec(-s,0,-c),.005,1.36)
        assert.equal(ray.intersectObjects(access.group.children,false).length,0,h.code)
      }
      for(const side of [-1,1]){
        const shift=side*(top?1.175:1.185)
        const origin=vec(x+shift*c+s,y+1.34,z-shift*s+c)
        assert.ok(new T.Raycaster(origin,vec(-s,0,-c),.005,1.25).intersectObject(panes).length,h.code)
      }
    }
    access.dispose()
  }
})

test('Street entrance canopies cover the threshold, keep room to cross behind them and leave the whole opening free',()=>{
  const down=vec(0,-1,0),up=vec(0,1,0)
  const projections=new Set()
  for(const id of all){
    const arena=getArena(id),list=buildings(arena),access=createAccess(arena),group=access.group
    const trim=group.getObjectByName('Access · doorways')
    const panes=group.getObjectByName('Access · laminated glass')
    const lamps=group.getObjectByName('Access · lighting')
    group.updateMatrixWorld(true)
    for(const {door,code} of list){
      const name=id+' '+code,p=vec(door.x,door.y,door.z)
      const f=vec(Math.sin(door.yaw),0,Math.cos(door.yaw)),side=vec(f.z,0,-f.x)
      const local=(x,y,z)=>p.clone().addScaledVector(side,x).addScaledVector(f,z).addScaledVector(up,y)
      const ray=(x,y,z,dir,far)=>new T.Raycaster(local(x,y,z),dir,.001,far)
      const leading=ray(0,2.526,-2,f,2).intersectObject(trim)[0]
      assert.ok(leading,name)
      const front=2-leading.distance
      assert.ok(front>.18&&front<1.23,name)
      projections.add(Math.round(front*10))
      for(const z of [-.16,.74]){
        const peak=ray(0,3,z,down,.52).intersectObject(trim)[0]
        assert.ok(peak&&peak.distance<.45,name)
      }
      for(const s of [-1,1]){
        assert.ok(ray(.719*s,2.25,-front*.58,up,.27).intersectObject(lamps).length,name)
        assert.ok(ray(1.196*s,1.104,-.24,f,.13).intersectObject(trim).length,name)
        assert.ok(ray(1.7*s,1.13,.14,side.clone().multiplyScalar(-s),.5).intersectObject(panes).length,name)
        for(const y of [.096,2.084]){
          assert.equal(ray(1.086*s,y,-1,f,2.7).intersectObjects(group.children,false).length,0,name)
        }
      }
      assert.equal(ray(-1.81,1.6,1.1,side,3.62).intersectObjects(group.children,false).length,0,name)
    }
    access.dispose()
  }
  assert.ok(projections.size>=8)
})

test('Surveyed access details stay within a single compact indexed batch for each finish',()=>{
  for(const id of all){
    const arena=getArena(id),access=createAccess(arena)
    let triangles=0
    for(const {geometry:g} of access.group.children){
      const {position,normal,uv,color}=g.attributes
      triangles+=g.index.count/3
      assert.ok(g.index.array instanceof Uint16Array)
      assert.ok(g.index.array.every(i=>i<position.count))
      for(const a of [position,normal,uv,color]){
        assert.equal(a.count,position.count)
        assert.ok(a.array.every(Number.isFinite))
      }
      const point=vec()
      for(let i=0;i<normal.count;i++)close(point.fromBufferAttribute(normal,i).length(),1)
    }
    assert.ok(triangles<=1100*buildings(arena).length)
    access.dispose()
  }
})

test('An aircraft map pin selects the same safe rooftop position as the descent and retains the two-coordinate save format',()=>{
  const game=lobby(),v=new MapView(game.arena,775,1112)
  v.airborne=true
  for(const h of buildings(game.arena)){
    for(const x of [h.x,h.x+h.width*.5-.001,h.x-h.width*.5+.001]){
      for(const z of [h.z,h.z+h.depth*.5-.001,h.z-h.depth*.5+.001]){
        const expected=deckSpot(h,x,z)
        const p=v.choice(v.px(x),v.py(z),null)
        assert.deepEqual(Object.keys(p),['x','z'])
        close(p.x,expected.x);close(p.z,expected.z)
        assert.deepEqual(roofPin(h,x,z),{x:expected.x,z:expected.z})
        assert.equal(roofAt(game.arena,p.x,p.z,1),h)
        assert.ok(pinName(game,p).startsWith(h.code+' · '))
      }
    }
  }
})

test('A doorway swaps the render root, keeps the local basis and prevents outdoor projections, storm and supplies leaking inside',()=>{
  const game=lobby(),a=game.view,arena=game.arena
  const frame=placement(arena),interior=interiorStage()
  const bodies=new T.Group(),effects=new T.Group()
  const field=new T.Group(),outside=supplies(field)
  frame.group.add(field,bodies,effects)
  assert.ok(interior.warm(frame))
  const inside=interior.scene
  const halls=inside.getObjectByName('PolyU interiors')
  const crates=inside.getObjectByName('Supplies · packs')
  assert.ok(halls&&crates)
  assert.equal(inside.getObjectByName('Rain · drops and splashes'),undefined)
  assert.equal(inside.getObjectByName('Safe zone'),undefined)
  assert.equal(inside.fog,null)
  assert.equal(interior.update(frame,game,a.position,clip,bodies,effects),null)
  outside(game,a.position,clip)
  assert.equal(field.getObjectByName('Supplies · packs').count,game.loot.filter(item=>!item.inside&&vec(item.x,item.y+.56,item.z).distanceTo(a.position)<=119).length)
  let floors=0
  for(const h of buildings(arena)){
    a.position.copy(h.door)
    a.place=0;a.inside=false;a.grounded=true
    a.moveX=-h.plan.s*3;a.moveZ=-h.plan.c*3
    game.move(a,1/120)
    assert.ok(a.inside)
    for(let i=0;i<=h.floors;i++){
      roomPosition(a,h,i,i===h.floors?-6.7:-8.9)
      const p=a.position.clone().add(vec(0,1.65,0))
      const room=interior.update(frame,game,p,clip,bodies,effects)
      assert.equal(room,h)
      inside.updateMatrixWorld(true)
      assert.equal(interior.floor,i)
      assert.equal(halls.userData.level,i)
      assert.equal(halls.userData.code,h.code)
      assert.ok(halls.getObjectByName('Stairs'))
      assert.equal(bodies.parent,effects.parent)
      assert.equal(bodies.parent,halls.parent)
      assert.equal(bodies.parent.matrixWorld.equals(frame.group.matrixWorld),true)
      assert.equal(interior.visible(a),false)
      assert.equal(interior.visible(a,{inside:false}),false)
      assert.equal(interior.visible(a,a),true)
      const upper={inside:true,place:h.id,position:vec(h.x,i===h.floors?h.base:h.y,h.z)}
      assert.equal(interior.visible(a,upper),false)
      assert.equal(crates.count,game.loot.filter(item=>sameSpace(a,item)&&storey(h,item)===i).length)
      assert.ok(areaName(game).includes(roomName(h,i)))
      floors++
    }
    roomPosition(a,h,h.floors,-6.7,6.59)
    a.moveX=h.plan.s*3;a.moveZ=h.plan.c*3
    game.move(a,1/120)
    assert.ok(!a.inside,h.code+' roof')
    assert.equal(interior.update(frame,game,a.position,clip,bodies,effects),null)
    assert.equal(bodies.parent,frame.group)
    assert.equal(effects.parent,frame.group)
    assert.equal(interior.floor,-1)
    assert.equal(interior.visible(a),true)
    assert.equal(interior.visible(a,{inside:true,place:h.id}),false)
  }
  assert.ok(floors>150)
})

test('Indoor bodies, map markers, impact bursts and pickups respect room identity and elevation',()=>{
  const game=lobby(),h=buildings(game.arena)[0]
  const [a,b,c,d]=game.actors
  const frames=participants(),effects=createImpact(),mesh=effects.group.children[0]
  const initial=frames.update(game,clip,true,[])
  roomPosition(b,h,0)
  roomPosition(c,h,2)
  roomPosition(d,buildings(game.arena)[1],0)
  assert.equal(frames.update(game,clip,true,[]),initial-3)
  assert.equal(tracked(game,b),false)
  effects.update(game,[{kind:'land',id:b.id}],.01)
  assert.equal(mesh.visible,false)
  roomPosition(a,h,0)
  assert.equal(frames.update(game,clip,true,[],h),2)
  assert.equal(tracked(game,b),true)
  assert.equal(tracked(game,c),false)
  assert.equal(tracked(game,d),false)
  effects.update(game,[{kind:'land',id:d.id}],.01)
  assert.equal(mesh.visible,false)
  effects.update(game,[{kind:'land',id:b.id}],.01)
  assert.equal(mesh.visible,true)
  a.inside=false;a.place=0
  effects.update(game,[],.01)
  assert.equal(mesh.visible,false)
})

test('The minimap follows real room plans, the two stair runs and the correct floor entrance',()=>{
  const game=lobby(),view=new MapView(game.arena,172,172,6)
  const labels=[],counts={}
  const g=new Proxy({canvas:{width:344,height:344}},{get(o,key){
    if(key in o)return o[key]
    return (...args)=>{
      for(const value of args)if(typeof value==='number')assert.ok(Number.isFinite(value))
      if(key==='createLinearGradient')return {addColorStop(){}}
      if(key==='fillText')labels.push(args[0])
      counts[key]=(counts[key]||0)+1
    }
  }})
  for(const h of buildings(game.arena))for(let i=0;i<=h.floors;i++){
    roomPosition(game.hero,h,i)
    labels.length=0
    drawChart(g,{},game,view,null,true)
    assert.ok(labels.includes(areaName(game)))
    assert.equal(labels.includes('↑'),i<h.floors)
    assert.equal(labels.includes('↓'),i>0)
    assert.equal(labels.includes('Exit'),i===0)
    assert.equal(labels.includes('Rooftop'),i===h.floors)
  }
  assert.ok(counts.fillRect>5000)
  assert.equal(counts.drawImage,undefined)
})

test('Third-person sight stays in front of room walls, furnishings and rooftop rails on all buildings',()=>{
  const game=lobby(),a=game.view,follow=followCamera()
  let third=0
  for(const h of buildings(game.arena)){
    for(const [inside,u,v,i] of [[false,0,0,0],[false,0,h.depth*.5-1.45,0],[true,-8.9,3.55,0],[true,-6.7,5.85,h.floors],[true,-7.2,4.15,1]]){
      if(inside&&!canStand(h,i,u,v))continue
      roomPosition(a,h,i,u,v)
      if(!inside){a.inside=false;a.position.set(h.x+u,h.y,h.z+v)}
      for(let angle=0;angle<8;angle++){
        a.yaw=angle*Math.PI/4
        a.pitch=angle%2?-.31:.11
        const anchor=a.position.clone().add(vec(0,eye(a),0))
        const pose=follow.update(game,true,1/60)
        const arm=pose.position.clone().sub(anchor)
        if(pose.third){
          close(spaceRay(game.arena,a,anchor,arm,1),1)
          third++
        }
        const aim=aimPoint(game)
        const dir=aim.clone().sub(pose.position)
        if(dir.lengthSq()>.000001){
          close(spaceRay(game.arena,a,pose.position,dir,1),1,.00001)
          close(dir.normalize().dot(look(pose.yaw,pose.pitch)),1,.00001)
        }
      }
    }
  }
  assert.ok(third>250)
})
test('Upper decks remain clear above covered walkways in every area',()=>{
  let samples=0,covered=0
  for(const id of all){
    const arena=getArena(id)
    for(const h of buildings(arena)){
      const actor={place:h.id,inside:false}
      const tag=id+' '+h.code
      for(let v=1-h.depth*.5;v<=h.depth*.5-1;v+=.5)for(let u=1-h.width*.5;u<=h.width*.5-1;u+=.5){
        if(nearHatch(h,h.x+u,h.z+v,.501))continue
        const p=vec(h.x+u,h.y+1.56,h.z+v)
        const k=arena.indexOf(p.x,p.z)
        for(const d of [vec(1,0,0),vec(0,0,1),vec(-1,0,0),vec(0,0,-1),vec(0,1,0)])close(spaceRay(arena,actor,p,d,.5),.5)
        close(spaceRay(arena,actor,p,vec(0,-1,0)),1.56)
        if(arena.floor[k]&&arena.ceiling[k]){
          const roof=arena.roof[k]*.01,ceiling=arena.ceiling[k]*.01
          assert.ok(roof>=ceiling&&h.y>roof,tag)
          close(arena.wallDistance(p,vec(0,-1,0)),p.y-roof)
          if(roof-ceiling>.01)close(arena.wallDistance(vec(p.x,(roof+ceiling)*.5,p.z),vec(1,0,0)),0)
          const below=vec(p.x,arena.floor[k]*.01+1.56,p.z)
          close(arena.wallDistance(below,vec(0,1,0)),ceiling-below.y)
          covered++
        }
        samples++
      }
    }
  }
  assert.ok(samples>40000&&covered>2500)
})
