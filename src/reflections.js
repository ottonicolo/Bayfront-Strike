import {CubeTexture,LinearMipmapLinearFilter,MathUtils} from 'three'

export async function readCube(index,compact){
  const response=await fetch('reflections/'+index+'.cube')
  if(!response.ok)throw Error('Reflection '+index+' unavailable')
  const data=await response.arrayBuffer()
  const head=new DataView(data)
  if(head.getUint32(0)!==0x4f505231)throw Error('Invalid reflection')
  const size=head.getUint32(16,true)
  const origin=Array.from({length:3},(_,i)=>head.getFloat32(4+4*i,true))
  const side=compact?(index?256:384):size
  const options={colorSpaceConversion:'none',premultiplyAlpha:'none'}
  if(compact)Object.assign(options,{resizeWidth:side,resizeHeight:side,resizeQuality:'high'})
  let start=44
  const faces=Array.from({length:6},(_,i)=>{
    const n=head.getUint32(20+4*i,true)
    const image=new Blob([new Uint8Array(data,start,n)],{type:'image/webp'})
    start+=n
    return image
  })
  if(data.byteLength!==start)throw Error('Invalid reflection size')
  const images=await Promise.all(faces.map(f=>createImageBitmap(f,options)))
  if(images.some(i=>i.width!==side||i.height!==side))throw Error('Invalid reflection face')
  const texture=new CubeTexture(images)
  texture.name='Reflection '+index
  texture.userData.origin=origin
  texture.minFilter=LinearMipmapLinearFilter
  texture.isRenderTargetTexture=true
  texture.needsUpdate=true
  texture.onUpdate=()=>{for(const img of images)img.close()}
  return texture
}

function matches(cube,lab){
  return cube&&lab.center.toArray().every((v,i)=>Math.abs(v-cube.userData.origin[i])<.001)
}

const distant=new Set([5,6,7,8,9,17])
export function reflections(renderer){
  let compact=navigator.deviceMemory<=4
  try{
    const loss=JSON.parse(sessionStorage.getItem('campus-loss'))
    if(loss&&Date.now()-loss.time<120000)compact=true
  }catch{}
  const pending=new Map()
  function request(i){
    if(!pending.has(i))pending.set(i,readCube(i,compact).catch(()=>null))
    return pending.get(i)
  }
  for(let i=0;i<18;i++)if(!distant.has(i))request(i)
  return async({probes,reflect},feet)=>{
    const deferred=[]
    const main=await request(0)
    if(!main)throw Error('Main reflection unavailable')
    reflect(main)
    await Promise.all(probes.map(async(lab,j)=>{
      const i=j+1
      if(distant.has(i)&&lab.center.distanceTo(feet)>112){
        deferred.push({lab,i,retry:0})
        return
      }
      const cube=await request(i)
      if(!matches(cube,lab))throw Error('Invalid reflection '+i)
      lab.activate(cube)
    }))
    const fading=[]
    let busy=false
    function start(item){
      busy=true
      const {lab,i}=item
      request(i).then(cube=>{
        if(!matches(cube,lab)){
          pending.delete(i)
          item.retry=performance.now()+30000
          deferred.push(item)
          return
        }
        renderer.initTexture(cube)
        fading.push({lab,cube,when:performance.now()})
      }).finally(()=>{busy=false})
    }
    return now=>{
      if(!busy&&deferred.length){
        let nearest=112*112,index=-1
        for(let j=0;j<deferred.length;j++){
          const d=feet.distanceToSquared(deferred[j].lab.center)
          if(d<nearest&&now>=deferred[j].retry){index=j;nearest=d}
        }
        if(index>=0)start(deferred.splice(index,1)[0])
      }
      for(let j=fading.length-1;j>=0;j--){
        const {lab,cube,when}=fading[j]
        const amount=MathUtils.smoothstep(now-when,0,940)
        lab.activate(cube,amount)
        if(amount===1)fading.splice(j,1)
      }
    }
  }
}
