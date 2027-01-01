const fs=require('node:fs/promises')
const path=require('node:path')
const sharp=require('sharp')
const root=path.resolve(__dirname,'..')
const sources=path.join(root,'sources')
const art=path.join(sources,'artwork','PolyU-Battleground-1.6')
const input=(area,name)=>sharp(path.join(art,area,name+'.png'))
const sheet=(width,height)=>sharp({create:{width,height,channels:3,background:'#000000'}})
const encode=async(target,content)=>{
  let old
  try{old=await fs.readFile(target)}catch(e){if(e.code!=='ENOENT')throw e}
  if(old?.equals(content))return
  if(process.argv.includes('--check'))throw Error(target+' is out of date')
  await fs.writeFile(target,content)
}

async function publish(key,source,quality,smartSubsample=false,alpha=false){
  const asset='celestial-'+key
  const image=await source.png().toBuffer()
  const master=alpha?image:await sharp(image).removeAlpha().png().toBuffer()
  const web=await sharp(master).webp({quality,alphaQuality:99,effort:6,smartSubsample}).toBuffer()
  await encode(path.join(sources,'materials',asset+'.png'),master)
  await encode(path.join(root,'site','materials',asset+'.webp'),web)
}

async function character(name){
  const id=name.toLowerCase()
  const layers=await Promise.all(['faces','lids','surfaces'].map(async(s,i)=>({
    input:await input('body',id+'-'+s).resize(i===2?1536:768,i===2?1024:768).png().toBuffer(),
    top:i===2?768:0,left:i===1?768:0
  })))
  await publish('body-'+id,sheet(1536,1792).composite(layers),94,true)
  const cover=await input('selection','cover-'+name).webp({quality:93,effort:6}).toBuffer()
  await encode(path.join(root,'site','covers',id+'.webp'),cover)
}

async function effects(){
  const centers=[[211,209],[626,207],[1043,207],[213,621],[626,615],[1044,618],[212,1024],[627,1025],[1044,1025]]
  const tiles=await Promise.all(centers.map(async([x,y],i)=>({
    input:await input('fx','relay').extract({left:x-204,top:y-204,width:408,height:408}).png().toBuffer(),
    left:i%3*408,top:Math.floor(i/3)*408
  })))
  await publish('fx-relay',sheet(1224,1224).composite(tiles),94,true)
  const top=await input('fx','atelier').resize(1152,768,{fit:'fill'}).png().toBuffer()
  const bottom=await input('fx','detail').resize(1152,384,{fit:'fill'}).png().toBuffer()
  const fabric=sheet(1152,1152).composite([{input:top,top:0,left:0},{input:bottom,top:768,left:0}])
  await publish('fx-atelier',fabric,89,true)
  await publish('fx-folio',input('fx','folio').resize(1296,576,{fit:'fill'}),94,true)
}

async function build(){
  await fs.access(art)
  for(const name of ['GPT','Gemini','Claude'])await character(name)
  await effects()
  for(const id of ['portraits','motes','emblems']){
    await publish(id,input('selection',id).resize(id==='motes'?384:768),92,false,id!=='portraits')
  }
  await publish('observatory',input('selection','observatory'),88)
}

build().catch(error=>{console.error(error);process.exitCode=1})
