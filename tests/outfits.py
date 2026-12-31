from playwright.sync_api import sync_playwright
import subprocess as sp
from player import local_site,root,check

source="""
import * as T from 'three'
delete document.getElementById('front').pendingLobby
document.getElementById('portraits').slides?.stop()
import {createFrames} from './frames.js'
import {looks} from './wardrobe.js'
import {outfitMaps} from './maps.js'

async function inspect(){
  document.body.replaceChildren()
  document.body.style.cssText='background:#091726;position:fixed;inset:0;display:block'
  const canvas=document.createElement('canvas')
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;display:block;background:linear-gradient(90deg,#081c2c24,#09162554),url(atelier.webp) center bottom/cover'
  document.body.append(canvas)
  const bg=new Image()
  bg.src='atelier.webp'
  await Promise.all([bg.decode(),outfitMaps()])
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.setDrawingBufferSize(innerWidth,innerHeight,1)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.14
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-4,4,1.2,-1.2,.1,26)
  camera.position.set(0,1.45,8)
  camera.lookAt(0,.933,0)
  scene.add(new T.HemisphereLight(0xeaf6ff,0xffdab1,1.64))
  function lamp(color,level,x,y,z){
    const l=new T.DirectionalLight(color,level)
    l.position.set(x,y,z);scene.add(l)
  }
  lamp(0xfff4e4,2.66,-3,6,4)
  lamp(0xff934d,4.2,-2,2,-2)
  lamp(0x6bcfff,3.01,3,2,-1)
  const group=createFrames(8)
  scene.add(group.group)
  const actors=Array.from({length:8},(_,i)=>({alive:true,team:0,id:i,preview:true,yaw:Math.PI,pitch:0,position:new T.Vector3(i-3.5,0,0),grounded:true,
    hit:11,fire:11,crouch:0,speed:0,sprint:false,weapon:'rifle',reload:0,draw:1,ads:0,moveX:0,moveZ:0}))
  const rendererContext=renderer.getContext()
  window.dressGroup=([line,pose])=>{
    for(let i=0;i<8;i++)actors[i].yaw=Math.PI+(pose==='back'?Math.PI+.23:.29-i*.064)
    const wardrobe=looks.slice(8*line,8*line+8).map((gear,i)=>i%2?{...gear,face:8+(4*line+(i>>1))%12}:gear)
    group.update(actors,1.387+line*.141,1/60,wardrobe,camera.position)
    renderer.render(scene,camera)
    rendererContext.finish()
    return [rendererContext.getError(),wardrobe.length,renderer.info.render.triangles,renderer.info.render.calls]
  }
}
inspect()
"""
script=sp.check_output(['node','-e',"""const fs=require('node:fs')
const result=require('esbuild').buildSync({stdin:{contents:fs.readFileSync(0,'utf8'),resolveDir:process.cwd()},write:false,format:'esm',bundle:true,minify:true})
process.stdout.write(result.outputFiles[0].contents)"""],cwd=root/'src',input=source.encode())
out=root/'test-output'/'gallery'
out.mkdir(parents=True,exist_ok=True)
with local_site(script) as url,sync_playwright() as driver:
    browser=driver.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio'])
    errors=[]
    page=browser.new_page(viewport=dict(width=2560,height=768),service_workers='block')
    page.on('pageerror',lambda e:errors.append(str(e)[:140]))
    page.on('console',lambda line:errors.append(line.text[:140]) if line.type=='error' else None)
    try:
        page.goto(url,wait_until='load')
        page.wait_for_function('!!window.dressGroup')
        for n in range(16):
            for pose in ['front','back']:
                stats=page.evaluate('v=>dressGroup(v)',[n,pose])
                print(n,pose,stats,flush=True)
                check(not errors and stats[0]==0 and stats[1]==8 and stats[2]>0 and stats[3]>0,'WebGL binding')
                page.screenshot(type='png',path=out/f'{pose}-{n:02d}.png')
        print('PASS 128 outfits in front and rear views',flush=True)
    finally:
        print('Errors',errors[:6],flush=True)
        browser.close()
