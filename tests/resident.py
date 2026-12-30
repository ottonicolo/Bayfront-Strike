import argparse,json,math,re,struct,subprocess,sys
from pathlib import Path
from urllib.parse import urlsplit
from PIL import Image
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
site=root/'site'
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:47836/')
parser.add_argument('--output',type=Path,default=root/'test-output/resident')
parser.add_argument('--only',choices=['desktop','mobile','inventory','model','material','lighting','low256','low512'])
args=parser.parse_args()
base=args.url.rstrip('/')+'/'
origin=urlsplit(base)
if origin.scheme!='http' or origin.hostname not in ('127.0.0.1','localhost','::1'):
    parser.error('Local HTTP server required')
args.output.mkdir(parents=True,exist_ok=True)
report={'passed':False,'inventory':{},'runs':{}}
def require(test,detail):
    if not test:raise AssertionError(detail)

def inventory():
    index=json.loads((site/'models/index.json').read_bytes())
    names=[item['id'] for item in index]
    require(names and len(names)==len(set(names)),'Empty or duplicate GLB identifiers')
    require({p.stem for p in (site/'models').glob('*.glb')}==set(names),'GLB directory and index differ')
    count=pieces=triangles=0
    surveys=set()
    for item in index:
        name=item['id']
        raw=(site/'models'/(name+'.glb')).read_bytes()
        magic,version,size,chunk,tag=struct.unpack_from('<4sIII4s',raw,0)
        require((magic,version,tag)==(b'glTF',2,b'JSON') and len(raw)==item['bytes']==size,name+' GLB header')
        doc=json.loads(raw[20:20+chunk])
        length,binary=struct.unpack_from('<I4s',raw,20+chunk)
        require(binary==b'BIN\0' and length+28+chunk==size,name+' payload')
        require(len(doc['buffers'])==1 and 'uri' not in doc['buffers'][0] and 0<=length-doc['buffers'][0]['byteLength']<=3,name+' storage')
        require(not any(doc.get(k) for k in ('images','textures','samplers')),name+' original imagery in runtime')
        detail=[m['extras']['detail'] for m in doc['materials']]
        source=json.loads((root/'sources'/(name+'.gltf')).read_bytes())
        original=[e['uri'] for e in source['images']]
        require(len(detail)==item['surveys'] and sorted(detail)==sorted(original),name+' source-to-material mismatch')
        require(all(Path(d).name==d and (root/'sources'/d).is_file() for d in detail),name+' original missing')
        require(not any('Texture' in json.dumps(m) for m in doc['materials']),name+' photo references')
        surveys.update(detail)
        faces=0
        for mesh in doc['meshes']:
            for part in mesh['primitives']:
                require(part.get('mode',4)==4 and 'POSITION' in part['attributes'] and 'NORMAL' in part['attributes'],name+' geometry')
                require(0<=part['material']<len(detail),name+' invalid material index')
                n=doc['accessors'][part['indices']]['count']
                require(n>0 and n%3==0,name+' triangle list')
                pieces+=1
                faces+=n//3
        require(faces==item['triangles'],name+' triangle count')
        count+=len(detail)
        triangles+=faces
    config=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
      import * as T from 'three'
      import {readFileSync} from 'node:fs'
      import {maps,prepareMaps} from './src/maps.js'
      import {lightField} from './src/lighting.js'
      const wrap=new Map([[T.RepeatWrapping,'repeat'],[T.MirroredRepeatWrapping,'mirror'],[T.ClampToEdgeWrapping,'clamp']])
      T.TextureLoader.prototype.loadAsync=async path=>Object.assign(new T.Texture(),{path})
      await prepareMaps()
      const materials=Object.fromEntries(Object.values(maps).map(t=>[t.path,{wrap:[wrap.get(t.wrapS),wrap.get(t.wrapT)],anisotropy:t.anisotropy}]))
      const profiles={}
      for(const [name,small,depth] of [['desktop',false,640],['mobile',true,640],['low256',true,256],['low512',true,512]]){
        const paths=[]
        globalThis.fetch=async path=>{
          if(!/^lighting[/][a-zA-Z0-9_-]+[.]bin$/.test(path))throw Error('Unexpected light path')
          const input=readFileSync('site/'+path)
          paths.push(path)
          return new Response(input)
        }
        const profile=await lightField(small,depth)
        const all=Object.values(profile).filter(Boolean).map(x=>x.atlas||x).map(t=>{
          const {data,width,height,depth}=t.image
          return {size:depth?[width,height,depth]:[width,height],bytes:data.byteLength}
        })
        profiles[name]={paths,all}
      }
      console.log(JSON.stringify({materials,profiles}))
    """],cwd=root,text=True))
    materials=config['materials']
    require(set(materials)=={p.relative_to(site).as_posix() for p in (site/'materials').glob('*.webp')},'Source maps differ from deployed maps')
    for k,row in materials.items():
        with Image.open(site/k) as im:
            im.load()
            row['size']=list(im.size)
            row['levels']=max(im.size).bit_length()
    lighting={p.relative_to(site).as_posix() for p in (site/'lighting').glob('*.bin')}
    require(lighting==set(config['profiles']['desktop']['paths']),'Lighting files differ from desktop field')
    files=['models/index.json']+['models/'+name+'.glb' for name in names]+list(materials)+[p.name for p in site.glob('*.bin')]
    report['inventory']={'glb':len(index),'geometryBytes':sum(v['bytes'] for v in index),'surveyFields':count,'uniqueSurveys':len(surveys),'primitives':pieces,'triangles':triangles,'maps':len(materials),'lighting':len(lighting)}
    directory=site/'reflections'
    require({p.stem for p in directory.glob('*.cube')}==set(map(str,range(18))),'Missing cube maps')
    initial=[f'reflections/{i}.cube' for i in range(18) if i not in (5,6,7,8,9,17)]
    for key,row in config['profiles'].items():
        if key!='mobile':row['paths']+=initial
    report['inventory']['reflections']=len(initial)
    report['manifest']=config
    print('inventory',report['inventory'],flush=True)
    return files,config

def judge(data,profile,run):
    ready=data['ready']
    require(ready and ready['progress']==ready['total'] and ready['fences']>0,'Entry before loading completed')
    require(0<ready['lastWrite']<=ready['waited']<=ready['signaled']<=ready['time'],'Entry before successful GPU fence')
    require(not data['error'] and not data['lost'],'WebGL error')
    require(data['lastWrite']==ready['lastWrite'],'Textures uploaded after entry became available')
    paths=[origin.path+k for k in files+profile['paths']]
    events=[e for e in data['resources'] if e[0] in paths]
    complete={path for path,end,size in events if 0<end<=ready['time'] and size==(site/path[len(origin.path):]).stat().st_size}
    require(set(paths)==complete,'Incomplete or wrong HTTP resource sizes: '+str(sorted(set(paths)-complete)))
    extra=[e for e in data['resources'] if e[0] not in paths and re.search(r'[.](?:jpe?g|webp|png|glb|bin|cube|astc|ktx2)$',e[0],re.I)]
    require(not extra,'Unexpected imagery or payload: '+str(extra))
    run['resources']=len(complete)
    run['textures']={}
    problems=[]
    memory=0
    for path,expected in config['materials'].items():
        found=[row for row in data['rows'] if row['path']==origin.path+path]
        run['textures'][path]=found
        if len(found)!=1:problems.append((path,'GPU texture count',len(found)))
        for t in found:
            if not (t['size']==t['data']==expected['size'] and t['uploads']==1):problems.append((path,'dimensions'))
            if t['format']!=0x8c43:problems.append((path,'sRGB internal format'))
            if not (t['allocated']==t['levels']==expected['levels'] and t['generated'] and t['base']==0 and t['max']>=expected['levels']-1):problems.append((path,'mip storage'))
            if not (t['uploaded']<=t.get('mipAt',0)<=ready['waited']):problems.append((path,'mip timing'))
            if not (t['wrap']==expected['wrap'] and t['min']=='trilinear' and t['mag']=='linear'):problems.append((path,'sampling'))
            if t['anisotropy']!=min(data['maxAnisotropy'],expected['anisotropy']):problems.append((path,'anisotropy'))
            w,h=t['size']
            memory+=sum(max(1,w>>i)*max(1,h>>i)*4 for i in range(t['levels']))
    run['materialBytes']=memory
    run['lighting']=[]
    for light in profile['all']:
        candidates=[row for row in data['rows'] if row['size']==light['size'] and row['bytes']==light['bytes']]
        run['lighting']+=candidates
        if len(candidates)!=1:problems.append((light,'lighting texture count',len(candidates)))
        for t in candidates:
            channels=t['bytes']//math.prod(t['size'])
            if max(t['size'])>data['maxVolumeSize' if len(t['size'])==3 else 'maxTextureSize']:problems.append((light,'GPU limit'))
            if t['format']!={1:0x8229,2:0x822b,4:0x8058}.get(channels):problems.append((light,'lighting format'))
            if not (t['allocated']==1 and not t['generated'] and t['min']==t['mag']=='linear' and set(t['wrap'])=={'clamp'}):problems.append((light,'lighting sampling'))
            memory+=t['bytes']
    run['residentBytes']=memory
    run['lightingBytes']=memory-run['materialBytes']
    run['limits']={k:data[k]for k in ('maxAnisotropy','maxTextureSize','maxVolumeSize')}
    run['ready']=ready
    run['problems']=problems
    print('verified',run['resources'],'resources',round(memory/1048576,2),'MiB',problems[:5],flush=True)
    require(not problems,str(problems))

def tour(page,mobile):
    page.context.set_offline(True)
    if mobile:page.locator('#enter').tap()
    else:
        page.locator('#enter').click()
        page.wait_for_function('!!document.pointerLockElement',timeout=5000)
    page.locator('#hud').wait_for(state='visible')
    require(not page.evaluate('navigator.onLine'),'Browser still online')
    cdp=page.context.new_cdp_session(page)
    frames=[page.evaluate('resident.frame()')]
    try:
        for i in range(16 if mobile else 12):
            if mobile:
                for kind,x in [('touchStart',92),('touchMove',131),('touchMove',171),('touchEnd',171)]:
                    cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x,'y':326,'id':3}]})
            else:
                page.evaluate("dispatchEvent(new MouseEvent('mousemove',{movementX:238,movementY:0,bubbles:true}))")
            frames.append(page.evaluate('resident.frame()'))
    finally:cdp.detach()
    require(all(not f['lost'] and not f['error'] for f in frames),'Context lost while offline')
    require(len({f['check'] for f in frames})>=len(frames)*.75,'Frozen rendering while offline')
    angles=[int(re.search(r'[0-9]+',f['heading']).group()) for f in frames]
    rotation=sum((b-a+180)%360-180 for a,b in zip(angles,angles[1:]))
    require(347<=rotation<=379,'Incomplete offline orbit: '+str(rotation))
    return frames

def test(browser,key):
    mobile=key in ('mobile','material')
    low=key.startswith('low')
    profile=config['profiles'][key if low else 'mobile' if mobile else 'desktop']
    models=sorted(f for f in files if f.endswith('.glb'))
    maps=sorted(config['materials'])
    fail={'model':models[len(models)//2],'material':maps[len(maps)//2],'lighting':profile['paths'][0]}.get(key)
    page=browser.new_page(viewport={'width':393,'height':852} if mobile else {'width':1280,'height':720},device_scale_factor=2,is_mobile=mobile,has_touch=mobile,service_workers='block')
    if low:
        page.add_init_script('''(()=>{
          const proto=WebGL2RenderingContext.prototype,read=proto.getParameter
          proto.getParameter=function(key){
            const value=read.call(this,key)
            if(key===this.MAX_TEXTURE_SIZE)return Math.min(value,4096)
            if(key===this.MAX_3D_TEXTURE_SIZE)return Math.min(value,''' + str(int(key[3:])) + ''')
            return value
          }
        })()''')
    page.add_init_script(path=root/'tests/resident.js')
    run={'passed':False,'failure':fail,'errors':[],'late':[]}
    report['runs'][key]=run
    faults=[]
    armed=False
    observed=set()
    pending=set(files+profile['paths'])
    def verify_response(request):
        if fail or not request.url.startswith(base):return
        relative=urlsplit(request.url).path[len(origin.path):]
        if relative not in pending:return
        try:
            response=request.response()
            if response.status!=200 or response.body()!=(site/relative).read_bytes():
                run['errors'].append('Byte mismatch '+relative)
            observed.add(relative)
        except Exception:
            run['errors'].append('Unreadable response '+relative)
    page.on('requestfinished',verify_response)
    def route(r):
        if not r.request.url.startswith(base):r.abort();return
        if fail and r.request.url.split('?')[0]==base+fail and not faults:
            faults.append(fail)
            r.fulfill(status=503,content_type='text/plain',body='Unavailable')
        else:r.continue_()
    page.route('**/*',route)
    page.on('pageerror',lambda error:run['errors'].append(str(error)[:250]))
    page.on('request',lambda r:run['late'].append(urlsplit(r.url).path) if armed and r.url.startswith(('http:','https:')) else None)
    try:
        page.add_init_script("localStorage.setItem('openpolyu.lang','zh-Hans')")
        page.goto(base,wait_until='domcontentloaded')
        if fail:
            page.locator('#retry').wait_for(state='visible',timeout=30000)
            require(faults==[fail] and page.locator('#enter').is_hidden(),'Failed resource still allowed entry')
            page.wait_for_load_state('networkidle',timeout=30000)
            run['message']=page.locator('#message').text_content().strip()
            require(run['message'] and '%' not in run['message'] and '载入中' not in run['message'],'Failure message overwritten: '+run['message'])
            with page.expect_navigation(wait_until='domcontentloaded',timeout=30000):
                page.locator('#retry').click()
        page.locator('#enter:visible, #retry:visible').first.wait_for(state='visible',timeout=120000)
        require(page.locator('#enter').is_visible(),'Loading failed: '+str(run['errors']))
        armed=True
        snap=page.evaluate('resident.snapshot()')
        judge(snap,profile,run)
        if not fail:
            run['exactResponses']=len(observed)
            require(pending==observed,'Missing browser responses: '+str(sorted(pending-observed)))
            run['frames']=tour(page,mobile)
            after=page.evaluate('resident.snapshot()')
            require(after['lastWrite']==snap['lastWrite'],'Texture changed during offline walk')
        require(not run['late'] and not run['errors'],'Runtime errors: '+str(run['errors']+run['late']))
        run['passed']=True
    finally:page.close()

try:
    files,config=inventory()
    if args.only!='inventory':
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
            try:
                for key in ('model','material','lighting','desktop','mobile','low256','low512'):
                    if args.only and args.only!=key:continue
                    print('testing',key,flush=True)
                    test(browser,key)
            finally:browser.close()
    report['passed']=True
finally:
    (args.output/'resident.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print('passed',report['passed'],flush=True)
