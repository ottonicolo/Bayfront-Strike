import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {createGame,rules} from '../src/battle.js'
import {skipDrop} from '../src/drop.js'
import {arenas,slabTime} from '../src/arena.js'
import {body,eye,look,trace} from '../src/ordnance.js'
import {createFrames} from '../src/frames.js'
import {aimPoint,followCamera} from '../src/perspective.js'

const close=(x,y,tolerance=1e-8)=>assert.ok(Math.abs(x-y)<tolerance,String(x)+' differs from '+y)
const pupil=a=>a.position.clone().add(new Vector3(0,eye(a),0))
const block=(x0,x1,z0,z1,y1=4)=>({x0,x1,y0:0,y1,z0,z1})

function scene(...blocks){
  const arena={width:32,depth:46,blocks,wallDistance(p,d,limit=138){
    let time=d.y<0?Math.min(limit,-p.y/d.y):limit
    for(const b of blocks)time=Math.min(time,slabTime(p.x,p.y,p.z,d.x,d.y,d.z,b))
    return time
  }}
  const view=body(0,0,'You')
  return {arena,view,actors:[view]}
}

function aligned(game,pose){
  const target=aimPoint(game)
  const delta=target.clone().sub(pose.position)
  close(game.arena.wallDistance(pose.position,delta,1),1,.0000002)
  if(delta.lengthSq()===0){
    assert.ok(!pose.third)
    close(pose.position.distanceTo(pupil(game.view)),0)
  }else close(delta.normalize().dot(look(pose.yaw,pose.pitch)),1)
  assert.ok(Math.abs(target.x)<=game.arena.width+.0001&&Math.abs(target.z)<=game.arena.depth+.0001)
}

function lens(pose,aspect=16/9,fov=72,scale=1){
  const cam=new PerspectiveCamera(fov,aspect,.065/scale,2200)
  cam.position.copy(pose.position)
  cam.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ')
  cam.updateMatrixWorld()
  return cam
}

test('A shoulder view frames the head, shoulders and backpack to the left of a clear reticle',()=>{
  const game=scene(),rig=followCamera()
  for(const aspect of [16/9,4/3,9/16])for(const fov of [58,72,94]){
    const pose=rig.update(game,true,0,aspect,fov)
    assert.ok(pose.third)
    const camera=lens(pose,aspect,fov)
    aligned(game,pose)
    const head=new Vector3(0,1.82,0).project(camera)
    assert.ok(head.x<-.15&&head.x>-.84)
    for(const x of [-.326,.326]){
      const shoulder=new Vector3(x,1.315,0).project(camera)
      assert.ok(shoulder.x<-.02&&shoulder.x>-1.05)
    }
    if(aspect===16/9&&fov===72){
      const coverage=(1+head.y)*.5
      assert.ok(coverage>.55&&coverage<.66)
      assert.ok(new Vector3(0,1.12,.37).project(camera).y>-.92)
      assert.ok(new Vector3(0,.74,0).project(camera).y>-1)
    }
  }
})

test('First person and zoom preserve the eye ray through recoil, crouch and death',()=>{
  const game=scene(),a=game.view,rig=followCamera()
  a.crouch=.76;a.punch=.034;a.sway=-.012;a.yaw=1.37;a.pitch=.122
  const first=rig.update(game,false)
  close(first.position.distanceTo(pupil(a)),0)
  close(first.yaw,a.yaw+a.sway);close(first.pitch,a.pitch+a.punch)
  assert.equal(first.third,false)
  let previous=Infinity
  for(let i=0;i<=30;i++){
    a.ads=i/30
    const pose=rig.update(game,true,1/120)
    const distance=pose.position.distanceTo(pupil(a))
    assert.ok(distance<=previous)
    aligned(game,pose)
    previous=distance
    if(i===0)assert.ok(pose.third)
    if(i>23)assert.ok(!pose.third&&distance<1e-9)
  }
  a.ads=0;a.alive=false;a.death=.75
  const death=rig.update(game,true)
  assert.equal(death.third,false)
  close(death.position.y,eye(a)*.46);close(death.roll,-.16)
})

test('A front wall wins over a player behind it, even when the shoulder could see around it',()=>{
  const game=scene(block(-1,.086,-2,-1.7))
  const enemy=body(1,1,'Target')
  enemy.position.set(0,0,-9)
  game.actors.push(enemy)
  const rig=followCamera()
  close(aimPoint(game).z,-1.7)
  aligned(game,rig.update(game,true))
  const clear=scene()
  clear.actors.push(enemy)
  close(aimPoint(clear).z,-9+.237)
  aligned(clear,rig.update(clear,true))
  const side=scene(block(.252,1.4,-3,-2))
  side.actors.push(enemy)
  const pose=rig.update(side,true)
  close(aimPoint(side).z,-9+.237)
  assert.ok(pose.position.x<.5)
  aligned(side,pose)
})

test('Backing into a wall retracts the camera immediately and releases it smoothly at each frame rate',()=>{
  const final=[]
  for(const rate of [30,60,120,240]){
    const game=scene(block(-3,3,.51,2.5)),a=game.view,rig=followCamera()
    a.position.z=-1.94
    assert.ok(rig.update(game,true,1/rate).third)
    a.position.z=0
    const closeUp=rig.update(game,true,1/rate)
    assert.equal(closeUp.third,false)
    close(closeUp.position.distanceTo(pupil(a)),0)
    a.position.z=-1.94
    let front=0
    for(let i=1;i<=rate/2;i++){
      const pose=rig.update(game,true,1/rate)
      const distance=pose.position.distanceTo(pupil(a))
      assert.ok(distance>=front&&distance-front<=19/rate)
      front=distance
      aligned(game,pose)
      if(i===rate/2)assert.ok(pose.third)
    }
    final.push(front)
  }
  for(const distance of final)close(distance,final[0])
})

test('Map marks stop at the boundaries or the first solid beyond the weapon range',()=>{
  const game=scene()
  game.view.position.z=-45
  game.view.pitch=-.02
  close(aimPoint(game).z,-46)
  game.view.position.z=0
  game.view.pitch=.41
  close(aimPoint(game).z,-46)
  game.view.pitch=0
  game.arena.depth=216
  close(aimPoint(game).z,-216)
  game.arena.blocks.push(block(-4,4,-180,-173))
  close(aimPoint(game).z,-173)
})

test('Both opening sides of every team arena allow a third-person camera',()=>{
  const rig=followCamera()
  for(const arena of arenas){
    const game=createGame({arena,mode:'coop'},81)
    for(let i=0;i<2;i++){
      if(i){game.round=rules.relay.half;game.roundStart()}
      for(const [aspect,fov] of [[16/9,72],[.46,58],[4/3,94]]){
        rig.reset()
        const pose=rig.update(game,true,0,aspect,fov)
        assert.ok(pose.third)
        aligned(game,pose)
      }
      game.hero.alive=false
      game.spectate()
      assert.notEqual(game.view,game.hero)
      aligned(game,rig.update(game,true))
    }
  }
})

test('A camera toggle holds third person at campus spawns next to walls and diagonals',()=>{
  const rig=followCamera()
  for(const seed of [192,698,125,134,418,613,814,1087]){
    const game=createGame({arena:'canopy',mode:'royale'},seed)
    skipDrop(game)
    for(const [aspect,fov] of [[16/9,72],[16/10,72],[4/3,72],[9/16,58],[.46,72]]){
      assert.equal(rig.update(game,false,0,aspect,fov).third,false)
      for(let frame=0;frame<24;frame++){
        const pose=rig.update(game,true,1/120,aspect,fov)
        assert.ok(pose.third,[seed,aspect,fov,frame].join(' · '))
        aligned(game,pose)
      }
    }
  }
})

test('Shoulder travel, near-plane corners and reticle stay clear of campus floors, walls and ceilings',()=>{
  let seed=3871
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const rig=followCamera(),corner=new Vector3()
  for(const name of [...arenas,'campus']){
    const game=createGame(name==='campus'?{mode:'royale'}:{mode:'coop',arena:name},217)
    skipDrop(game)
    const {arena,hero:a}=game
    let visible=0
    for(let i=0;i<760;i++){
      const node=arena.nodes[Math.floor(rnd()*arena.nodes.length)]
      a.position.set(node.x,arena.elevation(node.x,node.z)+(i%6===0?.73:0),node.z)
      a.yaw=(rnd()-.5)*Math.PI*26
      a.pitch=(rnd()-.5)*2.96
      a.crouch=i%3===0?1:0
      a.punch=.05*rnd()
      const aspect=[16/9,4/3,18/9,9/16][i%4],fov=[58,72,94][i%3]
      const pose=rig.update(game,true,1/120,aspect,fov)
      assert.ok(Number.isFinite(pose.yaw+pose.pitch+pose.roll))
      aligned(game,pose)
      const origin=pupil(a),toCamera=pose.position.clone().sub(origin)
      close(arena.wallDistance(origin,toCamera,1),1)
      if(!pose.third)continue
      visible++
      const hit=trace(arena,game.actors,a,origin,look(a.yaw+a.sway,a.pitch+a.punch))
      if(hit.target)close(hit.point.distanceTo(aimPoint(game)),0)
      const camera=lens(pose,aspect,fov,arena.scale)
      for(const x of [-1,1])for(const y of [-1,1]){
        corner.set(x,y,-1).unproject(camera)
        assert.ok(Math.abs(corner.x)<arena.width&&Math.abs(corner.z)<arena.depth)
        assert.ok(corner.y>arena.elevation(corner.x,corner.z))
        const k=arena.indexOf(corner.x,corner.z)
        assert.ok(corner.y>(arena.floor[k]||arena.wall[k])*.01)
        if(arena.floor[k]&&arena.ceiling[k])assert.ok(corner.y<arena.ceiling[k]*.01||arena.roof[k]&&corner.y>arena.roof[k]*.01)
      }
    }
    assert.ok(visible>340)
  }
})

test('Looking across a narrow opening keeps the shoulder camera visible without seeing through a wall',()=>{
  const game=scene(block(.258,1.5,-3.5,-2)),rig=followCamera()
  let high=0
  for(let i=0;i<900;i++){
    game.view.yaw=.21*Math.sin(i*.02)
    const pose=rig.update(game,true,1/120)
    assert.ok(pose.third)
    high=Math.max(high,pose.position.y)
    aligned(game,pose)
  }
  assert.ok(high>1.98)
})

test('Turning past a corner keeps the avatar visible as the camera clears the edge',()=>{
  for(const [arena,i,start,end] of [['canopy',4,84,130],['canopy',4,490,540],['switchyard',16,295,337],['highrise',3,78,110]]){
    const game=createGame({arena,mode:'campaign'},29),a=game.hero,rig=followCamera()
    const nodes=game.arena.nodes,p=nodes[Math.floor((i+.5)/35*nodes.length)]
    a.position.set(p.x,game.arena.elevation(p.x,p.z),p.z)
    a.pitch=Math.sin(5.16*i)*.16
    for(let j=start;j<=end;j++){
      a.yaw=j*Math.PI/360
      const pose=rig.update(game,true,1/120)
      aligned(game,pose)
      assert.ok(pose.third,arena+' · '+j)
    }
  }
})

test('Detailed bodies and weapons stay clear of the center ray when looking up or down',()=>{
  const game=scene(),a=game.view,rig=followCamera(),models=createFrames(1)
  const beam=new Raycaster(),hits=[],style={}
  let frames=0
  for(let i=0;i<8;i++)for(const weapon of ['rifle','marksman','smg','pistol']){
    style.head=style.body=style.face=style.pack=style.pants=i
    a.weapon=weapon
    for(const crouch of [0,1])for(const pitch of [-1.47,-1.12,-.92,-.79,-.64,-.28,0,.3,.68,1.08,1.36,1.48]){
      rig.reset()
      a.crouch=crouch;a.pitch=pitch
      const pose=rig.update(game,true,1/120)
      aligned(game,pose)
      if(Math.abs(pitch)>1.43)assert.equal(pose.third,false)
      if(!pose.third)continue
      models.update([a],frames++/120,1/120,[style],pose.position)
      models.group.updateMatrixWorld(true)
      beam.set(pose.position,look(pose.yaw,pose.pitch))
      beam.far=aimPoint(game).distanceTo(pose.position)
      hits.length=0
      for(const mesh of models.group.children){
        if(!mesh.visible||!mesh.count||!mesh.receiveShadow)continue
        mesh.computeBoundingSphere()
        mesh.raycast(beam,hits)
      }
      assert.ok(!hits.length,weapon+' · '+pitch+' · '+hits[0]?.object.name)
    }
  }
  assert.ok(frames>300)
})
