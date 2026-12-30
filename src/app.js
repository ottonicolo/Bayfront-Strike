import {initStage} from './renderer.js'
import {controls} from './controls.js'
import {createProfile} from './profile.js'
import {createSound} from './sound.js'
import {hud,accuracy,measure} from './hud.js'
import {createGame} from './battle.js'
import {arenas} from './arena.js'
import {gear,loadout,mains} from './ordnance.js'
import {languages,t,translate} from './language.js'
import {aimPoint} from './perspective.js'
import {store} from './store.js'
import {previewLook} from './wardrobe.js'

const $=id=>document.getElementById(id)
const body=document.body,profile=createProfile(),audio=createSound()
const external=new URLSearchParams(location.search)
const overrides={}
for(const key of ['arena','mode','level','weapon','lang','quality']){
  if(external.has(key))overrides[key]=external.get(key)
}
if(Object.keys(overrides).length)profile.configure(overrides)
if(['first','third'].includes(external.get('view')))profile.viewpoint(external.get('view')==='third')

let stage,game,state='menu',frame=0,previous=0,accumulator=0,savedAt=0,loading=0,lineup=0
let accept=null,returnTo='',lastAction='',selection=0
const input=controls(profile,{
  state:()=>state,game:()=>game,release:pause,
  full,options:openSettings,shop:openKit,resume,escape,hold,map:openMap,viewpoint:toggleView,
  mark:()=>{const p=aimPoint(game);display.pin(game,p.x,p.z)},
  clear:()=>display.clear(game)
})
const display=hud(input,audio)
const shop=store(profile,()=>{stage?.configure(profile.options,profile.locker)})
function setState(next){
  if(state==='tactical'&&next!=='tactical')display.unmap()
  if(state==='outfitter'&&next!=='outfitter')shop.close()
  state=next;body.dataset.state=state
  const front=!game||state==='starting'
  const sheet=!['menu','starting','playing'].includes(state)
  $('front').hidden=!front
  $('front').inert=sheet||state==='starting'
  $('hud').hidden=front||state==='summary'
  $('overlay').hidden=!sheet
  for(const el of $('overlay').children)el.hidden=el.id!==state
  if(sheet){
    $(state).scrollTop=0
    const target=$(state).querySelector('button:not(:disabled)')
    target?.focus({preventScroll:true})
  }
}
function storageStatus(){
  const status=profile.status
  return t(status==='memory'||status==='invalid'?status:'savedLocal')
}
function showMenu(){
  const p=profile.options
  const royale=p.mode==='royale'
  body.dataset.menuMode=p.mode
  translate(p.lang)
  $('language').value=p.lang
  for(const b of $('modes').children)b.setAttribute('aria-pressed',b.dataset.mode===p.mode)
  $('details').textContent=t(p.mode+'Info')
  $('arena').textContent=t(royale?'campus':p.arena)
  $('previous').hidden=$('following').hidden=$('location').disabled=royale
  $('level').value=p.level
  $('difficulty').textContent=t(p.level)
  $('web').hidden=$('nosave').hidden=profile.offline
  $('portable').hidden=$('career').hidden=!profile.offline
  $('leave').textContent=t(profile.offline?'saveMenu':'menu')
  const saved=profile.hasMatch()
  $('continue').hidden=!saved
  $('play').className=saved?'alt':'primary'
  $('action').textContent=t(state==='starting'?'loading':saved?'newGame':'game')
  $('play').querySelector('svg').style.display=saved?'none':''
  if(saved){
    const opts=profile.savedOptions
    $('continue').title=t(opts.mode)+' · '+t(opts.mode==='royale'?'campus':opts.arena)
  }
  $('storageNote').hidden=!profile.offline||profile.status==='saved'
  $('storageNote').textContent=storageStatus()
  if(!document.fullscreenEnabled&&!document.documentElement.webkitRequestFullscreen)$('full').hidden=true
  audio.setVolume(p.volume)
}
function configure(patch){
  profile.configure(patch)
  if(state==='menu')showMenu()
  if(patch.mode&&stage&&!game)enter()
}
function cycle(d){
  if(profile.options.mode==='royale')return
  configure({arena:arenas[(arenas.indexOf(profile.options.arena)+d+arenas.length)%arenas.length]})
}
$('previous').onclick=()=>cycle(-1)
$('following').onclick=$('location').onclick=()=>cycle(1)
$('language').onchange=e=>{if(languages.includes(e.target.value))configure({lang:e.target.value})}
$('level').onchange=e=>configure({level:e.target.value})
for(const button of $('modes').children)button.onclick=()=>configure({mode:button.dataset.mode})
async function full(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else if(document.webkitFullscreenElement)document.webkitExitFullscreen()
    else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
    else document.documentElement.webkitRequestFullscreen?.()
  }catch{}
}
$('full').onclick=full
function save(){
  if(game&&state!=='starting'&&state!=='error'&&game.phase!=='end'&&profile.offline){
    if(profile.save(game))savedAt=game.time
  }
}
function stop(){
  if(frame)cancelAnimationFrame(frame)
  frame=previous=accumulator=0
}
function hold(value){
  display.release(value)
  if(value){stop();audio.pause();save()}
  else if(state==='playing'){audio.resume();startLoop()}
}
function freeze(next){
  stop()
  setState(next)
  input.leave()
  display.release(false)
  audio.pause()
  save()
}
function openMap(){
  if(state!=='playing'||!game)return
  freeze('tactical')
  display.map(game,stage,resume)
}
$('map').onclick=openMap
function setView(third){
  profile.viewpoint(third)
  $('viewTouch').textContent=third?'1P':'3P'
  $('perspective').value=third?'third':'first'
  stage?.configure(profile.options,profile.locker)
}
function toggleView(){
  setView(!profile.locker.third)
  if(state==='playing')display.note(t(profile.locker.third?'thirdPerson':'firstPerson'),game.time,1.35)
}
$('perspective').onchange=e=>setView(e.target.value==='third')
function openStore(outfit){
  if(state!=='menu')return
  selection++
  stage?.suspendCity()
  setState('outfitter')
  shop.open(outfit)
}
$('store').onclick=()=>openStore()
$('exitStore').onclick=dismiss
function pause(){
  if(state==='starting'){
    selection++
    if(stage)body.dataset.loaded='true'
    game=null;setState('menu');input.leave();showMenu();audio.pause()
  }else if(state==='playing'){
    $('resumeNote').textContent=t(game.arena.id)+' · '+t(game.mode)
    freeze('paused')
  }
}
function leave(){
  save()
  game=null
  stop();input.leave();audio.pause()
  setState('menu');showMenu()
}
function openSettings(){
  if(state==='playing')pause()
  if(!['paused','menu'].includes(state))return
  returnTo=state
  refreshOptions()
  input.keys()
  setState('options')
}
function refreshOptions(){
  const opts=profile.options
  $('perspective').value=profile.locker.third?'third':'first'
  for(const k of ['volume','sensitivity','fov','quality'])$(k).value=opts[k]
  $('vol').value=Math.round(opts.volume*100)+'%'
  $('sense').value=opts.sensitivity.toFixed(2)
  $('view').value=opts.fov+'°'
}
for(const k of ['volume','sensitivity','fov','quality']){
  $(k).oninput=()=>{
    if(!game&&state==='starting')return
    profile.configure({[k]:k==='quality'?$(k).value:Number($(k).value)})
    if(k==='volume')audio.setVolume(profile.options.volume)
    if(k==='quality'||k==='fov')stage?.configure(profile.options)
    refreshOptions()
  }
}
function dismiss(){
  input.quit()
  if(state==='shop'||state==='tactical'){resume();return}
  if(state==='ask'){setState(lastAction);accept=null;return}
  const fitted=state==='outfitter'
  setState(state==='options'?returnTo:'menu')
  if(state==='menu')showMenu()
  if(fitted){
    if(stage)enter()
    else load()
  }
}
function escape(){
  if(state==='playing'||state==='starting')pause()
  else if(['options','shop','record','ask','tactical','outfitter'].includes(state))dismiss()
}
for(const button of document.querySelectorAll('.close'))button.onclick=dismiss
$('overlay').onclick=e=>{if(e.target===$('overlay')&&['options','record','ask'].includes(state))dismiss()}
$('settings').onclick=$('adjust').onclick=openSettings
$('resume').onclick=resume
$('leave').onclick=$('home').onclick=leave
function openKit(){
  if(!game?.hero.alive||game.mode==='relay'&&game.phase!=='prepare')return
  freeze('shop')
  fillKit()
}
function fillKit(){
  const a=game.hero,relay=game.mode==='relay'
  $('kit').replaceChildren()
  $('balance').textContent=relay?t('credits')+'   '+a.credits+' CR':t(game.mode)
  $('trade').textContent=t(relay?'refunded':'chooseKit')
  for(const k of relay?[...loadout,'shield']:mains){
    const b=document.createElement('button')
    const shield=k==='shield',g=gear[k]
    const equipped=shield?a.shield>0:a.primary===k
    const price=shield?550:g.price
    const canAfford=shield?a.credits>=550:a.credits+gear[a.primary].price>=price
    b.setAttribute('aria-pressed',equipped)
    b.dataset.item=k
    b.disabled=relay&&!equipped&&!canAfford
    const left=shield?'+45':g.code
    const title=shield?t('shield'):g.name
    const type=shield?'':t(k)+' · '+g.mag
    const why=equipped?t(shield?'remove':'equipped'):relay&&price?price+' CR':t('free')
    b.innerHTML='<span>'+left+'</span><div><b>'+title+'</b><span>'+type+'</span></div><strong>'+why+'</strong>'
    b.onclick=()=>{
      if(equipped&&!shield)return
      if(relay)game.buy(k)
      else game.select(k)
      if(!shield&&k!=='pistol')profile.configure({weapon:k})
      fillKit();save()
    }
    $('kit').append(b)
  }
}
$('equip').onclick=resume
function ask(question,action,explain,fn){
  lastAction=state;accept=fn
  $('question').textContent=t(question)
  $('yes').textContent=t(action)
  $('explain').textContent=explain
  setState('ask')
}
$('no').onclick=dismiss
$('yes').onclick=()=>{const callback=accept;accept=null;callback?.()}
function data(id,rows){
  $(id).innerHTML=rows.map(([k,v])=>'<div><b>'+v+'</b>'+t(k)+'</div>').join('')
}
function career(message=''){
  const s=profile.stats
  data('careerGrid',['matches','wins','kills','deaths','assists','best','objectives','heads','rangeBest'].map(k=>[k,s[k]]))
  $('localNote').textContent=storageStatus()
  $('transfer').textContent=message
  setState('record')
}
$('career').onclick=()=>career()
$('export').onclick=()=>{
  if(!profile.offline)return
  const link=document.createElement('a')
  link.download='Bayfront-Strike-'+new Date().toISOString().slice(0,10)+'.json'
  link.href=URL.createObjectURL(new Blob([profile.exportText()],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
$('import').onclick=()=>{if(profile.offline)$('saveFile').click()}
$('saveFile').onchange=async e=>{
  const file=e.target.files?.[0]
  e.target.value=''
  if(!file||!profile.offline)return
  const content=file.size<=262144?await file.text().catch(()=>''):''
  if(state!=='record')return
  ask('importAsk','import',file.name,()=>{
    if(!profile.importText(content)){career(t('importFail'));return}
    input.refresh()
    stage?.configure(profile.options,profile.locker)
    showMenu();career(t('importOK'))
  })
}
function finish(){
  stop()
  const income=profile.settle(game)
  $('earned').textContent=t('reward')+'   +'+income+' CR'
  $('earned').hidden=income===0
  const a=game.hero
  const training=game.mode==='range'
  const solo=game.mode==='royale'
  $('winner').textContent=t(training?'training':solo?game.winner===0?'survivor':'knockedOut':game.winner===0?'win':'lose')
  $('winner').className=game.winner===0?'ally':'foe'
  $('summaryMode').textContent=t(game.arena.id)+'   /   '+t(game.mode)
  if(solo){
    $('finalScore').textContent='#'+game.placement+' / '+game.actors.length
    data('records',[['eliminations',a.kills],['survivedTime',measure(game.time)],['accuracy',accuracy(a)],['heads',a.heads],['damage',a.damage],['shots',a.fired]])
  }else{
    $('finalScore').innerHTML=training?a.kills+' '+t('kills'):'<span>'+game.score[0]+'</span>  :  <span>'+game.score[1]+'</span>'
    data('records',[training?['hits',a.hits]:['kills',a.kills],[training?'heads':'deaths',training?a.heads:a.deaths],['accuracy',accuracy(a)],['best',a.best],['damage',a.damage],game.mode==='relay'?['objectives',a.objectives]:game.mode==='clash'?['assists',a.assists]:['shots',a.fired]])
  }
  setState('summary');input.leave()
}
function tick(now){
  frame=0
  if(state!=='playing'||input.free)return
  const elapsed=previous?(now-previous)/1000:0
  const dt=Math.max(0,Math.min(elapsed,.135))
  previous=now
  accumulator+=dt
  const phase=game.phase
  for(;accumulator>=1/120;accumulator-=1/120)game.step(input.read())
  const events=game.drain()
  stage.measure(elapsed)
  stage.render(game,dt,events)
  display.paint(game,stage,events)
  if(game.phase==='end'){finish();return}
  if(profile.offline&&(game.time-savedAt>=5||phase!==game.phase||events.some(e=>e.kind==='link')))save()
  if(state==='playing')frame=requestAnimationFrame(tick)
}
function startLoop(){
  stop()
  frame=requestAnimationFrame(tick)
}
function resume(){
  if(!game||!['shop','paused','tactical'].includes(state))return
  audio.unlock()
  setState('playing')
  input.enter();startLoop()
}
async function enter(){
  if(!stage||state==='error'||state==='outfitter'||game&&state!=='starting')return
  const pending=game,target=game?.options??profile.options,ticket=++selection
  const cancelled=()=>ticket!==selection||pending!==game||pending&&state!=='starting'||state==='error'
  try{
    if(!stage.prepared(target.mode)){
      if(body.dataset.loaded==='true')loading=0
      body.dataset.loaded='false'
      progress(26)
      await stage.prepareCity()
      if(cancelled())return
    }
    progress(91)
    stage.configure(profile.options,profile.locker)
    if(pending){
      stage.select(pending,lineup)
      profile.lineup(lineup)
    }else stage.preview(target)
    progress(100)
    body.dataset.loaded='true'
  }catch(e){
    if(cancelled())return
    if(!pending&&!stage.prepared(target.mode)){
      body.dataset.loaded='true'
      return
    }
    console.error(e)
    fail(profile.offline?'localFailed':'failed')
    return
  }
  if(!pending)return
  setState('playing')
  if(document.hidden){pause();return}
  save()
  startLoop()
}
function begin(next,continuing=false){
  audio.unlock()
  game=next
  lineup=continuing&&profile.locker.roll||game.seed||game.startingSeed||1
  $('viewTouch').textContent=profile.locker.third?'1P':'3P'
  body.dataset.gameMode=game.mode
  $('showScore').setAttribute('aria-label',t(game.mode==='royale'?'overview':'score'))
  savedAt=game.time
  setState('starting')
  $('action').textContent=t('loading')
  input.enter()
  enter()
}
$('play').onclick=()=>{
  if(profile.hasMatch())ask('startOver','newGame',t('continueText'),()=>begin(createGame(profile.options)))
  else begin(createGame(profile.options))
}
$('continue').onclick=()=>{
  const next=profile.resume()
  if(next)begin(next,true)
}
$('again').onclick=()=>begin(createGame(game.options))
function fail(key){
  stop()
  save()
  setState('error')
  input.leave()
  audio.pause()
  $('problem').textContent=t(key)
}
$('reload').onclick=()=>location.reload()
$('world').addEventListener('webglcontextlost',e=>{e.preventDefault();fail('resetGL')})
addEventListener('pagehide',()=>{pause();save()})
addEventListener('resize',()=>{
  if(!stage)return
  stage.resize()
  if(game&&state!=='playing'&&state!=='error'&&state!=='starting')stage.render(game,0,[])
})
function progress(num){
  loading=Math.max(loading,Math.round(num))
  $('percent').textContent=loading+'%'
  $('progress').querySelector('b').style.width=loading+'%'
}
let initializing=false
async function load(){
  if(initializing||state==='outfitter')return
  initializing=true
  try{
    stage=await initStage($('world'),profile.options,progress,profile.locker)
    enter()
  }catch(e){
    console.error(e)
    fail(profile.offline?'localFailed':'failed')
  }
}
showMenu()
const featured=previewLook(external.get('outfit'))
if(featured)openStore(featured)
requestAnimationFrame(load)
