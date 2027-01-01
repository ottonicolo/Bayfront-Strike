import {test} from 'node:test'
import assert from 'node:assert/strict'
import {getArena} from '../src/arena.js'
import {building,buildings,roofAt} from '../src/places.js'
import {entrance} from '../src/storeys.js'

const areas={campus:45,canopy:7,switchyard:2,highrise:3}
const main=getArena('campus')
const themes=['academic','library','design','sport','hall','lab','cafe','gallery','office']
const keys='L M V VA VS AG BC CD CF DE EF FG FJ GH HJ P PQ QR QT ST TU R S N U W WH X JCA UG GHX CCST FSH MN A B C D E F G H J Q T'.split(' ')

test('Campus building identifiers remain stable across saves, regional maps and the room protocol',()=>{
  const full=buildings(main)
  assert.equal(full.reduce((n,h)=>n+h.floors,0),303)
  assert.deepEqual(full.map(h=>h.code),keys)
  for(const [area,count] of Object.entries(areas)){
    const arena=getArena(area),list=buildings(arena)
    assert.equal(buildings(arena),list)
    assert.equal(list.length,count)
    assert.equal(new Set(list.map(h=>h.id)).size,count)
    assert.equal(new Set(list.map(h=>h.code)).size,count)
    for(const h of list){
      assert.equal(h.id,keys.indexOf(h.code)+1)
      assert.equal(building(arena,h.id),h)
      assert.equal(building(main,h.id).code,h.code)
      assert.deepEqual(building(main,h.id).names,h.names)
      assert.ok(h.names.length===3&&h.names.every(s=>typeof s==='string'&&s.trim()===s&&s.length))
      assert.ok(themes.includes(h.type))
      assert.ok(Number.isInteger(h.floors)&&h.floors>=1)
      const height=(h.y-h.base)/h.floors
      assert.ok(height>=3.1&&height<=5.5,h.code)
      assert.equal(h.base,h.door.y)
      assert.ok(Object.isFrozen(h)&&Object.isFrozen(h.door))
    }
  }
  for(const id of [0,255,-1,1.5,'1','length',NaN])assert.equal(building(main,id),undefined)
  for(const mock of [null,undefined,{},{id:'campus'},{id:'unknown',campusCenter:[0,0]}]){
    assert.deepEqual(buildings(mock),[])
    assert.equal(building(mock,1),undefined)
    assert.equal(roofAt(mock,0,0),undefined)
  }
})

test('Deck rectangles stay above every half-metre model sample and within the playable bounds',()=>{
  for(const area of Object.keys(areas)){
    const arena=getArena(area),list=buildings(arena)
    for(const h of list){
      const w=h.width*.5,d=h.depth*.5,tag=area+' '+h.code
      assert.ok(w>=3&&d>=3&&h.skirt>=.27,tag)
      assert.ok(Math.abs(h.x)+w<=arena.width-.36&&Math.abs(h.z)+d<=arena.depth-.36,tag)
      assert.equal(roofAt(arena,h.x,h.z),h)
      for(const sx of [-1,1])for(const sz of [-1,1]){
        assert.equal(roofAt(arena,h.x+w*sx,h.z+d*sz),h,tag)
        assert.equal(roofAt(arena,h.x+w*sx,h.z+d*sz,.01),undefined,tag)
        assert.equal(roofAt(arena,h.x+(w-1)*sx,h.z+(d-1)*sz,1),h,tag)
      }
      for(const other of list){
        if(h===other)continue
        assert.ok(Math.abs(h.x-other.x)>w+other.width*.5||Math.abs(h.z-other.z)>d+other.depth*.5,tag)
      }
      let highest=0,lowest=Infinity
      for(let j=Math.floor(2*(h.z-d));j<=Math.floor(2*(h.z+d));j++){
        for(let i=Math.floor(2*(h.x-w));i<=Math.floor(2*(h.x+w));i++){
          const k=arena.indexOf(i*.5+.25,j*.5+.25)
          const crown=.01*Math.max(main.roof[k],main.floor[k],arena.wall[k],arena.ceiling[k])
          highest=Math.max(highest,crown)
          lowest=Math.min(lowest,crown)
        }
      }
      assert.ok(h.y>=highest+.15&&h.y-highest<1.5,tag)
      assert.ok(h.y-h.skirt<=lowest-.1,tag)
    }
  }
})

test('Each game entrance has an independent path, a clear exit lane and room around objectives',()=>{
  for(const area of Object.keys(areas)){
    const arena=getArena(area),list=buildings(arena),start=arena.nodes[0]
    for(const h of list){
      const d=h.door,tag=area+' '+h.code
      const n=arena.nodes[arena.nearest(d.x,d.z)]
      assert.ok(Math.hypot(d.x-n.x,d.z-n.z)<=1.5,tag)
      assert.ok(arena.clear(n.x,n.z,d.x,d.z,.407),tag)
      const approach={position:{x:n.x,z:n.z,y:arena.elevation(n.x,n.z)},grounded:true,alive:true,place:0}
      assert.equal(entrance(arena,approach)?.h.id,h.id,tag)
      assert.equal(arena.elevation(d.x,d.z),d.y,tag)
      assert.equal(arena.path(start.x,start.z,n.id).at(-1),n.id,tag)
      assert.ok(arena.safe(d.x,d.z,.8),tag)
      const top=arena.ceiling[arena.indexOf(d.x,d.z)]*.01
      assert.ok(!top||top-d.y>2.5,tag)
      const dx=-Math.sin(d.yaw),dz=-Math.cos(d.yaw)
      for(const offset of [-.42,0,.42]){
        const x=d.x-offset*dz,z=d.z+offset*dx
        assert.ok(arena.clear(x,z,x+dx*2.1,z+dz*2.1),tag)
      }
      for(const [x,z] of arena.goals)assert.ok(Math.hypot(d.x-x,d.z-z)>5,tag)
      for(const other of list){
        if(h!==other)assert.ok(Math.hypot(d.x-other.door.x,d.z-other.door.z)>5,tag)
      }
    }
  }
})

test('Approaching the library glass doors keeps the entrance available on both maps',()=>{
  for(const area of ['campus','canopy']){
    const arena=getArena(area),[cx,cz]=arena.campusCenter
    for(let i=0;i<=20;i++){
      const x=19.664-cx-i*.1,z=56.065-cz
      const position={x,z,y:arena.elevation(x,z)}
      assert.ok(arena.safe(x,z,.36))
      const gate=entrance(arena,{position,place:0,alive:true,grounded:true})
      assert.equal(gate?.action,'enter',area)
      assert.equal(gate.h.code,'L',area)
    }
  }
})
