from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import argparse,json,subprocess,sys

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:47910/')
parser.add_argument('--output',type=Path,default=root/'test-output/rooftops')
parser.add_argument('--mobile',action='store_true')
parser.add_argument('views',nargs='*')
args=parser.parse_args()
if urlparse(args.url).hostname not in ('localhost','127.0.0.1','::1'):
    parser.error('Loopback server required')

views={
    'ga':([-100,51,145],[-91,40,135],67),
    'ab':([-81,50,192],[-65,37,173],67),
    'cf':([-24,49,157],[-36,40,143],68),
    'cd':([-15,47,184],[-9,36,164],69),
    'de':([25,47,147],[16,37,131],68),
    'ef':([-6,49,132],[-5,36,113],64),
    'fg':([-57,54,127],[-60,43,114],66),
    'fan':([-68,48,117.8],[-69.7,45.855,114.3],63),
    'gh':([-101,55,78],[-87,42,91],69),
    'hj':([-57,60,77],[-64,42,60],67),
    'pq':([69,54,-41],[83,44,-35],71),
    'qr':([52,51,-50],[63,44,-61],67),
    'st':([51,54,-104],[52,45,-115],70),
    'qt':([75,54,-67],[82,42,-83],67),
    'tu':([93,58,-139],[83,42,-143],65),
    'core':([-95,51,65],[-90,46,59.6],70),
    'west':([-134,100,65],[-57,38,124],67),
    'east':([190,125,-172],[65,44,-87],62)
}
if unknown:=set(args.views)-set(views):parser.error('Unknown view '+', '.join(sorted(unknown)))
probe="""
  const meshes=[],totals={}
  scene.traverse(o=>{
    if(!o.name.startsWith('Roof · '))return
    if(o.userData.stats)for(const [k,v] of Object.entries(o.userData.stats))totals[k]=(totals[k]||0)+v
    if(o.isMesh)meshes.push(o)
  })
  const count=list=>list.reduce((n,m)=>n+m.geometry.index.count/3,0)
  const valid=meshes.every(o=>Object.values(o.geometry.attributes).every(a=>a.array.every(Number.isFinite)))
  const solid=meshes.filter(o=>o.name.endsWith('/solid'))
  const survey=[
    ['B36426',41.72,[[-88.32,128.85],[-85.85,128.89],[-88.34,136.14],[-85.86,136.11],[-91.72,144.12],[-89.92,145.94]]],
    ['B36459',44.8,[[-74.4,114.48],[-65.46,114.11],[-60.7,114.12],[-51.91,114.07],[-47.2,114.06]]],
    ['B36459',45.855,[[-69.72,114.34]]],
    ['B36645',45.949,[[45.62,-118.6],[47.94,-118.6],[51.63,-118.6],[53.93,-118.6],[57.63,-118.6],[59.95,-118.6],
      [45.72,-111.02],[48.01,-111.02],[51.7,-111.02],[53.97,-111.02],[57.67,-111.02],[59.98,-111.02]]],
    ['B36649',46.955,[[88.22,-48.62],[88.32,-41.18]]],['B366791846',45.783,[[77.79,-130.78]]]
  ]
  const levels=[]
  for(const [prefix,y,coords] of survey){
    const source=campus.children.find(o=>o.name.startsWith(prefix))
    for(const [x,z] of coords){
      const ray=new T.Raycaster(location3(x,60,z),new T.Vector3(0,-1,0))
      const shell=ray.intersectObjects(meshes,false)[0]?.point.y
      const base=source&&ray.intersectObject(source,true)[0]?.point.y
      levels.push({prefix,x,z,y,base,shell})
    }
  }
  window.report={valid,totals,levels,triangles:count(meshes),batches:meshes.length,solid:count(solid),views:{}}
  window.shot=(at,target,fov)=>{
    camera.position.copy(location3(...at))
    camera.lookAt(location3(...target))
    camera.fov=fov
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    const gl=renderer.getContext()
    const visible=meshes.filter(o=>o.visible)
    return {...renderer.info.render,batches:visible.length,roof:count(visible),error:gl.getError(),lost:gl.isContextLost()}
  }
  return;
"""
app="import {location3} from './fabric.js'\n"+(root/'src/app.js').read_text().replace('  progress(100)',probe)
js=subprocess.check_output(['../node_modules/.bin/esbuild','--bundle','--minify','--format=esm'],cwd=root/'src',input=app,text=True)
args.output.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
    try:
        errors=[]
        page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=1,is_mobile=args.mobile,has_touch=args.mobile)
        page.on('pageerror',lambda e:errors.append(str(e)[:1200]))
        page.on('console',lambda m:errors.append(m.text[:1200]) if m.type=='error' else None)
        page.route('**/app.js*',lambda r:r.fulfill(body=js,content_type='text/javascript'))
        page.goto(args.url,wait_until='domcontentloaded')
        page.wait_for_function('!!window.shot',timeout=90000)
        page.add_style_tag(content='body *:not(#world):not(canvas){display:none!important} #world{display:block!important;opacity:1!important}')
        report=page.evaluate('window.report')
        for key in args.views or views:
            result=page.evaluate('a=>window.shot(...a)',views[key])
            assert result['error']==0 and not result['lost'] and not errors,(key,errors)
            page.screenshot(path=args.output/(key+'.png'))
            report['views'][key]=result
        (args.output/'report.json').write_text(json.dumps(report,indent=2))
        print({k:v for k,v in report.items() if k not in ('views','levels')},len(report['views']),'views')
        assert report['valid'] and report['batches']<=15
        assert 0<report['solid']<report['triangles']<=45000
        assert report['totals']['rotors']==27 and report['totals']['racks']==108
        for sample in report['levels']:
            assert sample['base'] and abs(sample['base']-sample['y'])<.045,sample
            assert sample['shell'] and .1<sample['shell']-sample['base']<.31,sample
        assert all(v['batches']>0 for v in report['views'].values())
    finally:
        browser.close()
