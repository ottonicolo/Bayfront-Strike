const fs=require('node:fs/promises')
const path=require('node:path')
const {gzipSync}=require('node:zlib')
const sharp=require('sharp')

const widths={
  diner:196,ficus:313,mulch:314,limestone:512,pendant:128,fern:384,
  gate:627,asphalt:627,roof:627,glass:627,runoff:627
}

async function optimize(folder){
  const source=await fs.realpath(path.join(__dirname,'..','site'))
  const output=await fs.realpath(folder)
  if(output===source||output.startsWith(source+path.sep))throw Error('Choose a separate output directory')
  async function write(name,transform){
    const file=path.join(output,name)
    const input=path.join(source,name)
    if(await fs.realpath(file)!==file||(await fs.stat(file)).nlink!==1)throw Error('Linked asset '+name)
    const bytes=await fs.readFile(input)
    const result=await transform(bytes)
    if(result.length<bytes.length)await fs.writeFile(file,result)
  }
  for(const [name,width] of Object.entries(widths)){
    await write('materials/'+name+'.webp',data=>sharp(data).resize({width,withoutEnlargement:true})
      .webp({quality:92,alphaQuality:100,smartSubsample:true,effort:6}).toBuffer())
  }
  for(const name of ['timber.bin','district.bin','skyline.bin']){
    await write(name,data=>gzipSync(data,{level:9}))
  }
}

optimize(process.argv[2]).catch(error=>{console.error(error);process.exitCode=1})
