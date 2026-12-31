import test from 'node:test'
import assert from 'node:assert/strict'
import {arenas,getArena,radius} from '../src/arena.js'
import {globalCell,stride,stepHeight} from '../src/podium.js'

const regions={
  campus:[-32,-6,128,194,105000,3900,32000,8000],
  canopy:[-6,78,34,44,16000,650,2800,650],
  switchyard:[-57,-60,44,36,12000,550,4300,950],
  highrise:[0,1,42,38,18000,780,7400,1400]
}
const full=getArena('campus')
const near=(x,y,tolerance=1e-7)=>assert.ok(Math.abs(x-y)<=tolerance,x+' vs '+y)
const safeStep=(a,b)=>a>0&&b>0&&Math.abs(a-b)<=stepHeight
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
    assert.ok(arena.clear(x,z,p.x,p.z,radius))
    x=p.x;z=p.z;last=k
  }
}
function cellCount(a){
  const seen=new Uint8Array(a.floor.length),queue=new Int32Array(a.floor.length)
  const n=a.nodes[0],start=a.indexOf(n.x,n.z)
  seen[start]=1
  queue[0]=start
  let end=1
  for(let head=0;head<end;head++){
    const k=queue[head]
    for(const direction of [-1,1,-stride,stride]){
      const q=k+direction
      if(!seen[q]&&safeStep(a.floor[k],a.floor[q])){
        seen[q]=1
        queue[end++]=q
      }
    }
  }
  return end
}

for(const id of Object.keys(regions)){
  test(id+' uses the main campus samples, correct local bounds and a connected terrain surface',()=>{
    const a=getArena(id)
    const [cx,cz,width,depth,minCells,minNodes,minCovered,minSteps]=regions[id]
    assert.deepEqual(a.campusCenter,[cx,cz])
    assert.deepEqual(a.origin,[cx,0,cz,-.27053,true])
    assert.equal(a.width,width)
    assert.equal(a.depth,depth)
    assert.equal(a.floor.length,640*880)
    assert.ok(a.nodes.length>=minNodes)
    let count=0,covered=0,steps=0,open=0,low=Infinity,high=0
    for(let k=0;k<a.floor.length;k++){
      const h=a.floor[k]
      if(!h)continue
      count++
      const [x,z]=a.center(k)
      assert.equal(k,a.indexOf(x,z))
      assert.equal(k,globalCell(x+cx,z+cz))
      assert.equal(h,full.floor[k])
      assert.equal(a.wall[k],full.wall[k])
      assert.equal(a.ceiling[k],full.ceiling[k])
      assert.ok(Math.abs(x)<=width-radius&&Math.abs(z)<=depth-radius)
      assert.ok(a.walkable(x,z))
      near(a.elevation(x,z),h*.01)
      low=Math.min(low,h)
      high=Math.max(high,h)
      if(a.ceiling[k]){
        covered++
        assert.ok(a.ceiling[k]-h>=181)
        assert.ok(full.roof[k]>=a.ceiling[k])
      }else open++
      for(const off of [1,stride]){
        const next=a.floor[k+off]
        if(!next||Math.abs(next-h)<=5)continue
        const u=x+(off===1?.5:0),v=z+(off===1?0:.5)
        if(safeStep(h,next)){
          steps++
          near(a.elevation((x+u)*.5,(z+v)*.5),.005*(h+next))
          assert.ok(a.clear(x,z,u,v,radius))
        }else{
          assert.equal(a.clear(x,z,u,v,radius),false)
          near(a.elevation((x+u)*.5,(z+v)*.5),next*.01)
        }
      }
    }
    assert.ok(count>=minCells&&covered>=minCovered&&steps>=minSteps)
    assert.ok(open>count*.46)
    assert.equal(cellCount(a),count)
    assert.ok(low>=355&&high<=1660&&high-low>=(id==='canopy'?32:690))
    for(const side of [-1,1]){
      for(const [x,z] of [[side*width,0],[0,side*depth],[side*(width+.5),side*(depth+.5)]]){
        assert.equal(a.walkable(x,z),false)
        assert.equal(a.elevation(x,z),0)
        assert.equal(a.safe(x,z,radius),false)
      }
    }
  })

  test(id+' connects both sides of every route and preserves all real graph edges',()=>{
    const a=getArena(id),seen=new Set([0])
    let narrow=0
    for(const i of seen){
      const n=a.nodes[i],neighbors=a.nav.edges[i]
      assert.equal(n.id,i)
      assert.ok(a.safe(n.x,n.z,radius))
      if(!a.safe(n.x,n.z,.7))narrow++
      assert.equal(neighbors.length,new Set(neighbors).size)
      assert.ok(neighbors.length>0)
      for(const [j,k] of neighbors.entries()){
        const q=a.nodes[k]
        assert.ok(k!==i&&a.nav.hasEdge(k,i))
        near(a.nav.cost[i][j],Math.hypot(n.x-q.x,n.z-q.z))
        if(i<k)assert.ok(a.clear(n.x,n.z,q.x,q.z,radius))
        seen.add(k)
      }
    }
    assert.equal(seen.size,a.nodes.length)
    assert.ok(narrow>40)
    for(const sign of [-1,1]){
      for(const [axis,span] of [['x',a.width],['z',a.depth]]){
        const fringe=a.nodes.filter(n=>sign*n[axis]>.72*span)
        assert.ok(fringe.length>=6)
        for(const n of [fringe[0],fringe.at(-1)]){
          for(const [x,z] of a.spawns.flat())checkRoute(a,x,z,n.id)
          for(const target of a.markers)checkRoute(a,n.x,n.z,target)
          if(id==='campus')checkRoute(a,n.x,n.z,a.nearest(-n.x,-n.z))
        }
      }
    }
    if(id==='campus')return
    assert.ok(arenas.includes(id))
    assert.deepEqual(a.spawns.map(row=>row.length),[5,5])
    assert.equal(a.goals.length,2)
    for(const [i,[x,z]] of a.goals.entries()){
      assert.equal(a.nearest(x,z),a.markers[i])
      assert.ok(a.safe(x,z,2.65))
    }
    for(const team of a.spawns)for(const [i,[x,z]] of team.entries()){
      assert.ok(a.safe(x,z,1.1))
      for(const [u,v] of team.slice(0,i))assert.ok(Math.hypot(x-u,z-v)>=2.75)
      for(const goal of a.markers)checkRoute(a,x,z,goal)
    }
  })
}

test('The full map retains distinct playable approaches to the square, tower, library and wings',()=>{
  const a=full
  assert.equal(a.starts.length,160)
  assert.ok(arenas.every(id=>a.width*a.depth>15*getArena(id).width*getArena(id).depth))
  const [cx,cz]=a.campusCenter
  const anchors=[[-7,95],[1,84],[-12,41],[-70,-70],[-23,-34],[-61,131],[51,-130],[-26,3]]
  for(const [i,[x,z]] of a.starts.entries()){
    assert.ok(a.safe(x,z,1.1))
    if(i<anchors.length){
      const [u,v]=anchors[i]
      assert.ok(Math.hypot(x+cx-u,z+cz-v)<4)
    }
    for(const [u,v] of a.starts.slice(0,i))assert.ok(Math.hypot(x-u,z-v)>=10)
    checkRoute(a,x,z,a.nearest(-x,-z))
  }
  for(const side of [-1,1]){
    assert.ok(a.starts.filter(([x])=>side*x>80).length>=4)
    assert.ok(a.starts.filter(([,z])=>side*z>110).length>=20)
  }
})

test('Resolving arbitrary positions at map borders and wall corners always restores a route',()=>{
  const random=randomSequence(80931)
  for(const id of Object.keys(regions)){
    const a=getArena(id)
    for(let i=0;i<12000;i++){
      const x=(random()*2-1)*(a.width+3),z=(random()*2-1)*(a.depth+3)
      const p={x,y:0,z}
      a.resolve(p)
      assert.ok(a.safe(p.x,p.z,radius))
      const q=a.nodes[a.nearest(p.x,p.z)]
      assert.ok(q&&a.clear(p.x,p.z,q.x,q.z,radius))
      const placed={...p}
      a.resolve(placed)
      assert.deepEqual(placed,p)
      if(i%70===0){
        const r=2+(i%29)
        const expected=a.nodes.filter(q=>(x-q.x)**2+(z-q.z)**2<=r*r).map(q=>q.id)
        assert.deepEqual(a.nearby(x,z,r).sort((m,n)=>m-n),expected)
      }
    }
  }
})

function referenceDistance(a,p,d,limit){
  const times=[0,limit]
  for(const axis of ['x','z']){
    if(!d[axis])continue
    const end=p[axis]+limit*d[axis]
    const lo=Math.floor(2*Math.min(p[axis],end)),hi=Math.ceil(2*Math.max(p[axis],end))
    for(let i=lo;i<=hi;i++){
      const t=(i*.5-p[axis])/d[axis]
      if(t>0&&t<limit)times.push(t)
    }
  }
  times.sort((x,y)=>x-y)
  for(let i=1;i<times.length;i++){
    const t=times[i-1],end=times[i],middle=(t+end)*.5
    if(end-t<1e-10)continue
    const x=p.x+middle*d.x,z=p.z+middle*d.z
    if(Math.abs(x)>=a.width||Math.abs(z)>=a.depth)return t
    const k=globalCell(x+a.campusCenter[0],z+a.campusCenter[1])
    const y=p.y+t*d.y
    const canopy=a.floor[k]&&a.ceiling[k]?a.ceiling[k]*.01:Infinity
    const above=y>canopy+1e-5&&a.roof[k]&&y>=a.roof[k]/100-1e-5
    const base=(above?a.roof[k]:a.floor[k]||a.wall[k])*.01
    const ceiling=above?Infinity:canopy
    if(y<base-1e-5||y>ceiling+1e-5)return t
    if(d.y){
      const hit=((d.y>0?ceiling:base)-p.y)/d.y
      if(hit>=t&&hit<=end)return hit
    }
  }
  return limit
}

test('Walls, roofs, steps and perpendicular probes match independent sorted grid intersections',()=>{
  const random=randomSequence(7021)
  for(const id of Object.keys(regions)){
    const a=getArena(id)
    let vertical=0
    for(const p of a.nodes){
      const k=a.indexOf(p.x,p.z),gap=(a.ceiling[k]-a.floor[k])*.01
      const origin={x:p.x,z:p.z,y:a.floor[k]*.01+1.6}
      near(a.wallDistance(origin,{x:0,y:-1,z:0}),1.6)
      near(a.wallDistance(origin,{x:0,y:1,z:0}),gap>0?gap-1.6:138)
      if(gap>0)vertical++
    }
    assert.ok(vertical>40)
    for(let i=0;i<1200;i++){
      const {x,z}=a.nodes[Math.floor(random()*a.nodes.length)]
      const p={x,z,y:a.elevation(x,z)+(i%4?1.61:random()*12)}
      const angle=random()*Math.PI*2,cap=15+random()*126
      const d={x:i%7?Math.cos(angle):0,z:i%9?Math.sin(angle):0,y:i%3?random()-.43:0}
      near(a.wallDistance(p,d,cap),referenceDistance(a,p,d,cap))
    }
  }
})
test('The default campaign camera leaves the center of the screen clear at all starting positions',async()=>{
  const {openingYaw}=await import('../src/battle.js')
  const {look}=await import('../src/ordnance.js')
  for(const id of arenas){
    const arena=getArena(id)
    for(const team of arena.spawns)for(const [i,[x,z]] of team.slice(0,4).entries()){
      for(const [gx,gz] of i?arena.goals:[arena.goals[0]]){
        const p={x,z,y:arena.elevation(x,z)}
        const towards=Math.atan2(x-gx,z-gz)
        const yaw=openingYaw(arena,p,towards)
        assert.ok(Math.abs(yaw-towards)<Math.PI*.43)
        const distance=arena.wallDistance({...p,y:p.y+1.56},look(yaw,0))
        assert.ok(distance>6,id+' '+i+' '+distance)
      }
    }
  }
})
