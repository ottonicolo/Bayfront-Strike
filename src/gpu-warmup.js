import * as T from 'three'
import {warmGeometry} from './visibility.js'

export async function compileWorld(renderer,camera,scene,pause,progress){
  const parts=[]
  function collect(object){
    if(object.isMesh||object.isPoints||object.isLine||object.isSprite)parts.push(object)
    else for(const child of object.children)collect(child)
  }
  collect(scene)
  const reflective=parts.findIndex(o=>o.material?.isMeshStandardMaterial&&o.material.envMap)
  if(reflective>0)parts.unshift(...parts.splice(reflective,1))
  const tasks=[]
  let start=performance.now(),done=0
  for(let i=0;i<parts.length;i+=28){
    const chunk=new T.Group()
    chunk.visible=false
    chunk.children=parts.slice(i,i+28)
    tasks.push(renderer.compileAsync(chunk,camera,scene).then(()=>{
      done+=chunk.children.length
      progress(done/parts.length)
    }))
    if(performance.now()-start<7)continue
    await pause()
    start=performance.now()
  }
  await Promise.all(tasks)
}

export async function trackDraws(gl,scene,draw,finish,progress){
  const hooks=[],programs=new Set(),marks=[]
  function after(renderer,_,camera,geometry,material){
    const program=renderer.properties.get(material).currentProgram
    if(!program||programs.has(program))return
    programs.add(program)
    if(programs.size%5!==0)return
    const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    if(sync)marks.push(sync)
  }
  try{
    if(gl.fenceSync)scene.traverse(o=>{
      if(!o.isMesh||o.onAfterRender!==T.Object3D.prototype.onAfterRender||Object.hasOwn(o,'onAfterRender'))return
      o.onAfterRender=after
      hooks.push(o)
    })
    try{draw()}
    finally{for(const o of hooks)delete o.onAfterRender}
    let next=0
    await finish(()=>{
      const prev=next
      while(next<marks.length&&gl.clientWaitSync(marks[next],0,0)!==gl.TIMEOUT_EXPIRED)next++
      if(next>prev)progress(next/(marks.length+1))
    })
  }finally{
    for(const mark of marks)gl.deleteSync(mark)
  }
}

export async function primePrograms(renderer,pause){
  const programs=renderer.info?.programs
  if(!programs?.length)return
  let start=performance.now()
  for(const program of programs.slice()){
    program.getUniforms?.()
    if(performance.now()-start<5)continue
    await pause()
    start=performance.now()
  }
}

export function sceneTextures(scene,initial){
  const collected=new Set(initial)
  scene.traverse(o=>{
    const map=o.material?.map
    if(map?.isTexture&&!map.isRenderTargetTexture)collected.add(map)
  })
  return collected
}

export async function stageBuffers(renderer,scene,camera,pause,limit=12*1024*1024){
  const simple=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,toneMapped:false})
  const stage=new T.Scene(),items=new Map()
  scene.traverse(o=>{
    const g=o.geometry
    if(!o.isMesh||!g?.attributes.position||g.isInstancedBufferGeometry||g.morphAttributes.position||items.has(g))return
    let size=g.index?.array.byteLength??0
    for(const attr of Object.values(g.attributes))size+=attr.array?.byteLength??0
    if(size>=32*1024)items.set(g,size)
  })
  const flush=async()=>{
    if(!stage.children.length)return
    warmGeometry(stage,()=>renderer.render(stage,camera))
    stage.clear()
    await pause()
  }
  try{
    let bytes=0
    for(const [g,size] of items){
      if(bytes>0&&bytes+size>limit){await flush();bytes=0}
      const item=new T.Mesh(g,simple)
      stage.add(item)
      bytes+=size
    }
    await flush()
  }finally{
    stage.clear()
    simple.dispose()
  }
}
