(()=>{
 const real=window.requestAnimationFrame.bind(window)
 const glp=WebGL2RenderingContext.prototype
 let clears=0,uploads=0,held=false,next=null,first=null,release=null
 const clear=glp.clear
 glp.clear=function(...args){clears++;return clear.apply(this,args)}
 const marks=[]
 for(const name of [
   'texImage2D','texSubImage2D','texImage3D','texSubImage3D','texStorage2D','texStorage3D',
   'compressedTexImage2D','compressedTexSubImage2D','compressedTexImage3D','compressedTexSubImage3D',
   'bufferData','bufferSubData','createProgram','compileShader'
 ]){
   const fn=glp[name]
   glp[name]=function(...args){
     const time=performance.now(),result=fn.apply(this,args)
     uploads++
     if(held)marks.push({at:time,elapsed:performance.now()-time,fn:name})
     return result
   }
 }
 window.requestAnimationFrame=fn=>{
   if(held&&fn===first){next=fn;return 0}
   return real(t=>{
     if(held&&fn===first){next=fn;if(release){release(t);release=null}return}
     const before=clears
     fn(t)
     if(!held&&clears>before)first=fn
   })
 }
 const precision=x=>Math.round(x*1000)/1000
 const key=(code,down)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
 const move=(x,y)=>dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y,bubbles:true}))
 const requests=[]
 const origFetch=window.fetch.bind(window)
 window.fetch=(input,...a)=>{
   const url=typeof input==='string'?input:input.url
   if(url)requests.push({url,time:performance.now()})
   return origFetch(input,...a)
 }
 window.start120=async ({method='fence',seconds=2,target=120})=>{
   if(!document.pointerLockElement)throw Error('no pointer lock')
   const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
   const ext=gl.getExtension('WEBGL_debug_renderer_info')
   const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
   const pixel=new Uint8Array(4),size=()=>[canvas.width,canvas.height]
   const read=()=>{gl.readPixels(canvas.width>>1,canvas.height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return Array.from(pixel)}
   const mode=()=>document.querySelector('#mode').textContent
   const heading=()=>document.querySelector('#heading').textContent
   const startTime=await new Promise((resolve,reject)=>{
      const deadline=setTimeout(()=>reject(Error('requestAnimationFrame capture timeout')),2000)
      release=t=>{clearTimeout(deadline);resolve(t)}
      held=true
   })
   const period=1000/target
   const channel=new MessageChannel()
   let onmessage
   channel.port1.onmessage=()=>onmessage()
   const tick=()=>new Promise(resolve=>{onmessage=resolve;channel.port2.postMessage(0)})
   function issue(){
     const token=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
     gl.flush()
     return token
   }
   async function sync(token=issue()){
     const begin=performance.now()
     while(true){
       await tick()
       const r=gl.clientWaitSync(token,0,0)
       if(r===gl.WAIT_FAILED||performance.now()-begin>2000)throw Error('GPU timeout')
       if(r!==gl.TIMEOUT_EXPIRED)break
     }
     gl.deleteSync(token)
   }
   async function waitUntil(time){
     let delay=time-performance.now()
     if(delay>5)await new Promise(r=>setTimeout(r,delay-2.8))
     while(performance.now()<time-.18)await tick()
     while(performance.now()<time){}
   }
   const stats={method,target,period,seconds,gpu,
     timing:method==='pipeline'?'Two frames in flight. Unpaced wall-clock throughput with a fixed simulation timestep and observed GPU completion. No physical display measurement.':'Fixed simulation timestep, wall-clock pacing, one completed render before the next. No physical display measurement.',
     latency:'Milliseconds from input to observed GPU completion, including sync/readback overhead.',
     overPctMeaning:'Frames taking longer than one target period.',
     missPctMeaning:'Frames completing after their scheduled deadline, including event-loop delay.',
     gapMeaning:'Completed-frame intervals longer than 16.67, 33.33 and 50 ms, respectively.',
     viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,initial:size(),stages:[]}
   function action(stage,k,n){
      if(k===0&&stage==='walk')key('KeyW',true)
      if(stage==='fly'){
        if(k===0)key('Space',true)
        if(k===3)key('Space',false)
        if(k===8)key('Space',true)
      }
      if(stage==='turn'){
        if(k===0)key('Space',false)
        const dx=Math.round((Math.PI*2/.0022)*((k+1)/n))-Math.round((Math.PI*2/.0022)*(k/n))
        move(dx,k<n*.3?Math.max(1,Math.round(.60/.0022/(.3*n))):0)
      }else if(stage==='walk')move(k<n*.5?1:-1,0)
      else if(stage==='fly')move(k%2===0?-1:0,k<n*.65?1:0)
   }
   let sim=startTime
   async function run(stage,n){
     const frames=[],startSize=size(),requestStart=requests.length,initialHeading=heading()
     let previousEnd,initial=performance.now(),due=initial,skipped=0,initialUploads=uploads
     if(method==='pipeline'){
       const packets=[]
       for(let i=0;i<n+1;i++){
         if(i<n){
           const t=performance.now(),lastClear=clears
           action(stage,i,n)
           const fn=next
           next=null
           if(!fn||!document.pointerLockElement)throw Error('lost app callback')
           sim+=period
           fn(sim)
           const sent=performance.now()
           if(clears===lastClear)throw Error('no render')
           packets.push({k:i,t,sent,mode:mode(),dir:heading(),uploads:uploads-initialUploads,token:issue()})
           initialUploads=uploads
         }
         if(packets.length===2||i===n){
           const p=packets.shift()
           await sync(p.token)
           const end=performance.now()
           frames.push({k:p.k,at:precision(p.t-initial),delay:null,render:precision(p.sent-p.t),
             wait:precision(end-p.sent),total:precision(end-p.t),wall:null,
             interval:previousEnd?precision(end-previousEnd):null,mode:p.mode,dir:p.dir,uploads:p.uploads})
           previousEnd=end
         }
       }
     }else for(let i=0;i<n;i++){
       await waitUntil(due)
       const t=performance.now(),lastClear=clears
       action(stage,i,n)
       const fn=next
       next=null
       if(!fn||!document.pointerLockElement)throw Error('lost app callback')
       sim+=period
       fn(sim)
       const sent=performance.now()
       if(clears===lastClear)throw Error('no render at '+stage+' '+i)
       let color=null
       if(method==='read')color=read()
       else await sync()
       const end=performance.now()
       frames.push({k:i,at:precision(t-initial),delay:precision(t-due),render:precision(sent-t),wait:precision(end-sent),total:precision(end-t),wall:precision(end-due),interval:previousEnd?precision(end-previousEnd):null,mode:mode(),dir:heading(),uploads:uploads-initialUploads,color})
       initialUploads=uploads
       previousEnd=end
       due+=period
       if(end>due+period){
         const lost=Math.floor((end-due)/period)
         skipped+=lost
         due+=lost*period
       }
       if(end>=due)await tick()
     }
     if(method!=='pipeline')await waitUntil(due)
     const elapsed=performance.now()-initial
     const quant=(field,q)=>{
       const data=frames.map(r=>r[field]).filter(d=>d!==null).sort((a,b)=>a-b)
       return data[Math.ceil(q*data.length)-1]
     }
     const nOver=(field,max)=>frames.filter(r=>r[field]>max).length
     const summary={stage,n,startSize,endSize:size(),seconds:precision(elapsed/1000),fps:precision(n*1000/elapsed),skipped,latency50:quant('total',.50),latency95:quant('total',.95),max:quant('total',1),cpu95:quant('render',.95),post95:quant('wait',.95),interval95:quant('interval',.95),intervalMax:quant('interval',1),overPct:precision(nOver('total',period)*100/n),missPct:precision(nOver('wall',period)*100/n),gap16:nOver('interval',2*period),gap33:nOver('interval',4*period),gap50:nOver('interval',50),fetches:requests.length-requestStart,uploads:frames.reduce((s,f)=>s+f.uploads,0),initialHeading,finalHeading:heading(),modes:[...new Set(frames.map(f=>f.mode))],headings:new Set(frames.map(f=>f.dir)).size,error:gl.getError()}
     summary.interval99=quant('interval',.99)
     summary.averageMs=precision(elapsed/n)
     if(method==='pipeline'){
       summary.skipped=summary.missPct=null
       summary.intervalsOverBudget=nOver('interval',period)
     }
     if(summary.fetches||summary.uploads)throw Error('unexpected uploads: '+JSON.stringify(summary))
     if(summary.error||gl.isContextLost())throw Error('GPU failure')
     if(stage==='fly'&&!summary.modes.includes('飞行'))throw Error('flight failed')
     if(stage==='turn'&&summary.headings<25)throw Error('camera turn failed')
     if(method==='read'&&stage!=='settle')summary.pixelSamples=new Set(frames.map(f=>f.color.join())).size
     stats.stages.push({summary,frames,marks:marks.filter(m=>m.at>=initial).map(m=>({...m,at:m.at-initial}))})
   }
   await run('settle',24)
   await run('walk',Math.round(target*seconds))
   await run('fly',Math.round(target*seconds))
   await run('turn',Math.round(target*seconds))
   key('KeyW',false)
   if(method==='read'&&stats.stages.slice(1).every(s=>s.summary.pixelSamples<3))throw Error('no color variation across the route')
   channel.port1.close();channel.port2.close()
   return stats
 }
})()
