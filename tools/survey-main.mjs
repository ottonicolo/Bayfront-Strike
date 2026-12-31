import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {fileURLToPath} from 'node:url'
import * as T from 'three'
import {StaticGeometryGenerator,MeshBVH} from 'three-mesh-bvh'
import {assemble} from '../src/assembly.js'
import {cityMeshes,sharedTextures,cityTextures} from '../src/city.js'
import {maps} from '../src/maps.js'
const root=fileURLToPath(new URL('../',import.meta.url))
const out=path.resolve(process.argv[2]||path.join(root,'target','survey'))
fs.mkdirSync(out,{recursive:true})
function raw(name){
  const b=fs.readFileSync(path.join(root,'site',name+'.bin'))
  const data=b[0]===31&&b[1]===139?zlib.gunzipSync(b):b
  return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)
}
async function build(){
  const ctx=new Proxy({measureText:()=>({width:16})},{get:(obj,k)=>obj[k]||(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  for(const k of [...sharedTextures,...cityTextures])maps[k]=new T.Texture()
  const scene=new T.Scene(),campus=new T.Group()
  scene.add(campus)
  const layers=Object.fromEntries(['timber','skyline','district','shore'].map(name=>[name,raw(name)]))
  const city=cityMeshes(new Uint8Array(raw('city')))
  await assemble(scene,campus,maps,false,()=>{},true,city,{layers})
  scene.rotation.y=.27053
  scene.updateMatrixWorld(true)
  return campus
}
const campus=await build()
console.log('geometry ready')
const list=[]
campus.traverseVisible(o=>{
  if(!o.isMesh)return
  o.geometry.computeBoundingBox()
  const box=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
  const name=o.name||o.parent.name||o.parent.parent?.name
  list.push({group:'solid',name,o,count:(o.geometry.index?.count??o.geometry.attributes.position.count)/3,inst:o.isInstancedMesh?o.count:1,box:[...box.min.toArray(),...box.max.toArray()].map(x=>Math.round(x*1000)/1000)})
})
fs.writeFileSync(path.join(out,'meshes.json'),JSON.stringify(list.map(({o,...other})=>other),null,1))
console.log(list.length,'solid meshes')
const generator=new StaticGeometryGenerator(campus)
generator.attributes=['position']
generator.useGroups=false
const geo=generator.generate()
const vertex=new Uint16Array(geo.attributes.position.count)
let offset=0
for(const [i,o] of generator.meshes.entries()){
  if(o!==list[i].o)throw Error('inconsistent ordering')
  const n=o.geometry.attributes.position.count
  vertex.fill(i+1,offset,offset+n)
  offset+=n
}
const bvh=new MeshBVH(geo,{maxLeafSize:10})
const w=640,h=880,cells=w*h,dx=.5,minX=-160,minZ=-200
const field=()=>new Uint16Array(cells)
const roof=field(),layer=field(),deck=field(),floor=field(),ceiling=field(),wall=field()
const stacks=[]
const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0))
const segment=new T.Line3(),a=new T.Vector3(),b=new T.Vector3(),box=new T.Box3()
const isFloor=list.map(({name})=>!/^T\d|^I\d|Station podium|Flyovers|Museums|Science Museum|South approach|X–Z|tree trunks|trunks|frame|pole|Veteran|rails|fence|glass|clock|skylight|timber|seating|planter|coping|soffit|column|pillar/i.test(name))
const steps=[1,-1,w,-w]
const stair=list.map(({name})=>name==='Stair flights')
function campusLimit(x,z,y){
  if(x< -158||z< -198||z>185||x>92)return false
  if(x< -127&&z> -3.5&&z<38)return false
  if(x< -106&&z>168&&y>11.55)return false
  return true
}
function landing(x,z){
  return x>=-90&&x<=-82&&z>=43&&z<49||x>=14&&x<=23&&z>=-149&&z<=-132||x>=-97&&x+z<=82&&x-z>=-268&&x+z>=67&&z>=164
}
const hitOrder=(a,b)=>a.distance-b.distance
const center=k=>[minX+(k%w+.5)*dx,minZ+(Math.floor(k/w)+.5)*dx]
const point=(x,z)=>Math.floor((z-minZ)/dx)*w+Math.floor((x-minX)/dx)
const cellRadius=.252
function obstruction(x,y,z){
  segment.start.set(x,y+.588,z)
  segment.end.set(x,y+1.522,z)
  box.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(cellRadius)
  let top=0
  bvh.shapecast({
    intersectsBounds:q=>q.intersectsBox(box),
    intersectsTriangle:t=>{
      if(t.closestPointToSegment(segment,a,b)>cellRadius)return false
      top=Math.max(top,t.a.y,t.b.y,t.c.y)
      return top>=y+4
    }
  })
  return top
}
const startTime=Date.now()
for(let k=0;k<cells;k++){
  const [x,z]=center(k)
  ray.origin.set(x,120,z)
  const hits=bvh.raycast(ray,T.DoubleSide,0,116.55).sort(hitOrder)
  if(!hits.length)continue
  roof[k]=Math.round(hits[0].point.y*100)
  layer[k]=vertex[hits[0].face.a]
  let last=Infinity,over=Infinity
  const stack=[]
  for(const hit of hits){
    const id=vertex[hit.face.a]-1
    const y=hit.point.y
    if(last-y>.075)over=last
    const permitted=isFloor[id]||/^T[0-9]/.test(list[id].name)&&landing(x,z)
    if(campusLimit(x,z,y)&&over-y>1.81&&y>=3.55&&y<16.6&&permitted&&Math.abs(hit.face.normal.y)>.695&&!stack.some(([v])=>Math.abs(y*100-v)<8)){
      const top=obstruction(x,y,z)
      if(!top)stack.push([Math.round(y*100),over===Infinity?0:Math.round(over*100),id+1])
    }
    last=y
  }
  if(stack.length)stacks[k]=stack
}
console.log('scan',Date.now()-startTime,stacks.filter(Boolean).length)
const queue=new Int32Array(cells)
const ramp=field()
for(let k=0;k<cells;k++){
  if(!stacks[k])continue
  for(const s of stacks[k]){
    for(const delta of steps){
      if(!stacks[k+delta])continue
      for(const t of stacks[k+delta]){
        const d=t[0]-s[0]
        if(d<44||d>53||!stair[t[2]-1]&&!stair[s[2]-1])continue
        const [x,z]=center(k),[p,q]=center(k+delta)
        ray.origin.set((x+p)/2,(t[0]+8)/100,(z+q)/2)
        const mid=bvh.raycastFirst(ray,T.DoubleSide,0,.68)
        if(!mid||Math.abs(mid.face.normal.y)<.69||Math.max(t[0]-mid.point.y*100,mid.point.y*100-s[0])>36)continue
        ramp[k]=Math.max(ramp[k],t[0]-43-s[0])
      }
    }
  }
}
for(let k=0;k<cells;k++)if(ramp[k])for(const s of stacks[k])s[0]+=ramp[k]
function flood(){
  let n=0
  const add=(k,prior)=>{
    if(floor[k]||!stacks[k])return
    for(const [v,c,id] of stacks[k])if(Math.abs(v-prior)<=43){
      queue[n++]=k
      floor[k]=v
      deck[k]=id
      ceiling[k]=c
      break
    }
  }
  add(point(-10,80),1131)
  for(let i=0;i<n;i++){
    const k=queue[i]
    for(const j of steps){
      if(j===1&&k%w===w-1||j===-1&&k%w===0)continue
      add(k+j,floor[k])
    }
  }
  console.log('connected',n,n/4,'m²')
  return n
}
const count=flood()
const apron=field()
function classify(){
  const base=floor.slice()
  let n=count
  for(let i=0;i<n;i++){
    const k=queue[i]
    for(const j of steps){
      const p=k+j
      if(p<0||p>=cells||base[p]||j===1&&k%w===w-1||j===-1&&k%w===0)continue
      base[p]=base[k]
      apron[p]=apron[k]+1
      queue[n++]=p
    }
  }
  const structural=list.map(({name})=>/^B\d/.test(name)&&!name.startsWith('B36556'))
  for(let k=0;k<cells;k++){
    if(floor[k])continue
    const y=base[k]/100
    const [x,z]=center(k)
    let top=0
    if(apron[k]<=12){
      box.min.set(x-cellRadius,y+.28,z-cellRadius)
      box.max.set(x+cellRadius,y+1.82,z+cellRadius)
      bvh.shapecast({
        intersectsBounds:b=>b.intersectsBox(box),
        intersectsTriangle:t=>{
          if(!box.intersectsTriangle(t))return false
          const v=clippedTop(t,box)
          if(v>top)top=v
        }
      })
    }
    const building=structural[layer[k]-1]
    const crown=roof[k]
    if(building&&crown>=base[k]+200&&(top>=y+1.8||!top||apron[k]>1))wall[k]=crown
    else if(top>y+.27)wall[k]=Math.round(top*100)
    else if(crown>base[k]+28&&crown<base[k]+185)wall[k]=crown
  }
}
function clippedTop(t,box){
  let q=[t.a,t.b,t.c]
  for(const axis of ['x','z'])for(const s of [-1,1]){
    const fence=s===-1?box.min[axis]:box.max[axis]
    const next=[]
    let prev=q.at(-1),a=(prev[axis]-fence)*s
    for(const p of q){
      const b=(p[axis]-fence)*s
      if((a>0)!==(b>0))next.push(prev.clone().lerp(p,a/(a-b)))
      if(b<=0)next.push(p)
      prev=p
      a=b
    }
    if(!next.length)return 0
    q=next
  }
  let top=0
  for(const p of q)top=Math.max(top,p.y)
  return top
}
classify()
for(const [key,file] of Object.entries({roof,layer,deck,floor,ceiling,wall}))fs.writeFileSync(path.join(out,key+'.bin'),file)
