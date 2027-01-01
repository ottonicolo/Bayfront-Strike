import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {controls,keyMap} from '../src/controls.js'
import {gestures} from '../src/map-panel.js'
import {MapView} from '../src/cartography.js'
import {getArena} from '../src/arena.js'

function events(){
  const listeners=new Map()
  return {
    addEventListener(type,fn,options={}){
      if(!listeners.has(type))listeners.set(type,new Set())
      const list=listeners.get(type)
      list.add(fn)
      options.signal?.addEventListener('abort',()=>list.delete(fn),{once:true})
    },
    emit(type,options={}){
      const event={type,target:this,preventDefault(){this.prevented=true},...options}
      for(const fn of listeners.get(type)||[])fn(event)
      return event
    }
  }
}

function button(id,pad){
  const names=new Set()
  const el={...events(),id,dataset:{pad},style:{},hidden:false,firstElementChild:{style:{}},
    children:[],attributes:{},append(child){this.children.push(child)},replaceChildren(){this.children=[]},
    setAttribute(name,value){this.attributes[name]=String(value)},
    getBoundingClientRect:()=>({x:10,y:100,width:100,height:100}),setPointerCapture(){},
    classList:{add:name=>names.add(name),remove:name=>names.delete(name),contains:name=>names.has(name),
      toggle(name,on){if(on)names.add(name);else names.delete(name)}}
  }
  return el
}

function instrument(context,touch,bindings={}){
  const win={...events(),performance:{now:()=>0},setTimeout:()=>1,clearTimeout(){}}
  const nodes=new Map()
  const at=id=>nodes.get(id)
  const doc={...events(),getElementById:at,createElement:button,body:{dataset:{}},defaultView:win,documentElement:{lang:'en'}}
  const html=readFileSync(new URL('../site/index.html',import.meta.url),'utf8')
  for(const [,id] of html.matchAll(/id="([^"]+)"/g))nodes.set(id,button(id))
  const pads=[]
  for(const [tag] of html.matchAll(/<button [^>]*data-pad="[^"]+"[^>]*>/g)){
    const id=tag.match(/id="([^"]+)"/)[1]
    const pad=tag.match(/data-pad="([^"]+)"/)[1]
    at(id).dataset.pad=pad
    pads.push(at(id))
  }
  const world=at('world')
  world.ownerDocument=doc
  world.focus=()=>{doc.activeElement=world}
  let locks=0,views=0,state='playing'
  world.requestPointerLock=()=>{
    locks++
    doc.pointerLockElement=world
    doc.emit('pointerlockchange')
  }
  doc.exitPointerLock=()=>{doc.pointerLockElement=null;doc.emit('pointerlockchange')}
  at('touch').querySelectorAll=selector=>selector==='.on'?pads.filter(b=>b.classList.contains('on')):pads
  const shim={document:doc,navigator:{platform:touch?'iPhone':'MacIntel'},addEventListener:win.addEventListener,
    matchMedia:key=>({matches:key.includes('coarse')?touch:!touch})}
  for(const [key,value] of Object.entries(shim)){
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    context.after(()=>{if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key]})
  }
  const hero={alive:true,weapon:'rifle',pitch:0,yaw:0,ads:0}
  const game={hero,phase:'live'}
  function freeze(next){
    state=next
    input.leave()
  }
  function resume(){
    state='playing'
    input.enter()
  }
  const input=controls({options:{sensitivity:1,bindings},configure(patch){Object.assign(this.options,patch)}},{
    game:()=>game,state:()=>state,viewpoint:()=>views++,map:()=>freeze('tactical'),shop:()=>freeze('shop'),
    options:()=>{freeze('options');input.keys()},release:()=>{if(state==='playing')freeze('paused')},
    escape:()=>['tactical','shop'].includes(state)?resume():freeze('paused'),resume,hold(){}
  })
  input.enter()
  function touchEvent(id,type,pointerId,clientX=60,clientY=150,pointerType='touch'){
    const event={target:at(id),pointerId,clientX,clientY,pointerType,button:0}
    doc.emit(type,event)
    at(id).emit(type,event)
    win.emit(type,event)
  }
  return {at,doc,hero,win,input,resume,touchEvent,state:()=>state,views:()=>views,locks:()=>locks,freeze,
    key:(code,repeat=false)=>win.emit('keydown',{code,repeat}),up:code=>win.emit('keyup',{code})}
}

test('A touch view change keeps movement and aim, while a full map clears outstanding contact and score state',context=>{
  const {at,touchEvent:send,key,up,win,state,locks,views,input,hero,doc}=instrument(context,true)
  assert.equal(locks(),0)
  assert.equal(at('touch').hidden,false)
  send('stick','pointerdown',11)
  send('stick','pointermove',11,60,119)
  send('world','pointerdown',12,160,220)
  send('world','pointermove',12,210,203)
  send('fireTouch','pointerdown',13)
  send('aimTouch','pointerdown',14)
  send('aimTouch','lostpointercapture',14)
  send('viewTouch','pointerdown',15)
  send('viewTouch','pointerup',15)
  assert.equal(views(),1)
  assert.ok(hero.yaw<0&&hero.pitch>0)
  const s=input.read()
  assert.ok(s.aim&&s.fire&&s.trigger&&s.z<-.9)
  send('showScore','pointerdown',16)
  assert.equal(at('board').hidden,false)
  send('showScore','pointercancel',16)
  assert.equal(at('board').hidden,true)
  key('Tab')
  assert.equal(at('board').hidden,false)
  key('KeyM')
  assert.equal(state(),'tactical')
  assert.equal(at('board').hidden,true)
  assert.equal(at('touch').hidden,true)
  assert.equal(at('touch').querySelectorAll('.on').length,0)
  assert.equal(at('stick').firstElementChild.style.transform,'')
  key('KeyV')
  assert.equal(key('KeyM',true).prevented,true)
  up('Tab')
  assert.equal(state(),'tactical')
  assert.equal(views(),1)
  const yaw=hero.yaw
  send('world','pointermove',12,320,230)
  assert.equal(hero.yaw,yaw)
  up('KeyM')
  key('Escape')
  assert.equal(state(),'playing')
  assert.equal(doc.activeElement,at('world'))
  assert.equal(locks(),0)
  send('fireTouch','pointerup',13)
  send('stick','lostpointercapture',11)
  send('world','pointercancel',12)
  const empty=input.read()
  assert.ok(!empty.fire&&!empty.aim&&!empty.jump&&!empty.x&&!empty.z)
  win.emit('blur')
  assert.equal(state(),'paused')
})

test('Touch contacts arriving on hidden controls do not carry into play',context=>{
  const {input,touchEvent:send,freeze,views,at}=instrument(context,true)
  freeze('starting')
  input.enter()
  send('stick','pointerdown',1,92,108)
  send('fireTouch','pointerdown',2)
  send('viewTouch','pointerdown',3)
  assert.equal(at('touch').querySelectorAll('.on').length,0)
  assert.equal(at('stick').firstElementChild.style.transform,'')
  assert.equal(views(),0)
  const state=input.read()
  assert.ok(!state.x&&!state.z&&!state.fire&&!state.trigger)
})

test('Switching input devices releases native capture and restores it with no lingering touch state',context=>{
  const {at,input,doc,locks,state,touchEvent:send,hero}=instrument(context,false)
  assert.equal(input.touch,false)
  assert.equal(doc.pointerLockElement,at('world'))
  send('world','pointerdown',11,55,115,'pen')
  assert.equal(doc.pointerLockElement,null)
  assert.equal(state(),'playing')
  assert.equal(input.touch,true)
  send('world','pointermove',11,65,112,'pen')
  assert.ok(hero.yaw<0)
  send('stick','pointerdown',13,97,116)
  send('fireTouch','pointerdown',14)
  assert.ok(input.read().fire)
  send('world','pointerdown',17,250,250,'mouse')
  assert.equal(locks(),2)
  assert.equal(doc.pointerLockElement,at('world'))
  assert.equal(at('touch').hidden,true)
  const rest=input.read()
  assert.ok(!rest.x&&!rest.z&&!rest.trigger&&!rest.fire)
  doc.hidden=true
  doc.emit('visibilitychange')
  assert.equal(state(),'paused')
  assert.equal(doc.pointerLockElement,null)
})

test('The map and view keys respect a binding swap and Tab releases independently after resuming',context=>{
  const map=keyMap()
  map.bind('KeyM','KeyV')
  const {at,input,key,up,locks,state,views,doc}=instrument(context,false,map.snapshot())
  assert.equal(input.label('KeyV'),'M')
  assert.equal(input.label('KeyM'),'V')
  assert.equal(locks(),1)
  key('KeyM')
  key('KeyM',true)
  up('KeyM')
  assert.equal(views(),1)
  key('Tab')
  assert.equal(at('board').hidden,false)
  key('KeyV')
  assert.equal(state(),'tactical')
  assert.equal(doc.pointerLockElement,null)
  assert.equal(key('Tab').prevented,undefined)
  up('Tab')
  up('KeyV')
  key('KeyM')
  assert.equal(views(),1)
  key('KeyV')
  assert.equal(state(),'playing')
  assert.equal(locks(),2)
  assert.equal(doc.activeElement,at('world'))
  assert.equal(doc.pointerLockElement,at('world'))
  assert.equal(at('board').hidden,true)
  assert.equal(key('Tab').prevented,true)
  assert.equal(at('board').hidden,false)
  up('Tab')
  assert.equal(at('board').hidden,true)
})

test('Command shortcuts leave panels, key bindings and mouse capture alone',context=>{
  const {win,state,locks,at,input,key,up}=instrument(context,false)
  function command(code){
    for(const type of ['keydown','keyup'])assert.ok(!win.emit(type,{code,metaKey:true}).prevented)
  }
  for(const [code,panel] of [['KeyM','tactical'],['KeyB','shop']]){
    command(code)
    assert.equal(state(),'playing')
    key(code);up(code)
    assert.equal(state(),panel)
    const count=locks()
    command(code)
    assert.equal(state(),panel)
    assert.equal(locks(),count)
    key('Escape')
    assert.equal(state(),'playing')
  }
  key('KeyH')
  at('keys').children[0].children[0].onclick()
  command('KeyR')
  assert.equal(input.label('KeyW'),'W')
  key('KeyP')
  assert.equal(input.label('KeyW'),'P')
})

for(const touch of [false,true])test('Keyboard prompts follow Escape and focus loss with '+(touch?'touch':'mouse')+' controls',context=>{
  const {win,doc,state,at,key,input}=instrument(context,touch)
  key('KeyH')
  const action=()=>at('keys').children[0].children[0]
  const status=at('keyStatus'),initial=status.textContent
  for(const leave of [()=>key('Escape'),()=>win.emit('blur'),()=>{doc.hidden=true;doc.emit('visibilitychange');doc.hidden=false}]){
    action().onclick()
    assert.equal(action().textContent,'…')
    assert.match(status.textContent,/Esc/)
    leave()
    assert.equal(state(),'options')
    assert.equal(action().textContent,'W')
    assert.equal(action().attributes['aria-pressed'],'false')
    assert.equal(status.textContent,initial)
    assert.ok(!key('KeyP').prevented)
    assert.equal(input.label('KeyW'),'W')
  }
  key('Escape')
  assert.equal(state(),'paused')
})

for(const code of ['Enter','Space'])test('Holding '+code+' to open settings cannot press the focused button',context=>{
  const bindings=keyMap()
  bindings.bind('KeyH',code)
  const {key,state,up}=instrument(context,false,bindings.snapshot())
  assert.ok(key(code).prevented)
  assert.equal(state(),'options')
  assert.ok(key(code,true).prevented)
  up(code)
  assert.ok(!key(code).prevented)
})

test('Movement, sprint, crouch and map combinations keep independent modifier state',context=>{
  const {win,input,state,up}=instrument(context,false)
  const press=(code,options={})=>win.emit('keydown',{code,...options})
  press('ShiftLeft')
  press('ShiftRight',{shiftKey:true})
  press('KeyW',{shiftKey:true})
  win.emit('keyup',{code:'ShiftLeft',shiftKey:true})
  assert.ok(input.read().boost)
  up('ShiftRight')
  assert.equal(input.read().boost,false)
  press('ControlRight')
  press('ControlLeft',{ctrlKey:true})
  press('KeyD',{ctrlKey:true})
  win.emit('keyup',{code:'ControlRight',ctrlKey:true})
  const stateNow=input.read()
  assert.ok(stateNow.crouch&&stateNow.z===-1&&stateNow.x===1)
  assert.ok(press('KeyM',{ctrlKey:true}).prevented)
  assert.equal(state(),'tactical')
  up('KeyM')
  assert.ok(press('KeyM',{ctrlKey:true}).prevented)
  assert.equal(state(),'playing')
  const resumed=input.read()
  assert.ok(!resumed.crouch&&!resumed.x&&!resumed.z)
})

test('A cancelled pinch, extra finger and late release cannot plant or overwrite a waypoint',()=>{
  const canvas=button('atlas')
  const area={left:16,top:9,width:288,height:288}
  canvas.getBoundingClientRect=()=>area
  const view=new MapView(getArena('campus'),288,288,16)
  const controller=new AbortController()
  let point=null,writes=0
  gestures(canvas,view,()=>point,chosen=>{point=chosen;writes++},()=>{},controller.signal)
  const send=(type,pointerId,x=144,y=144)=>canvas.emit(type,{button:0,pointerId,pointerType:'touch',
    clientX:x+area.left,clientY:y+area.top})
  send('pointerdown',1)
  send('pointerup',1)
  assert.deepEqual(point,{x:0,z:0})
  send('pointerdown',2,110)
  send('pointerdown',3,178)
  send('pointerdown',4,120,98)
  send('pointermove',2,72,115)
  send('pointermove',3,249,177)
  send('pointerup',4,120,98)
  assert.ok(view.zoom>2)
  send('lostpointercapture',2)
  send('pointercancel',3)
  send('pointerup',2)
  send('pointerup',3)
  assert.equal(canvas.classList.contains('moving'),false)
  assert.equal(writes,1)
  send('pointerdown',5,100,104)
  controller.abort()
  send('pointerup',5,100,104)
  assert.equal(writes,1)
  assert.deepEqual(point,{x:0,z:0})
})

test('The last contact releases a shared fire, interact or score button',context=>{
  const {at,touchEvent:send,input}=instrument(context,true)
  function held(id){
    const sample=input.read()
    return id==='fireTouch'?sample.fire:id==='showScore'?!at('board').hidden:sample.use
  }
  for(const id of ['showScore','fireTouch','useTouch']){
    for(const first of ['pointerup','pointercancel','lostpointercapture']){
      send(id,'pointerdown',1)
      send(id,'pointerdown',2)
      assert.ok(held(id))
      send(id,first,1)
      send(id,'lostpointercapture',1)
      assert.ok(at(id).classList.contains('on'))
      assert.ok(held(id))
      send(id,'pointerup',2)
      assert.equal(at(id).classList.contains('on'),false)
      assert.equal(held(id),false)
    }
  }
})

for(const action of ['Enter','Space'])test('Holding '+action+' bound to the map cannot activate its focused close button',context=>{
  const bindings=keyMap()
  bindings.bind('KeyM',action)
  const {key,up,state,locks}=instrument(context,false,bindings.snapshot())
  assert.ok(key(action).prevented)
  assert.equal(state(),'tactical')
  for(let i=0;i<20;i++)assert.ok(key(action,true).prevented)
  assert.equal(state(),'tactical')
  assert.equal(locks(),1)
  up(action)
  assert.ok(key(action).prevented)
  assert.equal(state(),'playing')
  assert.equal(locks(),2)
})

test('A touch long press followed by cancellation keeps the marker, while a mouse context click removes it',()=>{
  const canvas=button('atlas')
  canvas.getBoundingClientRect=()=>({left:0,top:0,width:320,height:320})
  const original={x:33,z:-60}
  let pin=original
  gestures(canvas,new MapView(getArena('campus'),320,320,16),()=>pin,p=>{pin=p},()=>{})
  const contact={button:0,pointerType:'touch',pointerId:7,clientX:110,clientY:109}
  canvas.emit('pointerdown',contact)
  assert.ok(canvas.emit('contextmenu',contact).prevented)
  assert.ok(canvas.emit('contextmenu').prevented)
  canvas.emit('pointercancel',contact)
  assert.equal(pin,original)
  assert.ok(canvas.emit('contextmenu',{pointerType:'touch'}).prevented)
  assert.equal(pin,original)
  assert.ok(canvas.emit('contextmenu',{pointerType:'mouse',button:2}).prevented)
  assert.equal(pin,null)
})

test('Two flight taps in one frame survive sampling, bindings, focus loss and key repeats',context=>{
  const {hero,key,up,input,freeze,resume}=instrument(context,false,{Space:'KeyJ'})
  hero.divinity='Gemini'
  function tap(){
    key('KeyJ')
    up('KeyJ')
  }
  tap();tap()
  assert.equal(input.read().jump,true)
  assert.equal(input.read().jump,true)
  assert.equal(input.read().jump,false)
  key('KeyJ')
  key('KeyJ',true)
  assert.equal(input.read().jump,true)
  assert.equal(input.read().jump,false)
  assert.equal(input.read().ascend,true)
  up('KeyJ')
  assert.equal(input.read().ascend,false)
  tap();tap();freeze('paused');resume()
  assert.equal(input.read().jump,false)
  hero.drop={stage:'plane'}
  tap();tap()
  assert.equal(input.read().jump,true)
  assert.equal(input.read().jump,false)
  delete hero.divinity
  delete hero.drop
  tap();tap()
  assert.equal(input.read().jump,true)
  assert.equal(input.read().jump,false)
})

test('Slow presses stay separate even when an animation frame was delayed',context=>{
  const {hero,win,input,freeze,resume}=instrument(context,false)
  hero.divinity='Claude'
  const hit=timeStamp=>{
    win.emit('keydown',{code:'Space',timeStamp})
    win.emit('keyup',{code:'Space',timeStamp})
    return input.read().flightTap
  }
  assert.equal(hit(10),1)
  assert.equal(hit(340),1)
  assert.equal(hit(655),2)
  assert.equal(hit(695),1)
  freeze('paused')
  resume()
  assert.equal(hit(850),1)
})
