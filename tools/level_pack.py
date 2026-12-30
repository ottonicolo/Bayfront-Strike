from pathlib import Path
import json,struct,gzip,zlib
import numpy as np

site=Path(__file__).resolve().parents[1]/'site'
def save(name,raw):
    codec=zlib.compressobj(9,zlib.DEFLATED,-15)
    packed=b'\x1f\x8b\x08\x00\0\0\0\0\x02\xff'+codec.compress(raw)+codec.flush()+struct.pack('<II',zlib.crc32(raw),len(raw))
    if gzip.decompress(packed)!=raw:raise ValueError('Packing failed')
    (site/name).write_bytes(packed)
    print(name,len(raw),len(packed))

def payload():
    chunks=[]
    models=[]
    for path in sorted((site/'models').glob('*.glb')):
        raw=path.read_bytes()
        size=struct.unpack_from('<I',raw,12)[0]
        doc=json.loads(raw[20:20+size])
        base=size+28
        def read(i,width):
            a=doc['accessors'][i]
            view=doc['bufferViews'][a['bufferView']]
            where=base+view.get('byteOffset',0)+a.get('byteOffset',0)
            fmt={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]
            if 'byteStride' in view:raise ValueError('Unexpected stride')
            return np.frombuffer(raw,fmt,a['count']*width,where).reshape(-1,width)
        parts=[]
        if len(doc['meshes'])!=1 or len(doc['nodes'])!=2:raise ValueError('Scene layout')
        for p in doc['meshes'][0]['primitives']:
            pt=read(p['attributes']['POSITION'],3)
            normal=read(p['attributes']['NORMAL'],3)
            indices=read(p['indices'],1)
            if len(pt)!=len(normal) or indices.max()>=len(pt):raise ValueError('Invalid geometry')
            m=doc['materials'][p['material']]
            parts.append([m['name'],m['extras']['detail'],len(pt),len(indices)])
            for arr in (np.rint(pt*1024),indices):
                delta=np.diff(arr.astype('<i4'),axis=0,prepend=np.zeros_like(arr[:1],dtype='<i4'))
                chunks.append(delta.view('u1').T.copy().tobytes())
            chunks.append(np.rint(np.clip(normal,-1,1)*127).astype('i1').T.copy().tobytes())
        models.append([path.stem,doc['nodes'][0]['matrix'],parts])
    header=json.dumps(models,separators=(',',':')).encode()
    save('city.bin',struct.pack('<I',len(header))+header+b''.join(chunks))

def light():
    raw=gzip.decompress((site/'lighting'/'ambient.bin').read_bytes())
    src=np.frombuffer(raw,'u1').reshape(96,320,2,240,2)
    reduced=np.rint(src.mean(axis=(2,4))/4.).clip(0,63).astype('u1')
    save('bounce.bin',(reduced*4).tobytes())

if __name__=='__main__':
    payload()
    light()
