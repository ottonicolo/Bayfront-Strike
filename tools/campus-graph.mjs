import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {layouts,Podium,stride,stepHeight} from '../src/podium.js'

const root=fileURLToPath(new URL('..',import.meta.url))
const source=path.resolve(process.argv[2]||path.join(root,'target/survey'))
const size=stride*880
function read(name){
  const raw=fs.readFileSync(path.join(source,name+'.bin'))
  if(raw.length!==size*2)throw Error('Invalid surface '+name)
  return new Uint16Array(raw.buffer,raw.byteOffset,size)
}
const pack=bytes=>zlib.deflateSync(Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength),{level:9}).toString('base64')
const floor=read('floor'),wall=read('wall'),ceiling=read('ceiling')
const data={wall:pack(wall),ceiling:pack(ceiling),roof:pack(read('roof').map((h,k)=>h>floor[k]+25?Math.ceil(h/25)*25:0))}
const neighbors=[1,-1,stride,-stride]
const step=(a,b)=>!!a&&!!b&&Math.abs(a-b)<=stepHeight
function component(layout){
  const field=new Uint16Array(size),marks=new Uint8Array(size)
  const fill=new Int32Array(size)
  const {width,depth,base}=layout
  let largest=[]
  for(let j=-depth*2+1;j<depth*2-1;j++)for(let i=-width*2+1;i<width*2-1;i++){
    const start=base+i+j*stride
    if(!floor[start]||marks[start])continue
    fill[0]=start;marks[start]=1
    let end=1
    for(let head=0;head<end;head++){
      const k=fill[head]
      for(const m of neighbors){
        const b=k+m
        if(marks[b]||!step(floor[k],floor[b]))continue
        const [x,z]=layout.center(b)
        if(Math.abs(x)>width-.36||Math.abs(z)>depth-.36)continue
        marks[b]=1;fill[end++]=b
      }
    }
    if(end>largest.length)largest=fill.slice(0,end)
  }
  for(const k of largest)field[k]=floor[k]
  return field
}

function graph(id){
  const area=new Podium(id,floor,wall,ceiling)
  const deck=area.floor=component(area)
  const ids=new Int32Array(size).fill(-1),closest=ids.slice()
  const cells=[],nodes=[],links=[]
  const occupied=[]
  for(let k=0;k<size;k++)if(deck[k])occupied.push(k)
  function insert(k){
    if(ids[k]!==-1)return ids[k]
    const [x,z]=area.center(k)
    const index=nodes.length
    nodes.push({k,x,z,room:area.safe(x,z,1.05)})
    ids[k]=index;closest[k]=index
    links.push(new Set())
    return index
  }
  const inside=(x,z)=>Math.abs(x)<=area.width-.36&&Math.abs(z)<=area.depth-.36
  function link(a,b){
    if(a===b||links[a].has(b))return
    links[a].add(b);links[b].add(a)
  }
  const span=id==='campus'?6:5
  for(const k of occupied){
    const i=k%stride,j=Math.floor(k/stride)
    if(i%span===Math.floor(span/2)&&j%span===Math.floor(span/2))insert(k)
  }
  const offsets=[]
  for(let j=-9;j<=9;j++)for(let i=-9;i<=9;i++){
    const r=i*i+j*j
    if(r<=70)offsets.push([i+j*stride,r])
  }
  offsets.sort((a,b)=>a[1]-b[1])
  for(const k of occupied){
    if(closest[k]!==-1)continue
    const [x,z]=area.center(k)
    for(const [delta] of offsets){
      const n=ids[k+delta]
      if(n===-1||n===undefined)continue
      const a=nodes[n]
      if(!area.clear(x,z,a.x,a.z,.373))continue
      closest[k]=n
      break
    }
    if(closest[k]===-1)insert(k)
  }
  const base=nodes.length
  for(let i=0;i<base;i++){
    const a=nodes[i]
    for(let v=-14;v<=14;v++)for(let u=-14;u<=14;u++){
      if(u*u+v*v>185)continue
      const j=ids[a.k+u+v*stride]
      if(!(j>i))continue
      const b=nodes[j]
      if(inside(b.x,b.z)&&area.clear(a.x,a.z,b.x,b.z,.381))link(i,j)
    }
  }
  const root=Int32Array.from({length:base},(_,i)=>i)
  const find=i=>{
    while(root[i]!==i){root[i]=root[root[i]];i=root[i]}
    return i
  }
  for(let i=0;i<base;i++)for(const j of links[i])root[find(i)]=find(j)
  const owners=closest.slice()
  for(const k of occupied){
    for(const delta of [1,stride]){
      const m=k+delta
      if(!step(deck[k],deck[m]))continue
      const a=owners[k],b=owners[m]
      if(find(a)===find(b))continue
      const u=insert(k),v=insert(m)
      link(a,u);link(u,v);link(v,b)
      root[find(a)]=find(b)
    }
  }
  if(new Set(Array.from(root,find)).size>1||nodes.length>65534)throw Error('Navigation disconnected')
  const edges=[]
  for(let i=0;i<nodes.length;i++){
    const a=nodes[i]
    if(!links[i].size||!area.safe(a.x,a.z,.36))throw Error('Unusable point '+id+' '+i)
    cells.push(a.k%stride,Math.floor(a.k/stride),Number(a.room))
    for(const j of links[i])if(i<j){
      const b=nodes[j]
      if(!area.clear(a.x,a.z,b.x,b.z,.357))throw Error('Disconnected pair '+i+' '+j)
      edges.push(i,j)
    }
  }
  data[id]={surface:pack(deck),points:pack(Uint16Array.from(cells)),edges:pack(Uint16Array.from(edges))}
  console.log(id,occupied.length,'walkable cells',nodes.length,'nodes',edges.length/2,'edges')
}
for(const id of Object.keys(layouts))graph(id)
const result='export const survey='+JSON.stringify(data)+'\n'
fs.writeFileSync(path.join(root,'src/campus-data.js'),result)
console.log('Terrain and routes',result.length,'bytes')
