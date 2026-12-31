import argparse,json,os,re,shutil,subprocess,sys,tempfile,threading
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
files=('PolyU-Battleground-Canopy.glb','PolyU-Battleground-City.glb','PolyU-Battleground-City-HD.glb')
parser=argparse.ArgumentParser()
parser.add_argument('--output',type=Path,default=root/'test-output/models')
parser.add_argument('--assets',type=Path,default=root/'assets')
args=parser.parse_args()
assets=args.assets.resolve()
output=args.output.resolve()
output.mkdir(parents=True,exist_ok=True)

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        route=urlsplit(self.path).path
        self.send_response(200 if route in self.server.routes else 404)
        if route not in self.server.routes:
            self.end_headers()
            return
        mime,source=self.server.routes[route]
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(source.stat().st_size))
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src 'self' blob: data:; connect-src 'self' blob: data:; script-src 'self' 'wasm-unsafe-eval'; style-src 'unsafe-inline'")
        self.end_headers()
        with source.open('rb') as f:shutil.copyfileobj(f,self.wfile)

def run(browser,url,name):
    result={'file':name,'errors':[],'warnings':[],'views':[]}
    def message(kind,text):
        text=re.sub(r'http://127\.0\.0\.1:\d+/','/',text)
        text=text.replace(str(root),'.').replace(str(assets),'assets').replace(str(Path.home()),'~')
        if text not in result[kind] and len(result[kind])<50:result[kind].append(text[:420])
    page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=1)
    page.on('pageerror',lambda exc:message('errors',str(exc)))
    page.on('console',lambda m:message('errors' if m.type=='error' else 'warnings',m.text) if m.type in ('error','warning') else None)
    page.on('response',lambda r:message('errors',str(r.status)+' '+r.url) if r.status>=400 else None)
    page.on('requestfailed',lambda r:message('errors',str(r.failure)+' '+r.url))
    try:
        stat=(assets/name).stat()
        result['bytes']=stat.st_size
        page.goto(url,wait_until='load',timeout=60000)
        inspection=page.evaluate('name=>window.inspect(name)',name)
        for key in ('errors','warnings'):
            for item in inspection.pop(key,[]):message(key,item)
        result.update(inspection)
        for view in result.pop('cameras',[]):
            data=page.evaluate('view=>window.draw(view)',view)
            if not data['passed']:message('errors','Render check failed: '+view)
            data['image']=Path(name).stem+'-'+view+'.png'
            page.locator('canvas').screenshot(path=output/data['image'],timeout=60000)
            result['views'].append(data)
        latest=(assets/name).stat()
        if (stat.st_ino,stat.st_size,stat.st_mtime_ns)!=(latest.st_ino,latest.st_size,latest.st_mtime_ns):
            message('errors','Asset changed during test')
        if not result['views']:message('errors','No rendered views')
        if result.get('dimensions') and not result['errors']:
            result['checks']=['embedded resources','named groups','transforms','mesh indices','positions','UVs','stored normals','metric scale','survey coordinates','WebGL frames']
    except Exception as exc:
        message('errors',str(exc))
    finally:
        page.close()
    result['passed']=not result['errors']
    return result

def main():
    modules=root/'node_modules'
    if not modules.exists():modules=Path(os.environ['NODE_PATH'].split(os.pathsep)[0])
    report={'passed':False,'models':[],'viewport':[1440,900]}
    with tempfile.TemporaryDirectory(prefix='polyu-battleground-models-') as work:
        bundle=Path(work)/'models.js'
        index=Path(work)/'index.html'
        index.write_text('<!doctype html><meta charset=utf-8><link rel="icon" href="data:,"><style>body{margin:0}canvas{display:block}</style><script type=module src="/models.js"></script>')
        subprocess.run([modules/'.bin/esbuild','tests/models.js','--bundle','--format=esm','--log-level=error','--outfile='+str(bundle)],check=True,cwd=root)
        with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server:
            server.routes={'/':('text/html',index),'/models.js':('text/javascript',bundle)}
            server.routes.update({'/'+f:('model/gltf-binary',assets/f) for f in files if (assets/f).is_file()})
            thread=threading.Thread(target=server.serve_forever,daemon=True)
            thread.start()
            try:
                with sync_playwright() as pw:
                    browser=pw.chromium.launch(channel='chrome',headless=True,args=['--use-angle=metal'] if sys.platform=='darwin' else [])
                    report['chrome']=browser.version
                    for name in files:
                        case=run(browser,f'http://127.0.0.1:{server.server_port}/',name)
                        report['models'].append(case)
                        report['passed']=len(report['models'])==len(files) and all(m['passed'] for m in report['models'])
                        (output/'models.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
                        print(name,'PASS' if case['passed'] else 'FAIL',len(case['views']),'views',len(case['warnings']),'warnings',*case['errors'][:3],flush=True)
                    browser.close()
            finally:
                server.shutdown()
                thread.join()
    return 0 if report['passed'] else 1

if __name__=='__main__':sys.exit(main())
