import {bayCampus} from '../src/bay-campus.js'
import {concourse} from '../src/concourse.js'
import {hhb} from '../src/hhb.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {assemble as build} from '../src/assembly.js'

export async function loadModels(progress=()=>{}){
  const models=[]
  const loader=new GLTFLoader()
  const files=await (await fetch('models/index.json')).json()
  const total=files.reduce((s,f)=>s+f.bytes,0)
  let bytes=0
  const jobs=[...files]
  await Promise.all(Array.from({length:5},async()=>{
    while(jobs.length){
      const f=jobs.shift()
      const result=await loader.loadAsync('models/'+f.id+'.glb')
      result.scene.name=f.id
      models.push(result.scene)
      bytes+=f.bytes
      progress(7+bytes/total*40)
    }
  }))
  return models.sort((a,b)=>a.name.localeCompare(b.name))
}

function interiors(scene,district,maps){
  concourse(scene,district,maps)
  hhb(scene,district,maps)
  bayCampus(scene,district,maps)
}
export function assemble(scene,district,maps,touch=false,progress=()=>{},interactive=false){
  return build(scene,district,maps,touch,progress,interactive,loadModels(progress),{interiors})
}
