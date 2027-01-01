import argparse
import base64
import gzip
import json
from pathlib import Path
import re
import struct
import subprocess
import tempfile
from urllib.parse import unquote,urlsplit
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED
from distribution import ARCHIVE,CHECKSUMS,checksum,replace_files,stage_pair
from publish import entry_assets

ROOT=Path(__file__).resolve().parents[1]
TITLE='PolyU Battleground'
MIME={'.bin':'application/octet-stream','.cube':'application/octet-stream','.webp':'image/webp',
      '.svg':'image/svg+xml','.css':'text/css','.txt':'text/plain'}
LOCAL=re.compile(r'(?i)(?:/Users/|/home/|[a-z]:[\\/]+Users[\\/]|file://[^"\s]+/)')
CSP="default-src 'none'; script-src file:; style-src file: 'unsafe-inline'; img-src file: blob: data:; font-src data: file:; connect-src blob: data: wss://0.peerjs.com; media-src blob: data:; worker-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'"

def text_asset(path):
    text=path.read_text(encoding='utf-8')
    if LOCAL.search(text):
        raise ValueError('Local path in '+path.name)
    if re.search(r'<meta\b[^>]*name=["\']generator\b|<metadata\b[^>]*>.*?(?:creatorTool|inkscape:version|generator)',text,re.I|re.S):
        raise ValueError('Unreviewed metadata in '+path.name)
    return text

def game_script(path):
    build="""const source=require('node:fs').readFileSync(0,'utf8')
    const result=require('esbuild').buildSync({stdin:{contents:source,loader:'js'},bundle:true,write:false,
      minify:true,platform:'browser',format:'iife',target:'es2020',legalComments:'none',logLevel:'silent'})
    if(result.warnings.length)throw new Error(result.warnings[0].text)
    process.stdout.write(result.outputFiles[0].contents)"""
    return subprocess.run(['node','-e',build],cwd=ROOT,input=text_asset(path).encode(),stdout=subprocess.PIPE,check=True).stdout

def embed_fonts(text,path,site,public):
    def replace(match):
        address=match[2].strip()
        parsed=urlsplit(address)
        if parsed.scheme in ['data','blob'] or address.startswith('#'):
            return match[0]
        if parsed.scheme or parsed.netloc or parsed.path.startswith('/'):
            raise ValueError('Non-local CSS URL in '+path.name)
        item=(path.parent/unquote(parsed.path)).resolve()
        if not item.is_relative_to(site) or not item.is_file():
            raise ValueError('Invalid CSS asset '+address)
        if item.suffix.lower()=='.woff2':
            font=item.read_bytes()
            if not font.startswith(b'wOF2'):
                raise ValueError('Invalid font '+item.name)
            return 'url("data:font/woff2;base64,'+base64.b64encode(font).decode()+'")'
        public.add(item.relative_to(site).as_posix())
        return match[0]
    return re.sub(r'''url\(\s*(["']?)([^"'()]+?)\1\s*\)''',replace,text,flags=re.I)

fallback="""<style>
#extract{display:none}
body[data-package]{background:#0b1822;color:#fffaf1;font:500 17px/1.6 system-ui,sans-serif}
body[data-package] > :not(#extract){display:none!important}
body[data-package] #extract{display:block;max-width:32em;margin:16vh auto 0;padding:20px}
#extract strong{color:#6af4de;font-size:1.5em}
</style>"""
instructions="""<section id="extract"><strong>PolyU Battleground</strong>
<p>Extract the entire ZIP. Keep the data folder beside Start.html and open Start.html in Chrome or Edge.</p>
<p lang="zh-Hans">请先完整解压，保留同一目录下的 data 文件夹，再用 Chrome 或 Edge 打开开始.html。</p></section>"""

def page(path,public):
    text=text_asset(path)
    for name in entry_assets(text):
        if not (path.parent/name).is_file():raise ValueError('Missing launcher asset '+name)
    if not re.search(r'<title>[^<]*polyu battleground[^<]*</title>',text,re.I):
        raise ValueError('Unexpected game title')
    text=re.sub(r'<meta\b[^>]*content=["\']https?://[^>]*>','',text,flags=re.I)
    text=re.sub(r'<a\b[^>]*href=["\']https?://[^>]*>(.*?)</a>',r'<span>\1</span>',text,flags=re.I|re.S)
    text=re.sub(r'''<link\b[^>]*(?:\bas=["'](?:font|fetch)["']|\.woff2\b)[^>]*>''','',text,flags=re.I)
    text=embed_fonts(text,path,path.parent,public)
    def relocate(match):
        asset=match[2]
        if not (path.parent/asset).is_file():raise ValueError('Missing asset '+asset)
        return match[1]+'data/'+asset+'"'
    text=re.sub(r'(\b(?:href|src)=")([a-zA-Z0-9_./-]+)"',relocate,text)
    text=text.replace('<body ', '<body data-package="waiting" ',1)
    text=text.replace('</head>',fallback+'</head>',1)
    text=text.replace('</body>',instructions+'</body>',1)
    prelude='<script defer src="data/offline.js"></script>\n'
    text,count=re.subn(r'<script\b[^>]*\bsrc="data/lobby\.js"[^>]*>',lambda m:prelude+m[0],text,flags=re.I)
    if count!=1:
        raise ValueError('Expected a single lobby.js script')
    game_policy=CSP.replace('script-src file:',"script-src file: 'wasm-unsafe-eval'")
    text,count=re.subn(r'<head\b[^>]*>',lambda m:m[0]+'\n<meta http-equiv="Content-Security-Policy" content="'+game_policy+'">',text,count=1,flags=re.I)
    if count!=1:
        raise ValueError('Missing head')
    if re.search(r'<(?:script|img|link|source|iframe)\b[^>]*(?:href|src)=["\'](?:https?:)?//',text,re.I):
        raise ValueError('Remote page dependency')
    return text.encode()

def check_asset(key,data):
    if key=='city.bin':
        block=gzip.decompress(data)
        n=struct.unpack_from('<I',block)[0]
        head=block[4:4+n].decode()
        catalog=json.loads(head)
        size=sum(15*v+4*m for _,_,items in catalog for _,_,v,m in items)
        if not catalog or 4+n+size!=len(block) or LOCAL.search(head):
            raise ValueError('Invalid city data')
    if key=='bounce.bin' and len(gzip.decompress(data))!=240*320*96:
        raise ValueError('Invalid light volume')
    if key.endswith('.webp'):
        if data[:4]!=b'RIFF' or data[8:12]!=b'WEBP' or len(data)!=8+struct.unpack_from('<I',data,4)[0]:
            raise ValueError('Invalid WebP '+key)
        at=12
        while at<len(data):
            chunk,length=struct.unpack_from('<4sI',data,at)
            if chunk in (b'EXIF',b'XMP '):
                raise ValueError('Unreviewed metadata in '+key)
            at+=8+length+(length%2)
        if at!=len(data):
            raise ValueError('Malformed WebP '+key)

def write(archive,name,data):
    info=ZipInfo(TITLE+'/'+name,(2026,1,1,0,0,0))
    info.external_attr=0o100644<<16
    info.create_system=3
    archive.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=5)

def pack(site,archive):
    public=set()
    html=page(site/'index.html',public)
    start=html.decode()
    write(archive,'Start.html',html)
    redirect=f'''<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="{CSP}"><title>{TITLE}</title>
{fallback}<script src="data/open.js"></script></head><body data-package="waiting">{instructions.replace('</section>','<p><a style="color:#6af4de" href="Start.html">开始</a></p></section>')}</body></html>'''
    write(archive,'开始.html',redirect.encode())
    write(archive,'data/open.js',b'location.replace("Start.html"+location.search+location.hash)')
    css={p:embed_fonts(text_asset(p),p,site,public).encode() for p in site.rglob('*.css')}
    game=game_script(site/'app.js')
    write(archive,'data/app.js',b"if(globalThis.POLYU_RELEASE===true){document.body.removeAttribute('data-package');"+game+b"\n}")
    files={}
    for path in sorted(site.rglob('*')):
        key=path.relative_to(site).as_posix()
        if not path.is_file() or key in ['index.html','app.js','cover.jpg'] or any(part.startswith('.') for part in Path(key).parts):
            continue
        if path.is_symlink() or not path.resolve().is_relative_to(site):
            raise ValueError('Linked resource '+key)
        if key=='lobby.js':
            write(archive,'data/lobby.js',text_asset(path).encode())
            continue
        ext=path.suffix.lower()
        if ext=='.woff2':
            continue
        worker=key=='map-worker.js'
        if ext not in MIME and not worker:
            raise ValueError('Unexpected asset '+key)
        if ext=='.css':
            raw=css[path]
        elif worker or ext in ('.svg','.txt'):
            raw=text_asset(path).encode()
        else:
            raw=path.read_bytes()
        check_asset(key,raw)
        if key.startswith('covers/'):
            write(archive,'data/'+key,raw)
            continue
        if ext in ('.css','.svg','.txt') or key in start or key in public or key in ('royale.webp','campaign.webp'):
            write(archive,'data/'+key,raw)
        if ext=='.txt':
            continue
        body=gzip.compress(raw,compresslevel=5,mtime=0) if ext=='.bin' and not raw.startswith(b'\x1f\x8b') else raw
        zipped=len(body)<len(raw)*.96
        idx=len(files)
        files[key]=[idx,'text/javascript' if worker else MIME[ext],len(raw),int(zipped)]
        write(archive,'data/'+str(idx)+'.js',b'polyuResource('+str(idx).encode()+b',"'+base64.b64encode(body if zipped else raw)+b'");')
    required={'city.bin','bounce.bin','reflections/0.cube','campaign.webp','style.css','icon.svg','map-worker.js'}
    missing=required.difference(files)
    if missing:
        raise ValueError('Missing game assets '+', '.join(sorted(missing)))
    if not (site/'NOTICE.txt').is_file():
        raise ValueError('Missing NOTICE.txt')
    template=Path(__file__).with_name('offline.js').read_text()
    runtime=template.replace('__POLYU_MANIFEST__',json.dumps(files,separators=(',',':')))
    write(archive,'data/offline.js',runtime.encode())
    return len(files)

def main():
    parser=argparse.ArgumentParser(description='Build the offline game ZIP after npm run build')
    parser.add_argument('output',type=Path)
    parser.add_argument('--site',type=Path,default=ROOT/'site')
    parser.add_argument('--force',action='store_true',help='Replace this exact release archive after verification')
    args=parser.parse_args()
    site=args.site.resolve()
    out=args.output.resolve()
    if out.is_relative_to(site):
        parser.error('Choose an output directory outside site')
    out.mkdir(parents=True,exist_ok=True)
    target=out/ARCHIVE
    if (target.exists() or (out/CHECKSUMS).exists()) and not args.force:
        parser.error('Release files exist. Pass --force to replace them.')
    with tempfile.TemporaryDirectory(prefix='.release-',dir=out) as scratch:
        temp=Path(scratch)/target.name
        with ZipFile(temp,'w') as archive:
            count=pack(site,archive)
        with ZipFile(temp) as archive:
            bad=archive.testzip()
            if bad:
                raise ValueError('Bad ZIP entry '+bad)
        updates=stage_pair(temp,Path(scratch),out,building=True)
        with replace_files(updates,Path(scratch)):
            if checksum(target)!=(out/CHECKSUMS).read_bytes():raise ValueError('Release checksum mismatch')
    print(f'{target.name}   {target.stat().st_size/2**20:.1f} MiB   {count} assets')

if __name__=='__main__':
    main()
