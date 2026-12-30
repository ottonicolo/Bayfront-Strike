import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createArsenal} from '../src/arsenal.js'
import {gear} from '../src/ordnance.js'
import {maps} from '../src/maps.js'
import {dyeColors,fxColors} from '../src/suit-colors.js'

function setup(){
  const view=createArsenal()
  const material=view.scene.getObjectByName('Support glove').material
  const shader={...T.ShaderLib.standard,uniforms:{}}
  material.onBeforeCompile(shader)
  return {view,material,...shader.uniforms}
}

test('Both gloves track the wearer, share the cloth texture and keep their buffers across outfit changes',()=>{
  const {view,material,handTones,handThread,handCloth,handGrip}=setup()
  const texture=new T.Texture(),original=maps.fabric
  const saved=[],bands=new Set()
  view.scene.traverse(o=>{
    if(o.name==='Support glove'||o.name==='Frame'){
      assert.equal(o.material,material)
      saved.push([o,o.geometry,o.geometry.attributes.position,o.geometry.attributes.finish])
    }
  })
  assert.equal(saved.length,8)
  try{
    maps.fabric=texture
    for(let body=0;body<8;body++)for(let dye=0;dye<16;dye++)for(let fx=0;fx<8;fx++){
      view.update({weapon:Object.keys(gear)[body%4],suit:{dye,body,fx},time:dye+body/3})
      assert.equal(handCloth.value,texture)
      assert.equal(handGrip.value.x,1)
      assert.equal(handGrip.value.w,body)
      assert.equal(handGrip.value.z>0,fx!==0)
      assert.ok(handGrip.value.z<.19)
      assert.equal(handTones.value[1].getHexString(),dyeColors[dye].slice(1))
      if(fx!==6)assert.equal(handTones.value[7].getHexString(),fxColors[fx].slice(1))
      assert.ok(handTones.value.every(tone=>tone.toArray().every(c=>c>=0&&c<=1)))
      bands.add(handThread.value.getHexString())
    }
    assert.equal(bands.size,8)
    for(const [mesh,geometry,positions,finish] of saved){
      assert.equal(mesh.geometry,geometry)
      assert.equal(geometry.attributes.position,positions)
      assert.equal(geometry.attributes.finish,finish)
      assert.equal(positions.version,0)
    }
    maps.fabric=null
    view.update({})
    assert.equal(handCloth.value,null)
    assert.equal(handGrip.value.x,0)
    assert.equal(handTones.value[1].getHexString(),dyeColors[0].slice(1))
    assert.equal(handGrip.value.z,0)
  }finally{
    if(original===undefined)delete maps.fabric
    else maps.fabric=original
    texture.dispose()
  }
})

test('Glove joints release and settle with each magazine without moving through the sight line',()=>{
  const {view,handGrip,handRelease}=setup()
  const p=new T.Vector3(),project=new T.Matrix4()
  for(const weapon of Object.keys(gear)){
    const model=view.scene.getObjectByName(gear[weapon].name.toUpperCase())
    const hands=['Frame','Support glove'].map(name=>model.getObjectByName(name))
    for(const mesh of hands){
      const {position,finish,normal,wear}=mesh.geometry.attributes
      let crease=false
      for(let i=0;i<position.count;i++){
        if(finish.getW(i)<1.5)continue
        assert.ok(finish.getW(i)<=9)
        assert.ok(Math.abs(p.fromBufferAttribute(normal,i).length()-1)<1e-5)
        if(mesh===hands[0]?wear.getZ(i)<0:wear.getZ(i)>0)crease=true
      }
      assert.ok(crease)
    }
    for(const aspect of [9/21,1,16/9,32/9]){
      for(const pose of [{},{ads:.25,fire:0},{ads:.75,fire:0},{ads:1},{ads:1,fire:0},
        {reload:.14},{reload:.5},{reload:.86},{reload:1},{draw:.68},{}]){
        view.update({weapon,aspect,...pose})
        assert.equal(handGrip.value.y>.95,pose.fire===0)
        const releasing=pose.reload===.14||pose.reload===.86
        assert.equal(handRelease.value.length()>.8,releasing)
        view.scene.updateMatrixWorld()
        for(const mesh of hands){
          project.multiplyMatrices(view.camera.projectionMatrix,mesh.matrixWorld)
          const {position,finish,wear}=mesh.geometry.attributes
          let closest=1
          for(let i=0;i<position.count;i++){
            if(finish.getW(i)<1.5)continue
            const amount=wear.getZ(i)
            p.fromBufferAttribute(position,i)
            if(amount>0)p.addScaledVector(handRelease.value,amount)
            else p.z-=amount*handGrip.value.y
            p.applyMatrix4(project)
            if(p.z< -1||p.z>1)continue
            closest=Math.min(closest,(p.x*aspect)**2+p.y**2)
          }
          assert.ok(closest>.11**2)
        }
      }
    }
  }
})
