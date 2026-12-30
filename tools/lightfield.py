from geometry import root, np
from baked_scene import plan_triangles
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
from pathlib import Path
import time,sys,gzip
from concurrent.futures import ProcessPoolExecutor

size=(480,640,96)
minimum=(-198,-264)
step=.75
offset=.27053
scene=None
mesh=None
def setup(path):
    global scene,mesh
    data=np.load(path,mmap_mode='r')
    scene=EmbreeScene()
    mesh=TriangleMesh(scene,data)

def exposure(index):
    w,d,_=size
    z,x=np.mgrid[:d,:w]
    x=x.ravel();z=z.ravel()
    y=(index+.5)*.5 if index<48 else 24+(index-47.5)*1.5
    points=np.empty((w*d,3),np.float32)
    points[:,0]=minimum[0]+step*(x+.5)
    points[:,1]=y
    points[:,2]=minimum[1]+step*(z+.5)
    sky=np.zeros(w*d,np.float32)
    origin=points.copy()
    a=np.arange(28)+.5
    height=(a/len(a))**.86
    width=np.sqrt(1-height**2)
    for i,(h,l) in enumerate(zip(height,width)):
        angle=i*2.39996323
        ray=np.array([l*np.cos(angle),h,l*np.sin(angle)],np.float32)
        dist=scene.run(origin,ray[None,:],query='DISTANCE')
        sky+=np.where(dist>=120,1.,1.-7.4/(7.4+np.minimum(120,dist)))
    return np.round(sky*(255/len(a))).clip(0,255).astype('u1').reshape(d,w)

def bake(directory,output,workers=4):
    directory.mkdir(parents=True,exist_ok=True)
    data=np.vstack(list(plan_triangles(directory)))
    source_file=directory/'ambient.npy'
    np.save(source_file,data)
    print(data.shape,flush=True)
    start=time.time()
    output.parent.mkdir(exist_ok=True,parents=True)
    with ProcessPoolExecutor(workers,initializer=setup,initargs=(source_file,)) as pool:
        with open(directory/'ambient.bin','wb') as f:
            with gzip.GzipFile(filename='',fileobj=f,mode='wb',compresslevel=7,mtime=0) as writer:
                for i,p in enumerate(pool.map(exposure,range(size[2]))):
                    if i%4==0:print(i,round(float(p.mean()),1),round(time.time()-start,2),flush=True)
                    writer.write(p.tobytes())
    out=(directory/'ambient.bin').read_bytes()
    assert len(gzip.decompress(out))==np.prod(size)
    output.write_bytes(out)
    print(len(out),flush=True)
if __name__=='__main__':
    bake(Path(sys.argv[1]),root/'site'/'lighting'/'ambient.bin',int(sys.argv[2]) if len(sys.argv)>2 else 4)
