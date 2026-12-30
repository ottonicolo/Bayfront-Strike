from pathlib import Path
import json,subprocess
import numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components
from fast_simplification import simplify
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh

root=Path(__file__).resolve().parents[1]
step=.039
def skeleton():
    js="""import {specimens} from './src/specimens.js'
const paths=[]
specimens(null,null,false,null,paths)
console.log(JSON.stringify(paths))
"""
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=root))

def sdf(wood):
    points=np.concatenate(wood)
    p=points[:,:3]
    width=points[:,3:]+.29
    base=(p-width).min(0)
    shape=np.ceil(((p+width).max(0)-base)/step).astype(int)+1
    distance=np.full(shape,3,np.float32)
    for branch in wood:
        b=np.array(branch,np.float32)
        pad=b[:,3:]+.22
        start=((b[:,:3]-pad).min(0)-base)//step
        end=np.ceil(((b[:,:3]+pad).max(0)-base)/step)
        lo=start.astype(int)
        hi=end.astype(int)
        block=np.full(hi-lo,3,np.float32)
        origin=base+lo*step
        for left,right in zip(b,b[1:]):
            a=left[:3]
            v=right[:3]-a
            r=max(left[3],right[3])+.17
            low=np.floor((np.minimum(a,right[:3])-origin-r)/step).astype(int)
            high=np.ceil((np.maximum(a,right[:3])-origin+r)/step).astype(int)
            box=tuple(slice(max(0,i),min(j+1,h)) for i,j,h in zip(low,high,block.shape))
            x,y,z=[(d*step+o-c).astype(np.float32) for d,o,c in zip(np.ogrid[box],origin,a)]
            t=np.clip((x*v[0]+y*v[1]+z*v[2])/np.dot(v,v),0,1)
            line=left[3]+t*(right[3]-left[3])
            d=np.sqrt((x-v[0]*t)**2+(y-v[1]*t)**2+(z-v[2]*t)**2)-line
            np.minimum(block[box],d,out=block[box])
        box=tuple(slice(i,j) for i,j in zip(lo,hi))
        other=distance[box]
        blend=min(.153,b[0,3]*.72)
        other[:]=np.minimum(other,block)-np.maximum(0,blend-np.abs(other-block))**2/(4*blend)
    x,y,z=[(q*step+o).astype(np.float32) for q,o in zip(np.ogrid[tuple(slice(n) for n in shape)],base)]
    distance+=.013*np.sin(x*17.1+y*2+np.sin(z*11.2))*np.cos(z*15.3+y*3.2)
    distance+=.0075*np.sin(z*27+y*1.91)*np.cos(x*19.47-y*.88)
    verts,faces,_,_=marching_cubes(distance,0,spacing=[step]*3,allow_degenerate=False)
    verts+=base
    verts,faces=simplify(verts.copy(),faces.copy(),target_count=22800,agg=6)
    edges=csr_matrix((np.ones(faces.size,'i'),(faces.reshape(-1),faces[:,[1,2,0]].reshape(-1))),shape=(len(verts),len(verts)))
    _,labels=connected_components(edges,directed=False)
    keep=np.argmax(np.bincount(labels))
    ids,compact=np.unique(faces[labels[faces[:,0]]==keep].ravel(),return_inverse=True)
    verts=verts[ids]
    coords=(verts-base).T/step
    delta=np.eye(3)*.95
    grad=np.stack([map_coordinates(distance,coords+t[:,None],order=1)-map_coordinates(distance,coords-t[:,None],order=1) for t in delta],axis=1)
    grad/=np.maximum(np.linalg.norm(grad,axis=1,keepdims=True),1e-10)
    return verts.astype('f'),compact.reshape(-1,3).astype('i'),grad.astype('f')

def normals(points,faces):
    p0,p1,p2=points[faces].transpose((1,0,2))
    normal=np.cross(p1-p0,p2-p0)
    lengths=np.linalg.norm(normal,axis=1)
    if np.sum(normal*p0)<0:
        faces=faces[:,::-1].copy()
        normal=-normal
    valid=lengths>1e-9
    normal=normal[valid]/lengths[valid,None]
    faces=faces[valid]
    per_vertex=np.zeros_like(points)
    for i in range(3):np.add.at(per_vertex,faces[:,i],normal)
    per_vertex/=np.maximum(np.linalg.norm(per_vertex,axis=1,keepdims=True),1e-10)
    return faces,per_vertex,normal

def ambient(pos,n,faces):
    scene=EmbreeScene()
    mesh=TriangleMesh(scene,pos[faces])
    light=np.full(len(pos),.0,'f')
    weights=np.zeros_like(light)
    for i in range(60):
        y=(i+.5)/30.-1
        a=i*2.399963
        ray=np.array([np.sin(a)*(1-y*y)**.5,y,np.cos(a)*(1-y*y)**.5],'f')
        w=np.maximum(n@ray,0)
        d=scene.run(pos+n*.009,ray[None,:],query='DISTANCE')
        weights+=w
        light+=w*d/(d+.51)
    return np.clip(light/weights,.15,1)

def save(p,n,shade,faces,facet):
    dominant=np.argmax(np.abs(facet)*np.array([1,.54,1]),axis=1)
    key,ids=np.unique((faces*3+dominant[:,None]).reshape(-1),return_inverse=True)
    index=key//3
    x,y,z=p[index].T
    u=np.where(key%3==0,z,x)
    v=np.where(key%3==1,z,y)
    uv=np.column_stack([u*1.02+.043*np.sin(v*2.3),v*.758])
    tone=(shade[index]**1.43)*(.802+.198*np.clip((y-11.62)*.71,0,1))
    tint=np.clip(tone[:,None]*np.array([.45,.436,.378]),0,1)
    data=np.column_stack([p[index],n[index],uv,tint]).astype('<f4')
    assert np.isfinite(data).all() and np.linalg.norm(n[index],axis=1).min()>.999
    path=root/'site'/'timber.bin'
    path.write_bytes(np.array([len(data),len(ids)],'<u4').tobytes()+data.tobytes()+ids.astype('<u4').tobytes())
    print(len(data),'vertices',len(ids)//3,'faces',path.stat().st_size,'bytes')

if __name__=='__main__':
    paths=skeleton()
    first=sdf([b for b in paths if b[0][0]<-5])
    second=sdf([b for b in paths if b[0][0]>=-5])
    pos=np.concatenate([first[0],second[0]])
    faces=np.concatenate([first[1],second[1]+len(first[0])])
    faces,n,facet=normals(pos,faces)
    n=.79*np.concatenate([first[2],second[2]])+.21*n
    n/=np.linalg.norm(n,axis=1,keepdims=True)
    save(pos,n,ambient(pos,n,faces),faces,facet)
