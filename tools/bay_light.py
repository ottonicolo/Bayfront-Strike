from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
import numpy as np
import gzip,io,struct,subprocess,sys,time

root=Path(__file__).resolve().parents[1]
origin=np.array([491.6,8.8,29.0],'f')
nx,nz,ny=288,432,60
step=.2
detail=5
tau=2.399963229728653

def read(stream):
    size=struct.unpack('<I',stream.read(4))[0]
    return np.frombuffer(stream.read(size),'<f4').reshape(-1,3,3)

def init(data):
    global cells,slab,lights,tree,watts,geo,base
    stream=io.BytesIO(data)
    raw,floor,emission=[read(stream) for i in range(3)]
    cells=EmbreeScene()
    slab=EmbreeScene()
    geo=TriangleMesh(cells,np.concatenate([raw,floor]))
    base=TriangleMesh(slab,floor.copy())
    centers=emission.mean(1)
    cross=np.cross(emission[:,1]-emission[:,0],emission[:,2]-emission[:,0])
    mask=(np.abs(cross[:,1])>.001)&(((centers[:,1]>12.8)&(centers[:,1]<14.91))|((centers[:,1]>18.1)&(centers[:,1]<20.2)))
    lights=centers[mask].copy()
    lights[:,1]-=.035
    tree=cKDTree(lights)
    watts=np.minimum(.32,np.abs(cross[mask,1])*.5+.013)

def field(k):
    z,x=np.mgrid[:nz,:nx]
    p=np.stack([x.ravel(),np.full(nx*nz,k),z.ravel()],axis=1).astype('f')
    p=origin+(p+.5)*step
    ambient=np.zeros(len(p),'f')
    for j in range(56):
        y=(j+.5)/28-1
        r=np.sqrt(1-y*y)
        ray=np.array([[np.sin(j*tau)*r,y,np.cos(j*tau)*r]],'f')
        d=np.minimum(3.4,cells.run(p,ray,query='DISTANCE'))
        ambient+=d/(.46+d)
    ambient/=56.
    inside=ambient<.852
    points=p[inside]
    _,indices=tree.query(points,16,distance_upper_bound=6.7)
    illum=np.zeros(len(points),'f')
    for ids in indices.T:
        valid=ids<len(lights)
        ids=ids[valid]
        pos=points[valid]
        diff=lights[ids]-pos
        length=np.linalg.norm(diff,axis=1)+1.e-5
        diff/=length[:,None]
        power=watts[ids]*np.maximum(.01,diff[:,1])/(.63+length*length)
        if len(pos):illum[valid]+=power*(cells.run(pos,diff,query='DISTANCE')>length-.01)
    energy=np.clip((ambient-.27)*1.36,0,.756)
    energy[inside]+=.325*(1-np.exp(-4.3*illum))
    return energy.reshape(nz,nx)

def contact(item):
    layer,offset=item
    w=nx*detail
    z,x=np.mgrid[offset:offset+72,:w]
    p=np.stack([origin[0]+(x.ravel()+.5)*step/detail,np.full(x.size,11.8 if layer==0 else 16.6),origin[2]+(z.ravel()+.5)*step/detail],axis=1).astype('f')
    height=slab.run(p,np.array([[0,-1,0]],'f'),query='DISTANCE')
    mask=height<2.91
    p=p[mask]
    p[:,1]+=.016-height[mask]
    occlusion=np.zeros(len(p),'f')
    if len(p):
        for j in range(80):
            u=(j+.5)/80
            t=j*tau
            ray=np.array([[np.cos(t)*np.sqrt(u),np.sqrt(1-u),np.sin(t)*np.sqrt(u)]],'f')
            d=np.minimum(1.86,cells.run(p,ray,query='DISTANCE'))
            occlusion+=np.maximum(0.,.41/(d+.41)-.18)
    out=np.zeros(x.size,'f')
    out[mask]=np.clip(occlusion*(1.68/80),0,.865)
    return out.reshape(72,w)

def save(name,data):
    packed=np.round(np.clip(data,0,1)*127).astype('u1')*2
    payload=gzip.compress(packed.tobytes(),compresslevel=8,mtime=0)
    target=root/'site'/'lighting'/(name+'.bin')
    target.with_suffix('.part').write_bytes(payload)
    target.with_suffix('.part').replace(target)
    print(name,packed.shape,len(payload),flush=True)

def bake(threads):
    t=time.monotonic()
    data=subprocess.check_output(['node','tools/bay-light.js'],cwd=root)
    with ProcessPoolExecutor(threads,initializer=init,initargs=(data,)) as pool:
        field3d=np.stack(list(pool.map(field,range(ny))))
        save('bay',gaussian_filter(field3d,.54))
        patches=[(layer,k) for layer in range(2) for k in range(0,nz*detail,72)]
        flat=np.vstack(list(pool.map(contact,patches)))
        save('bay-floor',gaussian_filter(flat,.69))
    print('HHB lighting',round(time.monotonic()-t,1),'s',flush=True)

if __name__=='__main__':bake(int(sys.argv[1]) if len(sys.argv)>1 else 4)
