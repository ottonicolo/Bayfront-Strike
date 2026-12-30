import * as T from 'three'
import fs from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Motion} from '../src/motion.js'
import {World} from '../src/physics.js'
import {courtyard} from '../src/courtyard.js'
import {stairs} from '../src/stairs.js'
import {District,Bay,location3} from '../src/fabric.js'
import {north} from '../src/north.js'
import {eastern} from '../src/eastern.js'
import {blockY} from '../src/block-y.js'
import {blockZ} from '../src/block-z.js'
import {academic} from '../src/academic.js'
import {arcade} from '../src/arcades.js'
import {landmarks} from '../src/landmarks.js'
import {MeshBVH,StaticGeometryGenerator} from 'three-mesh-bvh'
const models=new URL('../site/models/',import.meta.url)
function load(id){
  const bytes=fs.readFileSync(new URL(id+'.glb',models))
  const end=20+bytes.readUInt32LE(12)
  const file=JSON.parse(bytes.subarray(20,end))
  const group=new T.Group()
  group.name=id
  group.matrix.fromArray(file.nodes[0].matrix)
  group.matrixAutoUpdate=false
  function attr(id,size){
    const a=file.accessors[id],v=file.bufferViews[a.bufferView]
    const ArrayType={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType]
    const offset=bytes.byteOffset+end+8+(a.byteOffset||0)+(v.byteOffset||0)
    return new T.BufferAttribute(new ArrayType(bytes.buffer,offset,size*a.count),size)
  }
  for(const primitive of file.meshes[0].primitives){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',attr(primitive.attributes.POSITION,3))
    geo.setIndex(attr(primitive.indices,1))
    const mesh=new T.Mesh(geo)
    const m=file.materials[primitive.material]
    mesh.material.name=m.name
    mesh.material.userData=m.extras||{}
    group.add(mesh)
  }
  return group
}

function assemble(objects){
  const builder=new StaticGeometryGenerator(objects)
  builder.attributes=['position']
  builder.useGroups=false
  return new MeshBVH(builder.generate())
}

const inverse=new T.Matrix4().makeRotationY(.27053)
const round=x=>Math.round(x*1000)/1000
const samples=[[0,0],[-.37,.28],[.37,.28],[.37,-.28],[-.37,-.28]]

test('Academic façades, arcade and landmarks retain backing and unobstructed signage', t=>{
  const axes=[],panes=[],titles=[]
  const axis=District.prototype.axis,glass=Bay.prototype.glass
  t.mock.method(District.prototype,'axis',function(...span){
    const bay=axis.call(this,...span)
    bay.span=span
    axes.push(span)
    return bay
  })
  t.mock.method(Bay.prototype,'glass',function(x,y,z,w,h,...more){
    panes.push({bay:this,x,y,z,w,h})
    return glass.call(this,x,y,z,w,h,...more)
  })
  t.mock.method(Bay.prototype,'title',function(title,x,y,z,w,h){
    titles.push({bay:this,x,y,z,w,h,title})
  })
  const scene=new T.Scene(),campus=new T.Group(),maps={}
  for(const key of ['brick','concrete','stone','aggregate','sky'])maps[key]=new T.Texture()
  for(const file of fs.readdirSync(models).filter(x=>/^B.*\.glb$/.test(x)))campus.add(load(file.slice(0,-4)))
  const survey=[...campus.children]
  campus.updateMatrixWorld(true)
  academic(scene,campus,maps)
  arcade(scene,campus,maps)
  landmarks(scene,campus,maps)
  campus.updateMatrixWorld(true)
  scene.updateMatrixWorld(true)
  const fixtures=[]
  for(const group of [...scene.children,...campus.children.slice(survey.length)])group.traverse(obj=>{
    if(obj.isMesh&&!obj.name.endsWith('glass')&&!obj.name.endsWith('lamps'))fixtures.push(obj)
  })
  const shell=assemble(survey),detail=assemble(fixtures)
  const adjacent=assemble(survey.filter(o=>o.name.startsWith('B3669418502')))
  const ray=new T.Ray()
  const hit=(tree,max,min=0)=>tree.raycastFirst(ray,T.DoubleSide,min,max)?.distance??Infinity
  const defects=[],connections=[]
  for(const {bay,x,y,z,w,h,title} of [...panes,...titles]){
    const center=bay.at(x,y,z)
    const normal=bay.at(x,y,z+1).sub(center).normalize()
    const pos=center.clone().applyMatrix4(inverse).toArray().map(round)
    const [u,v,s]=pos
    const junction=Math.abs(v-30.84)<.005&&Math.abs(u-92.866)<.01&&s< -161.49&&s> -162.55
    const corridor=u>75&&u<76&&s> -164&&s< -157&&v<17.1
    let covered=0,unbacked=0,hidden=0,realink=0
    for(const [dx,dy] of samples){
      ray.origin.copy(bay.at(x+dx*w,y+dy*h,z))
      ray.direction.copy(normal)
      const front=hit(shell,corridor?1.32:.53),finish=hit(detail,.031,.0002)
      if(isFinite(front)){
        if(corridor)assert.fail('U walkway overlaps glazing at '+pos)
        covered++
        if(junction&&Math.abs(hit(adjacent,.53)-front)<.001)realink++
      }
      if(isFinite(finish))hidden++
      ray.direction.negate()
      if(!isFinite(hit(shell,1.1))&&!isFinite(hit(detail,1.1,.0002)))unbacked++
      if(title&&!dx&&!dy){
        assert.ok(hit(detail,.08,.0002)<.08,title+' backing')
        ray.direction.copy(normal)
        assert.equal(hit(detail,1,.0002),Infinity,title+' clearance')
        assert.equal(hit(shell,1),Infinity,title+' survey clearance')
      }
    }
    const record={pos,span:bay.span,title,covered,unbacked,hidden}
    const linked=junction&&covered>=3&&covered===realink
    if(linked)connections.push(record)
    if((covered>=3&&!linked)||unbacked>=3||hidden>=3)defects.push(record)
  }
  t.diagnostic(JSON.stringify({axes:axes.length,panes:panes.length,titles:titles.length,connections}))
  assert.ok(axes.length>=250&&panes.length>=10000&&titles.length>=19)
  assert.ok(connections.length<=2)
  assert.deepEqual(defects,[])
})

const zones=[
  [blockY,['3667718559'],1800],
  [blockZ,['3652918658','3653018611'],1900],
  [north,['3666818521','3669418502','3664018430','3658618440'],1100],
  [eastern,['3659818376','3662718393','3663518314','3662618344','3655618355','3660518399'],1300]
]
const panelSamples=[[0,0],[.33,.27],[-.33,-.27],[.33,-.27],[-.33,.27]]
for(const [build,codes,minimum] of zones)test(build.name+' glazing against its own shell and fixtures',t=>{
  const scene=new T.Scene(),campus=new T.Group(),maps={}
  const files=fs.readdirSync(models)
  for(const code of codes){
    const file=files.find(f=>f.startsWith('B'+code)&&f.endsWith('.glb'))
    assert.ok(file,code)
    campus.add(load(file.slice(0,-4)))
  }
  for(const key of ['brick','concrete','stone','aggregate','sky','wood','lawn','banyan'])maps[key]=new T.Texture()
  campus.updateMatrixWorld(true)
  const shell=assemble(campus)
  build(scene,campus,maps)
  scene.updateMatrixWorld(true)
  const panes=[],fixtures=[],defects=[]
  scene.traverse(o=>{
    if(!o.isMesh||o.material.name==='Enamel lettering')return
    if(o.name.endsWith('· glass')||o.material.name.endsWith('· glass'))panes.push(o)
    else fixtures.push(o)
  })
  campus.updateMatrixWorld(true)
  campus.traverse(o=>{
    if(o.isMesh&&o.name.endsWith('· glass'))panes.push(o)
  })
  const detail=assemble(fixtures)
  const ray=new T.Ray()
  const hit=(tree,max,min=0)=>tree.raycastFirst(ray,T.DoubleSide,min,max)
  let checked=0
  for(const item of panes){
    const positions=item.geometry.attributes.position
    assert.equal(positions.count%4,0)
    if(item.material.describePanes)assert.equal(item.geometry.attributes.roomMeasures.count,positions.count)
    const vertex=i=>new T.Vector3().fromBufferAttribute(positions,i).applyMatrix4(item.matrixWorld)
    for(let i=0;i<positions.count;i+=4){
      const p=vertex(i),w=vertex(i+1).sub(p),h=vertex(i+3).sub(p)
      const normal=w.clone().cross(h).normalize()
      if(w.length()<.16||h.length()<.18||Math.abs(normal.y)>.075)continue
      const n=Math.max(1,Math.round(w.length()/1.57))
      for(let j=0;j<n;j++){
        checked++
        let covered=0,unbacked=0,hidden=0
        for(const [dx,dy] of panelSamples){
          ray.origin.copy(p).addScaledVector(w,(j+.5+dx)/n).addScaledVector(h,.5+dy)
          ray.direction.copy(normal)
          if(hit(shell,.53))covered++
          if(hit(detail,.031,.0002))hidden++
          ray.direction.negate()
          if(!hit(shell,1.1)&&!hit(detail,1.1,.0002))unbacked++
        }
        if(covered>=3||hidden>=3||unbacked>=3){
          const pos=p.clone().addScaledVector(w,(j+.5)/n).addScaledVector(h,.5).toArray().map(round)
          defects.push({pos,covered,hidden,unbacked})
        }
      }
    }
  }
  t.diagnostic(JSON.stringify({checked,defects:defects.length}))
  assert.ok(checked>=minimum)
  assert.deepEqual(defects,[])
  if(build===blockY){
    campus.updateMatrixWorld(true)
    const collision=assemble(campus)
    for(const [x,z,y] of [[132.065,-202.331,81.639],[135.358,-198.343,81.595],[139.019,-193.917,81.6],[142.884,-189.328,81.624],[146.224,-185.187,80.587]]){
      ray.origin.set(x+.08,y+1,z)
      ray.direction.set(0,-1,0)
      assert.ok(Math.abs(hit(collision,2)?.point.y-y)<.16,'fan cover '+x)
    }
  }
})

test('CDEF court connects to the upper walk through all four flights',()=>{
  const scene=new T.Scene(),campus=new T.Group()
  const keys=['brick','concrete','stone','aggregate','sky','wood','lawn','banyan','bark']
  const maps=Object.fromEntries(keys.map(key=>[key,new T.Texture()]))
  for(const id of ['B365561835502063A0','T36000180000106E12'])campus.add(load(id))
  scene.add(campus)
  campus.updateMatrixWorld(true)
  stairs(scene,campus,maps)
  courtyard(scene,campus,maps)
  const world=new World(campus)
  const route=[[-1.84,4.848,137.63],[-1.84,6.706,144.23],[-1.84,7.293,148.42],[-6.56,9.662,148.52],[-6.56,9.662,150.36],[1.21,11.285,150.33]]
  for(const sprint of [false,true])for(const path of [route,route.slice().reverse()]){
    const p=location3(...path[0])
    const motion=new Motion()
    motion.grounded=true
    motion.keys.add('KeyW')
    if(sprint)motion.keys.add('ControlLeft')
    for(const target of path.slice(1)){
      const point=location3(...target)
      for(let i=0;i<600;i++){
        const d=point.clone().sub(p).setY(0)
        if(d.length()<.111)break
        world.step(p,motion,1/120,Math.atan2(-d.x,-d.z))
      }
      assert.ok(p.distanceTo(point)<.19,'CDEF '+target+' sprint='+sprint)
    }
  }
})

test('BC piers reach ground, CD glazing clears the terraces and lights clear column heads',t=>{
  const piers=[],lights=[],low=[],ground=load('T36000180000106E12')
  ground.updateMatrixWorld(true)
  const terrain=assemble([ground]),down=new T.Vector3(0,-1,0)
  const {post,box,glass}=Bay.prototype
  t.mock.method(Bay.prototype,'post',function(mat,x,y,z,r,h,...args){
    if(mat==='pier/solid')piers.push({bay:this,x,z,r,base:y-h/2,center:this.at(x,y,z).applyMatrix4(inverse)})
    return post.call(this,mat,x,y,z,r,h,...args)
  })
  t.mock.method(Bay.prototype,'box',function(mat,x,y,z,w,h,d,...args){
    if(mat==='lamps'&&w>1)lights.push({bay:this,x,z,w,d})
    return box.call(this,mat,x,y,z,w,h,d,...args)
  })
  t.mock.method(Bay.prototype,'glass',function(x,y,z,w,h,...more){
    const pt=this.at(x,y,z).applyMatrix4(inverse)
    if(y<16&&pt.z>171.6&&pt.z<172&&pt.x> -29&&pt.x<11)low.push([pt.x,y-h/2])
    return glass.call(this,x,y,z,w,h,...more)
  })
  t.mock.method(Bay.prototype,'title',()=>{})
  const maps={}
  for(const key of ['brick','concrete','stone','aggregate','sky'])maps[key]=new T.Texture()
  academic(new T.Scene(),new T.Group(),maps)
  const south=piers.filter(p=>p.center.x> -56&&p.center.x< -41&&Math.abs(p.center.z-174.8)<.32)
  assert.equal(south.length,3)
  for(const p of south){
    const ray=new T.Ray(location3(p.center.x,16,p.center.z),down)
    const floor=terrain.raycastFirst(ray,T.DoubleSide,0,16)?.point.y
    assert.ok(floor>=p.base,'BC column at '+p.center.toArray())
  }
  assert.ok(low.length>=24)
  for(const [x,sill] of low)assert.ok(sill>(x>4.88?11.72:11.35),'CD sill at '+x)
  assert.ok(lights.length>=100)
  for(const l of lights)for(const p of piers)if(l.bay===p.bay){
    const dx=Math.max(0,Math.abs(p.x-l.x)-l.w/2),dz=Math.max(0,Math.abs(p.z-l.z)-l.d/2)
    assert.ok(Math.hypot(dx,dz)>p.r+.134,'fixture at '+p.center.toArray())
  }
  t.diagnostic(JSON.stringify({lights:lights.length,sills:low.length,piers:south.length}))
})
