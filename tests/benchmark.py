from picker import choose
import argparse
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from browser import AREAS, script, check, storage
from portable import MODES, campus_location, choose_veteran, land, launch_button, mode_select

def measure(page,duration):
    return page.evaluate("""async seconds=>{
      const canvas=document.getElementById('world')
      const gl=canvas.getContext('webgl2')
      const extension=gl.getExtension('WEBGL_debug_renderer_info')
      const renderer=gl.getParameter(extension?extension.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
      const active=()=>document.body.dataset.state==='playing'&&canvas.dataset.phase==='live'
      if(!active())throw Error('Tried to measure an inactive match')
      const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      const frames=[]
      let last=0,shots=0,start=0
      const first=requestedPrograms
      await next()
      start=last=performance.now()
      let old=Number(document.getElementById('ammo').textContent)
      while(last-start<seconds*1000){
        await next()
        if(!active())throw Error('Match ended during benchmark')
        const t=performance.now()
        if(t>last)frames.push(t-last)
        last=t
        const now=Number(document.getElementById('ammo').textContent)
        if(now<old)shots+=old-now
        old=now
      }
      frames.sort((a,b)=>a-b)
      const at=p=>+frames[Math.floor(frames.length*p)].toFixed(2)
      return {renderer,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],seconds:+((last-start)/1000).toFixed(2),
        frames:frames.length,fps:Math.round(1000*frames.length/(last-start)),medianMs:at(.5),p95Ms:at(.95),p99Ms:at(.99),
        over8ms:frames.filter(d=>d>1000/120).length,over16ms:frames.filter(d=>d>1000/60).length,shots,programs:requestedPrograms-first,gl:gl.getError()}
    }""",duration)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--url',default='http://127.0.0.1:47836/')
    parser.add_argument('--output',type=Path,default=Path('test-output/performance.json'))
    parser.add_argument('--width',type=int)
    parser.add_argument('--height',type=int)
    parser.add_argument('--quality',choices=['performance','auto','ultra'],default='ultra')
    parser.add_argument('--seconds',type=int,default=15)
    parser.add_argument('--flight-timeout',type=int,default=600)
    parser.add_argument('--vsync',action='store_true')
    parser.add_argument('--mode',choices=MODES,default='coop')
    parser.add_argument('--swiftshader',action='store_true')
    args=parser.parse_args()
    if args.width is None:args.width=960 if args.swiftshader else 1440
    if args.height is None:args.height=560 if args.swiftshader else 900
    if min(args.seconds,args.width,args.height,args.flight_timeout)<1:parser.error('Dimensions and durations must be positive')
    flags=['--mute-audio','--disable-background-networking']
    if not args.vsync:flags+=['--disable-frame-rate-limit','--disable-gpu-vsync']
    if args.swiftshader:flags.extend(['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    elif sys.platform=='darwin':flags.append('--use-angle=metal')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=flags)
        page=browser.new_page(viewport={'width':args.width,'height':args.height},device_scale_factor=1)
        page.set_default_timeout(180000)
        page.add_init_script(script())
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda e:errors.append(e.text[:260]) if e.type=='error' else None)
        page.goto(args.url,timeout=120000)
        page.locator('body[data-loaded=true]').wait_for(timeout=120000)
        page.locator('#settings').click()
        choose(page,'#quality',args.quality)
        page.keyboard.press('Escape')
        mode_select(page,args.mode)
        choose(page,'#level','normal')
        page.wait_for_function("!!document.body.dataset.cover")
        page.evaluate("document.fonts.ready")
        page.context.set_offline(True)
        report={'browser':'Chrome '+browser.version,'headless':True,'vsync':args.vsync,'quality':args.quality,
                'mode':args.mode,'swiftshader':args.swiftshader,'results':[]}
        campus=args.mode in ('royale','squad')
        for index in range(1 if campus else len(AREAS)):
            if index:page.locator('#following').click()
            name=page.locator('#arena').text_content()
            launch_button(page)
            choose_veteran(page,expected=index==0)
            page.locator('body[data-state=playing]').wait_for(state='attached')
            if campus:
                page.set_default_timeout(args.flight_timeout*1000)
                try:land(page)
                finally:page.set_default_timeout(180000)
            else:page.keyboard.press('Space')
            page.locator('#world[data-phase=live]').wait_for(state='attached')
            if campus:campus_location(page)
            else:check(page.locator('#place').text_content()==name,'Incorrect active area')
            page.wait_for_function("Number(document.getElementById('ammo').textContent)>0")
            page.wait_for_timeout(650)
            page.keyboard.down('w')
            page.mouse.down()
            try:
                result=measure(page,args.seconds)
            finally:
                page.keyboard.up('w')
                page.mouse.up()
            result['arena']=name
            print(json.dumps(result),flush=True)
            check(result['shots']>0,'No shots')
            check(result['gl']==0 and not errors,str(errors))
            report['results'].append(result)
            page.keyboard.press('Escape')
            page.locator('#leave').click()
            page.locator('body[data-state=menu]').wait_for(state='attached')
        storage(page)
        browser.close()
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':main()
