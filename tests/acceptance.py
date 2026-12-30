import argparse,json,math,os,platform,statistics,subprocess,sys,time
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('report',nargs='?',type=Path,default=root/'test-output')
parser.add_argument('--url')
parser.add_argument('--only',choices=['desktop','mobile','recovery'])
parser.add_argument('--seconds',type=float,default=4.)
args=parser.parse_args()
if args.url and (urlsplit(args.url).hostname not in ('127.0.0.1','localhost','::1') or urlsplit(args.url).scheme!='http'):
    parser.error('Loopback HTTP server required')
if not .5<=args.seconds<=60:parser.error('Sample duration must be between 0.5 and 60 seconds')
report=args.report.resolve()
report.mkdir(exist_ok=True,parents=True)
results={'platform':platform.system(),'cases':[],'warm':{},'passed':False}

def check(test,name):
    if not test:raise AssertionError(name)
    results['cases'].append(name)

def stage(page,name):
    page.evaluate('name=>warm.stage(name)',name)

def camera(page):
    return page.evaluate('warm.camera()')

def heading(page):
    return page.locator('#heading').text_content().strip()

def mode(page,label):
    page.wait_for_function("val=>document.querySelector('#mode').textContent===val",arg=label,timeout=9000)

def stable(page,frames=3):
    page.evaluate('n=>new Promise(done=>{const step=()=>--n?requestAnimationFrame(step):done();requestAnimationFrame(step)})',frames)

def watch(browser,label,mobile=False):
    options={'viewport':{'width':393,'height':852} if mobile else {'width':1440,'height':900},'device_scale_factor':2,'has_touch':mobile,'is_mobile':mobile}
    page=browser.new_page(**options)
    page.add_init_script(path=root/'tests/warm.js')
    if label=='recovery':
        page.add_init_script('''(()=>{
          const proto=WebGL2RenderingContext.prototype
          window.cubeSizes=[]
          for(const fn of ['texStorage2D','texImage2D']){
            const original=proto[fn]
            proto[fn]=function(...args){
              if(args[0]===this.TEXTURE_CUBE_MAP||args[0]===this.TEXTURE_CUBE_MAP_POSITIVE_X&&args[1]===0)cubeSizes.push(args[3])
              return Reflect.apply(original,this,args)
            }
          }
        })()''')
    log=dict(errors=[],requests=[],armed=False)
    page.on('pageerror',lambda e:log['errors'].append(str(e)[:340]))
    page.on('response',lambda r:log['errors'].append([r.status,urlsplit(r.url).path]) if r.status>=400 else None)
    page.on('request',lambda r:log['requests'].append(urlsplit(r.url).path) if log['armed'] and r.url.startswith(('http:','https:')) else None)
    page.on('requestfailed',lambda r:log['errors'].append([r.failure,urlsplit(r.url).path]) if r.url.startswith(('http:','https:')) else None)
    page.on('console',lambda m:log['errors'].append(m.text[:500]) if m.type=='error' else None)
    start=time.monotonic()
    page.add_init_script("localStorage.setItem('openpolyu.lang','zh-Hans')")
    page.goto(url,wait_until='domcontentloaded')
    ready(page,log)
    elapsed=round(time.monotonic()-start,2)
    results[label+'_ready_s']=elapsed
    if label=='desktop':
        results['ready_s']=elapsed
        results['graphics']=page.evaluate("""()=>{
           const c=document.querySelector('#world canvas'),gl=c.getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info')
           return {width:c.width,height:c.height,gpu:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'unknown'}
        }""")
    print(label,'ready',elapsed,'s',flush=True)
    return page,log

def ready(page,log):
    page.locator('#enter:visible, #retry:visible').first.wait_for(state='visible',timeout=120000)
    if not page.locator('#enter').is_visible():raise AssertionError('Startup failure: '+str(log['errors'][:3]))
    log['armed']=True
    page.wait_for_function('warm.report().readyAt!==null')
    stable(page)
    check(len(camera(page))==3,'observable camera uniforms')

def verify_warm(page,log,label):
    stable(page)
    r=page.evaluate('warm.report()')
    r.update(requests=list(log['requests']),errors=list(log['errors']))
    results['warm'][label]=r
    print(label,r['activity'],'requests',len(r['requests']),'clock updates',r['clock']['updates'],'errors',r['errors'][:2],flush=True)
    check(r['readyAt']>0 and r['enterAt']>=r['readyAt'],label+' instrumented before entry')
    start=r['totals']['loading']
    check(start['compileShader']>0 and start['linkProgram']>0 and start['bufferData']>0 and start['texStorage2D']>0,label+' warmup observed')
    check(not r['errors'] and not r['lost'] and not r['error'],label+' WebGL and page health')
    check(not r['late'] and not r['requests'],label+' no HTTP requests after ready')
    check(not r['activity']['textureWrites'],label+' no 2D or 3D texture writes after ready')
    check(not r['activity']['allocations'],label+' no GPU storage allocation after ready')
    check(not r['activity']['compilations'],label+' no shader compilation or first program use after ready')
    check(not r['activity']['bufferUploads'] and not r['unexpected'],label+' no new buffer uploads after ready')
    return r

def mode_copy(page,name):
    return page.locator('#'+name).text_content().strip()

def metric(page,label):
    stage(page,label)
    sample=page.evaluate("""ms=>new Promise(done=>{
      let last=0,d=[],elapsed=0
      function f(t){
        if(last){d.push(t-last);elapsed+=t-last}
        last=t
        if(elapsed>=ms)done(d)
        else requestAnimationFrame(f)
      }
      requestAnimationFrame(f)
    })""",round(args.seconds*1000))
    fps=1000*len(sample)/sum(sample)
    ms95=sorted(sample)[math.ceil(.95*len(sample))-1]
    data={'frames':len(sample),'fps':round(fps,2),'median_ms':round(statistics.median(sample),2),'p95_ms':round(ms95,2),'max_ms':round(max(sample),2),'over_50_ms':sum(t>50 for t in sample)}
    results[label]=data
    print(label,data,flush=True)
    if os.environ.get('PERF_GATE')=='1':check(fps>=55 and ms95<25,label+' frame budget')

def fps_counter(page):
    fps=page.locator('#fps')
    check(fps.is_hidden(),'FPS hidden by default')
    page.keyboard.press('F3')
    fps.wait_for(state='visible',timeout=5000)
    page.wait_for_function("()=>/^[1-9][0-9]* FPS$/.test(document.querySelector('#fps').textContent)",timeout=5000)
    check(fps.is_visible(),'F3 shows frame rate')
    page.keyboard.press('F3')
    check(fps.is_hidden(),'F3 hides frame rate')

def escape_to_menu(page,label):
    page.keyboard.press('Escape')
    page.wait_for_function('!document.pointerLockElement',timeout=3000)
    page.locator('#enter').wait_for(state='visible',timeout=3000)
    check(page.locator('#hud').is_hidden(),label+' Escape pauses')
    check(mode_copy(page,'enter')=='继续',label+' resume copy')

def mouse_look(page):
    stage(page,'mouse look')
    canvas=page.locator('#world canvas')
    def hidden():
        return canvas.evaluate("el=>getComputedStyle(el).cursor==='none'")
    def move(x,label):
        before=heading(page)
        page.mouse.move(x,419,steps=7)
        stable(page)
        check(heading(page)!=before,label)
    page.mouse.click(560,419)
    page.wait_for_function('!!document.pointerLockElement',timeout=3000)
    check(hidden(),'canvas click locks and hides the cursor')
    move(850,'unpressed mouse turns while locked')
    page.keyboard.down('AltLeft')
    page.wait_for_function("!document.pointerLockElement && document.body.classList.contains('free')")
    check(not hidden(),'temporary release shows cursor')
    canvas.evaluate("""el=>{
        window.attempts=0
        el.requestPointerLock=()=>{
            attempts++
            return Promise.reject(new DOMException('Denied','NotAllowedError'))
        }
    }""")
    try:
        page.keyboard.up('AltLeft')
        stable(page)
        check(hidden() and page.evaluate('attempts===1 && !document.pointerLockElement'),'denied relock restores mouse look')
        page.mouse.click(650,419)
        check(hidden() and page.evaluate('attempts===2'),'click retries a denied relock')
        move(950,'denied relock still turns without a button')
        escape_to_menu(page,'unlocked')
        before=heading(page)
        page.mouse.move(520,419,steps=4)
        stable(page)
        check(not hidden() and heading(page)==before,'paused mouse is visible and does not turn')
        page.mouse.click(520,419)
        check(hidden() and page.evaluate('attempts===3 && !document.pointerLockElement'),'canvas resumes with lock denied')
        move(760,'free movement turns after Escape and click')
    finally:
        canvas.evaluate('el=>{delete el.requestPointerLock}')
    page.mouse.click(760,419)
    page.wait_for_function('!!document.pointerLockElement',timeout=3000)
    check(hidden(),'click recovers native locking after denial')
    page.evaluate('document.exitPointerLock()')
    page.locator('#enter').wait_for(state='visible',timeout=3000)
    check(not hidden(),'browser unlock returns the cursor')
    canvas.evaluate('el=>{el.requestPointerLock=undefined}')
    try:
        page.locator('#enter').click()
        check(hidden(),'missing pointer lock hides cursor')
        move(450,'missing pointer lock supports unpressed movement')
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        check(not hidden() and page.locator('#enter').is_visible(),'focus loss releases mouse look')
    finally:
        canvas.evaluate('el=>{delete el.requestPointerLock}')

def enter(page):
    page.locator('#enter').click()
    page.wait_for_function('!!document.pointerLockElement',timeout=5000)
    page.locator('#hud').wait_for(state='visible')
    stable(page)

def turn(page):
    stage(page,'full turn')
    sectors=page.evaluate("""async()=>{
      const values=new Set()
      for(let i=0;i<36;i++){
        dispatchEvent(new MouseEvent('mousemove',{movementX:79,movementY:0,bubbles:true}))
        await new Promise(requestAnimationFrame)
        values.add(document.querySelector('#heading').textContent)
      }
      return values.size
    }""")
    check(sectors>=32,'locked full turn traverses visible sectors')

def desktop(browser):
    page,log=watch(browser,'desktop')
    check(mode_copy(page,'enter')=='进入','entry copy')
    page.screenshot(path=report/'desktop.png',scale='device')
    enter(page)
    mode(page,'步行')
    home=camera(page)
    initial_heading=heading(page)
    check(page.locator('#guide').is_visible(),'contextual entry controls')
    page.keyboard.down('AltLeft')
    page.wait_for_function("!document.pointerLockElement && document.body.classList.contains('free')",timeout=3000)
    check(page.locator('#help').is_visible() and page.locator('#enter').is_hidden(),'Alt temporarily unlocks the cursor')
    page.keyboard.up('AltLeft')
    page.wait_for_function("!document.body.classList.contains('free')",timeout=3000)
    stable(page)
    if not page.evaluate('!!document.pointerLockElement'):
        page.locator('#world canvas').click(position={'x':450,'y':390})
    page.wait_for_function("document.pointerLockElement&&!document.body.classList.contains('free')",timeout=3000)
    check(math.dist(home,camera(page))<.05,'Alt returns without moving the player')
    fps_counter(page)
    stage(page,'jump')
    page.keyboard.press('Space')
    mode(page,'腾空')
    page.wait_for_function('y=>warm.camera()[1]>y+.25',arg=home[1],timeout=2000)
    mode(page,'步行')
    check(abs(camera(page)[1]-home[1])<.12,'single jump and landing')
    page.keyboard.down('w')
    metric(page,'walk')
    page.keyboard.up('w')
    after_walk=camera(page)
    check(math.dist(home,after_walk)>1.1,'W moves the actual camera')
    page.keyboard.press('Space')
    page.keyboard.down('Space')
    mode(page,'飞行')
    metric(page,'fly')
    page.keyboard.up('Space')
    high=camera(page)
    check(high[1]>after_walk[1]+1.4,'double Space enters flight and holds ascent')
    page.evaluate("dispatchEvent(new MouseEvent('mousemove',{movementX:-90,movementY:426,bubbles:true}))")
    stable(page)
    page.screenshot(path=report/'flight.png',scale='device')
    turn(page)
    page.keyboard.down('Shift')
    page.wait_for_timeout(430)
    page.keyboard.up('Shift')
    check(camera(page)[1]<high[1]-.75,'Shift descends')
    page.keyboard.press('Space')
    page.keyboard.press('Space')
    metric(page,'land')
    mode(page,'步行')
    check(True,'flight on and off')
    stage(page,'overview')
    ground=camera(page)
    page.keyboard.press('m')
    mode(page,'俯瞰')
    stable(page)
    aerial=camera(page)
    check(aerial[1]>150 and math.dist(home,aerial)>210,'M campus overview')
    page.screenshot(path=report/'overview.png',scale='device')
    turn(page)
    page.keyboard.press('m')
    mode(page,'步行')
    stable(page)
    check(math.dist(camera(page),ground)<.1,'M returns to player')
    stage(page,'reset')
    page.keyboard.press('r')
    stable(page)
    mode(page,'步行')
    check(math.dist(camera(page),home)<.2 and heading(page)==initial_heading,'R restores home and heading')
    escape_to_menu(page,'locked')
    enter(page)
    mode(page,'步行')
    escape_to_menu(page,'resumed')
    mouse_look(page)
    page.locator('#help').click()
    check(page.locator('#instructions').is_visible(),'guide')
    page.keyboard.press('Escape')
    page.locator('#info').click()
    check(page.locator('#credits').is_visible(),'attribution')
    page.keyboard.press('Escape')
    stage(page,'desktop resize')
    page.set_viewport_size({'width':320,'height':425})
    stable(page)
    check(page.evaluate("document.getElementById('panel').getBoundingClientRect().bottom<=document.querySelector('footer').getBoundingClientRect().top"),'narrow desktop')
    results['desktop_path']={'home':home,'walk':after_walk,'flight':high,'overview':aerial}
    verify_warm(page,log,'desktop')
    page.close()

def touch_drag(page,selector,x0,y0,dx,dy,hold):
    bounds=page.locator(selector).bounding_box()
    x=bounds['x']+bounds['width']*x0
    y=bounds['y']+bounds['height']*y0
    cdp=page.context.new_cdp_session(page)
    def send(kind,i):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if kind=='touchEnd' else [{'x':x+i*dx/6,'y':y+i*dy/6,'id':9}]})
    try:
        send('touchStart',0)
        for i in range(1,7):send('touchMove',i)
        page.wait_for_timeout(hold)
        send('touchEnd',6)
    finally:
        cdp.detach()
    stable(page)

def mobile(browser):
    page,log=watch(browser,'mobile',True)
    page.screenshot(path=report/'mobile.png')
    page.locator('#enter').tap()
    mode(page,'步行')
    home=camera(page)
    stage(page,'joystick')
    touch_drag(page,'#stick',.5,.5,0,-33,650)
    walked=camera(page)
    check(math.dist(walked,home)>1.1,'touch joystick moves the actual camera')
    original=heading(page)
    stage(page,'touch swipe')
    touch_drag(page,'#world canvas',.8,.41,-184,46,80)
    check(heading(page)!=original,'touch swipe changes heading')
    stage(page,'touch jump')
    page.locator('#up').tap()
    mode(page,'腾空')
    mode(page,'步行')
    page.locator('#up').tap()
    page.locator('#up').tap()
    mode(page,'飞行')
    touch_drag(page,'#up',.5,.5,0,1,450)
    raised=camera(page)
    touch_drag(page,'#down',.5,.5,0,1,430)
    check(raised[1]>walked[1]+1 and camera(page)[1]<raised[1]-.8,'touch flight ascends and descends')
    page.locator('#pause').tap()
    check(page.locator('#enter').is_visible(),'touch flight and pause')
    page.locator('#enter').tap()
    mode(page,'飞行')
    page.locator('#up').tap()
    page.locator('#up').tap()
    mode(page,'步行')
    page.locator('#pause').tap()
    stage(page,'touch overview')
    page.locator('#overview').tap()
    mode(page,'俯瞰')
    check(camera(page)[1]>150,'touch overview')
    page.locator('#home').tap()
    stable(page)
    check(math.dist(camera(page),home)<.25,'touch home')
    page.locator('#enter').tap()
    mode(page,'步行')
    page.locator('#pause').tap()
    stage(page,'touch resize')
    for w,h in [(568,320),(320,568),(844,390)]:
        page.set_viewport_size({'width':w,'height':h})
        stable(page)
        check(page.evaluate("""()=>['enter','home','info','help','overview'].every(id=>{const el=document.getElementById(id),r=el.getBoundingClientRect();return r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})"""),f'layout {w}x{h}')
    results['touch_path']={'home':home,'walk':walked,'flight':raised}
    verify_warm(page,log,'mobile')
    page.close()

def recovery(browser):
    page,log=watch(browser,'recovery')
    enter(page)
    page.keyboard.press('Space')
    page.keyboard.down('Space')
    mode(page,'飞行')
    page.wait_for_timeout(1450)
    page.keyboard.up('Space')
    page.keyboard.down('Shift')
    page.keyboard.down('w')
    page.wait_for_timeout(650)
    page.keyboard.up('Shift')
    page.keyboard.up('w')
    page.wait_for_timeout(520)
    verify_warm(page,log,'before_loss')
    for index in [1,2]:
        log['armed']=False
        before=camera(page)
        direction=heading(page)
        page.evaluate("""()=>{
          const gl=document.querySelector('#world canvas').getContext('webgl2')
          window.lossExtension=gl.getExtension('WEBGL_lose_context')
          lossExtension.loseContext()
        }""")
        page.wait_for_function("!!sessionStorage.getItem('campus-camera')&&document.querySelector('#panel').hidden",timeout=6000)
        saved=page.evaluate("JSON.parse(sessionStorage.getItem('campus-camera'))")
        check(saved[-1]==1 and abs(saved[0]-before[0])<.25,'saved camera on loss '+str(index))
        page.wait_for_timeout(540)
        with page.expect_navigation(wait_until='domcontentloaded',timeout=60000):
            page.evaluate('lossExtension.restoreContext()')
        log['requests'].clear()
        ready(page,log)
        check(not page.evaluate("sessionStorage.getItem('campus-camera')"),'recovery consumes snapshot '+str(index))
        enter(page)
        mode(page,'飞行')
        check(math.dist(camera(page),before)<.4 and heading(page)==direction,'recovery restores position and heading '+str(index))
        turn(page)
        current=verify_warm(page,log,'restored_'+str(index))
        sizes=page.evaluate('cubeSizes')
        current['reflectionSizes']=sizes
        check(384 in sizes and max(sizes)==384 and 256 in sizes,'compact reflections after recovery '+str(index))
        check(page.evaluate("JSON.parse(sessionStorage.getItem('campus-loss')).count")>=index,'loss count '+str(index))
    page.close()

server=None
with (report/'http.log').open('w') as output:
    try:
        url=args.url
        if not url:
            server=subprocess.Popen([sys.executable,'tools/serve.py','0'],cwd=root,stdout=subprocess.PIPE,stderr=output,text=True)
            url=server.stdout.readline().strip()
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
            try:
                results['chrome']=browser.version
                for run in [desktop,mobile,recovery]:
                    if args.only and args.only!=run.__name__:continue
                    run(browser)
            finally:browser.close()
        results['passed']=True
    finally:
        if server:
            server.terminate()
            server.wait(timeout=10)
        (report/'results.json').write_text(json.dumps(results,indent=2,ensure_ascii=False))
        print(len(results['cases']),'checks, passed',results['passed'],flush=True)
