import {t} from './language.js'
import {clamp} from './arena.js'
import {gear} from './ordnance.js'
import {doubleJump} from './divinity.js'
const codes='KeyW KeyS KeyA KeyD Space ShiftLeft ControlLeft AltLeft KeyE KeyR KeyB KeyQ Digit1 Digit2 KeyM KeyV KeyH KeyF F3'.split(' ')
const aliases={ShiftRight:'ShiftLeft',ControlRight:'ControlLeft'}
const labels={
  Space:'Space',ShiftLeft:'Shift',ControlLeft:'Ctrl',AltLeft:'Left Alt',AltRight:'Right Alt',
  ArrowLeft:'←',ArrowRight:'→',ArrowDown:'↓',ArrowUp:'↑',Enter:'Enter',Escape:'Esc',
  BracketLeft:'[',BracketRight:']',Slash:'/',Backslash:'\\',Period:'.',Comma:',',Quote:"'",Semicolon:';',Backquote:'`',Minus:'-',Equal:'='
}
function canonical(code){
  return Object.hasOwn(aliases,code)?aliases[code]:code
}
function valid(code){
  return typeof code==='string'&&code!=='Escape'&&(Object.hasOwn(labels,code)||/^(Key[A-Z]|Digit[0-9]|F[1-9]|F10|Numpad[0-9])$/.test(code))
}
export function keyMap(saved){
  const keys=new Map()
  function reset(){
    for(const code of codes)keys.set(code,code)
  }
  reset()
  const values=codes.map(code=>Object.hasOwn(saved||{},code)?saved[code]:code)
  if(values.every(valid)&&new Set(values).size===codes.length)codes.forEach((code,i)=>keys.set(code,values[i]))
  function resolve(key){
    const code=canonical(key)
    return code==='Escape'?code:codes.find(action=>keys.get(action)===code)||''
  }
  function bind(action,key){
    const code=canonical(key)
    if(!keys.has(action)||!valid(code))return null
    const previous=resolve(code)
    if(previous&&previous!==action)keys.set(previous,keys.get(action))
    keys.set(action,code)
    return previous===action?'':previous
  }
  return {resolve,reset,bind,get:action=>keys.get(action),snapshot:()=>Object.fromEntries(keys)}
}
export function mouseCapture(canvas,turn,release){
  const doc=canvas.ownerDocument,win=doc.defaultView
  const owns=()=>doc.pointerLockElement===canvas||doc.webkitPointerLockElement===canvas
  const interval=300,escapeDelay=1320
  let active=false,locked=false,exiting=0,pending=0,retry=0,queue=0,lastX,lastY
  let nextClick=false,edge=0,elapsed=0,escapedUntil=0
  function display(mode){
    if(active)doc.body.dataset.look=mode
    else delete doc.body.dataset.look
  }
  function cancel(){
    nextClick=false
    win.clearTimeout(pending);pending=0
    win.clearTimeout(retry);retry=0
  }
  function escape(){
    if(locked||owns())escapedUntil=win.performance.now()+escapeDelay
  }
  function fallback(){
    if(!active||owns())return
    const follow=nextClick
    cancel()
    const wait=escapedUntil-win.performance.now()
    if(wait>0&&(canvas.requestPointerLock||canvas.webkitRequestPointerLock)){
      retry=win.setTimeout(()=>{retry=0;request()},Math.ceil(wait))
      return
    }
    display('relative')
    if(follow)request()
  }
  function request(click=false){
    if(!active||retry||exiting||doc.hidden)return
    if(pending){
      if(click===true)nextClick=true
      return
    }
    if(owns()){changed();return}
    const ask=canvas.requestPointerLock||canvas.webkitRequestPointerLock
    if(!ask){fallback();return}
    const now=win.performance.now(),delay=queue-now-2*interval
    if(delay>0){
      retry=win.setTimeout(()=>{retry=0;request()},Math.ceil(delay))
      return
    }
    queue=Math.max(queue,now)+interval
    const fail=()=>{
      if(pending!==token)return
      if(owns())changed()
      else fallback()
    }
    const token=pending=win.setTimeout(fail,650)
    try{ask.call(canvas)?.then?.(()=>{if(owns())changed()},fail)}
    catch{fail()}
  }
  function enter(){
    active=true
    display('pending')
    request()
  }
  function leave(){
    active=false
    edge=0
    cancel()
    display()
    if(exiting||!owns())return
    const exit=doc.exitPointerLock||doc.webkitExitPointerLock
    if(!exit)return
    exiting=win.setTimeout(()=>{
      exiting=0
      if(owns()){if(active)changed();return}
      locked=false
      request()
    },400)
    try{exit.call(doc)}catch{win.clearTimeout(exiting);exiting=0}
  }
  function changed(){
    const was=locked
    if(was&&!owns()&&active&&!exiting)escape()
    locked=owns()
    if(!locked&&!exiting&&!was)return
    edge=0
    cancel()
    if(locked){
      escapedUntil=0
      if(!active)leave()
      else display('locked')
    }else if(exiting){
      win.clearTimeout(exiting);exiting=0
      request()
    }else if(was&&active)release()
  }
  function anchor(e){lastX=e.clientX;lastY=e.clientY}
  function clear(){edge=0;lastX=lastY=null}
  function border(x,y,dx){
    const width=win.innerWidth,strip=clamp(width*.025,12,42)
    const side=x<strip?-1:x>width-strip?1:0
    if(!side||x<0||x>=width||y<32||y>win.innerHeight-32||dx*side<0){
      edge=0
      return
    }
    if(dx*side>0){
      if(!edge||edge*side<0)elapsed=0
      const depth=Math.min(x,width-x)/strip
      edge=side*(1-.68*depth)
    }
  }
  function steer(){
    if(!edge||!active||owns())return
    elapsed+=1/120
    if(elapsed>.12)turn(edge*9*clamp((elapsed-.12)/.18,0,1),0)
  }
  const denied=()=>{if(pending)fallback()}
  doc.addEventListener('pointerlockchange',changed)
  doc.addEventListener('pointerlockerror',denied)
  doc.addEventListener('webkitpointerlockchange',changed)
  doc.addEventListener('webkitpointerlockerror',denied)
  doc.addEventListener('pointerdown',anchor,true)
  doc.addEventListener('mouseleave',clear)
  doc.addEventListener('mouseout',e=>{if(e.target===canvas)clear()})
  win.addEventListener('resize',clear)
  win.addEventListener('focus',request)
  win.addEventListener('mousemove',e=>{
    if(owns()){
      if(active)turn(e.movementX??e.webkitMovementX,e.movementY??e.webkitMovementY)
      return
    }
    if(lastX===null){anchor(e);return}
    const fresh=lastX===undefined
    const dx=fresh?e.movementX:e.clientX-lastX
    const dy=fresh?e.movementY:e.clientY-lastY
    anchor(e)
    if(!active||e.target!==canvas)return
    if(!fresh&&doc.body.dataset.look==='relative')border(e.clientX,e.clientY,dx)
    turn(dx,dy)
  })
  return {enter,leave,request,owns,escape,steer,get active(){return active},get relative(){return active&&doc.body.dataset.look==='relative'}}
}
const $=id=>document.getElementById(id)
export function controls(profile,ui){
  const canvas=$('world'),touchArea=$('touch'),stick=$('stick')
  const mouse=mouseCapture(canvas,look,ui.release)
  let map=keyMap(profile.options.bindings),waiting='',free=false
  let touch=matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches,lookId=-1,moveId=-1
  let previousX=0,previousY=0,moveX=0,moveZ=0,baseX=0,baseY=0,limit=1
  const pressed=new Set(),down=new Set(),pads=new Map()
  let jumpedAt=0,extraJump=false
  const sample={}
  const playing=()=>ui.state()==='playing'
  const apple=/Mac|iPhone|iPad/.test(navigator.platform)
  function label(action){
    const code=map.get(action)||action
    if(code==='Space'&&document.documentElement.lang!=='en')return document.documentElement.lang==='zh-Hant'?'空白鍵':'空格'
    if(code==='AltLeft'&&apple)return 'Option'
    return labels[code]||code.replace(/^Key|^Digit/,'').replace('Numpad','Num ')
  }
  function keys(){
    $('keys').replaceChildren()
    const god=ui.game()?.hero?.divinity||(!ui.game()&&profile.options.divinity)
    for(const id of [...codes,'fire','aim','mark','unmark','score','pause']){
      if(god&&['KeyR','KeyB','KeyQ','Digit1','Digit2'].includes(id))continue
      const title=t(god&&({Space:'controlsGodJump',ControlLeft:'controlsGodDescend',fire:'castKey'})[id]||id)
      const line=document.createElement('div')
      const modify=codes.includes(id)
      const el=document.createElement(modify?'button':'kbd')
      line.textContent=title
      if(modify){
        el.textContent=waiting===id?'…':label(id)
        el.setAttribute('data-binding',id)
        el.setAttribute('aria-pressed',waiting===id)
        el.setAttribute('aria-label',title+' · '+el.textContent)
        el.onclick=()=>{waiting=waiting===id?'':id;keys()}
      }else el.textContent=({fire:t('leftClick'),aim:t('rightClick'),mark:t('middle'),unmark:'Delete',score:'Tab',pause:'Esc'})[id]
      line.append(el);$('keys').append(line)
    }
    $('keyStatus').textContent=t(waiting?'waiting':touch?'touch':'shortcuts')
  }
  function quit(){waiting=''}
  function reset(){
    down.clear();pressed.clear();pads.clear()
    extraJump=false
    moveId=lookId=-1
    moveX=moveZ=0
    stick.firstElementChild.style.transform=''
    for(const el of touchArea.querySelectorAll('.on'))el.classList.remove('on')
    $('board').hidden=true
  }
  function enter(practising=false){
    reset()
    free=false
    touchArea.hidden=practising||!touch
    canvas.focus({preventScroll:true})
    if(!touch)mouse.enter()
  }
  function leave(){
    reset()
    free=false
    touchArea.hidden=true
    mouse.leave()
  }
  function look(dx,dy){
    const game=ui.game()
    if(!playing()||!game?.hero.alive||free||game.phase==='between')return
    if(!Number.isFinite(dx+dy))return
    const a=game.hero
    const speed=(touch?.0047:.00224)*profile.options.sensitivity/(1+a.ads*((a.divinity?1.66:gear[a.weapon].zoom)-1))
    a.yaw-=dx*speed
    a.pitch=clamp(a.pitch-dy*speed,-1.48,1.48)
  }
  function press(code){
    if(!playing()||free)return
    if(code==='AltLeft'){
      free=true;reset();mouse.leave();ui.hold(true)
      return
    }
    const game=ui.game()
    const a=game.hero
    if(code==='KeyB'){ui.shop();return}
    if(code==='KeyM'){ui.map();return}
    if(code==='KeyV'){ui.viewpoint();return}
    if(code==='KeyH'){ui.options();return}
    if(code==='KeyF'){ui.full();return}
    if(code==='F3'){$('fps').hidden=!$('fps').hidden;return}
    if(code==='Tab'){$('board').hidden=false;return}
    if(code==='fire'&&!a.alive){game.spectate();return}
    if(code==='KeyQ')game.select(a.weapon==='pistol'?a.primary:'pistol')
    if(code==='Digit1')game.select(a.primary)
    if(code==='Digit2')game.select('pistol')
    if(code==='KeyR')game.reload()
    if(code==='Space'&&game.phase==='prepare'){game.ready();return}
    if(code==='Space'&&a.divinity&&(!a.drop||a.drop.stage==='landed')){
      const time=performance.now()
      if(pressed.has(code)&&time-jumpedAt<=doubleJump*1000)extraJump=true
      jumpedAt=time
    }
    pressed.add(code);down.add(code)
  }
  function release(code){
    if(code==='AltLeft'&&free){
      free=false;ui.hold(false);if(!touch)mouse.enter()
    }
    if(code==='Tab')$('board').hidden=true
    down.delete(code)
  }
  function read(){
    mouse.steer()
    sample.x=moveX+Number(down.has('KeyD'))-Number(down.has('KeyA'))
    sample.z=moveZ+Number(down.has('KeyS'))-Number(down.has('KeyW'))
    sample.boost=down.has('ShiftLeft')||Math.hypot(moveX,moveZ)>.975
    sample.crouch=down.has('ControlLeft')
    sample.jump=pressed.has('Space')
    sample.ascend=down.has('Space')
    sample.fire=down.has('fire')||pressed.has('fire')
    sample.trigger=pressed.has('fire')
    sample.use=down.has('KeyE')||pressed.has('KeyE')
    sample.aim=down.has('aim')
    pressed.clear()
    if(extraJump){extraJump=false;pressed.add('Space')}
    return sample
  }
  addEventListener('keydown',e=>{
    if(e.metaKey)return
    if(waiting&&ui.state()==='options'){
      e.preventDefault()
      if(e.repeat)return
      if(e.code==='Escape'){quit();keys();return}
      if(map.bind(waiting,e.code)===null){$('keyStatus').textContent=t('invalidKey');return}
      profile.configure({bindings:map.snapshot()});quit();keys();return
    }
    const code=e.code==='Tab'?'Tab':map.resolve(e.code)
    if(code==='Escape'){
      if(!e.repeat){e.preventDefault();mouse.escape();ui.escape()}
      return
    }
    if(!playing()){
      if(e.repeat&&(e.code==='Enter'||e.code==='Space')){e.preventDefault();return}
      if(ui.state()==='shop'&&code==='KeyB'||ui.state()==='tactical'&&code==='KeyM'){
        e.preventDefault()
        if(!e.repeat)ui.resume()
      }
      return
    }
    if(!free&&(e.code==='Delete'||e.code==='Backspace')){
      e.preventDefault()
      if(!e.repeat)ui.clear()
      return
    }
    if(!code)return
    e.preventDefault()
    if(!e.repeat)press(code)
  })
  addEventListener('keyup',e=>{
    const code=e.code==='Tab'?'Tab':map.resolve(e.code)
    if(playing()&&code&&!e.metaKey)e.preventDefault()
    const key=canonical(e.code)
    if(key==='ShiftLeft'&&e.shiftKey||key==='ControlLeft'&&e.ctrlKey)return
    release(code)
  })
  function loseFocus(){
    if(waiting){quit();if(ui.state()==='options')keys()}
    ui.release()
  }
  addEventListener('blur',loseFocus)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus()})
  document.addEventListener('pointerdown',e=>{
    if(!e.pointerType||free||ui.state()==='starting')return
    const finger=e.pointerType==='touch'||e.pointerType==='pen'
    if(touch===finger)return
    if(!playing()){touch=finger;return}
    if(e.target!==canvas)return
    reset()
    touch=finger
    touchArea.hidden=!touch
    if(touch)mouse.leave()
    else mouse.enter()
  },true)
  addEventListener('mousedown',e=>{
    if(!playing()||touch||free||e.button>2)return
    if(!mouse.owns()&&e.target!==canvas)return
    e.preventDefault()
    if(!mouse.owns())mouse.request(true)
    if(e.button===1){ui.mark();return}
    press(e.button===2?'aim':'fire')
  })
  addEventListener('mouseup',e=>{
    if(e.button===2)release('aim')
    if(e.button===0)release('fire')
  })
  canvas.addEventListener('wheel',e=>{
    if(!playing()||free)return
    e.preventDefault()
    if(Math.abs(e.deltaY)>0)press('KeyQ')
  },{passive:false})
  document.addEventListener('contextmenu',e=>{if(playing())e.preventDefault()})
  canvas.addEventListener('pointerdown',e=>{
    if(!playing()||free||!touch||lookId>=0)return
    if(!ui.game().hero.alive)ui.game().spectate()
    previousX=e.clientX;previousY=e.clientY;lookId=e.pointerId
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==lookId||!touch)return
    look(e.clientX-previousX,e.clientY-previousY)
    previousX=e.clientX;previousY=e.clientY
  })
  function joystick(e){
    const dx=(e.clientX-baseX)/limit,dz=(e.clientY-baseY)/limit
    const magnitude=Math.max(1,Math.hypot(dx,dz))
    moveX=dx/magnitude;moveZ=dz/magnitude
    stick.firstElementChild.style.transform='translate('+moveX*limit+'px,'+moveZ*limit+'px)'
  }
  stick.addEventListener('pointerdown',e=>{
    if(!playing()||!touch||free||moveId>=0)return
    moveId=e.pointerId;stick.setPointerCapture(moveId)
    const r=stick.getBoundingClientRect()
    limit=r.width*.34;baseX=r.x+r.width*.5;baseY=r.y+r.height*.5
    joystick(e)
  })
  stick.addEventListener('pointermove',e=>{if(moveId===e.pointerId)joystick(e)})
  for(const button of touchArea.querySelectorAll('[data-pad]')){
    const code=button.dataset.pad
    button.addEventListener('pointerdown',e=>{
      e.preventDefault()
      if(!playing()||!touch||free)return
      button.setPointerCapture(e.pointerId)
      if(code==='aim'||code==='ControlLeft'){
        down.has(code)?release(code):press(code)
        button.classList.toggle('on',down.has(code));return
      }
      pads.set(e.pointerId,button)
      button.classList.add('on')
      press(code)
    })
  }
  function up(e){
    if(e.pointerId===moveId){
      moveId=-1;moveX=moveZ=0;stick.firstElementChild.style.transform=''
    }
    if(e.pointerId===lookId)lookId=-1
    const button=pads.get(e.pointerId)
    if(button){
      pads.delete(e.pointerId)
      for(const held of pads.values())if(held===button)return
      button.classList.remove('on')
      release(button.dataset.pad)
    }
  }
  addEventListener('pointerup',up)
  addEventListener('pointercancel',up)
  addEventListener('lostpointercapture',up)
  $('pauseTouch').onclick=ui.release
  $('reset').onclick=()=>{map.reset();profile.configure({bindings:map.snapshot()});quit();keys()}
  return {read,label,keys,enter,leave,quit,refresh(){map=keyMap(profile.options.bindings)},get directing(){return touch||mouse.active},get free(){return free},get drag(){return mouse.relative},get touch(){return touch}}
}
