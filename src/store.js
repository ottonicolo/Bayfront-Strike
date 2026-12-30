import {fitting} from './fitting.js'
import {t,languages} from './language.js'
import {looks,slots,sizes,cost,quote} from './wardrobe.js'
import {dyeColors,fxColors} from './suit-colors.js'

const $=id=>document.getElementById(id)
const names={
  face:['Kai Idris Raj Ellis Rin Nia Tara Ada','凯 伊德里斯 拉杰 埃利斯 凛 妮娅 塔拉 艾达','凱 伊德里斯 拉傑 艾利斯 凜 妮雅 塔拉 艾達'],
  head:['Ranger Scout Rescue Sentinel Alpine Pilot Veil Coast','野战盔 侦察帽 救援兜帽 防爆盔 织帽 飞行盔 防沙头巾 海岸盔','野戰盔 偵察帽 救援兜帽 防爆盔 織帽 飛行盔 防沙頭巾 海岸盔'],
  body:['Field Lifeline Patrol Bastion Summit Flight Medic Diver','战术背心 救生衣 巡逻夹克 重装护甲 登山外套 飞行服 急救服 潜水服','戰術背心 救生衣 巡邏夾克 重裝護甲 登山外套 飛行服 急救服 潛水服'],
  pack:['Daypack Radio Oxygen Aegis Expedition Chute Trauma Hydro','轻装包 电台 氧气瓶 护盾包 远征包 伞包 急救包 水袋','輕裝包 電台 氧氣瓶 護盾包 遠征包 傘包 急救包 水袋'],
  pants:['Cargo Sprint Utility Guard Ridge Crew Response Wetsuit','工装裤 轻便裤 勤务裤 重装裤 攀登裤 机组裤 救援裤 潜水裤','工裝褲 輕便褲 勤務褲 重裝褲 攀登褲 機組褲 救援褲 潛水褲'],
  fx:['None Aurora Solar Arc Violet Ember Prism Frost','无 极光 日冕 电弧 紫晕 余烬 棱镜 霜雪','無 極光 日冕 電弧 紫暈 餘燼 稜鏡 霜雪'],
  dye:['Slate Olive Sand Ash Coral Lagoon Cobalt Iris Carbon Ivory Amber Berry Pine Copper Glacier Rose',
    '石板灰 橄榄 沙色 浅灰 珊瑚 潟湖 钴蓝 鸢尾 炭黑 象牙 琥珀 莓红 松绿 赤铜 冰川 玫瑰',
    '石板灰 橄欖 沙色 淺灰 珊瑚 潟湖 鈷藍 鳶尾 炭黑 象牙 琥珀 莓紅 松綠 赤銅 冰川 玫瑰']
}
const localized=Object.fromEntries(Object.entries(names).map(([category,rows])=>[category,rows.map(row=>row.split(' '))]))
const label=(key,i)=>localized[key][Math.max(0,languages.indexOf(document.documentElement.lang))][i]
const same=(a,b)=>slots.every(key=>a[key]===b[key])
const pages=['sets',...slots]
const zero=n=>String(n+1).padStart(3,'0')
const titleOf=(kind,i)=>kind==='sets'?label('body',looks[i].body)+' '+zero(i):label(kind,i)
const caption=(key,i)=>t(key+'Tab')+' · '+label(key,i)
function art(key,i){
  const card=document.createElement('i')
  card.className='tileArt thumbnail-'+key
  if(key==='dye')card.style.setProperty('--dye',dyeColors[i])
  else card.style.backgroundPosition=(i%4*100/3)+'% '+(i>=4?100:0)+'%'
  return card
}

export function followTile(grid){
  let item=null
  function reveal(){
    if(!item||!grid.clientHeight)return
    const tile=item.getBoundingClientRect(),box=grid.getBoundingClientRect()
    if(tile.top<box.top-.5||tile.bottom>box.bottom+.5){
      grid.scrollTop+=(tile.top+tile.bottom-box.top-box.bottom)*.5
    }
  }
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(reveal):null
  function stop(){
    observer?.disconnect()
    item=null
  }
  function track(){
    stop()
    const next=grid.querySelector('[aria-pressed=true]')
    if(!next)return
    item=next
    reveal()
    observer?.observe(grid)
    observer?.observe(next)
    grid.ownerDocument?.fonts?.ready?.then(()=>{if(item===next)reveal()})
  }
  for(const event of ['wheel','pointerdown','keydown'])grid.addEventListener(event,stop,{passive:true})
  return {track,stop}
}

export function store(profile,changed){
  const grid=$('merch'),tabs=$('sections'),traits=$('traits')
  const follow=followTile(grid)
  const action=$('unlock'),reset=$('undoLook'),filter=$('inventory')
  const finish=$('finishFilter')
  let active=false,owned=false,category='sets',preview,loading,draft,entries=[]
  const price=(k,i)=>k==='sets'?quote(profile.locker,looks[i]):cost(profile.locker,k,i)
  function finishes(){
    finish.hidden=category!=='sets'
    if(finish.hidden)return
    const selected=finish.value,totals=new Array(sizes.fx).fill(0)
    for(let i=0;i<looks.length;i++)if(!owned||!price('sets',i))totals[looks[i].fx]++
    const options=[new Option(t('allSets')+' · '+totals.reduce((a,b)=>a+b,0),'')]
    for(let i=0;i<totals.length;i++){
      if(totals[i])options.push(new Option((i?label('fx',i):t('staticSets'))+' · '+totals[i],String(i)))
    }
    finish.replaceChildren(...options)
    if(options.some(o=>o.value===selected))finish.value=selected
  }
  const matches=look=>!finish.value||String(look.fx)===finish.value
  function choose(key,index){
    if(key==='sets')draft={...looks[index]}
    else draft[key]=index
    draw()
    follow.track()
  }
  function draw(refocus=false){
    const locker=profile.locker,due=quote(locker,draft),current=same(draft,locker.worn)
    const set=looks.findIndex(look=>same(look,draft))
    $('itemName').textContent=category!=='sets'?label(category,draft[category]):set>=0?titleOf('sets',set):t('customLook')
    $('coins').textContent=locker.balance.toLocaleString('en-US')
    traits.replaceChildren()
    for(const k of slots){
      const chip=document.createElement('button')
      chip.className='chip'
      chip.dataset.missing=cost(locker,k,draft[k])>0
      chip.title=caption(k,draft[k])
      chip.setAttribute('aria-label',chip.title)
      chip.append(art(k,draft[k]))
      chip.onclick=()=>openTab(k)
      traits.append(chip)
    }
    for(const {tile,key,i} of entries){
      const selected=key==='sets'?set===i:draft[key]===i
      tile.setAttribute('aria-pressed',selected)
    }
    const afford=due<=locker.balance
    reset.disabled=current
    action.disabled=current||!afford
    action.firstElementChild.textContent=current?t('savedLook'):!afford?t('needCoins',due-locker.balance):t(due?'buyLook':'applyLook')
    action.lastElementChild.textContent=due?due+' CR':''
    action.classList.toggle('owned',!due)
    $('earn').textContent=t(profile.durable?'earnLocal':profile.offline?'memory':'earnWeb')
    preview?.dress(draft,category,refocus)
  }
  function tile(key,i){
    if(key==='sets'&&!matches(looks[i]))return
    const due=price(key,i)
    if(owned&&due)return
    const el=document.createElement('button'),name=document.createElement('b'),costTag=document.createElement('span')
    const set=key==='sets'?looks[i]:null
    const fx=set?.fx??(key==='fx'?i:0)
    const tint=fx?fxColors[fx]:(key==='dye'?dyeColors[i]:set?dyeColors[set.dye]:'#9daeb8')
    el.type='button'
    el.dataset.choice=i;el.dataset.kind=key
    el.className='merchTile'+(fx?' powered':'')
    el.style.setProperty('--accent',tint)
    if(set){
      const code=document.createElement('em')
      code.textContent=zero(i)
      const outfit=document.createElement('i')
      outfit.className='kitCard'
      outfit.append(art('body',set.body),art('head',set.head))
      if(fx)outfit.append(art('fx',set.fx))
      outfit.append(code)
      el.append(outfit)
      el.style.setProperty('--dye',dyeColors[set.dye])
    }else el.append(art(key,i))
    name.textContent=set?label('dye',set.dye):label(key,i)
    costTag.textContent=due?due+' CR':t('owned')
    costTag.className=due?'price':'paid'
    el.append(name,costTag)
    const info=titleOf(key,i)+(set?' · '+label('dye',set.dye)+' · '+label('fx',set.fx):'')
    el.title=info
    el.setAttribute('aria-label',info+' · '+costTag.textContent)
    el.onclick=()=>choose(key,i)
    entries.push({tile:el,key,i})
    grid.append(el)
  }
  function populate(reveal=true){
    follow.stop()
    const top=grid.scrollTop
    const prev=grid.querySelector(':focus')?.dataset.choice
    entries=[]
    grid.replaceChildren()
    finishes()
    const n=category==='sets'?looks.length:sizes[category]
    for(let i=0;i<n;i++)tile(category,i)
    draw(reveal)
    if(!reveal)grid.scrollTop=top
    else{
      grid.scrollTop=0
      follow.track()
    }
    if(prev!==undefined)grid.querySelector('[data-choice="'+prev+'"]')?.focus({preventScroll:true})
  }
  function openTab(key){
    category=key
    for(const button of tabs.children)button.setAttribute('aria-pressed',button.dataset.category===key)
    tabs.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
    populate()
  }
  function open(outfit){
    active=true
    owned=false
    finish.value=''
    filter.setAttribute('aria-pressed','false')
    draft={...(outfit??profile.locker.worn)}
    tabs.replaceChildren()
    for(const key of pages){
      const b=document.createElement('button')
      b.dataset.category=key
      b.textContent=t(key+'Tab')
      b.onclick=()=>openTab(key)
      tabs.append(b)
    }
    openTab('sets')
    $('suitLoading').hidden=!!preview
    if(preview){preview.start(draft,category);return}
    if(loading)return
    loading=fitting($('mirror')).then(model=>{
      preview=model
      $('suitLoading').hidden=true
      if(active)preview.start(draft,category)
    }).catch(e=>{
      loading=null
      $('suitLoading').textContent=t('resetGL')
      console.error(e)
    })
  }
  function close(){
    active=false
    follow.stop()
    preview?.stop()
    grid.replaceChildren()
    entries=[]
  }
  $('spin').onclick=()=>preview?.spin()
  finish.onchange=()=>populate()
  $('mix').onclick=()=>{
    const choices=looks.filter(item=>!same(item,draft)&&(category!=='sets'||matches(item))&&(!owned||!quote(profile.locker,item)))
    if(owned){
      finish.value=''
      const next={...draft}
      for(const k of slots){
        const picks=Array.from({length:sizes[k]},(_,i)=>i).filter(i=>!cost(profile.locker,k,i))
        next[k]=picks[Math.floor(picks.length*Math.random())]
      }
      draft=next
    }else if(choices.length){
      if(category!=='sets')finish.value=''
      draft={...choices[Math.floor(choices.length*Math.random())]}
    }
    openTab('sets')
  }
  filter.onclick=()=>{
    owned=!owned
    filter.setAttribute('aria-pressed',owned)
    if(owned)draft={...profile.locker.worn}
    populate()
  }
  reset.onclick=()=>{finish.value='';draft={...profile.locker.worn};populate()}
  action.onclick=()=>{
    if(!active||action.disabled||!profile.dress(draft))return
    changed()
    populate(false)
  }
  return {open,close}
}
