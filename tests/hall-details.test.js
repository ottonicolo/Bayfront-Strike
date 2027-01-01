import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {getArena} from '../src/arena.js'
import {buildings,indoorPoint} from '../src/places.js'
import {furnishings,roomType,storeyHeight} from '../src/floorplan.js'
import {createHalls} from '../src/halls.js'
import {maps} from '../src/maps.js'

const campus=buildings(getArena('campus'))
const house=code=>campus.find(building=>building.code===code)
function visit(rig,building,level){
  const p=indoorPoint(building,-8.9,4.5)
  rig.update(building,new T.Vector3(p.x,building.base+level*storeyHeight(building)+1.58,p.z),level)
  rig.group.updateMatrixWorld(true)
  return rig.group.children.find(layer=>layer.userData.level===level).getObjectByName('Room')
}
function hit(room,origin,direction,far){
  const ray=new T.Raycaster(origin.applyMatrix4(room.matrixWorld),direction.transformDirection(room.matrixWorld),.001,far)
  return ray.intersectObjects(room.children.filter(mesh=>!mesh.material.transparent),false)[0]
}

test('Glazing clears the cabinets and door frames leave the passage open on every campus floor',t=>{
  const rig=createHalls(),box=new T.Box3(),matrix=new T.Matrix4()
  let doors=0,floors=0
  try{
    for(const b of campus)for(let i=0;i<b.floors;i++){
      const pieces=furnishings(b,i)
      const walls=pieces.filter(a=>a.z===2.48&&(a.kind==='partition'||a.kind==='glass')).sort((a,b)=>a.x-b.x)
      const openings=walls.slice(1).map((a,j)=>new T.Box3(
        new T.Vector3(walls[j].x+walls[j].w*.5+.084,.026,2.35),
        new T.Vector3(a.x-a.w*.5-.084,2.12,2.61)
      ))
      const room=visit(rig,b,i)
      const cabinet=pieces.find(a=>a.kind==='cabinet'&&a.style===3)
      const panes=room.getObjectByName('window')
      if(!panes.geometry.boundingBox)panes.geometry.computeBoundingBox()
      for(let j=0;j<panes.count;j++){
        panes.getMatrixAt(j,matrix)
        box.copy(panes.geometry.boundingBox).applyMatrix4(matrix)
        if(box.max.x<cabinet.x-cabinet.w*.5||box.min.x>cabinet.x+cabinet.w*.5)continue
        assert.ok(box.min.y>cabinet.h+.1,b.code+' '+i+' cabinet overlaps a sill')
      }
      floors++
      assert.ok(room.getObjectByName('shadow').count<=pieces.length)
      doors+=openings.length
      if(!openings.length)continue
      for(const mesh of room.children){
        if(mesh.name==='shadow')continue
        if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
        for(let k=0;k<mesh.count;k++){
          mesh.getMatrixAt(k,matrix)
          box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix)
          if(box.max.z<2.35||box.min.z>2.61)continue
          for(const opening of openings)if(box.intersectsBox(opening))assert.fail(b.code+' '+i+' '+mesh.name+' overlaps a doorway')
        }
      }
    }
    assert.ok(doors>0)
    t.diagnostic(floors+' floors · '+doors+' clear interior doorways')
  }finally{rig.dispose()}
})

test('Print atlases stay correctly inset and the bound volumes, screens and desk prints face outward',()=>{
  const prior={spines:maps.spines,studies:maps.studies}
  const spines=maps.spines=new T.Texture(),studies=maps.studies=new T.Texture()
  const rig=createHalls(),pose=new T.Matrix4(),seen=new Set()
  try{
    for(const [code,i] of [['L',1],['L',2],['V',1],['V',2],['M',4]]){
      const room=visit(rig,house(code),i)
      for(const mesh of room.children){
        if(!/^(spines|art)[01]$/.test(mesh.name))continue
        const books=mesh.name.startsWith('spines')
        assert.equal(mesh.material.map,books?spines:studies)
        const uv=mesh.geometry.attributes.uv,y=mesh.name.endsWith('1')?0:.5
        for(let j=0;j<uv.count;j++){
          assert.ok(uv.getX(j)>0&&uv.getX(j)<1)
          assert.ok(uv.getY(j)>y&&uv.getY(j)<y+.5)
        }
        for(const j of new Set([0,mesh.count>>1,mesh.count-1])){
          mesh.getMatrixAt(j,pose)
          const normal=new T.Vector3().setFromMatrixColumn(pose,2).normalize()
          const kind=books?'spines':Math.abs(normal.y)>.9?'desk':code==='M'?'computer':'print'
          seen.add(kind)
          if(kind==='desk')assert.ok(normal.y>.99)
          const point=new T.Vector3().setFromMatrixPosition(pose).addScaledVector(normal,.073)
          const first=hit(room,point,normal.negate(),.086)
          assert.ok(first?.object===mesh,code+' '+i+' '+mesh.name+' behind '+first?.object?.name)
        }
      }
    }
    assert.deepEqual(seen,new Set(['spines','print','desk','computer']))
  }finally{
    rig.dispose()
    for(const [key,value] of Object.entries(prior))if(value===undefined)delete maps[key]
    else maps[key]=value
    spines.dispose()
    studies.dispose()
  }
})

test('Library skylights cap the upper commons and the transparent lower windows still reveal the view',()=>{
  const rig=createHalls(),library=house('L'),pose=new T.Matrix4()
  try{
    const room=visit(rig,library,library.floors-1)
    const sky=room.getObjectByName('skylight'),windows=room.getObjectByName('window')
    assert.ok(sky?.count>0&&windows?.count>0)
    assert.ok(room.getObjectByName('glass').material.transparent)
    for(let j=0;j<windows.count;j++){
      windows.getMatrixAt(j,pose)
      const p=new T.Vector3(.12,-.372,0).applyMatrix4(pose)
      p.z-=.34
      const first=hit(room,p,new T.Vector3(0,0,1),.38)
      assert.ok(first?.object===windows,'Opaque lower panel in bay '+j)
    }
    assert.equal(visit(rig,library,1).getObjectByName('skylight'),undefined)
  }finally{rig.dispose()}
})

test('Sport, performance, studio and computer rooms have different fixtures and finishes',()=>{
  const rig=createHalls(),position=new T.Vector3(),matrix=new T.Matrix4()
  try{
    for(const code of ['VS','FSH']){
      const building=house(code),room=visit(rig,building,0)
      assert.equal(roomType(building,0),'court')
      const hoops=room.getObjectByName('hoop')
      assert.equal(hoops.count,2)
      for(let i=0;i<hoops.count;i++){
        hoops.getMatrixAt(i,matrix)
        position.setFromMatrixPosition(matrix)
        assert.ok(position.y<=3.051&&position.y>2)
        assert.ok(position.y+.845<storeyHeight(building))
      }
    }
    for(const code of ['JCA','CCST']){
      const chairs=visit(rig,house(code),0).getObjectByName('cushion')
      const color=new T.Color()
      let seats=0
      for(let j=0;j<chairs.count;j++){
        chairs.getMatrixAt(j,matrix)
        if(Math.abs(matrix.elements[13]-.43)>.025)continue
        chairs.getColorAt(j,color)
        assert.ok(code==='JCA'?color.r>color.b:color.b>color.r)
        seats++
      }
      assert.ok(seats>=12)
    }
    assert.equal(roomType(house('V'),13),'workshop')
    const computers=visit(rig,house('M'),4)
    assert.equal(roomType(house('M'),4),'laboratory')
    assert.equal(computers.getObjectByName('spines0'),undefined)
    assert.ok(computers.getObjectByName('art0')?.count>0)
  }finally{rig.dispose()}
})

test('Glass counters sit on the corridor boundary with real depth and leave the route clear',t=>{
  const rig=createHalls(),pose=new T.Matrix4(),p=new T.Vector3()
  let bays=0,sites=0
  try{
    for(const b of campus){
      const layer=visit(rig,b,0).parent,stairs=layer.getObjectByName('Stairs')
      const panes=stairs.getObjectByName('glass')
      if(!panes)continue
      sites++
      assert.ok(panes.visible&&panes.material.transparent)
      const {right,end}=b.plan
      for(let j=0;j<panes.count;j++){
        panes.getMatrixAt(j,pose)
        p.setFromMatrixPosition(pose)
        assert.ok(Math.abs(p.x-right)<.012&&p.z>10&&p.z<end-1)
        const direction=new T.Vector3(1,0,0)
        const location=new T.Vector3(right-.52,p.y,p.z)
        const back=hit(stairs,location,direction,2.48)
        assert.ok(back&&back.distance>.58,b.code+' display depth')
        const rim=hit(stairs,new T.Vector3(right-.52,.968,p.z),new T.Vector3(1,0,0),.62)
        assert.ok(rim&&rim.distance>.35,b.code+' counter projects into passage')
        bays++
      }
      if(b.code==='L'){
        const names=layer.userData.signs.map(s=>s.text)
        assert.ok(names.includes('Service Counter')&&names.includes('Self Check'))
      }
      rig.update(b,{y:b.base+storeyHeight(b)+1.58},1)
      assert.equal(panes.visible,false)
      visit(rig,b,0)
      assert.equal(panes.visible,true)
    }
    assert.equal(bays,59)
    assert.equal(sites,43)
    t.diagnostic(bays+' glazed displays and counters in '+sites+' entries')
  }finally{rig.dispose()}
})
