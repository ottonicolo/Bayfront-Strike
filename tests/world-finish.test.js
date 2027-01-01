import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {windows} from '../src/glazing.js'
import {aircraftSkin} from '../src/transit-finish.js'
import {medicalCase} from '../src/medical-case.js'
import {bounce,grained,lacquer} from '../src/interior-light.js'
import {leafLight,understorey} from '../src/botany.js'
import {detail} from '../src/surface.js'

test('Window rebates measure each pane in millimetres independent of texture coordinates',()=>{
  const mat=windows({},new T.Vector3(),new T.Vector3(4,5,6))
  const g=new T.BufferGeometry()
  const p=[0,0,0,2,0,0,2,3,0,0,3,0,2,0,0,2,0,1,2,2,1,2,2,0]
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute([.1,.1,.6,.1,.6,.8,.1,.8,0,0,1,0,1,1,0,1],2))
  mat.glass.describePanes(g)
  const {rebate,roomMeasures}=g.attributes
  assert.ok(rebate.array instanceof Uint16Array)
  assert.equal(rebate.count,p.length/3)
  assert.equal(roomMeasures.count,rebate.count)
  for(let i=0;i<8;i++){
    assert.equal(rebate.getX(i)+rebate.getY(i),i<4?2000:1000)
    assert.equal(rebate.getZ(i)+rebate.getW(i),i<4?3000:2000)
  }
  assert.ok(roomMeasures.array.every(Number.isFinite))
})

test('Case hardware stays in one instanced batch and its feet rest on the ground',()=>{
  const m=medicalCase(200)
  assert.equal(m.count,200)
  assert.ok(m.isInstancedMesh&&m.material.isMeshStandardMaterial)
  const g=m.geometry
  assert.equal(g.groups.length,0)
  assert.ok(g.index.count/3<=960)
  g.computeBoundingBox()
  assert.equal(g.boundingBox.min.y,0)
  assert.ok(g.boundingBox.max.y<.48)
  assert.ok(g.boundingBox.min.x>-.43&&g.boundingBox.max.x<.43)
  assert.ok(g.boundingBox.min.z>-.312&&g.boundingBox.max.z<.312)
  assert.ok(g.attributes.normal.array.every(Number.isFinite))
})

test('Neighbouring material variants cache separately and keep Three lighting hooks intact',()=>{
  const surfaces=[understorey({mulch:new T.Texture()}),leafLight(new T.MeshLambertMaterial()),aircraftSkin(),aircraftSkin(true),medicalCase(1).material]
  for(const tag of ['B36556','T','B364311819','B111111111','I']){
    const m=new T.MeshStandardMaterial()
    detail(m,tag,{})
    surfaces.push(m)
  }
  for(const m of [lacquer(),grained('wood',1,0,3)]){
    bounce(m,{value:4},{walls:new T.Vector4(),climate:new T.Vector4()},.6)
    surfaces.push(m)
  }
  assert.equal(new Set(surfaces.map(m=>m.customProgramCacheKey())).size,surfaces.length)
  for(const m of surfaces){
    const template=m.isMeshStandardMaterial?T.ShaderLib.standard:T.ShaderLib.lambert
    const shader={vertexShader:template.vertexShader,fragmentShader:template.fragmentShader,uniforms:{}}
    m.onBeforeCompile(shader)
    assert.ok(shader.vertexShader.includes('#include <begin_vertex>'))
    assert.ok(shader.fragmentShader.includes('#include <opaque_fragment>'))
    assert.ok(shader.fragmentShader.includes('#include <lights_fragment_begin>'))
    assert.ok(!shader.vertexShader.includes('\\n')&&!shader.fragmentShader.includes('\\n'))
  }
})
