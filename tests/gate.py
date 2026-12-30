from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import argparse,subprocess,json
root=Path(__file__).resolve().parents[1]
ap=argparse.ArgumentParser()
ap.add_argument('--url',default='http://127.0.0.1:47910/')
ap.add_argument('--output',type=Path,default=root/'test-output/gate')
ap.add_argument('--quick',action='store_true')
ap.add_argument('views',nargs='*')
args=ap.parse_args()
if urlparse(args.url).hostname not in ('localhost','127.0.0.1','::1'):
    ap.error('Loopback server required')
app=(root/'src/app.js').read_text()
if args.quick:
    app=app.replace('  if(!touch){\n    let compact=', '  if(false){\n    let compact=')
app=app.replace('  world=new World(campus)','''  world=new World(campus)
  const gpos=([u,v,h])=>new T.Vector3(-133.155+u*.4934665452+v*.8697647778,h,138.375+u*.8697647778-v*.4934665452)
  const origin=scene.getObjectByName('Core A structure')
  if(!origin)throw Error('No Core A structure')
  const test=(a,b)=>{
    const from=gpos(a),direction=gpos(b).sub(from)
    const ray=new T.Raycaster(from,direction.clone().normalize(),0,direction.length())
    return ray.intersectObject(origin,true).length>0
  }
  window.obstacles={
    left:test([-7.5,-30,5.55],[-7.5,-24,5.55]),
    right:test([3.4,-30,5.55],[3.4,-24,5.55]),
    center:test([-2.3,-30,5.55],[-2.3,-15,5.55]),
    stairs:test([0,-15,5.55],[0,.25,5.55]),
    wall:test([-5,-19,5.55],[-9.5,-19,5.55]),
    transit:test([-1,-19,5.55],[6,-19,5.55])
  }
  window.shot=(at,target,fov)=>{
    camera.position.copy(gpos(at));camera.lookAt(gpos(target))
    camera.fov=fov;camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    renderer.shadowMap.autoUpdate=false
    return {...renderer.info.render,error:renderer.getContext().getError()}
  }
  return;
''')
js=subprocess.check_output(['../node_modules/.bin/esbuild','--bundle','--minify','--format=esm'],cwd=root/'src',input=app,text=True)
args.output.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'])
    try:
        page=b.new_page(viewport={'width':1250,'height':780},device_scale_factor=1)
        page.on('pageerror',lambda err:print('page',str(err)[:800],flush=True))
        page.on('console',lambda m:print(m.text[:1200],flush=True) if m.type=='error' else None)
        page.route('**/app.js*',lambda r:r.fulfill(body=js,content_type='text/javascript'))
        page.goto(args.url,wait_until='domcontentloaded')
        page.wait_for_function('!!window.shot',timeout=45000)
        page.add_style_tag(content='body *:not(#world):not(canvas){display:none!important} #world{display:block !important;opacity:1!important}')
        checks=page.evaluate('window.obstacles')
        print(checks,flush=True)
        views={
            'portal':([-2.15,-36.7,6.3],[-1.38,-26,6.94],61),
            'garden':([2.65,-24.2,5.88],[-6.5,-14.8,6.5],74),
            'entry':([-2.7,-30.5,5.65],[-1,-11,6.25],72),
            'canopy':([0,-6.25,5.57],[0,7.34,9.51],72),
            'stairs':([0,3.1,6.83],[0,9.5,11.82],76),
            'rear':([-.8,17.95,12.85],[0,-2,6.5],68),
            'aerial':([10,-35,38],[0,-5,6.5],68),
            'oblique':([4.62,-35.28,6.6],[-3.55,-24,7.1],56),
            'logo':([3.65,-31.39,7.45],[3.65,-28.2,7.33],53)
        }
        for key in args.views or views:
            results=page.evaluate('a=>window.shot(...a)',views[key])
            print(key,results,flush=True)
            assert results['error']==0
            page.screenshot(path=args.output/(key+'.png'))
        assert checks==dict(left=True,right=True,center=False,stairs=False,wall=True,transit=False)
    finally:
        b.close()
