from picker import choose
from portable import INTRO, choose_veteran, flight, launch_button, launcher, mode_select
from streaming import LAYERS
from transfer import WEB_WATCH
import argparse
import json
from pathlib import Path
import sys
import time
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
engines=['chrome','msedge','chromium','webkit']
def check(value,description):
    if not value:raise AssertionError(description)

def script():
    return '('+WEB_WATCH+')();'+"""
    const cache=Object.getOwnPropertyDescriptor(window,'caches')
    if(cache?.configurable&&cache.get)Object.defineProperty(window,'caches',{get(){
      storageAudit().access.push('caches')
      return cache.get.call(window)
    }})
    window.requestedPrograms=0
    const proto=WebGL2RenderingContext.prototype
    const link=proto.linkProgram
    proto.linkProgram=function(...args){
      requestedPrograms++
      return link.apply(this,args)
    }
    """

AREAS=(('canopy','University Square'),('switchyard','Innovation Tower'),('highrise','Li Ka Shing Tower'))

def storage(page, initialized=True):
    expected=[[INTRO,'done']] if initialized else []
    audit=page.evaluate('storageAudit()')
    check(audit==dict(access=[],writes=expected,keys=[INTRO],intro='done'),'Web storage '+str(audit))

def run(driver,args,engine):
    launch={'headless':True}
    if engine=='webkit':
        browser=driver.webkit.launch(**launch)
    else:
        flags=['--mute-audio','--disable-background-networking']
        if args.swiftshader:flags.extend(['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        elif sys.platform=='darwin':flags.append('--use-angle=metal')
        if args.uncapped:flags+=['--disable-frame-rate-limit','--disable-gpu-vsync']
        if engine!='chromium':launch['channel']=engine
        browser=driver.chromium.launch(args=flags,**launch)
    output=args.output/engine
    output.mkdir(parents=True,exist_ok=True)
    report=dict(browser=engine,version=browser.version,errors=[],frames=[],modeChecks=0)
    viewport={'width':960,'height':560} if args.swiftshader else {'width':1440,'height':900}
    context=browser.new_context(viewport=viewport,device_scale_factor=.5 if args.swiftshader else 1,service_workers='block')
    context.add_init_script(script())
    if engine=='webkit':context.add_init_script("globalThis.AudioContext=globalThis.webkitAudioContext=undefined")
    page=context.new_page()
    page.set_default_timeout(180000 if args.swiftshader else 45000)
    errors=report['errors']
    requests=[]
    page.on('console',lambda e:errors.append(e.text[:220]) if e.type=='error' else None)
    page.on('pageerror',lambda e:errors.append(str(e)[:300]))
    page.on('request',lambda r:requests.append(r.url) if r.url.startswith('http') else None)
    page.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
    def snap(name):
        if args.photos:
            page.wait_for_timeout(80)
            page.screenshot(path=output/(name+'.png'))
    def state(s):page.locator('body[data-state="'+s+'"]').wait_for(state='attached')
    def click(s):page.locator('#'+s).click()
    def key(s):page.keyboard.press(s)
    def start(url):
        tick=time.monotonic()
        page.goto(url,wait_until='domcontentloaded',timeout=70000)
        page.locator('body[data-loaded=true]').wait_for(state='attached',timeout=180000)
        return round(time.monotonic()-tick,3)
    def text(s):return page.locator('#'+s).text_content()
    def visible(s):return page.locator('#'+s).is_visible()
    def pause():
        key('Escape')
        state('paused')
    try:
        report['launchSeconds']=start(args.url)
        layers=[urlsplit(url).path.rsplit('/',1)[-1] for url in requests if urlsplit(url).path.endswith('.bin')]
        launcher(page,False)
        check(sorted(layers)==LAYERS,
              'Expected one request per layer, got '+str(layers))
        check(page.title()=='PolyU Battleground','title')
        check(page.evaluate('document.documentElement.lang')=='en','initial language')
        check(not visible('continue') and visible('web') and not visible('career'),'web mode')
        check(text('arena')=='PolyU Main Campus' and visible('online'),'default campus')
        snap('lobby')
        for lang,words in [('zh-Hans','开始'),('zh-Hant','開始'),('en','Play')]:
            choose(page,'#language',lang)
            check(text('action')==words and page.evaluate('document.documentElement.lang')==lang,'language '+lang)
            snap('lobby-'+lang)
        click('settings')
        state('options')
        check(page.locator('#keys button').count()==19,'bindings')
        page.locator('[data-binding=KeyW]').click()
        key('ArrowUp')
        check(page.locator('[data-binding=KeyW]').text_content()=='↑','rebinding')
        click('reset')
        check(page.locator('[data-binding=KeyW]').text_content()=='W','reset')
        choose(page,'#quality','ultra')
        snap('keys')
        if args.swiftshader:choose(page,'#quality','auto')
        key('Escape')
        state('menu')
        page.wait_for_function("!!document.body.dataset.cover")
        page.evaluate("document.fonts.ready")
        check(page.evaluate('storageAudit()')==dict(access=[],writes=[],keys=[],intro=None),'Web settings persisted')
        count=len(requests)
        context.set_offline(True)
        mode_select(page,'campaign')
        for i,(area,arena) in enumerate(AREAS):
            if i:click('following')
            check(text('arena')==arena,'area switch')
            for j,mode in enumerate(('campaign','coop')):
                mode_select(page,mode)
                choose(page,'#level',['normal','easy','expert','friendly','hard'][(i*2+j)%5])
                launch_button(page)
                choose_veteran(page,expected=i+j==0)
                state('playing')
                check(page.locator('body').get_attribute('data-game-mode')==mode,'active mode')
                page.locator('#world[data-phase=prepare][data-area='+area+']').wait_for(state='attached')
                page.wait_for_function('v=>document.getElementById("place").textContent===v',arg=arena)
                if engine!='webkit' and i+j==0:
                    page.wait_for_function("document.pointerLockElement===document.getElementById('world')")
                    page.keyboard.down('Alt')
                    page.wait_for_function('!document.pointerLockElement')
                    page.keyboard.up('Alt')
                    page.wait_for_function("document.pointerLockElement===document.getElementById('world')")
                snap(area+'-'+mode)
                key('b')
                state('shop')
                weapon=(i+j)%3
                expected=['rifle','smg','marksman'][weapon]
                page.locator('[data-item="'+expected+'"]').click()
                shield=page.locator('[data-item="shield"]')
                balance=text('balance')
                shield.click()
                check(text('balance')!=balance,'shield transaction')
                shield.click()
                check(text('balance')==balance,'shield refund')
                snap('kit-'+area+'-'+mode)
                click('equip')
                state('playing')
                key('Space')
                page.locator('#world[data-phase=live]').wait_for(state='attached')
                initial=[24,32,10][weapon]
                page.wait_for_function('n=>Number(document.getElementById("ammo").textContent)===n',arg=initial)
                page.wait_for_timeout(360)
                before=page.evaluate('requestedPrograms')
                page.mouse.move(580,440)
                page.mouse.down()
                try:
                    page.wait_for_function('n=>Number(document.getElementById("ammo").textContent)<n',arg=initial)
                finally:page.mouse.up()
                key('r')
                page.wait_for_function("document.getElementById('hint').textContent==='Reloading'")
                key('2')
                page.wait_for_function("document.getElementById('gun').textContent==='Finch'")
                key('1')
                page.keyboard.down('Tab')
                page.locator('#board .lineup').wait_for()
                check(page.locator('#board .lineup .mine').count()==1,'missing local scoreboard row')
                check(page.locator('#board .lineup>div>div').count()==(5 if mode=='campaign' else 10),'opening roster')
                snap('board-'+area+'-'+mode)
                page.keyboard.up('Tab')
                check(not visible('board'),'scoreboard release')
                page.keyboard.down('w')
                key('Space')
                page.wait_for_timeout(240)
                page.keyboard.up('w')
                page.mouse.down(button='right')
                page.wait_for_timeout(290)
                snap('scope-'+area+'-'+mode)
                page.mouse.up(button='right')
                turns=page.evaluate("""async n=>{
                  const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
                  const dt=[]
                  let previous=await frame()
                  for(let i=0;i<n;i++){
                    document.getElementById('world').dispatchEvent(new MouseEvent('mousemove',{movementX:101,movementY:(i%16<8)?9:-9,bubbles:true}))
                    let now=await frame()
                    if(i>7&&now>previous)dt.push(now-previous)
                    previous=now
                  }
                  const gl=document.getElementById('world').getContext('webgl2')
                  const mean=dt.reduce((a,b)=>a+b,0)/dt.length
                  dt.sort((a,b)=>a-b)
                  return {ms:+mean.toFixed(3),fps:Math.round(1000/mean),p95:+dt[Math.floor(dt.length*.95)].toFixed(2),
                    buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],gl:gl.getError(),programs:requestedPrograms}
                }""",16 if args.swiftshader else 84)
                turns.update(arena=arena,mode=mode,addedPrograms=turns['programs']-before)
                report['frames'].append(turns)
                check(turns['gl']==0,'WebGL error')
                pause()
                snap('paused-'+area+'-'+mode)
                click('resume')
                state('playing')
                page.wait_for_timeout(100)
                pause()
                click('leave')
                state('menu')
                check(not visible('continue'),'web resume hidden')
                report['modeChecks']+=1
                print(engine,arena,mode,turns,flush=True)
        for mode in ('royale','squad'):
            mode_select(page,mode)
            launch_button(page)
            choose_veteran(page,expected=False)
            state('playing')
            flight(page,'plane')
            check(page.get_attribute('body','data-game-mode')==mode,'active mode '+mode)
            page.locator('#blue:text-is("100")').wait_for(state='attached')
            squad=mode=='squad'
            page.locator('#squadmates').wait_for(state='visible' if squad else 'hidden')
            check(page.locator('#squadmates>div').count()==(3 if squad else 0),'squad display '+mode)
            key('m')
            state('tactical')
            page.locator('#atlas').wait_for()
            click('atlasPlus')
            snap('map-'+mode)
            key('m')
            state('playing')
            pause()
            click('leave')
            state('menu')
            report['modeChecks']+=1
        check(count==len(requests),'asset streamed after ready '+str(requests[count:]))
        storage(page)
        context.set_offline(False)
        choose(page,'#language','zh-Hans')
        page.reload(wait_until='domcontentloaded')
        page.locator('body[data-loaded=true]').wait_for(state='attached',timeout=180000)
        check(page.evaluate('document.documentElement.lang')=='en' and text('arena')=='PolyU Main Campus' and page.locator('body').get_attribute('data-menu-mode')=='royale','web state carried across reload')
        storage(page,False)
        check(not errors,errors)
    except BaseException:
        page.screenshot(path=output/'failure.png')
        print('State',page.evaluate('[document.body.dataset.state,document.body.innerText.slice(0,520),storageAudit()]'))
        raise
    finally:
        browser.close()
        (output/'browser.json').write_text(json.dumps(report,indent=2))
    return report

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--url',default='http://127.0.0.1:47836/')
    ap.add_argument('--output',type=Path,default=root/'test-output')
    ap.add_argument('--browsers',nargs='+',choices=engines,default=['chrome'])
    ap.add_argument('--photos',action='store_true')
    ap.add_argument('--uncapped',action='store_true')
    ap.add_argument('--swiftshader',action='store_true')
    opts=ap.parse_args()
    with sync_playwright() as pw:
        for name in opts.browsers:run(pw,opts,name)
