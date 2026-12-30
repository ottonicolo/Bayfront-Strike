from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from http.client import HTTPConnection
from functools import partial
from pathlib import Path
import sys,webbrowser
site=Path(__file__).resolve().parents[1]/'site'
class Static(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,'.glb':'model/gltf-binary','.cube':'application/octet-stream','.js':'text/javascript','.css':'text/css'}
    def end_headers(self):
        self.send_header('Cache-Control','no-cache')
        super().end_headers()

def same_site(port):
    conn=HTTPConnection('127.0.0.1',port,timeout=1)
    try:
        conn.request('GET','/app.js')
        response=conn.getresponse()
        app=site/'app.js'
        return response.status==200 and response.read(app.stat().st_size+1)==app.read_bytes()
    except Exception:
        return False
    finally:
        conn.close()

def start(port):
    return ThreadingHTTPServer(('127.0.0.1',port),partial(Static,directory=site))

if __name__=='__main__':
    owned=sys.argv[2:]==['--owned']
    launch=len(sys.argv)==1
    port=47836 if launch else int(sys.argv[1])
    try:
        server=start(port)
    except OSError:
        if not launch and not owned:raise
        if launch and same_site(port):
            webbrowser.open(f'http://127.0.0.1:{port}/')
            sys.exit()
        server=start(0)
    url=f'http://127.0.0.1:{server.server_port}/'
    print(url,flush=True)
    if owned:
        import os,threading
        def watch_owner():
            os.read(0,1)
            server.shutdown()
        threading.Thread(target=watch_owner,daemon=True).start()
    if launch:webbrowser.open(url)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
