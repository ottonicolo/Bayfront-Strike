import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {makeBoot,makeGlove} from '../src/suit-limbs.js'
import {makeHaircut} from '../src/suit-head.js'

test('Five crossings stand clear of the boot tongue from collar to toe',()=>{
  const boot=new Mesh(makeBoot(1),new MeshBasicMaterial())
  const ray=new Raycaster(new Vector3(0,0,-.5),new Vector3(0,0,1))
  function depth(y){
    ray.ray.origin.y=y*.001
    const hit=ray.intersectObject(boot,false)[0]
    assert.ok(hit)
    return -hit.point.z*1000
  }
  try{
    let previous=0
    for(const [lace,gap] of [[39,32],[24,17],[12,7],[2,-3],[-8,-13]]){
      const ridge=depth(lace),relief=ridge-depth(gap)
      assert.ok(relief>4&&relief<31)
      assert.ok(ridge>previous+9)
      previous=ridge
    }
  }finally{
    boot.geometry.dispose()
    boot.material.dispose()
  }
})

test('Glove fingers curl symmetrically while the wrist stays attached',()=>{
  for(const side of [-1,1]){
    const reach=['flex','','peace'].map(gesture=>{
      const glove=makeGlove(side,gesture)
      glove.computeBoundingBox()
      const {min,max}=glove.boundingBox
      assert.ok(min.y>-.2&&max.y>.03)
      assert.ok(max.x<.061&&min.x>-.061)
      assert.ok(glove.index.count/3<2000)
      glove.dispose()
      return -min.y
    })
    assert.ok(reach[0]+.025<reach[1]&&reach[1]+.01<reach[2])
  }
})

test('Close hairstyles retain continuous lighting directions in compact vertex data',()=>{
  for(let id=0;id<8;id++){
    const haircut=makeHaircut(1,id)
    const {textile,margins,coating}=haircut.attributes
    assert.ok(coating.normalized&&coating.array.BYTES_PER_ELEMENT===1)
    const axis=new Vector3()
    let strands=0
    for(let i=0;i<margins.count;i++){
      if(margins.getW(i)!==255)continue
      assert.equal(textile.getZ(i),8)
      axis.fromBufferAttribute(margins,i).subScalar(128)
      assert.ok(Math.abs(axis.length()-122)<1)
      strands++
    }
    if(id!==2)assert.ok(strands>150)
    haircut.dispose()
  }
})
