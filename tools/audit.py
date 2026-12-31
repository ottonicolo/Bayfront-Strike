import argparse,re,gzip,hashlib,io,json,struct,zlib
from pathlib import Path
from collections import Counter
from PIL import Image

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--manifest',action='store_true')
parser.add_argument('--assets',type=Path,default=root/'assets')
args=parser.parse_args()
assets=args.assets.resolve()
if args.manifest and assets!=(root/'assets').resolve():
    parser.error('Manifest requires the installed assets')
if not __debug__:
    raise RuntimeError('Run audit without Python optimization')

def readglb(path):
    data=path.read_bytes()
    magic,version,total,length,kind=struct.unpack_from('<4sIII4s',data)
    assert magic==b'glTF' and version==2 and total==len(data) and kind==b'JSON',path.name
    meta=json.loads(data[20:20+length])
    assert 'generator' not in meta['asset'] and '/Users/' not in str(meta),path.name
    extra=meta['asset']['extras']
    assert extra['origin']==[836560,818350,0] and extra['horizontalCRS']=='EPSG:2326' and extra['elevation']=='HKPD',path.name
    assert 'Lands Department' in meta['asset']['copyright'],path.name
    assert not any('uri' in a for a in meta.get('images',[])+meta.get('buffers',[])),path.name
    size,tag=struct.unpack_from('<I4s',data,20+length)
    assert tag==b'BIN\0' and size+28+length==total and len(meta['buffers'])==1,path.name
    assert 0<=size-meta['buffers'][0]['byteLength']<=3,path.name
    for v in meta['bufferViews']:
        assert v['buffer']==0 and 0<=v.get('byteOffset',0)<v.get('byteOffset',0)+v['byteLength']<=size,path.name
    return meta,memoryview(data)[28+length:]

records=json.loads((root/'site/models/index.json').read_text())
expected={r['id'] for r in records}
assert expected and len(expected)==len(records)
assert {p.stem for p in (root/'site/models').glob('*.glb')}==expected
sources=root/'sources'
if sources.exists():
    lookup={Path(n).name:entry for index in sources.glob('11*.json') for n,entry in json.loads(index.read_text()).items()}
    for f in sources.iterdir():
        if f.suffix not in ('.bin','.gltf','.jpg','.png'):continue
        _,_,size,crc=lookup[f.name]
        assert f.stat().st_size==size and zlib.crc32(f.read_bytes())==crc,f.name
    assert {f.stem for f in sources.glob('*.gltf')}==expected
for r in records:
    p=root/'site/models'/(r['id']+'.glb')
    d,_=readglb(p)
    assert p.stat().st_size==r['bytes'] and d['asset']['extras']['sourceID']==r['id'],p.name
    assert not any(d.get(k) for k in ('images','textures','samplers')),p.name
    assert r['triangles']*3==sum(d['accessors'][q['indices']]['count'] for mesh in d['meshes'] for q in mesh['primitives']),p.name
    surveys={m['extras']['detail'] for m in d['materials']}
    assert len(surveys)==r['surveys'],p.name
    if sources.exists():
        original=json.loads((sources/(r['id']+'.gltf')).read_text())
        assert all((sources/b['uri']).is_file() for b in original['buffers']+original['images']),p.name
        assert surveys=={i['uri'] for i in original['images']},p.name

maps={}
for p in (root/'site/materials').glob('*.webp'):
    with Image.open(p) as im:
        im.load()
        assert im.format=='WEBP' and not {'exif','xmp'}&im.info.keys(),p.name
        maps[p.stem]=im.size
        if sources.exists():
            with Image.open(sources/'materials'/(p.stem+'.png')) as source:
                assert im.size==source.size and im.mode==source.mode,p.name
assert len(maps)>=26
if sources.exists():assert set(maps)=={p.stem for p in (sources/'materials').glob('*.png')}
for name in ['contact','ambient','relief','foyer','counter','tower','bay','bay-floor']:
    with gzip.open(root/'site/lighting'/(name+'.bin')) as f:
        assert len(f.read())>0,name

reflections=root/'site/reflections'
assert {f.stem for f in reflections.glob('*.cube')}==set(map(str,range(18)))
for f in reflections.glob('*.cube'):
    data=f.read_bytes()
    tag,x,y,z,n,*sizes=struct.unpack_from('<4s3fI6I',data)
    assert tag==b'OPR1' and 0<n<=2048 and len(data)==44+sum(sizes),f.name
    start=44
    for size in sizes:
        with Image.open(io.BytesIO(data[start:start+size])) as im:
            im.load()
            assert im.size==(n,n) and im.format=='WEBP' and not {'exif','xmp'}&im.info.keys(),f.name
        start+=size

def archive(name,quality):
    p=assets/name
    d,raw=readglb(p)
    extra=d['asset']['extras']
    assert d['nodes'][0]['name']=='PolyU Battleground'
    assert extra['quality']==quality and extra['units']=='metres',name
    assert len(d['scenes'])==1 and d['scene']==0,name
    names={n.get('name') for n in d['nodes']}
    if quality!='square':assert expected<=names,sorted(expected-names)
    triangles=sum(d['accessors'][q['indices'] if 'indices' in q else q['attributes']['POSITION']]['count']
                  for n in d['nodes'] if 'mesh' in n for q in d['meshes'][n['mesh']]['primitives'])
    assert triangles==3*extra['triangles'] and triangles>0,name
    images={}
    for img in d['images']:
        v=d['bufferViews'][img['bufferView']]
        offset=v.get('byteOffset',0)
        with Image.open(io.BytesIO(raw[offset:offset+v['byteLength']])) as im:
            assert Image.MIME[im.format]==img['mimeType'] and im.format in ('PNG','JPEG'),name
            images[img['name']]=im.size
            if quality!='preview' and img['name'] in maps:
                assert im.size==maps[img['name']],img['name']
            im.verify()
    if quality=='preview':
        assert 'KHR_mesh_quantization' in d['extensionsRequired'] and p.stat().st_size<100*1024**2,name
    else:
        assert 'Local occlusion' in images and any('normalTexture' in m for m in d['materials']),name
        assert any('occlusionTexture' in m for m in d['materials']),name
        assert any('TANGENT' in q['attributes'] for m in d['meshes'] for q in m['primitives']),name
    print(name,len(d['meshes']),'meshes',extra['triangles'],'triangles',len(images),'images')
    return d,images

if args.assets!=(root/'assets') or any(assets.glob('*.glb')):
    square,_=archive('PolyU-Battleground-Canopy.glb','square')
    asset,images=archive('PolyU-Battleground-City.glb','preview')
    assert len(asset['meshes'])>len(square['meshes'])
    if (assets/'PolyU-Battleground-City-HD.glb').exists():
        hd,detail=archive('PolyU-Battleground-City-HD.glb','detail')
        assert [(n.get('name'),n.get('mesh'),n.get('children')) for n in hd['nodes']]==[(n.get('name'),n.get('mesh'),n.get('children')) for n in asset['nodes']]
        assert set(images)<=set(detail)
        assert abs(hd['asset']['extras']['triangles']-asset['asset']['extras']['triangles'])<hd['asset']['extras']['triangles']*.001
for path in (root/'src',root/'site',root/'tools',root/'tests'):
    for file in path.rglob('*'):
        if file.suffix in ('.css','.html','.js','.svg','.txt','.py','.cjs','.json'):
            data=file.read_text()
            assert not re.search(r'/(?:Users|home)/[A-Za-z\d][^/\s]+/',data),file.name
            if file.suffix=='.html':assert 'name="generator"' not in data
print('Verified',dict(Counter(r['id'][0] for r in records)),len(maps),'materials')
if args.manifest:
    with (root/'docs/SHA256SUMS').open('w') as output:
        for sub in ['site']:
            for f in sorted((root/sub).rglob('*')):
                if f.is_file() and not f.name.startswith('.'):
                    output.write(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+str(f.relative_to(root))+'\n')
