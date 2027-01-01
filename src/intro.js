import {createGame} from './battle.js'
import {gear,chamber,service} from './ordnance.js'
import {t} from './language.js'
import {keyMap} from './controls.js'
import {MapView,pinAt,drawChart} from './cartography.js'
import {paintAtlas} from './map-art.js'
import {clamp} from './arena.js'

const key='polyu-battleground.intro.v1'
const completed=new Set(),pending=new Set()
const slot=god=>god?key+'.'+god:key
export function firstVisit(god=''){
  if(completed.has(god))return false
  if(pending.has(god))return true
  try{return localStorage.getItem(slot(god))!=='done'}catch{return true}
}
export function remember(god=''){
  pending.delete(god)
  completed.add(god)
  try{localStorage.setItem(slot(god),'done')}catch{}
}
export function rearm(god=''){
  completed.delete(god)
  pending.add(god)
  try{localStorage.removeItem(slot(god))}catch{}
}

const $=id=>document.getElementById(id)
export const actions=['KeyW','KeyA','KeyD','KeyS','ShiftLeft','Space','ControlLeft','look','aim','fire','KeyR','KeyQ','KeyV','KeyM','pin','closeMap']
const names={Space:'jump',ShiftLeft:'sprintStep',ControlLeft:'ControlLeft',KeyM:'overview',pin:'introPin',closeMap:'introCloseMap'}
const prompts={look:'moveMouse',aim:'rightClick',fire:'leftClick',pin:'leftClick'}
const span={Space:.72,ControlLeft:.79,look:.18,aim:.7,fire:.31,KeyR:2.04,KeyV:.42,KeyM:.18,pin:.26,closeMap:.16}
const dt=1/120
export function practice(){
  const game=createGame({mode:'campaign',arena:'canopy',level:'easy',weapon:'rifle'},53671)
  game.ready()
  for(const actor of game.actors.slice(1)){actor.alive=false;actor.hp=0}
  game.drain()
  return game
}

export function sample(action,elapsed){
  const move=elapsed<.326
  return {
    x:!move?0:action==='KeyA'?-1:action==='KeyD'?1:0,
    z:!move?0:action==='KeyS'?1:action==='KeyW'||action==='ShiftLeft'?-1:0,
    boost:action==='ShiftLeft',jump:action==='Space'&&!elapsed,
    crouch:action==='ControlLeft'&&elapsed<.52,aim:action==='aim'&&elapsed<.47,
    fire:action==='fire'&&!elapsed,trigger:action==='fire'&&!elapsed
  }
}
export function advance(game,action,ticks){
  const a=game.hero
  if(!ticks){
    if(action==='KeyR')game.reload()
    if(action==='KeyQ')game.select('pistol')
  }
  game.ticks++;game.time=game.ticks*dt
  service(a,dt)
  game.control(a,dt,sample(action,ticks*dt))
  game.move(a,dt)
  const complete=(ticks+1)*dt>=(span[action]??.48)
  if(complete){
    a.moveX=a.moveZ=a.speed=0
    a.ads=a.crouch=0
    a.sprint=false
  }
  return complete
}
export function lesson(game,stage,input,profile,sound,finish){
  const root=$('lesson'),map=$('introMap'),canvas=$('world')
  const a=game.hero,mapper=keyMap(profile.options.bindings)
  const ac=new AbortController()
  const listen=(el,k,f)=>el.addEventListener(k,f,{signal:ac.signal})
  let index=0,busy=false,frame=0,third=false,action='',view,base,drawn=false
  let released=!input.directing,continueStep=null
  let turnX=0,turnY=0
  const configure=()=>stage.configure(profile.options,{...profile.locker,third})
  function mapPaint(){
    if(map.hidden)return
    const box=map.getBoundingClientRect()
    map.width=Math.round(box.width*2);map.height=Math.round(box.height*2)
    base??=paintAtlas(document.createElement('canvas'),game.arena,null)
    view=new MapView(game.arena,box.width,box.height,18)
    drawChart(map.getContext('2d'),base,game,view,game.waypoint)
  }
  function render(step=0){
    const events=game.drain()
    stage.render(game,step,events)
    for(const e of events)if(e.id===0)sound.play(e.kind,{weapon:e.weapon||a.weapon})
    const [mag,reserve]=chamber(a)
    $('introAmmo').textContent=gear[a.weapon].name+'  ·  '+mag+' / '+reserve
  }
  function instruction(){
    const finished=action==='end'
    root.dataset.released=String(released)
    root.querySelector('.badge').textContent=input.directing&&!input.touch?'Esc · '+t('AltLeft'):t('guideTitle')
    $('introSkip').hidden=finished
    $('introDone').hidden=!finished
    $('introKey').hidden=finished
    $('introKey').textContent=finished?'':released?t('leftClick'):prompts[action]?t(prompts[action]):input.label(action==='closeMap'?'KeyM':action)
    $('introText').textContent=finished?t('introFinish'):released?t('resume'):t(names[action]||action)
  }
  function prompt(){
    action=actions[index]||'end'
    root.dataset.action=action
    root.dataset.busy='false'
    instruction()
    $('introCount').textContent=Math.min(index+1,actions.length)+' / '+actions.length
    $('introProgress').style.transform='scaleX('+index/actions.length+')'
    if(action==='end')$('introDone').focus({preventScroll:true})
  }
  function release(){
    if(released||!map.hidden||action==='closeMap'||action==='end')return
    released=true
    instruction()
  }
  function resume(){
    released=false
    input.enter(true)
    instruction()
    continueStep?.()
    continueStep=null
  }
  function perform(code){
    if(released||busy||code!==action||action==='end'||!drawn)return
    busy=true
    root.dataset.busy='true'
    if(action==='KeyV'){third=!third;configure()}
    if(action==='KeyM'){input.leave();map.hidden=false;mapPaint()}
    if(action==='closeMap')map.hidden=true
    if(action==='pin')mapPaint()
    let ticks=0,last=performance.now(),debt=dt
    function step(now){
      if(released){
        continueStep=()=>{last=performance.now();frame=requestAnimationFrame(step)}
        return
      }
      debt+=Math.min(2.2,Math.max(0,(now-last)/1000))
      last=Math.max(now,last)
      let elapsed=0,complete=false
      while(debt>=dt&&!complete){
        if(action==='look'){
          a.yaw-=turnX/22
          a.pitch=clamp(a.pitch-turnY/22,-.95,.95)
        }
        complete=advance(game,action,ticks++)
        debt-=dt;elapsed+=dt
      }
      if(elapsed)render(Math.min(.2,elapsed))
      if(!complete)frame=requestAnimationFrame(step)
      else{frame=0;busy=false;index++;prompt()}
    }
    frame=requestAnimationFrame(step)
  }
  listen(window,'keydown',e=>{
    if(e.ctrlKey&&e.code!=='ControlLeft'&&e.code!=='ControlRight'||e.metaKey||e.repeat||e.code==='Escape')return
    const code=mapper.resolve(e.code)
    if(!code)return
    e.preventDefault()
    perform(code==='KeyM'&&action==='closeMap'?'closeMap':code)
  })
  function look(e){
    if(released||action!=='look'||busy||!e.movementX&&!e.movementY)return
    turnX=clamp((e.movementX||0)*.009,-.35,.35)
    turnY=clamp((e.movementY||0)*.006,-.17,.17)
    if(Math.abs(turnX)<.045&&Math.abs(turnY)<.045)turnX=(turnX<0?-1:1)*.067
    perform('look')
  }
  listen(canvas,'pointermove',look)
  listen(canvas,'mousemove',look)
  listen(canvas,'pointerdown',e=>{
    if(released){if(e.button===0){e.preventDefault();resume()}return}
    if(e.button===0||e.button===2){e.preventDefault();perform(e.button===0?'fire':'aim')}
  })
  listen(canvas,'contextmenu',e=>e.preventDefault())
  listen(map,'click',e=>{
    if(action!=='pin'||busy||!view)return
    const point=view.point(e.offsetX,e.offsetY)
    game.waypoint=pinAt(game.arena,point.x,point.z)
    if(game.waypoint)perform('pin')
  })
  listen($('introDone'),'click',finish)
  listen(window,'resize',()=>{configure();mapPaint();render()})
  map.hidden=true
  configure()
  stage.select(game,game.startingSeed)
  render()
  drawn=true
  prompt()
  function close(){
    ac.abort()
    cancelAnimationFrame(frame)
    map.hidden=true
    $('introDone').hidden=true
    $('introSkip').hidden=false
    delete root.dataset.action
    delete root.dataset.released
    stage.configure(profile.options,profile.locker)
  }
  return {release,close}
}
