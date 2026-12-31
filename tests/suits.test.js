import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Mesh,MeshBasicMaterial,Raycaster,ShaderLib,Texture,Vector3} from 'three'
import {createFrames} from '../src/frames.js'
import {looks,matchLooks,starter} from '../src/wardrobe.js'
import {isAnimal,humans,species} from '../src/species.js'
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
    if(g.attributes.groom){
      for(const attr of ['uv','views','layers','groom'])assert.equal(position.count,g.attributes[attr].count,m.name)
    }else{
      assert.equal(position.count,travel.count,m.name)
      assert.equal(position.count,textile.count,m.name)
    }
    for(let i=0;i<normal.count;i++){
      const length=normal.getX(i)**2+normal.getY(i)**2+normal.getZ(i)**2
      assert.ok(Math.abs(length-1)<.0001,m.name)
    }
  }
  assert.ok(bytes<50*1024*1024,String(bytes))
  for(const part of ['Helmet','Chest','Backpack','Thighs','Shins','Jacket','Satchel','Joggers','Knees']){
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

test('Human temple coordinates stay outside the eyes and animal surfaces bypass the human atlas',()=>{
  const f=createFrames(1)
  try{
    for(const tier of ['Close ',''])for(let hat=0;hat<8;hat++){
      const {position:p,textile:t}=piece(f,tier+'Helmet',hat).geometry.attributes
      const sides=new Set()
      for(let i=0;i<t.count;i++){
        if(t.getZ(i)!==7||t.getW(i)<.5||Math.abs(t.getY(i))>12)continue
        const x=p.getX(i)*1000,u=t.getX(i)
        assert.equal(Math.sign(u),Math.sign(x))
        assert.ok(Math.abs(u)<63)
        if(Math.abs(x)<43)assert.ok(Math.abs(u-x)<1.8)
        if(Math.abs(x)>67){
          assert.ok(Math.abs(u)>59)
          sides.add(Math.sign(x))
        }
      }
      assert.equal(sides.size,2)
    }
    for(const {name,geometry} of f.group.children){
      if(!/Animal |Jacket|Scarf|Joggers|sleeve|Satchel|Belt|Tail|Knees|Trainers|paw/i.test(name))continue
      const t=geometry.attributes.textile
      if(geometry.attributes.groom){
        assert.ok(geometry.attributes.uv&&geometry.attributes.views,name)
        assert.equal(t,undefined)
        continue
      }
      for(let i=0;i<t.count;i++)assert.notEqual(t.getZ(i),7,name)
    }
  }finally{f.dispose()}
})

test('Fitting all presets swaps exactly the requested gear, portrait and animation channels',()=>{
  const frames=createFrames(1),solo={...actor(),preview:true}
  const aura=piece(frames,'Suit particles')
  const geometry=frames.group.children.map(m=>m.geometry)
  const fx=new Set()
  const pets=looks.map((look,i)=>({...look,face:humans+i%species.length}))
  for(const look of [starter,...looks,...pets,starter]){
    frames.update([solo],1,1/60,[look],viewer)
    const pet=isAnimal(look.face)
    const clothing=pet?[]:[['Helmet','head'],['Chest','body'],['Backpack','pack'],['Thighs','pants'],['Shins','pants']]
    for(const [name,slot] of clothing){
      const mesh=piece(frames,'Close '+name,look[slot])
      assert.equal(mesh.count,slot==='pants'?2:1,name)
      const attr=mesh.geometry.attributes.outfit
      assert.deepEqual([attr.getX(0),attr.getY(0),attr.getZ(0)],[look.dye,look.fx,look.face])
    }
    const speciesId=look.face-humans
    if(pet){
      assert.equal(piece(frames,'Close Animal hat',look.head).count,Number(look.head>0))
      assert.equal(piece(frames,'Close Jacket',look.body?11+look.body:speciesId).count,1)
      assert.equal(piece(frames,'Close Scarf',speciesId).count,1)
      assert.equal(piece(frames,'Close Satchel',look.pack).count,Number(look.pack>0||[2,6].includes(speciesId)))
      for(const part of ['Joggers','Knees','Trainers','Puff sleeve','Cuff sleeve']){
        const meshes=frames.group.children.filter(m=>m.visible&&m.name.startsWith('Close '+part))
        assert.equal(meshes.length,1,part)
        assert.equal(meshes[0].count,2,part)
      }
      for(const m of frames.group.children)if(m.visible&&m.receiveShadow){
        assert.ok(!/Helmet|Chest|Backpack|Thighs|Shins|Wind hair|Boots/.test(m.name),m.name)
        const attr=m.geometry.attributes.outfit
        assert.deepEqual([attr.getX(0),attr.getY(0),attr.getZ(0)],[look.dye,look.fx,look.face])
      }
    }
    assert.equal(piece(frames,'Close Wind hair',2*(look.face&3)+Number(look.face>=4)).count,Number(!pet&&look.head===0))
    assert.equal(piece(frames,'Face shield').visible,!pet&&look.head===3)
    assert.equal(piece(frames,'Tied hair').visible,!pet&&look.face>=4&&![2,5,6].includes(look.head))
    assert.equal(piece(frames,'Peace sign').count,Number(look.face===9))
    for(const side of [-1,1]){
      const fist=look.face===10||look.face===15||look.face===17&&side===1
      const peace=look.face===9&&side===-1
      const bare=look.face===11||look.face===19
      assert.equal(piece(frames,'Glove '+side).count,Number(!pet))
      assert.equal(piece(frames,'Bare paw '+side).count,Number(bare))
      assert.equal(piece(frames,'Paw '+side).count,Number(pet&&!fist&&!peace&&!bare))
      assert.equal(piece(frames,'Raised fist '+side).count,Number(fist))
    }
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
    const human=set.filter(s=>!isAnimal(s.face))
    assert.equal(piece(frames,prefix+'Pelvis').count,human.length)
    const belts=frames.group.children.filter(m=>m.visible&&m.name.startsWith(prefix+'Belt'))
    assert.equal(belts.reduce((t,m)=>t+m.count,0),set.length-human.length)
    assert.ok(triangles(frames)<budget)
    assert.equal(piece(frames,'Suit particles').count,prefix==='Distant '?0:set.filter(s=>s.fx).length)
    const outfit=piece(frames,prefix+'Pelvis').geometry.attributes.outfit
    for(let i=0;i<human.length;i++){
      assert.equal(outfit.getX(i),human[i].dye)
      assert.equal(outfit.getZ(i),human[i].face)
    }
    const pets=[]
    for(const belt of belts)for(let i=0;i<belt.count;i++){
      const attrs=belt.geometry.attributes.outfit
      pets.push([attrs.getX(i),attrs.getY(i),attrs.getZ(i)])
    }
    assert.deepEqual(pets.sort(),set.filter(s=>isAnimal(s.face)).map(s=>[s.dye,s.fx,s.face]).sort())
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

test('Animal clothing stays independent by slot and every species keeps its own face and outline',()=>{
  const f=createFrames(1),a={...actor(),preview:true}
  const parts=pattern=>f.group.children.filter(m=>m.visible&&pattern.test(m.name)).map(m=>m.name).join(',')
  const profiles=new Set(),roles=new Set()
  try{
    for(const [id,name] of species.entries()){
      const face=humans+id,look={...starter,face}
      f.update([a],.425,1/60,[look],viewer)
      const subject=parts(/^Close Animal (?!hat)/)
      const outline=parts(/^Close (?:Scarf|Tail)/)
      assert.ok(subject.includes(name.replace('-',' ')))
      assert.equal(parts(/^Close Animal hat/),'')
      assert.equal(parts(/^Close Tail/)!=='',name!=='koala')
      profiles.add(outline)
      for(const [slot,pattern] of [['body',/^Close (?:Jacket|Puff sleeve|Cuff sleeve)/],['pants',/^Close (?:Joggers|Trainers|Knees)/],['pack',/^Close Satchel/]]){
        const variants=new Set()
        for(let k=0;k<8;k++){
          f.update([a],.425,1/60,[{...look,[slot]:k}],viewer)
          assert.equal(parts(/^Close Animal (?!hat)/),subject)
          assert.equal(parts(/^Close (?:Scarf|Tail)/),outline)
          variants.add(parts(pattern))
        }
        assert.equal(variants.size,8,name+' '+slot)
      }
    }
    for(const m of f.group.children){
      if(!/^Close (?:Tail|Scarf|Jacket|Puff sleeve|Cuff sleeve|Joggers|Trainers|Knees|Satchel|Belt)|^(?:Paw|Bare paw)/.test(m.name))continue
      const cloth=m.geometry.attributes.textile
      const weights=[]
      for(let j=0;j<cloth.count;j++){
        const role=cloth.getZ(j)
        assert.ok(role===0||Number.isInteger(role)&&role>=17&&role<=32,m.name)
        if(role)roles.add(role)
        if(role===28||role===29)weights.push(cloth.getX(j))
      }
      if(m.name.startsWith('Close Tail')||weights.length){
        assert.equal(Math.min(...weights),0,m.name)
        assert.equal(Math.max(...weights),1,m.name)
        assert.ok(weights.some(w=>w>.05&&w<.95),m.name)
      }
    }
    assert.equal(profiles.size,species.length)
    assert.equal(roles.size,16)
  }finally{f.dispose()}
})

test('Padded sleeves and trouser knees follow all joints during posing, parachuting, weapon changes and crouch running',()=>{
  const f=createFrames(1),a={...actor(),position:new Vector3(),grounded:true,draw:1}
  const anchor=new Vector3(),joint=new Vector3()
  const active=part=>f.group.children.find(m=>m.visible&&m.name.startsWith('Close '+part))
  function link(parent,child,span,side){
    const start=transform(active(parent),side),end=transform(active(child),side)
    anchor.set(0,-span,0).applyMatrix4(start)
    joint.setFromMatrixPosition(end)
    assert.ok(anchor.distanceTo(joint)<1e-5,parent)
    assert.ok(start.determinant()>.4&&end.determinant()>.4,child)
  }
  function low(m,side){
    const model=transform(m,side),vertices=m.geometry.attributes.position
    let y=Infinity
    for(let k=0;k<vertices.count;k++){
      anchor.fromBufferAttribute(vertices,k).applyMatrix4(model)
      y=Math.min(y,anchor.y)
    }
    return y
  }
  try{
    for(let id=0;id<species.length;id++)for(let k=0;k<48;k++){
      if(!k)f.update([],0,0)
      const time=k*.16,flight=k>=4&&k<13,walk=k>=18
      a.preview=k<4
      a.grounded=!flight
      a.drop=flight?{stage:k<6?'plane':k<9?'fall':'chute',elapsed:(k-4)*.107}:null
      a.pitch=Math.sin(.677*k)
      a.yaw=k*.43
      a.weapon=actor(k).weapon
      a.crouch=k<19?0:k>32?1:.5+.5*Math.sin(k)
      a.speed=walk?7.1:0
      a.moveX=Math.cos(3.14*time)
      a.moveZ=Math.sin(3.14*time)
      a.reload=k%21/20
      a.ads=k%11/10
      const style={...starter,face:humans+id,body:k%8,pants:(k+id)%8,pack:k%8}
      f.update([a],time,1/60,[style],viewer)
      assert.equal(!!f.muzzle(0),!a.preview&&!flight)
      for(const side of [0,1]){
        link('Puff sleeve','Cuff sleeve',.292,side)
        link('Joggers','Knees',.333,side)
        link('Knees','Trainers',.327,side)
        if(!flight){
          const sole=low(active('Trainers'),side)
          if(!walk)assert.ok(Math.abs(sole)<1e-5,species[id]+' '+k+' '+sole)
          assert.ok(sole>=-.0001)
          for(const name of ['Knees','Joggers'])assert.ok(low(active(name),side)>=-.0001,name)
        }
      }
      if(!flight&&active('Tail'))assert.ok(low(active('Tail'),0)>=-.0001)
    }
  }finally{f.dispose()}
})


test('Animal wrists turn with the hand pose and overlap the sleeve around the full joint',()=>{
  const f=createFrames(1),a={...actor(),preview:true}
  const fore=new Vector3(),finger=new Vector3(),joint=new Vector3(),center=new Vector3()
  const ray=new Raycaster(),material=new MeshBasicMaterial()
  try{
    for(const slot of f.group.children){
      const cuff=/^(?:Close )?Cuff sleeve/.test(slot.name)
      if(!cuff&&!/^(?:Paw |Bare paw |Raised fist |Peace sign)/.test(slot.name))continue
      const surface=new Mesh(slot.geometry,material)
      for(const dy of [-.015,0,.015])for(let j=0;j<12;j++){
        fore.set(Math.sin(j*Math.PI/6),0,Math.cos(j*Math.PI/6))
        center.set(0,(cuff?-.285:0)+dy,0)
        ray.set(joint.copy(center).addScaledVector(fore,.25),fore.negate())
        const hit=ray.intersectObject(surface,false)[0]
        assert.ok(hit&&hit.distance<(cuff?.187:.197),slot.name)
      }
    }
    for(let id=0;id<species.length;id++)for(let frame=0;frame<48;frame++){
      const look={...starter,face:id+humans,head:frame%8,body:(frame+id)%8}
      f.update([a],frame*.294,1/60,[look],viewer)
      const visible=f.group.children.filter(m=>m.visible)
      const sleeve=visible.find(m=>m.name.startsWith('Close Cuff sleeve'))
      for(const side of [0,1]){
        const key=side?' 1':' -1'
        const paw=visible.find(m=>/^(?:Paw |Bare paw |Raised fist )/.test(m.name)&&m.name.endsWith(key)||!side&&m.name==='Peace sign')
        const elbow=transform(sleeve,side),hand=transform(paw)
        joint.set(0,-.285,0).applyMatrix4(elbow)
        center.setFromMatrixPosition(hand)
        assert.ok(center.distanceTo(joint)<1e-5,species[id])
        fore.set(0,-1,0).transformDirection(elbow)
        finger.set(0,-1,0).transformDirection(hand)
        const limit=id===0?.735:id===2?.327:id===6&&!side?1.068:.622
        assert.ok(fore.angleTo(finger)<limit,species[id]+' '+key)
      }
    }
  }finally{material.dispose();f.dispose()}
})

test('Chest sash and rounded toe caps stay continuous at both visible detail levels',()=>{
  const f=createFrames(1),material=new MeshBasicMaterial(),ray=new Raycaster()
  const point=new Vector3(),direction=new Vector3(0,0,1)
  function sample(mesh,x,y){
    ray.set(point.set(x,y,-.5),direction)
    const hit=ray.intersectObject(mesh,false)[0]
    assert.ok(hit,mesh.name)
    return {role:mesh.geometry.attributes.textile.getZ(hit.face.a),z:hit.point.z}
  }
  try{
    for(const prefix of ['Close ','']){
      const jacket=new Mesh(piece(f,prefix+'Jacket',1).geometry,material)
      for(let j=0;j<=36;j++){
        const y=.16+j*.006
        for(const dx of [-.031,0,.031])assert.equal(sample(jacket,.232-.84*y+dx,y).role,19,prefix+'sash '+j)
      }
      for(const id of [0,1,3,4]){
        const shoe=new Mesh(piece(f,prefix+'Trainers',id).geometry,material)
        for(let j=0;j<=7;j++){
          const y=-.065+j*.004
          const left=sample(shoe,-.055,y),right=sample(shoe,.055,y),tip=sample(shoe,0,y)
          for(const hit of [left,tip,right])assert.equal(hit.role,id===0?22:id===3?32:19)
          assert.ok(tip.z+.009<Math.min(left.z,right.z))
          assert.ok(Math.abs(left.z-right.z)<.004)
        }
      }
    }
  }finally{material.dispose();f.dispose()}
})
