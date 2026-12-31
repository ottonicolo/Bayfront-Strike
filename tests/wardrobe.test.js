import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createProfile} from '../src/profile.js'
import {createGame} from '../src/battle.js'
import {eliminateRoyale} from '../src/royale.js'
import {skipDrop} from '../src/drop.js'
import {starter,slots,sizes,looks,matchLooks,freshLocker,lockLocker,validLocker,equip,quote,cost,reward,previewLook} from '../src/wardrobe.js'

test('Public outfit numbers preview only existing sets',()=>{
  for(let i=1;i<=looks.length;i++){
    assert.equal(previewLook(String(i)),looks[i-1])
    assert.equal(previewLook(String(i).padStart(3,'0')),looks[i-1])
  }
  for(const value of ['','000','129','+3','3.1','e4','-1',' 3','0008',null,3])assert.equal(previewLook(value),undefined)
})

function disk(t){
  let saved=null
  const store={getItem(){return saved},setItem(k,value){saved=value}}
  const fields={POLYU_RELEASE:true,location:{protocol:'file:'},localStorage:store}
  for(const [key,value] of Object.entries(fields)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  }
}
test('128 sets have distinct protective gear, with 124 animated and a static starter',()=>{
  assert.equal(looks.length,128)
  assert.equal(looks.filter(v=>v.fx).length,124)
  assert.deepEqual(looks[0],starter)
  const kit=v=>[v.body,v.pack,v.pants,v.head].join('.')
  assert.equal(new Set(looks.map(kit)).size,128)
  for(const key of slots)assert.equal(new Set(looks.map(v=>v[key])).size,key==='face'?8:sizes[key])
  for(const look of looks)assert.ok(Number.isFinite(quote(freshLocker(),look)))
  for(let seed=1;seed<=512;seed++){
    const pick=looks[seed%128]
    const group=matchLooks(seed,pick)
    assert.equal(group.length,200)
    assert.equal(group[199],pick)
    assert.equal(new Set(group.map(kit)).size,200)
    assert.deepEqual(group,matchLooks(seed,pick))
    const custom={...pick,face:(pick.face+3)%8,dye:(pick.dye+1)%16,fx:(pick.fx+4)%8}
    assert.equal(new Set(matchLooks(seed,custom).map(kit)).size,200)
    assert.ok(group.filter(v=>v.fx).length>=190)
  }
})
test('The store charges only for missing pieces, supports mixing and rejects invalid purchases',()=>{
  const empty=lockLocker(freshLocker())
  assert.ok(validLocker(empty))
  assert.equal(quote(empty,{...starter,face:7}),0)
  const one=looks[13],other={...one,body:2,pack:6}
  const a=equip(empty,one)
  assert.equal(a.balance,empty.balance-quote(empty,one))
  assert.equal(quote(a,one),0)
  assert.equal(quote(a,other),cost(a,'pack',6)+cost(a,'body',2))
  const b=equip(a,other)
  assert.deepEqual(b.worn,other)
  assert.equal(quote(b,starter),0)
  assert.equal(quote(b,one),0)
  assert.equal(equip({...a,balance:0},other),null)
  assert.equal(equip(a,{...one,price:-75}),null)
  for(const key of slots){
    for(const invalid of [NaN,-1,Infinity,sizes[key],null,{},'1',.5])assert.equal(equip(a,{...one,[key]:invalid}),null)
  }
  assert.throws(()=>{a.worn.fx=7})
  assert.throws(()=>{a.owned.pack=127})
})
test('Web purchases last for the page and match rewards are issued once',()=>{
  const p=createProfile()
  assert.ok(p.dress(looks[13]))
  const g=createGame({mode:'royale'},231)
  assert.ok(skipDrop(g))
  assert.equal(p.settle(g),0)
  g.placement=2
  g.finish(1,'eliminated')
  const coins=p.locker.balance
  assert.ok(reward(g)>0)
  assert.equal(p.settle(g),reward(g))
  assert.equal(p.settle(g),0)
  assert.equal(p.locker.balance,reward(g)+coins)
  assert.equal(p.exportText(),'')
  const reset=createProfile().locker
  assert.deepEqual(reset,freshLocker(reset.worn.face))
})
test('Offline credits, cosmetic choices, perspective and the same opponents survive a match reload and an export',t=>{
  disk(t)
  const p=createProfile(),g=createGame({mode:'royale'},901)
  p.lineup(g.seed)
  p.viewpoint(true)
  assert.ok(p.dress(looks[31]))
  for(let i=0;i<235;i++)g.step()
  const expected=matchLooks(p.locker.roll,p.locker.worn)
  assert.ok(p.save(g))
  const text=p.exportText()
  const r=createProfile()
  assert.deepEqual(r.locker,p.locker)
  assert.ok(r.resume())
  assert.deepEqual(matchLooks(r.locker.roll,r.locker.worn),expected)
  assert.ok(r.dress(starter))
  assert.ok(r.importText(text))
  assert.deepEqual(r.locker,p.locker)
  for(const change of [l=>l.worn.fx=25,l=>l.owned.fx=1,l=>l.balance=-1,l=>l.balance=Infinity,l=>l.roll='7',l=>l.extra=2,l=>l.third=1]){
    const d=JSON.parse(text)
    change(d.locker)
    assert.equal(r.importText(JSON.stringify(d)),false)
    assert.equal(r.exportText(),text)
  }
  const last=r.resume()
  for(const a of last.actors.slice(1))if(a.team!==0)eliminateRoyale(last,a)
  assert.equal(last.phase,'end')
  assert.ok(reward(last)>0)
  const before=r.locker.balance
  assert.equal(r.settle(last),reward(last))
  assert.equal(createProfile().locker.balance,before+reward(last))
  assert.equal(r.settle(last),0)
})
test('Old profiles retain their bindings where map and view used to be free keys',t=>{
  disk(t)
  const p=createProfile()
  const data=JSON.parse(p.exportText())
  data.version=1
  data.options.mode='range'
  const row=data.stats.legacy
  data.stats.byMode={relay:row,clash:row,range:row}
  data.stats.rangeBest=0
  delete data.locker
  delete data.stats.legacy
  data.options.bindings={KeyW:'KeyM',KeyR:'KeyV'}
  const copy=createProfile()
  assert.ok(copy.importText(JSON.stringify(data)))
  assert.equal(copy.hasMatch(),false)
  assert.equal(copy.options.mode,'campaign')
  assert.equal(copy.options.bindings.KeyW,'KeyM')
  assert.equal(copy.options.bindings.KeyR,'KeyV')
  assert.notEqual(copy.options.bindings.KeyM,'KeyM')
  assert.notEqual(copy.options.bindings.KeyV,'KeyV')
  assert.deepEqual(copy.locker,freshLocker(copy.locker.worn.face))
})

test('Placement rewards use the number of teams and are independent of campaign difficulty',()=>{
  const result=(mode,squadSize,placement,winner=1,kills=2)=>reward({phase:'end',mode,squadSize,placement,winner,hero:{kills}})
  assert.equal(result('royale',1,200),123)
  assert.equal(result('royale',4,50),123)
  assert.equal(result('royale',1,48),result('royale',4,12))
  assert.equal(result('royale',1,1,0),343)
  assert.equal(result('royale',4,1,0),343)
  assert.equal(result('relay',4,1,0),223)
  assert.equal(result('relay',1,1,0),223)
  assert.equal(result('royale',4,1,0,35),result('royale',4,1,0,70))
  assert.equal(reward({phase:'live'}),0)
})
