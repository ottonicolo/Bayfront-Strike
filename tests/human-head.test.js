import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Mesh,MeshBasicMaterial,PerspectiveCamera,Raycaster,Triangle,Vector3} from 'three'
import {makeHead,makeHaircut,makeBun} from '../src/suit-head.js'
import {mirrorLens,mirrorDistance} from '../src/fitting.js'
import {createFrames} from '../src/frames.js'
import {starter} from '../src/wardrobe.js'

const levels=[[1,'Close ',3,14000],[0,'',18,4500],[-1,'Distant ',53,750]]
const dummy=()=>({id:0,alive:true,team:0,position:new Vector3(),yaw:Math.PI,pitch:0,grounded:true,
  weapon:'rifle',speed:0,fire:10,hit:10})
function model(level,feminine){
  return [makeHead(level,0),makeHaircut(level,feminine),...(feminine&&level>=0?[makeBun()]:[])]
}

test('Human starter hair, ears and goggles have finite normals and stay within each detail budget',()=>{
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  for(const [level,,,limit] of levels)for(const feminine of [false,true]){
    const parts=model(level,feminine)
    let triangles=0
    for(const g of parts){
      const {position,normal}=g.attributes,index=g.index.array
      triangles+=index.length/3
      for(let i=0;i<normal.count;i++)assert.ok(Math.abs(a.fromBufferAttribute(normal,i).lengthSq()-1)<.001)
      for(let i=0;i<index.length;i+=3){
        a.fromBufferAttribute(position,index[i])
        b.fromBufferAttribute(position,index[i+1]).sub(a)
        c.fromBufferAttribute(position,index[i+2]).sub(a)
        assert.ok(b.cross(c).lengthSq()>1e-23)
      }
    }
    assert.ok(triangles<limit)
    const cut=parts[1]
    cut.computeBoundingBox()
    assert.ok(feminine?cut.boundingBox.max.x>.21&&cut.boundingBox.max.z>.21:cut.boundingBox.max.z<.16)
  }
})

test('Both starter portraits show their brows, eyes, nose and smile at front and oblique angles',()=>{
  const material=new MeshBasicMaterial(),ray=new Raycaster(),target=new Vector3(),from=new Vector3()
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),weights=new Vector3()
  for(const [level] of levels)for(const feminine of [false,true]){
    const meshes=model(level,feminine).map(g=>new Mesh(g,material))
    function hit(point,angle=0){
      from.set(Math.sin(angle),0,-Math.cos(angle))
      ray.set(from,target.copy(point).sub(from).normalize())
      const first=ray.intersectObjects(meshes,false)[0]
      assert.ok(first)
      const {face,object:{geometry:{attributes:{position,textile}}}}=first
      Triangle.getBarycoord(first.point,a.fromBufferAttribute(position,face.a),b.fromBufferAttribute(position,face.b),
        c.fromBufferAttribute(position,face.c),weights)
      const blend=weights.x*textile.getW(face.a)+weights.y*textile.getW(face.b)+weights.z*textile.getW(face.c)
      return {role:textile.getZ(face.a),point:first.point,blend}
    }
    for(const [x,y] of [[-35,26],[35,26],[-32,0],[32,0],[0,-43],[-24,-71],[0,-72],[24,-71]]){
      const front=hit(new Vector3(x*.001,y*.001,0))
      for(const sample of [front,hit(front.point,-.68),hit(front.point,.68)]){
        assert.equal(sample.role,7)
        assert.ok(sample.blend>.98)
      }
    }
    for(const x of [-.04,.04])assert.equal(hit(new Vector3(x,.104,0)).role,feminine?8:9)
  }
  material.dispose()
})

test('Headgear keeps the intended eye and lower face coverage at each distance',()=>{
  const material=new MeshBasicMaterial(),ray=new Raycaster(),point=new Vector3(),front=new Vector3(0,0,1)
  for(const [level] of levels)for(let slot=1;slot<=7;slot++){
    const mesh=new Mesh(makeHead(level,slot),material)
    for(const y of [26,0,-44,-70]){
      const uncovered=slot!==5&&(slot!==6||y>=0)
      for(const x of y>=0?[-47,-35,-23,23,35,47]:[-22,0,22]){
        ray.set(point.set(x*.001,y*.001,-1),front)
        const hit=ray.intersectObject(mesh,false)[0]
        assert.ok(hit)
        assert.equal(mesh.geometry.attributes.textile.getZ(hit.face.a)===7,uncovered)
      }
    }
  }
  material.dispose()
})

test('Switching headgear removes the free hairstyle and restoring it follows the moving head at every distance',()=>{
  const f=createFrames(1),actor=dummy(),view=new Vector3(0,1.6,0),head=new Matrix4(),cut=new Matrix4()
  try{
    for(const [,prefix,z] of levels)for(let face=0;face<8;face++){
      view.z=z
      actor.pitch=face%2?.65:-.32
      actor.yaw+=.53
      for(const slot of [0,1,2,3,4,5,6,7,0]){
        f.update([actor],1,.016,[{...starter,face,head:slot}],view)
        const visible=f.group.children.filter(m=>m.visible&&m.name.includes('Wind hair'))
        assert.equal(visible.length,slot?0:1)
        if(slot)continue
        const slotId=[0,2,4,6,1,3,5,7][face]
        assert.equal(visible[0].name,prefix+'Wind hair'+(slotId?' '+slotId:''))
        visible[0].getMatrixAt(0,cut)
        f.group.getObjectByName(prefix+'Helmet').getMatrixAt(0,head)
        assert.ok(head.equals(cut))
      }
    }
  }finally{f.dispose()}
})

test('Turning either default portrait keeps the whole hairstyle in the fitting camera on narrow and wide screens',()=>{
  const f=createFrames(1),actor={...dummy(),preview:true},matrix=new Matrix4(),point=new Vector3()
  try{
    for(const face of [0,4])for(const aspect of [.43,.868,1.77]){
      const {zoom,focus}=mirrorLens(face,'face'),distance=mirrorDistance(zoom,aspect)
      const camera=new PerspectiveCamera(33,aspect,.032,18)
      camera.position.set(0,focus+distance*.067,distance)
      camera.lookAt(0,focus,0)
      camera.updateMatrixWorld()
      let extent=0
      for(let step=0;step<36;step++){
        actor.yaw=Math.PI+step*Math.PI/18
        f.update([actor],step*.1,.016,[{...starter,face}],camera.position)
        for(const m of f.group.children){
          if(!m.visible||!/(Helmet|Wind hair|Tied hair)/.test(m.name))continue
          m.getMatrixAt(0,matrix)
          const p=m.geometry.attributes.position
          for(let i=0;i<p.count;i++){
            point.fromBufferAttribute(p,i).applyMatrix4(matrix).project(camera)
            extent=Math.max(extent,Math.abs(point.x),Math.abs(point.y))
          }
        }
      }
      assert.ok(extent>.1&&extent<.97)
    }
  }finally{f.dispose()}
})
