const fs=require('node:fs')
const path=require('node:path')
const os=require('node:os')
const {execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'..')
async function run(){
  const {build}=await import('./archive.js')
  const args=process.argv.slice(2)
  const source=args.indexOf('--source')
  const stage=args.indexOf('--out')
  const output=stage>=0?path.resolve(args[stage+1]):path.join(root,'assets')
  const directory=source>=0?path.resolve(args[source+1]):fs.mkdtempSync(path.join(os.tmpdir(),'polyu-battleground-'))
  const list=[['square','PolyU-Battleground-Canopy.glb'],['preview','PolyU-Battleground-City.glb'],['detail','PolyU-Battleground-City-HD.glb']]
  try{
    if(source<0)execFileSync('python3',[path.join(root,'tools/capture.py'),directory],{cwd:root,stdio:'inherit'})
    for(const [kind,file] of list){
      if(args.includes('--square')&&kind!=='square')continue
      if(args.includes('--hd')&&kind!=='detail')continue
      if(args.includes('--preview')&&kind!=='preview')continue
      await build(directory,path.join(output,file),kind)
    }
  }finally{
    if(source<0)fs.rmSync(directory,{recursive:true,force:true})
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
