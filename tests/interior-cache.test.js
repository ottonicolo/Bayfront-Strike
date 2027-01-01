import test from 'node:test'
import assert from 'node:assert/strict'
import {arenas,getArena} from '../src/arena.js'
import {buildings} from '../src/places.js'
import {furnishings,roomType,storeyHeight} from '../src/floorplan.js'
import {roomDirection} from '../src/indoor-ai.js'
import {canStand} from '../src/storeys.js'

test('A matching classroom reuses the floor scan across ceiling heights and keeps mirrored aisles separate',()=>{
  const base=buildings(getArena('campus')).find(h=>h.code==='BC')
  function check(code,height){
    let reads=0
    const house=new Proxy({...base,code,type:'academic',y:base.base+base.floors*height},{
      get(o,name){if(name==='floors')reads++;return o[name]}
    })
    const aim=roomDirection(house,0,8.9,-7.5)
    return {reads,aim}
  }
  const first=check('BC',3.2),mirror=check('FJ',5.4)
  const second=check('CD',4.7),other=check('FJ',3.45)
  assert.deepEqual(first.aim,{u:9.5,v:-6})
  assert.deepEqual(mirror.aim,{u:8.75,v:-6.75})
  assert.deepEqual(first.aim,second.aim)
  assert.deepEqual(mirror.aim,other.aim)
  assert.ok(second.reads<66*69&&other.reads<66*69)
})

test('All shared layouts agree cell by cell, including roof boundaries, custom routes and exit paths',t=>{
  const layouts=new Map(),heights=new Set()
  let levels=0,checks=0
  for(const id of ['campus',...arenas])for(const h of buildings(getArena(id)))for(let i=0;i<=h.floors;i++){
    const shape=furnishings(h,i).map(b=>[b.x,b.z,b.w,b.d,b.h>0])
    const key=JSON.stringify([roomType(h,i),shape])
    const open=new Uint8Array(66*69),spots=[]
    for(let k=0;k<open.length;k++){
      const u=-6.75+k%66*.25,v=-8.5+Math.floor(k/66)*.25
      if(u< -5.6&&v<3||!canStand(h,i,u,v,.43))continue
      open[k]=1
      spots.push(k)
    }
    assert.ok(spots.length)
    function point(t){
      const k=spots[Math.floor(t*spots.length)]
      return {u:-6.75+k%66*.25,v:-8.5+Math.floor(k/66)*.25}
    }
    const {u,v}=point(.03)
    const goals=[.82,.64,.37,.55,.75,.93,.27,.19].map(point)
    const exit=roomDirection(h,i,u,v)
    const routes=goals.map(goal=>roomDirection(h,i,u,v,goal))
    assert.deepEqual(roomDirection(h,i,u,v),exit)
    for(const j of [3,7,5,1,0])assert.deepEqual(roomDirection(h,i,u,v,goals[j]),routes[j])
    const previous=layouts.get(key)
    if(previous){
      const name=id+' '+h.code+' '+i
      assert.deepEqual(open,previous.open,name)
      assert.deepEqual(exit,previous.exit,name)
      assert.deepEqual(routes,previous.routes,name)
    }else layouts.set(key,{open,exit,routes})
    heights.add(storeyHeight(h))
    levels++
    checks+=open.length
  }
  assert.ok(layouts.size<levels/2&&heights.size>5)
  t.diagnostic(levels+' levels · '+layouts.size+' shared layouts · '+checks+' cell checks')
})
