import {t} from './language.js'
import {legendText} from './polyu-atlas.js'
import {clamp} from './arena.js'
import {MapView,drawChart,areaName,pinName,airborne,course,zoneLabel} from './cartography.js'

const $=id=>document.getElementById(id)
const glyph=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const key=(id,caption,content)=>'<button type="button" id="atlas'+id+'" aria-label="'+t(caption)+'" title="'+t(caption)+'">'+content+'</button>'
const legend=(kind,label)=>'<div><i class="legend-'+kind+'"></i>'+t(label)+'</div>'
const territory=(kind,word=kind)=>'<div><i class="legend-'+kind+'"></i>'+legendText(word)+'</div>'
const digits=n=>String(n).padStart(3,'0')+'°'
function panel(game,touch){
  const royale=game.mode==='royale'
  const team=game.options.mode==='squad'||game.options.mode==='coop'
  const status=areaName(game)
  const badge=royale?game.alive+' '+t('remaining'):t(game.options.mode)
  const allies=team?legend('ally','mapAlly')+(game.online?territory('ping'):''):''
  const mission=royale?legend('safe','safeZone')+legend('next','nextZone')+legend('loot','pickups'):legend('site','mapSite')
  const kind=airborne(game)?'deck':'access'
  const terrain=territory('walkway')+territory('roof')+'<div id="atlasSurface"><i class="legend-'+kind+'"></i>'+legendText(kind)+'</div>'

  return '<div class="atlas-view"><canvas id="atlas" aria-label="'+t('overview')+'"></canvas></div>'+
    '<aside class="atlas-info">'+
      '<div class="atlas-heading"><div><small id="atlasBadge">'+badge+'</small><h2>'+t(game.arena.id)+'</h2></div>'+key('Close','close',glyph('closeX'))+'</div>'+
      '<div class="atlas-location">'+glyph('target')+'<span id="atlasHere">'+status+'</span></div>'+
      (royale?'<div id="atlasZone"></div>':'')+
      '<div class="atlas-legend">'+legend('hero','you')+allies+legend('foe','ping')+mission+terrain+'</div>'+
      '<div class="atlas-way">'+glyph('marker')+'<div aria-live="polite"><b id="atlasPin"></b><span id="atlasDetails"></span></div>'+
         key('Clear','mapClear',glyph('closeX')+'<span>'+t('mapClear')+'</span>')+'</div>'+
      '<div class="atlas-tools">'+key('Minus','mapZoomOut','−')+'<output id="atlasZoom"></output>'+key('Plus','mapZoomIn','+')+
        key('Center','mapCenter',glyph('target'))+key('Fit','mapFit',glyph('frame'))+'</div>'+
      '<div class="atlas-help"><span>'+t('mapPan')+'</span><span>'+t('mapZoom')+'</span>'+
       (touch?'':'<span class="atlas-return"><kbd>Esc</kbd> '+t('close')+'</span>')+'</div>'+
    '</aside>'
}

export function gestures(canvas,view,pin,commit,paint,signal){
  const points=new Map()
  function eventPoint(e){
    const rect=canvas.getBoundingClientRect()
    return {x:(e.clientX-rect.left)*view.w/rect.width,y:(e.clientY-rect.top)*view.h/rect.height}
  }
  function pair(){
    const [a,b]=points.values()
    return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,gap:Math.max(2,Math.hypot(b.x-a.x,b.y-a.y))}
  }
  function down(e){
    e.preventDefault()
    if(e.button===2||e.button===0&&e.ctrlKey&&e.pointerType==='mouse'){commit(null);return}
    if(e.button!==0||points.size>=2)return
    const p=eventPoint(e)
    points.set(e.pointerId,{...p,anchor:p,moved:false,touch:e.pointerType!=='mouse'})
    if(points.size>1)for(const pt of points.values())pt.moved=true
    canvas.setPointerCapture?.(e.pointerId)
  }
  function move(e){
    const point=points.get(e.pointerId)
    if(!point)return
    const p=eventPoint(e)
    const dx=p.x-point.x,dy=p.y-point.y
    if(!point.moved&&Math.hypot(p.x-point.anchor.x,p.y-point.anchor.y)<(point.touch?7:3))return
    point.moved=true
    canvas.classList.add('moving')
    if(points.size>1){
      const start=pair()
      Object.assign(point,p)
      const next=pair()
      view.zoomAt(view.zoom*next.gap/start.gap,start.x,start.y)
      view.shift(next.x-start.x,next.y-start.y)
    }else{
      Object.assign(point,p)
      view.shift(dx,dy)
    }
    paint()
  }
  function up(e){
    const point=points.get(e.pointerId)
    if(!point)return
    points.delete(e.pointerId)
    if(!points.size)canvas.classList.remove('moving')
    if(e.type!=='pointerup'||point.moved)return
    const p=eventPoint(e)
    if(Math.hypot(p.x-point.anchor.x,p.y-point.anchor.y)>(point.touch?7:3))return
    const chosen=view.choice(p.x,p.y,pin(),point.touch)
    if(chosen!==undefined)commit(chosen)
  }
  function wheel(e){
    e.preventDefault()
    const p=eventPoint(e)
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?view.h:1)
    view.zoomAt(view.zoom*Math.exp(-clamp(delta*(e.ctrlKey?.01:.0024),-.47,.47)),p.x,p.y)
    paint()
  }
  canvas.addEventListener('pointerdown',down,{signal})
  canvas.addEventListener('pointermove',move,{signal})
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,up,{signal})
  canvas.addEventListener('contextmenu',e=>{
    e.preventDefault()
    if(e.pointerType!=='touch'&&![...points.values()].some(p=>p.touch)&&pin())commit(null)
  },{signal})
  canvas.addEventListener('wheel',wheel,{passive:false,signal})
}

export function tactical(game,input,base,pin,commit,close,detail,reopen=close){
  const holder=$('tactical')
  const {arena}=game
  holder.removeAttribute('title')
  holder.innerHTML=panel(game,input.touch)
  holder.style.setProperty('--chart-ratio',String(arena.width/arena.depth))
  const canvas=$('atlas'),ctx=canvas.getContext('2d')
  const view=new MapView(arena,1,1)
  const controller=new AbortController(),signal=controller.signal
  let pending=0,refresh=0,aloft=airborne(game)
  const update=(id,words)=>{if($(id).textContent!==words)$(id).textContent=words}
  function paint(){
    if(signal.aborted)return
    if(game.arena!==arena)return reopen()
    const point=pin()
    view.airborne=airborne(game)
    if(aloft!==view.airborne){
      aloft=view.airborne
      const kind=aloft?'deck':'access'
      $('atlasSurface').innerHTML='<i class="legend-'+kind+'"></i>'+legendText(kind)
    }
    drawChart(ctx,base,game,view,point,false,detail)
    if(game.zone)update('atlasZone',zoneLabel(game.zone))
    update('atlasZoom',Number(view.zoom.toFixed(1))+'×')
    if(game.online){
      update('atlasHere',areaName(game))
      if(game.mode==='royale')update('atlasBadge',game.alive+' '+t('remaining'))
    }
    $('atlasMinus').disabled=view.zoom<=1
    $('atlasPlus').disabled=view.zoom>=view.limit
    $('atlasClear').disabled=!point
    holder.classList.toggle('marked',!!point)
    const stat=point?course(game.view.position,point):null
    update('atlasPin',point?stat.metres+' m  ·  '+digits(stat.heading):t('mapPin'))
    update('atlasDetails',point?pinName(game,point):t('mapMark'))
  }
  function redraw(){
    if(!pending)pending=requestAnimationFrame(()=>{pending=0;paint()})
  }
  function resize(){
    if(signal.aborted)return
    const rect=canvas.getBoundingClientRect()
    if(!(rect.width>0&&rect.height>0))return
    const ratio=Math.min(2,globalThis.devicePixelRatio||1,3072/Math.max(rect.width,rect.height))
    canvas.width=Math.round(rect.width*ratio)
    canvas.height=Math.round(rect.height*ratio)
    view.resize(rect.width,rect.height,clamp(Math.min(rect.width,rect.height)*.065,16,26))
    paint()
  }
  $('atlasClose').onclick=close
  $('atlasClear').onclick=()=>commit(null)
  $('atlasCenter').onclick=()=>{view.center(game.view.position);paint()}
  $('atlasFit').onclick=()=>{view.zoomAt(1);paint()}
  $('atlasPlus').onclick=()=>{view.zoomAt(view.zoom*1.5);paint()}
  $('atlasMinus').onclick=()=>{view.zoomAt(view.zoom/1.5);paint()}
  gestures(canvas,view,pin,commit,redraw,signal)
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize)
  observer?.observe(canvas)
  globalThis.addEventListener('resize',resize,{signal})
  globalThis.addEventListener('keydown',e=>{
    if((e.code==='Delete'||e.code==='Backspace')&&!e.metaKey&&!e.ctrlKey){
      e.preventDefault()
      if(!e.repeat&&pin())commit(null)
    }
  },{signal})
  resize()
  if(game.online)refresh=setInterval(()=>{if(!document.hidden)redraw()},125)
  if(!input.touch)$('atlasClose').focus({preventScroll:true})
  return {paint,dispose(){
    controller.abort()
    observer?.disconnect()
    if(refresh)clearInterval(refresh)
    if(pending)cancelAnimationFrame(pending)
    canvas.width=canvas.height=0
    holder.replaceChildren()
  }}
}
