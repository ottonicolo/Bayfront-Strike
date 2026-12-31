import {test} from 'node:test'
import assert from 'node:assert/strict'
import {starter,slots,sizes,looks,matchLooks,freshLocker,validLocker,lockLocker,upgradeLocker,quote,cost,equip,forFace} from '../src/wardrobe.js'
import {isAnimal,humans,rotation,species,newAnimal,avatarKind} from '../src/species.js'
import {createProfile} from '../src/profile.js'

test('Every animal has every skin and individual effect at zero balance, without changing human ownership',()=>{
  const clean=lockLocker({...freshLocker(),balance:0})
  assert.ok(isAnimal(clean.worn.face))
  for(let face=humans;face<sizes.face;face++){
    let locker=equip(clean,{...starter,face})
    assert.ok(validLocker(locker))
    for(const template of looks){
      const look={...template,face}
      assert.equal(quote(locker,look),0)
      locker=equip(locker,look)
      assert.equal(locker.balance,0)
      assert.deepEqual(locker.worn,look)
      assert.deepEqual(locker.owned,clean.owned)
      assert.deepEqual(locker.other,starter)
    }
    for(const slot of slots){
      for(let index=0;index<sizes[slot];index++)assert.equal(cost(locker,slot,index),0)
      assert.equal(cost(locker,slot,sizes[slot]),Infinity)
    }
    assert.ok(quote(locker,{...locker.worn,face:1})>0)
    assert.equal(equip(locker,{...locker.worn,face:1}),null)
    assert.equal(equip(locker,{...locker.worn,face:20}),null)
    assert.equal(equip(locker,{...locker.worn,head:8}),null)
  }
})

test('Selected costumes survive crossing between pets and both human options',()=>{
  let locker=freshLocker(13)
  const animal={...looks[123],face:13}
  locker=equip(locker,animal)
  assert.equal(locker.balance,1200)
  const person={...looks[8],face:2}
  const before=quote(locker,person)
  assert.ok(before>0)
  locker=equip(locker,person)
  assert.deepEqual(locker.other,animal)
  assert.equal(locker.balance,1200-before)
  const rights=locker.owned
  for(let i=0;i<24;i++){
    const face=humans+i%species.length
    locker=equip(locker,forFace(locker,face))
    assert.deepEqual(locker.worn,{...animal,face})
    assert.ok(Object.isFrozen(locker.other))
    assert.equal(quote(locker,{...person,face:6}),0)
    locker=equip(locker,forFace(locker,i%8))
    assert.deepEqual(locker.worn,{...person,face:i%8})
    assert.deepEqual(locker.owned,rights)
    assert.equal(locker.balance,1200-before)
  }
  for(const bad of [{...locker,other:person},{...locker,other:{...animal,face:20}},
    {...locker,other:{...animal,fx:10}},{...locker,worn:{...person,fx:7}}]){
    assert.equal(validLocker(bad),false)
  }
})

test('Every new profile is eligible for each animal, each deck contains every animal once',()=>{
  assert.equal(species.length,12)
  assert.equal(sizes.face,20)
  for(let i=0;i<12;i++){
    const face=newAnimal(()=>(i+.3)/12)
    assert.equal(face,humans+i)
    assert.equal(avatarKind(face),'animal')
  }
  for(let i=0;i<32;i++)assert.ok(isAnimal(createProfile().locker.worn.face))
  for(const draw of [()=>0,()=>.999999,Math.random]){
    const next=rotation(draw)
    let prior
    for(let round=0;round<50;round++){
      const order=Array.from({length:12},next)
      assert.deepEqual(new Set(order),new Set(species))
      assert.notEqual(order[0],prior)
      prior=order.at(-1)
    }
  }
})

test('Existing wardrobes upgrade intact, unowned items on the human slot stay invalid',()=>{
  const old={...equip(freshLocker(),looks[23])}
  delete old.other
  const saved=JSON.parse(JSON.stringify(old))
  assert.equal(validLocker(old),false)
  upgradeLocker(old)
  assert.equal(validLocker(old),true)
  assert.deepEqual(old.worn,saved.worn)
  assert.ok(isAnimal(old.other.face))
  assert.deepEqual(old.owned,saved.owned)
  const animal=equip(old,{...looks[85],face:12})
  const tampered={...animal,other:{...old.worn,pack:(old.worn.pack+1)%7+1}}
  assert.equal(validLocker(tampered),false)
  for(let i=0;i<128;i++){
    const roster=matchLooks(i,animal.worn)
    const bots=roster.slice(0,199)
    assert.equal(roster[199].face,12)
    assert.ok(bots.filter(b=>isAnimal(b.face)).length>=39)
    assert.ok(bots.filter(b=>!isAnimal(b.face)).length>=101)
  }
})
