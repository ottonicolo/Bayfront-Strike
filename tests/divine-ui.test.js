import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createProfile} from '../src/profile.js'
import {firstVisit,remember,rearm} from '../src/intro.js'
import {divinePractice,trainingTick,divineActions} from '../src/divine-lesson.js'
import {divinities,maxHealth} from '../src/divinity.js'
import {forFace,looks} from '../src/wardrobe.js'
import {lobbyLink,promotionalURL,languages} from '../src/lobby-menu.js'
import {spellCue} from '../src/spell-cue.js'
import {followCamera,aimPoint} from '../src/perspective.js'

test('The veteran preference and all three new player lessons have independent completion and replay state',t=>{
  const flags=new Map()
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>flags.get(k),setItem:(k,v)=>flags.set(k,v),removeItem:k=>flags.delete(k)
  }})
  t.after(()=>original?Object.defineProperty(globalThis,'localStorage',original):delete globalThis.localStorage)
  const all=['',...divinities]
  for(const id of all){
    assert.ok(firstVisit(id))
    remember(id)
    assert.equal(firstVisit(id),false)
  }
  assert.equal(flags.size,4)
  for(const id of all){
    rearm(id)
    assert.equal(flags.size,3)
    for(const other of all)assert.equal(firstVisit(other),other===id)
    remember(id)
  }
  for(const key of ['getItem','setItem','removeItem'])globalThis.localStorage[key]=()=>{throw Error()}
  for(const id of all){
    rearm(id)
    assert.equal(firstVisit(id),true)
    remember(id)
    assert.equal(firstVisit(id),false)
  }
})

test('Every language and promotional share link preserves the name and rejects invalid ones',()=>{
  const base='https://ottonicolo.github.io/PolyU-Battleground/'
  for(const lang of languages)for(const divinity of divinities){
    const url=promotionalURL(base+'?god='+divinity,lang)
    const patch=lobbyLink(new URL(url).searchParams)
    assert.equal(patch.divinity,divinity)
    assert.equal(patch.lang??'en',lang)
    assert.equal(new URL(url).searchParams.get('god'),divinity)
  }
  for(const bad of ['','other','gpt','__proto__','null','Gemini ','GPT2']){
    assert.deepEqual(lobbyLink(new URLSearchParams({god:bad})),{})
    assert.equal(promotionalURL(base+'?god='+encodeURIComponent(bad),'en'),base)
  }
})

test('A fixed character leaves both outfits, credits, unlocked items and view settings intact',()=>{
  const p=createProfile()
  const face=p.locker.worn.face
  assert.ok(p.dress({...looks[12],face}))
  assert.ok(p.dress(forFace(p.locker,4)))
  p.viewpoint(true)
  const locker=structuredClone(p.locker)
  const start=structuredClone(p.options)
  for(const divinity of divinities){
    p.configure({divinity})
    assert.equal(p.options.divinity,divinity)
    p.configure({divinity:'unknown'})
    assert.equal(p.options.divinity,divinity)
    assert.deepEqual(p.locker,locker)
  }
  p.configure({divinity:''})
  assert.deepEqual(p.locker,locker)
  assert.deepEqual(p.options,start)
})

test('Each lesson uses live casting and movement, without advancing a round',()=>{
  assert.throws(()=>divinePractice('unknown'))
  assert.equal(new Set(divinities.map(id=>divineActions[id].join(','))).size,3)
  for(const id of divinities){
    const game=divinePractice(id)
    const a=game.hero,y=a.position.y
    assert.equal(a.hp,maxHealth(a))
    assert.ok(a.alive)
    assert.equal(game.drain().length,0)
    for(let i=0;i<240;i++)trainingTick(game)
    const then=a.position.clone()
    assert.ok(Math.abs(then.y-y)<.03)
    const rise=()=>{
      for(let i=0;i<86;i++)trainingTick(game,{jump:i===0||i===12,ascend:i>12})
      assert.ok(a.flying)
      assert.ok(a.position.y>y+6)
    }
    if(id==='Claude'){
      rise()
      a.pitch=Math.atan2(y+.01-a.position.y-1.59,a.position.z+5)
    }
    for(let i=0;i<144;i++)trainingTick(game,{fire:true,trigger:i===0})
    assert.equal(a.damage,id==='GPT'?100:300)
    assert.equal(a.kills,id==='GPT'?1:3)
    assert.equal(game.phase,'live')
    assert.equal(a.hp,2000)
    if(id!=='Claude')rise()
    for(let i=0;i<250;i++)trainingTick(game,{jump:i===0||i===2})
    assert.ok(a.grounded&&!a.flying)
    assert.equal(a.hp,2000)
    assert.equal(game.phase,'live')
  }
})

test('An airborne cast pulls the camera back while retaining the target on the reticle',()=>{
  for(const id of divinities){
    const game=divinePractice(id)
    const a=game.hero
    a.position.y+=12
    a.grounded=false
    const initial=followCamera()
    const origin=initial.update(game,false).position.clone()
    const onFoot=initial.update(game,true).position.distanceTo(origin)
    a.flying=true
    for(let i=0;i<70;i++)initial.update(game,true,1/60)
    const pose=initial.update(game,true,1/60)
    assert.ok(pose.third)
    assert.ok(pose.position.distanceTo(origin)>onFoot+.68)
    const forward=new Vector3(0,0,-1).applyAxisAngle(new Vector3(1,0,0),pose.pitch).applyAxisAngle(new Vector3(0,1,0),pose.yaw)
    const target=aimPoint(game).sub(pose.position).normalize()
    assert.ok(forward.dot(target)>.9999999)
  }
})

test('A spell uses its own near and distant sound cues and respects the view direction',()=>{
  const played=[]
  const audio={play:(...v)=>played.push(v)}
  const view={position:new Vector3(),id:0,yaw:0}
  const game={view}
  for(const [id,phase,cue] of [['GPT','beam','prism'],['Gemini','launch','comet'],['Gemini','impact','starburst'],['Claude','impact','solar']]){
    const ev={id:0,divinity:id,phase,start:new Vector3(-8,0,0),point:new Vector3(12,0,0)}
    spellCue(audio,ev,game)
    assert.deepEqual(played.pop(),[cue])
    ev.id=1
    spellCue(audio,ev,game)
    assert.deepEqual(played.pop(),[cue,phase==='impact'?{distance:12,pan:1}:{distance:8,pan:-1}])
    view.position.z=130
    spellCue(audio,ev,game)
    assert.equal(played.length,0)
    view.position.z=0
  }
})
