from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import argparse,json,subprocess,sys

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:47910/')
parser.add_argument('--output',type=Path,default=root/'test-output/streets')
parser.add_argument('--mobile',action='store_true')
parser.add_argument('views',nargs='*')
args=parser.parse_args()
if urlparse(args.url).hostname not in ('localhost','127.0.0.1','::1'):
    parser.error('Loopback server required')

views={
    'museum-look':([-245,22,119],[-240,15,207],50),
    'museum-roofs':([-202,61,151],[-237,17,239],62),
    'science-museum':([-275,57,263],[-215,21,340],63),
    'station-above':([105,84,0],[195,17,110],59),
    'coliseum':([180,90,216],[239,24,299],73),
    'gantry':([78,12,137],[74,11,145],60),
    'core-a-junction':([-200,44,198],[-160,2,165],64),
    'core-p-junction':([103,48,33],[101,0,44],62),
    'eye-west-stop':([51.33,6,107],[36.6,6,130],65,True),
    'eye-east-stop':([125.88,6,113],[122.4,6,133],70,True),
    'stop-approach':([72,9,79],[58.4,7,97],73),
    'interchange':([48,37,258],[47,10,186],62),
    'eye-gate':([-165,7,157],[-119,0,152],72,True),
    'eye-entrance':([-171,6,160],[-133,0,138],72,True),
    'eye-south':([-85,8,188],[-41,0,199],72,True),
    'eye-pool':([-133,11,-76],[-146,0,-25],72,True),
    'eye-north':([-96,14,-166],[-39,0,-166],72,True),
    'eye-stairs':([70,7,89],[80,0,77],72,True),
    'eye-east':([67,8,90],[31,0,138],72,True),
    'eye-station':([133,8,96],[123,0,61],72,True),
    'tunnel-end':([95,80,212],[67,0,337],65),
    'south-over':([10,302,339],[12,0,509],67),
    'bay':([464,174,281],[-300,0,661],70),
    'west-over':([-226,286,164],[-250,0,79],69),
    'east-over':([422,166,-191],[420,0,13],64),
    'bridge-north':([123,11.54,68.9],[131,3.89,40],73),
    'bridge-south':([117,11.54,72.7],[103,3.56,98],73),
    'bridge-station':([139,11.53,72.6],[134,4.13,92],73),
    'platform':([103,14,108],[157,8,98],72),
    'concourse':([167,11.52,70.78],[178,11.52,70.78],68),
    'gate':([139,7.2,110],[132,5.4,126],65),
    'roadside':([137,34,21],[108,2,118],76),
    'north':([32,22,-182],[-7,8,-193],72),
    'west':([-158,24,-90],[-150,11,22],76),
    'south':([22,19,159],[23,6,203],78),
    'south-bridge':([82,54,114],[85,4,210],66),
    'tunnel':([129,21,13],[145,3,-90],64),
    'west-approach':([71,16,84],[21,8,123],72),
    'station-plan':([115,132,61],[115,1,60.99],72),
    'plaza-plan':([70,98,167],[70,3,166.99],72),
    'skyline-north':([0,24,-376],[3,69,-720],63),
    'skyline-south':([11,172,40],[-75,12,641],66),
    'skyline-east':([0,179,40],[495,32,24],66),
    'skyline-west':([11,177,40],[-500,21,73],60)
}
if unknown:=set(args.views)-set(views):parser.error('Unknown view '+', '.join(sorted(unknown)))
probe="""
  world=new World(campus)
  const streets=[],district=[],skyline=[]
  let valid=true
  scene.traverse(m=>{
    if(!m.isMesh)return
    const group=/^(Tunnel |West |Link )/.test(m.name)?streets:
      /^(Station podium|Flyovers|Coliseum|Museums|Science Museum Road|South approach|Western district)$/.test(m.name)?district:
      /^(Skyline |District embankments|Harbour viaduct)/.test(m.name)?skyline:null
    if(!group)return
    const g=m.geometry
    valid&&=g.attributes.position.array.every(Number.isFinite)
    group.push([m.name,(g.index?.count||g.attributes.position.count)/3])
  })
  const sums=items=>items.reduce((n,p)=>n+p[1],0)
  const tracks=[]
  for(const z of [69.07,70.78,72.48]){
    const guest=new Motion(),p=new T.Vector3(149.3,9.97,z)
    guest.keys.add('KeyW')
    guest.grounded=true
    let low=10
    for(let i=0;i<920;i++){
      world.step(p,guest,1/120,-Math.PI/2)
      low=Math.min(low,p.y)
    }
    tracks.push({x:p.x,y:p.y,z:p.z,low})
  }
  const deck=Array.from({length:52},(_,j)=>world.floor(new T.Vector3(150+j*.5,10.8,70.78),2.))
  const surface=scene.getObjectByName('Station podium')
  const highway=scene.getObjectByName('Flyovers')
  const height=(m,x,z)=>new T.Raycaster(new T.Vector3(x,60,z),new T.Vector3(0,-1,0)).intersectObject(m,false)[0]?.point.y
  const heights=[height(surface,160,30),height(highway,48,219),world.floor(new T.Vector3(120,6,72),3)]
  const sheds=scene.getObjectByName('Interchange / canopies')
  const stops=[[71,88],[56.4,103],[42.2,122],[28.2,146],[18.8,170],[16.5,189],[15.6,205],
      [130.5,91],[127.5,108],[122.4,137],[117.7,169],[111.1,205]]
  const roofGaps=stops.map(([x,z])=>height(sheds,x,z)-world.floor(new T.Vector3(x,6,z),4))
  const g=sheds.geometry
  const interchange={roofGaps,triangles:g.index.count/3,vertices:g.attributes.position.count}
  valid&&=g.attributes.position.array.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite)
  const museum=scene.getObjectByName('Museums')
  const samples=[[-224,8,175.24],[-221.5,18,178.03],[-272,21,238.32],[-194,23,208.89],
                 [-235.5,8,332.33],[-227,12,324.73],[-223,18,321.19],[-219,21,317.63]]
  const galleries=samples.map(([x,y,z],i)=>{
    const ray=new T.Raycaster(new T.Vector3(x,y,i<4?110:298),new T.Vector3(0,0,1))
    const hit=ray.intersectObject(museum,false)[0]?.point.z
    return [x,y,z,hit]
  })
  const floor=scene.getObjectByName('District embankments')
  const viaduct=scene.getObjectByName('Harbour viaduct')
  const grid=floor.material.uniforms.coastMap.value?.image
  const value=(x,z)=>grid?.data[Math.floor(z/2736*2048+1024)*2048+Math.floor(x/2736*2048+1024)]
  const seaPoints=[[46,820],[189,688],[495,637],[34,387],[-321,704]]
  const water=seaPoints.map(([x,z])=>[value(x,z),height(floor,x,z)])
  const pier=height(viaduct,104,534)
  const portal=height(viaduct,84,434)
  const earth=[]
  for(let x=-251;x<=342;x+=12)earth.push(height(floor,x,299),height(floor,x,x<179?-414:-263))
  for(let z=-396;z<=281;z+=12)earth.push(height(floor,-283,z),height(floor,z< -250?205:367,z))
  const seams={checks:earth.length,holes:earth.filter(y=>y==null||Math.abs(y+2.3)<.001).length}
  const harbour={water,pier,portal,seams}
  window.report={tracks,valid,interchange,galleries,harbour,district,streets,skyline,heights,deckRange:[Math.min(...deck),Math.max(...deck)],near:sums(streets)+sums(district),far:sums(skyline),views:{}}
  window.shot=(at,target,fov,eye=false)=>{
    camera.position.fromArray(at)
    let base
    if(eye){
      base=world.floor(camera.position,20.)
      if(base===undefined)throw Error('No walking surface')
      camera.position.y=base+1.65
      target[1]=camera.position.y-.087*Math.hypot(target[0]-at[0],target[2]-at[2])
    }
    camera.lookAt(new T.Vector3(...target))
    camera.fov=fov
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    renderer.shadowMap.autoUpdate=false
    const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let buildings=0,sectors=0
    scene.traverse(m=>{
      if(/^Skyline /.test(m.name)&&frustum.intersectsObject(m)){
        sectors++
        buildings+=m.geometry.index.count/3
      }
    })
    const gl=renderer.getContext()
    return {...renderer.info.render,sectors,buildings,base,error:gl.getError(),lost:gl.isContextLost()}
  }
  return;
"""
app=(root/'src/app.js').read_text().replace('  world=new World(campus)',probe)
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
        print({k:v for k,v in report.items() if k not in ('district','streets','skyline','views')},len(report['views']),'views')
        harbour=report['harbour']
        assert all(code>200 and 1.12<y<1.18 for code,y in harbour['water'][:3]),harbour
        assert all(code<160 and y>2. for code,y in harbour['water'][3:]),harbour
        assert 10<harbour['pier']<15 and 5.<harbour['portal']<6.,harbour
        assert harbour['seams']['holes']==0,harbour
        assert report['valid'] and len(report['streets'])+len(report['district'])+1<=30
        stops=report['interchange']
        assert all(y and 3.34<y<3.82 for y in stops['roofGaps']),stops
        assert 0<stops['triangles']<=8000 and stops['vertices']<20000,stops
        assert all(hit and abs(hit-z)<.18 for x,y,z,hit in report['galleries']),report['galleries']
        assert sum(n for _,n in report['streets'])<36000 and sum(n for _,n in report['district'])<72000
        assert 60000<report['near']<=108000 and 70000<report['far']<=100000
        assert all(175.4<t['x']<176.6 and t['low']>9.76 for t in report['tracks'])
        assert min(report['deckRange'])>9.79 and max(report['deckRange'])<10.01
        station,flyover,road=report['heights']
        assert 13.3<station<15 and 13.6<flyover<15 and 4<road<6
    finally:
        browser.close()
