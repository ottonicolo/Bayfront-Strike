from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
from baked_scene import Assembly,casts
import numpy as np
import gzip,sys,time
root=Path(__file__).resolve().parents[1]
tower='--tower' in sys.argv
shape=(256,92,64) if tower else (256,144,66)
origin=(-12.5,8.64,12.) if tower else (19.54,51.58,11.1)
step=.10625 if tower else .0625
label='podium hall' if tower else 'podium foyer'
asset='tower.bin' if tower else 'foyer.bin'
scene=None
mesh=None

def setup(folder):
    global scene,mesh
    assembly=Assembly(folder)
    def indoor(n,m):
        return label in n['name'] and casts(n,m) and not m['transparent']
    c=np.cos(.27053)
    s=np.sin(.27053)
    matrix=np.array([[c,0,-s],[0,1,0],[s,0,c]],'f')
    tiles=np.vstack(list(assembly.triangles(indoor)))@matrix
    assert len(tiles)>2000
    scene=EmbreeScene()
    mesh=TriangleMesh(scene,tiles.astype('f'))

def lamps():
    if tower:
        a=np.arctan2(-.102,30.395)
        c,s=np.cos(a),np.sin(a)
        def at(x,h,z):
            return [-13.995+c*x-s*z,h,15.71+s*x+c*z]
        for z in (-1.12,-3.39,-5.52):
            for j in range(12):yield at(3.5+j*2.164,18.164,z),1.47
        for center,width in ((7.405,10.677),(22.943,10.095)):
            for j in range(12):yield at(center+(j-5.5)*width/12,17.446,-5.796),.342
        for x in (4.18,9.65,20.79,25.341):
            for h in (14.29,14.67):yield at(x,h,-5.954),.361
        for x in (6.31,15.4,24.49):
            for j in range(5):yield at(x+(j-2)*.755,15.147,.815),.395
        return
    for i in range(0,24,3):
        for j in (2,6,10):
            yield [19.964+i*.637,14.941,52.272+.63*j],1.
    for j in range(18):
        a=j*np.pi/9.
        yield [26.214+np.sin(a)*2.02,14.302,56.065+np.cos(a)*2.02],.482
    for i in range(7):
        yield [28.718,12.207,52.768+i*1.108],.196
    for i in range(6):
        yield [19.533,14.884,52.686+i*1.256],.629

def slice_light(k):
    u,v,_=shape
    y=origin[2]+(k+.5)*step
    z,x=np.mgrid[:v,:u]
    xyz=np.stack([origin[0]+(x.ravel()+.5)*step,np.full(u*v,y),origin[1]+(z.ravel()+.5)*step],axis=1).astype('f')
    illum=np.zeros((u*v,4),'f')
    for j in range(56):
        h=(j+.5)/28.-1
        r=np.sqrt(1-h*h)
        t=2.399963*j
        ray=np.array([[r*np.sin(t),h,r*np.cos(t)]],'f')
        dist=np.minimum(scene.run(xyz,ray,query='DISTANCE'),3.)
        illum[:,0]+=dist/(dist+.32)
    illum[:,0]=np.clip(illum[:,0]/(56*.749),0,1)
    for position,radiance in lamps():
        diff=np.subtract(np.array(position,'f'),xyz)
        d2=np.einsum('ij,ij->i',diff,diff)
        d=np.sqrt(d2)+1e-5
        diff/=d[:,None]
        hit=scene.run(xyz,diff,query='DISTANCE')
        cone=np.maximum(.015,diff[:,1]+.035)
        if tower and radiance==.361:cone=np.maximum(.038,-diff[:,2])
        power=cone*radiance/(1.19+d2)*(hit>d-.006)
        illum[:,1]+=power
        illum[:,2]+=power*diff[:,0]
        illum[:,3]+=power*diff[:,2]
    illum[:,2:]=.5+illum[:,2:]/(2.*np.maximum(.0004,illum[:,1,None]))
    illum[:,1]=1.-np.exp(-illum[:,1]*.93)
    return np.round(illum*255).clip(0,255).astype('u1').reshape(v,u,4)

def bake(folder,workers):
    start=time.monotonic()
    output=root/'site/lighting'/asset
    with ProcessPoolExecutor(workers,initializer=setup,initargs=(folder,)) as pool:
        with open(folder/asset,'wb') as raw:
            with gzip.GzipFile(filename='',fileobj=raw,mode='wb',compresslevel=7,mtime=0) as out:
                for k,array in enumerate(pool.map(slice_light,range(shape[-1]))):
                    if k%12==0:print(k,np.round(array.mean(axis=(0,1)),1),round(time.monotonic()-start,2),flush=True)
                    out.write(array.tobytes())
    packed=(folder/asset).read_bytes()
    assert len(gzip.decompress(packed))==np.prod(shape)*4
    output.write_bytes(packed)
    print(label,len(packed),round(time.monotonic()-start,2),flush=True)

if __name__=='__main__':
    bake(Path(sys.argv[1]),int(sys.argv[2]) if len(sys.argv)>2 else 4)
