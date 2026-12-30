import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {campusGrove} from '../src/campus-grove.js'
import {campusPlan} from '../src/campus.js'

const plan=campusPlan()
const solid=plan.blocks.filter(b=>b.style==='building')
const pots=plan.blocks.filter(b=>b.style==='planter'&&b.h>.9)
const shade='Tree shade'
const walls=solid.concat(plan.canopies.map(c=>({
  x0:c.x-c.w/2,x1:c.x+c.w/2,z0:c.z-c.d/2,z1:c.z+c.d/2,y0:c.h,y1:c.h+.38
})))
const inside=(p,b)=>p.x>=b.x0&&p.x<=b.x1&&p.z>=b.z0&&p.z<=b.z1

function setup(compact=false){
  const group=new T.Group()
  const grove=campusGrove(group,plan,compact)
  return {group,grove}
}

for(const compact of [false,true]){
  test('Campus plantings match the playable layout at '+(compact?'compact':'full')+' detail',()=>{
    const {group}=setup(compact)
    const matrix=new T.Matrix4(),p=new T.Vector3(),center=new T.Vector3()
    const trees=new Set(),beds=new Set()
    assert.ok(group.children.length<=28)
    for(const m of group.children){
      assert.ok(m.isInstancedMesh)
      const name=m.material.name
      const position=m.geometry.attributes.position
      for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
      if(name===shade)continue
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,matrix)
        center.setFromMatrixPosition(matrix)
        const tree=plan.trees.find(b=>inside(center,b))
        const bed=tree?null:pots.find(b=>inside(center,b))
        assert.ok(tree||bed)
        if(bed)beds.add(bed)
        if(name==='Tree crowns'){
          assert.ok(tree&&!trees.has(tree))
          trees.add(tree)
          assert.ok(Math.abs(center.x-tree.x)+Math.abs(center.z-tree.z)<.0001)
        }
        const nearby=tree?walls.filter(b=>b.x1+5>tree.x&&b.x0-5<tree.x&&b.z1+5>tree.z&&b.z0-5<tree.z):null
        for(let j=0;j<position.count;j++){
          p.fromBufferAttribute(position,j).applyMatrix4(matrix)
          if(bed){
            assert.ok(inside(p,bed)&&p.y<1.46)
          }else{
            if(p.y>.2&&p.y<2.55)assert.ok(inside(p,tree))
            if(name==='Tree crowns'||name==='New growth')assert.ok(p.y>2.55&&p.y<tree.h+.001)
            for(const b of nearby)assert.ok(p.y<=b.y0||p.y>=b.y1||!inside(p,b))
          }
        }
      }
    }
    assert.equal(trees.size,plan.trees.length)
    assert.equal(beds.size,pots.length)
  })
}

test('Shadow passes retain every caster across view changes',()=>{
  const {group,grove}=setup()
  const matrix=new T.Matrix4()
  function positions(mesh){
    const poses=[]
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix)
      poses.push(matrix.elements.slice(12,15).join(','))
    }
    return poses.sort()
  }
  const casters=group.children.filter(m=>m.castShadow)
  const initial=casters.map(positions)
  const camera=new T.PerspectiveCamera(76,16/9,.06,550)
  const planes=new T.Frustum()
  for(let i=0;i<5;i++){
    camera.position.set(i*19,1.61,i*7)
    camera.rotation.y=i*1.3
    camera.updateMatrixWorld()
    planes.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    grove(i,camera.position,camera,planes)
    let shown=0
    for(const [id,m] of casters.entries()){
      const count=m.count
      shown+=count
      assert.ok(count<initial[id].length)
      assert.ok(m.visible)
      m.onBeforeShadow()
      assert.deepEqual(positions(m),initial[id])
      m.onAfterShadow()
      assert.equal(m.count,count)
    }
    assert.ok(shown>0)
  }
})

test('Occluded volumes are entirely behind a solid wall, including their corners',()=>{
  const {grove}=setup()
  const eye=new T.Vector3(),point=new T.Vector3(),hit=new T.Vector3(),ray=new T.Ray(eye)
  const buildings=solid.map(b=>new T.Box3(new T.Vector3(b.x0,b.y0,b.z0),new T.Vector3(b.x1,b.y1,b.z1)))
  let seed=552,hidden=0,seen=0
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<72;i++){
    eye.set((rnd()-.5)*422,1.01+rnd()*1.45,(rnd()-.5)*422)
    grove(i,eye)
    assert.equal(grove.hidden(eye.x,eye.y,eye.z,1),false)
    for(let j=0;j<90;j++){
      const x=(rnd()-.5)*422,z=(rnd()-.5)*422,y=j%2?.95:rnd()*14,r=j%2?1.87:.1+rnd()*4
      if(!grove.hidden(x,y,z,r)){seen++;continue}
      hidden++
      const blocked=buildings.some(b=>{
        if(b.containsPoint(eye))return false
        for(let k=0;k<8;k++){
          point.set(x+(k&1?r:-r),y+(k&2?r:-r),z+(k&4?r:-r))
          ray.direction.subVectors(point,eye).normalize()
          if(!ray.intersectBox(b,hit)||hit.distanceToSquared(eye)>point.distanceToSquared(eye))return false
        }
        return true
      })
      assert.ok(blocked)
    }
  }
  assert.ok(hidden>1000&&seen>200)
})
