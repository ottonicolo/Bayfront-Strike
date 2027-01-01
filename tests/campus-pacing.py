import argparse
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from player import bundle, check, local_site

instrumentation="""
for(const name of ['requestPointerLock','webkitRequestPointerLock','requestFullscreen','webkitRequestFullscreen']){
  Object.defineProperty(Element.prototype,name,{value:undefined})
}
window.open=()=>null
globalThis.AudioContext=globalThis.webkitAudioContext=undefined
window.glStats={progs:0,upload:0,bytes:0}
const proto=WebGL2RenderingContext.prototype
for(const key of ['createProgram','texImage2D','texSubImage2D','bufferData']){
  const fn=proto[key]
  proto[key]=function(...args){
    if(key==='createProgram')glStats.progs++
    else if(key==='bufferData')glStats.bytes+=args[1]?.byteLength||0
    else if(args.at(-1)?.width)glStats.upload+=args.at(-1).width*args.at(-1).height
    return fn.apply(this,args)
  }
}
"""

def metrics(rows, index):
    values=sorted(r[index] for r in rows)
    return dict(zip(('p50','p95','p99','max'),[round(values[int((len(values)-1)*q)],2) for q in (.5,.95,.99,1)]))

def measure(mode, args):
    code=Path(__file__).with_name('campus-route.js').read_text(encoding='utf-8')
    errors=[]
    flags=['--mute-audio','--disable-background-networking','--disable-extensions','--no-first-run',
           '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--enable-gpu']
    if sys.platform=='darwin':
        flags+=['--ignore-gpu-blocklist','--use-angle=metal','--in-process-gpu','--disable-gpu-compositing']
    with local_site(bundle(inspect=False,extra=code)) as url,sync_playwright() as play:
        browser=play.chromium.launch(headless=True,args=flags)
        try:
            page=browser.new_page(viewport={'width':1280,'height':720},device_scale_factor=1,service_workers='block')
            page.set_default_timeout(360000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda line:errors.append(line.text[:500]) if line.type=='error' else None)
            page.add_init_script(instrumentation)
            page.goto(url+'?mode=squad&lang=zh-Hans&quality=ultra&animal=red-panda',wait_until='domcontentloaded')
            page.wait_for_selector('body[data-loaded=true],body[data-state=error]',state='attached')
            check(page.evaluate("document.body.dataset.loaded==='true'"),str(errors))
            ready=page.evaluate('Math.round(performance.now())')
            recording=page.evaluate('mode=>runCampus(mode)',mode)
            check(not errors,str(errors))
        finally:
            browser.close()
    rows=recording.pop('rows')
    check(len(rows)>0 and recording['info']['actors']==200,'Incomplete match')
    if mode=='rain':
        sites,levels=(recording['info'][k] for k in ('places','levels'))
        check(len(rows)==20*sites+3*levels and recording['weather']=='rain','Incomplete rainy campus route')
    info=dict(mode=mode,ready_ms=ready,frames=len(rows),cpu_ms=metrics(rows,2),interval_ms=metrics(rows,3),
              programs=sum(r[4] for r in rows),uploaded_pixels=sum(r[8] for r in rows),over_33_4_ms=sum(r[3]>33.4 for r in rows),**recording)
    if mode=='flight':
        info['first_hud_ms']=round(rows[0][10],2)
    print(json.dumps(info),flush=True)
    if args.output:
        args.output.mkdir(exist_ok=True,parents=True)
        (args.output/(mode+'.json')).write_text(json.dumps({'metrics':info,'frames':rows}),encoding='utf-8')
    if args.strict:
        check(not info['basic'],'Use a hardware renderer for the upload check')
        check(not info['programs'] and not info['uploaded_pixels'],'Unexpected program or texture upload')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('modes',nargs='+',choices=('route','rain','flight'))
    parser.add_argument('--output',type=Path)
    parser.add_argument('--strict',action='store_true')
    args=parser.parse_args()
    for mode in args.modes:
        measure(mode,args)
