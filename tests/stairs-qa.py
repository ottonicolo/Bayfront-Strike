from pathlib import Path
from playwright.sync_api import sync_playwright
import json,subprocess,sys,tempfile

root=Path(__file__).resolve().parents[1]
project=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root
with tempfile.TemporaryDirectory(prefix='polyu-battleground-walks-') as directory:
    bundle=Path(directory)/'test.js'
    subprocess.run(['node_modules/.bin/esbuild','tests/stairs-browser.js','--bundle','--format=esm','--log-level=error','--outfile='+str(bundle)],cwd=project,check=True)
    server=subprocess.Popen([sys.executable,'tools/serve.py','0'],cwd=root,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,text=True)
    try:
        url=server.stdout.readline().strip()
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
            page=browser.new_page(viewport={'width':720,'height':480})
            page.on('pageerror',lambda error:print(error,file=sys.stderr))
            page.route('**/app.js*',lambda route:route.fulfill(path=bundle,content_type='application/javascript'))
            page.goto(url,wait_until='domcontentloaded')
            page.wait_for_function('!!window.checkWalks',timeout=90000)
            result=page.evaluate('window.checkWalks()')
            browser.close()
            print(json.dumps(result,ensure_ascii=False))
            if result['failed'] or result['total']<1238 or result['treads']<1384:
                raise AssertionError('Campus walk checks failed')
    finally:
        server.terminate()
        server.wait(timeout=10)
