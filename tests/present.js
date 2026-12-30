async ([stage,seconds])=>{
 const gl=document.querySelector('canvas').getContext('webgl2')
 const r=n=>Math.round(n*1000)/1000
 const key=(code,down)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
 const move=(x,y)=>dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y,bubbles:true}))
 const press=code=>{key(code,true);key(code,false)}
 const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())))
 const marks=[],sizes=new Set()
 if(!document.pointerLockElement)throw Error('Pointer lock lost')
 const start=await frame()
 if(stage==='walk')key('KeyW',true)
 if(stage==='fly'){
   press('Space')
   key('Space',true)
 }
 if(stage==='turn')key('Space',false)
 if(stage==='aerial'){
   key('KeyW',false)
   press('KeyM')
 }
 if(stage==='return'){
   press('KeyR')
   key('KeyW',true)
 }
 let last=start,prevX=0,prevY=0
 while(last-start<seconds*1000){
   const t=(last-start)/(seconds*1000)
   const h=stage==='turn'?Math.PI*2*t:stage==='return'?.43*Math.sin(6.283185*t):stage==='walk'||stage==='fly'?.062*Math.sin(7*t):.175*Math.sin(3.14*t)
   const v=stage==='turn'?.64*Math.min(1,t*3.36):stage==='fly'?.39*t:0
   const dx=Math.round(h/.0022),dy=Math.round(v/.0022)
   move(dx-prevX,dy-prevY)
   prevX=dx;prevY=dy
   const end=await frame()
   if(!document.pointerLockElement||gl.isContextLost())throw Error('Lost rendering context')
   sizes.add(gl.drawingBufferWidth+'x'+gl.drawingBufferHeight)
   marks.push(r(end-last))
   last=end
 }
 if(stage==='return')key('KeyW',false)
 const sorted=marks.slice().sort((a,b)=>a-b)
 const q=p=>sorted[Math.ceil(sorted.length*p)-1]
 return {stage,fps:r(marks.length*1000/(last-start)),n:marks.length,size:[...sizes],p50:q(.50),p95:q(.95),p99:q(.99),max:q(1),over16:marks.filter(x=>x>1000/60).length,
   first:marks[0],overBudget:marks.filter(x=>x>1000/120).length,fpsText:document.querySelector('#fps').textContent,heading:document.querySelector('#heading').textContent,mode:document.querySelector('#mode').textContent,marks}
}
