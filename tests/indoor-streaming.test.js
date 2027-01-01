import test from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {openSync} from 'fontkit'
import * as T from 'three'
import {getArena,arenas} from '../src/arena.js'
import {buildings,indoorPoint} from '../src/places.js'
import {placement} from '../src/field.js'
import {storeyHeight} from '../src/floorplan.js'
import {createHalls} from '../src/halls.js'
import {interiorStage} from '../src/renderer.js'
import {languages,translate} from '../src/language.js'

const campus=getArena('campus')
const house=code=>buildings(campus).find(h=>h.code===code)

test('One shared sign atlas covers every floor in the selected language at full text resolution',t=>{
  const fonts=['badge','cjk'].map(name=>openSync(fileURLToPath(new URL('../site/'+name+'.woff2',import.meta.url))))
  let canvases=0,disposed=0,glyphs=0
  const original=globalThis.document
  const pen={
    measureText(text){
      let width=0,left=0,right=0
      for(const ch of text){
        const cp=ch.codePointAt(0),font=fonts.find(f=>f.hasGlyphForCodePoint(cp))
        assert.ok(font,'Missing font coverage for '+ch)
        const glyph=font.glyphForCodePoint(cp),scale=96/font.unitsPerEm
        if(ch!==' '){left=Math.min(left,width+glyph.bbox.minX*scale);right=width+glyph.bbox.maxX*scale}
        width+=glyph.advanceWidth*scale
      }
      return {width,actualBoundingBoxLeft:-left,actualBoundingBoxRight:right}
    },
    fillText(ch){assert.equal([...ch].length,1)}
  }
  globalThis.document={documentElement:{},querySelectorAll:()=>[],createElement(){canvases++;return {getContext:()=>pen}}}
  const rig=createHalls()
  try{
    for(const [index,locale] of languages.entries()){
      translate(locale)
      let atlas
      for(const id of ['campus',...arenas])for(const h of buildings(getArena(id)))for(let i=0;i<=h.floors;i++){
        rig.update(h,{y:h.base+i*storeyHeight(h)+1.58},i)
        const layer=rig.group.children.find(o=>o.userData.level===i)
        const mesh=layer.getObjectByName('Wayfinding'),map=mesh.material.map
        if(!atlas){atlas=map;atlas.addEventListener('dispose',()=>disposed++)}
        assert.equal(map,atlas)
        assert.ok(map.image.width<=2048&&map.image.height<=2048)
        const {position:p,uv}=mesh.geometry.attributes
        assert.ok(uv.array.every(x=>x>=0&&x<=1))
        let k=0
        for(const a of layer.userData.signs){
          const n=a.text.replaceAll(' ','').length
          const span=Math.min(1024,Math.ceil(a.w/a.h*108)+12)
          for(let j=0;j<n;j++,k+=4){
            const w=Math.hypot(p.getX(k+1)-p.getX(k),p.getZ(k+1)-p.getZ(k))
            const texels=(uv.getX(k+1)-uv.getX(k))*map.image.width
            assert.ok(w/texels<=a.w/(span-6)+1e-6,a.text)
            for(const q of [k,k+1])assert.ok(Math.hypot(p.getX(q)-a.x,p.getZ(q)-a.z)<=a.w*.5+1e-5,a.text)
            glyphs++
          }
        }
        assert.equal(p.count,k)
        assert.equal(mesh.geometry.index.count,k*1.5)
      }
      assert.equal(canvases,index+1)
      assert.equal(disposed,index)
    }
  }finally{
    rig.dispose()
    translate('en')
    if(original)globalThis.document=original
    else delete globalThis.document
  }
  assert.equal(disposed,languages.length)
  t.diagnostic(glyphs+' glyphs across '+canvases+' atlases')
})

function walk(t){
  const rig=createHalls(),uploaded=[]
  const stage=interiorStage(rig,layer=>{
    assert.equal(layer.parent,null)
    layer.traverse(o=>{if(o.isInstancedMesh)assert.ok(o.boundingSphere)})
    uploaded.push(layer)
  })
  const field=placement(campus),a={position:new T.Vector3(),inside:false,place:0}
  const game={view:a,arena:campus,time:0}
  const actors=new T.Group(),effects=new T.Group(),eye=new T.Vector3()
  const idle=globalThis.requestIdleCallback,cancel=globalThis.cancelIdleCallback
  let job
  globalThis.requestIdleCallback=fn=>{assert.ok(!job);job=fn;return 1}
  globalThis.cancelIdleCallback=()=>{job=null}
  t.after(()=>{
    stage.reset()
    rig.dispose()
    if(idle)globalThis.requestIdleCallback=idle
    else delete globalThis.requestIdleCallback
    if(cancel)globalThis.cancelIdleCallback=cancel
    else delete globalThis.cancelIdleCallback
  })
  function frame(door=null,dt=1/60){
    game.time+=.16
    eye.copy(a.position);eye.y+=1.6
    stage.update(field,game,eye,null,actors,effects,door)
    stage.prefetch(game,dt)
    return job
  }
  function flush(ms=6){
    const fn=job
    job=null
    fn?.({timeRemaining:()=>ms})
  }
  function approach(h,d){
    const {s,c}=h.plan
    a.moveX=-s*7.5;a.moveZ=-c*7.5
    a.position.set(h.door.x+s*d,h.door.y,h.door.z+c*d)
  }
  stage.warm(field)
  return {stage,rig,uploaded,a,frame,flush,approach}
}

test('Doors, stair landings and chute targets reuse idle-prepared layers before entering view',t=>{
  const {rig,uploaded,a,frame,flush,approach}=walk(t)
  const h=house('M'),roof=house('V')
  for(const distance of [23,21]){
    approach(h,distance)
    frame();flush()
  }
  assert.equal(uploaded.length,2)
  const [ground,first]=uploaded
  assert.equal(ground.parent,null)
  approach(h,14)
  frame({h,roof:false});flush()
  assert.equal(ground.parent,rig.group)
  assert.equal(first.parent,rig.group)
  a.place=h.id;a.inside=true
  const p=indoorPoint(h,-8.9,1)
  a.position.set(p.x,h.base+.15*storeyHeight(h),p.z)
  frame();flush()
  assert.equal(uploaded.length,3)
  const next=uploaded[2]
  assert.equal(next.visible,false)
  a.position.y=h.base+.51*storeyHeight(h)
  frame();flush()
  assert.equal(next.visible,true)
  a.inside=false;a.place=0
  const {x,y,z}=roof.plan.hatch
  a.drop={stage:'chute',x,y,z,roof:roof.id}
  a.position.set(x,y+10,z)
  frame();flush();frame();flush()
  assert.ok(rig.cached(roof,roof.floors)&&rig.cached(roof,roof.floors-1))
  a.place=roof.id;a.position.y=y;a.drop.stage='landed'
  frame({h:roof,roof:true});flush()
  assert.equal(rig.group.userData.code,roof.code)
  assert.equal(rig.group.userData.level,roof.floors)
  assert.ok(uploaded.slice(-2).every(o=>o.parent===rig.group))
})

test('Busy frames skip preparation, stale work cancels, and timer-only browsers still prepare entrances',async t=>{
  const {stage,uploaded,frame,flush,approach}=walk(t)
  approach(house('M'),22)
  assert.ok(!frame(null,.08))
  frame();flush(.5)
  assert.equal(uploaded.length,0)
  const stale=frame()
  stage.reset()
  stale({timeRemaining:()=>10})
  assert.equal(uploaded.length,0)
  delete globalThis.requestIdleCallback
  frame()
  await new Promise(resolve=>setTimeout(resolve,0))
  assert.equal(uploaded.length,1)
  frame()
  stage.reset()
  await new Promise(resolve=>setTimeout(resolve,0))
  assert.equal(uploaded.length,1)
})
