import {Vector3} from 'three'

export function observe(scene,camera,renderer,reset){
  const gl=renderer.getContext()
  renderer.setPixelRatio(1)
  const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
  const a=new Uint8Array(width*height*4),b=new Uint8Array(a.length)
  const c=Math.cos(.27053),s=Math.sin(.27053)
  const position=(u,h,v)=>new Vector3(c*u-s*v,h,s*u+c*v)
  let cullMs=0
  const cull=scene.onBeforeRender
  const measured=(...args)=>{
    const start=performance.now()
    cull(...args)
    cullMs=performance.now()-start
  }
  scene.onBeforeRender=measured
  const draw=buffer=>{
    renderer.render(scene,camera)
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,buffer)
    return {...renderer.info.render}
  }
  window.compare=([u,y,v,x,h,z])=>{
    camera.position.copy(position(u,y,v))
    camera.lookAt(position(x,h,z))
    let fast,base
    try{
      fast=draw(a)
      scene.onBeforeRender=()=>{}
      reset()
      base=draw(b)
    }finally{
      scene.onBeforeRender=measured
    }
    let diff=0,peak=0,first
    for(let i=0;i<a.length;i+=4){
      const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]),Math.abs(a[i+3]-b[i+3]))
      if(!d)continue
      if(!diff)first=[i/4%width,height-1-Math.floor(i/(4*width))]
      diff++
      peak=Math.max(peak,d)
    }
    return {diff,peak,first,fast,base,cullMs,error:gl.getError()}
  }
}
