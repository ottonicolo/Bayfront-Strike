import {getArena} from './arena.js'
import {isRoyale} from './lobby-menu.js'
import {walkways,levelEdges,paintAtlas} from './map-art.js'

function mapPainter(paper){
  let worker,address,tail
  function stop(){
    worker?.terminate()
    worker=null
    if(address)URL.revokeObjectURL(address)
    address=null
  }
  async function draw(arena,signal){
    if(signal.aborted)return
    let texture,timer,closed=false,cancel
    try{
      if(!worker){
        if(location.protocol==='file:'){
          const script=await (await fetch('map-worker.js')).blob()
          if(signal.aborted)return
          address=URL.createObjectURL(script)
        }
        worker=new Worker(address||'map-worker.js')
      }
      const {id,width,depth,campusCenter}=arena
      return await new Promise((resolve,reject)=>{
        cancel=()=>{if(timer===undefined)resolve()}
        signal.addEventListener('abort',cancel,{once:true})
        worker.onmessage=e=>resolve(e.data)
        worker.onerror=e=>{e.preventDefault();reject()}
        worker.onmessageerror=reject
        async function send(){
          const image=await paper
          if(closed||signal.aborted)return
          texture=image?await createImageBitmap(image):null
          if(closed||signal.aborted){texture?.close();return}
          timer=setTimeout(reject,4000)
          worker.postMessage({arena:{id,width,depth,campusCenter},texture,paths:walkways(arena),edges:levelEdges(arena)},texture?[texture]:[])
        }
        send().catch(reject)
      })
    }catch{
      stop()
    }finally{
      closed=true
      clearTimeout(timer)
      if(cancel)signal.removeEventListener('abort',cancel)
      texture?.close()
      if(worker){
        worker.onmessage=worker.onmessageerror=null
        worker.onerror=e=>{e.preventDefault();stop()}
      }
    }
  }
  return (arena,signal)=>{
    const run=()=>draw(arena,signal)
    const task=tail?tail.then(run,run):run()
    tail=task
    const done=()=>{if(tail===task)tail=null}
    task.then(done,done)
    return task
  }
}

function release(image){
  if(image?.close)image.close()
  else if(image)image.width=image.height=0
}

export function mapCache(){
  let current,prepared,pending
  const detail={texture:null}
  const paper=new Promise(resolve=>{
    if(typeof Image==='undefined')return resolve()
    const image=new Image()
    image.decoding='async'
    image.fetchPriority='high'
    image.onload=()=>{detail.texture=image;resolve(image)}
    image.onerror=()=>resolve()
    image.src='atlas.webp'
  })
  const draw=mapPainter(paper)
  function paint(arena){
    return paintAtlas(document.createElement('canvas'),arena,detail.texture)
  }
  function cancel(){
    pending?.stop.abort()
    pending=null
  }
  function prime(options,id=isRoyale(options.mode)?'campus':options.arena){
    if(pending?.id===id)return pending.task
    cancel()
    if(current?.arena.id===id||prepared?.arena.id===id)return
    const ticket={id,stop:new AbortController()}
    pending=ticket
    return ticket.task=Promise.resolve().then(async()=>{
      if(ticket!==pending)return
      const arena=getArena(id)
      let image
      if(globalThis.OffscreenCanvas&&globalThis.Worker&&globalThis.createImageBitmap){
        image=await draw(arena,ticket.stop.signal)
      }
      if(ticket!==pending){release(image);return}
      if(!image){
        await paper
        if(ticket!==pending)return
        image=paint(arena)
        if(globalThis.createImageBitmap){
          try{image=await createImageBitmap(image)}catch{}
        }
      }
      if(ticket!==pending){release(image);return}
      release(prepared?.image)
      prepared={arena,image}
    }).finally(()=>{if(pending===ticket)pending=null})
  }
  function take(arena){
    if(current?.arena===arena)return current.image
    if(pending?.id===arena.id)cancel()
    const slot=prepared?.arena===arena?prepared:{arena,image:paint(arena)}
    if(slot!==prepared)release(prepared?.image)
    prepared=current
    current=slot
    return slot.image
  }
  return {prime,take,detail}
}
