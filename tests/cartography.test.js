import test from 'node:test'
import assert from 'node:assert/strict'
import {arenas,getArena} from '../src/arena.js'
import {createGame} from '../src/battle.js'
import {course,drawChart,MapView,pinAt,sector,tracked} from '../src/cartography.js'
import {paintAtlas,paintGround} from '../src/map-art.js'
import {gestures} from '../src/map-panel.js'
import {indicator} from '../src/survey.js'
import {hud} from '../src/hud.js'
import {campusNames,languages,t,translate} from '../src/language.js'
import {nameCode,squareCode,words} from '../src/campus-kit.js'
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
      if(key==='fillRect'&&typeof obj.fillStyle==='string')colors.add(obj.fillStyle)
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
    for(const b of a.blocks){
      const p=v.point(v.px(b.x),v.py(b.z))
      close(p.x,b.x);close(p.z,b.z)
    }
    v.zoomAt(0);close(v.zoom,1);close(v.x,0);close(v.z,0)
    v.resize(h,w)
    const q=v.point(h/2,w/2)
    close(q.x,0);close(q.z,0)
  }
})

test('All 25 neighborhood names are distinct in each language and match building signs and grid coordinates',context=>{
  const arena=getArena('campus')
  globalThis.document={querySelectorAll:()=>[],documentElement:{}}
  context.after(()=>{
    translate('en')
    delete globalThis.document
  })
  assert.equal(arena.districts.length,25)
  for(const [i,lang] of languages.entries()){
    translate(lang)
    assert.equal(new Set(campusNames.map(a=>a[i])).size,25)
    for(const d of arena.districts){
      const grid='ABCDE'[d.id%5]+(1+Math.floor(d.id/5))
      const block={district:d.id}
      const local=campusNames[d.id][i]
      assert.ok(local.length>0)
      assert.equal(sector(arena,d),grid+' · '+local)
      assert.equal(words[squareCode(block)],grid)
      assert.equal(words[nameCode(block)],campusNames[d.id][0].toUpperCase())
    }
  }
})

test('All ten arena and mode combinations draw colored maps with and without the paper texture',()=>{
  for(const id of [...arenas,'campus']){
    const arena=getArena(id)
    const layer=recording()
    paintAtlas(layer.canvas,arena,null)
    assert.ok(layer.counts.get('fillRect')>arena.blocks.length)
    assert.ok(layer.colors.size>12)
    assert.equal(layer.counts.get('drawImage'),undefined)
    paintAtlas(layer.canvas,arena,{})
    assert.equal(layer.counts.get('drawImage'),1)
    assert.ok(Math.abs(layer.canvas.width/layer.canvas.height-arena.width/arena.depth)<.001)
    for(const mode of id==='campus'?['royale']:['clash','relay','range']){
      const game=createGame({arena:id==='campus'?'canopy':id,mode},271)
      const view=new MapView(arena,540,720,25)
      const ctx=recording()
      ctx.canvas.width=1080;ctx.canvas.height=1440
      const pin={x:2,z:-12}
      const draw=small=>drawChart(ctx.g,layer.canvas,game,view,pin,small)
      draw(false)
      assert.ok(ctx.words.includes(course(game.hero.position,pin).metres+' m'))
      assert.ok(ctx.words.includes('N'))
      if(mode==='relay')assert.ok(ctx.words.includes('A')&&ctx.words.includes('B'))
      if(mode==='royale'){
        assert.ok(ctx.words.includes('LIBRARY'))
        for(const b of game.arena.districts)assert.equal(sector(arena,b).slice(0,2),'ABCDE'[b.id%5]+(1+Math.floor(b.id/5)))
        game.zone.radius=game.zone.nextRadius=0
      }
      view.center(game.hero.position)
      draw(false);draw(true)
      assert.equal(ctx.counts.get('drawImage'),3)
      assert.equal(ctx.counts.get('save'),ctx.counts.get('restore'))
    }
  }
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
  assert.equal(course(view.position,{x:-2,z:-2}).heading,315)
})

test('The map never reveals unspotted opponents, distant firing or a dead teammate',()=>{
  const game=createGame({mode:'royale'},9029),p=game.hero.position,a=game.actors[1]
  a.spotted=1.2;a.position.set(p.x+58,0,p.z)
  assert.ok(!tracked(game,a))
  a.position.set(p.x+47,0,p.z)
  assert.ok(tracked(game,a))
  a.spotted=0
  assert.ok(!tracked(game,a))
  const team=createGame({mode:'relay'},232)
  assert.ok(tracked(team,team.actors[1]))
  team.actors[1].alive=false
  assert.ok(!tracked(team,team.actors[1]))
  assert.ok(!tracked(team,team.actors[5]))
  team.actors[5].spotted=1
  assert.ok(tracked(team,team.actors[5]))
  assert.ok(!tracked(team,team.view))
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
  const nearEdge=pinAt(game.arena,0,-216)
  assert.equal(v.choice(v.px(0),v.py(-216)+16,nearEdge),null)
  v.zoomAt(v.limit)
  drawChart(screen.g,layer.canvas,game,v,nearEdge,false,{texture:null})
  assert.equal(screen.counts.get('drawImage'),1)
  assert.ok(screen.counts.get('fillRect')>40)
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
    for(const mode of ['relay','clash','range','royale']){
      for(const touch of [false,true]){
        input.touch=touch
        const g=createGame({mode},125)
        const close=()=>ui.unmap()
        assert.equal(ui.pin(g,Infinity,0),false)
        assert.ok(ui.pin(g,3,-7))
        ui.map(g,{},close)
        assert.ok(at('tactical').markup.includes(t('mapClear')))
        assert.ok(!at('tactical').markup.includes('mapMark'))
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
        assert.ok(ui.pin(g,3,-7))
        at('atlasClear').onclick()
        assert.equal(at('atlasClear').disabled,true)
        ui.pin(g,4,5)
        close()
        ui.map(createGame({mode},9021),{},close)
        assert.equal(at('atlasClear').disabled,true)
        close()
      }
    }
  }
})

test('Tapping exact grid lines and clipped waypoints is stable at the map edges',()=>{
  const arena=getArena('campus')
  for(const width of [360,556,720,1440,1920]){
    const v=new MapView(arena,width,width,26)
    for(const x of arena.roads)for(const z of arena.roads){
      const pin=v.choice(v.px(x),v.py(z),null)
      assert.equal(sector(arena,pin),sector(arena,{x,z}))
      assert.notEqual(sector(arena,pin),sector(arena,{x:x-.001,z:z-.001}))
    }
    v.zoomAt(1.5)
    for(const x of [2,width/2,width-2])for(const y of [2,width/2,width-2]){
      for(const touch of [false,true]){
        const pin=v.choice(x,y,null,touch)
        assert.ok(pin)
        assert.equal(v.choice(x,y,pin,touch),null)
      }
    }
  }
})

test('Zoomed campus streets keep the same crossing coordinates at all sixteen intersections',()=>{
  const arena=getArena('campus'),view=new MapView(arena,700,700,24)
  const {g}=recording()
  const stack=[],streets=[]
  let m=[1,0,0,1,0,0]
  g.save=()=>stack.push(m)
  g.restore=()=>{m=stack.pop()}
  g.transform=(a,b,c,d,x,y)=>{
    const [i,j,k,l,p,q]=m
    m=[i*a+k*b,j*a+l*b,i*c+k*d,j*c+l*d,p+i*x+k*y,q+j*x+l*y]
  }
  g.translate=(x,y)=>g.transform(1,0,0,1,x,y)
  g.rotate=a=>g.transform(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0)
  g.fillRect=(x,y,w,h)=>{
    if(g.fillStyle!=='#4f646b')return
    const [i,j,k,l,p,q]=m,u=x+w/2,v=y+h/2
    streets.push([p+i*u+k*v,q+j*u+l*v])
  }
  view.zoomAt(8)
  for(const x of arena.roads)for(const z of arena.roads){
    streets.length=0
    view.center({x,z})
    paintGround(g,arena,null,view)
    assert.equal(stack.length,0)
    assert.equal(streets.length,2)
    assert.ok(streets.some(([a,b])=>a===x&&b===0))
    assert.ok(streets.some(([a,b])=>a===0&&b===z))
  }
})
