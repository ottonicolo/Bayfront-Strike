import {species,divinities} from './species.js'

export const languages=['en','zh-Hans','zh-Hant']
export const lobbyArenas=['canopy','switchyard','highrise']
export const lobbyLevels=['friendly','easy','normal','hard','expert']
export const lobbyModes=['royale','squad','campaign','coop']
export const validPlayers=n=>Number.isInteger(n)&&n>=100&&n<=200
export const isRoyale=mode=>mode==='royale'||mode==='squad'
export const lobbyWords={
  title:['PolyU Battleground','理大战场','理大戰場'],
  school:['','理大','理大'],
  titleTail:['','战场','戰場'],
  desktopOnly:['Play on a computer with a keyboard and mouse.','请在电脑上使用键鼠游玩。','請在電腦上使用鍵盤和滑鼠遊玩。'],
  copyLink:['Copy link','复制链接','複製連結'],
  copiedLink:['Link copied','已复制链接','已複製連結'],
  manualCopy:['Select and copy the link','选中并复制链接','選取並複製連結'],
  language:['Language','语言','語言'],
  short:['EN','简中','繁中'],
  solo:['Single player','单人游戏','單人遊戲'],
  bots:['vs bots','对战电脑','對戰電腦'],
  game:['Play','开始','開始'],
  newGame:['New match','新对局','新對局'],
  next:['Next area','下个区域','下一個區域'],
  prev:['Previous area','上个区域','上一個區域'],
  saved:['Continue','继续上局','繼續上局'],
  loading:['Loading','载入中','載入中'],
  retry:['Retry','重试','重試'],
  launchFailed:['Game download failed. Check your connection.','下载失败，请检查网络。','下載失敗，請檢查網絡。'],
  download:['Offline edition','下载离线版','下載離線版'],
  saves:['Local saves','本地存档','本機存檔'],
  noSave:['Web · No saves','网页版 · 不存档','網頁版 · 不存檔'],
  settings:['Settings','设置','設定'],
  fullscreen:['Full screen','全屏','全螢幕'],
  canopy:['University Square','大学广场','大學廣場'],
  switchyard:['Innovation Tower','创新楼','創新樓'],
  highrise:['Li Ka Shing Tower','李嘉诚楼','李嘉誠樓'],
  campus:['PolyU Main Campus','理大主校区','理大主校園'],
  online:['Play online','联机','連線'],
  store:['Store','商城','商城'],
  friendly:['Friendly','友好','友好'],
  easy:['Easy','简单','簡單'],
  normal:['Normal','普通','普通'],
  hard:['Hard','困难','困難'],
  expert:['Pro','专业','專業'],
  arena:['Starting area','起始区域','起始區域'],
  level:['Difficulty','难度','難度'],
  mode:['Mode','模式','模式'],
  profile:['Career','战绩','戰績'],
  royale:['Solo Royale','吃鸡单人','吃雞單人'],
  squad:['Squad Royale','吃鸡多人','吃雞多人'],
  campaign:['Solo Campaign','战役单人','戰役單人'],
  coop:['Squad Campaign','战役多人','戰役多人'],
  royaleInfo:['# players · Solo','# 人单排','# 人單排'],
  squadInfo:['# squads · Up to 4','# 队 · 每队至多 4 人','# 隊 · 每隊最多 4 人'],
  players:['Players','参赛人数','參賽人數'],
  lockCount:['Confirm','确认','確認'],
  editCount:['Edit','修改','修改'],
  pendingCount:['Confirm players','请确认人数','請確認人數'],
  invalidCount:['Enter 100–200','请输入 100–200','請輸入 100–200'],
  avatar:['Character','角色','角色'],
  animal:['Animal','小动物','小動物'],
  god:['God','神','神'],
  species:['Species','动物','動物'],
  wardrobe:['Wardrobe','衣橱','衣櫥'],
  animalSkins:['All skins unlocked','全部皮肤已解锁','全部造型已解鎖'],
  'panda':['Panda','大熊猫','大熊貓'],
  'red-panda':['Red panda','小熊猫','小熊貓'],
  'dog':['Dog','狗','狗'],
  'cat':['Cat','猫','貓'],
  'fox':['Fox','狐狸','狐狸'],
  'rabbit':['Rabbit','兔子','兔子'],
  'wolf':['Wolf','狼','狼'],
  'ox':['Ox','牛','牛'],
  'sheep':['Sheep','绵羊','綿羊'],
  'lion':['Lion','狮子','獅子'],
  'tiger':['Tiger','老虎','老虎'],
  'koala':['Koala','考拉','樹熊'],
  male:['Male','男','男'],
  female:['Female','女','女'],
  campaignInfo:['Solo. First to 13 rounds.','单人作战，先赢 13 回合。','單人作戰，先贏 13 回合。'],
  coopInfo:['Team up with three allies. First to 13.','四人一队，先赢 13 回合。','四人一隊，先贏 13 回合。']
}
export function lobbyLink(params){
  const options={}
  for(const [name,values] of [['god',divinities],['lang',languages],['arena',lobbyArenas],['level',lobbyLevels]]){
    const value=params.get(name)
    if(values.includes(value))options[name==='god'?'divinity':name]=value
  }
  const players=parseCount(params.get('players'))
  if(players)options.players=players
  const mode=params.get('mode')
  if(lobbyModes.includes(mode))options.mode=mode
  else if(['relay','clash','range'].includes(mode)||options.arena)options.mode='campaign'
  if(params.get('party')==='multi')options.mode=!options.mode||isRoyale(options.mode)?'squad':'coop'
  return options
}
export function translateElements(root,t){
  for(const el of root.querySelectorAll('[data-t]')){
    const value=t(el.dataset.t)
    if(el.textContent!==value)el.textContent=value
  }
  for(const el of root.querySelectorAll('[data-label]')){
    const value=t(el.dataset.label)
    el.setAttribute('aria-label',value)
    el.title=value
  }
}
const $=id=>document.getElementById(id)
const parseCount=s=>/^\d{3}$/.test(s)&&validPlayers(+s)?+s:0
function showCount(p,t){
  const field=$('players'),button=$('playerLock'),n=p.players||200
  const pending=field.dataset.pending
  if(!pending&&field.value!==String(n)){
    field.value=String(n)
    field.readOnly=n!==200
  }
  const invalid=!parseCount(field.value)
  button.textContent=t(field.readOnly?'editCount':'lockCount')
  button.disabled=invalid
  field.setAttribute('aria-invalid',invalid)
  $('details').textContent=t(pending?invalid?'invalidCount':'pendingCount':p.mode+'Info').replace('#',p.mode==='squad'?Math.ceil(n/4):n)
}
export function paintLobby(p,t){
  const royale=isRoyale(p.mode)
  document.title=t('title')
  $('world')?.setAttribute('aria-label',document.title)
  document.body.dataset.menuMode=p.mode
  document.body.dataset.terrain=royale?'campus':'district'
  if($('language').value!==p.lang)$('language').value=p.lang
  for(const b of $('modes').children)b.setAttribute('aria-pressed',b.dataset.mode===p.mode)
  $('population').hidden=!royale
  if(royale)showCount(p,t)
  else $('details').textContent=t(p.mode+'Info')
  $('arena').textContent=t(royale?'campus':p.arena)
  $('previous').hidden=$('following').hidden=$('location').disabled=royale
  if($('level').value!==p.level)$('level').value=p.level
  $('difficulty').textContent=t(p.level)
}
export function bindLobby(current,configure,gate=()=>{}){
  const field=$('players'),button=$('playerLock')
  const n=current().players
  if(!field.dataset.pending){
    if(n&&(!field.value||n!==200))field.readOnly=true
    field.value=String(n||200)
  }
  field.oninput=()=>{
    field.dataset.pending='1'
    const p=current()
    showCount(p,key=>lobbyWords[key][languages.indexOf(p.lang)])
    gate()
  }
  button.onclick=()=>{
    if(field.readOnly){
      field.readOnly=false
      field.focus()
      field.select()
      field.oninput()
      return
    }
    const players=parseCount(field.value)
    if(!players)return
    delete field.dataset.pending
    field.readOnly=true
    configure({players})
    if(!globalThis.POLYU_RELEASE)try{
      const url=new URL(location.href)
      url.searchParams.set('players',players)
      history.replaceState(history.state,'',url)
    }catch{}
  }
  field.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&!e.repeat&&!field.readOnly){
      e.preventDefault()
      button.onclick()
    }
  }
  function select(id,key,allowed){
    const el=$(id)
    el.oninput=el.onchange=()=>{
      if(el.value!==current()[key]&&allowed.includes(el.value))configure({[key]:el.value})
    }
  }
  function cycle(direction){
    const p=current(),n=lobbyArenas.length
    if(isRoyale(p.mode))return
    configure({arena:lobbyArenas[(lobbyArenas.indexOf(p.arena)+direction+n)%n]})
  }
  $('previous').onclick=()=>cycle(-1)
  $('following').onclick=$('location').onclick=()=>cycle(1)
  select('language','lang',languages)
  select('level','level',lobbyLevels)
  for(const b of $('modes').children)b.onclick=()=>{
    if(current().mode!==b.dataset.mode)configure({mode:b.dataset.mode})
  }
}

export function promotionalDevice(device,media){
  const ua=device.userAgent||'',points=device.maxTouchPoints||0
  if(device.userAgentData?.mobile||/^(Android|iOS)$/i.test(device.userAgentData?.platform))return true
  if(/Android|iPhone|iPod|iPad|Mobile|Tablet|Silk\/|Kindle|webOS|BlackBerry|Opera Mini/i.test(ua))return true
  if(points>1&&(device.platform==='MacIntel'||/Macintosh/i.test(ua)))return true
  return points>0&&media('(pointer: coarse)').matches&&!media('(any-pointer: fine)').matches&&!media('(any-hover: hover)').matches
}
export function promotionalURL(href,lang){
  const from=new URL(href)
  const local=/^https?:$/.test(from.protocol)&&['localhost','127.0.0.1','[::1]'].includes(from.hostname)
  const to=new URL(local?from.origin+from.pathname:'https://ottonicolo.github.io/PolyU-Battleground/')
  const options=lobbyLink(from.searchParams)
  if(lang!=='en'||options.lang)options.lang=lang
  const animal=from.searchParams.get('animal')
  if(species.includes(animal))options.animal=animal
  for(const [key,value] of Object.entries(options))to.searchParams.set(key==='divinity'?'god':key,value)
  for(const key of ['outfit','view','quality','weapon']){
    const value=from.searchParams.get(key)
    if(value&&/^[a-z0-9._,-]{1,90}$/i.test(value))to.searchParams.set(key,value)
  }
  const room=(new URLSearchParams(from.hash.slice(1)).get('room')||'').toUpperCase().replace(/[ -]/g,'')
  if(/^[A-HJ-NP-Z2-9]{8}$/.test(room))to.hash='room='+room
  return to.href
}
