import test from 'node:test'
import assert from 'node:assert/strict'
import {arenas,getArena} from '../src/arena.js'
import {createGame,rules} from '../src/battle.js'
import {skipDrop,dropPlane,dropRules,dropTarget} from '../src/drop.js'
import {course,drawChart,MapView,peerPins,pinAt,sector,tracked,zoneLabel} from '../src/cartography.js'
import {buildings as houses,indoorPoint} from '../src/places.js'
import {paintAtlas,walkways,levelEdges} from '../src/map-art.js'
import {gestures} from '../src/map-panel.js'
import {indicator} from '../src/survey.js'
import {hud,measure} from '../src/hud.js'
import {languages,t,translate} from '../src/language.js'
import {landmarks,mapLabels,locationName,localName,bearing,legendText} from '../src/polyu-atlas.js'
import {cores,buildings,flights} from '../src/polyu-outlines.js'
import {stepHeight} from '../src/podium.js'
import {readFileSync} from 'node:fs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
function recording(){
  const counts=new Map(),words=[],colors=new Set()
  const canvas={width:0,height:0,getContext:()=>g}
  const g=new Proxy({canvas},{get(obj,key){
    if(key in obj)return obj[key]
    return obj[key]=(...args)=>{
      for(const n of args)if(typeof n==='number'&&!Number.isFinite(n))assert.fail(key+' received '+n)
      counts.set(key,(counts.get(key)||0)+1)
      if(key==='createLinearGradient')return {addColorStop(){}}
      if(key==='fillText')words.push(args[0])
      if((key==='fillRect'||key==='fill')&&typeof obj.fillStyle==='string')colors.add(obj.fillStyle)
      if(key==='stroke'&&typeof obj.strokeStyle==='string')colors.add(obj.strokeStyle)
    }
  }})
  return {g,canvas,counts,words,colors}
}

for(const id of [...arenas,'campus'])test(id+' maps every corner, landmark and waypoint in both directions on portrait and widescreen displays',()=>{
  const a=getArena(id)
  for(const [w,h] of [[148,205],[721,714],[348,505],[320,185],[1438,807]]){
    const v=new MapView(a,w,h,14)
    for(const x of [-a.width,a.width])for(const z of [-a.depth,a.depth]){
      const px=v.px(x),py=v.py(z)
      assert.ok(px>=13.99&&py>=13.99&&px<=w-13.99&&py<=h-13.99)
      const pin=v.choice(px,py,null)
      close(pin.x,x);close(pin.z,z)
    }
    assert.equal(v.choice(-28,0,null),undefined)
    const at=v.point(.46*w,.58*h)
    v.zoomAt(4,.46*w,.58*h)
    close(v.px(at.x),.46*w);close(v.py(at.z),.58*h)
    const pin=v.choice(v.px(at.x),v.py(at.z),null)
    assert.equal(v.choice(v.px(pin.x),v.py(pin.z)-16,pin),null)
    assert.equal(v.choice(v.px(pin.x)+6,v.py(pin.z)+5,pin,true),null)
    v.center(a.nodes[0])
    v.shift(-10000,10000)
    assert.ok(v.px(a.width)>=w-v.pad-.01&&v.py(-a.depth)<=v.pad+.01)
    for(const b of a.nodes){
      const p=v.point(v.px(b.x),v.py(b.z))
      close(p.x,b.x);close(p.z,b.z)
    }
    v.zoomAt(0);close(v.zoom,1);close(v.x,0);close(v.z,0)
    v.resize(h,w)
    const q=v.point(h/2,w/2)
    close(q.x,0);close(q.z,0)
  }
})

test('Real campus landmarks, cores and inset areas keep their names and coordinates in all three languages',context=>{
  const arena=getArena('campus')
  globalThis.document={querySelectorAll:()=>[],documentElement:{}}
  context.after(()=>{
    translate('en')
    delete globalThis.document
  })
  assert.ok(buildings.length>=60&&flights.length>=100&&landmarks.length>=40)
  assert.deepEqual(cores.map(([c])=>c),[...'ABCDEFGHJPQRSTU'])
  const names=[
    [-6,74,'University Square','大学广场','大學廣場'],
    [-68,-113,'Innovation Tower','赛马会创新楼','賽馬會創新樓'],
    [43,61,'Pao Yue-Kong Library','包玉刚图书馆','包玉剛圖書館'],
    [1,4,'Li Ka Shing Tower','李嘉诚楼','李嘉誠樓'],
    [-118,171,'Main Entrance','主校门','主校門']
  ]
  for(const [i,lang] of languages.entries()){
    translate(lang)
    for(const [u,v,...expected] of names){
      const p={x:u-arena.campusCenter[0],z:v-arena.campusCenter[1]}
      assert.equal(locationName(arena,p),expected[i])
      assert.match(sector(arena,p),/^[A-E][1-7] · /)
    }
    for(const [letter,u,v] of cores){
      const p={x:u-arena.campusCenter[0],z:v-arena.campusCenter[1]}
      assert.equal(locationName(arena,p),i?letter+' 座':'Core '+letter)
    }
    for(const id of ['campus',...arenas]){
      const entries=mapLabels(getArena(id))
      assert.equal(new Set(entries.map(localName)).size,entries.length)
    }
    for(const entry of landmarks){
      const {x,z}=entry
      assert.ok(localName(entry).length>0)
      for(const id of [...arenas,'campus']){
        const a=getArena(id)
        const p=pinAt(a,x-a.campusCenter[0],z-a.campusCenter[1])
        if(p)assert.equal(locationName(a,p),localName(entry))
      }
    }
    for(const key of ['walkway','roof','stairs','ping'])assert.ok(legendText(key).length>0)
  }
})

test('All eight campus area and mode combinations draw colored maps with and without the paper texture',()=>{
  for(const id of [...arenas,'campus']){
    const arena=getArena(id)
    const layer=recording()
    paintAtlas(layer.canvas,arena,null)
    assert.ok(layer.counts.get('lineTo')>100&&layer.counts.get('fill')>20)
    assert.ok(layer.colors.size>12)
    assert.equal(layer.counts.get('drawImage'),undefined)
    paintAtlas(layer.canvas,arena,{})
    assert.equal(layer.counts.get('drawImage'),1)
    assert.ok(Math.abs(layer.canvas.width/layer.canvas.height-arena.width/arena.depth)<.001)
    for(const mode of id==='campus'?['royale','squad']:['campaign','coop']){
      const game=createGame({arena:id==='campus'?'canopy':id,mode},271)
      const view=new MapView(arena,540,720,25)
      const ctx=recording()
      ctx.canvas.width=1080;ctx.canvas.height=1440
      const pin={x:2,z:-12}
      const draw=small=>drawChart(ctx.g,layer.canvas,game,view,pin,small)
      draw(false)
      assert.ok(ctx.words.includes(course(game.hero.position,pin).metres+' m'))
      assert.ok(ctx.words.includes('N'))
      if(game.mode==='relay')assert.ok(ctx.words.includes('A')&&ctx.words.includes('B'))
      if(game.mode==='royale'){
        assert.ok(ctx.words.includes('UNIVERSITY')||ctx.words.includes('LIBRARY')||ctx.words.includes('INNOVATION'))
        assert.ok(game.zone.r>game.zone.next.r)
        assert.ok(ctx.colors.has('#132b3cbe'))
      }
      view.center(game.hero.position)
      draw(false);draw(true)
      assert.equal(ctx.counts.get('drawImage'),3)
      assert.equal(ctx.counts.get('save'),ctx.counts.get('restore'))
    }
  }
})

test('Zone boundaries follow the campus map and rotated indoor floor plans until the last ring closes',()=>{
  const game=createGame({mode:'squad'},273),a=game.hero
  skipDrop(game)
  const h=houses(game.arena).find(q=>Math.abs(q.plan.c-1)>.5)
  const p=indoorPoint(h,0,0),next=indoorPoint(h,2,0)
  game.zone={...p,r:4,next:{...next,r:1}}
  a.position.set(p.x,h.base,p.z)
  for(const mini of [true,false]){
    const v=new MapView(game.arena,344,344,6)
    v.center(p);v.zoomAt(6)
    for(const inside of [true,false]){
      a.inside=inside;a.place=inside?h.id:0
      const {g,colors}=recording(),arcs=[]
      let last
      g.arc=(...args)=>{last=args}
      const stroke=g.stroke
      g.stroke=()=>{
        if(g.strokeStyle==='#063548c9'||g.strokeStyle==='#132b3cbe')arcs.push(last)
        stroke()
      }
      drawChart(g,{},game,v,null,mini)
      assert.ok(colors.has('#b13f3859')&&colors.has('#063548c9')&&colors.has('#132b3cbe'))
      const [x,y,r]=arcs[0],[nx,ny,nr]=arcs[1]
      close(r,4*nr)
      if(mini&&inside){
        close(ny,y)
        close(nx-x,2*nr)
      }else{
        close(x,v.px(p.x));close(y,v.py(p.z))
        close(nx,v.px(next.x));close(ny,v.py(next.z))
      }
    }
  }
  game.zone.r=game.zone.next.r=0
  const screen=recording()
  drawChart(screen.g,{},game,new MapView(game.arena,530,720),null)
  assert.ok(screen.colors.has('#b13f3859'))
  assert.ok(!screen.colors.has('#063548c9')&&!screen.colors.has('#132b3cbe'))
})

test('A pin stays inside the level and provides a direction when it leaves the screen',()=>{
  const a=getArena('campus')
  for(const n of [Number.NaN,Infinity,-Infinity,217,-220,'1',null])assert.equal(pinAt(a,n,0),null)
  const view={position:{x:0,z:0},yaw:0}
  const front={project:()=>({x:216,y:147})}
  const behind={project:()=>null}
  const north=indicator(view,{x:0,z:-92},a,front,720,450)
  assert.ok(!north.edge&&north.metres===92&&north.x===216)
  const south=indicator(view,{x:0,z:28},a,behind,720,450)
  assert.ok(south.edge&&south.y>225)
  const east=indicator(view,{x:22,z:0},a,behind,720,450)
  assert.ok(east.edge&&east.x>360)
  view.yaw=Math.PI
  const west=indicator(view,{x:22,z:0},a,behind,720,450)
  assert.ok(west.edge&&west.x<360)
  assert.equal(course(view.position,{x:-2,z:-2}).heading,331)
  for(let degrees=0;degrees<360;degrees+=30){
    const angle=degrees*Math.PI/180-bearing
    assert.equal(course(view.position,{x:Math.sin(angle),z:-Math.cos(angle)}).heading,degrees)
  }
})

test('The map never reveals unspotted opponents, distant firing or a dead teammate',()=>{
  const game=createGame({mode:'royale'},9029),p=game.hero.position,a=game.actors[1]
  skipDrop(game)
  a.spotted=1.2;a.position.set(p.x+58,0,p.z)
  assert.ok(!tracked(game,a))
  a.position.set(p.x+47,0,p.z)
  assert.ok(tracked(game,a))
  a.spotted=0
  assert.ok(!tracked(game,a))
  for(const mode of ['squad','coop','campaign']){
    const team=createGame({mode},232)
    skipDrop(team)
    const mates=team.actors.filter(a=>a!==team.hero&&a.team===team.hero.team)
    assert.equal(mates.length,mode==='campaign'?0:3)
    for(const mate of mates){
      mate.position.set(team.hero.position.x+100,0,team.hero.position.z)
      assert.ok(tracked(team,mate))
      mate.alive=false
      assert.ok(!tracked(team,mate))
    }
    const rival=team.actors.find(a=>a.team!==team.hero.team)
    rival.position.copy(team.hero.position)
    assert.ok(!tracked(team,rival))
    rival.spotted=1
    assert.ok(tracked(team,rival))
    assert.ok(!tracked(team,team.view))
  }
})

test('Shared pins remain distinct on the mini and full maps, including coincident and off-screen marks',()=>{
  for(const mode of ['squad','coop']){
    const g=createGame({mode},279)
    const peers=g.actors.filter(a=>a!==g.hero&&a.team===g.hero.team)
    const rival=g.actors.find(a=>a.team!==g.hero.team)
    for(const mini of [true,false]){
      const v=new MapView(g.arena,mini?172:530,mini?172:720,mini?6:18)
      const pad=mini?6:10
      for(const edge of [false,true]){
        const pin=edge?{x:g.arena.width,z:-g.arena.depth}:{x:0,z:0}
        v.zoomAt(edge?v.limit:1)
        g.pings=[{id:g.hero.id,...pin},{id:rival.id,...pin},{id:peers[0].id,x:Infinity,z:0}]
        assert.equal(peerPins(g,v,pin,mini).length,0)
        g.pings=peers.map(p=>({id:p.id,...pin}))
        const spots=peerPins(g,v,pin,mini)
        assert.equal(spots.length,3)
        for(const mark of spots){
          assert.equal(mark.edge,edge)
          assert.ok(mark.x>=pad&&mark.y>=pad&&mark.x<=v.w-pad&&mark.y<=v.h-pad)
          assert.ok(Math.abs(mark.x-mark.point.x)>=(mini?22:35)||Math.abs(mark.y-mark.point.y)>=(mini?40:60))
          for(const other of spots)if(other!==mark)assert.ok(Math.hypot(other.x-mark.x,other.y-mark.y)>=pad*2)
        }
      }
    }
  }
})

test('Clicks, touch, drag, pinch, cancel and wheel gestures preserve or clear the waypoint deliberately',()=>{
  const scene=new MapView(getArena('campus'),400,400,20)
  const events=new Map()
  const canvas={classList:{add(){},remove(){}},getBoundingClientRect:()=>({width:400,height:400,left:21,top:14}),
    addEventListener:(name,fn)=>events.set(name,fn)}
  let marker=null,count=0
  gestures(canvas,scene,()=>marker,next=>{marker=next;count++},()=>{})
  const send=(type,x,y,id=1,button=0)=>events.get(type)({type,clientX:x+21,clientY:y+14,pointerId:id,
    button,pointerType:id===1?'mouse':'touch',deltaY:-240,deltaMode:0,preventDefault(){}})
  const tap=(x,y,id=1)=>{send('pointerdown',x,y,id);send('pointerup',x,y,id)}
  tap(180,172)
  close(scene.px(marker.x),180)
  tap(180,156)
  assert.equal(marker,null)
  tap(112,98,2)
  const original=marker
  send('wheel',200,200)
  assert.ok(scene.zoom>1)
  send('pointerdown',100,100);send('pointermove',144,144);send('pointerup',144,144)
  assert.ok(scene.x<0&&scene.z<0)
  send('pointerdown',170,160,2);send('pointerdown',230,160,3)
  const zoom=scene.zoom
  send('pointermove',285,170,3);send('pointerup',285,170,3);send('pointerup',170,160,2)
  assert.ok(scene.zoom>zoom)
  send('pointerdown',245,222,2);send('pointercancel',245,222,2);send('pointerup',245,222,2)
  assert.equal(marker,original);assert.equal(count,3)
  send('pointerdown',250,278,1,2)
  assert.equal(marker,null)
})

test('Zooming in rebuilds vector detail at display resolution and pins on all edges can be removed',()=>{
  const game=createGame({mode:'royale'},89),v=new MapView(game.arena,680,680,18)
  const layer=recording(),screen=recording()
  screen.canvas.width=screen.canvas.height=1360
  paintAtlas(layer.canvas,game.arena,null)
  drawChart(screen.g,layer.canvas,game,v,null,false,{texture:null})
  assert.equal(screen.counts.get('drawImage'),1)
  const nearEdge=pinAt(game.arena,0,-game.arena.depth)
  assert.equal(v.choice(v.px(0),v.py(-game.arena.depth)+16,nearEdge),null)
  v.zoomAt(v.limit)
  drawChart(screen.g,layer.canvas,game,v,nearEdge,false,{texture:null})
  assert.equal(screen.counts.get('drawImage'),1)
  assert.ok(screen.counts.get('lineTo')>200)
  assert.equal(v.choice(v.w*.5,15,nearEdge),null)
  assert.equal(screen.counts.get('save'),screen.counts.get('restore'))
})

test('The HUD keeps a pin for one match and releases every map handler in all three languages',context=>{
  const nodes=new Map(),listeners=new Map()
  function listen(type,fn,{signal}){
    const active=listeners.get(type)||new Set()
    active.add(fn)
    listeners.set(type,active)
    signal.addEventListener('abort',()=>active.delete(fn),{once:true})
  }
  function node(){
    const obj={hidden:false,style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},
      append(el){if(el.id)nodes.set(el.id,el)},
      replaceChildren(){this.markup=''},
      querySelector(){return node()},removeAttribute(){},focus(){},
      getBoundingClientRect(){return {left:3,top:7,width:580,height:580}},
      addEventListener:listen,
      getContext(){
        this.g??=recording().g
        this.g.canvas=this
        return this.g
      },
      set innerHTML(text){
        this.markup=text
        for(const [,id] of text.matchAll(/id="([^"]+)"/g))nodes.set(id,node())
      }
    }
    return obj
  }
  const page=node()
  page.innerHTML=readFileSync(new URL('../site/index.html',import.meta.url),'utf8')
  const at=id=>nodes.get(id)
  const input={touch:false,label:key=>key==='KeyM'?'J':key}
  globalThis.document={createElement:node,getElementById:at,querySelectorAll:()=>[],documentElement:{}}
  globalThis.addEventListener=listen
  context.after(()=>{
    translate('en')
    delete globalThis.document
    delete globalThis.addEventListener
  })
  const ui=hud(input,{})
  for(const lang of languages){
    translate(lang)
    for(const mode of ['campaign','coop','royale','squad']){
      for(const touch of [false,true]){
        input.touch=touch
        const g=createGame({mode},125)
        const close=()=>ui.unmap()
        assert.equal(ui.pin(g,Infinity,0),false)
        assert.ok(ui.pin(g,3,-7))
        assert.deepEqual(g.waypoint,{x:3,z:-7})
        ui.map(g,{},close)
        assert.ok(at('tactical').markup.includes(t('mapClear')))
        assert.ok(!at('tactical').markup.includes('mapMark'))
        assert.equal(at('tactical').markup.includes('legend-next'),g.mode==='royale')
        if(g.mode==='royale'){
          assert.ok(at('tactical').markup.includes(t('safeZone')))
          assert.equal(at('atlasZone').textContent,zoneLabel(g.zone))
          assert.ok(at('atlasZone').textContent.includes(measure(g.zone.seconds)))
          const zone={...g.zone,closing:true,seconds:2.12}
          assert.equal(zoneLabel(zone),t('zoneMove',1,'0:03'))
          assert.equal(zoneLabel({...zone,final:true}),t('zoneLastMove','0:03'))
          assert.equal(zoneLabel({...zone,r:0}),t('zoneGone'))
        }
        assert.equal(at('atlasDetails').textContent,sector(g.arena,{x:3,z:-7}))
        assert.equal(at('atlasClear').disabled,false)
        assert.ok(at('atlasPin').textContent.includes(' m'))
        if(!touch)assert.equal(at('mapKey').textContent,'J')
        at('atlasPlus').onclick()
        assert.equal(at('atlasZoom').textContent,'1.5×')
        at('atlasCenter').onclick()
        at('atlasFit').onclick()
        assert.equal(at('atlasZoom').textContent,'1×')
        const closed=at('atlas')
        at('atlasClose').onclick()
        assert.equal(closed.width*closed.height,0)
        assert.equal(at('tactical').markup,'')
        for(const set of listeners.values())assert.equal(set.size,0)
        ui.map(g,{},close)
        assert.equal(at('atlasClear').disabled,false)
        for(const fn of listeners.get('keydown'))fn({code:'Delete',preventDefault(){}})
        assert.equal(at('atlasDetails').textContent,t('mapMark'))
        assert.equal(at('atlasClear').disabled,true)
        assert.equal(ui.clear(g),false)
        assert.equal(g.waypoint,null)
        assert.ok(ui.pin(g,3,-7))
        at('atlasClear').onclick()
        assert.equal(at('atlasClear').disabled,true)
        ui.pin(g,4,5)
        close()
        if(g.mode==='royale'){
          ui.map(g,{},close)
          assert.match(at('tactical').markup,/legend-deck/)
          skipDrop(g)
          at('atlasPlus').onclick()
          assert.match(at('atlasSurface').markup,/legend-access/)
          assert.ok(at('atlasSurface').markup.includes(legendText('access')))
          assert.deepEqual(g.waypoint,{x:4,z:5})
          close()
        }
        if(mode==='campaign'||mode==='coop'){
          ui.map(g,{},close)
          const previous=at('atlas')
          const before=g.arena
          g.roundStart()
          assert.equal(g.arena,before)
          at('atlasPlus').onclick()
          assert.equal(at('atlasClear').disabled,true)
          assert.equal(ui.clear(g),false)
          assert.ok(ui.pin(g,4,5))
          g.round=rules.relay.half/arenas.length
          g.roundStart()
          at('atlasPlus').onclick()
          assert.equal(previous.width*previous.height,0)
          assert.ok(at('tactical').markup.includes(t(g.arena.id)))
          assert.equal(g.waypoint,null)
          assert.equal(at('atlasClear').disabled,true)
          ui.pin(g,2,1)
          close()
        }
        ui.map(createGame({mode},9021),{},close)
        assert.equal(at('atlasClear').disabled,true)
        close()
      }
    }
  }
})

test('The HUD guides players to the next area and removes the warning after re-entry, final collapse or a mode change',context=>{
  const elements=new Map(),sound=[]
  const node=()=>({
    dataset:{},hidden:true,style:{setProperty(){}},classList:{toggle(){}},
    append(){},replaceChildren(){},querySelector:node,
    get firstElementChild(){return node()},
    get parentElement(){return node()},
    getContext:()=>recording().g
  })
  function at(id){
    if(!elements.has(id))elements.set(id,node())
    return elements.get(id)
  }
  globalThis.document={body:node(),createElement:node,getElementById:at}
  globalThis.innerHeight=810
  context.after(()=>{delete globalThis.document;delete globalThis.innerHeight})
  const ui=hud({label:key=>key},{play:key=>sound.push(key)})
  const paint=(game,events=[])=>ui.paint(game,{stats:{weather:'rain',light:'day'},project:()=>null},events)
  const game=createGame({mode:'royale'},194)
  paint(game)
  assert.ok(at('zoneInfo').hidden)
  skipDrop(game)
  const a=game.hero,p=a.position
  a.yaw=0
  const next={x:p.x,z:p.z-41,r:12}
  game.zone={...next,r:22,next,stage:2,seconds:7,closing:true,damage:5}
  paint(game,[{kind:'storm',id:0,amount:5}])
  assert.deepEqual(sound,['hurt'])
  assert.equal(at('zoneLoss').hidden,false)
  assert.ok(at('zoneLoss').textContent.includes('−5'))
  assert.equal(at('zoneGap').textContent,'29 m')
  assert.equal(at('zoneArrow').style.transform,'rotate(0rad)')
  assert.equal(at('zonePhase').textContent,t('zoneMove',3,'0:07'))
  assert.ok(!at('zoneInfo').hidden&&!at('storm').hidden)
  game.time+=.2
  p.z-=41
  paint(game)
  assert.ok(at('zoneRoute').hidden&&at('storm').hidden&&at('zoneLoss').hidden)
  game.time+=.2
  game.zone.r=game.zone.next.r=0
  paint(game)
  assert.ok(!at('storm').hidden&&at('zoneRoute').hidden)
  assert.equal(at('zonePhase').textContent,t('zoneGone'))
  paint(createGame({mode:'campaign'},95))
  assert.ok(at('zoneInfo').hidden&&at('storm').hidden)
})

test('Tapping exact grid lines and clipped waypoints is stable at the map edges',()=>{
  const arena=getArena('campus')
  for(const width of [360,556,720,1440,1920]){
    const v=new MapView(arena,width,width,26)
    for(let i=1;i<5;i++)for(let j=1;j<7;j++){
      const x=arena.width*(i*2/5-1),z=arena.depth*(j*2/7-1)
      const pin=v.choice(v.px(x),v.py(z),null)
      assert.equal(sector(arena,pin),sector(arena,{x,z}))
      assert.notEqual(sector(arena,pin),sector(arena,{x:x-.001,z:z-.001}))
    }
    v.zoomAt(2.4)
    for(const x of [2,width/2,width-2])for(const y of [2,width/2,width-2]){
      for(const touch of [false,true]){
        const pin=v.choice(x,y,null,touch)
        assert.ok(pin)
        assert.equal(v.choice(x,y,pin,touch),null)
      }
    }
  }
})

test('Every half-metre cell and step edge in the drawn contours matches the walkable area in all four maps',()=>{
  for(const id of ['campus',...arenas]){
    const a=getArena(id),[cx,cz]=a.campusCenter
    const paths=walkways(a),ledges=levelEdges(a)
    assert.equal(paths,walkways(a))
    assert.equal(ledges,levelEdges(a))
    const width=4*a.width,height=4*a.depth
    const mask=new Uint8Array((width+1)*height)
    const originX=cx-a.width,originZ=cz-a.depth
    for(const path of paths){
      assert.ok(path.length>=8&&path.length%2===0)
      for(let n=0;n<path.length;n+=2){
        const k=(n+2)%path.length
        const x=path[n],z=path[n+1],u=path[k],v=path[k+1]
        assert.ok((x===u)!==(z===v))
        if(x===u){
          const i=2*(x-originX)
          assert.ok(i>=0&&i<=width&&Number.isInteger(i))
          for(let j=2*(Math.min(z,v)-originZ);j<2*(Math.max(z,v)-originZ);j++)mask[j*(width+1)+i]^=1
        }
      }
    }
    const expected=[]
    let total=0
    for(let j=0;j<height;j++){
      let inside=0
      for(let i=0;i<width;i++){
        inside^=mask[j*(width+1)+i]
        const x=i/2+.25-a.width,z=j/2+.25-a.depth
        assert.equal(!!inside,a.walkable(x,z))
        if(!inside)continue
        total++
        const u=cx+x-.25,v=cz+z-.25
        const floor=a.floor[a.indexOf(x,z)]
        if(a.walkable(x,z-.5)&&Math.abs(a.floor[a.indexOf(x,z-.5)]-floor)>stepHeight)expected.push(u,v,u+.5,v)
        if(a.walkable(x-.5,z)&&Math.abs(a.floor[a.indexOf(x-.5,z)]-floor)>stepHeight)expected.push(u,v,u,v+.5)
      }
      assert.equal(inside^mask[j*(width+1)+width],0)
    }
    assert.ok(total>(id==='campus'?100000:10000))
    assert.deepEqual(ledges,expected)
  }
})

test('The opening map draws the aircraft route and landing target, then restores the regular map',()=>{
  for(const mode of ['royale','squad']){
    const game=createGame({mode},821)
    const view=new MapView(game.arena,720,960,22),ctx=recording()
    ctx.canvas.width=720;ctx.canvas.height=960
    const segments=[]
    let start
    ctx.g.moveTo=(x,z)=>{start=[x,z]}
    ctx.g.lineTo=(x,z)=>{if(start)segments.push([...start,x,z])}
    const connected=(a,b)=>segments.some(([x,z,u,v])=>Math.abs(x-view.px(a.x))<1e-5&&Math.abs(z-view.py(a.z))<1e-5&&
      Math.abs(u-view.px(b.x))<1e-5&&Math.abs(v-view.py(b.z))<1e-5)
    const {from,to}=dropRules
    const target=dropTarget(game)
    const aboard=game.view.position.clone()
    drawChart(ctx.g,{},game,view,null,false)
    assert.ok(connected(from,to))
    assert.ok(connected(aboard,target))
    assert.equal(tracked(game,game.actors[1]),false)
    game.drop.time=3.5
    segments.length=0
    drawChart(ctx.g,{},game,view,null,true)
    assert.ok(connected(dropPlane(game),to))
    skipDrop(game)
    segments.length=0
    drawChart(ctx.g,{},game,view,null,false)
    assert.equal(connected(from,to),false)
    assert.equal(connected(aboard,target),false)
  }
})
