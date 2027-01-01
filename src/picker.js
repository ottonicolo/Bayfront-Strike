import {portraitCell,humans} from './species.js'

let active=null
const $=id=>document.getElementById(id)
function close(){
  if(!active)return
  const {menu,owner,abort}=active
  active=null
  abort.abort()
  menu.remove()
  owner.removeAttribute('aria-controls')
  owner.removeAttribute('aria-activedescendant')
  owner.setAttribute('aria-expanded','false')
}
function expand(owner){
  if(owner.disabled||!owner.options.length)return
  if(active?.owner===owner){close();return}
  close()
  const choices=Array.from(owner.options)
  const menu=document.createElement('div'),abort=new AbortController()
  const listen=(node,event,run,capture=false)=>node.addEventListener(event,run,{capture,signal:abort.signal})
  menu.id='choicePopup'
  menu.dataset.owner=owner.id
  menu.setAttribute('role','listbox')
  menu.setAttribute('aria-label',owner.getAttribute('aria-label')||owner.dataset.caption)
  active={menu,owner,abort}
  owner.setAttribute('aria-controls',menu.id)
  owner.setAttribute('aria-expanded','true')
  owner.focus({preventScroll:true})
  let pos=Math.max(0,choices.findIndex(q=>q.value===owner.value))
  function highlight(j,scroll=true){
    pos=(j+choices.length)%choices.length
    for(let k=0;k<choices.length;k++)menu.children[k].classList.toggle('pointer',k===pos)
    const item=menu.children[pos]
    owner.setAttribute('aria-activedescendant',item.id)
    if(!scroll)return
    if(item.offsetTop<menu.scrollTop)menu.scrollTop=item.offsetTop
    if(item.offsetTop+item.clientHeight>menu.scrollTop+menu.clientHeight)menu.scrollTop=item.offsetTop+item.clientHeight-menu.clientHeight
  }
  function commit(k){
    const value=choices[k].value
    close()
    owner.focus({preventScroll:true})
    if(value===owner.value)return
    owner.value=value
    owner.dispatchEvent(new Event('input',{bubbles:true}))
    owner.dispatchEvent(new Event('change',{bubbles:true}))
  }
  choices.forEach((option,i)=>{
    const row=document.createElement('div')
    row.id='option-'+owner.id+'-'+i
    row.setAttribute('role','option')
    row.setAttribute('aria-selected',option.value===owner.value)
    row.dataset.value=option.value
    row.textContent=option.textContent
    if(owner.id==='species'){
      const icon=document.createElement('i')
      icon.setAttribute('aria-hidden','true')
      portraitCell(icon,humans+i)
      row.prepend(icon)
    }
    if(owner.id==='divinity'){
      const icon=document.createElement('i')
      icon.className='celestialFace'
      icon.setAttribute('aria-hidden','true')
      row.dataset.deity=option.value
      row.prepend(icon)
    }
    row.onpointermove=e=>{if(e.pointerType==='mouse'&&pos!==i)highlight(i,false)}
    row.onmousedown=e=>e.preventDefault()
    row.onclick=()=>commit(i)
    menu.append(row)
  })
  document.body.append(menu)
  function locate(){
    if(!owner.isConnected||!owner.getClientRects().length){close();return}
    const box=owner.getBoundingClientRect(),margin=10,gap=8
    const down=innerHeight-box.bottom-margin-gap,up=box.top-margin-gap
    const below=down>=Math.min(menu.scrollHeight+4,324)||down>=up
    const width=Math.min(innerWidth-2*margin,Math.max(box.width,menu.scrollWidth+9,owner.id==='language'?172:174))
    const left=owner.id==='language'||box.left>innerWidth*.58?box.right-width:box.left
    menu.style.width=width+'px'
    menu.style.left=Math.round(Math.max(margin,Math.min(innerWidth-width-margin,left)))+'px'
    menu.style.maxHeight=Math.max(64,Math.min(below?down:up,342))+'px'
    menu.style.top=Math.round(below?box.bottom+gap:box.top-gap-menu.offsetHeight)+'px'
    highlight(pos)
  }
  locate()
  listen(window,'resize',locate)
  listen(window,'scroll',e=>{if(e.target!==menu)locate()},true)
  listen(document,'pointerdown',e=>{if(!menu.contains(e.target)&&!owner.contains(e.target))close()},true)
  listen(document,'focusin',e=>{if(!owner.contains(e.target)&&!menu.contains(e.target))close()},true)
  listen(window,'blur',close)
  let search='',last=0
  listen(window,'keydown',e=>{
    if(e.key==='Tab'){close();return}
    if(e.metaKey||e.ctrlKey||e.altKey)return
    e.preventDefault();e.stopImmediatePropagation()
    if(e.key==='Escape')close()
    else if(e.key==='Enter'||e.key===' '){if(!e.repeat)commit(pos)}
    else if(e.key==='Home')highlight(0)
    else if(e.key==='End')highlight(choices.length-1)
    else if(e.key==='ArrowDown'||e.key==='ArrowUp')highlight(pos+(e.key==='ArrowDown'?1:-1))
    else if(e.key==='PageUp'||e.key==='PageDown')highlight(Math.max(0,Math.min(choices.length-1,pos+(e.key==='PageUp'?-5:5))))
    else if(e.key.length===1){
      const now=performance.now()
      search=(now-last<650?search:'')+e.key.toLowerCase()
      last=now
      const j=choices.findIndex(o=>o.textContent.toLowerCase().startsWith(search))
      if(j>=0)highlight(j)
    }
  },true)
}
export function installPickers(){
  if(!globalThis.customElements||customElements.get('game-choice'))return
  customElements.define('game-choice',class extends HTMLElement{
    constructor(){
      super()
      this.watch=new MutationObserver(()=>this.refresh())
      this.addEventListener('click',()=>expand(this))
      this.addEventListener('keydown',e=>{
        if(![' ','ArrowDown','ArrowUp','Enter','Home','End'].includes(e.key))return
        e.preventDefault()
        if(!e.repeat)expand(this)
      })
    }
    connectedCallback(){
      this.setAttribute('role','combobox')
      this.setAttribute('aria-haspopup','listbox')
      this.setAttribute('aria-expanded','false')
      this.tabIndex=this.disabled?-1:0
      this.refresh()
      this.watch.observe(this,{childList:true,subtree:true,characterData:true})
    }
    disconnectedCallback(){
      this.watch.disconnect()
      if(active?.owner===this)close()
    }
    get options(){return this.children}
    get disabled(){return this.hasAttribute('disabled')}
    set disabled(value){
      this.toggleAttribute('disabled',!!value)
      this.tabIndex=value?-1:0
      this.setAttribute('aria-disabled',String(!!value))
      if(value&&active?.owner===this)close()
    }
    get value(){
      const list=Array.from(this.children)
      const match=list.find(o=>o.value===this.dataset.value)??list.find(o=>o.hasAttribute('selected'))??list[0]
      return match?.value??''
    }
    set value(v){this.dataset.value=String(v);this.refresh()}
    refresh(){
      const value=this.value
      const option=Array.from(this.children).find(o=>o.value===value)
      if(!option)return
      this.dataset.value=value
      this.dataset.caption=option.textContent
      this.setAttribute('aria-valuetext',option.textContent)
      if(this.parentElement?.matches('label')&&!this.hasAttribute('data-label')){
        const title=this.parentElement.querySelector('span')?.textContent
        if(title)this.setAttribute('aria-label',title)
      }
      if(active?.owner===this)close()
    }
  })
}
