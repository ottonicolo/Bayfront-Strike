import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {landmarks} from '../src/landmarks.js'
import {foyer} from '../src/foyer.js'
import {Bay,location3} from '../src/fabric.js'
import {getArena} from '../src/arena.js'
import {buildings} from '../src/places.js'
import {createAccess} from '../src/roof-access.js'
import {placement} from '../src/field.js'

test('Library soffit trim leaves both sign lines, the light diffuser and the glazed door hardware clear',t=>{
  const scene=new T.Scene(),solid=new T.Group(),maps={},signs=[]
  for(const key of ['brick','concrete','stone','aggregate','sky','fern','wood','steel','glass','mulch'])maps[key]=new T.Texture()
  t.mock.method(Bay.prototype,'title',function(title,x,y,z,w,h){
    if(title==='UNIVERSITY LIBRARY'||title==='大 學 圖 書 館')signs.push({bay:this,x,y,z,w,h})
  })
  landmarks(scene,solid,maps)
  foyer(scene,solid,maps)
  scene.add(solid)
  scene.updateMatrixWorld(true)
  const library=scene.getObjectByName('Pao Yue-kong Library')
  const fixtures=scene.getObjectByName('Library · podium foyer · fixture')
  assert.equal(library.children.filter(o=>o.name==='University emblem').length,2)
  assert.equal(signs.length,2)
  for(const {bay,x,y,z,w,h} of signs){
    const normal=bay.at(0,0,1).sub(bay.at(0,0,0))
    for(const u of [-.48,0,.48])for(const v of [-.42,.42]){
      const p=bay.at(x+u*w,y+v*h,z)
      const ray=new T.Raycaster(p,normal,.0001,1)
      assert.equal(ray.intersectObject(scene).length,0)
      const backing=new T.Raycaster(p,normal.clone().negate(),.0001,.06).intersectObject(scene)[0]
      assert.equal(backing?.object.name,'Pao Yue-kong Library · frame')
    }
  }
  const east=location3(1,0,0),up=new T.Vector3(0,1,0)
  for(const id of ['campus','canopy']){
    const arena=getArena(id),frame=placement(arena).group
    const access=createAccess(arena,buildings(arena).filter(h=>h.code==='L'))
    frame.add(access.group)
    frame.updateMatrixWorld(true)
    for(const x of [.59,1.165,2.439,3.713,4.35,4.987,6.261,7.535,8.11]){
      const p=signs[0].bay.at(x,14.73,1.79)
      const hit=new T.Raycaster(p,up,.001,.48).intersectObjects([scene,frame])[0]
      assert.equal(hit?.object.name,'Pao Yue-kong Library · lamps')
    }
    for(const z of [53.902,54.126,58.002,58.226]){
      const near=location3(18.5,12.496,z),far=location3(20,12.496,z)
      const handle=new T.Raycaster(near,east,.001,1.3).intersectObject(fixtures)[0]
      assert.ok(handle)
      const back=new T.Raycaster(far,east.clone().negate(),.001,1.5).intersectObject(frame)[0]
      if(back)assert.ok(handle.distance+back.distance>1.512,id+' '+z)
    }
    access.dispose()
  }
})
