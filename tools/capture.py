from pathlib import Path
import base64,os,sys,json,subprocess,tempfile,threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):super().__init__(*args,directory=str(root/'site'),**kw)
    def log_message(self,*a):pass
def capture(output):
    modules=root/'node_modules'
    if not modules.exists():modules=Path(os.environ['NODE_PATH'].split(os.pathsep)[0])
    output.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(prefix='polyu-battleground-capture-') as temp:
        path=Path(temp)/'scene.js'
        subprocess.run([modules/'.bin'/'esbuild',root/'tools/capture.js','--bundle','--format=iife','--outfile='+str(path)],cwd=root,check=True)
        with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
            thread=threading.Thread(target=server.serve_forever,daemon=True)
            thread.start()
            try:
                with sync_playwright() as pw:
                    browser=pw.chromium.launch(channel='chrome',headless=True)
                    page=browser.new_page()
                    page.route('**/lobby.js',lambda r:r.fulfill(path=str(path),content_type='text/javascript'))
                    page.on('pageerror',lambda e:print(e,file=sys.stderr))
                    page.goto(f'http://127.0.0.1:{server.server_port}/')
                    page.wait_for_function("typeof window.collectCampus==='function'")
                    manifest=page.evaluate('()=>collectCampus()')
                    print({key:len(v) if type(v)==list else v for key,v in manifest.items()},flush=True)
                    size=manifest['bytes']
                    with open(output/'campus.part','wb') as f:
                        step=3*1024*1024
                        for i in range(0,size,step):
                            value=page.evaluate('range=>readChunk(range)',[i,i+step])
                            f.write(base64.b64decode(value,validate=True))
                        if f.tell()!=size:raise ValueError('Scene truncated')
                    browser.close()
            finally:
                server.shutdown()
                thread.join()
        (output/'campus.part').replace(output/'campus.bin')
        (output/'campus.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':')))
if __name__=='__main__':capture(Path(sys.argv[1]).resolve())
