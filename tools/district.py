from pathlib import Path
import argparse,concurrent.futures,json,struct,zlib
import numpy as np
import subprocess
from inspect_tiles import sources,directory,part

root=Path(__file__).resolve().parents[1]
raw=root/'sources'/'district'
models={
 'B3684418149':(1,34000),'I3642418117':(2,5800),'I3683918158':(2,1600),'I3687018275':(2,1100),
 'B3680218057':(3,4200),'B3632318089':(4,3500),'B3634918016':(4,1600),
 'B3648218041':(5,900),'B3648918066':(5,2200),'B3651118084':(5,2000),
 'B3654518003':(5,1200),'B3654518061':(5,180),'B3656518146':(6,200),'B3665718092':(6,1000),
 'B3619418096':(7,750),'B3619418238':(7,1450),'B3621918171':(7,1250)
}

def unpack(url,entry):
    offset,size,length,crc=entry
    data=b''.join(part(url,f'{start}-{min(offset+size+255,start+599999)}')[1] for start in range(offset,offset+size+256,600000))
    h=struct.unpack_from('<IHHHHHIIIHH',data)
    if h[0]!=0x04034b50:raise ValueError('Archive header')
    start=30+h[-1]+h[-2]
    payload=data[start:start+size]
    if h[3]==8:payload=zlib.decompress(payload,-15)
    if len(payload)!=length or zlib.crc32(payload)!=crc:raise ValueError('Archive CRC')
    return payload

def verify(download):
    raw.mkdir(exist_ok=True)
    urls=sources() if download else {}
    files={}
    jobs=[]
    for key in ('11-NW-25C','11-NW-25D'):
        index=raw.parent/(key+'.json')
        if download and not index.exists():index.write_text(json.dumps(directory(urls[key])))
        for name,entry in json.loads(index.read_text()).items():
            path=raw/Path(name).name
            code=path.stem[:11]
            if code not in models or path.suffix not in ('.bin','.gltf'):continue
            if path.suffix=='.gltf':files[code]=path
            if path.exists() and path.stat().st_size==entry[2] and zlib.crc32(path.read_bytes())==entry[3]:continue
            if not download:raise ValueError(f'{path.name} missing or invalid CRC')
            jobs.append((path,urls[key],entry))
    def task(job):
        path,url,entry=job
        data=unpack(url,entry)
        tmp=path.with_suffix(path.suffix+'.part')
        tmp.write_bytes(data)
        tmp.replace(path)
    with concurrent.futures.ThreadPoolExecutor(3) as pool:list(pool.map(task,jobs))
    if set(files)!=set(models):raise ValueError('Incomplete district')
    return files

def triangles(path):
    desc=json.loads(path.read_text())
    data=path.with_suffix('.bin').read_bytes()
    def read(key):
        a=desc['accessors'][key]
        v=desc['bufferViews'][a['bufferView']]
        size={'VEC3':3,'SCALAR':1}[a['type']]
        return np.frombuffer(data,dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']],offset=v.get('byteOffset',0)+a.get('byteOffset',0),count=a['count']*size).reshape(-1,size)
    mat=np.array(desc['nodes'][0]['matrix']).reshape(4,4).T
    mat[:3,3]-=[836560,0,-818350]
    buffers=[]
    for mesh in desc['meshes']:
        for p in mesh['primitives']:
            v=read(p['attributes']['POSITION'])@mat[:3,:3].T+mat[:3,3]
            buffers.append(v[read(p['indices']).reshape(-1,3)])
    return np.concatenate(buffers)

def cut(t,lo,hi):
    parts=[]
    mask=((t.min(1)<hi)&(t.max(1)>lo)).all(1)
    for polygon in t[mask]:
        ring=list(polygon)
        for dim in range(3):
            for sign,edge in [(1,lo[dim]),(-1,hi[dim])]:
                inside,outside=[],[]
                for i,b in enumerate(ring):
                    a=ring[i-1]
                    ia,ib=(a[dim]-edge)*sign>0,(b[dim]-edge)*sign>0
                    if ia!=ib:
                        cross=a+(b-a)*((edge-a[dim])/(b[dim]-a[dim]))
                        inside.append(cross)
                        outside.append(cross)
                    (inside if ib else outside).append(b)
                for j in range(1,len(outside)-1):parts.append([outside[0],outside[j],outside[j+1]])
                ring=inside
    return np.concatenate([t[~mask],np.array(parts).reshape(-1,3,3)])

def weld(t):
    pos,ix=np.unique(t.reshape(-1,3),axis=0,return_inverse=True)
    ix=ix.reshape(-1,3)
    keep=(ix!=np.roll(ix,1,axis=1)).all(1)
    return pos,ix[keep].astype(np.int32)

def reduce_mesh(t,limit):
    pos,ix=weld(t.round(3))
    if len(ix)<=limit:return pos[ix]
    data=struct.pack('<II',len(pos),limit)+pos.astype('<f4').tobytes()+ix.astype('<u4').tobytes()
    reduced=subprocess.check_output(['node',root/'tools/district-mesh.js'],cwd=root,input=data)
    return pos[np.frombuffer(reduced,dtype='<u4').reshape(-1,3)]

def measure(t):
    a,b,c=t.transpose(1,0,2)
    area=np.cross(b-a,c-a)
    directional=np.sum(np.abs(area),axis=0)
    total=np.linalg.norm(area,axis=1).sum()
    return np.r_[total,directional]*.5

def check_shape(key,source,reduced):
    source=np.rint(source*[50,200,50])/[50,200,50]
    reduced=np.rint(reduced*[50,200,50])/[50,200,50]
    dimensions=lambda p:np.array([p.min((0,1)),p.max((0,1))])
    drift=np.max(np.abs(dimensions(source)-dimensions(reduced)))
    ref=measure(source)
    ratio=np.abs(measure(reduced)-ref)/np.maximum(ref,1)
    if drift>.021 or ratio[0]>.0075 or max(ratio[1:])>.025:
        raise ValueError(f'{key}: extent drift {drift}, area drift {ratio}')
    return ratio[0]

def ground():
    t=np.concatenate([triangles(f) for f in sorted(raw.parent.glob('T*.gltf'))])
    t=t[((t.min(1)[:,[0,2]]<=300)&(t.max(1)[:,[0,2]]>=-300)).all(1)]
    base=np.full((301,301),-65,dtype=np.int16)
    sample(t,base,2,300)
    return base.astype('<i2').tobytes()

def sample(t,base,step,radius):
    p=t[:,:,[0,2]]
    lower=np.maximum(0,np.ceil((p.min(1)+radius)/step)).astype(int)
    upper=np.minimum(len(base)-1,np.floor((p.max(1)+radius)/step)).astype(int)
    spans=np.maximum(0,upper-lower+1)
    size=spans[:,0]*spans[:,1]
    cells=np.repeat(np.arange(len(size)),size)
    offset=np.arange(len(cells))-np.repeat(size.cumsum()-size,size)
    x=lower[cells,0]+offset%spans[cells,0]
    z=lower[cells,1]+offset//spans[cells,0]
    a,b,c=t[cells].transpose(1,0,2)
    x0=x*step-radius-a[:,0]
    z0=z*step-radius-a[:,2]
    b-=a
    c-=a
    det=b[:,0]*c[:,2]-b[:,2]*c[:,0]
    det[np.abs(det)<1e-10]=np.nan
    u=(x0*c[:,2]-z0*c[:,0])/det
    v=(z0*b[:,0]-x0*b[:,2])/det
    ok=(u>=-.0001)&(v>=-.0001)&(u+v<=1.0001)
    height=a[:,1]+b[:,1]*u+c[:,1]*v
    base[z[ok],x[ok]]=np.rint(100*height[ok]).astype(np.int16)

def pack(files,target):
    result=bytearray(b'OPD1'+struct.pack('<I',len(files)))
    count=0
    for key,(style,limit) in models.items():
        t=triangles(files[key])
        n=len(t)
        source=t
        t=reduce_mesh(t,limit)
        area_error=check_shape(key,source,t)
        if style==1:
            t=cut(t,[145,9.38,67.79],[178.65,12.18,73.8])
        q=np.rint(t*[50,200,50])
        if not np.isfinite(q).all() or np.abs(q).max()>32767:raise ValueError(key)
        points,faces=weld(q.astype('<i2'))
        if len(points)>65535:raise ValueError(key)
        result.extend(struct.pack('<III',style,len(points),len(faces)))
        result.extend(points.tobytes())
        result.extend(faces.astype('<u2').tobytes())
        count+=len(faces)
        print(key,n,len(faces),f'area {area_error:.3%}')
    result.extend(ground())
    print('district',count,len(result))
    temporary=target.with_suffix('.part')
    temporary.write_bytes(result)
    temporary.replace(target)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--fetch',action='store_true')
    parser.add_argument('--output',type=Path,default=root/'site'/'district.bin')
    options=parser.parse_args()
    pack(verify(options.fetch),options.output)
