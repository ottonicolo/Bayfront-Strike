from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,json,subprocess,sys
from urllib.parse import urlsplit

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--url')
parser.add_argument('--output',type=Path,default=root/'test-output'/'interaction')
args=parser.parse_args()
if args.url and (urlsplit(args.url).hostname not in ('127.0.0.1','localhost','::1') or urlsplit(args.url).scheme!='http'):
    parser.error('Local server required')
out=args.output
out.mkdir(exist_ok=True,parents=True)
errors=[]
result={'passed':False}
server=None

def check(ok,name):
    if not ok:raise AssertionError(name)
    print(name,flush=True)
    result.setdefault('checks',[]).append(name)

def run(browser,url):
    p=browser.new_page(viewport={'width':1400,'height':900})
    p.add_init_script(path=root/'tests/warm.js')
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda e:errors.append(e.text[:200]) if e.type=='error' else None)
    requests=[]
    p.on('request',lambda r:requests.append(urlsplit(r.url).path))
    def wait(expr):
        p.wait_for_function(expr,timeout=9000)
    def ready():
        p.locator('#enter').wait_for(state='visible',timeout=90000)
        wait('warm.camera().length===3')
    def enter():
        p.locator('#enter').click()
        wait("document.pointerLockElement&&document.body.classList.contains('playing')")
    def bind(action,key):
        p.locator('[data-action="'+action+'"]').click()
        p.keyboard.press(key)
    p.add_init_script("localStorage.setItem('openpolyu.lang','zh-Hans')")
    p.goto(url)
    ready()
    check(not p.locator('#panel kbd').count(),'no permanent key overlay')
    p.locator('#help').click()
    p.screenshot(path=out/'keys.png')
    bind('KeyW','e')
    bind('Space','j')
    bind('AltLeft','q')
    bind('KeyH','k')
    p.keyboard.press('Escape')
    p.reload()
    ready()
    enter()
    wait("document.querySelector('#guide').innerText.includes('E')")
    p.wait_for_timeout(280)
    p.keyboard.down('w')
    p.wait_for_timeout(400)
    a=p.evaluate('warm.camera()')
    p.keyboard.up('w')
    check(abs(a[0]+39)<.02 and abs(a[2]-90)<.02,'old forward key unbound')
    p.keyboard.down('e')
    p.wait_for_timeout(500)
    p.keyboard.up('e')
    check(p.evaluate('warm.camera()[2]')<89 and 'J' in p.locator('#guide').inner_text(),'saved movement key and jump hint')
    p.keyboard.press('j')
    p.keyboard.press('j')
    wait("document.querySelector('#mode').textContent==='飞行'")
    check('J' in p.locator('#guide').inner_text(),'custom double jump triggers flight')
    p.keyboard.down('q')
    wait("!document.pointerLockElement&&document.body.classList.contains('free')")
    p.locator('#help').click()
    p.keyboard.up('q')
    check(p.locator('dialog').is_visible() and not p.evaluate('!!document.pointerLockElement'),'temporary cursor opens settings')
    p.keyboard.press('Escape')
    enter()
    p.keyboard.press('k')
    p.locator('dialog').wait_for(state='visible')
    p.locator('#resetKeys').click()
    check(p.locator('[data-action=KeyW]').inner_text()=='W','restore defaults')
    p.keyboard.press('Escape')
    p.evaluate("sessionStorage.setItem('campus-camera', JSON.stringify([-100,92,28,0,0,1]))")
    requests.clear()
    p.reload()
    ready()
    remaining='/reflections/9.cube'
    check(remaining not in requests,'distant reflection deferred')
    requests.clear()
    enter()
    print('before',p.evaluate('[warm.camera(),document.getElementById(\'mode\').textContent]'),flush=True)
    p.keyboard.down('Space')
    wait('warm.camera()[1]>=121.6')
    p.wait_for_timeout(350)
    print('after',p.evaluate('warm.camera()'),flush=True)
    p.keyboard.up('Space')
    check(abs(p.evaluate('warm.camera()[1]')-121.62)<.02,'flight ceiling')
    p.keyboard.down('Shift')
    p.wait_for_timeout(4000)
    p.keyboard.up('Shift')
    p.keyboard.down('Control')
    p.keyboard.down('w')
    p.wait_for_timeout(4450)
    p.keyboard.up('w')
    p.keyboard.up('Control')
    p.wait_for_timeout(1300)
    result['enRoute']=requests
    check(requests.count(remaining)==1 and all(s.startswith('/reflections/') and s.endswith('.cube') for s in requests),'only local reflection files stream')
    log=p.evaluate('warm.report()')
    result['stream']=log['activity']
    check(log['activity']['textureWrites'] and not log['activity']['compilations'] and not log['activity']['bufferUploads'] and not log['error'] and not log['lost'],'reflection uploaded without geometry or shader work')
    p.keyboard.press('Escape')
    p.locator('#enter').wait_for(state='visible')
    check(not errors,'no rendering or input errors')
    p.close()

try:
    if args.url:url=args.url
    else:
        server=subprocess.Popen([sys.executable,'tools/serve.py','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
        url=server.stdout.readline().strip()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
        run(browser,url)
        browser.close()
    result['passed']=True
finally:
    if server:
        server.terminate()
        server.wait()
    result['errors']=errors
    (out/'interaction.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
