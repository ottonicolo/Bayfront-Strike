const groups=[
  ['移动',[
    ['KeyW','前进','连按两次疾跑'],['KeyS','后退'],['KeyA','向左'],['KeyD','向右'],
    ['Space','跳跃 / 上升','连按两次切换飞行'],['ShiftLeft','潜行 / 下降','按住'],['ControlLeft','疾跑','按住']
  ]],
  ['视角与界面',[
    ['AltLeft','释放鼠标','按住'],['KeyM','俯瞰 / 返回'],['KeyR','回到广场'],['KeyH','键位'],['KeyF','全屏'],['F3','显示帧率']
  ]]
]
const actions=groups.flatMap(([,rows])=>rows)
const names=Object.fromEntries(actions)
const codes=Object.keys(names)
const storeKey='openpolyu.keys.v1'
const aliases={ShiftRight:'ShiftLeft',ControlRight:'ControlLeft'}
const labels={
  Space:'空格',ShiftLeft:'Shift',ControlLeft:'Ctrl',AltLeft:'左 Alt',AltRight:'右 Alt',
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
    if(apple&&code.startsWith('Alt'))return code==='AltLeft'?'左 Option':'右 Option'
    return labels[code]||code.replace(/^Key|^Digit/,'').replace('Numpad','Num ')
  }
  function render(){
    for(const [code,button] of buttons){
      const active=code===selected
      button.textContent=active?'…':label(code)
      button.setAttribute('aria-pressed',String(active))
      button.setAttribute('aria-label',names[code]+'，'+(active?'等待按键':label(code)))
    }
    for(const [id,code] of [['help','KeyH'],['overview','KeyM'],['home','KeyR'],['full','KeyF']]){
      $(id).title=(touch&&id==='help'?'操作':names[code])+(touch?'':'  '+label(code))
    }
    if(touch)$('help').setAttribute('aria-label','操作说明')
  }
  function select(code='',message=''){
    selected=code
    status.textContent=message||(code?'按下新键，Esc 取消':'点击键帽更改按键')
    status.toggleAttribute('data-active',!!code)
    render()
  }
  const cancel=()=>select()
  function save(message){
    try{localStorage.setItem(storeKey,JSON.stringify(bindings.snapshot()))}
    catch{message+='，仅本次生效'}
    select('',message)
    seen.clear()
  }
  for(const [name,rows] of groups){
    const group=document.createElement('section')
    const heading=document.createElement('h3')
    heading.textContent=name
    group.append(heading)
    for(const [code,action,note] of rows){
      const row=document.createElement('div')
      row.className='keyRow'
      const title=document.createElement('span')
      title.textContent=action
      if(note){
        const small=document.createElement('small')
        small.textContent=note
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
      row.append('暂停并释放鼠标',key)
      group.append(row)
    }
    $('bindings').append(group)
  }
  $('resetKeys').onclick=()=>{
    bindings.reset()
    save('已恢复默认键位')
  }
  addEventListener('keydown',e=>{
    if(!selected||!dialog.open||$('instructions').hidden)return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.repeat)return
    if(e.code==='Escape'||e.code==='Tab')return cancel()
    if(e.isComposing||e.metaKey||((e.ctrlKey||e.altKey||e.shiftKey)&&!e.code.match(/^(Shift|Alt|Control)/)))return select(selected,'请按一个键，Esc 取消')
    const other=bindings.bind(selected,e.code)
    if(other===null)return select(selected,'请换一个键，Esc 取消')
    save(other?'已交换「'+names[selected]+'」和「'+names[other]+'」':names[selected]+'已设为 '+label(selected))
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
      enter:['左侧移动','|','右侧转向'],walk:['轻点 ↑ 跳跃'],jump:['双击 ↑ 飞行'],fly:['按住 ↑ 上升','|','按住 ↓ 下降']
    }:{
      enter:['KeyW','KeyA','KeyS','KeyD','移动','|','鼠标转向'],
      walk:['Space','跳跃','|','按住','ControlLeft','疾跑'],
      jump:['双击','Space','飞行'],
      fly:['Space','上升','|','ShiftLeft','下降','|','双击','Space','取消飞行'],
      cursor:['按住','AltLeft','释放鼠标','|','Escape','暂停'],
      overview:['KeyM','返回'],free:['松开','AltLeft','恢复视角']
    }
    if(!prompts[event])return
    for(const part of prompts[event]){
      if(part==='|')guide.append(document.createElement('i'))
      else if(Object.hasOwn(names,part)||part==='Escape'){
        const kbd=document.createElement('kbd')
        kbd.textContent=label(part)
        guide.append(kbd)
      }else guide.append(part)
    }
    guide.hidden=false
    if(event!=='free')timer=setTimeout(hide,3800)
  }
  render()
  return {resolve:bindings.resolve,label,hint,editing:()=>!!selected,cancel}
}
