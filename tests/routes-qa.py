from pathlib import Path
from playwright.sync_api import sync_playwright
import json,subprocess,sys,tempfile

root=Path(__file__).resolve().parents[1]
project=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root
with tempfile.TemporaryDirectory(prefix='polyu-battleground-routes-') as directory:
    bundle=Path(directory)/'test.js'
    subprocess.run(['node_modules/.bin/esbuild','tests/routes-browser.js','--bundle','--format=esm','--log-level=error','--outfile='+str(bundle)],cwd=project,check=True)
    server=subprocess.Popen([sys.executable,'tools/serve.py','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
    try:
        url=server.stdout.readline().strip()
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
            page=browser.new_page(viewport={'width':720,'height':480})
            page.on('pageerror',lambda error:print(error,file=sys.stderr))
            page.route('**/app.js*',lambda route:route.fulfill(path=bundle,content_type='application/javascript'))
            page.goto(url,wait_until='domcontentloaded')
            page.wait_for_function('!!window.checkRoutes',timeout=90000)
            result=page.evaluate('window.checkRoutes()')
            browser.close()
            print(json.dumps({k:v for k,v in result.items() if k!="passed"},ensure_ascii=False))
            if (result['failed'] or result['columnReleases']!=12 or result['facadeApproaches']!=10 or result['stationApproaches']!=132
                    or result['sideRays']<105000 or result['visualFaces']<1000 or result['landings']<250
                    or result['panes']!=24 or result['roundTrips']<88 or result['barriers']!=4 or result['meters']<65000):
                raise AssertionError('Campus route checks failed')
    finally:
        server.terminate()
        server.wait(timeout=10)
