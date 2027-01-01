import {initStage} from './renderer.js'
import {controls} from './controls.js'
import {createProfile,maxSize} from './profile.js'
import {createSound} from './sound.js'
import {hud,accuracy,measure} from './hud.js'
import {createGame} from './battle.js'
import {gear,loadout,mains} from './ordnance.js'
import {t,translate} from './language.js'
import {bindLobby,isRoyale,lobbyLink,paintLobby} from './lobby-menu.js'
import {aimPoint} from './perspective.js'
import {store} from './store.js'
import {previewLook,forFace} from './wardrobe.js'
import {avatarKind,characterArt,humans,isAnimal,portraitCell,species} from './species.js'
import {partyRoom} from './party-room.js'
import {createSession} from './session.js'
import {firstVisit,remember,rearm,practice,lesson} from './intro.js'
import {divinePractice,divineLesson} from './divine-lesson.js'
import {openSanctum,drift} from './divine-menu.js'
import {validDivinity} from './divinity.js'

import {progressTrack} from './loading.js'

const $=id=>document.getElementById(id)
const body=document.body,profile=createProfile(),audio=createSound()
const external=new URLSearchParams(location.search)
const overrides={...lobbyLink(external),...$('front').pendingLobby}
for(const key of ['weapon','quality']){
  if(external.has(key))overrides[key]=external.get(key)
}
if(profile.offline)delete overrides.divinity
if(Object.keys(overrides).length)profile.configure(overrides)
const featuredAnimal=species.indexOf(external.get('animal'))
if(!profile.offline&&featuredAnimal>=0)profile.dress(forFace(profile.locker,humans+featuredAnimal))
if(['first','third'].includes(external.get('view')))profile.viewpoint(external.get('view')==='third')

let stage,game,state='menu',frame=0,previous=0,accumulator=0,savedAt=0,lineup=0
let preload=-1,preparedGod=''
let accept=null,returnTo='',lastAction='',selection=0,translated=''
const input=controls(profile,{
  state:()=>state,game:()=>game,release:pause,
  full,options:openSettings,shop:openKit,resume,escape,hold,map:openMap,viewpoint:toggleView,
  mark:()=>{const p=aimPoint(game);display.pin(game,p.x,p.z)},
  clear:()=>display.clear(game)
})
const display=hud(input,audio)
const shop=store(profile,()=>{stage?.configure(profile.options,profile.locker)})
let session=null,networkTimer=0
const room=partyRoom(profile,{
  start({seed},snapshot){
    room.close()
    begin(()=>{
      session=createSession(room.link,snapshot,seed)
      body.dataset.self=snapshot.self
      body.dataset.partySize=snapshot.members.length
      return session.game
    })
  },
  changed(snapshot){
    if(!session||snapshot.phase==='idle'||snapshot.phase==='error')return
    body.dataset.partySize=snapshot.members.length
    session.roster(snapshot)
    statusLine()
  },
  data(payload,from){session?.data(payload,from)},
  leave(reason,id){if(!id&&session)toRoom()},
  back(){setState('menu');showMenu()},
  end(){if(session)toRoom()}
})
function statusLine(){
  const line=$('connection')
  const s=room.link.state
  const message=!session?'':s.phase==='reconnecting'||session.stale?t('partyStatus_reconnecting'):session.waiting?t('syncPlayers'):''
  if(line.textContent!==message){line.textContent=message;line.hidden=!message}
}
function openRoom(){
  if(state!=='menu')return
  setState('room')
  room.open()
}
function shutdown(){
  stop()
  clearInterval(networkTimer);networkTimer=0
  session?.close();session=null
  delete body.dataset.self
  delete body.dataset.partySize
  statusLine()
  game=null
  input.leave();audio.pause()
}
function toRoom(){
  selection++
  shutdown()
  showMenu()
  setState('room')
  room.open()
}
function returnRoom(){
  if(!session)return
  if(!room.link.end())toRoom()
}
let follow=null,guide=null,practising=false,subject='',parked=null,sanctum=null
function choose(next,divinity=profile.options.divinity||''){
  if(!firstVisit(divinity)){next();return}
  if(divinity){
    follow=next
    learn(divinity)
    return
  }
  follow=next
  setState('welcome')
}
function cancelWelcome(){
  follow=null
  setState('menu')
  showMenu()
}
function learn(divinity=''){
  subject=divinity
  practising=true
  $('introAmmo').hidden=!!subject
  $('introPower').hidden=!subject
  $('lesson').dataset.deity=subject
  $('introSkip').hidden=false
  $('introSkip').classList.add('available')
  begin(subject?()=>divinePractice(subject):practice)
}
function next(){
  const action=follow
  follow=null
  remember(subject)
  subject=''
  if(practising){
    selection++
    guide?.close();guide=null
    practising=false
    $('introSkip').classList.remove('available')
    shutdown()
  }
  setState('menu')
  showMenu()
  action?.()
}
$('online').onclick=()=>{if(!$('online').disabled)choose(openRoom)}
$('welcomeClose').onclick=cancelWelcome
$('beginner').onclick=()=>learn()
$('veteran').onclick=next
$('introSkip').onclick=next
function replay(divinity=''){
  input.quit()
  if(returnTo==='paused'&&session){
    if(firstVisit(divinity))remember(divinity)
    else rearm(divinity)
    refreshGuides()
    return
  }
  if(returnTo==='paused'&&game){
    parked={game,savedAt,lineup}
    follow=()=>{
      game=parked.game
      savedAt=parked.savedAt
      lineup=parked.lineup
      parked=null
      body.dataset.gameMode=game.options.mode
      stage.configure(profile.options,profile.locker)
      stage.select(game,lineup)
      stage.render(game,0,[])
      setState('paused')
      openSettings()
    }
  }else follow=openSettings
  learn(divinity)
}
function refreshGuides(){
  $('trainingHint').hidden=!session
  for(const b of $('lessons').querySelectorAll('button')){
    if(session)b.setAttribute('aria-pressed',firstVisit(b.dataset.deity||''))
    else b.removeAttribute('aria-pressed')
  }
}
for(const b of $('lessons').querySelectorAll('button'))b.onclick=()=>replay(b.dataset.deity)
function setState(next){
  if(state==='tactical'&&next!=='tactical')display.unmap()
  if(state==='outfitter'&&next!=='outfitter')shop.close()
  if(state==='sanctum'&&next!=='sanctum'){sanctum?.close();sanctum=null}
  state=next;body.dataset.state=state
  const front=!game||state==='starting'
  const sheet=!['menu','starting','playing','tutorial'].includes(state)
  $('lesson').hidden=state!=='tutorial'&&!(state==='starting'&&practising)
  $('front').hidden=!front
  $('front').inert=sheet||state==='starting'
  $('hud').hidden=front||state==='summary'||state==='tutorial'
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
function showAvatar(){
  const face=profile.locker.worn.face,god=profile.options.divinity
  const avatar=god?'god':avatarKind(face),pet=!god&&isAnimal(face)
  const ready=body.dataset.loaded==='true'
  $('avatarChoice').hidden=!ready
  $('speciesChoice').hidden=!ready||!pet
  $('divineChoice').hidden=$('powerPeek').hidden=$('drift').hidden=!ready||!god
  body.dataset.deity=god||''
  if(god){
    $('divinity').value=god
    $('powerName').textContent=$('divineName').textContent=god
    $('powerTag').textContent=t('power'+god)+'  ·  '+t('type'+god)
    if(ready&&!$('drift').children.length)drift($('drift'))
    if(ready&&stage&&preparedGod!==god){
      stage.prefetchDivinity?.(god)
      audio.preparePower?.(god)
      preparedGod=god
    }
  }
  $('avatar').value=avatar
  $('avatar').dataset.face=face
  $('avatarName').dataset.t=avatar
  $('avatarName').textContent=t(avatar)
  $('world').dataset.face=face
  if(pet){
    $('species').value=String(face-humans)
    $('speciesName').dataset.t=characterArt(face)
    $('speciesName').textContent=t(characterArt(face))
    portraitCell($('speciesArt'),face)
  }
  const key=god?'inspectGod':pet?'wardrobe':'store',button=$('store'),label=button.querySelector('span')
  label.dataset.t=key
  label.textContent=t(key)
  button.dataset.label=key
  button.title=t(key)
  button.setAttribute('aria-label',t(key))
  if(ready)$('portraits').slides?.select(god?god.toLowerCase():characterArt(face))
}
function changeAvatar(){
  if(state!=='menu'||body.dataset.loaded!=='true')return
  const {worn,other}=profile.locker,category=$('avatar').value,pet=isAnimal(worn.face)
  if(category==='god'){
    const divinity=$('divinity').value
    if(validDivinity(divinity)&&profile.options.divinity!==divinity)profile.configure({divinity})
    showAvatar()
    return
  }
  const leaving=!!profile.options.divinity
  if(leaving)profile.configure({divinity:''})
  const person=pet?other:worn
  const next=category==='animal'?(pet?(leaving?worn.face:humans+Number($('species').value)):other.face):
    person.face%4+(category==='female'?4:0)
  if(worn.face!==next&&profile.dress(forFace(profile.locker,next)))stage?.configure(profile.options,profile.locker)
  showAvatar()
}
for(const id of ['avatar','species','divinity'])$(id).oninput=$(id).onchange=changeAvatar
function showMenu(){
  const p=profile.options
  if(translated!==p.lang){
    translate(p.lang)
    translated=p.lang
  }
  paintLobby(p,t)
  gatePlayers()
  showAvatar()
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
    $('continue').title=(opts.divinity?opts.divinity+' · ':'')+t(opts.mode)+' · '+t(isRoyale(opts.mode)?'campus':opts.arena)
  }
  $('storageNote').hidden=!profile.offline||profile.status==='saved'
  $('storageNote').textContent=storageStatus()
  if(!document.fullscreenEnabled&&!document.documentElement.webkitRequestFullscreen)$('full').hidden=true
  audio.setVolume(p.volume)
  if(state==='menu'&&stage&&!game&&body.dataset.loaded!=='true'&&preload!==selection)enter()
}
function gatePlayers(){
  const blocked=!$('population').hidden&&!!$('players').dataset.pending
  $('online').disabled=blocked
  $('play').disabled=blocked||body.dataset.loaded!=='true'
}
function configure(patch){
  profile.configure(patch)
  if(stage&&(patch.mode||patch.arena))display.prime?.(profile.options)
  if(state==='menu')showMenu()
}
bindLobby(()=>profile.options,configure,gatePlayers)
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
  if(game&&!session&&!practising&&state!=='starting'&&state!=='error'&&game.phase!=='end'&&profile.offline){
    if(profile.save(game))savedAt=game.time
  }
}
function stop(){
  if(frame)cancelAnimationFrame(frame)
  frame=previous=accumulator=0
}
function hold(value){
  display.release(value)
  if(value){if(!session)stop();audio.pause();save()}
  else if(state==='playing'){audio.resume();startLoop()}
}
function freeze(next){
  if(!session)stop()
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
function openStore(outfit,selected){
  if(state!=='menu')return
  if(profile.options.divinity){
    setState('sanctum')
    sanctum=openSanctum(selected||profile.options.divinity,input,{
      pick(id){profile.configure({divinity:id});dismiss()},
      learn(id){
        follow=()=>{if(profile.options.divinity)openStore(null,id)}
        learn(id)
      }
    })
    return
  }
  selection++
  stage?.suspendCity()
  setState('outfitter')
  shop.open(outfit)
}
$('store').onclick=$('powerPeek').onclick=()=>openStore()
$('divineBack').onclick=dismiss
$('exitStore').onclick=dismiss
function pause(){
  if(practising){
    input.leave()
    guide?.release()
    return
  }
  if(state==='starting'){
    if(session){leave();return}
    selection++
    game=null;setState('menu');input.leave();showMenu();audio.pause()
  }else if(state==='playing'){
    $('resumeNote').textContent=t(game.arena.id)+' · '+t(game.options.mode)+(session?' · '+t('ongoing'):'')
    freeze('paused')
  }
}
function leave(){
  save()
  selection++
  const online=!!session
  shutdown()
  if(online)room.link.leave()
  setState('menu');showMenu()
}
function openSettings(){
  if(state==='playing')pause()
  if(!['paused','menu'].includes(state))return
  returnTo=state
  refreshGuides()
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
    if(!stage)load()
  }
}
function escape(){
  if(state==='welcome')cancelWelcome()
  else if(practising)pause()
  else if(state==='room')room.cancel()
  else if(state==='playing'||state==='starting')pause()
  else if(['options','shop','record','ask','tactical','outfitter','sanctum'].includes(state))dismiss()
}
for(const button of document.querySelectorAll('.close:not(#welcomeClose)'))button.onclick=dismiss
$('overlay').onclick=e=>{
  if(e.target!==$('overlay'))return
  if(state==='paused')resume()
  else if(['options','record','ask'].includes(state))dismiss()
}
$('settings').onclick=$('adjust').onclick=openSettings
$('resume').onclick=resume
$('leave').onclick=$('home').onclick=leave
function openKit(){
  if(!game?.hero.alive||game.hero.divinity||game.hero.drop&&game.hero.drop.stage!=='landed'||game.mode==='relay'&&game.phase!=='prepare')return
  freeze('shop')
  fillKit()
}
function fillKit(){
  const a=game.hero,relay=game.mode==='relay'
  $('kit').replaceChildren()
  $('balance').textContent=relay?t('credits')+'   '+a.credits+' CR':t(game.options.mode)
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
  data('careerGrid',['matches','wins','kills','deaths','assists','best','objectives','heads','rounds'].map(k=>[k,s[k]]))
  $('localNote').textContent=storageStatus()
  $('transfer').textContent=message
  setState('record')
}
$('career').onclick=()=>career()
$('export').onclick=()=>{
  if(!profile.offline)return
  const link=document.createElement('a')
  link.download='PolyU-Battleground-'+new Date().toISOString().slice(0,10)+'.json'
  link.href=URL.createObjectURL(new Blob([profile.exportText()],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
$('import').onclick=()=>{if(profile.offline)$('saveFile').click()}
$('saveFile').onchange=async e=>{
  const file=e.target.files?.[0]
  e.target.value=''
  if(!file||!profile.offline)return
  const content=file.size<=maxSize?await file.text().catch(()=>''):''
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
  clearInterval(networkTimer);networkTimer=0
  const solo=game.mode==='royale'
  $('winner').textContent=t(solo?game.winner===0?'survivor':'knockedOut':game.winner===2?'draw':game.winner===0?'win':'lose')
  $('winner').className=game.winner===2?'':game.winner===0?'ally':'foe'
  $('summaryMode').textContent=t(game.arena.id)+'   /   '+t(game.options.mode)
  if(solo){
    $('finalScore').textContent='#'+game.placement+' / '+Math.ceil(game.actors.length/game.squadSize)
    data('records',[['eliminations',a.kills],['survivedTime',measure(game.time)],['accuracy',accuracy(a)],['heads',a.heads],['damage',a.damage],['shots',a.fired]])
  }else{
    $('finalScore').textContent=game.score.join('  :  ')
    data('records',[['kills',a.kills],['deaths',a.deaths],['accuracy',accuracy(a)],['best',a.best],['damage',a.damage],['objectives',a.objectives]])
  }
  $('again').textContent=t(session?'returnRoom':'again')
  $('home').textContent=t(session?'partyLeave':'menu')
  setState('summary');input.leave()
}
function update(now,render){
  if(!game||state==='summary'||state==='error'||state==='starting')return
  const active=state==='playing'&&!input.free
  if(!session&&!active)return
  const elapsed=previous?Math.max(0,(now-previous)/1000):0
  const airborne=game.hero.drop&&game.hero.drop.stage!=='landed'
  const dt=Math.min(elapsed,session||airborne ? .48 : .135)
  previous=now
  accumulator+=dt
  const phase=game.phase
  for(;accumulator>=1/120;accumulator-=1/120){
    const sample=active?input.read():{}
    if(session)session.step(sample,accumulator<2/120)
    else game.step(sample)
  }
  if(session){
    statusLine()
    if(state==='shop'&&game.mode==='relay'&&game.phase!=='prepare'&&game.phase!=='end')resume()
  }
  const linked=game.events.some(e=>e.kind==='link')
  if(render&&(active||session&&state==='playing')){
    const events=game.drain()
    stage.measure(elapsed)
    stage.render(game,dt,events)
    display.paint(game,stage,events)
  }else if(!active)game.drain()
  if(game.phase==='end'){stop();finish();return}
  if(!session&&profile.offline&&(game.time-savedAt>=5||phase!==game.phase||linked))save()
}
function tick(now){
  frame=0
  update(Math.max(now,previous),true)
  if(!frame&&(state==='playing'||session&&game?.phase!=='end'&&state!=='error'))frame=requestAnimationFrame(tick)
}
function startLoop(immediate=false){
  stop()
  if(immediate)tick(performance.now())
  else frame=requestAnimationFrame(tick)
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
  if(!pending)preload=ticket
  const cancelled=()=>ticket!==selection||pending!==game||pending&&state!=='starting'||state==='error'
  try{
    if(!stage.prepared(target.mode)){
      body.dataset.loaded='false'
      $('play').disabled=$('continue').disabled=true
      $('avatarChoice').hidden=$('speciesChoice').hidden=$('divineChoice').hidden=$('powerPeek').hidden=true
      progress(1)
      await stage.prepareCity()
      if(cancelled())return
    }
    progress(91)
    const atlas=display.prime?.(target,pending?.arena?.id)
    if(pending){
      if(pending.hero?.divinity&&preparedGod!==pending.hero.divinity)audio.preparePower?.(pending.hero.divinity)
      await stage.prepareDivinities?.(pending)
      if(cancelled())return
    }
    stage.configure(profile.options,profile.locker)
    if(pending){
      stage.select(pending,lineup)
      if(!session&&!practising)profile.lineup(lineup)
    }else stage.preview(target)
    const view=pending&&!practising?stage.firstView?.(pending):null
    await Promise.all([progress(100),atlas,view])
    if(cancelled())return
    clearTimeout($('portraits').timer)
    body.dataset.loaded='true'
    room.progress(100)
    showAvatar()
    $('continue').disabled=false
    gatePlayers()
  }catch(e){
    if(cancelled())return
    console.error(e)
    fail(profile.offline?'localFailed':'failed')
    return
  }
  if(!pending)return
  if(practising){
    setState('tutorial')
    guide=(subject?divineLesson:lesson)(game,stage,input,profile,audio,next)
    return
  }
  setState('playing')
  if(session){
    session.start()
    statusLine()
    networkTimer=setInterval(()=>{
      const now=performance.now()
      if(session&&now-previous>46)update(now,false)
    },32)
  }
  if(document.hidden){pause();if(!session)return}
  save()
  startLoop(true)
}
function begin(build,continuing=false){
  setState('starting')
  $('action').textContent=t('loading')
  input.enter(practising)
  audio.unlock()
  try{
    game=typeof build==='function'?build():build
    if(!game){pause();return}
  }catch(e){
    console.error(e)
    fail(profile.offline?'localFailed':'failed')
    return
  }
  lineup=continuing&&profile.locker.roll||game.seed||game.startingSeed||1
  $('viewTouch').textContent=profile.locker.third?'1P':'3P'
  body.dataset.gameMode=game.options.mode
  $('leave').textContent=t(session?'partyLeave':profile.offline?'saveMenu':'menu')
  $('showScore').setAttribute('aria-label',t(game.mode==='royale'?'overview':'score'))
  savedAt=game.time
  enter()
}
$('play').onclick=()=>{
  if(body.dataset.loaded!=='true'||$('play').disabled)return
  const start=()=>choose(()=>begin(()=>createGame(profile.options)))
  if(profile.hasMatch())ask('startOver','newGame',t('continueText'),start)
  else start()
}
$('continue').onclick=()=>{if(body.dataset.loaded==='true')choose(()=>begin(()=>profile.resume(),true),profile.savedOptions?.divinity||'')}
$('again').onclick=()=>session?returnRoom():begin(()=>createGame(game.options))
function fail(key){
  stop()
  if(practising){guide?.close();guide=null;practising=false;follow=null;shutdown()}
  if(session){shutdown();room.link.leave()}
  save()
  setState('error')
  input.leave()
  audio.pause()
  $('problem').textContent=t(key)
}
$('reload').onclick=()=>location.reload()
$('world').addEventListener('webglcontextlost',e=>{e.preventDefault();fail('resetGL')})
addEventListener('pagehide',()=>{if(session)leave();else{pause();save();room.link.leave()}})
addEventListener('resize',()=>{
  if(!stage)return
  stage.resize()
  if(game&&!practising&&state!=='playing'&&state!=='error'&&state!=='starting')stage.render(game,0,[])
})
room.progress(0)
const loadTrack=progressTrack((percent,position)=>{
  room.progress(Math.min(99,percent))
  document.documentElement.style.setProperty('--load-progress',percent+'%')
  document.documentElement.style.setProperty('--paint-progress',position.toFixed(3)+'%')
  $('percent').textContent=percent+'%'
  $('progress').querySelector('b').style.width=percent+'%'
})
const progress=loadTrack.load
let initializing=false
async function load(){
  if(initializing||state==='outfitter')return
  initializing=true
  try{
    audio.prepare()
    const firstMap=display.prime?.(profile.options)
    if(profile.offline)await firstMap
    const [,ready]=await Promise.all([
      firstMap,
      Promise.resolve().then(()=>initStage($('world'),profile.options,progress,profile.locker))
    ])
    stage=ready
    enter()
  }catch(e){
    console.error(e)
    fail(profile.offline?'localFailed':'failed')
  }
}
showMenu()
delete $('front').pendingLobby
for(const id of ['store','settings','full'])$(id).disabled=false
const featured=previewLook(external.get('outfit'))
if(room.invitation)$('online').onclick()
else if(featured)openStore(featured)
requestAnimationFrame(load)
