import argparse
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from browser import script,check

def measure(page,duration):
    return page.evaluate("""async seconds=>{
      const gl=document.getElementById('world').getContext('webgl2')
      const next=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      const frames=[]
      let last=0,shots=0,start=0
      const first=requestedPrograms
      await next()
      start=last=performance.now()
      let old=Number(document.getElementById('ammo').textContent)
      while(last-start<seconds*1000){
        await next()
        const t=performance.now()
        if(t>last)frames.push(t-last)
        last=t
        const now=Number(document.getElementById('ammo').textContent)
        if(now<old)shots+=old-now
        old=now
      }
      frames.sort((a,b)=>a-b)
      const at=p=>+frames[Math.floor(frames.length*p)].toFixed(2)
      return {buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],seconds:+((last-start)/1000).toFixed(2),
        frames:frames.length,fps:Math.round(1000*frames.length/(last-start)),medianMs:at(.5),p95Ms:at(.95),p99Ms:at(.99),
        over16ms:frames.filter(d=>d>1000/60).length,shots,programs:requestedPrograms-first,gl:gl.getError()}
    }""",duration)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--url',default='http://127.0.0.1:47836/')
    parser.add_argument('--output',type=Path,default=Path('test-output/performance.json'))
    parser.add_argument('--width',type=int,default=1440)
    parser.add_argument('--height',type=int,default=900)
    parser.add_argument('--quality',choices=['performance','auto','ultra'],default='ultra')
    parser.add_argument('--seconds',type=int,default=15)
    parser.add_argument('--vsync',action='store_true')
    args=parser.parse_args()
    flags=['--mute-audio','--disable-background-networking']
    if not args.vsync:flags+=['--disable-frame-rate-limit','--disable-gpu-vsync']
    if sys.platform=='darwin':flags.append('--use-angle=metal')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True,args=flags)
        page=browser.new_page(viewport={'width':args.width,'height':args.height},device_scale_factor=1)
        page.add_init_script(script())
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda e:errors.append(e.text[:260]) if e.type=='error' else None)
        page.goto(args.url,timeout=120000)
        page.locator('body[data-loaded=true]').wait_for(timeout=120000)
        page.locator('#settings').click()
        page.select_option('#quality',args.quality)
        page.keyboard.press('Escape')
        page.locator('[data-mode=clash]').click()
        page.select_option('#level','normal')
        page.context.set_offline(True)
        report={'browser':'Chrome '+browser.version,'headless':True,'vsync':args.vsync,'quality':args.quality,'results':[]}
        for index in range(3):
            if index:page.locator('#following').click()
            name=page.locator('#arena').text_content()
            page.locator('#play').click()
            page.locator('body[data-state=playing]').wait_for()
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
        check(not page.evaluate('gameStorage'),'Unexpected web storage')
        browser.close()
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':main()
