from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
from baked_scene import Assembly,casts
import numpy as np
import gzip,sys,time

root=Path(__file__).resolve().parents[1]
shape=(176,144,72)
origin=(-.875,-6.75,10.986)
scene=None
mesh=None

def setup(folder):
    global scene,mesh
    assembly=Assembly(folder)
    def cafe(n,m):
        return 'FGHJ Courtyard' in n['name'] and casts(n,m) and not m['transparent']
    c,s=np.cos(.27053),np.sin(.27053)
    ax,az=np.array([6.71,-6.58])/np.hypot(6.71,6.58)
    plan=np.array([[c,0,-s],[0,1,0],[s,0,c]],'f')
    frame=np.array([[ax,0,-az],[0,1,0],[az,0,ax]],'f')
    triangles=np.vstack(list(assembly.triangles(cafe)))@plan
    faces=(triangles-np.array([-75.42,0,83.13],'f'))@frame
    assert len(faces)>10000
    scene=EmbreeScene()
    mesh=TriangleMesh(scene,faces.astype('f'))

def lights():
    for i in range(4):
        x=1.48+i*2.147
        for offset in (-.548,0,.548):
            yield [x+offset,14.414,-1.241],.639,2
            yield [x+offset,14.444,-4.118],.756,1
            yield [x+offset,13.399,-1.208],.142,3
    for i in range(12):
        x=.387+i*.781
        yield [x,13.931,.099],.175,3
        yield [x,14.484,.094],.16,2

def slice_light(k):
    u,v,_=shape
    y=origin[2]+(k+.5)/16.
    z,x=np.mgrid[:v,:u]
    pts=np.stack([origin[0]+(x.ravel()+.5)/16.,np.full(u*v,y),origin[1]+(z.ravel()+.5)/16.],axis=1).astype('f')
    values=np.zeros((len(pts),4),'f')
    for j in range(38):
        h=(j+.5)/19.-1.
        r=np.sqrt(1.-h*h)
        a=j*2.399963
        ray=np.array([[r*np.sin(a),h,r*np.cos(a)]],'f')
        d=np.minimum(2.5,scene.run(pts,ray,query='DISTANCE'))
        values[:,0]+=d/(d+.144)
    values[:,0]=np.minimum(1.,values[:,0]/31.73)
    for lamp,power,kind in lights():
        to=np.array(lamp,'f')-pts
        d2=np.einsum('ij,ij->i',to,to)
        d=np.sqrt(d2)+1.e-6
        to/=d[:,None]
        hit=scene.run(pts,to,query='DISTANCE')
        cosine=np.maximum(.07,-to[:,2]) if kind==3 or lamp[2]>0 else np.maximum(.05,to[:,1])
        values[:,kind]+=power*cosine*(hit>d-.007)/(.258+d2)
    values[:,1:]=1.-np.exp(-.937*values[:,1:])
    return np.rint(np.clip(values,0.,1.)*255.).astype('u1')

def bake(folder,workers):
    t=time.monotonic()
    path=root/'site/lighting/counter.bin'
    with ProcessPoolExecutor(workers,initializer=setup,initargs=(folder,)) as pool:
        raw=np.stack(list(pool.map(slice_light,range(shape[-1]))))
    data=gzip.compress(raw.tobytes(),compresslevel=7,mtime=0)
    if len(gzip.decompress(data))!=np.prod(shape)*4:raise ValueError('Invalid counter illumination')
    path.write_bytes(data)
    print(raw.shape,len(data),np.round(np.mean(raw,axis=(0,1)),2),round(time.monotonic()-t,2))

if __name__=='__main__':bake(Path(sys.argv[1]),int(sys.argv[2]) if len(sys.argv)>2 else 4)
