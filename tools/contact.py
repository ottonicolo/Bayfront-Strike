from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
import numpy as np
import gzip,time,sys
from geometry import root
from lightfield import minimum

field=None
mesh=None
width=3840
height=5120
def setup(path):
    global field,mesh
    field=EmbreeScene()
    mesh=TriangleMesh(field,np.load(path,mmap_mode='r'))

def probe(offset,cols,rows,level):
    step=360./cols
    z,x=np.mgrid[offset:offset+rows,:cols]
    points=np.empty((rows*cols,3),np.float32)
    points[:,0]=minimum[0]+step*(x.ravel()+.5)
    points[:,1]=level
    points[:,2]=minimum[1]+step*(z.ravel()+.5)
    down=np.array([[0.,-1.,0.]],np.float32)
    dist=field.run(points,down,query='DISTANCE')
    base=level-dist
    ok=(dist<9)&(base>-.25)
    if level>16:ok&=base>13.65
    if 12<level<16:ok&=base>7.25
    origin=points[ok]
    if not origin.size:return np.zeros((rows,cols,2),'u1')
    origin[:,1]=base[ok]+.025
    sky=np.zeros(len(origin),np.float32)
    samples=55 if cols==width else 34
    for i in range(samples):
        y=((i+.5)/samples)**.78
        r=np.sqrt(1.-y*y)
        a=i*2.39996323
        ray=np.array([[r*np.cos(a),y,r*np.sin(a)]],np.float32)
        d=field.run(origin,ray,query='DISTANCE')
        sky+=np.square(1./(1.+1.09*np.minimum(25.,d)))
    out=np.zeros((cols*rows,2),'u1')
    out[ok,0]=np.rint(sky*255./samples).clip(0,255).astype('u1')
    out[ok,1]=np.rint((origin[:,1]-.025)*12.).clip(0,255).astype('u1')
    return out.reshape(rows,cols,2)

def piece(index):
    if index<height:return probe(index,width,32,14.68)
    i=index-height
    return np.concatenate((probe(i,width//2,32,8.69),probe(i,width//2,32,20.7)),axis=1)

def bake(directory,output,workers):
    start=time.time()
    scene=directory/'ambient.npy'
    if not scene.exists():raise ValueError('Bake the light field first')
    result=directory/'contact.bin'
    with ProcessPoolExecutor(workers,initializer=setup,initargs=(scene,)) as pool:
        with open(result,'wb') as f:
            with gzip.GzipFile(filename='',fileobj=f,mode='wb',compresslevel=6,mtime=0) as binary:
                for i,buf in enumerate(pool.map(piece,range(0,height*3//2,32))):
                    if i%10==0:print(i,round(time.time()-start,1),flush=True)
                    binary.write(buf.tobytes())
    data=result.read_bytes()
    if len(gzip.decompress(data))!=width*height*3:raise ValueError('Invalid contact atlas')
    output.write_bytes(data)
    print(len(data),round(time.time()-start,1),flush=True)
if __name__=='__main__':bake(Path(sys.argv[1]),root/'site'/'lighting'/'contact.bin',int(sys.argv[2]) if len(sys.argv)>2 else 4)
