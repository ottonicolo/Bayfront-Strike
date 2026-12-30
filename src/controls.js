import {t} from './language.js'
import {clamp} from './arena.js'
import {gear} from './ordnance.js'
const codes='KeyW KeyS KeyA KeyD Space ShiftLeft ControlLeft AltLeft KeyE KeyR KeyB KeyQ Digit1 Digit2 KeyH KeyF F3'.split(' ')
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
const $=id=>document.getElementById(id)
export function controls(profile,ui){
  const canvas=$('world'),touchArea=$('touch'),stick=$('stick')
  let map=keyMap(profile.options.bindings),waiting='',locked=false,free=false,pending=false,unlocking=false
  const lockInterval=300
  let lockTimer=0,lockQueue=0
  let touch=matchMedia('(pointer:coarse)').matches,drag=false,lookId=-1,moveId=-1
  let previousX=0,previousY=0,moveX=0,moveZ=0,baseX=0,baseY=0,limit=1
  const pressed=new Set(),down=new Set(),pads=new Map()
  const sample={}
  const playing=()=>ui.state()==='playing'
  const wantsLock=()=>!touch&&!free&&(playing()||ui.state()==='starting')
  const apple=/Mac|iPhone|iPad/.test(navigator.platform)
  function label(action){
    const code=map.get(action)||action
    if(code==='Space'&&document.documentElement.lang!=='en')return document.documentElement.lang==='zh-Hant'?'空白鍵':'空格'
    if(code==='AltLeft'&&apple)return 'Option'
    return labels[code]||code.replace(/^Key|^Digit/,'').replace('Numpad','Num ')
  }
  function keys(){
    $('keys').replaceChildren()
    for(const id of [...codes,'fire','aim','score','pause']){
      const line=document.createElement('div')
      const modify=codes.includes(id)
      const el=document.createElement(modify?'button':'kbd')
      line.textContent=t(id)
      if(modify){
        el.textContent=waiting===id?'…':label(id)
        el.setAttribute('aria-pressed',waiting===id)
        el.setAttribute('aria-label',t(id)+' · '+el.textContent)
        el.onclick=()=>{waiting=waiting===id?'':id;keys()}
      }else el.textContent=({fire:t('leftClick'),aim:t('rightClick'),score:'Tab',pause:'Esc'})[id]
      line.append(el);$('keys').append(line)
    }
    $('keyStatus').textContent=t(touch?'touch':waiting?'waiting':'shortcuts')
  }
  function quit(){waiting=''}
  function reset(){
    down.clear();pressed.clear();pads.clear()
    moveId=lookId=-1
    moveX=moveZ=0
    stick.firstElementChild.style.transform=''
    for(const el of touchArea.querySelectorAll('.on'))el.classList.remove('on')
    $('board').hidden=true
  }
  function tryLock(){
    if(!wantsLock()||locked||pending||unlocking||lockTimer)return
    if(!canvas.requestPointerLock){drag=true;return}
    const now=performance.now(),delay=lockQueue-now-2*lockInterval
    if(delay>0){
      lockTimer=setTimeout(()=>{lockTimer=0;tryLock()},Math.ceil(delay))
      return
    }
    lockQueue=Math.max(lockQueue,now)+lockInterval
    try{
      pending=true
      const onFail=()=>{pending=false;drag=true}
      canvas.requestPointerLock()?.catch(onFail)
    }catch{pending=false;drag=true}
  }
  function unlock(){
    clearTimeout(lockTimer);lockTimer=0
    if(unlocking||document.pointerLockElement!==canvas||!document.exitPointerLock)return
    unlocking=true
    try{document.exitPointerLock()}catch{unlocking=false}
  }
  function enter(){
    reset()
    free=false
    drag=false
    touchArea.hidden=!touch
    canvas.focus({preventScroll:true})
    tryLock()
  }
  function leave(){
    reset()
    free=false
    touchArea.hidden=true
    unlock()
  }
  document.addEventListener('pointerlockchange',()=>{
    const was=locked
    locked=document.pointerLockElement===canvas
    pending=false
    if(locked){
      drag=false;lookId=-1
      if(!wantsLock())unlock()
    }else if(unlocking){
      unlocking=false
      tryLock()
    }else if(was&&!free)ui.release()
  })
  document.addEventListener('pointerlockerror',()=>{pending=false;drag=true})
  function look(dx,dy){
    const game=ui.game()
    if(!playing()||!game?.hero.alive||free||game.phase==='between')return
    if(!Number.isFinite(dx+dy))return
    const a=game.hero
    const speed=(touch?.0047:.00224)*profile.options.sensitivity/(1+a.ads*(gear[a.weapon].zoom-1))
    a.yaw-=dx*speed
    a.pitch=clamp(a.pitch-dy*speed,-1.48,1.48)
  }
  function press(code){
    if(!playing()||free)return
    if(code==='AltLeft'){
      free=true;reset();unlock();ui.hold(true)
      return
    }
    const game=ui.game()
    const a=game.hero
    if(code==='KeyB'){ui.shop();return}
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
    pressed.add(code);down.add(code)
  }
  function release(code){
    if(code==='AltLeft'&&free){
      free=false;ui.hold(false);tryLock()
    }
    if(code==='Tab')$('board').hidden=true
    down.delete(code)
  }
  function read(){
    sample.x=moveX+Number(down.has('KeyD'))-Number(down.has('KeyA'))
    sample.z=moveZ+Number(down.has('KeyS'))-Number(down.has('KeyW'))
    sample.boost=down.has('ShiftLeft')||Math.hypot(moveX,moveZ)>.975
    sample.crouch=down.has('ControlLeft')
    sample.jump=pressed.has('Space')
    sample.fire=down.has('fire')||pressed.has('fire')
    sample.trigger=pressed.has('fire')
    sample.use=down.has('KeyE')
    sample.aim=down.has('aim')
    pressed.clear()
    return sample
  }
  addEventListener('keydown',e=>{
    if(waiting&&ui.state()==='options'){
      e.preventDefault()
      if(e.repeat)return
      if(e.code==='Escape'){quit();keys();return}
      if(map.bind(waiting,e.code)===null){$('keyStatus').textContent=t('invalidKey');return}
      profile.configure({bindings:map.snapshot()});quit();keys();return
    }
    const code=e.code==='Tab'?'Tab':map.resolve(e.code)
    if(code==='Escape'){
      if(!e.repeat){e.preventDefault();ui.escape()}
      return
    }
    if(!playing()){
      if(ui.state()==='shop'&&code==='KeyB'&&!e.repeat){e.preventDefault();ui.resume()}
      return
    }
    if(!code||e.metaKey)return
    e.preventDefault()
    if(!e.repeat)press(code)
  })
  addEventListener('keyup',e=>{
    const code=e.code==='Tab'?'Tab':map.resolve(e.code)
    if(playing()&&code)e.preventDefault()
    release(code)
  })
  addEventListener('blur',()=>{quit();ui.release()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)ui.release()})
  addEventListener('mousemove',e=>{if(locked)look(e.movementX,e.movementY)})
  addEventListener('mousedown',e=>{
    if(!playing()||touch||free||e.button===1)return
    if(!locked&&e.target!==canvas)return
    e.preventDefault()
    if(!locked){
      tryLock()
      if(!drag)return
    }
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
    if(!playing()||free||locked||lookId>=0)return
    if(e.pointerType==='touch'){
      touch=true;touchArea.hidden=false
      if(!ui.game().hero.alive)ui.game().spectate()
    }else if(!drag)return
    previousX=e.clientX;previousY=e.clientY;lookId=e.pointerId
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==lookId||locked)return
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
    if(moveId>=0)return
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
      pads.delete(e.pointerId);button.classList.remove('on')
      release(button.dataset.pad)
    }
  }
  addEventListener('pointerup',up)
  addEventListener('pointercancel',up)
  addEventListener('lostpointercapture',up)
  $('pauseTouch').onclick=ui.release
  $('reset').onclick=()=>{map.reset();profile.configure({bindings:map.snapshot()});quit();keys()}
  return {read,label,keys,enter,leave,quit,refresh(){map=keyMap(profile.options.bindings)},get free(){return free},get drag(){return drag},get touch(){return touch}}
}
