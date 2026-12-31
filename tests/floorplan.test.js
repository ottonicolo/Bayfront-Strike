import test from 'node:test'
import assert from 'node:assert/strict'
import {getArena,radius} from '../src/arena.js'
import {buildings} from '../src/places.js'
import {canStand} from '../src/storeys.js'
import {furnishings,storeyHeight,roomType,roomName} from '../src/floorplan.js'

const districts=['campus','canopy','switchyard','highrise']
const houses=districts.flatMap(id=>buildings(getArena(id)))
const themes=['library','design','academic','sport','lab','hall','cafe','gallery','office']

test('Every room, lobby and rooftop in all four arenas has a consistent floor plan',t=>{
  const kinds=new Set(),names=new Set(),seen=new Set()
  let levels=0
  for(const h of houses){
    const step=storeyHeight(h)
    assert.ok(Number.isFinite(step)&&step>=3.1&&step<=5.5)
    assert.ok(Math.abs(step*h.floors+h.base-h.y)<1e-6)
    assert.deepEqual(furnishings(h,-1),[])
    assert.deepEqual(furnishings(h,.5),[])
    assert.deepEqual(furnishings(h,h.floors),[])
    assert.equal(roomType(h,h.floors),'roof')
    for(let i=0;i<h.floors;i++){
      const blocks=furnishings(h,i)
      assert.ok(Object.isFrozen(blocks)&&blocks.length>5&&blocks.length<90)
      assert.equal(furnishings(h,i),blocks)
      assert.equal(seen.has(blocks),false)
      seen.add(blocks)
      names.add(roomType(h,i))
      for(let lang=0;lang<3;lang++){
        const label=roomName(h,i,lang)
        assert.ok(lang?/[\u4e00-\u9fff]/.test(label):/^[A-Z]/.test(label))
      }
      for(const [index,p] of blocks.entries()){
        const {x,z,w,h:height,d,yaw,kind}=p
        assert.ok([x,z,w,d,height,yaw].every(Number.isFinite))
        assert.ok(w>0&&d>0&&height>0&&height<=step&&Object.isFrozen(p))
        assert.ok(x-w/2>=-5.601&&x+w/2<=10.001)
        assert.ok(z-d/2>=-9.001&&z+d/2<=9.001)
        assert.ok(z+d/2<=3||z-d/2>=6,'Main passage blocked by '+kind)
        assert.equal(canStand(h,i,x,z),false)
        for(let j=0;j<index;j++){
          const q=blocks[j]
          assert.ok(Math.abs(x-q.x)>=(w+q.w)*.5-.001||Math.abs(z-q.z)>=(d+q.d)*.5-.001,
            h.code+' '+i+' '+kind+' intersects '+q.kind)
        }
        kinds.add(kind)
      }
      levels++
    }
  }
  assert.equal(names.size,16)
  assert.ok(kinds.size>=19)
  t.diagnostic(houses.length+' building instances · '+levels+' floors · '+kinds.size+' furniture types')
})

function flood(h,i,pad){
  const width=201,height=181
  const cells=new Uint8Array(width*height)
  const queue=new Int32Array(width*height)
  const idx=(x,z)=>Math.round(10*x)+100+(Math.round(10*z)+90)*width
  for(let k=0;k<cells.length;k++)cells[k]=+canStand(h,i,(k%width-100)/10,((k/width|0)-90)/10,pad)
  const seed=idx(-8.9,5.3)
  assert.equal(cells[seed],1)
  let front=0,end=1
  queue[0]=seed
  cells[seed]=0
  while(front<end){
    const p=queue[front++]
    for(const q of [p-1,p+1,p-width,p+width])if(cells[q]){queue[end++]=q;cells[q]=0}
  }
  const orphan=cells.indexOf(1)
  assert.equal(orphan,-1,h.type+' '+roomType(h,i)+' at '+(orphan%width-100)/10+', '+((orphan/width|0)-90)/10)
  assert.ok(end>15000)
}

test('Both mirrored layouts of every room retain a continuous walkable network through the stair lobby',t=>{
  const seen=new Set()
  for(const type of themes)for(const code of ['A','B']){
    const h={type,code,base:0,y:32,floors:8}
    for(let i=0;i<h.floors;i++){
      const blocks=furnishings(h,i)
      const id=roomType(h,i)+(blocks[0].x<2.2?' left':' right')
      if(seen.has(id))continue
      seen.add(id)
      for(const pad of [radius,radius+.055,radius+.1])flood(h,i,pad)
      for(let x=-9.5;x<=9.5;x+=.5)assert.ok(canStand(h,i,x,4.5))
      for(let z=3;z<=8.5;z+=.5)for(const x of [-8.9,-7.8,-6.7])assert.ok(canStand(h,i,x,z))
    }
  }
  assert.equal(seen.size,32)
  t.diagnostic(seen.size+' room orientations × 3 collision margins')
})

test('Landmark buildings have specialised room collections',()=>{
  const visit=code=>houses.find(b=>b.code===code)
  const rooms=code=>{
    const h=visit(code)
    return new Set(Array.from({length:h.floors},(_,i)=>roomType(h,i)))
  }
  for(const [code,types] of Object.entries({
    L:['commons','reading','stacks'],M:['meeting','laboratory','office'],V:['studio','workshop','gallery'],
    VS:['court','fitness'],JCA:['auditorium'],GHX:['cafe'],UG:['gallery']
  }))for(const expected of types)assert.ok(rooms(code).has(expected),code+' '+expected)
  const library=visit('L')
  assert.equal(roomType(library,library.floors-1),'commons')
})
