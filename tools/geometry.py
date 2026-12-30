from pathlib import Path
import json,numpy as np
root=Path(__file__).resolve().parents[1]
def file(f):
    d=json.loads(f.read_text())
    b=f.with_suffix('.bin').read_bytes()
    def read(i):
        e=d['accessors'][i];buf=d['bufferViews'][e['bufferView']]
        count={'VEC3':3,'VEC2':2,'SCALAR':1}[e['type']]
        a=np.frombuffer(b,dtype={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[e['componentType']],offset=buf.get('byteOffset',0)+e.get('byteOffset',0),count=e['count']*count)
        return a.reshape(-1,count) if count>1 else a
    M=np.array(d['nodes'][0]['matrix']).reshape(4,4).T;M[:3,3]-=np.array([836560,0,-818350])
    for mesh in d['meshes']:
        for p in mesh['primitives']:
            v=read(p['attributes']['POSITION'])@M[:3,:3].T+M[:3,3]
            i=read(p['indices']).reshape(-1,3)
            n=read(p['attributes']['NORMAL'])@M[:3,:3].T
            uv=read(p['attributes']['TEXCOORD_0'])
            mat=d['materials'][p['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
            img=d['images'][d['textures'][mat]['source']]['uri']
            yield v,i,n,uv,img
