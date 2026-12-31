import {rotation,species} from './species.js'

export function posters(root,entry,motion){
  const deck=rotation()
  const body=document.body,layers=root.children
  const url=key=>new URL(key==='male'?'royale.webp':key==='female'?'campaign.webp':'covers/'+key+'.webp',entry.src).href
  let layer=0,request=0,pending='',playing=true
  function display(key,src){
    if(body.dataset.cover===key)return
    if(body.dataset.cover)layer=1-layer
    const element=layers[layer]
    element.style.backgroundImage='url("'+src+'")'
    element.dataset.species=String(species.indexOf(key))
    root.dataset.layer=String(layer)
    body.dataset.cover=key
  }
  async function read(key){
    const image=new Image()
    image.decoding='async'
    image.fetchPriority='low'
    image.src=url(key)
    try{await image.decode();return image}catch{return null}
  }
  function step(wait){
    if(!playing||motion.matches)return
    const name=deck(),id=++request
    const ready=read(name)
    root.timer=setTimeout(async()=>{
      const image=await ready
      if(!playing||id!==request||body.dataset.loaded==='true')return
      if(!motion.matches&&image)display(name,image.src)
      step(3800)
    },wait)
  }
  function stop(){
    clearTimeout(root.timer)
    playing=false
    request++
  }
  async function select(key){
    if(playing)stop()
    if(key===pending)return
    const id=++request
    pending=key
    if(key!==body.dataset.cover){
      const image=await read(key)
      if(id!==request)return
      if(image)display(key,image.src)
    }
    if(id===request)pending=''
  }
  const first=deck()
  display(first,url(first))
  step(2900)
  return {select,stop}
}
