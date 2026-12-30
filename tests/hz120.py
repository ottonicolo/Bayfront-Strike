from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import argparse
import hashlib
import json
import re

here=Path(__file__).resolve().parent
ap=argparse.ArgumentParser(description='Headless 120 Hz rendering regression, with serial and two-frame GPU completion checks.')
ap.add_argument('--url',default='http://127.0.0.1:47836/')
ap.add_argument('--output','--out',dest='output',type=Path,default=here.parent/'test-output')
ap.add_argument('--seconds',type=float,default=2.0,help='Simulated seconds in each of three stages')
ap.add_argument('--method',choices=['read','fence','pipeline','all','both'],default='read')
ap.add_argument('--ratio',type=float,default=2)
ap.add_argument('--width',type=int,default=1440)
ap.add_argument('--height',type=int,default=900)
ap.add_argument('--tag',default='hz120')
args=ap.parse_args()
url=urlparse(args.url)
if url.scheme not in ('http','https') or url.hostname not in ('127.0.0.1','localhost','::1'):
    ap.error('Serve the local project on a loopback URL')
if not re.fullmatch(r'[a-zA-Z0-9_-]+',args.tag):
    ap.error('Use a plain filename stem for --tag')
if not .5<=args.seconds<=60 or not 0<args.ratio<=4 or min(args.width,args.height)<100:
    ap.error('Invalid duration or viewport')
args.output.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    for method in (['pipeline','read','fence'] if args.method=='all' else ['read','fence'] if args.method=='both' else [args.method]):
        browser=p.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'])
        try:
            page=browser.new_page(viewport={'width':args.width,'height':args.height},device_scale_factor=args.ratio)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('response',lambda r:errors.append([r.status,urlparse(r.url).path]) if r.status>=400 else None)
            page.on('console',lambda m:errors.append(m.text[:220]) if m.type=='error' else None)
            page.add_init_script(path=here/'hz120.js')
            with page.expect_response(lambda r:urlparse(r.url).path.endswith('/app.js')) as script:
                page.add_init_script("localStorage.setItem('openpolyu.lang','zh-Hans')")
                page.goto(args.url,timeout=40000)
            version=hashlib.sha256(script.value.body()).hexdigest()
            page.wait_for_selector('#enter',timeout=90000)
            page.wait_for_timeout(1300)
            page.locator('#enter').click()
            page.wait_for_function('!!document.pointerLockElement')
            page.wait_for_timeout(620)
            stats=page.evaluate('config=>start120(config)',{'method':method,'seconds':args.seconds})
            stats.update(browser=browser.version,version=version,errors=errors)
            print(method,version[:12],stats['gpu'],stats['initial'],errors,flush=True)
            for stage in stats['stages']:print(json.dumps(stage['summary'],ensure_ascii=False),flush=True)
            (args.output/f'{args.tag}-{method}.json').write_text(json.dumps(stats,ensure_ascii=False))
            if errors:raise RuntimeError('Browser reported errors')
        finally:
            browser.close()
