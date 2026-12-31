import {fitting} from '../src/fitting.js'
import {starter} from '../src/wardrobe.js'

window.bootStudio=async()=>{
  const canvas=document.querySelector('canvas')
  const backdrop=new Image()
  backdrop.src='atelier.webp'
  await backdrop.decode()
  let step=0,next=0,when=1,angle=0
  performance.now=()=>when
  window.requestAnimationFrame=callback=>{next=callback;return ++step}
  window.cancelAnimationFrame=()=>{next=0}
  const studio=await fitting(canvas)
  const w=canvas.clientWidth,h=canvas.clientHeight
  const frame=Object.assign(document.createElement('canvas'),{width:w,height:h})
  const photo=frame.getContext('2d',{alpha:false,willReadFrequently:true})
  const lens=backdrop.naturalHeight*.869/h,width=backdrop.naturalWidth
  const x=width*.251-.5*lens*w,y=backdrop.naturalHeight*.052
  const issue=(name,delta)=>canvas.dispatchEvent(new PointerEvent('pointer'+name,{pointerId:7,clientX:delta,button:0}))
  canvas.setPointerCapture=()=>{}
  window.snap=({start,face,head,kind,delta,time,key,look})=>{
    if(start){
      studio.stop()
      studio.start({...starter,...look,face,head},kind)
      issue('down',0)
      when=performance.now()
      angle=0
    }
    if(delta!==angle){
      issue('move',delta*w/7)
      angle=delta
    }
    if(time||delta){
      do{
        const dt=Math.min(time,77)
        when+=dt
        time-=dt
        next(when)
      }while(time>.001)
    }
    photo.drawImage(backdrop,x,y,lens*w,lens*h,0,0,w,h)
    photo.drawImage(canvas,0,0,w,h)
    if(!next||!canvas.dataset.face||canvas.dataset.hat!==String(head))throw Error('Missing rendered frame')
    return frame.toDataURL(key?'image/png':'image/jpeg',.982).split(',')[1]
  }
}
