import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createProfile} from '../src/profile.js'
import {firstVisit,remember,rearm} from '../src/intro.js'
import {divinePractice,trainingTick,divineActions} from '../src/divine-lesson.js'
import {divinities,maxHealth,flightTaps} from '../src/divinity.js'
import {forFace,looks} from '../src/wardrobe.js'
import {lobbyLink,promotionalURL,languages} from '../src/lobby-menu.js'
import {paintSkill,paintTeammate} from '../src/hud.js'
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

test('Flight uses key timestamps at low frame rates, clears stale taps and retains two presses in one frame',()=>{
  const taps=flightTaps()
  for(const [dt,elapsed,enabled] of [[250,45,true],[300,40,true],[320,39,true],[321,20,false],[350,1,false]]){
    const game=divinePractice('Claude')
    taps.reset()
    const jump=time=>{
      taps.press(time)
      trainingTick(game,{jump:true,flightTap:taps.take()})
    }
    jump(100)
    for(let i=1;i<elapsed;i++)trainingTick(game)
    jump(100+dt)
    assert.equal(game.hero.flying,enabled)
    assert.equal(taps.take(),0)
  }
  taps.reset()
  taps.press(50)
  taps.press(60)
  assert.deepEqual([taps.take(),taps.take(),taps.take()],[1,2,0])
  taps.press(75)
  taps.reset()
  taps.press(100)
  assert.equal(taps.take(),1)
})

function meter(){
  return {style:{
    getPropertyValue(k){return this[k]||''},
    setProperty(k,v){this[k]=v}
  },dataset:{},classList:{toggle(){}},parentElement:{},firstChild:{},lastChild:{},hidden:true}
}

test('The flight badge stays hidden on the plane, under the parachute and after defeat across character changes',t=>{
  const nodes=Object.create(null)
  const prior=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById:id=>nodes[id]??=meter()}})
  t.after(()=>prior?Object.defineProperty(globalThis,'document',prior):delete globalThis.document)
  const a=divinePractice('GPT').hero
  a.flying=true
  a.cooldown=1.5
  paintSkill(a,'')
  assert.equal(nodes.magic.hidden,false)
  assert.equal(nodes.coolTime.textContent,'1.5')
  assert.equal(nodes.altitude.hidden,false)
  a.alive=false
  paintSkill(a,'')
  assert.equal(nodes.magic.hidden,true)
  const b=divinePractice('Claude').hero
  for(const phase of ['plane','fall','chute']){
    paintSkill(b,phase)
    assert.equal(nodes.magic.hidden,true)
  }
  paintSkill(b,'')
  assert.equal(nodes.magic.hidden,false)
  assert.equal(nodes.skillName.textContent,'Solar Seal')
  assert.equal(nodes.altitude.hidden,true)
  assert.equal(nodes.coolTime.textContent,'')
  assert.equal(nodes.ammo.parentElement.hidden,true)
  paintSkill({alive:true},'')
  assert.equal(nodes.magic.hidden,true)
  assert.equal(nodes.ammo.parentElement.hidden,false)
})

test('A departing teammate can change maximum health without changing the displayed number',()=>{
  const row=meter()
  const actor={name:'A',alive:true,hp:100,divinity:'Gemini'}
  paintTeammate(row,actor)
  assert.equal(row.lastChild.textContent,'100')
  assert.equal(row.style['--hp'],'5%')
  delete actor.divinity
  paintTeammate(row,actor)
  assert.equal(row.lastChild.textContent,'100')
  assert.equal(row.style['--hp'],'100%')
})
