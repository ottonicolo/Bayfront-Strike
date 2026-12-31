import argparse
import json
from pathlib import Path
import shutil
import tempfile
from zipfile import ZipFile
from distribution import ARCHIVE,CHECKSUMS,checksum,digest,replace_files,stage_pair

TITLE='PolyU Battleground'
HOME=Path(__file__).resolve().parents[1]

def entry(target):
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8">'
            f'<title>{TITLE}</title><meta http-equiv="refresh" content="0;url={target}">'
            f'</head><body><a href="{target}">{TITLE}</a></body></html>').encode()

def install(archive,dest):
    dest.mkdir(exist_ok=True,parents=True)
    area=dest/'release'
    if area.is_symlink():raise ValueError('Unexpected link in output')
    area.mkdir(exist_ok=True)
    game=area/TITLE
    record=area/'.installation.json'
    starts=[dest/'Start.html',dest/'开始.html']
    html=entry('release/PolyU%20Battleground/Start.html')
    for page in starts:
        if page.is_symlink() or page.exists() and page.read_bytes()!=html:raise FileExistsError(page)
    if game.is_symlink() or record.is_symlink():raise ValueError('Unexpected link in output')
    with tempfile.TemporaryDirectory(dir=area) as work:
        tmp=Path(work)
        stage=tmp/TITLE
        with ZipFile(archive) as zip:
            unique=set()
            if sum(item.file_size for item in zip.infolist())>250000000:raise ValueError('Oversized build')
            for item in zip.infolist():
                path=item.filename
                if (not path.startswith(TITLE+'/') or '..' in path or '\\' in path or ':' in path
                    or path.casefold() in unique or item.external_attr>>28==10):
                    raise ValueError('Invalid game archive entry')
                unique.add(path.casefold())
            zip.extractall(tmp)
        paths=[p.relative_to(stage) for p in stage.rglob('*') if p.is_file()]
        hashes={name.as_posix():digest(stage/name) for name in paths}
        if not {'data/app.js','data/offline.js','Start.html','开始.html','data/NOTICE.txt','data/open.js','data/icon.svg'}<=hashes.keys():
            raise ValueError('Incomplete game package')
        if game.exists():
            previous=json.loads(record.read_text(encoding='utf-8'))
            for file in game.rglob('*'):
                if file.is_symlink():raise ValueError('Unexpected link')
                if not file.is_file():continue
                name=file.relative_to(game)
                if name.as_posix() in previous:
                    if previous[name.as_posix()]!=digest(file):raise ValueError('Edited game asset '+str(name))
                else:
                    target=stage/name
                    if target.exists():raise FileExistsError(target)
                    target.parent.mkdir(parents=True,exist_ok=True)
                    shutil.copy2(file,target)
        (tmp/'next.json').write_text(json.dumps(hashes,indent=2,sort_keys=True)+'\n',encoding='utf-8')
        updates=stage_pair(archive,tmp,area)
        updates.extend([(stage,game),(tmp/'next.json',record)])
        for page in starts:
            if not page.exists():
                staged=tmp/page.name
                staged.write_bytes(html)
                updates.append((staged,page))
        with replace_files(updates,tmp):
            for name in paths:
                if digest(game/name)!=hashes[name.as_posix()]:raise ValueError('Installation verification failed')
            if checksum(area/ARCHIVE)!=(area/CHECKSUMS).read_bytes():raise ValueError('Installation checksum mismatch')
    print('Checked',len(hashes),'installed files')

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('archive',type=Path,nargs='?',default=HOME/'target/archive/PolyU-Battleground.zip')
    ap.add_argument('--destination',type=Path,default=HOME)
    args=ap.parse_args()
    install(args.archive.resolve(),args.destination.resolve())
