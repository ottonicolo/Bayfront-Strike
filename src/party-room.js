import {createParty,inviteURL,playerName,roomCode} from './party-link.js'
import {t} from './language.js'
import {isRoyale,lobbyArenas,lobbyLevels} from './lobby-menu.js'
import {portraitCell} from './species.js'
import {dyeColors} from './suit-colors.js'

const $=id=>document.getElementById(id)
const el=(tag,cls,text)=>{
  const n=document.createElement(tag)
  if(cls)n.className=cls
  if(text!==undefined)n.textContent=text
  return n
}
function block(cls,...children){
  const n=el('div',cls)
  n.append(...children)
  return n
}
function action(id,key,run,cls='partyButton'){
  const b=el('button',cls,t(key))
  if(id)b.id=id
  b.type='button'
  b.onclick=run
  return b
}
function portrait(look,divinity){
  const frame=el('span','partyPortrait')
  frame.setAttribute('aria-hidden','true')
  if(divinity){
    frame.dataset.deity=divinity
    frame.title=divinity
    frame.append(el('i','celestialFace'))
    return frame
  }
  if(!look)return frame
  const img=el('i','tileArt thumbnail-face')
  portraitCell(img,look.face)
  frame.style.setProperty('--outfit',dyeColors[look.dye])
  frame.append(img)
  return frame
}
function field(key,input){
  const label=el('label','partyField')
  label.append(el('span','',t(key)),input)
  return label
}
function textBox(id,value,maxLength){
  const input=el('input')
  Object.assign(input,{id,type:'text',value,autocomplete:'off',autocapitalize:'off',spellcheck:false,maxLength})
  return input
}
function select(id,values,value,change){
  const input=el('game-choice')
  input.id=id
  for(const k of values){
    const option=el('option','',t(k))
    option.value=k
    input.append(option)
  }
  input.value=value
  input.onchange=()=>change(input.value)
  return input
}
function titleOf(settings){
  const {mode,arena,level}=settings
  const details=[mode,isRoyale(mode)?'campus':arena,level].map(k=>t(k))
  if(isRoyale(mode))details.push(t('playerCount',settings.players??200))
  return details.join(' · ')
}
function statusText(code){
  const key='partyStatus_'+code
  return t(key)===key?t('partyStatus_network'):t(key)
}

export function partyRoom(profile,{start,data,leave,back,changed,end,peerFactory}={}){
  const root=$('room')
  const invitation=roomCode(globalThis.location?.hash)
  let tab=invitation?'guest':'host',code=invitation
  let load=100
  function loading(button){
    if(load===100)return
    button.disabled=true
    button.textContent=t('loading')+' '+load+'%'
  }
  function progress(value){
    if(value===load)return
    load=value
    if(!active||root.dataset.view!=='lobby')return
    const button=$('partyStart')||$('partyReady')
    if(!button)return
    if(load===100)refresh(true)
    else loading(button)
  }
  let active=false,confirm=null,nickname='',settings,prior='',copyTimer
  const link=createParty({onStart:start,onData:data,onLeave:leave,onEnd:end,peerFactory,
    onChange(state){
      if(active)refresh()
      changed?.(state)
    }
  })
  function close(){
    active=false
    confirm=null
    clearTimeout(copyTimer)
    prior=''
    root.replaceChildren()
  }
  function exit(){
    close()
    link.leave()
    back?.()
  }
  function ask(next){
    confirm=next
    refresh(true)
  }
  function cancel(){
    if(!active)return
    if(confirm)return ask(null)
    const state=link.state
    if(state.self>=0)return ask({kind:state.role==='host'?'partyDisband':'partyLeave'})
    exit()
  }
  function setup(){
    const host=tab==='host'
    const form=el('form','partyForm')
    form.autocomplete='off'
    const tabs=block('partyTabs')
    tabs.setAttribute('role','group')
    tabs.setAttribute('aria-label',t('online'))
    for(const key of ['host','guest']){
      const id=key==='host'?'partyHostTab':'partyJoinTab'
      const button=action(id,id,()=>{
        if(tab===key)return
        tab=key
        refresh(true)
        $(id).focus({preventScroll:true})
      })
      button.setAttribute('aria-pressed',key===tab)
      tabs.append(button)
    }
    const name=textBox('partyName',nickname,16)
    name.oninput=()=>{nickname=name.value;clearError(name)}
    const identity=block('partyIdentity',portrait(profile.locker.worn,profile.options.divinity),field('partyName',name))
    form.append(tabs,identity)
    const input=textBox('partyCode',code,2048)
    if(host){
      const area=select('partyArea',lobbyArenas,settings.arena,value=>{settings.arena=value})
      const campus=el('span','partyCampus',t('campus'))
      const mode=select('partyMode',['squad','coop'],settings.mode,value=>{
        settings.mode=value
        chooseArea()
      })
      const place=field('arena',area),level=select('partyLevel',lobbyLevels,settings.level,value=>{settings.level=value})
      const players=el('span','',t('playerCount',profile.options.players??200))
      players.id='partyPlayers'
      place.children[0].append(players)
      place.append(campus)
      function chooseArea(){
        area.hidden=area.disabled=isRoyale(settings.mode)
        players.hidden=campus.hidden=!area.hidden
      }
      chooseArea()
      form.append(block('partySetup',field('mode',mode),place,field('level',level)))
    }else{
      input.placeholder=t('partyCodeHint')
      input.oninput=()=>{code=input.value;clearError(input)}
      form.append(field('partyCode',input))
    }
    const error=el('p','partyAlert')
    error.id='partyError'
    error.hidden=true
    error.setAttribute('role','alert')
    function invalid(el,key){
      el.setAttribute('aria-invalid','true')
      el.setAttribute('aria-describedby',error.id)
      error.textContent=statusText(key)
      error.hidden=false
      el.focus()
    }
    function clearError(el){
      el.removeAttribute('aria-invalid')
      el.removeAttribute('aria-describedby')
      error.hidden=true
    }
    const id=host?'partyCreate':'partyApply'
    const go=action(id,id,null,'primary')
    go.type='submit'
    const note=el('p','partyPrivacy',t('partyPrivacy'))
    note.id='partyPrivacy'
    go.setAttribute('aria-describedby',note.id)
    form.append(error,note,go)
    form.onsubmit=e=>{
      e.preventDefault()
      if(!active||link.state.phase!=='idle')return
      const alias=playerName(name.value)
      if(!alias)return invalid(name,'invalidName')
      nickname=alias
      const player={name:nickname,look:profile.locker.worn}
      if(profile.options.divinity)player.divinity=profile.options.divinity
      if(host)link.host(player,isRoyale(settings.mode)?{...settings,players:profile.options.players??200}:settings)
      else{
        const value=roomCode(input.value)
        if(!value)return invalid(input,'invalidRoom')
        code=value
        link.join(code,player)
      }
    }
    return form
  }
  async function copy(state,button,box){
    const url=inviteURL(state.room)
    if(!url)return
    try{
      await navigator.clipboard.writeText(url)
      if(!active||!button.isConnected)return
      button.textContent=t('partyCopied')
      clearTimeout(copyTimer)
      copyTimer=setTimeout(()=>{button.textContent=t('partyCopy')},2300)
    }catch{
      if(!active||!button.isConnected)return
      box.hidden=false
      box.value=url
      box.focus()
      box.select()
    }
  }
  function requestRow(request){
    const name=el('b','partyNick',request.name)
    name.title=request.name
    const row=block('partyRequest',portrait(request.look,request.divinity),name)
    for(const key of ['reject','approve']){
      const label=key==='approve'?'partyApprove':'partyReject'
      const b=action('',label,()=>link[key](request.id))
      b.dataset[key]=request.id
      b.setAttribute('aria-label',t(label)+' · '+request.name)
      row.append(b)
    }
    return row
  }
  function seat(state,id){
    const p=state.members.find(m=>m.id===id)
    const self=state.self===id
    const row=block('partySeat',el('span','partyNumber','0'+(id+1)),portrait(p?.look,p?.divinity))
    row.dataset.seat=id
    row.setAttribute('aria-label',t('partySlot',id+1))
    const name=el('b','partyNick',p?p.name:t('partyBot'))
    if(!p){
      row.classList.add('empty')
      row.append(name)
      return row
    }
    const info=[]
    if(p.divinity)info.push(p.divinity)
    if(!id)info.push(t('partyHost'))
    if(self)info.push(t('partyMe'))
    if(!p.online)info.push(t('partyStatus_reconnecting'))
    else if(id)info.push(t(p.ready?'partyPrepared':'partyPending'))
    name.title=p.name
    const desc=block('partyPerson',name,el('span','',info.join(' · ')))
    row.append(desc)
    row.classList.toggle('prepared',p.online&&p.ready)
    if(state.role==='host'&&id){
      const kick=action('','partyKick',()=>ask({kind:'partyKick',id,name:p.name}))
      kick.dataset.kick=id
      kick.setAttribute('aria-label',t('partyKick')+' · '+p.name)
      row.append(kick)
    }
    return row
  }
  function lobby(state){
    const host=state.role==='host'
    const details=block('partyLobby')
    const roomCode=el('b','',state.room)
    roomCode.id='partyRoomCode'
    roomCode.translate=false
    const share=block('partyInvite',el('span','',t('partyRoom')),roomCode)
    details.append(share)
    if(host){
      const fallback=textBox('partyInviteURL','',2048)
      fallback.readOnly=fallback.hidden=true
      fallback.setAttribute('aria-label',t('partyManual'))
      const button=action('partyCopy','partyCopy',()=>copy(state,button,fallback))
      share.append(button)
      details.append(fallback)
    }
    details.append(el('p','partyBrief',titleOf(state.settings)))
    if(state.status)details.append(el('p','partyAlert',statusText(state.status)))
    if(state.requests.length){
      const rows=block('partyRequests',el('strong','',t('partyRequests')+' · '+state.requests.length))
      rows.setAttribute('aria-live','polite')
      for(const request of state.requests)rows.append(requestRow(request))
      details.append(rows)
    }
    const members=block('partyMembers')
    for(let i=0;i<4;i++)members.append(seat(state,i))
    members.setAttribute('aria-live','polite')
    details.append(block('partyTeam',el('strong','',t('partyTeam')+' '+state.members.length+'/4'),el('span','',t('partyAuto'))),members)
    const quit=action('partyLeave',host?'partyDisband':'partyLeave',cancel,'alt')
    let primary
    if(host){
      primary=action('partyStart',state.canStart?'partyStart':'partyHold',()=>load===100&&link.start({seed:Math.floor(Math.random()*4294967295)||1}),'primary')
      primary.disabled=!state.canStart
    }else{
      const ready=state.members.find(m=>m.id===state.self)?.ready
      primary=action('partyReady',ready?'partyUnready':'partyReady',()=>load===100&&link.ready(!ready),'primary')
      primary.setAttribute('aria-pressed',!!ready)
      primary.disabled=state.phase!=='lobby'
    }
    loading(primary)
    details.append(block('partyActions',quit,primary))
    return details
  }
  function confirmation(){
    const {kind,id,name}=confirm
    const message=el('p','partyMessage',t(kind+'Ask',name))
    const stay=action('partyStay','cancel',()=>ask(null),'alt')
    const accept=action('partyConfirm',kind,()=>{
      if(kind!=='partyKick')return exit()
      confirm=null
      link.kick(id)
      refresh()
    },'primary')
    return block('partyModal',message,block('partyActions',stay,accept))
  }
  function waiting(state){
    const body=block('partyModal')
    const message=el('p','partyMessage')
    message.setAttribute('role','status')
    body.append(message)
    if(state.phase==='error'){
      message.textContent=statusText(state.status)
      const edit=action('partyEdit','partyEdit',()=>link.leave(),'alt')
      const buttons=block('partyActions',edit)
      if(['network','timeout','unavailable'].includes(state.status))buttons.append(action('partyRetry','retry',()=>link.retry(),'primary'))
      body.append(buttons)
    }else{
      message.textContent=t(state.phase==='waiting'?'partyWaiting':'partyConnecting')
      message.classList.add('waiting')
      if(state.settings)body.append(el('p','partyBrief',titleOf(state.settings)))
      body.append(action('partyCancel','cancel',()=>link.leave(),'alt'))
    }
    return body
  }
  function refresh(reset=false){
    if(!active)return
    const state=link.state
    if(state.phase==='playing')return
    if(confirm&&(state.self<0||confirm.kind==='partyKick'&&!state.members.some(p=>p.id===confirm.id&&p.name===confirm.name)))confirm=null
    const ping=state.ping?state.ping+' ms':''
    const key=JSON.stringify({...state,ping:0,confirm,lang:document.documentElement.lang})
    if(prior===key&&!reset){
      if($('partyPing'))$('partyPing').textContent=ping
      return
    }
    prior=key
    const oldFocus=document.activeElement?.id,top=root.scrollTop
    const heading=el('h2','',t('online'))
    heading.id='partyTitle'
    const closeButton=action('partyClose','close',cancel)
    closeButton.setAttribute('aria-label',t('close'))
    closeButton.textContent='×'
    const signal=el('span','',ping)
    signal.id='partyPing'
    const header=block('partyHeading',heading,signal,closeButton)
    const view=confirm?'confirm':state.phase==='idle'?'setup':state.self>=0?'lobby':'waiting'
    const panel=view==='confirm'?confirmation():view==='setup'?setup():view==='lobby'?lobby(state):waiting(state)
    root.dataset.view=view
    root.replaceChildren(header,panel)
    root.scrollTop=reset?0:top
    const target=confirm?$('partyStay'):oldFocus&&root.contains($(oldFocus))?$(oldFocus):closeButton
    target.focus({preventScroll:true})
  }
  function open(){
    active=true
    if(link.state.phase==='idle'){
      const {mode,arena,level}=profile.options
      settings={mode:isRoyale(mode)?'squad':'coop',arena,level}
      nickname||=t('partyPlayer',100+Math.floor(Math.random()*900))
    }
    refresh(true)
  }
  return {open,close,cancel,link,progress,get invitation(){return !!invitation},refresh}
}
