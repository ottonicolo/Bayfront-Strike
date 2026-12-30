import {withinBounds} from './bounds.js'

export function recovery(renderer,onLoss){
  const canvas=renderer.domElement
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    try{
      const last=JSON.parse(sessionStorage.getItem('campus-loss'))
      const time=Date.now(),count=last&&time-last.time<120000?last.count+1:1
      sessionStorage.setItem('campus-loss',JSON.stringify({time,count}))
    }catch{}
    const state=onLoss()
    if(state)try{sessionStorage.setItem('campus-camera',JSON.stringify(state))}catch{}
  })
  canvas.addEventListener('webglcontextrestored',()=>location.reload(),{once:true})
}

export function restore(){
  try{
    const state=JSON.parse(sessionStorage.getItem('campus-camera'))
    sessionStorage.removeItem('campus-camera')
    if(!state||state.length!==6||!state.every(Number.isFinite))return
    const [x,y,z]=state
    if(withinBounds(x,y,z))return state
  }catch{}
}

export async function fence(renderer){
  const gl=renderer.getContext()
  const token=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!token)return
  gl.flush()
  try{
    const start=performance.now()
    while(performance.now()-start<20000){
      const state=gl.clientWaitSync(token,0,0)
      if(state===gl.CONDITION_SATISFIED||state===gl.ALREADY_SIGNALED)return
      if(state===gl.WAIT_FAILED)break
      await new Promise(resolve=>setTimeout(resolve,5))
    }
    throw Error('GPU preparation timeout')
  }finally{gl.deleteSync(token)}
}
