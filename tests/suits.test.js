import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,ShaderLib,Texture,Vector3} from 'three'
import {createFrames} from '../src/frames.js'
import {looks,matchLooks,starter} from '../src/wardrobe.js'
import {maps} from '../src/maps.js'

const viewer=new Vector3(0,1.6,0)
const actor=(id=0)=>({
  id,alive:true,speed:0,position:new Vector3(0,0,-.1),yaw:.91,pitch:.064,
  team:id%2,weapon:['rifle','smg','pistol','marksman'][id%4],hit:10,fire:10
})
const piece=(frames,key,id=0)=>frames.group.getObjectByName(key+(id?' '+id:''))
const triangles=frames=>frames.group.children.reduce((total,m)=>total+m.count*m.geometry.index.count/3,0)
const transform=(mesh,i=0)=>{
  const result=new Matrix4()
  assert.ok(mesh.visible&&i<mesh.count,mesh.name)
  mesh.getMatrixAt(i,result)
  return result
}
function linked(mesh){
  const shader={...ShaderLib.standard,uniforms:{}}
  mesh.material.onBeforeCompile(shader)
  return shader
}
function validate(frames){
  for(const mesh of frames.group.children){
    assert.equal(mesh.visible,mesh.count>0,mesh.name)
    const {pulse,outfit}=mesh.geometry.attributes
    assert.ok(mesh.count<=mesh.instanceMatrix.count,mesh.name)
    assert.ok(mesh.count<=pulse.count&&mesh.count<=outfit.count,mesh.name)
    assert.ok(mesh.instanceMatrix.array.subarray(0,mesh.count*16).every(Number.isFinite),mesh.name)
    if(mesh.count){
      assert.equal(mesh.instanceMatrix.updateRanges.at(-1).count,mesh.count*16)
      for(const attr of [pulse,outfit]){
        assert.ok(attr.array.subarray(0,mesh.count*4).every(Number.isFinite),mesh.name)
        assert.equal(attr.updateRanges.at(-1).count,mesh.count*4)
      }
    }
  }
}

test('Every gear variant has indexed geometry, bounded vertex data and a valid surface',()=>{
  const frames=createFrames(100)
  let bytes=0
  for(const m of frames.group.children){
    const g=m.geometry,attrs=Object.values(g.attributes)
    const cost=attrs.reduce((sum,a)=>sum+a.array.byteLength,0)
    bytes+=cost+g.index.array.byteLength+m.instanceMatrix.array.byteLength
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count),m.name)
    assert.equal(g.index.array.length%3,0)
    assert.ok(attrs.length+4<=16,m.name)
    for(const a of attrs)assert.ok(a.array.every(Number.isFinite),m.name)
    if(!m.receiveShadow)continue
    const {normal,position,textile,travel}=g.attributes
    assert.equal(position.count,travel.count,m.name)
    assert.equal(position.count,textile.count,m.name)
    for(let i=0;i<normal.count;i++){
      const length=normal.getX(i)**2+normal.getY(i)**2+normal.getZ(i)**2
      assert.ok(Math.abs(length-1)<.0001,m.name)
    }
  }
  assert.ok(bytes<32*1024*1024)
  for(const part of ['Helmet','Chest','Backpack','Thighs','Shins']){
    const choices=Array.from({length:8},(_,id)=>piece(frames,'Close '+part,id))
    const signatures=choices.map(m=>{
      const {position:p}=m.geometry.attributes
      let sum=0
      for(let i=0;i<p.count;i++)sum+=(i%197+1)*(p.getX(i)+2*p.getY(i)-3*p.getZ(i))
      return sum
    })
    assert.equal(new Set(signatures).size,8,part)
  }
  frames.dispose()
})

test('Fitting all presets swaps exactly the requested gear, portrait and animation channels',()=>{
  const frames=createFrames(1),solo={...actor(),preview:true}
  const aura=piece(frames,'Suit particles')
  const geometry=frames.group.children.map(m=>m.geometry)
  const fx=new Set()
  for(const look of [starter,...looks,starter]){
    frames.update([solo],1,1/60,[look],viewer)
    for(const [name,slot] of [['Helmet','head'],['Chest','body'],['Backpack','pack'],['Thighs','pants'],['Shins','pants']]){
      const mesh=piece(frames,'Close '+name,look[slot])
      assert.equal(mesh.count,slot==='pants'?2:1,name)
      const attr=mesh.geometry.attributes.outfit
      assert.deepEqual([attr.getX(0),attr.getY(0),attr.getZ(0)],[look.dye,look.fx,look.face])
    }
    assert.equal(piece(frames,'Face shield').visible,look.head===3)
    assert.equal(piece(frames,'Tied hair').visible,look.face>=4&&![2,5,6].includes(look.head))
    assert.equal(piece(frames,'Glove 1').count,1)
    assert.equal(piece(frames,'Glove -1').count,1)
    assert.equal(piece(frames,solo.weapon).visible,false)
    assert.equal(frames.muzzle(0),null)
    assert.equal(aura.count,Number(look.fx>0))
    if(look.fx){
      assert.equal(aura.geometry.attributes.outfit.getY(0),look.fx)
      fx.add(look.fx)
    }
    assert.ok(frames.group.children.every((m,i)=>m.geometry===geometry[i]))
    validate(frames)
  }
  assert.equal(fx.size,7)
  frames.dispose()
})

test('First frame, free kit, first person, culling and death leave no costume particles',()=>{
  const frames=createFrames(100),aura=piece(frames,'Suit particles')
  const cast=Array.from({length:100},(_,id)=>actor(id))
  const bright=matchLooks(37,{...starter,face:5,head:3,fx:1}).map((s,i)=>({...s,fx:1+i%7}))
  frames.update(cast,0,0)
  assert.equal(aura.visible,false)
  assert.equal(aura.count,0)
  validate(frames)
  frames.update(cast,.1,.01,bright,viewer)
  assert.equal(aura.count,100)
  validate(frames)
  const solo=Array(100).fill(null)
  solo[99]=cast[99]
  frames.update(solo,.2,.01,bright,viewer)
  assert.equal(aura.count,1)
  assert.equal(aura.geometry.attributes.outfit.getY(0),bright[99].fx)
  assert.ok(frames.muzzle(99))
  assert.equal(frames.muzzle(0),null)
  frames.update([],1,.01,bright,viewer)
  assert.equal(frames.muzzle(99),null)
  assert.ok(frames.group.children.every(m=>!m.visible&&!m.count))
  frames.update(solo,1.1,.01,bright,viewer)
  assert.equal(aura.count,1)
  const quiet=Array(100).fill(starter)
  frames.update(solo,1.2,.01,quiet,viewer)
  assert.equal(aura.count,0)
  for(const mesh of frames.group.children)if(mesh.visible&&mesh.receiveShadow){
    const outfit=mesh.geometry.attributes.outfit
    for(let j=0;j<mesh.count;j++)assert.equal(outfit.getY(j),0)
  }
  frames.update(cast,2,.01,bright,viewer)
  for(const bot of cast){bot.alive=false;bot.death=.04}
  frames.update(cast,2.04,.01,bright,viewer)
  assert.equal(aura.visible,false)
  assert.equal(aura.count,0)
  assert.ok(piece(frames,'Close Pelvis').visible)
  for(const bot of cast)bot.death=1.4
  frames.update(cast,3.4,.01,bright,viewer)
  assert.ok(frames.group.children.every(m=>!m.visible&&!m.count))
  validate(frames)
  frames.dispose()
})

test('Distance changes retain an outfit without flickering between adjacent detail levels',()=>{
  const frames=createFrames(100)
  const cast=Array.from({length:100},(_,i)=>actor(i))
  const set=matchLooks(254)
  const eye=new Vector3()
  for(const [z,prefix,budget] of [[3,'Close ',6200000],[13,'Close ',6200000],[17,'',1450000],[13,'',1450000],[42,'Distant ',310000],[34,'Distant ',310000],[27,'',1450000],[4,'Close ',6200000]]){
    eye.z=z
    frames.update(cast,1,1/120,set,eye)
    assert.equal(piece(frames,prefix+'Pelvis').count,100)
    assert.ok(triangles(frames)<budget)
    assert.equal(piece(frames,'Suit particles').count,prefix==='Distant '?0:set.filter(s=>s.fx).length)
    const outfit=piece(frames,prefix+'Pelvis').geometry.attributes.outfit
    for(let i=0;i<cast.length;i++){
      assert.equal(outfit.getX(i),set[i].dye)
      assert.equal(outfit.getZ(i),set[i].face)
    }
    validate(frames)
  }
  frames.dispose()
})

test('Shoulder and elbow surfaces remain joined while aiming, walking, reloading and swapping stances',()=>{
  const frames=createFrames(1),a=actor()
  const anchor=new Vector3(),joint=new Vector3()
  for(let index=0;index<8;index++){
    const look={...starter,face:index,head:index,body:index,pack:index,pants:index,fx:index}
    a.weapon=actor(index).weapon
    for(let i=0;i<63;i++){
      const tick=i/62
      a.preview=i<5
      a.pitch=Math.sin(tick*13)
      a.yaw=tick*3.14
      a.ads=i%7===1?1:0
      a.reload=i<15?0:(i-15)/47
      a.crouch=.5+.5*Math.cos(tick*17)
      a.speed=i<5?0:6.78
      a.moveX=Math.cos(tick*6.28)
      a.moveZ=Math.sin(tick*6.28)
      frames.update([a],tick,.016,[look],viewer)
      for(let side=0;side<2;side++){
        const upper=transform(piece(frames,'Close Upper arms',index),side)
        const lower=transform(piece(frames,'Close Forearms'),side)
        anchor.set(0,-.314,0).applyMatrix4(upper)
        joint.setFromMatrixPosition(lower)
        assert.ok(anchor.distanceTo(joint)<1e-5)
        assert.ok(upper.determinant()>.5&&lower.determinant()>.5)
      }
      validate(frames)
    }
  }
  frames.dispose()
})

test('Game and store share immutable surfaces while retaining independent instance and shader state',()=>{
  const game=createFrames(100),shop=createFrames(1),hero=actor()
  const a=piece(game,'Close Helmet'),b=piece(shop,'Close Helmet')
  const ga=linked(a),gb=linked(b)
  assert.equal(ga.uniforms.outfitMapsReady.value,false)
  assert.equal(a.geometry.attributes.position,b.geometry.attributes.position)
  assert.notEqual(a.geometry.attributes.outfit,b.geometry.attributes.outfit)
  assert.notEqual(a.geometry.attributes.pulse,b.geometry.attributes.pulse)
  assert.notEqual(ga.uniforms.suitTime,gb.uniforms.suitTime)
  assert.equal(ga.uniforms.suitTime,piece(game,'Suit particles').material.uniforms.suitTime)
  const faces=maps.faces=new Texture(),fabric=maps.fabric=new Texture()
  try{
    game.update([hero],13,0,[starter],viewer)
    shop.update([{...hero,preview:true}],.4,0,[{...starter,dye:8,face:4,fx:7}],viewer)
    assert.equal(ga.uniforms.suitTime.value,13)
    assert.equal(gb.uniforms.suitTime.value,.4)
    assert.equal(ga.uniforms.outfitMapsReady.value,true)
    assert.equal(ga.uniforms.facesMap.value,faces)
    assert.equal(gb.uniforms.clothMap.value,fabric)
    assert.equal(a.geometry.attributes.outfit.getZ(0),0)
    assert.equal(b.geometry.attributes.outfit.getZ(0),4)
    for(const [id,p] of ga.uniforms.landmarks.value.entries()){
      assert.equal(Math.floor(p.x*4/1774),id%4)
      assert.equal(Math.floor(p.y*2/887),id>>2)
    }
    shop.dispose()
    game.update([hero],14,.01,[starter],viewer)
    validate(game)
    assert.ok(a.visible)
  }finally{
    game.dispose()
    delete maps.faces
    delete maps.fabric
    faces.dispose()
    fabric.dispose()
  }
})
