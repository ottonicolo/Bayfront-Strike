from inspect_tiles import directory,part,sources
from pathlib import Path
import sys,concurrent.futures,zlib,struct,json,shutil
cache=Path(sys.argv[1]).resolve()
cache.mkdir(parents=True,exist_ok=True)
def wanted(path):
    k=path.split('/')[1]
    x,y=int(k[1:6])-36000,int(k[6:11])-18000
    if k[0]=='B':
        return (380<=x<=810 and 165<=y<=580) or (x,y) in [(425,120),(438,106)]
    if k[0]=='I':
        return x in (384,401,495,540,630,714,778,782)
    return k[0]=='T'
def pull(task):
    url,batch=task
    first=batch[0][1][0]
    last=batch[-1][1]
    if shutil.disk_usage(cache).free<60*10**9: raise RuntimeError('Free space below 60 GB')
    end=last[0]+last[1]+256
    def get_piece(start):
        return part(url,f'{start}-{min(start+599999,end-1)}')[1]
    if end-first>3000000:
        with concurrent.futures.ThreadPoolExecutor(3) as pool:
            block=b''.join(pool.map(get_piece,range(first,end,600000)))
    else:
        _,block=part(url,f'{first}-{end-1}')
    for p,(offset,size,length,crc) in batch:
        raw=memoryview(block)[offset-first:]
        h=struct.unpack_from('<IHHHHHIIIHH',raw)
        if h[0]!=0x04034b50:raise ValueError(p)
        start=30+h[-1]+h[-2]
        b=raw[start:start+size]
        if h[3]==8:b=zlib.decompress(b,-15)
        if len(b)!=length or zlib.crc32(b)!=crc:raise ValueError(p)
        f=cache/Path(p).name
        f.with_suffix(f.suffix+'.part').write_bytes(b)
        f.with_suffix(f.suffix+'.part').replace(f)
    print(batch[0][0][:22],len(batch),len(block),flush=True)
def build():
    tasks=[]
    copies=[]
    terrain_images={}
    for key,url in sources().items():
        if key not in ('11-NW-25C','11-NW-25D'):continue
        index=cache/(key+'.json')
        if not index.exists() or "--refresh" in sys.argv:index.write_text(json.dumps(directory(url)))
        batch=[]
        end=-1
        for p,val in sorted(json.loads(index.read_text()).items(),key=lambda a:a[1][0]):
            if not wanted(p): continue
            if '--terrain' in sys.argv and not p.startswith('TERRAIN('):continue
            if '--links' in sys.argv and not p.startswith(('BUILDING/B36677','INFRASTRUCTURE/I36630','INFRASTRUCTURE/I36714')):continue
            if '--north' in sys.argv and not p.startswith('BUILDING/B36532'):continue
            if '--plaza' in sys.argv and not p.startswith(tuple('BUILDING/B'+i for i in ['36502','36582','36558','36472','36521','36506','36547','36507'])):continue
            if '--geometry' in sys.argv and not p.endswith(('.gltf','.bin')):continue
            if '--textures' in sys.argv and not p.endswith(('.jpg','.png')):continue
            if '--core' in sys.argv and (not p.startswith('BUILDING') or p.split('/')[1][1:6] in ('36425','36438','36677','36807')):continue
            f=cache/Path(p).name
            if f.exists() and f.stat().st_size==val[2] and zlib.crc32(f.read_bytes())==val[3]:continue
            if p.startswith('TERRAIN(') and p.endswith('.jpg'):
                duplicate=terrain_images.setdefault(tuple(val[2:]),f)
                if duplicate!=f:
                    copies.append((duplicate,f))
                    continue
            if batch and (val[0]-end>5000 or val[0]+val[1]-batch[0][1][0]>1500000):
                tasks.append((url,batch))
                batch=[]
            batch.append((p,val))
            end=val[0]+val[1]
        if batch:tasks.append((url,batch))
    tasks.sort(key=lambda t: (0 if '--core' in sys.argv and 'B3655618355' in t[1][0][0] else 1,t[1][0][0][0]!='B',-t[1][0][1][1] if '--geometry' in sys.argv else t[1][0][1][1]))
    print('requests',len(tasks),flush=True)
    with concurrent.futures.ThreadPoolExecutor(6) as e: list(e.map(pull,tasks))
    for source,target in copies:
        shutil.copyfile(source,target)
if __name__=='__main__':build()
