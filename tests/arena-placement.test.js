import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import * as T from 'three'
import {assemble} from '../src/assembly.js'
import {maps} from '../src/maps.js'
import {bayBuilder} from '../src/bay-materials.js'
import {bayExterior} from '../src/bay-exterior.js'
import {wingPoint,towerPoint} from '../src/bay-plan.js'
import {cityMeshes,fitCanopy} from '../src/city.js'
import {getArena,arenas} from '../src/arena.js'
import {arenaScreen} from '../src/arena-screen.js'
import {field} from '../src/field.js'
import {landscape} from '../src/square.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)

function load(name){
  const file=readFileSync(new URL('../site/'+name+'.bin',import.meta.url))
  const data=file[0]===31&&file[1]===139?gunzipSync(file):file
  return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)
}

async function district(){
  const scene=new T.Scene(),buildings=new T.Group()
  scene.add(buildings)
  const layers=Object.fromEntries(['timber','district','skyline','shore'].map(k=>[k,load(k)]))
  const models=cityMeshes(new Uint8Array(load('city')))
  await assemble(scene,buildings,maps,false,undefined,true,models,{layers})
  fitCanopy(scene)
  const skyline=bayBuilder(scene,buildings,maps)
  bayExterior(skyline,skyline.row(wingPoint,88.5),skyline.row(towerPoint,35.7))
  skyline.finish()
  scene.updateMatrixWorld(true)
  return scene
}

function checkBounds(scene,local,layout){
  const {width:w,depth:d,id}=layout
  const box=new T.Box3(v(-w,.062,-d),v(w,id==='switchyard'?12.6:6,d))
  const area=new T.Box3(),triangle=new T.Triangle()
  const transform=new T.Matrix4(),matrix=new T.Matrix4(),instance=new T.Matrix4()
  scene.traverseVisible(o=>{
    if(!o.isMesh||!o.geometry.attributes.position)return
    if(id==='canopy'&&(o.name.startsWith('Veteran trees · ')||o.parent.name==='Veteran trees · crown'||
      ['University Square · timber','University Square · frame'].includes(o.name)))return
    const g=o.geometry,pos=g.attributes.position
    if(!g.boundingBox)g.computeBoundingBox()
    transform.multiplyMatrices(local,o.matrixWorld)
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
      if(o.isInstancedMesh){
        o.getMatrixAt(i,instance)
        matrix.multiplyMatrices(transform,instance)
      }else matrix.copy(transform)
      if(!box.intersectsBox(area.copy(g.boundingBox).applyMatrix4(matrix)))continue
      const count=g.index?g.index.count:pos.count
      const at=(point,k)=>point.fromBufferAttribute(pos,g.index?g.index.getX(k):k).applyMatrix4(matrix)
      for(let j=0;j<count;j+=3){
        at(triangle.a,j)
        at(triangle.b,j+1)
        at(triangle.c,j+2)
        if(box.intersectsTriangle(triangle))assert.fail(id+' intersects '+o.name+' at face '+j/3)
      }
    }
  })
}

function checkLawn(scene,layout,stage,wood){
  const local=stage.group.matrixWorld.clone().invert()
  const [x,y,z]=layout.origin
  for(const name of [wood,'Veteran trees · crown','University Square · timber','University Square · frame']){
    const part=scene.getObjectByName(name)
    assert.ok(part,name)
    for(const tree of layout.trees){
      const point=v(tree.x+x,y,tree.z+z).applyMatrix4(part.matrixWorld).applyMatrix4(local)
      assert.ok(point.distanceTo(v(tree.x,0,tree.z))<1e-6,name)
    }
  }
  const screen=arenaScreen(layout,new T.Matrix4(),scene,stage.scale)
  const world=(x,y,z)=>v(x,y,z).applyMatrix4(stage.group.matrixWorld)
  const floor=scene.getObjectByName('University Square · lawn')
  for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*(layout.width-.36),z=t*(layout.depth-.36)
    const above=world(x,1.61,z),below=world(x,-1,z)
    const hits=new T.Raycaster(above,v(0,-1,0)).intersectObject(floor)
    assert.ok(Math.abs(hits[0].distance-1.61*stage.scale)<1e-5)
    screen.prepare(above)
    assert.ok(screen.hides(below,below))
    const visible=world(x,1.68,z-t*3)
    assert.equal(screen.hides(visible,visible),false)
  }
}

function checkRailing(layout,stage){
  const world=stage.group.matrixWorld
  const lights=stage.group.getObjectByName('Arena · strip lights')
  for(const side of [-1,1])for(const z of [-24,-19.7,-16,-13.4,-13,0,12.9,15.8,19.8,26]){
    const x=side*(layout.width-.41),floor=layout.elevation(x,z)
    const dir=v(side,0,0),point=v(x,floor+1.35,z)
    const ray=new T.Raycaster(point.clone().applyMatrix4(world),dir.clone().transformDirection(world),0,1)
    assert.ok(ray.intersectObject(lights).length,side+' at '+z)
    assert.ok(Math.abs(layout.wallDistance(point,dir,1)-.41)<1e-5)
    point.y+=.1
    ray.ray.origin.copy(point).applyMatrix4(world)
    assert.equal(ray.intersectObject(lights).length,0)
    assert.equal(layout.wallDistance(point,dir,1),1)
  }
}

test('Expanded playing fields clear the city meshes and follow the lawn, tree seats and ramp rails',async t=>{
  const names=['brick','bark','lawn','stone','leaf','sky','wood','concrete','aggregate','banyan','gate','asphalt',
    'hibiscus','roof','cirrus','glass','steel','fern','diner','ficus','mulch','runoff','limestone','sprig','zoysia','pendant']
  for(const key of names)maps[key]=new T.Texture()
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})}
  t.after(()=>{
    delete globalThis.document
    for(const key of names)delete maps[key]
  })
  const scene=await district()
  for(const id of arenas){
    const layout=getArena(id),stage=field(layout)
    stage.group.updateMatrixWorld(true)
    assert.equal(stage.scale,layout.scale)
    checkBounds(scene,stage.group.matrixWorld.clone().invert(),layout)
    if(id==='highrise')checkRailing(layout,stage)
    if(id==='canopy'){
      checkLawn(scene,layout,stage,'Veteran trees · trunks and limbs')
      const other=new T.Scene(),solid=new T.Group()
      other.add(solid)
      landscape(other,solid,true)
      fitCanopy(other)
      other.updateMatrixWorld(true)
      checkLawn(other,layout,stage,'Veteran trees · trunks')
      checkBounds(other,stage.group.matrixWorld.clone().invert(),layout)
    }
  }
})
