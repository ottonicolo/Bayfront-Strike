import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {partyRoom} from '../src/party-room.js'
import {freshLocker,starter} from '../src/wardrobe.js'
import {inviteURL} from '../src/party-link.js'
import {translate} from '../src/language.js'

function roomTest(test,hash='',lang='en'){
  const body={activeElement:null,querySelectorAll:()=>[],documentElement:{}}
  function element(tag){
    const names=new Set()
    return {
      tag,children:[],dataset:{},style:{setProperty(k,v){this[k]=v}},
      classList:{toggle(k,on){if(on)names.add(k);else names.delete(k)},add:k=>names.add(k)},
      setAttribute(k,v){this[k]=String(v)},removeAttribute(k){delete this[k]},
      append(...children){this.children.push(...children)},replaceChildren(...children){this.children=children},
      contains(el){return this===el||this.children.some(c=>c.contains(el))},
      focus(){body.activeElement=this},select(){this.selected=true},
      get isConnected(){return root.contains(this)}
    }
  }
  const root=element('section')
  root.id='room'
  const all=(n=root)=>[n,...n.children.flatMap(all)]
  const byId=id=>all().find(el=>el.id===id)
  const find=key=>all().find(el=>el.dataset[key]!==undefined)
  const submit=()=>all().find(el=>el.tag==='form').onsubmit({preventDefault(){}})
  body.getElementById=byId
  body.createElement=element
  const copied=[]
  for(const [key,value] of Object.entries({document:body,location:{hash},navigator:{clipboard:{writeText:s=>copied.push(s)}}})){
    const prior=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    test.after(()=>{if(prior)Object.defineProperty(globalThis,key,prior);else delete globalThis[key]})
  }
  translate(lang)
  const peers=[],starts=[],routes=[],selections=[],channel=new EventEmitter()
  Object.assign(channel,{open:true,reliable:true,serialization:'raw',label:'polyu-battleground-v3',peer:'remote',
    send(msg){selections.push(JSON.parse(msg))},close(){this.open=false}})
  const receive=(...args)=>channel.emit('data',JSON.stringify(args))
  const profile={options:{mode:'royale',level:'normal',arena:'canopy'},locker:freshLocker()}
  const room=partyRoom(profile,{
    peerFactory:id=>{
      const p=new EventEmitter()
      Object.assign(p,{id,open:true,connect:()=>channel,destroy(){p.open=false}})
      peers.push(p)
      return p
    },
    start:(data,state)=>starts.push({data,state}),
    back:()=>routes.push('menu')
  })
  test.after(()=>{room.close();room.link.leave()})
  room.open()
  return {byId,find,all,submit,root,room,peers,channel,receive,starts,routes,copied,selections,profile}
}

test('An invite only fills the form. Invalid details never contact the host',test=>{
  const {room,peers,byId,submit,routes}=roomTest(test,'#room=ABCD23YZ','zh-Hant')
  assert.equal(room.invitation,true)
  assert.equal(byId('partyCode').value,'ABCD23YZ')
  assert.match(byId('partyPrivacy').textContent,/WebRTC.*IP/)
  assert.equal(byId('partyApply').textContent,'申請加入')
  byId('partyName').value='<script>'
  submit()
  assert.equal(byId('partyName')['aria-invalid'],'true')
  assert.equal(byId('partyError').hidden,false)
  byId('partyName').value='小雲'
  byId('partyName').oninput()
  byId('partyCode').value='123'
  submit()
  assert.equal(byId('partyCode')['aria-invalid'],'true')
  byId('partyHostTab').onclick()
  assert.equal(byId('partyName').value,'小雲')
  assert.equal(peers.length,0)
  room.cancel()
  assert.deepEqual(routes,['menu'])
})

test('The host chooses the area, approves each guest and starts only after readiness',async test=>{
  const {room,peers,byId,root,submit,channel,receive,find,starts,copied,routes}=roomTest(test,'','zh-Hans')
  assert.equal(byId('partyMode').value,'squad')
  assert.equal(byId('partyArea').hidden,true)
  for(const [id,value] of [['partyMode','coop'],['partyArea','switchyard'],['partyLevel','expert']]){
    byId(id).value=value
    byId(id).onchange()
  }
  assert.equal(byId('partyArea').hidden,false)
  assert.equal(peers.length,0)
  byId('partyName').value='小海'
  submit()
  assert.deepEqual(room.link.state.settings,{mode:'coop',level:'expert',arena:'switchyard'})
  assert.equal(root.dataset.view,'lobby')
  assert.equal(peers.length,1)
  assert.equal(copied.length,0)
  await byId('partyCopy').onclick()
  assert.deepEqual(copied,[inviteURL(byId('partyRoomCode').textContent)])
  peers[0].emit('connection',channel)
  receive('apply','小雲',starter)
  assert.equal(room.link.state.members.length,1)
  assert.ok(find('reject'))
  find('approve').onclick()
  assert.equal(room.link.state.members[1].name,'小雲')
  assert.equal(byId('partyStart').disabled,true)
  room.progress(56)
  receive('ready',true)
  assert.equal(byId('partyStart').disabled,true)
  assert.match(byId('partyStart').textContent,/56%/)
  byId('partyStart').onclick()
  assert.equal(starts.length,0)
  room.progress(100)
  assert.equal(byId('partyStart').disabled,false)
  byId('partyStart').onclick()
  assert.equal(starts.length,1)
  assert.ok(starts[0].data.seed>0)
  room.close()
  assert.equal(room.link.state.phase,'playing')
  room.link.end()
  room.open()
  find('kick').onclick()
  assert.equal(root.dataset.view,'confirm')
  room.cancel()
  assert.equal(root.dataset.view,'lobby')
  find('kick').onclick()
  byId('partyConfirm').onclick()
  assert.equal(room.link.state.members.length,1)
  assert.equal(byId('partyStart').disabled,false)
  byId('partyLeave').onclick()
  byId('partyConfirm').onclick()
  assert.equal(room.link.state.phase,'idle')
  assert.deepEqual(routes,['menu'])
})

test('A guest must apply and confirm readiness. Cancelling a leave keeps the seat',test=>{
  const {room,byId,submit,receive,selections,routes,profile}=roomTest(test,'#room=ABCD23YZ')
  byId('partyName').value='Alex'
  submit()
  assert.deepEqual(selections,[['apply','Alex',profile.locker.worn]])
  const opts={mode:'squad',arena:'canopy',level:'easy'}
  receive('wait',opts)
  assert.equal(byId('partyReady'),undefined)
  const members=['Sam','Alex'].map((name,id)=>({id,name,look:id?profile.locker.worn:starter,online:true,ready:!id}))
  receive('accepted',1,'a'.repeat(32),opts,members,null)
  assert.equal(byId('partyReady')['aria-pressed'],'false')
  assert.equal(byId('partyCopy'),undefined)
  room.progress(87)
  assert.equal(byId('partyReady').disabled,true)
  byId('partyReady').onclick()
  assert.equal(selections.length,1)
  room.progress(99)
  assert.match(byId('partyReady').textContent,/99%/)
  room.progress(100)
  assert.equal(byId('partyReady').disabled,false)
  byId('partyReady').onclick()
  assert.deepEqual(selections.at(-1),['ready',true])
  members[1].ready=true
  receive('roster',members)
  assert.equal(byId('partyReady')['aria-pressed'],'true')
  byId('partyLeave').onclick()
  byId('partyStay').onclick()
  assert.equal(room.link.state.phase,'lobby')
  byId('partyClose').onclick()
  byId('partyConfirm').onclick()
  assert.equal(room.link.state.phase,'idle')
  assert.deepEqual(routes,['menu'])
})

test('A denied clipboard request exposes only the invitation URL in a selectable field',async test=>{
  const {byId,submit}=roomTest(test)
  navigator.clipboard.writeText=async()=>{throw Error('denied')}
  submit()
  assert.equal(byId('partyInviteURL').hidden,true)
  await byId('partyCopy').onclick()
  assert.equal(byId('partyInviteURL').hidden,false)
  assert.equal(byId('partyInviteURL').value,inviteURL(byId('partyRoomCode').textContent))
  assert.equal(byId('partyInviteURL').selected,true)
})

test('Rejected applications return to an editable form without an automatic reconnection',test=>{
  const {byId,submit,peers,receive}=roomTest(test,'#room=ABCD23YZ')
  byId('partyName').value='Lee'
  submit()
  receive('drop','declined')
  assert.equal(byId('partyRetry'),undefined)
  byId('partyEdit').onclick()
  assert.equal(byId('partyName').value,'Lee')
  assert.equal(byId('partyCode').value,'ABCD23YZ')
  assert.equal(peers.length,1)
  submit()
  assert.equal(peers.length,2)
})

for(const [lang,labels] of [['en',['Friendly','Easy','Normal','Hard','Pro']],['zh-Hans',['友好','简单','普通','困难','专业']],['zh-Hant',['友好','簡單','普通','困難','專業']]]){
  test('Room setup shows all five difficulty choices in '+lang,test=>{
    const {byId,peers}=roomTest(test,'',lang)
    const level=byId('partyLevel')
    assert.equal(level.value,'normal')
    assert.deepEqual(level.children.map(o=>o.value),['friendly','easy','normal','hard','expert'])
    assert.deepEqual(level.children.map(o=>o.textContent),labels)
    for(const option of level.children){
      level.value=option.value
      level.onchange()
      byId('partyJoinTab').onclick()
      byId('partyHostTab').onclick()
      assert.equal(byId('partyLevel').value,option.value)
    }
    assert.equal(peers.length,0)
  })
}

test('Hosts can switch from campaign to squad without losing the chosen population',test=>{
  const {room,profile,byId,submit,all}=roomTest(test,'','zh-Hans')
  assert.equal(byId('partyPlayers').textContent,'200 人')
  room.close()
  Object.assign(profile.options,{mode:'campaign',players:117})
  room.open()
  assert.equal(byId('partyPlayers').hidden,true)
  byId('partyMode').value='squad'
  byId('partyMode').onchange()
  assert.equal(byId('partyPlayers').hidden,false)
  assert.equal(byId('partyPlayers').textContent,'117 人')
  submit()
  assert.equal(room.link.state.settings.players,117)
  assert.match(all().find(n=>n.className==='partyBrief').textContent,/117 人/)
})

test('The guest sees the host population both before approval and in the lobby',test=>{
  const {byId,submit,receive,profile,all}=roomTest(test,'#room=ABCD23YZ')
  profile.options.players=189
  byId('partyName').value='Alex'
  submit()
  const options={mode:'squad',arena:'canopy',level:'easy',players:152}
  const brief=()=>all().find(n=>n.className==='partyBrief').textContent
  receive('wait',options)
  assert.match(brief(),/152 players/)
  const members=['Sam','Alex'].map((name,id)=>({id,name,look:id?profile.locker.worn:starter,online:true,ready:!id}))
  receive('accepted',1,'a'.repeat(32),options,members,null)
  assert.match(brief(),/152 players/)
  assert.equal(profile.options.players,189)
})
