import {passages} from '../src/passages.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Mesh,BufferGeometry,BufferAttribute,DoubleSide,Texture,Vector3,Raycaster} from 'three'
import {checkCampus} from './stairs-check.js'
import {World} from '../src/physics.js'
import {bridges,xDeck} from '../src/bridges.js'
import {stairs} from '../src/stairs.js'
import {flights} from '../src/stair-layout.js'

function campusModel(){
  const root=new Group()
  const read=file=>readFileSync(new URL('../site/models/'+file,import.meta.url))
  for(const {id} of JSON.parse(read('index.json'))){
    const bytes=read(id+'.glb')
    const end=20+bytes.readUInt32LE(12)
    const file=JSON.parse(bytes.subarray(20,end))
    function attribute(i,size){
      const a=file.accessors[i],v=file.bufferViews[a.bufferView]
      const C={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[a.componentType]
      return new BufferAttribute(new C(bytes.buffer,bytes.byteOffset+end+8+(a.byteOffset||0)+(v.byteOffset||0),size*a.count),size)
    }
    const source=new Group()
    source.name=id
    source.matrix.fromArray(file.nodes[0].matrix)
    source.matrixAutoUpdate=false
    for(const mesh of file.meshes)for(const p of mesh.primitives){
      const g=new BufferGeometry()
      g.setAttribute('position',attribute(p.attributes.POSITION,3))
      g.setIndex(attribute(p.indices,1))
      const item=new Mesh(g)
      item.material.side=DoubleSide
      item.material.userData=file.materials[p.material].extras||{}
      source.add(item)
    }
    root.add(source)
  }
  return root
}

function stairDetails(campus){
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.45)
  function height(p,objects){
    ray.ray.origin.copy(p).y+=.22
    const hit=ray.intersectObjects(objects,false)[0]
    assert.ok(hit,'Uncovered joint at '+p.toArray())
    return hit.point.y
  }
  for(const [id,name] of [[3200,'Z'],[3201,'X'],[3202,'U North'],[3203,'U South']]){
    const [,,lo,hi,x,z,u,v,X,Z,U,V]=flights.find(row=>row[0]===id)
    const rail=campus.getObjectByName(name+' / handrail')
    for(const [a,b,c,d] of [[x,z,X,Z],[u,v,U,V]]){
      const lower=new Vector3(a,lo+1.1,b),upper=new Vector3(c,hi+1.1,d)
      const dir=upper.clone().sub(lower).setY(0).normalize()
      for(const end of [lower,upper]){
        const values=[-.07,-.035,0,.035,.07].map(k=>height(end.clone().addScaledVector(dir,k),[rail]))
        for(let i=1;i<4;i++)assert.ok(Math.abs(values[i-1]-2*values[i]+values[i+1])<.007,'Sharp handrail transition at '+name)
      }
    }
  }
  const handrails=[]
  campus.traverse(o=>{if(o.name==='Handrails')handrails.push(o)})
  const [,,lo,hi,,,x,z,,,X,Z]=flights.find(row=>row[0]===78)
  const a=new Vector3(x,lo+1.005,z),b=new Vector3(X,hi+1.005,Z)
  const side=new Vector3(Z-z,0,x-X).normalize()
  for(const u of [.09,.26,.48,.73,.92]){
    const p=a.clone().lerp(b,u).addScaledVector(side,.139)
    assert.ok(Math.abs(height(p,handrails)-p.y)<.056)
  }
  const coping=[campus.getObjectByName('Stair flights')]
  for(const u of [.03,.33,.66,.97]){
    const p=new Vector3(-127.6846,7.5474,204.0498).lerp(new Vector3(-136.2646,12.5656,201.5674),u)
    p.add(new Vector3(-.0556,0,.19212))
    assert.ok(Math.abs(height(p,coping)-p.y)<.003)
  }
}

function bridgeContacts(campus){
  const glazing=campus.getObjectByName('X–Z / glazing').geometry.attributes.position
  const glass=Array.from({length:glazing.count},(_,i)=>new Vector3().fromBufferAttribute(glazing,i))
  for(const side of [-1,1])for(const h of [.11,1.38]){
    const junction=xDeck(90,side*3.15018,h)
    assert.equal(glass.filter(p=>p.distanceTo(junction)<.0001).length,2)
  }
  const decking=[campus.getObjectByName('Stair flights')]
  campus.traverse(o=>{
    if(o.visible&&o.isMesh&&o.material.userData.detail?.startsWith('I366301824103063A0_'))decking.push(o)
  })
  const frame=campus.getObjectByName('P / handrails').geometry.attributes.position
  const point=i=>new Vector3().fromBufferAttribute(frame,i)
  const up=new Raycaster(new Vector3(),new Vector3(0,1,0),1.30,4.25)
  const down=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.6)
  const posts=[]
  for(let i=0;i+7<frame.count;i++){
    const a=point(i),b=point(i+1)
    if(b.y-a.y<1.43||Math.hypot(a.x-b.x,a.z-b.z)>.0001)continue
    const foot=a.lerp(point(i+7),.5),head=b.lerp(point(i+6),.5)
    down.ray.origin.copy(foot).y+=.24
    up.ray.origin.copy(foot)
    const floor=down.intersectObjects(decking,false)[0]?.point
    const ceiling=up.intersectObjects(decking,false)[0]?.point
    assert.ok(floor&&floor.y>=foot.y&&floor.y-foot.y<.04,'Post base '+foot.toArray())
    assert.ok(ceiling&&ceiling.y<=head.y&&head.y-ceiling.y<.04,'Post head '+head.toArray())
    posts.push(foot)
    i+=23
  }
  assert.equal(posts.length,170)
  for(const [x,y,z] of [[130.32,8.723,78.944],[134.301,8.726,78.944],[133.247,6.706,84.832]]){
    const point=new Vector3(x,y,z)
    assert.ok(posts.some(base=>base.distanceTo(point)<.092),'Landing post '+point.toArray())
  }
}

test('outdoor flights on packed campus geometry',()=>{
  const campus=campusModel(),scene=new Group()
  scene.add(campus)
  const keys=['brick','bark','lawn','stone','leaf','sky','wood','concrete','aggregate','banyan','gate','asphalt','hibiscus','roof','cirrus','glass','steel','fern','diner']
  const maps=Object.fromEntries(keys.map(key=>[key,new Texture()]))
  stairs(scene,campus,maps)
  bridges(scene,campus,maps)
  passages(scene,campus,maps)
  stairDetails(campus)
  bridgeContacts(campus)
  const world=new World(campus)
  const {failed,total,treads,skylight}=checkCampus(world)
  assert.deepEqual(failed,[])
  assert.equal(total,1076)
  assert.equal(treads,1384)
  assert.equal(skylight.samples,176)
  assert.ok(skylight.minimum>=2.7)
})
