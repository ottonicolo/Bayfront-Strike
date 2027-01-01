import {createGame} from './battle.js'
import {eye,service} from './ordnance.js'
import {advanceMeteors} from './divine-combat.js'
import {doubleJump,powers,validDivinity} from './divinity.js'
import {keyMap} from './controls.js'
import {clamp} from './arena.js'
import {t} from './language.js'
import {spellCue} from './spell-cue.js'

const step=1/120
const $=id=>document.getElementById(id)
const keys={takeoff:'Space',rise:'Space',glide:'KeyW',descend:'ControlLeft',land:'Space',view:'KeyV'}
const prompts={takeoff:'enterSky',rise:'gainHeight',glide:'glideForward',descend:'loseHeight',land:'leaveSky',view:'KeyV',look:'aim',focus:'aim'}
export const divineActions={
  GPT:['look','focus','beam','view','takeoff','rise','glide','descend','land'],
  Gemini:['look','star','view','takeoff','rise','glide','descend','land'],
  Claude:['view','takeoff','rise','glide','look','seal','descend','land']
}

const aimAt=game=>{
  const a=game.hero,z=-5
  const y=game.arena.elevation(0,z)+(a.divinity==='Claude'?.01:1.19)
  return Math.atan2(y-a.position.y-eye(a),a.position.z-z)
}

export function divinePractice(divinity){
  if(!validDivinity(divinity))throw Error('Unknown character')
  const game=createGame({mode:'coop',arena:'canopy',level:'easy',divinity},53671)
  game.ready()
  game.evaluate=()=>{}
  const a=game.hero
  a.position.set(0,game.arena.elevation(0,9),9)
  a.yaw=0
  a.pitch=aimAt(game)
  for(const b of game.actors.slice(1)){
    const i=b.id-game.squadSize
    const active=i>=0&&i<3
    b.alive=active
    b.hp=active?100:0
    b.shield=0
    if(!active)continue
    const x=(i-1)*(divinity==='Claude'?3.9:divinity==='Gemini'?2.1:1.8)
    const z=divinity==='Claude'&&i===1?-8.3:-5
    b.position.set(x,game.arena.elevation(x,z),z)
    b.yaw=Math.atan2(x,z-a.position.z)
  }
  game.drain()
  return game
}

export function trainingTick(game,input={}){
  const a=game.hero
  game.time=++game.ticks*step
  service(a,step)
  game.control(a,step,input)
  game.move(a,step)
  advanceMeteors(game,step)
}

export function divineLesson(game,stage,input,profile,sound,finish){
  const root=$('lesson'),canvas=$('world'),a=game.hero,id=a.divinity
  const actions=divineActions[id],mapper=keyMap(profile.options.bindings)
  const abort=new AbortController()
  const listen=(node,name,fn)=>node.addEventListener(name,fn,{signal:abort.signal})
  let index=-1,action='',elapsed=0,third=false,released=!input.directing,edge=0,pressed=false
  let frame=0,last=0,debt=0,amount=0,triggered=false,baseY=0,pitch=a.pitch,aimed=false
  let target=0,hitUntil=0,retry=false,repeatAt=0,sweep=0,enabled=true,spaceHeld=false
  const configure=()=>stage.configure(profile.options,{...profile.locker,third})
  const firing=()=>action==='beam'||action==='star'||action==='seal'
  const double=()=>action==='takeoff'||action==='land'
  function hud(){
    const state=a.channel?t('casting'):a.cooldown?t('trainingReset',a.cooldown.toFixed(1)+' s'):t('available')
    const value=game.time<hitUntil?t('trainingHit',amount):state
    if($('lessonState').textContent!==value)$('lessonState').textContent=value
    const fill=a.channel?a.channel/powers[id].duration:1-a.cooldown/powers[id].cooldown
    $('lessonCharge').style.transform='scaleX('+fill.toFixed(3)+')'
    root.dataset.busy=String(triggered||pressed||edge>0)
    root.dataset.casting=String(!!a.channel)
  }
  function render(dt=0){
    const events=game.drain()
    stage.render(game,dt,events)
    for(const e of events){
      if(e.kind==='divine'){spellCue(sound,e,game);continue}
      if(e.id!==0)continue
      if(e.kind==='hit'){
        hitUntil=game.time+1.1
        amount+=e.amount
      }
      sound.play(e.kind,{head:e.head})
    }
    hud()
  }
  function instruction(){
    const done=action==='end'
    root.dataset.released=String(released)
    root.querySelector('.badge').textContent=id+'   ·   '+(input.directing&&!input.touch?'Esc  '+t('AltLeft'):t('guideTitle'))
    $('introSkip').hidden=done
    $('introDone').hidden=!done
    $('introKey').hidden=done
    const key=action==='look'?t('moveMouse'):action==='focus'?t('rightClick'):
      action==='beam'?t('leftHold'):firing()?t('leftClick'):
      input.label(keys[action]||'')+(double()?' × 2':'')
    $('introKey').textContent=released?t('leftClick'):key
    $('introText').textContent=done?t('introFinish'):released?t('resume'):retry?t('recharging'):t(prompts[action]||'aim'+id)
  }
  function prompt(){
    action=actions[++index]||'end'
    root.dataset.action=action
    triggered=retry=false
    pressed=action==='rise'&&spaceHeld
    edge=elapsed=repeatAt=sweep=0
    baseY=a.position.y
    pitch=aimAt(game)
    target=action==='rise'?baseY+7:action==='descend'?baseY-2.3:0
    if(action==='look')a.pitch=pitch
    $('introCount').textContent=Math.min(index+1,actions.length)+' / '+actions.length
    $('introProgress').style.transform='scaleX('+index/actions.length+')'
    if(action==='end'){
      input.leave()
      $('introDone').hidden=false
      $('introDone').focus({preventScroll:true})
    }
    instruction()
    hud()
  }
  function advance(){
    const sample={}
    if(edge){
      sample.jump=true
      edge--
    }
    if(action==='rise'&&pressed)sample.ascend=true
    if(action==='descend'&&pressed)sample.crouch=true
    if(action==='glide'&&triggered&&elapsed<.24)sample.z=-1
    if(action==='look'&&triggered){
      a.yaw+=sweep*step*6
      a.pitch=aimAt(game)
    }
    if(action==='glide'&&id==='Claude')a.pitch+=.095*(aimAt(game)-a.pitch)
    if(firing()){
      sample.aim=aimed
      sample.fire=action==='beam'?pressed:triggered&&!elapsed
      sample.trigger=sample.fire&&!elapsed
    }
    if(action==='focus')sample.aim=triggered
    trainingTick(game,sample)
    if(action==='takeoff'&&a.flying||action==='land'&&!a.flying)triggered=true
    if(triggered)elapsed+=step
    if(retry&&!a.cooldown){
      retry=false
      instruction()
    }
    if(action==='view')return triggered&&elapsed>.28
    if(action==='look')return triggered&&elapsed>.16
    if(action==='focus')return triggered&&elapsed>.37
    if(action==='beam'){
      if(pressed&&elapsed>.53)repeatAt=1
      return repeatAt&&(!pressed||elapsed>=powers[id].duration)
    }
    if(action==='star'||action==='seal')return triggered&&elapsed>.74&&!a.meteor
    if(action==='takeoff')return a.flying
    if(action==='rise')return a.position.y>=target
    if(action==='descend')return a.position.y<=target
    if(action==='glide')return triggered&&elapsed>.59
    if(action==='land')return triggered&&a.grounded&&elapsed>.4
  }
  function tick(now){
    frame=0
    if(released||!enabled||action==='end')return
    debt+=last?clamp((now-last)/1000,0,.16):step
    last=now
    let span=0,complete=false
    while(debt+1e-10>=step&&!complete){
      complete=advance()
      debt-=step
      span+=step
    }
    if(complete){
      if(action==='glide')a.speed=a.moveX=a.moveZ=0
      if(action==='beam'){a.channel=0;aimed=false}
      prompt()
    }
    if(span)render(span)
    if(action!=='end')frame=requestAnimationFrame(tick)
  }
  function release(){
    if(released||action==='end')return
    released=true
    liftFinger()
    edge=a.jumpWindow=0
    spaceHeld=false
    cancelAnimationFrame(frame)
    instruction()
  }
  function resume(){
    released=false
    input.enter(true)
    last=debt=0
    instruction()
    frame=requestAnimationFrame(tick)
  }
  function liftFinger(){
    pressed=false
    if(action==='beam'&&triggered&&elapsed<=.53&&!repeatAt){
      retry=!!a.cooldown
      elapsed=0
      triggered=false
      instruction()
    }
  }
  listen(window,'keydown',e=>{
    if(released||action==='end'||e.metaKey||e.repeat||!keys[action]||mapper.resolve(e.code)!==keys[action])return
    e.preventDefault()
    if(double()){
      if(triggered)return
      spaceHeld=true
      const now=performance.now()
      if(repeatAt&&now-repeatAt>doubleJump*1000){edge=0;a.jumpWindow=0}
      edge=Math.min(2,edge+1)
      repeatAt=now
    }else if(action==='view'&&!triggered){
      third=true
      configure()
      triggered=true
    }else if(action==='glide')triggered=true
    else pressed=true
  })
  listen(window,'keyup',e=>{
    const key=mapper.resolve(e.code)
    if(key==='Space')spaceHeld=false
    if(keys[action]&&key===keys[action])pressed=false
  })
  function look(e){
    if(released||(!e.movementX&&!e.movementY))return
    if(action==='look'&&!triggered){
      sweep=clamp(-(e.movementX||2)*.0008,-.009,.009)
      triggered=true
    }else if(action==='beam'&&pressed){
      a.yaw=clamp(a.yaw-e.movementX*.00155*profile.options.sensitivity,-.3,.3)
      a.pitch=clamp(a.pitch-e.movementY*.00155*profile.options.sensitivity,pitch-.1,pitch+.1)
    }
  }
  listen(canvas,'mousemove',look)
  listen(canvas,'pointerdown',e=>{
    if(released){if(!e.button){e.preventDefault();resume()}return}
    if(e.button===2&&action==='focus'){
      e.preventDefault()
      aimed=triggered=true
    }
    if(e.button===0&&firing()&&!triggered&&!a.cooldown){
      e.preventDefault()
      pressed=triggered=true
      elapsed=0
    }
  })
  listen(window,'pointerup',e=>{if(!e.button&&action==='beam')liftFinger()})
  listen(window,'pointercancel',()=>{if(action==='beam')liftFinger()})
  listen(canvas,'contextmenu',e=>e.preventDefault())
  listen($('introDone'),'click',finish)
  listen(window,'resize',()=>{configure();render()})
  $('lessonPower').textContent=t('power'+id)
  $('introMap').hidden=true
  configure()
  stage.select(game,game.startingSeed)
  prompt()
  render()
  frame=requestAnimationFrame(tick)
  function close(){
    enabled=false
    abort.abort()
    cancelAnimationFrame(frame)
    $('introDone').hidden=$('introPower').hidden=true
    $('introSkip').hidden=$('introAmmo').hidden=false
    for(const key of ['action','released','deity','busy','casting'])delete root.dataset[key]
    stage.configure(profile.options,profile.locker)
  }
  return {release,close}
}
