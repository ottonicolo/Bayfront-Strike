import {initStage} from './renderer.js'
import {controls} from './controls.js'
import {createProfile} from './profile.js'
import {createSound} from './sound.js'
import {hud,accuracy} from './hud.js'
import {createGame} from './battle.js'
import {arenas} from './arena.js'
import {gear,loadout,mains} from './ordnance.js'
import {languages,t,translate} from './language.js'

const $=id=>document.getElementById(id)
const body=document.body,profile=createProfile(),audio=createSound()
const external=new URLSearchParams(location.search)
const overrides={}
for(const key of ['arena','mode','level','weapon','lang']){
  if(external.has(key))overrides[key]=external.get(key)
}
if(Object.keys(overrides).length)profile.configure(overrides)

let stage,game,state='menu',frame=0,previous=0,accumulator=0,savedAt=0,loading=0
let accept=null,returnTo='',lastAction=''
const input=controls(profile,{
  state:()=>state,game:()=>game,release:pause,
  full,options:openSettings,shop:openKit,resume,escape,hold
})
const display=hud(input,audio)
function setState(next){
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
  translate(p.lang)
  $('language').value=p.lang
  for(const b of $('modes').children)b.setAttribute('aria-pressed',b.dataset.mode===p.mode)
  $('details').textContent=t(p.mode+'Info')
  $('arena').textContent=t(p.arena)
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
    const match=profile.resume()
    $('continue').title=t(match.mode)+' · '+t(match.options.arena)
  }
  $('storageNote').hidden=!profile.offline||profile.status==='saved'
  $('storageNote').textContent=storageStatus()
  if(!document.fullscreenEnabled&&!document.documentElement.webkitRequestFullscreen)$('full').hidden=true
  audio.setVolume(p.volume)
}
function configure(patch){
  profile.configure(patch)
  if(state==='menu')showMenu()
}
function cycle(d){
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
  if(game&&game.phase!=='end'&&profile.offline){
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
function pause(){
  if(state==='starting'){
    game=null;setState('menu');input.leave();showMenu();audio.pause()
  }else if(state==='playing'){
    $('resumeNote').textContent=t(game.options.arena)+' · '+t(game.mode)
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
  if(state==='shop'){resume();return}
  if(state==='ask'){setState(lastAction);accept=null;return}
  setState(state==='options'?returnTo:'menu')
  if(state==='menu')showMenu()
}
function escape(){
  if(state==='playing'||state==='starting')pause()
  else if(['options','shop','record','ask'].includes(state))dismiss()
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
    stage?.configure(profile.options)
    showMenu();career(t('importOK'))
  })
}
function finish(){
  stop()
  if(profile.offline)profile.finish(game)
  const a=game.hero
  const training=game.mode==='range'
  $('winner').textContent=t(training?'training':game.winner===0?'win':'lose')
  $('winner').className=game.winner===0?'ally':'foe'
  $('summaryMode').textContent=t(game.options.arena)+'   /   '+t(game.mode)
  $('finalScore').innerHTML=training?a.kills+' '+t('kills'):'<span>'+game.score[0]+'</span>  :  <span>'+game.score[1]+'</span>'
  data('records',[training?['hits',a.hits]:['kills',a.kills],[training?'heads':'deaths',training?a.heads:a.deaths],['accuracy',accuracy(a)],['best',a.best],['damage',a.damage],game.mode==='relay'?['objectives',a.objectives]:game.mode==='clash'?['assists',a.assists]:['shots',a.fired]])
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
  if(!game||!['shop','paused'].includes(state))return
  audio.unlock()
  setState('playing')
  input.enter();startLoop()
}
function enter(){
  if(!stage||!game||state!=='starting')return
  stage.configure(profile.options)
  stage.select(game)
  setState('playing')
  if(document.hidden){pause();return}
  save()
  startLoop()
}
function begin(next){
  audio.unlock()
  game=next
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
  if(next)begin(next)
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
  if(game&&state!=='playing'&&state!=='error')stage.render(game,0,[])
})
function progress(num){
  loading=Math.max(loading,Math.round(num))
  $('percent').textContent=loading+'%'
  $('progress').querySelector('b').style.width=loading+'%'
}
async function load(){
  try{
    stage=await initStage($('world'),profile.options,progress)
    stage.configure(profile.options)
    progress(100)
    body.dataset.loaded='true'
    enter()
  }catch(e){
    console.error(e)
    fail(profile.offline?'localFailed':'failed')
  }
}
showMenu()
requestAnimationFrame(load)
