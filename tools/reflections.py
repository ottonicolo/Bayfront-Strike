from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,struct,tempfile,subprocess,sys,io,json
from PIL import Image

root=Path(__file__).resolve().parents[1]
out=root/'site'/'reflections'
capture="""
  const {probes}=campusDetails
  const jobs=[{center:new T.Vector3(-20,18,65),resolution:768,activate:()=>{}},...probes]
  window.snapshot=async i=>{
    const job=jobs[i],size=job.resolution||640
    const rt=new T.WebGLCubeRenderTarget(size,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
    const cube=new T.CubeCamera(.2,800,rt)
    cube.position.copy(job.center)
    cube.update(renderer,scene)
    const rgba=new Uint8Array(size*size*4)
    for(let k=0;k<6;k++){
      renderer.readRenderTargetPixels(rt,0,0,size,size,rgba,k)
      let str=''
      for(let n=0;n<rgba.length;n+=32768)str+=String.fromCharCode(...rgba.subarray(n,n+32768))
      await dump(size,btoa(str))
    }
    job.activate(rt.texture)
  }
  window.views=jobs.map(({center,resolution})=>[...center.toArray(),resolution||640])
"""
with tempfile.TemporaryDirectory() as tmp:
    tmp=Path(tmp)
    src='''import * as T from 'three'
import {assemble} from '../tools/scenery.js'
import {maps,prepareMaps} from './maps.js'
import {lightField,lightSurfaces} from './lighting.js'
import {daylight} from './daylight.js'
async function main(){
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(),district=new T.Group(),gl=renderer.getContext()
  scene.add(district)
  const [volume]=await Promise.all([lightField(false,gl.getParameter(gl.MAX_3D_TEXTURE_SIZE),renderer.capabilities.maxTextureSize),prepareMaps()])
  const campusDetails=await assemble(scene,district,maps,false,undefined,true)
  lightSurfaces(scene,volume)
  daylight(scene,renderer,false)(new T.Vector3(-20,18,65))
  renderer.shadowMap.autoUpdate=false
'''+capture+'}\nmain().catch(console.error)'
    script=tmp/'capture.js'
    subprocess.run([root/'node_modules/.bin/esbuild','--bundle','--format=esm','--outfile='+str(script)],cwd=root/'src',check=True,input=src,text=True)
    server=subprocess.Popen([sys.executable,'tools/serve.py','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
    try:
        url=server.stdout.readline().strip()
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=True,channel='chrome',args=['--use-angle=metal'] if sys.platform=='darwin' else [])
            page=browser.new_page()
            page.route('**/app.js',lambda r:r.fulfill(path=script,content_type='text/javascript'))
            page.on('pageerror',lambda err:print(err,flush=True))
            page.on('console',lambda m:print(m.text[:260],flush=True))
            faces=[]
            def dump(n,data):
                frame=Image.frombytes('RGBA',(n,n),base64.b64decode(data)).convert('RGB')
                buf=io.BytesIO()
                frame.save(buf,format='WEBP',quality=97,method=3)
                faces.append(buf.getvalue())
            page.expose_function('dump',dump)
            page.goto(url)
            page.wait_for_function('window.views!==undefined',timeout=120000)
            views=page.evaluate('views')
            for i,view in enumerate(views):
                faces.clear()
                page.evaluate('i=>snapshot(i)',i)
                assert len(faces)==6
                packed=struct.pack('<4s3fI6I',b'OPR1',*view,*map(len,faces))+b''.join(faces)
                (tmp/f'{i}.cube').write_bytes(packed)
                print(i,view,len(packed),flush=True)
            browser.close()
        out.mkdir(exist_ok=True)
        for f in tmp.glob('*.cube'):
            (out/f.name).write_bytes(f.read_bytes())
    finally:
        server.terminate()
        server.wait()
