import {bindLobby,languages,lobbyArenas,lobbyLink,lobbyModes,lobbyWords,paintLobby,promotionalDevice,promotionalURL,translateElements} from './lobby-menu.js'

import {posters} from './posters.js'
import {installPickers} from './picker.js'

installPickers()
const $=id=>document.getElementById(id)
const front=$('front'),body=document.body
const options={mode:lobbyModes[0],level:'normal',arena:lobbyArenas[0],lang:'en',...lobbyLink(new URLSearchParams(location.search))}
function translate(){
  const i=languages.indexOf(options.lang)
  const t=k=>lobbyWords[k]?.[i]??k
  document.documentElement.lang=options.lang
  translateElements(front,t)
  return t
}
function preview(){
  for(const node of document.querySelectorAll('body > :not(#sprites,#front,#extract),#front nav button,#front footer,#front .selection,#front .solo :not(img)'))node.remove()
  const select=$('language'),action=$('promoAction'),input=$('promoLink')
  let timer
  function paint(){
    clearTimeout(timer)
    action.dataset.t='copyLink'
    select.value=options.lang
    const t=translate()
    document.title=t('title')
    input.value=promotionalURL(location.href,options.lang)
  }
  select.oninput=select.onchange=()=>{
    if(select.value===options.lang||!languages.includes(select.value))return
    options.lang=select.value
    paint()
  }
  $('promoCopy').onclick=async()=>{
    const value=input.value
    try{
      await navigator.clipboard.writeText(value)
      if(input.value!==value)return
      input.hidden=true
      action.dataset.t='copiedLink'
      translate()
      clearTimeout(timer)
      timer=setTimeout(paint,2200)
    }catch{
      clearTimeout(timer)
      $('promoCopy').hidden=true
      input.hidden=false
      input.focus()
      input.select()
    }
  }
  input.onclick=()=>input.select()
  $('promo').hidden=false
  body.dataset.state='promo'
  body.dataset.loaded='true'
  document.documentElement.style.setProperty('--load-progress','100%')
  paint()
  if(globalThis.POLYU_RELEASE)body.removeAttribute('data-package')
  body.dataset.entry='promo'
}
function launch(){
  const pending=front.pendingLobby={}
  const title=front.querySelector('.titleArt')
  const proof=title.cloneNode(true)
  proof.querySelector('#wordmark').removeAttribute('id')
  proof.setAttribute('aria-hidden','true')
  proof.classList.add('proof')
  title.before(proof)
  document.documentElement.style.setProperty('--load-progress','0%')
  const portraits=$('portraits')
  portraits.slides=posters(portraits,$('launch'),matchMedia('(prefers-reduced-motion: reduce)'))
  let failed=false
  function paint(){
    const t=translate()
    paintLobby(options,t)
    $('action').textContent=t(failed?'retry':'game')
    if(failed)$('details').textContent=t('launchFailed')
  }
  function retry(){
    if(front.pendingLobby!==pending||failed)return
    failed=true
    portraits.slides.stop()
    $('progress').hidden=true
    $('play').disabled=false
    $('play').onclick=()=>{
      const target=new URL(location.href)
      for(const [key,value] of Object.entries(pending))target.searchParams.set(key,value)
      if(pending.mode)target.searchParams.delete('party')
      location.replace(target.href)
    }
    paint()
  }
  bindLobby(()=>options,patch=>{
    Object.assign(pending,patch)
    Object.assign(options,patch)
    paint()
  })
  paint()
  body.dataset.entry='desktop'
  const entry=$('launch')
  for(const file of entry.dataset.styles.split(' ')){
    const css=document.createElement('link')
    css.rel='stylesheet'
    css.href=new URL(file,entry.src).href
    document.head.append(css)
  }
  const client=document.createElement('script')
  client.id='client'
  if(!globalThis.POLYU_RELEASE)client.type='module'
  client.src=new URL(entry.dataset.client,entry.src).href
  client.addEventListener('error',retry,{once:true})
  client.addEventListener('load',retry,{once:true})
  document.head.append(client)
}
if(promotionalDevice(navigator,query=>matchMedia(query)))preview()
else if(!body.hasAttribute('data-package')||globalThis.POLYU_RELEASE)launch()
