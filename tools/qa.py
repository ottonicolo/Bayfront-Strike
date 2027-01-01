import argparse
import gzip
import os
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading
from PIL import Image
from install import install
from distribution import CHECKSUMS,checksum,digest,replace_files
from publish import publish,SITE

root=Path(__file__).resolve().parents[1]
target=root/'target'
web=target/'web'
offline=target/'offline'
archive=target/'archive'/'PolyU-Battleground.zip'
py=(sys.executable,'-B')
npm=shutil.which('npm') or 'npm'

def run(*args):
    print('>',*(str(arg).replace(str(root)+os.sep,'') for arg in args),flush=True)
    subprocess.run(args,cwd=root,check=True)

def require(value,reason):
    if not value:raise AssertionError(reason)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

@contextmanager
def serving(path):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=path))
    thread=threading.Thread(target=server.serve_forever,daemon=True)
    thread.start()
    try:
        yield 'http://127.0.0.1:'+str(server.server_port)+'/'
    finally:
        server.shutdown()
        thread.join()
        server.server_close()

def verify_bundle(tmp):
    js=tmp/'app.js'
    options="require('esbuild').buildSync({entryPoints:['src/app.js'],outfile:process.argv[1],bundle:true,minify:true,format:'esm',legalComments:'external'})"
    run('node','-e',options,js)
    lobby=tmp/'lobby.js'
    run('node','-e',options.replace('src/app.js','src/lobby.js').replace("format:'esm',legalComments:'external'","format:'iife'"),lobby)
    worker=tmp/'map-worker.js'
    run('node','-e',options.replace('src/app.js','src/map-worker.js').replace("format:'esm',legalComments:'external'","format:'iife'"),worker)
    for file in [js,js.with_suffix('.js.LEGAL.txt'),lobby,worker]:
        require(digest(file)==digest(SITE/file.name),'Run npm run build and check in '+file.name)

def compare_packages():
    def paths(folder):
        return {file.relative_to(folder) for file in folder.rglob('*') if file.is_file()}
    require(paths(web)==paths(offline),'Different asset lists')
    for rel in paths(web):
        full=offline/rel
        view=web/rel
        require(digest(full)==digest(SITE/rel),str(rel))
        if digest(full)==digest(view):continue
        if rel.suffix=='.bin':
            require(gzip.decompress(view.read_bytes())==full.read_bytes(),str(rel))
        elif rel.suffix=='.webp':
            with Image.open(view) as a,Image.open(full) as b:
                a.load()
                require(a.format=='WEBP' and a.mode==b.mode and a.width<=b.width and a.height<=b.height,str(rel))
                require(abs(a.width*b.height-a.height*b.width)<=max(b.size),str(rel))
                require(not {'xmp','exif'}.intersection(a.info),str(rel))
        else:raise ValueError('Different client code '+str(rel))
    print('Matched',len(paths(web)),'game assets',flush=True)

def package_check(tmp):
    publish(web,True)
    publish(offline)
    compare_packages()
    for dest in (archive.parent,tmp):
        run(*py,'tools/release.py',dest,'--site',offline,'--force')
    require(digest(archive)==digest(tmp/archive.name),'Non-reproducible archive')
    for area in (archive.parent,tmp):
        require((area/CHECKSUMS).read_bytes()==checksum(area/archive.name),'Stale release checksum')
    print('ZIP SHA256',digest(archive),flush=True)
    place=tmp/'本地 # folder'
    install(archive,place)
    extra=place/'release'/'PolyU Battleground'/'Player.json'
    extra.write_bytes(b'{}')
    install(archive,place)
    require(extra.read_bytes()==b'{}','Installer overwrote local files')
    require(digest(place/'release'/archive.name)==digest(archive),'Installed ZIP mismatch')
    require((place/'release'/CHECKSUMS).read_bytes()==checksum(archive),'Installed checksum mismatch')
    pending=tmp/'update'
    pending.write_bytes(b'new')
    try:
        with replace_files([(pending,extra),(tmp/'missing',place/'release'/CHECKSUMS)],tmp):
            raise AssertionError('Missing update succeeded')
    except FileNotFoundError:
        require(extra.read_bytes()==b'{}' and pending.read_bytes()==b'new','Rollback failed')
        require((place/'release'/CHECKSUMS).read_bytes()==checksum(archive),'Rollback lost checksum')
    for name in ['开始.html','Start.html']:
        require((place/name).is_file(),name)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--browsers',nargs='+',choices=['chrome','msedge','webkit','chromium'],default=['chrome'])
    ap.add_argument('--full',action='store_true',help='Play every mode through to the results and test the scenery')
    ap.add_argument('--photos',action='store_true')
    ap.add_argument('--swiftshader',action='store_true')
    ap.add_argument('--pack-only',action='store_true',help='Check the compiled game, packages and installer only')
    args=ap.parse_args()
    if not __debug__:raise RuntimeError('Run without Python optimization')
    with tempfile.TemporaryDirectory() as work:
        tmp=Path(work)
        verify_bundle(tmp)
        package_check(tmp)
    if args.pack_only:return
    run(npm,'test')
    run(npm,'run','verify')
    run(*py,'tools/audit.py')
    with serving(web) as url:
        run(*py,'tests/browser.py','--url',url,'--browsers',*args.browsers,*(('--photos',) if args.photos else ()),
            *(('--swiftshader',) if args.swiftshader else ()))
    run(*py,'tests/streaming.py')
    run(*py,'tests/editions.py','--web','local',*(('--swiftshader',) if args.swiftshader else ()))
    run(*py,'tests/editions.py','--archive',archive,*(('--swiftshader',) if args.swiftshader else ()))
    run(*py,'tests/horizon.py','--browsers',*args.browsers)
    run(*py,'tests/player.py')
    run(*py,'tests/touch.py','--site',web,'--strict')
    run(*py,'tests/offline.py',archive,'--site',offline,'--browsers',*args.browsers)
    run(*py,'tests/portable.py','--archive',archive,*(('--swiftshader',) if args.swiftshader else ()))
    run(*py,'tests/transfer.py','--archive',archive,'--web',web)
    if args.full:
        run(*py,'tests/matches.py','--archive',archive)
        for name in ['stairs-qa','routes-qa']:
            run(*py,'tests/'+name+'.py')
        if (root/'assets'/'PolyU-Battleground-City-HD.glb').is_file():run(*py,'tests/models.py')
    print('All checks passed for',digest(archive),flush=True)

if __name__=='__main__':main()
