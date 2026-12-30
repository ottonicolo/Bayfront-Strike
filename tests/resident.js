(()=>{
  const proto=WebGL2RenderingContext.prototype
  const states=new WeakMap(),active=new Set(),images=new WeakMap(),syncs=new WeakSet()
  let gpu,ready=null,signaled=0,fences=0,waited=0,lastWrite=0
  const path=src=>src?new URL(src,location.href).pathname:''
  const imagePath=src=>images.get(src)||path(src?.currentSrc||src?.src)
  const hook=(obj,key,after)=>{
    const call=obj[key]
    if(!call)return
    obj[key]=function(...args){
      const result=Reflect.apply(call,this,args)
      after(this,args,result)
      return result
    }
  }
  for(const cls of [window.CanvasRenderingContext2D,window.OffscreenCanvasRenderingContext2D]){
    if(cls)hook(cls.prototype,'drawImage',(g,[src])=>{
      const name=imagePath(src)
      if(name)images.set(g.canvas,name)
    })
  }
  const bindings=new WeakMap()
  function units(gl){
    if(!bindings.has(gl))bindings.set(gl,{active:gl.TEXTURE0,textures:new Map()})
    return bindings.get(gl)
  }
  hook(proto,'activeTexture',(gl,[value])=>units(gl).active=value)
  hook(proto,'bindTexture',(gl,[target,id])=>{
    const u=units(gl)
    u.textures.set(u.active*65536+target,id)
  })
  function resource(gl,target){
    if(target!==gl.TEXTURE_2D&&target!==gl.TEXTURE_3D)return
    const unit=units(gl),id=unit.textures.get(unit.active*65536+target)
    if(!id)return
    if(!states.has(id))states.set(id,{target,generated:0,uploads:0})
    return [id,states.get(id)]
  }
  for(const dims of [2,3]){
    hook(proto,'texStorage'+dims+'D',(gl,args)=>{
      const [,t]=resource(gl,args[0])||[]
      if(!t)return
      t.levels=Math.trunc(args[1])
      t.format=args[2]
      t.size=args.slice(3,3+dims)
    })
    for(const method of ['texImage','texSubImage'])hook(proto,method+dims+'D',(gl,args)=>{
      if(args[1]!==0)return
      const [id,t]=resource(gl,args[0])||[]
      if(!t)return
      const src=args.find(x=>x&&typeof x==='object'&&(ArrayBuffer.isView(x)||x.width))
      if(!src)return
      t.path=imagePath(src)
      t.bytes=src.byteLength||0
      t.data=src.width?[src.width,src.height]:t.size
      if(method==='texImage'){
        t.format=args[2]
        t.size=t.data||args.slice(3,3+dims)
      }
      t.uploads++
      lastWrite=performance.now()
      t.uploaded=lastWrite
      active.add(id)
      gpu=gl
    })
  }
  hook(proto,'generateMipmap',(gl,[target])=>{
    const [,t]=resource(gl,target)||[]
    if(t){t.generated++;t.mipAt=lastWrite=performance.now()}
  })
  hook(proto,'deleteTexture',(gl,[id])=>active.delete(id))
  hook(proto,'fenceSync',(gl,args,token)=>{
    if(!token)return
    syncs.add(token)
    fences++
    waited=performance.now()
  })
  hook(proto,'clientWaitSync',(gl,[token],state)=>{
    if(syncs.has(token)&&(state===gl.ALREADY_SIGNALED||state===gl.CONDITION_SATISFIED))signaled=performance.now()
  })
  const observe=()=>{
    const panel=document.querySelector('#panel')
    if(!panel||panel.hidden||ready)return
    const progress=document.querySelector('#load progress')
    ready={time:performance.now(),progress:progress?.value,total:progress?.max,fences,waited,signaled,lastWrite}
    observer.disconnect()
  }
  const observer=new MutationObserver(observe)
  observer.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']})
  const snapshot=()=>{
    const gl=gpu
    const ext=gl.getExtension('EXT_texture_filter_anisotropic')
    const maxAnisotropy=ext?gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT):1
    const rows=[]
    for(const id of active){
      const t=states.get(id),target=t.target
      const previous=gl.getParameter(target===gl.TEXTURE_2D?gl.TEXTURE_BINDING_2D:gl.TEXTURE_BINDING_3D)
      gl.bindTexture(target,id)
      const value=p=>gl.getTexParameter(target,p)
      const modes={9728:'nearest',9729:'linear',9984:'nearest-mip-nearest',9985:'linear-mip-nearest',9986:'nearest-mip-linear',9987:'trilinear',33071:'clamp',10497:'repeat',33648:'mirror'}
      const sampler={
        min:modes[value(gl.TEXTURE_MIN_FILTER)],mag:modes[value(gl.TEXTURE_MAG_FILTER)],
        wrap:[modes[value(gl.TEXTURE_WRAP_S)],modes[value(gl.TEXTURE_WRAP_T)]],
        base:value(gl.TEXTURE_BASE_LEVEL),max:value(gl.TEXTURE_MAX_LEVEL),allocated:value(gl.TEXTURE_IMMUTABLE_LEVELS),
        anisotropy:ext?value(ext.TEXTURE_MAX_ANISOTROPY_EXT):1
      }
      if(target===gl.TEXTURE_3D)sampler.wrap.push(modes[value(gl.TEXTURE_WRAP_R)])
      gl.bindTexture(target,previous)
      rows.push({...t,...sampler})
    }
    return {ready,maxAnisotropy,rows,lost:gl.isContextLost(),error:gl.getError(),lastWrite,maxTextureSize:gl.getParameter(gl.MAX_TEXTURE_SIZE),maxVolumeSize:gl.getParameter(gl.MAX_3D_TEXTURE_SIZE),
      resources:performance.getEntriesByType('resource').filter(e=>/^https?:/.test(e.name)).map(e=>[path(e.name),e.responseEnd,e.decodedBodySize])}
  }
  const frame=()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const gl=gpu,w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
    const rgb=new Uint8Array(48*28*4)
    gl.readPixels((w-48)>>1,(h-28)>>1,48,28,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
    let check=0
    for(const b of rgb)check=(Math.imul(check,31)+b)>>>0
    const heading=document.querySelector('#heading').textContent
    done({heading,check,lost:gl.isContextLost(),error:gl.getError(),size:[w,h]})
  })))
  window.resident={snapshot,frame}
})()
