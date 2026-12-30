import {t} from './language.js'
const groups=[
  ['movement',[
    ['KeyW','doubleSprint'],['KeyS'],['KeyA'],['KeyD'],
    ['Space','doubleFly'],['ShiftLeft','hold'],['ControlLeft','hold']
  ]],
  ['interface',[
    ['AltLeft','hold'],['KeyM'],['KeyR'],['KeyH'],['KeyF'],['F3']
  ]]
]
const codes=groups.flatMap(([,rows])=>rows.map(([code])=>code))
const storeKey='openpolyu.keys.v1'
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
  const values=codes.map(code=>saved?.[code])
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
export function controls(){
  const $=id=>document.getElementById(id)
  const dialog=document.querySelector('dialog')
  const touch=matchMedia('(pointer:coarse)').matches
  const apple=/Mac|iPhone|iPad/.test(navigator.platform)
  let saved
  try{saved=JSON.parse(localStorage.getItem(storeKey))}catch{}
  const bindings=keyMap(saved)
  const buttons=new Map()
  const status=$('keyStatus'),guide=$('guide')
  let selected='',timer
  const seen=new Set()
  function label(action){
    const code=bindings.get(action)||action
    if(code==='Space')return t('spaceKey')
    if(code.startsWith('Alt'))return t(code==='AltLeft'?'left':'right')+(apple?'Option':'Alt')
    return labels[code]||code.replace(/^Key|^Digit/,'').replace('Numpad','Num ')
  }
  function render(){
    for(const [code,button] of buttons){
      const active=code===selected
      button.textContent=active?'…':label(code)
      button.setAttribute('aria-pressed',String(active))
      button.setAttribute('aria-label',t('readKey',t(code),active?t('waiting'):label(code)))
    }
    for(const [id,code] of [['help','KeyH'],['overview','KeyM'],['home','KeyR'],['full','KeyF']]){
      $(id).title=t(touch&&id==='help'?'controls':code)+(touch?'':'  '+label(code))
    }
    if(touch)$('help').setAttribute('aria-label',t('controls'))
  }
  function select(code='',message=''){
    selected=code
    status.textContent=message||t(code?'choose':'keyHint')
    status.toggleAttribute('data-active',!!code)
    render()
  }
  const cancel=()=>select()
  function save(message){
    try{localStorage.setItem(storeKey,JSON.stringify(bindings.snapshot()))}
    catch{message+=t('temporary')}
    select('',message)
    seen.clear()
  }
  function translate(){
    $('bindings').replaceChildren()
    buttons.clear()
    for(const [name,rows] of groups){
      const group=document.createElement('section')
      const heading=document.createElement('h3')
      heading.textContent=t(name)
      group.append(heading)
      for(const [code,note] of rows){
        const row=document.createElement('div')
        row.className='keyRow'
        const title=document.createElement('span')
        title.textContent=t(code)
        if(note){
          const small=document.createElement('small')
          small.textContent=t(note)
          title.append(small)
        }
        const key=document.createElement('button')
        key.type='button'
        key.dataset.action=code
        key.onclick=()=>select(selected===code?'':code)
        buttons.set(code,key)
        row.append(title,key)
        group.append(row)
      }
      if(rows.some(([code])=>code==='AltLeft')){
        const row=document.createElement('div')
        row.className='keyRow'
        const key=document.createElement('kbd')
        key.textContent='Esc'
        row.append(t('paused'),key)
        group.append(row)
      }
      $('bindings').append(group)
    }
    select()
  }
  translate()
  $('resetKeys').onclick=()=>{
    bindings.reset()
    save(t('resetDone'))
  }
  addEventListener('keydown',e=>{
    if(!selected||!dialog.open||$('instructions').hidden)return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.repeat)return
    if(e.code==='Escape'||e.code==='Tab')return cancel()
    if(e.isComposing||e.metaKey||((e.ctrlKey||e.altKey||e.shiftKey)&&!e.code.match(/^(Shift|Alt|Control)/)))return select(selected,t('onlyOne'))
    const other=bindings.bind(selected,e.code)
    if(other===null)return select(selected,t('another'))
    save(other?t('swapped',t(selected),t(other)):t('changed',t(selected),label(selected)))
  },true)
  dialog.addEventListener('close',cancel)
  dialog.addEventListener('cancel',e=>{
    if(selected){e.preventDefault();cancel()}
  })
  dialog.addEventListener('pointerdown',e=>{
    if(selected&&!e.target.closest('[data-action]'))cancel()
  })
  addEventListener('blur',()=>{if(selected)cancel()})
  function hide(){
    clearTimeout(timer)
    guide.hidden=true
    guide.replaceChildren()
  }
  function hint(event){
    if(event==='stop'||event==='return')return hide()
    if(event==='cursor'){
      if(seen.has(event))return
      seen.add(event)
    }
    const once=['enter','walk','jump','fly']
    if(once.includes(event)){
      if(seen.has(event))return
      seen.add(event)
      if(once.slice(once.indexOf(event)+1).some(key=>seen.has(key)))return
    }
    hide()
    const prompts=touch?{
      enter:[['stick'],['swipe']],walk:[['tapJump']],jump:[['tapFly']],fly:[['tapUp'],['tapDown']]
    }:{
      enter:[['KeyW','KeyA','KeyS','KeyD','move'],['look']],
      walk:[['Space','jump'],['hold','ControlLeft','sprintHint']],
      jump:[['double','Space','fly']],
      fly:[['Space','rise'],['ShiftLeft','descend'],['double','Space','land']],
      cursor:[['hold','AltLeft','releaseHint'],['Escape','pause']],
      overview:[['KeyM','back']],free:[['release','AltLeft','restore']]
    }
    if(!prompts[event])return
    for(const parts of prompts[event]){
      if(guide.childElementCount)guide.append(document.createElement('i'))
      const step=document.createElement('span')
      step.className='step'
      for(const part of parts){
        if(codes.includes(part)||part==='Escape'){
          const kbd=document.createElement('kbd')
          kbd.textContent=label(part)
          step.append(kbd)
        }else step.append(t(part))
      }
      guide.append(step)
    }
    guide.hidden=false
    if(event!=='free')timer=setTimeout(hide,3800)
  }
  return {resolve:bindings.resolve,label,hint,translate,editing:()=>!!selected,cancel}
}
