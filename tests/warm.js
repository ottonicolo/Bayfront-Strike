(()=>{
  const proto=WebGL2RenderingContext.prototype
  const textures=['texImage2D','texImage3D','texSubImage2D','texSubImage3D','texStorage2D','texStorage3D','compressedTexImage2D','compressedTexImage3D','compressedTexSubImage2D','compressedTexSubImage3D','copyTexImage2D','copyTexSubImage2D','copyTexSubImage3D','generateMipmap']
  const storage=['createTexture','createFramebuffer','createRenderbuffer','renderbufferStorage','renderbufferStorageMultisample','createBuffer','createVertexArray']
  const programs=['createShader','shaderSource','compileShader','createProgram','linkProgram','firstProgramUse']
  const watched=[...textures,...storage,...programs,'bufferData','bufferSubData','copyBufferSubData']
  const data=()=>Object.fromEntries(watched.map(n=>[n,0]))
  const totals={loading:data(),ready:data(),playing:data()}
  const events=[],writes={},known=new WeakMap(),seen=new WeakSet(),uniforms=new WeakMap()
  const bindings=new WeakMap(),camera=[],clock={updates:0}
  const positions=new WeakMap()
  let main=true
  function observePosition(value){
    if(!main||!value)return
    camera[0]=value[0]
    camera[1]=value[1]
    camera[2]=value[2]
  }
  const stamp=()=>Math.round(performance.now()*100)/100
  let phase='loading',stage='boot',readyAt=null,enterAt=null,serial=0
  performance.setResourceTimingBufferSize(8192)
  const observer=new MutationObserver(()=>{
    const panel=document.getElementById('panel')
    const load=document.getElementById('load')
    if(panel&&!panel.hidden&&load?.hidden){
      phase=stage='ready'
      readyAt=stamp()
      observer.disconnect()
    }
  })
  observer.observe(document,{subtree:true,attributes:true,attributeFilter:['hidden'],childList:true})
  addEventListener('click',e=>{
    if(e.target.closest?.('#enter')&&enterAt===null){
      phase='playing'
      enterAt=stamp()
    }
  },true)
  function record(name,details){
    totals[phase][name]++
    if(phase!=='loading'&&events.length<48)events.push({phase,stage,at:stamp(),name,...details})
  }
  function wrap(name,inspect){
    const original=proto[name]
    if(typeof original!=='function')throw Error('Missing WebGL2 method '+name)
    proto[name]=function(...args){
      const result=Reflect.apply(original,this,args)
      inspect(this,args,result)
      return result
    }
  }
  for(const name of [...textures,...storage,...programs.slice(0,-1)]){
    wrap(name,(_,args)=>{
      if(phase==='loading'){totals.loading[name]++;return}
      const dimensions=args.slice(0,8).filter(Number.isFinite)
      record(name,{dimensions})
    })
  }
  wrap('bindFramebuffer',(gl,[target,framebuffer])=>{
    if(target!==gl.READ_FRAMEBUFFER)main=!framebuffer
  })
  wrap('useProgram',(_,[program])=>{
    observePosition(positions.get(program))
    if(program&&!seen.has(program)){
      seen.add(program)
      record('firstProgramUse')
    }
  })
  wrap('getUniformLocation',(_,[program,key],loc)=>{
    if(loc&&key==='cameraPosition')uniforms.set(loc,program)
    else if(loc&&key==='clock')uniforms.set(loc,key)
  })
  wrap('uniform3f',(_,[loc,x,y,z])=>{
    const program=uniforms.get(loc)
    if(program&&program!=='clock'){
      const value=[x,y,z]
      positions.set(program,value)
      observePosition(value)
    }
  })
  wrap('uniform1f',(_,[loc])=>{
    if(phase==='playing'&&uniforms.get(loc)==='clock')clock.updates++
  })
  wrap('bindBuffer',(gl,[target,buffer])=>{
    let state=bindings.get(gl)
    if(!state){state={};bindings.set(gl,state)}
    state[target]=buffer
  })
  function bound(gl,target){
    if(target===gl.ELEMENT_ARRAY_BUFFER)return gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING)
    return bindings.get(gl)?.[target]
  }
  function length(data,start=0,size=0){
    if(typeof data==='number')return data
    const n=data?.BYTES_PER_ELEMENT||1
    return size?size*n:(data?.byteLength||0)-start*n
  }
  wrap('bufferData',(gl,[target,data,usage,start,size])=>{
    const buffer=bound(gl,target),bytes=length(data,start,size)
    const id=++serial
    if(buffer)known.set(buffer,{id,bytes,usage,allocated:phase})
    record('bufferData',{id,target,bytes,usage})
  })
  wrap('copyBufferSubData',(_,[from,to,start,offset,size])=>record('copyBufferSubData',{from,to,start,offset,size}))
  wrap('bufferSubData',(gl,[target,offset,source,start,size])=>{
    totals[phase].bufferSubData++
    if(phase==='loading')return
    const block=known.get(bound(gl,target))
    const bytes=length(source,start,size)
    const key=block?.id??'unknown'
    const row=writes[key]??={...block,target,calls:0,bytesWritten:0,exceeded:false,firstStage:stage}
    row.calls++
    row.bytesWritten+=bytes
    row.exceeded||=!block||offset+bytes>block.bytes
  })
  window.warm={
    stage(name){stage=name},
    camera(){return camera.slice()},
    report(){
      const gl=document.querySelector('#world canvas').getContext('webgl2')
      const late=performance.getEntriesByType('resource').filter(r=>r.startTime>=readyAt&&/^https?:/.test(r.name)).map(r=>({path:new URL(r.name).pathname,at:Math.round(r.startTime)}))
      const activity={textureWrites:0,allocations:0,compilations:0,bufferUploads:0,subData:0}
      for(const section of [totals.ready,totals.playing]){
        for(const key of textures)activity.textureWrites+=section[key]
        for(const key of storage)activity.allocations+=section[key]
        for(const key of programs)activity.compilations+=section[key]
        activity.bufferUploads+=section.bufferData+section.copyBufferSubData
        activity.subData+=section.bufferSubData
      }
      const unexpected=Object.values(writes).filter(w=>w.allocated!=='loading'||w.exceeded||w.calls<2||![gl.STREAM_DRAW,gl.DYNAMIC_DRAW].includes(w.usage))
      return {readyAt,enterAt,camera:camera.slice(),totals,activity,writes,unexpected,clock,events,late,lost:gl.isContextLost(),error:gl.getError()}
    }
  }
})()
