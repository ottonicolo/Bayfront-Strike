from pathlib import Path
import numpy as np
import json

class Assembly:
    def __init__(self,directory):
        path=Path(directory)
        self.doc=json.loads((path/'campus.json').read_text())
        self.data=np.memmap(path/'campus.bin',dtype='u1',mode='r')
        if self.data.size!=self.doc['bytes']:raise ValueError('Invalid assembly size')
    def read(self,desc):
        dtype={'Uint8Array':'u1','Int8Array':'i1','Uint16Array':'<u2','Int16Array':'<i2','Uint32Array':'<u4','Float32Array':'<f4'}[desc['type']]
        return np.frombuffer(self.data,dtype=dtype,count=desc['length'],offset=desc['start'])
    def walk(self):
        for n in self.doc['nodes']:
            g=self.doc['geometries'][n['geo']]
            m=self.doc['materials'][n['mat']]
            yield n,g,m
    def triangles(self,filter_node=None):
        for n,g,m in self.walk():
            if filter_node and not filter_node(n,m):continue
            x=self.read(g['position']).reshape(-1,3)
            idx=self.read(g['index']) if 'index' in g else np.arange(len(x))
            idx=idx.reshape(-1,3)
            world=np.array(n['matrix'],np.float32).reshape(4,4)
            transforms=self.read(n['instances']).reshape(-1,4,4)@world if n['instances'] else [world]
            for transform in transforms:
                coords=x@transform[:3,:3]+transform[3,:3]
                yield coords[idx]
def casts(n,m):
    if m['mask']>.02 or m['transparent'] or n['name'].endswith('grass blades'):return False
    if not n['shadows'] and not n['isSolid'] and m['kind']=='MeshBasicMaterial':return False
    return True
def plan_triangles(directory):
    c,s=np.cos(.27053),np.sin(.27053)
    transform=np.array([[c,0,-s],[0,1,0],[s,0,c]],np.float32)
    scene=Assembly(directory)
    for tri in scene.triangles(casts):
        v=(tri.reshape(-1,3)@transform).reshape(-1,3,3)
        keep=(v[:,:,0].min(1)<219)&(v[:,:,0].max(1)>-251)&(v[:,:,2].min(1)<266)&(v[:,:,2].max(1)>-323)
        if np.any(keep):yield v[keep]
