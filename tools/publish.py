from pathlib import Path
import argparse
import re
import shutil
import subprocess

ROOT=Path(__file__).resolve().parents[1]
SITE=ROOT/'site'
PUBLIC=['couture-gpt.bin','couture-claude.bin','couture-gemini.bin','lobby.js','map-worker.js','party.css','divine.css','app.js','app.js.LEGAL.txt','index.html','style.css','cjk.woff2','icon.svg','NOTICE.txt','FONT.txt','BARLOW.txt',
        'cover.jpg','wordmark.svg','wordmark-zh.svg','animals.webp','campaign.webp','royale.webp','display.woff2','badge.woff2','label.woff2','reflections/0.cube',
        'atlas.webp','cartography.css','atelier.webp','locker.css','gear-body.webp','gear-head.webp','gear-pack.webp','gear-pants.webp','gear-fx.webp',
        'bounce.bin','city.bin','skyline.bin','timber.bin','district.bin','shore.bin']
def entry_assets(html):
    tags=re.findall(r'<script\b[^>]*>',html,re.I)
    if len(tags)!=1 or 'src="lobby.js"' not in tags[0]:
        raise ValueError('Expected a single lobby entry')
    client=re.search(r'data-client="([^"]+)"',tags[0])
    styles=re.search(r'data-styles="([^"]+)"',tags[0])
    if not client or client[1]!='app.js' or not styles:
        raise ValueError('Missing desktop client settings')
    return ['lobby.js',client[1],*styles[1].split()]

def assets():
    files=[SITE/name for name in PUBLIC]
    files.extend(sorted((SITE/'covers').glob('*.webp')))
    files.extend(sorted(p for p in (SITE/'materials').glob('*.webp') if p.name!='harbour-print.webp'))
    return files

def publish(out,web_optimized=False):
    out=out.resolve()
    if out.is_relative_to(SITE) or SITE.is_relative_to(out):
        raise ValueError('Choose a separate output directory')
    files=assets()
    if set(entry_assets((SITE/'index.html').read_text(encoding='utf-8'))).difference(PUBLIC):
        raise ValueError('Unlisted launcher asset')
    names={p.relative_to(SITE) for p in files}
    if out.exists() and (not out.is_dir() or any(p.is_symlink() or (p.is_file() and p.relative_to(out) not in names) for p in out.rglob('*'))):
        raise ValueError('Unexpected files in '+str(out))
    if not all(p.is_file() and not p.is_symlink() and p.stat().st_size for p in files):
        raise FileNotFoundError('Build the game and check its resources before publishing')
    for path in files:
        dest=out/path.relative_to(SITE)
        dest.parent.mkdir(exist_ok=True,parents=True)
        shutil.copyfile(path,dest)
    if web_optimized:
        subprocess.run(['node',ROOT/'tools'/'optimize.cjs',out],cwd=ROOT,check=True)
    total=sum((out/p.relative_to(SITE)).stat().st_size for p in files)
    print(f'PolyU Battleground · {len(files)} files, {total/1048576:.2f} MiB')
    return out

if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Assemble the browser edition')
    parser.add_argument('--out',type=Path,default=ROOT/'target'/'web')
    parser.add_argument('--web-optimized',action='store_true',help='Resize distant textures and compress scene data for web delivery')
    args=parser.parse_args()
    publish(args.out,args.web_optimized)
