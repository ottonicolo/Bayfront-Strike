import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {marks} from './wordmark.mjs'
import {species} from '../src/species.js'
import sharp from 'sharp'

const root=fileURLToPath(new URL('..',import.meta.url))
const input=path.resolve(process.argv[2]??path.join(root,'sources/artwork/PolyU-Battleground-1.2'))
const out=path.resolve(process.argv[3]??path.join(root,'target/artwork'))
const site=path.join(root,'site')
const images=path.join(input,'covers')
const render=async(source,file,quality=91)=>{
  const raw=path.join(input,source+'.png'),final=path.join(site,file+'.webp')
  if(!fs.existsSync(raw)){
    if(!fs.existsSync(final))throw Error('Missing '+file)
    return
  }
  const asset=sharp(raw)
  const info=await asset.metadata()
  if(file.startsWith('covers/')&&Math.abs(info.width/info.height-16/9)>.045)throw Error('Unexpected cover framing '+file)
  await asset.webp({quality,smartSubsample:true,effort:5}).toFile(final)
}
fs.mkdirSync(path.join(site,'covers'),{recursive:true})
const portraits=path.join(root,'sources/artwork/PolyU-Battleground-1.3/faces.png')
if(fs.existsSync(portraits))await sharp(portraits).webp({quality:94,smartSubsample:true,effort:5}).toFile(path.join(site,'materials/faces.webp'))
else await render('faces','materials/faces',94)
async function icons(name,files,count,quality=90){
  const final=path.join(site,name+'.webp')
  if(!fs.existsSync(files[0])){
    if(!fs.existsSync(final))throw Error('Missing '+name)
    return
  }
  const size=384,rows=count/4,items=[]
  for(let index=0;index<count;index++){
    const col=index%4,row=Math.floor(index/4)
    const img=sharp(files[index]??files[0])
    if(files.length===1){
      const {width,height}=await img.metadata()
      const x=i=>Math.round(i*width/4),y=i=>Math.round(i*height/rows)
      img.extract({left:x(col),top:y(row),width:x(col+1)-x(col),height:y(row+1)-y(row)})
    }
    const {data,info}=await img.resize(size-16,size-16,{fit:'contain',background:'#0000'}).ensureAlpha().raw().toBuffer({resolveWithObject:true})
    for(let i=3;i<data.length;i+=4)if(data[i]<23)data[i]=0
    items.push({input:data,raw:info,left:col*size+8,top:row*size+8})
  }
  await sharp({create:{width:size*4,height:size*rows,channels:4,background:'#0000'}}).composite(items)
    .webp({quality,smartSubsample:true,effort:5}).toFile(final)
}
await icons('animals',species.map(name=>path.join(input,'characters/portrait',name+'.png')),12,92)
for(const group of ['head','body','pants','pack'])await icons('gear-'+group,[path.join(input,'gear',group+'.png')],8)
for(const key of [...species,'male','female']){
  await render('covers/'+key,key==='male'?'royale':key==='female'?'campaign':'covers/'+key,90)
}
const effects=`
<linearGradient id="left" x1="0" y1=".5" x2=".6" y2=".46"><stop stop-color="#020911" stop-opacity=".76"/><stop offset=".52" stop-color="#061321" stop-opacity=".49"/><stop offset="1" stop-color="#0a0e1a" stop-opacity="0"/></linearGradient>
<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="white" stop-opacity=".09"/><stop offset=".38" stop-color="white"/><stop offset=".83" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity=".56"/></linearGradient>
<mask id="falloff"><rect width="1672" height="941" fill="url(#shade)"/></mask>
<filter id="shadow" x="-25%" y="-28%" width="150%" height="160%"><feGaussianBlur in="SourceAlpha" stdDeviation="10"/></filter>`
const wordmark=marks.wordmark.replace('<svg ','<svg x="52" y="284" width="738" height="319" ')
fs.mkdirSync(out,{recursive:true})
for(const [asset,name] of [['panda','Cover'],['red-panda','Campaign']]){
  const original=path.join(images,asset+'.png')
  const high=fs.existsSync(original)
  const image=fs.readFileSync(high?original:path.join(site,'covers',asset+'.webp')).toString('base64')
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1672" height="941" viewBox="0 0 1672 941" role="img" aria-label="PolyU Battleground">
<title>PolyU Battleground</title><defs>${effects}<g id="title">${wordmark}</g></defs>
<image width="1672" height="941" xlink:href="data:image/${high?'png':'webp'};base64,${image}"/>
<rect width="1672" height="941" mask="url(#falloff)" fill="url(#left)"/>
<use xlink:href="#title" opacity=".74" filter="url(#shadow)" transform="translate(0 5)"/>
<use xlink:href="#title"/>
</svg>`
  const dest=path.join(out,'PolyU-Battleground-'+name)
  fs.writeFileSync(dest+'.svg',svg)
  const art=sharp(Buffer.from(svg))
  await art.clone().png({compressionLevel:9}).toFile(dest+'.png')
  if(asset==='panda')await art.clone().jpeg({mozjpeg:true,quality:91,chromaSubsampling:'4:4:4'}).toFile(path.join(root,'site/cover.jpg'))
}
