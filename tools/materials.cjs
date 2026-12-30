const path=require('node:path'),fs=require('node:fs'),sharp=require('sharp')
const root=path.resolve(__dirname,'..')
const out=path.join(root,'site/materials')
const src=path.join(root,'sources/materials')
fs.mkdirSync(out,{recursive:true})
async function build(){
  for(const f of fs.readdirSync(src).filter(name=>name.endsWith('.png'))){
    const name=f.slice(0,-4)
    const file=path.join(out,name+'.webp')
    const input=path.join(src,f)
    if(fs.existsSync(file)&&fs.statSync(file).mtimeMs>fs.statSync(input).mtimeMs)continue
    const detail=await sharp(input).webp({quality:name==='sky'?94:92,effort:4,alphaQuality:100}).toFile(file)
    const info=await sharp(file).metadata()
    if(info.exif||info.xmp||name==='leaf'&&!info.hasAlpha)throw Error(name)
    console.log(name,detail.width,detail.height,detail.size)
  }
}
build().catch(e=>{console.error(e);process.exitCode=1})
