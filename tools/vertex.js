import {generateTangents} from 'three/addons/libs/mikktspace.module.js'

const channels=[['positions',3],['normals',3],['colors',3],['uv',2],['shade',2],['tangent',4]]
function gather(a,width,idx){
  const out=new a.constructor(idx.length*width)
  for(let i=0;i<idx.length;i++){
    const start=width*idx[i]
    for(let j=0;j<width;j++)out[i*width+j]=a[start+j]
  }
  return out
}
function dense(g){
  const out={}
  for(const [key,width] of channels){
    if(!g[key])continue
    const a=key==='shade'?g[key]:Float32Array.from(g[key])
    out[key]=gather(a,width,g.index)
  }
  out.index=Uint32Array.from(g.index,(_,i)=>i)
  const tangents=generateTangents(out.positions,out.normals,out.uv)
  for(let i=0,j=0;i<tangents.length;i+=4,j+=3){
    let x=tangents[i],y=tangents[i+1],z=tangents[i+2]
    const a=out.normals[j],b=out.normals[j+1],c=out.normals[j+2]
    const uvw=(a*x+b*y+c*z)/Math.max(.0001,a*a+b*b+c*c)
    x-=uvw*a;y-=uvw*b;z-=uvw*c
    let size=Math.hypot(x,y,z)
    if(!Number.isFinite(size)||size<.0001){
      if(Math.abs(a)>.67){x=-b;y=a;z=0}
      else{x=0;y=-c;z=b}
      size=Math.hypot(x,y,z)
      if(size<1e-8){x=1;y=0;z=0;size=1}
    }
    tangents[i]=x/size;tangents[i+1]=y/size;tangents[i+2]=z/size
    tangents[i+3]=tangents[i+3]<0?1:-1
  }
  out.tangent=tangents
  return out
}
export function compactGeometry(source,flip,texture,normalMap){
  let g={...source}
  if(!texture)delete g.uv
  if(g.uv&&flip){
    g.uv=Float32Array.from(g.uv)
    for(let i=1;i<g.uv.length;i+=2)g.uv[i]=1-g.uv[i]
  }
  if(normalMap&&g.normals&&g.uv)g=dense(g)
  const count=g.positions.length/3,attrs=[]
  let bits=8
  while((1<<bits)<count*2)bits++
  const cells=(1<<bits)-1,table=new Int32Array(cells+1).fill(-1)
  const unique=new Uint32Array(count)
  const index=new Uint32Array(g.index.length)
  const where=new Int32Array(count).fill(-1)
  for(const [key,stride] of channels){
    if(!g[key])continue
    const v=key==='shade'?g[key]:g[key] instanceof Float32Array?g[key]:Float32Array.from(g[key])
    if(v.length!==stride*count)throw Error('Malformed attribute '+key)
    const data=key==='shade'?v:new Uint32Array(v.buffer,v.byteOffset,v.length)
    attrs.push({key,data,v,stride})
  }
  function same(i,k){
    for(let j=0;j<attrs.length;j++){
      const {data,stride}=attrs[j]
      for(let t=0;t<stride;t++)if(data[i*stride+t]!==data[k*stride+t])return false
    }
    return true
  }
  let length=0
  for(let i=0;i<index.length;i++){
    const a=g.index[i]
    if(where[a]>=0){
      index[i]=where[a]
      continue
    }
    let h=0
    for(let j=0;j<attrs.length;j++){
      const {data,stride}=attrs[j]
      for(let t=0;t<stride;t++)h=Math.imul(h^data[a*stride+t],16777619)
    }
    let p=(h^(h>>>16))&cells
    while(table[p]!==-1&&!same(a,table[p]))p=(p+1)&cells
    if(table[p]<0){
      table[p]=a
      unique[length]=a
      where[a]=length++
    }else where[a]=where[table[p]]
    index[i]=where[a]
  }
  const out={index},order=unique.subarray(0,length)
  for(const {key,stride,v} of attrs)out[key]=gather(v,stride,order)
  return out
}
