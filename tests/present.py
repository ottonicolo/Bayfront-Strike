from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import argparse,json,sys,hashlib,time
here=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('--url',default='http://127.0.0.1:47836/')
parser.add_argument('--output',type=Path,default=here.parent/'test-output'/'present.json')
parser.add_argument('--seconds',type=float,default=3)
parser.add_argument('--display',action='store_true')
parser.add_argument('--width',type=int,default=1440)
parser.add_argument('--height',type=int,default=900)
parser.add_argument('--dpr',type=float,default=2.)
args=parser.parse_args()
if urlsplit(args.url).hostname not in ['127.0.0.1','localhost','::1'] or urlsplit(args.url).scheme!='http':
    parser.error('Local HTTP preview only')
if not .9<=args.seconds<=60:parser.error('Invalid length')
flags=['--use-angle=metal'] if sys.platform=='darwin' else []
if not args.display:flags+=['--disable-frame-rate-limit','--disable-gpu-vsync']
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True,args=flags)
    page=browser.new_page(viewport={'width':args.width,'height':args.height},device_scale_factor=args.dpr)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
    page.on('response',lambda m:errors.append([m.status,m.url]) if m.status>=400 else None)
    start=time.monotonic()
    with page.expect_response(lambda r:urlsplit(r.url).path.endswith('/app.js')) as source:
        page.goto(args.url,wait_until='domcontentloaded')
    app=hashlib.sha256(source.value.body()).hexdigest()
    page.wait_for_selector('#enter',timeout=100000)
    ready=round(time.monotonic()-start,3)
    page.locator('#enter').click()
    page.wait_for_function('!!document.pointerLockElement')
    page.keyboard.press('F3')
    page.wait_for_timeout(1250)
    result={'version':app,'browser':browser.version,'uncapped':not args.display,'ready':ready,'viewport':[args.width,args.height,args.dpr],'stages':[]}
    requests=[]
    page.on('request',lambda r:requests.append(urlsplit(r.url).path))
    for stage in ['walk','fly','turn','aerial','return']:
        stats=page.evaluate((here/'present.js').read_text(),[stage,args.seconds])
        result['stages'].append(stats)
        print(stage,stats['fps'],stats['size'],stats['p95'],stats['p99'],stats['over16'],stats['max'],stats['heading'],flush=True)
    browser.close()
    result.update(errors=errors,requests=requests)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(result,ensure_ascii=False))
    if errors or requests:raise RuntimeError([errors,requests])
