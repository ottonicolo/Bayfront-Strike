import path from 'node:path'
import fs from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {deflateSync} from 'node:zlib'
import sharp from 'sharp'
import {species} from '../src/species.js'

const root=fileURLToPath(new URL('..',import.meta.url))
const input=path.resolve(process.argv[2]??path.join(root,'sources/artwork/PolyU-Battleground-1.2/characters'))
const fields=path.resolve(process.argv[3]??path.join(root,'target/character-depth'))
const dst=path.resolve(process.argv[4]??path.join(root,'sources/materials'))
const tileSize=1024,columns=3,rows=4,padding=10,grid=72
const tiles=[],turns=[],relief=[],blinks=[]
const lids=[515,509,473,655,631,648,591,474,0,0,471,551]
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
async function field(name){
  const bytes=await fs.readFile(path.join(fields,name+'.f32'))
  if(bytes.length!==518*518*4)throw Error('Missing depth samples for '+name)
  const a=new Float32Array(bytes.buffer,bytes.byteOffset,518*518),n=grid
  const quant=new Uint8Array(n*n)
  const peaks=Array.from(a).sort((a,b)=>a-b)
  const max=peaks[Math.round(a.length*.999)]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(x+.5)/n*518-.5,v=(y+.5)/n*518-.5
    let sum=0,weight=0
    for(let i=Math.floor(u)-5;i<=u+5;i++)for(let j=Math.floor(v)-5;j<=v+5;j++){
      if(i<0||j<0||i>=518||j>=518)continue
      const d=((u-i)**2+(v-j)**2)/9
      if(d>2.8)continue
      const sample=a[j*518+i]
      const w=Math.exp(-d)*clamp((sample/max-.39)*8,.001,1)
      weight+=w
      sum+=w*sample
    }
    quant[y*n+x]=clamp(Math.round((sum/(weight*max)-.35)*385),0,255)
  }
  return Buffer.from(quant)
}
async function tile(file,id,size,section){
  const source=sharp(file),metadata=await source.metadata()
  if(section!==null){
    const half=Math.round(metadata.width/2)
    source.extract({left:half*section,top:0,width:half,height:metadata.height})
  }
  const inset=section===null?padding:padding/2
  const width=size-2*inset
  const rgba=await source.resize(width,width,{fit:'fill'}).ensureAlpha().raw().toBuffer()
  const input=Buffer.alloc(size*size*3),seen=new Uint8Array(size*size),queue=new Int32Array(size*size)
  let count=0
  for(let y=0;y<width;y++)for(let x=0;x<width;x++){
    const i=y*width+x,j=(y+inset)*size+x+inset
    if(rgba[4*i+3]<158)continue
    for(let k=0;k<3;k++)input[3*j+k]=rgba[4*i+k]
    seen[j]=1
    queue[count++]=j
  }
  if(count<size*size*.128)throw Error('Insufficient surface for '+file)
  function fill(i,j){
    if(seen[j])return
    for(let k=0;k<3;k++)input[3*j+k]=input[3*i+k]
    seen[j]=1
    queue[count++]=j
  }
  for(let k=0;k<count;k++){
    const v=queue[k]
    if(v%size)fill(v,v-1)
    if((v+1)%size)fill(v,v+1)
    if(v>=size)fill(v,v-size)
    if(v<size*(size-1))fill(v,v+size)
  }
  const left=(id%columns)*tileSize+(section===1?size:0)
  const top=Math.floor(id/columns)*size
  return {input,raw:{width:size,height:size,channels:3},left,top}
}
for(const [id,name] of species.entries()){
  const pic=key=>path.join(input,key,name+'.png')
  const face=pic('portrait')
  const tileSource=id===2?path.join(input,'guide/chin.png'):face
  const head=await tile(tileSource,id,tileSize,null)
  if(id===2){
    const original=await sharp(face).resize(1000,1000,{fit:'fill'}).removeAlpha().raw().toBuffer()
    for(let i=0;i<203;i++){
      const start=((i+660)*1000+417)*3
      original.copy(head.input,3*((i+20)*tileSize+23),start,start+202*3)
    }
  }
  tiles.push(head)
  if(lids[id]){
    const source=sharp(pic('blink')),size=await source.metadata()
    const w=Math.round(size.width*.76),h=Math.round(w/2)
    const top=Math.round(size.height*lids[id]/1000-h/2)
    const crop={left:Math.round((size.width-w)/2),top,width:w,height:h}
    const patch=await source.extract(crop).resize(512,256,{fit:'fill'}).removeAlpha().raw().toBuffer()
    const n=blinks.length
    blinks.push({input:patch,raw:{width:512,height:256,channels:3},left:n%5*512,top:Math.floor(n/5)*256})
  }
  for(const view of [0,1])turns.push(await tile(pic('turn'),id,tileSize/2,view))
  relief.push(await field(name))
}
await fs.mkdir(dst,{recursive:true})
for(const [key,images,height,quality,width=tileSize*columns] of [
  ['muzzles',tiles,rows*tileSize,94],['manes',turns,rows*tileSize/2,91],['eyelids',blinks,512,92,2560]
]){
  const atlas=sharp({create:{width,height,channels:3,background:'#777777'}}).composite(images).removeAlpha()
  const out=path.join(dst,key+'.png')
  const decoded=await atlas.raw().toBuffer({resolveWithObject:true})
  const raw={raw:decoded.info}
  await sharp(decoded.data,raw).png().toFile(out)
  const data=await sharp(decoded.data,raw).webp({quality,smartSubsample:true,effort:6}).toBuffer()
  await fs.writeFile(path.join(root,'site/materials',key+'.webp'),data)
  console.log(key,decoded.info.width,decoded.info.height,data.length)
}
const compressed=deflateSync(Buffer.concat(relief),{level:9}).toString('base64')
await fs.writeFile(path.join(root,'src/relief.js'),"export const pitch="+grid+"\nexport const elevations='"+compressed+"'\n")
