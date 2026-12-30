const fs=require('node:fs/promises')
const path=require('node:path')
const {gzipSync}=require('node:zlib')
const {createHash}=require('node:crypto')

const widths={
  diner:196,ficus:313,mulch:314,limestone:512,pendant:128,fern:384,
  gate:627,asphalt:627,roof:627,glass:627,runoff:627
}
const source=path.join(__dirname,'..','site')
const distant=path.join(source,'distant')
const catalog=path.join(distant,'index.json')
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const texture=name=>path.join('materials',name+'.webp')

async function prepare(){
  const sharp=require('sharp')
  const versions={}
  await fs.mkdir(distant,{recursive:true})
  for(const [name,width] of Object.entries(widths)){
    const input=await fs.readFile(path.join(source,texture(name)))
    const output=await sharp(input).resize({width,withoutEnlargement:true})
      .webp({quality:92,alphaQuality:100,smartSubsample:true,effort:6}).toBuffer()
    if(output.length>=input.length)throw Error('Oversized texture '+name)
    await fs.writeFile(path.join(distant,name+'.webp'),output)
    versions[name]=[hash(input),hash(output)]
  }
  await fs.writeFile(catalog,JSON.stringify(versions,null,2)+'\n')
}

async function optimize(folder){
  const root=await fs.realpath(source)
  const output=await fs.realpath(folder)
  if(output===root||output.startsWith(root+path.sep))throw Error('Choose a separate output directory')
  async function write(name,transform){
    const file=path.join(output,name)
    if(await fs.realpath(file)!==file||(await fs.stat(file)).nlink!==1)throw Error('Linked asset '+name)
    const bytes=await fs.readFile(path.join(root,name))
    const result=await transform(bytes)
    if(result.length<bytes.length)await fs.writeFile(file,result)
  }
  const versions=JSON.parse(await fs.readFile(catalog,'utf8'))
  for(const name of Object.keys(widths)){
    await write(texture(name),async bytes=>{
      const web=await fs.readFile(path.join(distant,name+'.webp'))
      if(hash(bytes)!==versions[name]?.[0]||hash(web)!==versions[name]?.[1])throw Error('Refresh '+name+' with npm run textures')
      return web
    })
  }
  for(const name of ['timber.bin','district.bin','skyline.bin']){
    await write(name,data=>{
      const compressed=gzipSync(data,{level:9})
      compressed[9]=255
      return compressed
    })
  }
}
const arg=process.argv[2]
;(arg==='--textures'?prepare():optimize(arg)).catch(error=>{console.error(error);process.exitCode=1})
