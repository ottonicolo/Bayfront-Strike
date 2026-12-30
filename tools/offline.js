(()=>{
  'use strict'
  globalThis.BAYFRONT_RELEASE=true
  const files=__BAYFRONT_MANIFEST__
  const root=new URL('./',location.href)
  const pending=new Map(),images=new WeakMap()
  const originalFetch=globalThis.fetch.bind(globalThis)
  const local=url=>{
    if(url.protocol!=='file:'||url.host!==root.host||!url.pathname.startsWith(root.pathname))return null
    const key=decodeURIComponent(url.pathname.slice(root.pathname.length))
    return Object.hasOwn(files,key)?files[key]:null
  }
  const bytes=text=>{
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text)
    const source=atob(text),data=new Uint8Array(source.length)
    for(let i=0;i<data.length;i++)data[i]=source.charCodeAt(i)
    return data
  }
  globalThis.bayfrontResource=(id,encoded)=>{
    const task=pending.get(id)
    if(!task)return
    try{task.resolve(bytes(encoded))}catch(e){task.reject(e)}
  }
  function read([id]){
    const active=pending.get(id)
    if(active)return active.promise
    const script=document.createElement('script'),task={}
    task.promise=new Promise((resolve,reject)=>Object.assign(task,{resolve,reject}))
    script.src=new URL('data/'+id+'.js',root).href
    script.async=true
    script.onload=script.onerror=()=>{
      script.remove()
      task.reject(new Error('Missing data/'+id+'.js'))
      pending.delete(id)
    }
    pending.set(id,task)
    document.head.appendChild(script)
    return task.promise
  }
  async function resource(entry,signal){
    if(signal?.aborted)throw signal.reason
    const data=await read(entry)
    if(signal?.aborted)throw signal.reason
    const body=new Blob([data],{type:entry[1]})
    return entry[3]?body.stream().pipeThrough(new DecompressionStream('gzip')):body
  }
  globalThis.fetch=async(input,options)=>{
    const req=input instanceof Request?input:null
    const url=new URL(req?req.url:input,root)
    if(url.protocol==='blob:'||url.protocol==='data:')return originalFetch(input,options)
    if(url.protocol!=='file:')throw new TypeError('Offline')
    const entry=local(url)
    if(!entry)return new Response(null,{status:404,statusText:'Not Found'})
    const method=(options?.method||req?.method||'GET').toUpperCase()
    if(method!=='GET'&&method!=='HEAD')return new Response(null,{status:405})
    const body=method==='HEAD'?null:await resource(entry,options?.signal||req?.signal)
    const response=new Response(body,{headers:{'Content-Type':entry[1],'Content-Length':String(entry[2])}})
    Object.defineProperty(response,'url',{value:url.href})
    return response
  }
  const proto=HTMLImageElement.prototype
  const source=Object.getOwnPropertyDescriptor(proto,'src')
  const decode=proto.decode,setAttribute=proto.setAttribute
  Object.defineProperty(proto,'src',{
    ...source,
    set(value){
      const entry=local(new URL(value,root))
      images.delete(this)
      if(!entry)return source.set.call(this,value)
      const task=resource(entry).then(async body=>{
        if(images.get(this)!==task)return
        const blob=body instanceof Blob?body:await new Response(body,{headers:{'Content-Type':entry[1]}}).blob()
        if(images.get(this)!==task)return
        const address=URL.createObjectURL(blob)
        const clear=()=>{
          URL.revokeObjectURL(address)
          this.removeEventListener('load',clear)
          this.removeEventListener('error',clear)
        }
        this.addEventListener('load',clear)
        this.addEventListener('error',clear)
        source.set.call(this,address)
      }).catch(()=>{
        if(images.get(this)===task)this.dispatchEvent(new Event('error'))
      })
      images.set(this,task)
    }
  })
  proto.setAttribute=function(key,value){
    if(key.toLowerCase()==='src')this.src=value
    else setAttribute.call(this,key,value)
  }
  proto.decode=async function(){
    await images.get(this)
    return decode.call(this)
  }
})()
