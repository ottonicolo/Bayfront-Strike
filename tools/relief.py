from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
from baked_scene import Assembly,casts
import numpy as np
import time,gzip,json,sys,struct

root=Path(__file__).resolve().parents[1]
width=4096
castle=None
walls=None

def active(n,m,g):
    if m['mask']>.01 or m['transparent'] or n['instances'] or not m['vertexColors']:return False
    if m['kind'] not in ('MeshStandardMaterial','MeshPhongMaterial','MeshLambertMaterial'):return False
    if 'normal' not in g or 'color' not in g or n['name'].endswith(('hand','grass blades')):return False
    if any(k in m['name'].lower() for k in ('glass','lawn','water','frit','screen','reflect')):return False
    if any(k in n['name'].lower() for k in ('skyline','roadside','cladding','tee canopy','safety glass','windshield')):return False
    return True

def norm(a):
    return np.sqrt(np.einsum('ij,ij->i',a,a))

def normalise(a):
    return a/np.maximum(1.e-9,norm(a))[:,None]

def charts(a):
    items=[]
    for n,g,m in a.walk():
        if not active(n,m,g):continue
        p=a.read(g['position']).reshape(-1,3)
        count=len(p)
        world=np.array(n['matrix'],'f').reshape(4,4)
        x=p@world[:3,:3]+world[3,:3]
        no=normalise(a.read(g['normal']).reshape(-1,3)@np.linalg.inv(world[:3,:3].T))
        indices=a.read(g['index']) if 'index' in g else np.arange(count,dtype='i')
        tris=indices.reshape(-1,3)
        shape=x[tris]
        side=shape[:,[1,2,0]]-shape
        edges=np.square(side).sum(axis=2).max(axis=1)**.5
        mid=shape.mean(axis=1)
        inward=np.zeros_like(x)
        weight=np.zeros(count,'f')
        size=np.zeros(count,'f')
        for kk in range(3):
            ids=tris[:,kk]
            np.add.at(inward,ids,mid)
            np.add.at(weight,ids,1)
            np.maximum.at(size,ids,edges)
        inward=inward/np.maximum(weight,1.)[:,None]-x
        amount=np.minimum(.34,.024/np.maximum(norm(inward),.0001))
        nudged=x+inward*amount[:,None]
        obj={'name':n['name'],'key':n['surface'],'pos':nudged,'norm':no,'scale':size,'tone':np.full(count,255,'u1'),'uv':None,'charts':None}
        items.append(obj)
        if len(indices)<6 or len(indices)%6 or count%4:continue
        pairs=indices.reshape(-1,6)
        if pairs.max()>=count:continue
        pattern=(pairs[:,0]%4==0)&(pairs[:,2]==pairs[:,4])&(pairs[:,0]==pairs[:,3])
        pattern&=(pairs[:,1]==pairs[:,0]+1)&(pairs[:,2]==pairs[:,0]+2)&(pairs[:,5]==pairs[:,0]+3)
        ids=pairs[pattern,0].astype('i')
        if not len(ids):continue
        start=x[ids]
        u=x[ids+1]-start
        v=x[ids+3]-start
        su=norm(u)
        sv=norm(v)
        area=su*sv
        delta=norm(start+u+v-x[ids+2])
        mean=start+(u+v)*.5
        y=mean[:,1]
        radius=np.linalg.norm(mean[:,[0,2]],axis=1)
        near=((y<19.5)&(y>3.45)&(radius<212.))
        good=(delta<.024)&(np.minimum(su,sv)>.058)&(area>np.where(near,.088,.57))&(radius<255.)
        good&=norm(no[ids]-no[ids+2])<.064
        if not good.any():continue
        ids=ids[good]
        lengths=np.column_stack((su[good],sv[good]))
        points=mean[good]
        rate=np.where(near[good],12.,np.where(y[good]<42.,5.7,3.8))
        gname=n['name']
        if 'Core A bronze' in gname:rate[:]=154.
        if any(label in gname for label in ('podium hall','podium foyer','H Café')):rate=np.maximum(rate,24.)
        if 'Library · brick' in gname or 'Li Ka Shing Tower · frame' in gname:
            rate[(points[:,1]>15.9)&(points[:,1]<18.)]=59.
        if 'stairs' in gname.lower() or 'stair flights' in gname.lower():rate[:]=22.
        if 'bridge' in gname.lower():rate*=.87
        rate=np.minimum(rate,np.sqrt(np.where(rate>60,76000.,22000.)/lengths.prod(axis=1)))
        rate*=np.where(lengths.min(axis=1)<.53,1.34,1.)
        obj['charts']={'faces':ids,'demand':rate[:,None]*lengths,'base':start[good],'dir_u':u[good],'dir_v':v[good]}
        obj['uv']=np.zeros((count,2),'u2')
    return items

def layout(items,scale):
    rect=[]
    for block,o in enumerate(items):
        c=o['charts']
        if not c:continue
        dims=np.clip(np.ceil(c['demand']*scale)+1,3,832).astype('i')
        c['size']=dims
        c['at']=np.zeros_like(dims)
        for i,(w,h) in enumerate(dims.tolist()):
            rect.append((min(w,h),max(w,h),block,i,w<h))
    rect.sort(reverse=True)
    y=2;x=0;row=0
    for h,w,k,i,sw in rect:
        if x+w>width:
            x=0;y+=row;row=0
        items[k]['charts']['at'][i]=[x,y]
        x+=w;row=max(row,h)
    return int(np.ceil((y+row)/8))*8,len(rect)

def pack(items):
    a=.08;b=1.5
    for i in range(13):
        scale=(a+b)/2
        h,total=layout(items,scale)
        if h>width:b=scale
        else:a=scale
    h,total=layout(items,a)
    if h>width:raise ValueError('Atlas exhausted')
    print(total,'charts',width,h,round(a,3),'density',flush=True)
    for item in items:
        c=item['charts']
        if not c:continue
        u,v=c['size'].T
        mask=(u<v)
        xy=c['at'].astype('f')+.59
        delta=c['size'].astype('f')-1.18
        for j,(s,t) in enumerate([(0,0),(1,0),(1,1),(0,1)]):
            p=delta*np.array([s,t],'f')
            p[mask]=p[mask,::-1]
            item['uv'][c['faces']+j]=np.rint((xy+p)*[65535./width,65535./h]).astype('u2')
    return h

def setup(tris):
    global castle,walls
    castle=EmbreeScene()
    walls=TriangleMesh(castle,np.load(tris,mmap_mode='r'))

def lighting(work):
    origins,normals,samples=work
    side=np.zeros_like(origins)
    axis=np.abs(normals[:,1])>.924
    side[:,1]=~axis
    side[:,2]=axis
    u=normalise(np.cross(normals,side))
    v=np.cross(normals,u)
    source=origins+normals*.0075
    occ=np.zeros(len(source),'f')
    for j in range(samples):
        r=np.sqrt((j+.47)/samples)
        angle=2.39996322972865*j
        ray=u*np.float32(np.cos(angle)*r)+v*np.float32(np.sin(angle)*r)+normals*np.float32(np.sqrt(1.-r*r))
        dist=castle.run(source,ray,query='DISTANCE')
        occ+=1./(1.+4.85*np.minimum(dist,4.))-.049
    eye=1.-np.clip(occ*(1.72/samples),0,.785)
    return np.rint(eye*255.).astype('u1')

def flush(work,targets,atlas,items,pool):
    if not work:return
    for (obj,where,weights),values in zip(targets,pool.map(lighting,work,chunksize=1)):
        if obj<0:
            atlas.ravel()[where]=values
        else:
            items[obj]['tone'][where]=np.rint(255.-(255.-values)*weights).astype('u1')
    work.clear()
    targets.clear()

def bake(path,workers):
    begin=time.monotonic()
    a=Assembly(path)
    items=charts(a)
    h=pack(items)
    groups=0
    atlas=np.full((h,width),255,'u1')
    tris=path/'shadow.npy'
    np.save(tris,np.concatenate(list(a.triangles(casts)),axis=0).astype('f'))
    work=[];targets=[]
    with ProcessPoolExecutor(workers,initializer=setup,initargs=(tris,)) as pool:
        pos=[];normals=[];sinks=[]
        npoints=0
        for j,item in enumerate(items):
            s=item['scale']
            mask=s>1.e-5
            if item['uv'] is not None:mask&=item['uv'][:,1]==0
            hit=np.where(mask)[0]
            for k in range(0,len(hit),59000):
                ids=hit[k:k+59000]
                alpha=.607/(1.+.215*s[ids])
                if 'Letters' in item['name']:alpha*=.74
                work.append((item['pos'][ids],item['norm'][ids],42))
                targets.append((j,ids,alpha))
                groups+=len(ids)
                if len(work)>=workers*5:flush(work,targets,atlas,items,pool)
        flush(work,targets,atlas,items,pool)
        print('Vertices',groups,round(time.monotonic()-begin,2),flush=True)
        count=0
        for j,item in enumerate(items):
            c=item['charts']
            if not c:continue
            for i,(w,v) in enumerate(c['size'].tolist()):
                x,y=c['at'][i].tolist()
                p=np.arange(w*v,dtype='i')
                a,b=p%w,p//w
                dst=(y+a)*width+x+b if w<v else (y+b)*width+x+a
                face=c['faces'][i]
                delta=c['demand'][i]
                def coordinate(k,n):
                    low=min(.12,.18/max(n-1,1))
                    return (low+(1-2*low)*(k.astype('f')/(n-1)))[:,None]
                pts=c['base'][i]+coordinate(a,w)*c['dir_u'][i]+coordinate(b,v)*c['dir_v'][i]
                pos.append(pts)
                normals.append(np.broadcast_to(item['norm'][face],pts.shape))
                sinks.append(dst)
                npoints+=len(p)
                if npoints>=52428:
                    work.append((np.concatenate(pos),np.concatenate(normals),39))
                    targets.append((-1,np.concatenate(sinks),None))
                    count+=npoints
                    pos.clear();normals.clear();sinks.clear()
                    npoints=0
                    if len(work)>=workers*3:
                        flush(work,targets,atlas,items,pool)
                        if count%2500000<850000:print(count,round(time.monotonic()-begin,2),flush=True)
        if pos:
            work.append((np.concatenate(pos),np.concatenate(normals),39))
            targets.append((-1,np.concatenate(sinks),None))
        flush(work,targets,atlas,items,pool)
    index=[[item['key'],len(item['tone']),int(item['uv'] is not None)] for item in items]
    if len(set(i[0] for i in index))!=len(index):raise ValueError('Duplicate surface')
    table=json.dumps(index,separators=(',',':'),ensure_ascii=False).encode('utf-8')
    data=bytearray(struct.pack('<4I',0x52504f31,width,h,len(table)))
    def append(b):
        data.extend(b)
        data.extend(b'\0'*(-len(b)%4))
    append(table)
    for item in items:
        append(item['tone'].tobytes())
        if item['uv'] is not None:append(item['uv'].tobytes())
    append(atlas.tobytes())
    packed=gzip.compress(bytes(data),compresslevel=7,mtime=0)
    if gzip.decompress(packed)!=data:raise ValueError('Invalid relief')
    (root/'site/lighting/relief.bin').write_bytes(packed)
    print(len(index),'surfaces',len(data),len(packed),np.percentile(atlas,[3,10,50,80,98]),round(time.monotonic()-begin,2),flush=True)

if __name__=='__main__':bake(Path(sys.argv[1]),int(sys.argv[2]) if len(sys.argv)>2 else 4)
