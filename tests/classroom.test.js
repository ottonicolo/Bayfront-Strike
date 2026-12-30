import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,DoubleSide,Group,Matrix4,MeshBasicMaterial,Ray,Triangle,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {Batch,Bay} from '../src/fabric.js'
import {World} from '../src/physics.js'
import {classroom} from '../src/classroom.js'
import {bayCampus} from '../src/bay-campus.js'
import {hallPoint,roomPoint,rooms as seminarRooms,studioPoint,suitePoint,suites} from '../src/bay-plan.js'

function build(id){
  const hall=id==='UG06'
  const lower=id==='UG12'||id==='UG13'
  const suite=suites.findIndex(plan=>plan.id===id)
  const [w,h,d]=hall?[16.3,4.34,14.2]:lower?[id==='UG12'?9.6:6.4,4.22,8.62]:suite>=0?[suites[suite].width,4.22,8.62]:[10.8,4.22,8.65]
  const layers={},root=new Group()
  const room=new Bay({layer:k=>layers[k]??=new Batch()},w,(...p)=>new Vector3(...p))
  classroom(room,w,h,d,id)
  const floor=z=>hall?Math.min(0,Math.max(-.96,.096*(z-12.5))):0
  const ranges=hall?[0,2.5,12.5,d]:[0,d]
  for(let i=1;i<ranges.length;i++){
    const a=ranges[i-1],b=ranges[i]
    room.zone.layer('slab').face(room.at(0,floor(a),a),room.at(0,floor(b),b),room.at(w,floor(b),b),room.at(w,floor(a),a),0xb1aca9)
  }
  const meshes={},material=new MeshBasicMaterial()
  for(const [key,batch] of Object.entries(layers)){
    meshes[key]=batch.flush(root,material,key)
  }
  return {meshes,root,floor,w,h,d,id,hall,lower,suite}
}

const rooms=['UG06','105','106','107','109','110','UG12','UG13'].map(build)
const campus=new Group(),scene=new Group()
scene.add(campus)
bayCampus(scene,campus)
const world=new World(campus)
test('HHB teaching rooms stay within their shells and furniture budget',t=>{
  let triangles=0
  for(const {meshes,w,d,h,hall,id,lower} of rooms){
    for(const mesh of Object.values(meshes)){
      const g=mesh.geometry
      triangles+=g.index.count/3
      for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite),id+' / '+mesh.name)
      g.computeBoundingBox()
      const {min:a,max:b}=g.boundingBox
      assert.ok(a.x>=(lower?-.067:-.001)&&b.x<=w+.008&&a.z>=(lower?-.009:-.001)&&b.z<=d+(hall?.001:.17)&&b.y<=h+.001&&a.y>=(hall?-.97:-.001),id+' / '+mesh.name)
    }
  }
  assert.ok(triangles<=255000,triangles)
  t.diagnostic(triangles+' triangles')
})

test('Every seat has a view of the screen and all eight rooms match the published capacities',()=>{
  for(const {meshes,root,w,floor,hall,id,suite} of rooms){
    const interiors=new World(root)
    const target=new Vector3(w/2,hall?1.88:id==='UG13'?2.25:2.18,.256)
    const bvh=new MeshBVH(meshes.chair.geometry)
    const beam=new Ray(new Vector3(),new Vector3(0,-1,0))
    let count=0
    for(let i=0;i<(hall?10:id==='UG12'?6:5);i++){
      const z=hall?3.18+i*.96:id==='UG12'?2.684+i*.916:suite>=0?2.633+i*1.009:2.66+i*1.15
      let left=null
      for(let x=.02;x<w;x+=.023){
        beam.origin.set(x,floor(z)+1.3,z)
        const hit=!!bvh.raycastFirst(beam,DoubleSide,0,.62)
        if(hit&&left===null)left=x
        if(!hit&&left!==null){
          const eye=new Vector3((left+x)/2,floor(z)+1.235,z-.18)
          const ray=new Ray(eye,target.clone().sub(eye).normalize())
          const view=interiors.bvh.raycastFirst(ray,DoubleSide)
          assert.ok(view&&view.point.distanceTo(target)<.003,[id,eye.toArray(),view?.point.toArray()])
          count++
          left=null
        }
      }
    }
    assert.equal(count,{UG06:200,UG12:48,UG13:28,105:56,106:58,107:58,109:38,110:60}[id],id)
  }
})

function roomTransform({id,hall,lower,suite}){
  if(hall)return hallPoint
  if(lower)return studioPoint.bind(null,id==='UG12'?0:1)
  if(suite>=0)return suitePoint.bind(null,suite)
  return roomPoint.bind(null,seminarRooms.findIndex(r=>r.id===id))
}

function walk(world,route,speed){
  const p=new Vector3(...route[0])
  const m={grounded:true,flying:false,vy:0,stepVelocity:0,stepOffset:0}
  for(const [x,y,z] of route.slice(1)){
    let distance=Math.hypot(x-p.x,z-p.z)
    const ticks=(distance+.75)*120/speed
    for(let i=0;i<ticks&&distance>.05;i++){
      m.vx=(x-p.x)*speed/distance
      m.vz=(z-p.z)*speed/distance
      m.vy=m.grounded?0:Math.max(-30,m.vy-29/120)
      world.move(p,m,1/120)
      distance=Math.hypot(x-p.x,z-p.z)
    }
    assert.ok(distance<.06&&Math.abs(p.y-y)<.07,[x,y,z,p.toArray()])
    assert.ok(!world.lowCeiling(p))
  }
}

test('Both doors and aisles in each room connect to the real hallway, including the theatre slope',()=>{
  for(const {hall,id,lower,suite} of rooms){
    const route=hall
      ?[[4.16,0,13.9],[4.16,-.96,2.37],[12.14,-.96,2.37],[12.14,0,13.9]]
      :id==='109'?[[1.02,0,.42],[1.83,0,1.32],[1.83,0,7.287],[5.37,0,7.287],[5.37,0,2.183],[6.18,0,2.09],[6.18,0,.42]]
      :id==='110'?[[1.02,0,.42],[2,0,1.32],[2,0,7.287],[9.5,0,7.287],[9.5,0,1.32],[10.48,0,.42]]
      :id==='UG12'?[[1.42,0,.64],[2.26,0,1.36],[2.26,0,7.93],[7.39,0,7.93],[7.39,0,1.36],[8.18,0,.64]]
      :id==='UG13'?[[1.42,0,.64],[1.89,0,1.34],[1.89,0,7.93],[4.51,0,7.93],[4.51,0,1.34],[4.98,0,.64]]
      :[[1.67,0,.34],[2,0,1.22],[2,0,7.94],[8.8,0,7.94],[8.8,0,1.21],[9.13,0,.34]]
    const point=roomTransform({id,hall,lower,suite})
    const outside=x=>point(x,0,hall?15.25:-1.1)
    const full=[outside(route[0][0]),...route.map(p=>point(...p)),outside(route.at(-1)[0])]
    walk(world,full,4)
    walk(world,full.reverse(),5.5)
  }
})

test('Clear and frosted partitions stop the player at the glass from either direction',()=>{
  for(const {id,w:width,lower,suite} of rooms){
    if(!lower&&suite<0)continue
    const at=(u,y,v)=>new Vector3(...(lower?studioPoint(id==='UG12'?0:1,u,y,v):suitePoint(suite,u,y,v)))
    for(const h of [1.16,2.26]){
      const windows=[[at(width*.49,h,8.62),at(width*.49,h,9.02)]]
      if(id==='UG12')windows.push([at(0,h,1.18),at(-.4,h,1.18)])
      for(const [wall,outside] of windows){
        for(const sign of [-1,1]){
          const dir=wall.clone().sub(outside).normalize().multiplyScalar(sign)
          const ray=new Ray(wall.clone().addScaledVector(dir,-.4),dir)
          const first=world.bvh.raycastFirst(ray,DoubleSide,0,.403)
          assert.ok(first&&first.point.distanceTo(wall)<.003,[id,h,wall.toArray(),first?.point.toArray()])
        }
      }
    }
  }
})

test('The concrete piers are closed on both sides of the rear glass',()=>{
  for(const {meshes,id,d,suite} of rooms){
    if(suite<0)continue
    const bvh=new MeshBVH(meshes.structure.geometry)
    const x=id==='109'?4.61:3.66
    for(const [start,end,dir] of [[d+.4,d-.024,-1],[d-1.17,d-.764,1]]){
      const ray=new Ray(new Vector3(x,1.63,start),new Vector3(0,0,dir))
      const hit=bvh.raycastFirst(ray,DoubleSide)
      assert.ok(hit&&Math.abs(hit.point.z-end)<.005,id)
    }
  }
})

test('Exterior walls, lobby floors and ceiling fixtures stay clear of the rooms',()=>{
  const box=new Box3(),tri=new Triangle(),up=new Vector3(0,1,0)
  for(const room of rooms){
    const {id,w,h,d,hall}=room
    const at=roomTransform(room),base=new Vector3(...at(0,0,0))
    const x=new Vector3(...at(1,0,0)).sub(base)
    const z=new Vector3(...at(0,0,1)).sub(base)
    const inverse=new Matrix4().makeBasis(x,up,z).setPosition(base).invert()
    const volumes=[new Box3(new Vector3(.08,.001,.08),new Vector3(w-.08,h-.04,d-.08))]
    if(hall)volumes.push(new Box3(new Vector3(.08,-.958,.08),new Vector3(w-.08,.001,2.49)))
    scene.traverse(mesh=>{
      if(!mesh.isMesh||mesh.name.startsWith(id+' / '))return
      const g=mesh.geometry,index=g.index.array
      const toLocal=inverse.clone().multiply(mesh.matrixWorld)
      if(!g.boundingBox)g.computeBoundingBox()
      box.copy(g.boundingBox).applyMatrix4(toLocal)
      if(!volumes.some(v=>v.intersectsBox(box)))return
      const vertices=g.attributes.position
      for(let i=0;i<index.length;i+=3){
        tri.setFromAttributeAndIndices(vertices,index[i],index[i+1],index[i+2])
        tri.a.applyMatrix4(toLocal)
        tri.b.applyMatrix4(toLocal)
        tri.c.applyMatrix4(toLocal)
        if(volumes.some(v=>v.intersectsTriangle(tri)))assert.fail(id+' / '+mesh.name)
      }
    })
  }
})

test('The last row gives at least 1.1 m of clearance in front of each rear pier',()=>{
  for(const {meshes,id,d,suite} of rooms){
    if(suite<0)continue
    const seats=meshes.chair.geometry
    seats.computeBoundingBox()
    const base=d-.394-.751/2
    assert.ok(base-seats.boundingBox.max.z>=1.1,id)
  }
})
