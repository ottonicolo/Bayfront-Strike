from inspect_tiles import directory,URL
from pathlib import Path
import requests,json,sys,concurrent.futures,zlib

prefixes=('B36529186580','B36530186110','B36545186830','B36558186670','B36582186220','T36000186000')

def address():
    q=dict(geometry='114.178,22.308,114.182,22.31',geometryType='esriGeometryEnvelope',inSR=4326,spatialRel='esriSpatialRelIntersects',outFields='SHEETNO,Format_glTF,REVISIONDATE',returnGeometry='false',f='json')
    rows=requests.get(URL,params=q,timeout=25).json()['features']
    return next(r['attributes']['Format_glTF'] for r in rows if r['attributes']['SHEETNO']=='11-NW-25A')

def batches(cache,sheet):
    selected=set()
    tasks=[]
    for prefix in prefixes:
        batch=[]
        for path,spec in sorted(sheet.items(),key=lambda e:e[1][0]):
            name=Path(path).name
            if not name.startswith(prefix):continue
            if name.endswith('.gltf'):selected.add(prefix)
            f=cache/name
            if f.exists() and f.stat().st_size==spec[2] and zlib.crc32(f.read_bytes())==spec[3]:continue
            if batch and spec[0]+spec[1]-batch[0][1][0]>2500000:
                tasks.append(batch)
                batch=[]
            batch.append((path,spec))
        if batch:tasks.append(batch)
    if selected!=set(prefixes):raise ValueError('Incomplete sheet index')
    return tasks

def main():
    if len(sys.argv)<2 or sys.argv[1].startswith('-'):
        raise SystemExit('python3 tools/north.py sources [--offline] [--refresh]')
    from fetch import pull,cache
    index=cache/'11-NW-25A.json'
    url=None
    if not index.exists() or '--refresh' in sys.argv:
        if '--offline' in sys.argv:raise ValueError('Missing local sheet index')
        url=address()
        content=directory(url)
        tmp=index.with_suffix('.part')
        tmp.write_text(json.dumps(content))
        tmp.replace(index)
    sheet=json.loads(index.read_text())
    tasks=batches(cache,sheet)
    if tasks:
        if '--offline' in sys.argv:raise ValueError('Missing or invalid source '+tasks[0][0][0])
        url=url or address()
        with concurrent.futures.ThreadPoolExecutor(3) as pool:
            list(pool.map(pull,[(url,batch) for batch in tasks]))
        if batches(cache,sheet):raise ValueError('Incomplete northern sheet')
    print('11-NW-25A',len(prefixes),'models verified')

if __name__=='__main__':main()
