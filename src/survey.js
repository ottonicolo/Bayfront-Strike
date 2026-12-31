import {t} from './language.js'
import {clamp} from './arena.js'
import {paintAtlas} from './map-art.js'
import {MapView,sector,course,pinAt,drawChart,areaName,radarName} from './cartography.js'
import {tactical} from './map-panel.js'
import {building,roofAt} from './places.js'

export {sector}
const $=id=>document.getElementById(id)
const write=(el,text)=>{if(el.textContent!==text)el.textContent=text}

export function indicator(view,pin,arena,stage,width,height){
  const {angle,metres}=course(view.position,pin)
  const heading=angle+view.yaw
  const ground=roofAt(arena,pin.x,pin.z)?.y||arena.elevation(pin.x,pin.z)||view.position.y||0
  const elevation=ground+1.4+clamp(metres*.073,.65,6.7)
  const point=stage.project(pin.x,elevation,pin.z)
  const visible=point&&point.y>54&&point.y<height-70&&point.x>38&&point.x<width-38
  const edge=clamp(width*.09,46,82)
  const x=visible?point.x:width/2+Math.sin(heading)*(width/2-edge)
  let y=visible?point.y:height/2-Math.cos(heading)*height*.281
  if(Math.abs(width/2-x)<40&&Math.abs(height/2-y)<48)y=height*.5-55
  return {x,y,heading,metres,edge:!visible}
}

export function survey(input){
  const canvas=$('radar'),mini=canvas.getContext('2d'),base=document.createElement('canvas')
  const banner=$('course'),turn=banner.querySelector('svg'),distance=banner.querySelector('span')
  const waypoint=document.createElement('div')
  waypoint.id='waypoint'
  waypoint.hidden=true
  waypoint.innerHTML='<svg><use href="#marker"/></svg><svg viewBox="0 0 24 24"><path d="M12 1 22 22 12 17 2 22Z"/></svg><b></b>'
  $('markers').append(waypoint)
  const reach=waypoint.querySelector('b')
  const hint=document.createElement('kbd')
  hint.id='mapKey';$('map').append(hint)
  const detail={texture:null}
  let game,arena,board,report,interactive,overview,local,expires=0,quiet=0,touch
  if(typeof Image!=='undefined'){
    const image=new Image()
    image.decoding='async'
    image.onload=()=>{
      detail.texture=image
      if(!game)return
      paintAtlas(base,game.arena,image)
      map();interactive?.paint()
    }
    image.src='atlas.webp'
  }
  function hintKey(){
    if(input.touch){
      if(!touch)hint.innerHTML='<svg><use href="#frame"/></svg>'
    }else write(hint,input.label('KeyM'))
    touch=input.touch
  }
  function init(next){
    if(next===game&&next.arena===arena)return
    unmap()
    if(next.arena!==arena)paintAtlas(base,next.arena,detail.texture)
    const saved=next!==game&&next.waypoint
    game=next;arena=next.arena;expires=quiet=0
    game.waypoint=saved?pinAt(arena,saved.x,saved.z):null
    const solo=game.mode==='royale',layout=game.arena
    $('pickup').hidden=$('storm').hidden=banner.hidden=waypoint.hidden=true
    if(board){
      board.canvas.width=board.canvas.height=0
      board=report=overview=null
    }
    $('board').replaceChildren()
    canvas.width=344
    canvas.height=solo?344:Math.round(2*(12+160*layout.depth/layout.width))
    local=new MapView(layout,canvas.width/2,canvas.height/2,solo?6:9)
    hintKey()
    if(!solo)return
    local.zoom=local.w/(110*local.fit)
    $('board').innerHTML='<div class="overview"><canvas width="1280" height="1280"></canvas><aside><h3>'+t('campus')+
      '</h3><b></b><span>'+t('inRing')+'</span><span>'+t('nextRing')+'</span><span>'+t('pickups')+'</span><span>'+t('ping')+'</span></aside></div>'
    board=$('board').querySelector('canvas').getContext('2d')
    report=$('board').querySelector('b')
    overview=new MapView(layout,690,690,25)
  }
  function map(){
    hintKey()
    if(game.mode==='royale'){
      const a=game.view,p=a.position,h=!a.inside&&a.place&&building(arena,a.place)
      const span=h?Math.max(28,h.width+15,h.depth+15):110
      const margin=span*.5-3
      local.zoom=local.w/(span*local.fit)
      local.x=clamp(h?h.x:p.x,-arena.width+margin,arena.width-margin)
      local.z=clamp(h?h.z:p.z,-arena.depth+margin,arena.depth-margin)
      write($('place'),radarName(game))
    }
    drawChart(mini,base,game,local,game.waypoint,true)
  }
  function full(){
    drawChart(board,base,game,overview,game.waypoint)
    write(report,areaName(game))
  }
  function set(point){
    game.waypoint=point
    waypoint.hidden=!point
    if(point){
      waypoint.classList.remove('new-pin')
      void waypoint.offsetWidth
      waypoint.classList.add('new-pin')
    }
    map()
    interactive?.paint()
  }
  function pin(next,x,z){
    if(!next?.arena)return false
    const point=pinAt(next.arena,x,z)
    if(!point)return false
    init(next)
    set(point)
    return true
  }
  function clear(next){
    if(next!==game||!game?.waypoint)return false
    set(null)
    return true
  }
  function open(next,stage,close){
    init(next)
    unmap()
    interactive=tactical(next,input,base,()=>next.waypoint,set,close,detail,()=>open(next,stage,close))
  }
  function unmap(){
    interactive?.dispose()
    interactive=null
  }
  function guide(stage){
    const mark=game?.waypoint
    if(!mark||game.view.inside){waypoint.hidden=true;return}
    const p=indicator(game.view,mark,game.arena,stage,innerWidth,innerHeight)
    waypoint.hidden=p.metres<1||game.phase==='between'
    if(waypoint.hidden)return
    waypoint.classList.toggle('edge-pin',p.edge)
    waypoint.style.transform='translate('+Math.round(p.x)+'px,'+Math.round(p.y)+'px) translate(-50%,-50%)'
    if(p.edge)waypoint.style.setProperty('--heading',p.heading+'rad')
    write(reach,p.metres+' m')
  }
  function loot(){
    expires=game.time+1.35
    $('pickup').textContent='+  '+t('resupplied')
  }
  function update(sound){
    const {time:now,zone:r,hero}=game
    const p=hero.position
    const outside=Math.hypot(p.x-r.x,p.z-r.z)>r.radius
    const dx=r.nextX-p.x,dz=r.nextZ-p.z
    const gap=Math.ceil(Math.hypot(dx,dz)-r.nextRadius)
    banner.hidden=gap<=0||!!hero.drop&&hero.drop.stage!=='landed'
    if(gap>0){
      turn.style.transform='rotate('+(Math.atan2(dx,-dz)+hero.yaw)+'rad)'
      write(distance,gap+' m')
      banner.classList.toggle('urgent',outside)
    }
    if(outside&&now>quiet){sound.play('pulse');quiet=now+2.5}
    $('storm').hidden=!outside
    $('pickup').hidden=expires<=now
    return outside
  }
  return {init,map,full,loot,update,guide,open,unmap,pin,clear}
}
