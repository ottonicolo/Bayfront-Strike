from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import argparse,base64,json,subprocess,sys

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:47910/')
parser.add_argument('--output',type=Path,default=root/'test-output/roofsurvey')
args=parser.parse_args()
if urlparse(args.url).hostname not in ('localhost','127.0.0.1','::1'):
    parser.error('Loopback server required')
tiles={
    'topA':[-81,153,74,84,15],
    'topD':[-9,142,76,75,15],
    'topH':[-63,87,75,71,16],
    'topR':[56,-62,78,110,13],
    'topU':[55,-134,80,82,15],
    'topQ':[84,-58,27,120,16]
}
source="""
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true,antialias:true})
const campus=new T.Group(),scene=new T.Scene(),loader=new GLTFLoader()
scene.background=new T.Color(0xabb8bd)
scene.add(campus)
campus.rotation.y=.27053
async function initialize(){
  const jobs=await (await fetch('models/index.json')).json()
  await Promise.all(Array.from({length:5},async()=>{
    while(jobs.length){
      const f=jobs.shift()
      if(!/^B36(412|426|431|443|451|455|458|459|472|478|488|493|502|507|508|521|531|534|547|598|605|618|627|644|645|649|658|661|668|679|685)/.test(f.id))continue
      const r=await loader.loadAsync('models/'+f.id+'.glb')
      r.scene.name=f.id
      campus.add(r.scene)
    }
  }))
  const textures=new T.TextureLoader()
  const imgs=[]
  campus.traverse(o=>{if(o.isMesh&&o.material.userData.detail)imgs.push(o.material)})
  while(imgs.length){
    const mat=imgs.pop()
    const tex=await textures.loadAsync('survey/'+mat.userData.detail)
    tex.flipY=false
    tex.colorSpace=T.SRGBColorSpace
    mat.map=tex
  }
  campus.traverse(o=>{if(o.isMesh)o.material=new T.MeshBasicMaterial({map:o.material.map,side:T.DoubleSide})})
}
window.init=initialize
window.view=([x,z,w,h,px])=>{
  const cam=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.1,850)
  cam.position.set(x,420,z)
  cam.up.set(0,0,-1)
  cam.lookAt(x,20,z)
  renderer.setSize(w*px,h*px)
  renderer.render(scene,cam)
  const gl=renderer.getContext()
  if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('Failed to render survey')
  return renderer.domElement.toDataURL('image/jpeg',.96).split(',')[1]
}
"""
js=subprocess.check_output(['../node_modules/.bin/esbuild','--bundle','--format=esm'],cwd=root/'src',input=source,text=True)
args.output.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
    try:
        page=browser.new_page()
        page.route('**/app.js*',lambda r:r.fulfill(body=js,content_type='text/javascript'))
        def original(route):
            name=Path(urlparse(route.request.url).path).name
            if not name.startswith('B36') or Path(name).suffix.lower() not in ('.jpg','.png','.jpeg'):
                route.abort()
                return
            route.fulfill(path=root/'sources'/name)
        page.route('**/survey/*',original)
        page.goto(args.url)
        page.evaluate('window.init()')
        for key,tile in tiles.items():
            data=base64.b64decode(page.evaluate('a=>window.view(a)',tile))
            assert data.startswith(b'\xff\xd8') and data.endswith(b'\xff\xd9')
            (args.output/(key+'.jpg')).write_bytes(data)
        (args.output/'tiles.json').write_text(json.dumps(tiles,indent=2))
    finally:
        browser.close()
