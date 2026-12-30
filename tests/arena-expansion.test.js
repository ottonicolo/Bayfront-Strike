import test from 'node:test'
import assert from 'node:assert/strict'
import {arenas,getArena,radius,slabTime} from '../src/arena.js'

const previous={
  canopy:[17.58,27.12,28],
  switchyard:[20,32,27],
  highrise:[21.3,30,25]
}

function randomSequence(value){
  return ()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/4294967296)
}

function checkRoute(arena,x,z,to){
  const indices=arena.path(x,z,to)
  assert.equal(indices.at(-1),to)
  assert.equal(new Set(indices).size,indices.length)
  let last=-1
  for(const k of indices){
    const p=arena.nodes[k]
    if(last!==-1)assert.ok(arena.nav.hasEdge(last,k))
    assert.ok(arena.clear(x,z,p.x,p.z,radius-.0002))
    x=p.x;z=p.z;last=k
  }
}

for(const id of arenas)test(id+' gains usable side routes while keeping the original playing surface',()=>{
  const arena=getArena(id)
  const [w,d,count]=previous[id]
  assert.ok(arena.width>w*1.36&&arena.depth>d*1.36)
  assert.ok(arena.width*arena.depth>1.96*w*d)
  for(const box of arena.blocks.slice(count)){
    assert.ok(Math.abs(box.x)-box.w/2>=w||Math.abs(box.z)-box.d/2>=d)
  }
  for(const sign of [-1,1]){
    const onSide=arena.nodes.filter(p=>sign*p.x>w+1)
    assert.ok(onSide.length>22)
    assert.ok(arena.blocks.some(b=>sign*b.x>w+1))
    for(const n of [onSide[0],onSide.at(-1)]){
      for(const [x,z] of arena.spawns.flat())checkRoute(arena,x,z,n.id)
      for(const target of arena.markers)checkRoute(arena,n.x,n.z,target)
    }
    assert.ok(arena.spawns.some(row=>row.every(([,z])=>sign*z>d)))
    if(id==='highrise'){
      for(let z=-20;z<=20;z++){
        const h=2.32*Math.max(0,Math.min(1,(19.9-Math.abs(z))/6.6))
        for(const x of [16.1,20.94,arena.width-.39])assert.ok(Math.abs(arena.elevation(x*sign,z)-h)<1e-7)
      }
    }
  }
})

test('Campus supplies separated starts across all districts, connected to a single walkable network',()=>{
  const a=getArena('campus')
  assert.ok(a.width>=200&&a.depth>=200)
  assert.ok(arenas.every(k=>a.width*a.depth>25*getArena(k).width*getArena(k).depth))
  assert.ok(a.starts.length>=100)
  assert.ok(a.districts.length>=20)
  assert.ok(new Set(a.districts.map(d=>d.kind)).size>=8)
  for(const d of a.districts){
    const points=a.starts.filter(([x,z])=>Math.abs(x-d.x)<d.w/2&&Math.abs(z-d.z)<d.d/2)
    assert.ok(points.length>=3,'district '+d.id)
  }
  const marked=new Set([0])
  for(const k of marked)for(const j of a.nav.edges[k]){
    assert.ok(a.nav.hasEdge(j,k))
    const p=a.nodes[k],q=a.nodes[j]
    if(k<j)assert.ok(a.clear(p.x,p.z,q.x,q.z,radius+.14))
    marked.add(j)
  }
  assert.equal(marked.size,a.nodes.length)
  for(let i=0;i<a.starts.length;i++){
    const [x,z]=a.starts[i]
    assert.ok(a.safe(x,z,1.3))
    for(let j=0;j<i;j++){
      const [u,v]=a.starts[j]
      assert.ok(Math.hypot(x-u,z-v)>=19)
    }
    checkRoute(a,x,z,a.nearest(-x,-z))
  }
})

test('Campus collision and local navigation agree with brute-force geometry at seams and borders',()=>{
  const a=getArena('campus'),random=randomSequence(80931)
  const point=(n,i)=>i%5===0?(Math.floor(random()*2*n/8)*8-n):(random()*2-1)*(n+1)
  for(let i=0;i<1400;i++){
    const x=point(a.width,i),z=point(a.depth,i+1)
    const r=i%4===0?random()*5:radius
    const u=(random()-.5)*47,v=(random()-.5)*47
    const clear=a.blocks.every(b=>slabTime(x,0,z,u,0,v,{
      x0:b.x0-r,x1:b.x1+r,z0:b.z0-r,z1:b.z1+r
    },false)>1)
    assert.equal(a.clear(x,z,x+u,z+v,r),clear)
    const p={x,y:0,z}
    a.resolve(p)
    assert.ok(a.safe(p.x,p.z,radius-1e-7))
    const near=a.nodes[a.nearest(p.x,p.z)]
    assert.ok(near&&a.clear(p.x,p.z,near.x,near.z,radius-.0002))
    if(i%50===0){
      const expected=a.nodes.filter(q=>(x-q.x)**2+(z-q.z)**2<=19**2).map(q=>q.id)
      assert.deepEqual(a.nearby(x,z,19).sort((a,b)=>a-b),expected)
    }
  }
})

test('Campus rays match the wall and canopy solids, including axis-aligned and vertical probes',()=>{
  const a=getArena('campus'),random=randomSequence(7021)
  const boxes=a.blocks.concat(a.canopies.map(({x,z,h,w,d})=>({
    x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0:h,y1:h+.38
  })))
  for(const c of a.canopies){
    assert.equal(a.wallDistance({x:c.x,y:c.h-.5,z:c.z},{x:0,y:1,z:0}),.5)
  }
  for(let i=0;i<2400;i++){
    const [x,z]=a.starts[i%a.starts.length]
    const y=i%4?1.61:random()*24
    const angle=random()*Math.PI*2
    const u=i%7?Math.cos(angle):0,w=i%9?Math.sin(angle):0
    const v=i%3||!u&&!w?random()-.43:0
    const cap=100+random()*132
    let closest=cap
    for(const b of boxes)closest=Math.min(closest,slabTime(x,y,z,u,v,w,b))
    const hit=a.index.trace({x,y,z},{x:u,y:v,z:w},cap)
    assert.ok(Math.abs(closest-hit)<1e-7)
  }
})

test('Navigation clears tight corners and lets a bot already on the upper rim return to its deck',()=>{
  for(const [id,x,z] of [['canopy',-4.895,-8.73],['switchyard',-15.039,-32.039]]){
    const a=getArena(id)
    checkRoute(a,x,z,a.markers[0])
  }
  const a=getArena('highrise')
  for(const side of [-1,1]){
    const x=side*15.665,z=side*-12.585
    const p={x,y:a.elevation(x,z),z}
    a.resolve(p)
    assert.equal(p.x,x)
    assert.equal(p.y,2.32)
    assert.ok(a.clear(x,z,side*16.3,z,radius))
    assert.equal(a.clear(side*14.4,z,side*16.3,z,radius),false)
    checkRoute(a,x,z,a.markers[1])
  }
})
