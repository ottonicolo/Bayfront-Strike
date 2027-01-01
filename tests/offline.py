import argparse
import base64
import gzip
import json
from pathlib import Path
import re
import sys
import tempfile
import time
from zipfile import ZipFile

TITLE='PolyU Battleground'
ENTRIES=['Start.html','开始.html']
BAD=re.compile(r'/Users/|/home/|[a-z]:[\\/]+Users[\\/]|<meta\b[^>]*name=["\']generator',re.I)

def policy(body,client):
    headers=re.findall(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"',body,re.I)
    assert len(headers)==1 and body.index(headers[0])<body.index('<script')
    directives={}
    for rule in headers[0].split(';'):
        if not rule.strip():continue
        key,*sources=rule.split()
        assert key not in directives,key
        directives[key]=set(sources)
    for name in ('default-src','object-src','base-uri','form-action'):
        assert directives[name]=={"'none'"},name
    assert directives['script-src']==({'file:',"'wasm-unsafe-eval'"} if client else {'file:'})
    assert directives['connect-src']=={'blob:','data:','wss://0.peerjs.com'}
    assert directives['worker-src']=={'blob:'}
    assert directives['font-src']=={'file:','data:'}
    assert directives['img-src']=={'file:','blob:','data:'}
    assert "'unsafe-eval'" not in headers[0] and 'script-src-elem' not in directives

def validate(folder,site):
    assert set(item.name for item in folder.iterdir())=={'Start.html','开始.html','data'}
    runtime=(folder/'data/offline.js').read_text(encoding='utf-8')
    manifest=json.loads(re.search(r'const files=(\{[^\n]+\})',runtime)[1])
    assert len(manifest)==len(list((folder/'data').glob('[0-9]*.js')))
    assert {'city.bin','bounce.bin','reflections/0.cube','campaign.webp','royale.webp','style.css','icon.svg',
            'cartography.css','locker.css','party.css','divine.css','atlas.webp'}<=manifest.keys()
    assert set(range(len(manifest)))=={v[0] for v in manifest.values()}
    if site:
        embedded=(folder/'data/style.css').read_text()
        for font in site.glob('*.woff2'):
            assert base64.b64encode(font.read_bytes()).decode() in embedded,font.name
    assert 'Start.html' in (folder/'data/open.js').read_text()
    assert (folder/'data/NOTICE.txt').exists()
    assert (folder/'data/app.js').read_text(encoding='utf-8').startswith('if(globalThis.POLYU_RELEASE===true)')
    lobby=(folder/'data/lobby.js').read_bytes()
    assert lobby and (not site or lobby==(site/'lobby.js').read_bytes())
    coversExpected=set('panda red-panda dog cat fox rabbit wolf ox sheep lion tiger koala gpt gemini claude'.split())
    covers=folder/'data/covers'
    assert {p.stem for p in covers.glob('*.webp')}==coversExpected
    for name in coversExpected:
        cover=(covers/(name+'.webp')).read_bytes()
        assert cover[:4]==b'RIFF' and cover[8:12]==b'WEBP' and len(cover)>65536,name
        assert not site or cover==(site/'covers'/(name+'.webp')).read_bytes(),name
    for item in folder.rglob('*'):
        if item.is_file() and item.suffix in {'.svg','.js','.css','.html','.txt','.json'}:
            body=item.read_text(encoding='utf-8')
            assert not BAD.search(body),item.name
            if item.suffix=='.html':
                assert 'type="module"' not in body and 'Content-Security-Policy' in body
                policy(body,item.name=='Start.html')
                for ref in re.findall(r'\b(?:src|href)="([a-zA-Z0-9_./-]+)"',body):
                    assert (folder/ref).is_file(),ref
                assert 'id="extract"' in body
                if item.name=='Start.html':
                    assert re.findall(r'<script\b[^>]*\bsrc="([^"]+)"',body)==['data/offline.js','data/lobby.js']
                    tag=re.search(r'<script\b[^>]*\bid="launch"[^>]*>',body)[0]
                    assert 'data-client="app.js"' in tag
                    styles=re.search(r'data-styles="([^"]+)"',tag)[1].split()
                    assert {'cartography.css','locker.css','party.css','divine.css'}<=set(styles)
                    assert all((folder/'data'/style).is_file() for style in styles)
                    assert re.findall(r'<button\b[^>]*data-mode="([^"]+)"',body)==['royale','squad','campaign','coop']
                else:
                    assert 'data/open.js' in body
    for key,(index,mime,size,compressed) in manifest.items():
        assert '..' not in key and not key.startswith('/') and ':' not in key
        data=(folder/'data'/(str(index)+'.js')).read_bytes()
        head=b'polyuResource('+str(index).encode()+b',"'
        assert data.startswith(head) and data.endswith(b'");'),key
        raw=base64.b64decode(data[len(head):-3],validate=True)
        if compressed:
            raw=gzip.decompress(raw)
        assert len(raw)==size and mime,key
        if site and Path(key).suffix not in ('.css','.svg'):
            assert raw==(site/key).read_bytes(),key
        if key=='city.bin':
            model=gzip.decompress(raw)
            length=int.from_bytes(model[:4],'little')
            catalog=model[4:4+length].decode()
            assert json.loads(catalog) and not BAD.search(catalog)
        elif key=='bounce.bin':
            assert len(gzip.decompress(raw))==240*320*96
    print(f'{len(manifest)} resources verified',flush=True)

PROBE="""async()=>{
  const path='city.bin?probe=1#offline'
  const [a,b]=await Promise.all([fetch(path),fetch(new Request(new URL(path,location.href)))])
  const [u,v]=await Promise.all([a.arrayBuffer(),b.arrayBuffer()])
  const header=await fetch('city.bin',{method:'HEAD'})
  const absent=await fetch('missing-test-asset.bin')
  const images=await Promise.all(['campaign.webp','materials/bark.webp'].map(async(key,i)=>{
    const img=new Image()
    img.crossOrigin='anonymous'
    if(i)img.setAttribute('src',key)
    else img.src=key
    await img.decode()
    return img.naturalWidth>0
  }))
  const probe=await fetch(new URL('reflections/0.cube',location.href))
  const field=await fetch('bounce.bin')
  const light=await new Response(field.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const fonts=await Promise.all([...document.fonts].map(f=>f.load()))
  const icon=await fetch('icon.svg')
  const css=await fetch('style.css')
  return {
    release:globalThis.POLYU_RELEASE===true,
    city:a.ok&&b.ok&&b.url.endsWith(path)&&u.byteLength===v.byteLength&&new DataView(v).getUint16(0)===0x1f8b,
    fonts:fonts.length>0&&fonts.every(f=>f.status==='loaded'),
    images:images.every(Boolean),
    cube:probe.ok&&new DataView(await probe.arrayBuffer()).getUint32(0)===0x4f505231,
    light:field.ok&&light.byteLength===240*320*96,
    metadata:Number(header.headers.get('content-length'))===u.byteLength&&absent.status===404,
    icon:icon.ok&&icon.headers.get('content-type')==='image/svg+xml',
    css:css.ok&&css.headers.get('content-type')==='text/css'
  }
}"""

def play_round(page,entry):
    from portable import campus_roster,choose_veteran,flight,launch_button,wait_check,PROFILE,INTRO
    playing=page.locator('body[data-state="playing"]')
    resume=page.locator('#resume')
    launch_button(page,'play' if entry==ENTRIES[0] else 'continue')
    choose_veteran(page,expected=entry==ENTRIES[0])
    playing.wait_for(state='attached')
    assert page.locator('body').get_attribute('data-game-mode')=='royale'
    first=entry==ENTRIES[0]
    if first:
        flight(page,'plane')
        page.keyboard.press('Space')
    else:
        wait_check(page, "['fall','chute'].includes(document.body.dataset.flight)")
        if page.locator('body').get_attribute('data-flight')=='fall':
            page.keyboard.press('Space')
    stage='fall' if first else 'chute'
    flight(page,stage)
    assert page.evaluate('''()=>[...document.querySelectorAll("canvas")].some(c=>{
      const rect=c.getBoundingClientRect()
      return c.width>0&&c.height>0&&rect.width>=innerWidth*.8&&rect.height>=innerHeight*.8&&c.getContext("webgl2")
    })''')
    page.keyboard.press('Escape')
    resume.wait_for(state='visible')
    if not first:
        resume.click()
        playing.wait_for(state='attached')
        page.keyboard.press('Escape')
    page.locator('#leave').click()
    page.locator('#continue').wait_for(state='visible')
    data=page.evaluate('key=>JSON.parse(localStorage.getItem(key))',PROFILE)
    assert data['version']==2 and data['match']['options']['mode']=='royale'
    campus_roster(data['match'])
    pilot=data['match']['actors'][0]
    assert data['match']['drop'] and pilot['drop']['stage']==stage and pilot['fired']==0
    assert page.evaluate("key=>localStorage.getItem(key)==='done'",INTRO)
    return data['serial']

def check(browser,context,name,folder,entry,args):
    from portable import launcher
    page=context.new_page()
    errors=[]
    page.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
    page.on('pageerror',lambda error:errors.append(str(error)[:300]))
    page.on('request',lambda req:errors.append('Network '+req.url.split(':')[0]) if not req.url.startswith(('file:','data:','blob:')) else None)
    page.on('requestfailed',lambda req:errors.append('Request failed '+req.url.split('/')[-1][:72]))
    page.on('dialog',lambda dialog:(errors.append('dialog '+dialog.type),dialog.dismiss()))
    page.on('websocket',lambda socket:errors.append('Unexpected signaling during offline play'))
    page.set_default_timeout(args.timeout*1000)
    try:
        start=time.monotonic()
        page.goto((folder/entry).as_uri()+'?offline=1#play')
        page.wait_for_url('**/Start.html*')
        if entry==ENTRIES[0]:
            page.evaluate("localStorage.setItem('offline-test','same-profile')")
        else:
            assert page.evaluate("localStorage.getItem('offline-test')")== 'same-profile'
            page.evaluate("localStorage.removeItem('offline-test')")
        page.locator(args.ready).first.wait_for(state='attached')
        launcher(page,True)
        seconds=time.monotonic()-start
        assert TITLE.lower() in page.title().lower(),page.title()
        values=page.evaluate(PROBE)
        assert all(values.values()),values
        if args.screens:
            args.screens.mkdir(exist_ok=True,parents=True)
            page.screenshot(path=args.screens/(name+'-'+Path(entry).stem+'.png'))
        serial=play_round(page,entry)
        assert not errors,errors[:4]
        print(f'{name} {browser.version} {entry} {seconds:.2f}s verified offline',flush=True)
        return serial
    finally:
        if errors:
            print(errors[:6],flush=True)
        page.close()

def main():
    if not __debug__:
        raise RuntimeError('Use Python without optimization')
    parser=argparse.ArgumentParser()
    parser.add_argument('archive',type=Path)
    parser.add_argument('--site',type=Path)
    parser.add_argument('--browsers',nargs='+',choices=['chrome','msedge','chromium','webkit','firefox'],default=['chrome','webkit'])
    parser.add_argument('--ready',default='body[data-loaded="true"]')
    parser.add_argument('--screens',type=Path)
    parser.add_argument('--timeout',type=int,default=180)
    parser.add_argument('--verify-only',action='store_true')
    args=parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='游戏 # ',dir=args.archive.resolve().parent) as tmp:
        with ZipFile(args.archive) as z:
            assert sum(item.file_size for item in z.infolist())<=512*1024*1024
            assert len({name.casefold() for name in z.namelist()})==len(z.namelist())
            for member in z.namelist():
                assert member.startswith(TITLE+'/') and '..' not in member and '\\' not in member and ':' not in member,member
                assert z.getinfo(member).external_attr>>28!=10,member
            z.extractall(tmp)
        folder=Path(tmp)/TITLE
        validate(folder,args.site)
        if args.verify_only:return
        from playwright.sync_api import sync_playwright
        with sync_playwright() as play:
            for name in args.browsers:
                installed=name in ('chrome','msedge')
                engine=play.chromium if installed else getattr(play,name)
                opts={'channel':name} if installed else {}
                if engine.name=='chromium':
                    opts['args']=['--mute-audio']
                    if sys.platform=='darwin':
                        opts['args'].append('--use-angle=metal')
                browser=engine.launch(headless=True,**opts)
                try:
                    context=browser.new_context(viewport={'width':1152,'height':720},offline=True,service_workers='block')
                    if engine.name!='chromium':
                        context.add_init_script('globalThis.AudioContext=globalThis.webkitAudioContext=undefined')
                    serials=[check(browser,context,name,folder,entry,args) for entry in ENTRIES]
                    assert serials[0]==serials[1]>0,'The two launchers opened different save slots'
                    context.close()
                finally:
                    browser.close()

if __name__=='__main__':
    main()
