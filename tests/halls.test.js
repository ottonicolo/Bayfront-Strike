import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {getArena} from '../src/arena.js'
import {buildings,indoorPoint} from '../src/places.js'
import {roomName,roomType,storeyHeight} from '../src/floorplan.js'
import {createHalls} from '../src/halls.js'
import {languages,translate} from '../src/language.js'
import {roomRay} from '../src/storeys.js'
import {maps} from '../src/maps.js'

const districts=['campus','canopy','switchyard','highrise']
const houses=districts.flatMap(id=>buildings(getArena(id)))
const campus=code=>houses.find(h=>h.code===code)
const layers=rig=>rig.group.children.filter(o=>o.isGroup)
const layerAt=(rig,i)=>layers(rig).find(o=>o.userData.level===i)
const near=(a,b,epsilon=1e-5)=>assert.ok(Math.abs(a-b)<epsilon,a+' ≠ '+b)

function go(rig,h,i,y=1.58){
  const p=indoorPoint(h,-8.9,4.5)
  const eye=new T.Vector3(p.x,h.base+storeyHeight(h)*i+y,p.z)
  rig.update(h,eye,i)
  rig.group.updateMatrixWorld(true)
  return layerAt(rig,i)
}
function visibleMeshes(rig){
  const list=[]
  rig.group.traverseVisible(o=>{if(o.isMesh)list.push(o)})
  return list
}

test('All building levels use arena coordinates, finite geometry and a bounded three-storey view',t=>{
  const rig=createHalls()
  assert.equal(rig.group.visible,false)
  const box=new T.Box3(),matrix=new T.Matrix4()
  let count=0,peak=0,batches=0,items=0
  for(const h of houses)for(let i=0;i<=h.floors;i++){
    const layer=go(rig,h,i)
    assert.equal(layer.visible,true)
    assert.equal(layer.userData.room,roomType(h,i))
    assert.equal(rig.group.userData.level,i)
    assert.deepEqual(rig.group.position.toArray(),[h.plan.x,h.base,h.plan.z])
    near(rig.group.rotation.y,h.plan.yaw)
    near(layer.position.y,i*storeyHeight(h))
    assert.ok(layers(rig).length<=5)
    assert.ok(layers(rig).filter(x=>x.visible).length<=3)
    const active=visibleMeshes(rig)
    layer.traverse(mesh=>{
      if(!mesh.isInstancedMesh||mesh.name==='shadow')return
      const room=mesh.parent.name==='Room',roof=i===h.floors
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
      for(let j=0;j<mesh.count;j++){
        items++
        mesh.getMatrixAt(j,matrix)
        box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix)
        const {min,max}=box
        const ground=!room&&!i
        if(min.x<(room?-5.63:ground?Math.min(-10.14,h.plan.left-.13):-10.135)||max.x>(roof?-5.45:ground?Math.max(10.14,h.plan.right+.13):10.135)||min.y<-.185||
            max.y>storeyHeight(h)+(room?.03:1.08)||min.z< -9.17||max.z>(roof?6.75:ground?h.plan.end+.135:9.17)){
          assert.fail(h.code+' '+i+' '+mesh.parent.name+' '+mesh.name+' outside shell '+JSON.stringify(box))
        }
      }
    })
    let triangles=0
    for(const mesh of active){
      assert.ok(mesh.isInstancedMesh&&mesh.count>0)
      assert.ok(mesh.instanceMatrix.array.every(Number.isFinite),h.code+' '+i+' '+mesh.name)
      assert.ok(mesh.instanceColor.array.every(Number.isFinite))
      triangles+=mesh.count*(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3
    }
    assert.ok(triangles<82000&&active.length<=40)
    peak=Math.max(peak,triangles)
    batches=Math.max(batches,active.length)
    count++
  }
  rig.dispose()
  t.diagnostic(count+' levels incl. rooftop stair rooms · '+items+' solid instances · '+batches+' batches · '+peak+' peak triangles')
})

test('Two flights of 14 stair treads and the intermediate landing match the collision hull',()=>{
  const rig=createHalls(),pose=new T.Matrix4(),origin=new T.Vector3(),dims=new T.Vector3()
  for(const height of [3.1,4.26,5.5]){
    const h={...campus('L'),base:2.7,floors:4,y:2.7+4*height}
    for(let i=0;i<h.floors;i++){
      const layer=go(rig,h,i),steps=layer.getObjectByName('treads')
      assert.equal(steps.count,28)
      const floor=h.base+i*height
      for(let j=0;j<28;j++){
        steps.getMatrixAt(j,pose)
        origin.setFromMatrixPosition(pose)
        dims.setFromMatrixScale(pose)
        const x=j<14?-8.9:-6.7,z=(j<14?1:-1)*(2.5-(j%14+.5)*5/14)
        near(origin.x,x);near(origin.z,z);near(dims.y,.17);near(dims.x,2.2);near(dims.z,5/14)
        const y=floor+origin.y+dims.y/2
        near(y,floor+(j+1)*height/28)
        const p=indoorPoint(h,x,z)
        near(roomRay(h,p.x,y+.46,p.z,0,-1,0),.46)
      }
      const deck=layer.getObjectByName('Stairs').getObjectByName('tile')
      const p=indoorPoint(h,-7.8,-4)
      const ray=new T.Raycaster(new T.Vector3(p.x,floor+height/2+.61,p.z),new T.Vector3(0,-1,0))
      near(ray.intersectObject(deck,false)[0].distance,.61)
    }
    const roof=go(rig,h,h.floors)
    assert.equal(roof.getObjectByName('treads'),undefined)
    assert.equal(roof.userData.room,'roof')
  }
  rig.dispose()
})

test('No holes through the ceiling, auditorium, roof exit or landing while adjacent rooms are culled',()=>{
  const rig=createHalls(),h=campus('M')
  const rays=[[0,1,0],[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]]
  for(let j=0;j<12;j++)for(const slope of [-1.5,-.5,.5,1.5])rays.push([Math.cos(j*.5236),slope,Math.sin(j*.5236)])
  for(const [i,x,z] of [[0,-8.9,6.05],[0,1.17,7.25],[3,-6.7,4.25],[4,2.05,4.52],[h.floors,-6.7,4.25]]){
    go(rig,h,i)
    const opaque=visibleMeshes(rig).filter(o=>!o.material.transparent)
    const p=indoorPoint(h,x,z)
    const origin=new T.Vector3(p.x,h.base+i*storeyHeight(h)+1.58,p.z)
    for(const vector of rays){
      const ray=new T.Raycaster(origin,new T.Vector3(...vector).normalize(),.001,35)
      const hit=ray.intersectObjects(opaque,false)[0]
      if(!hit&&(i===0||i===h.floors)){
        const dz=h.plan.s*vector[0]+h.plan.c*vector[2],dx=h.plan.c*vector[0]-h.plan.s*vector[2]
        const t=((i?6.6:h.plan.end)-z)/dz
        if(t>0&&Math.abs(x+dx*t-(i?-6.7:h.plan.entry))<1.11&&1.58+vector[1]*t>0&&1.58+vector[1]*t<2.11)continue
      }
      assert.ok(hit&&hit.distance>.22,[i,x,z,vector,hit?.distance].join(' '))
    }
  }
  rig.dispose()
})

test('Indoor prefetch, hiding, reuse and disposal respect shared material lifetimes',()=>{
  const texture=new T.Texture()
  let sourceFreed=0,meshFreed=0,materialFreed=0
  texture.addEventListener('dispose',()=>sourceFreed++)
  const original=maps.limestone
  maps.limestone=texture
  const rig=createHalls(),h=campus('M')
  try{
    const first=go(rig,h,0)
    const steps=first.getObjectByName('treads')
    assert.equal(steps.material.map,texture)
    steps.addEventListener('dispose',()=>meshFreed++)
    steps.material.addEventListener('dispose',()=>materialFreed++)
    rig.update(null)
    assert.equal(rig.group.visible,false)
    assert.equal(go(rig,h,0),first)
    go(rig,h,1)
    assert.equal(go(rig,h,0),first)
    for(let i=1;i<=4;i++)go(rig,h,i)
    assert.equal(meshFreed,1)
    assert.equal(materialFreed,0)
    assert.equal(layerAt(rig,0),undefined)
    assert.notEqual(go(rig,h,0),first)
    go(rig,campus('V'),0)
    assert.equal(first.parent,null)
    rig.dispose();rig.dispose()
    assert.equal(rig.group.children.length,0)
    assert.equal(sourceFreed,0)
    assert.equal(materialFreed,1)
  }finally{
    rig.dispose()
    if(original)maps.limestone=original
    else delete maps.limestone
    texture.dispose()
  }
})

test('Floor signs use the active language with correctly facing, disposable text atlases',()=>{
  const original=globalThis.document,rig=createHalls(),house=campus('V')
  const text=[]
  globalThis.document={documentElement:{},querySelectorAll:()=>[],createElement(tag){
    assert.equal(tag,'canvas')
    return {getContext:()=>({fillText:(word,x,y,width)=>{assert.ok(x>0&&y>0&&width>0);text.push(word)}})}
  }}
  let released=0
  try{
    for(const [lang,locale] of languages.entries()){
      translate(locale)
      const layer=go(rig,house,1),signs=layer.userData.signs
      const label=layer.getObjectByName('Wayfinding')
      label.material.map.addEventListener('dispose',()=>released++)
      assert.ok(label.material.map.isCanvasTexture)
      assert.ok(label.material.map.image.height<=2048)
      const n=signs.length
      assert.equal(label.geometry.index.count,n*6)
      assert.ok(label.geometry.attributes.uv.array.every(value=>value>=0&&value<=1))
      assert.ok(signs.some(a=>a.text===house.names[lang]&&a.yaw===-Math.PI/2))
      assert.ok(signs.some(a=>a.text===roomName(house,1,lang)&&a.yaw===0))
      assert.ok(signs.some(a=>a.text==='1/F'&&a.yaw===Math.PI/2))
      assert.ok(text.includes(house.names[lang]))
      assert.equal(released,lang)
    }
  }finally{
    rig.dispose()
    translate('en')
    if(original)globalThis.document=original
    else delete globalThis.document
  }
  assert.equal(released,3)
})

test('Stair rails, circular light wells and tables share a unit-sized base geometry',()=>{
  const rig=createHalls()
  const checked=new Set(),types=new Set()
  for(const code of ['L','VS','V','M','GHX','BC']){
    const h=campus(code)
    go(rig,h,0)
    for(const mesh of visibleMeshes(rig)){
      const g=mesh.geometry
      types.add(mesh.name)
      if(checked.has(g))continue
      checked.add(g)
      g.computeBoundingBox()
      const size=g.boundingBox.getSize(new T.Vector3())
      for(const distance of [size.x,size.y,size.z])assert.ok(distance<=1.0001,mesh.name+' spans '+distance)
      if(['post','disc','skylight'].includes(mesh.name))near(size.y,1)
    }
  }
  for(const name of ['post','disc','skylight','hoop'])assert.ok(types.has(name))
  rig.dispose()
})

test('Each gallery selection uses distinct, inset print regions and valid shader directives',()=>{
  const atlas=new T.Texture(),prior=maps.exhibits,seen=new Set()
  maps.exhibits=atlas
  const rig=createHalls()
  try{
    for(const code of ['L','VS','V','M','GHX','BC']){
      const h=campus(code)
      for(let i=0;i<Math.min(3,h.floors);i++){
        const layer=go(rig,h,i)
        let count=0
        layer.traverse(o=>{
          if(o.name.startsWith('exhibit')){
            count++
            const n=Number(o.name.at(-1)),u=(n%2)*.5,v=n<2?.5:0,uv=o.geometry.attributes.uv
            assert.equal(o.count,1)
            assert.equal(o.material.map,atlas)
            for(let j=0;j<uv.count;j++){
              assert.ok(uv.getX(j)>u+.002&&uv.getX(j)<u+.498)
              assert.ok(uv.getY(j)>v+.002&&uv.getY(j)<v+.498)
            }
            seen.add(n)
          }
          if(!o.material?.isMeshLambertMaterial)return
          const shader={...T.ShaderLib.lambert,uniforms:{}}
          o.material.onBeforeCompile(shader)
          assert.doesNotMatch(shader.vertexShader,/[^\s]#/)
          assert.doesNotMatch(shader.fragmentShader,/[^\s]#/)
          assert.match(shader.fragmentShader,/float hallHeight/)
          near(shader.uniforms.hallHeight.value,storeyHeight(h))
        })
        assert.ok(count<=2)
        if(roomType(h,i)!=='court')assert.equal(count,2)
      }
    }
    assert.equal(seen.size,4)
  }finally{
    rig.dispose()
    if(prior)maps.exhibits=prior
    else delete maps.exhibits
    atlas.dispose()
  }
})

test('Nearby entrances reuse detached layers without overwriting their instance buffers',()=>{
  const rig=createHalls(),a=campus('BC'),b=campus('CF')
  const first=go(rig,a,0)
  const stair=first.getObjectByName('treads')
  const furniture=first.getObjectByName('Room').getObjectByName('enamel')
  const colors=furniture.instanceColor.array.slice(),poses=furniture.instanceMatrix.array.slice()
  let freed=0
  stair.addEventListener('dispose',()=>freed++)
  const second=go(rig,b,0)
  let retired=0
  for(const layer of layers(rig))layer.getObjectByName('treads').addEventListener('dispose',()=>retired++)
  for(let n=0;n<6;n++){
    assert.equal(first.parent,null)
    assert.equal(go(rig,a,0),first)
    assert.equal(second.parent,null)
    assert.equal(go(rig,b,0),second)
  }
  assert.equal(freed,0)
  assert.equal(retired,0)
  assert.equal(go(rig,a,0),first)
  go(rig,a,1)
  assert.equal(retired,0)
  assert.equal(layers(rig).length,3)
  assert.deepEqual(furniture.instanceMatrix.array,poses)
  assert.deepEqual(furniture.instanceColor.array,colors)
  go(rig,a,2)
  assert.equal(retired,2)
  assert.notEqual(go(rig,b,0),second)
  assert.equal(freed,1)
  go(rig,a,0)
  rig.dispose()
  assert.equal(freed,1)
  assert.equal(retired,2)
})

test('Packed sign atlases retain the original texel scale and release both entrances on language change',()=>{
  const original=globalThis.document,rig=createHalls()
  const a=campus('BC'),b=campus('CF')
  const titles=new Map()
  globalThis.document={documentElement:{},querySelectorAll:()=>[],createElement(){
    return {getContext:()=>({
      measureText:text=>({width:text.length*46,actualBoundingBoxRight:text.length*23+5}),
      fillText:(text,x,y,w)=>{if(!titles.has(text))titles.set(text,w)}
    })}
  }}
  try{
    translate('en')
    const first=go(rig,a,0),label=first.getObjectByName('Wayfinding')
    const {width,height}=label.material.map.image
    const {position,uv}=label.geometry.attributes
    assert.ok(width<=1024&&height<=2048)
    let trimmed=0
    for(const [i,s] of first.userData.signs.entries()){
      const j=i*4,span=titles.get(s.text)+16
      const wall=Math.hypot(position.getX(j+1)-position.getX(j),position.getZ(j+1)-position.getZ(j))
      const pixels=(uv.getX(j+1)-uv.getX(j))*width
      near(wall,s.w*pixels/(span-6))
      if(wall<s.w-.01)trimmed++
    }
    assert.ok(trimmed)
    let released=0
    label.material.map.addEventListener('dispose',()=>released++)
    const second=go(rig,b,0)
    second.getObjectByName('Wayfinding').material.map.addEventListener('dispose',()=>released++)
    translate('zh-Hant')
    assert.notEqual(go(rig,b,0),second)
    assert.equal(released,2)
    assert.notEqual(go(rig,a,0),first)
  }finally{
    rig.dispose()
    translate('en')
    if(original)globalThis.document=original
    else delete globalThis.document
  }
})
