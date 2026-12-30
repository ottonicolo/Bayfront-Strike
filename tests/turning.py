from playwright.sync_api import sync_playwright
from pathlib import Path
import argparse,hashlib,json,sys
from urllib.parse import urlsplit

parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:47836/')
parser.add_argument('--browser',choices=['chrome','msedge'],default='chrome')
parser.add_argument('--output',type=Path,default=Path('test-output/turning.json'))
args=parser.parse_args()
if urlsplit(args.url).hostname!='127.0.0.1' or urlsplit(args.url).scheme!='http':parser.error('Local server required')
out={'browser':args.browser,'errors':[],'checks':[]}
def check(ok,label):
    if not ok:raise AssertionError(label)
    print(label,flush=True)
    out['checks'].append(label)

def open_page(browser,native=False):
    p=browser.new_page(viewport={'width':1220,'height':800})
    p.on('pageerror',lambda e:out['errors'].append(str(e)))
    if native:
        p.add_init_script("window.messages=[];window.webkit={messageHandlers:{campus:{postMessage:m=>messages.push(m)}}}")
    p.add_init_script("""
    window.events=[]
    const proto=WebGL2RenderingContext.prototype
    const loc=proto.getUniformLocation,matrix=proto.uniformMatrix4fv,views=new WeakSet()
    proto.getUniformLocation=function(program,name){
        const value=loc.call(this,program,name)
        if(value&&name==='viewMatrix')views.add(value)
        return value
    }
    proto.uniformMatrix4fv=function(...args){
        if(views.has(args[0]))window.tilt=args[2][6]
        return matrix.apply(this,args)
    }
    for(const k of ['keydown','keyup'])window.addEventListener(k,e=>{
        if(e.code==='Space')events.push(e)
    },true)
    """)
    with p.expect_response(lambda r:r.url.endswith('/app.js')) as response:
        p.add_init_script("localStorage.setItem('openpolyu.lang','zh-Hans')")
        p.goto(args.url)
    out['version']=hashlib.sha256(response.value.body()).hexdigest()
    p.locator('#enter').wait_for(timeout=90000)
    return p

def measure(p,ms,dx=0):
    return p.evaluate("""async ([ms,dx])=>{
        const heading=()=>Number(document.querySelector('#heading').textContent.match(/[0-9]+/)[0])
        const t=performance.now()
        let last=heading(),sum=0
        while(performance.now()-t<ms){
            if(dx)window.campusInput(dx,0)
            await new Promise(requestAnimationFrame)
            const now=heading()
            sum+=(now-last+540)%360-180
            last=now
        }
        return sum
    }""",[ms,dx])

def web(browser):
    p=open_page(browser)
    p.locator('canvas').evaluate("el=>el.requestPointerLock=()=>Promise.reject(new Error('disabled'))")
    p.mouse.click(550,400)
    p.mouse.move(1219,400,steps=10)
    p.wait_for_timeout(100)
    p.keyboard.press('Space')
    p.keyboard.down('Space')
    for _ in range(32):p.keyboard.down('Space')
    out['right']=measure(p,5300)
    p.keyboard.up('Space')
    check(out['right']>720,'Right edge completes two full turns')
    check(p.locator('#mode').inner_text()=='飞行' and p.evaluate('scrollY===0'),'Holding space stays in flight without scrolling')
    out['keys']=p.evaluate('[events.length,events.filter(e=>e.repeat).length,events.filter(e=>e.defaultPrevented).length]')
    check(p.evaluate('events.length===36&&events.filter(e=>e.repeat).length===32&&events.every(e=>e.defaultPrevented)'),'Space down, repeats and release are consumed')
    p.mouse.move(1213,400)
    p.wait_for_timeout(120)
    check(measure(p,300)==0,'Reverse movement stops turning')
    p.mouse.move(0,400,steps=12)
    p.wait_for_timeout(80)
    out['left']=measure(p,2750)
    check(out['left']< -360,'Left edge completes a full turn')
    p.keyboard.down('AltLeft')
    check(measure(p,200)==0,'Temporary release stops turning')
    p.keyboard.up('AltLeft')
    check(measure(p,200)==0,'Releasing Alt clears previous edge speed')
    p.mouse.move(610,400,steps=10)
    p.mouse.move(610,715,steps=10)
    p.wait_for_timeout(80)
    start=p.evaluate('window.tilt')
    p.wait_for_timeout(440)
    check(p.evaluate('window.tilt')>start+.12,'Looking down continues 85 pixels above the bottom edge')
    p.mouse.move(610,695)
    p.wait_for_timeout(80)
    end=p.evaluate('window.tilt')
    p.wait_for_timeout(250)
    check(abs(p.evaluate('window.tilt')-end)<.001,'Moving up immediately stops the downward tilt')
    p.mouse.move(1219,410,steps=8)
    p.keyboard.press('Escape')
    check(measure(p,230)==0 and p.locator('#enter').is_visible(),'Escape stops turning')
    p.close()

def bridge(browser):
    p=open_page(browser,True)
    p.mouse.click(505,390)
    check(p.evaluate("messages.join()==='play'&&!document.pointerLockElement"),'Native capture requested once')
    p.evaluate("campusSpace(true);campusSpace(false);campusSpace(true)")
    out['relative']=measure(p,1400,170)
    p.evaluate('campusSpace(false)')
    check(out['relative']>720 and p.locator('#mode').inner_text()=='飞行','Relative input turns while space is held')
    p.keyboard.down('AltLeft')
    check(measure(p,280,88)==0,'Native temporary release ignores input')
    p.keyboard.up('AltLeft')
    p.evaluate("campusPause()")
    check(p.evaluate("messages.join()==='play,release,play,release'") and p.locator('#enter').is_visible(),'Native capture restored and released on pause')
    p.close()

with sync_playwright() as pw:
    b=pw.chromium.launch(channel=args.browser,headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
    try:
        web(b)
        bridge(b)
        check(not out['errors'],'No page errors')
        out['passed']=True
    finally:
        b.close()
        args.output.parent.mkdir(exist_ok=True,parents=True)
        args.output.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
