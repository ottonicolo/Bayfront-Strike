import bpy, numpy as np, fast_simplification as fs
from pathlib import Path
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
import gzip, struct, sys, subprocess, re
root=Path(__file__).resolve().parents[1]
def read(data,key,n=3,kind='f'):
    a=np.empty(len(data)*n,kind)
    data.foreach_get(key,a)
    return a.reshape(-1,n)
def smooth(x):
    t=np.clip(x,0,1)
    return t*t*(3-2*t)
def unit(v):
    return v/np.maximum(1e-8,np.linalg.norm(v,axis=-1,keepdims=True))
def lut(node):
    if not node:return np.zeros((128,3))
    p=np.array([(e.position,*e.color) for e in node.color_ramp.elements])
    return np.stack([np.interp(np.linspace(0,1,128),p[:,0],p[:,i]) for i in range(1,4)],1)
def image(img,key):
    dest=root/'site/materials'/('couture-'+key+'.webp')
    script="require('sharp')(require('fs').readFileSync(0)).webp({quality:98,effort:6,smartSubsample:true}).toFile(process.argv[1]).catch(e=>{throw e})"
    source=root/'sources/materials'/(dest.stem+'.png')
    raw=img.packed_file.data
    if source.parent.is_dir():
        restore="require('sharp')(require('fs').readFileSync(0)).removeAlpha().png().toBuffer().then(p=>{const fs=require('fs'),path=process.argv[1];if(fs.existsSync(path)){if(!fs.readFileSync(path).equals(p)) throw Error('Edited source '+path)}else fs.writeFileSync(path,p,{flag:'wx'})})"
        subprocess.run(['node','-e',restore,str(source)],input=raw,cwd=root,check=True)
    subprocess.run(['node','-e',script,str(dest)],input=raw,cwd=root,check=True)
def bake(path):
    name=path.stem
    bpy.ops.wm.open_mainfile(filepath=str(path.resolve()),load_ui=False)
    sc=bpy.context.scene
    sc.frame_set(1)
    dep=bpy.context.evaluated_depsgraph_get()
    mats={}
    rows=[]
    for mat in bpy.data.materials:
        if not mat.node_tree:continue
        nodes=mat.node_tree.nodes
        tex=nodes.get('Image Texture')
        face=tex and tex.image
        if face:image(tex.image,name.lower())
        shade=nodes.get('Color Ramp')
        sheen=next((n for n in nodes if n.type=='VALTORGB' and n.location[1]<-600 and len(n.color_ramp.elements)>3),None)
        idx=len(rows)//2
        tint=np.array(mat.diffuse_color[:3])
        if not shade or (nodes.get('Emission') and nodes['Emission'].inputs[1].default_value>1.01):
            idx=253 if 'Caustic' in mat.name else 254
        else:rows.extend([lut(shade),lut(sheen)])
        mats[mat.name]=(idx,tint,5 if face else mat.get('cloth',0))
    if name=='GPT':image(next(i for i in bpy.data.images if i.name.startswith('Textiles')),'weave')
    assert len(rows)<506
    parts=[]
    triangles=[]
    count=0
    def append(o,p,n,c,uv,idx,cloth,f):
        nonlocal count
        m=np.array(o.matrix_world)
        p=p@m[:3,:3].T+m[:3,3]
        n=unit(n@np.linalg.inv(m[:3,:3]))
        cat=o.users_collection[0].name.split()[-1]
        title=o.name
        parent=o.parent.name if o.parent else ''
        x,y,z=p.T
        cm=p.mean(0)
        k=np.zeros(len(x))
        a=b=1
        if parent.startswith('Head') or cat=='Plait' or 'Copper plait' in title or 'Cascading silk' in title:
            a=b=2
            if cat in ['Plait','Cascades'] or re.search('Copper plait|Cascading silk',title):
                a,b=2,15
                k=smooth((np.abs(x)+np.maximum(0,160-z)*.38-7)/36)
            if cat=='Lynx' or 'Lynx' in title:
                a,b=2,19+int(cm[0]>-2)
                k=smooth((z-163)/11)
        elif cat in ['Rime','Aster'] or 'Cloud tail' in title or 'Long hair • tail' in title:
            a,b=13,14
            k=smooth((-x-7)/34)
        elif cat=='Swallowtail' or parent=='Gesture.001':
            a,b=1,16
            k=smooth((-x-7)/34)
        elif cat in ['Atelier','Stride','Jodhpur','Oxblood']:
            cut={'GPT':4,'Gemini':-3,'Claude':-3}[name]
            left=x<cut+(z-91)*.095
            if cat=='Stride' and (title.startswith('Riding leg') or title.startswith('Inner seam')):
                left=cm[0]<0
            if cat=='Jodhpur' and title.startswith('Pressed dart'):left=cm[0]<-8
            offset=np.where(left,7,10)
            a=np.where(z>=79,0,np.where(z>34,offset,offset+1))
            b=np.where(z>=79,offset,np.where(z>34,offset+1,offset+2))
            k=np.where(z>=79,smooth((102-z)/22),np.where(z>34,smooth((62-z)/21),smooth((23-z)/14)))
        elif cat=='Ecru' and z.min()<91 and 'Sleeve' not in title or (cat=='Ecru' and 'skirt' in title):
            a,b=1,17
            k=smooth((111-z)/26)
        elif cat in ['Gesture','Prisma','Vesper'] or re.search('^(Sleeve|Arm belt|Arm pin|Armband|Quatrefoil|Tulip|Wrist|Cuff|Rib|Turn back|Windbreaker|Glove|Fist|Forearm|Bent |Thumb|Knuckle|Mitts|Gauntlet|Grip patch|Finger|Storm cuff|Twin ribbon|Knit edging|Cable knit|Shoulder seam)',title):
            r=cm[0]>0
            if 'Still ·' in title:r=name=='Claude'
            if 'Arcana ·' in title:r=name=='GPT'
            a=5 if r else 3
            b=a+1
            if cat=='Vesper' and title.startswith(('Finger','Petal','Paw')):
                a=3
                b=4
            if cat in ['Prisma','Gesture']:
                a=np.where(x>0,5,3)
                b=a+1
            k=np.ones(len(p))
            if title.startswith(('Arm pin','Quatrefoil','Tulip','Sleeve edge')):k[:]=0
            if not title.startswith(('Sleeve facing','Sleeve edge')) and title.startswith(('Sleeve','Windbreaker','Arm belt','Armband','Shoulder seam','Twin ribbon','Racer •')):
                if name=='Gemini':
                    k=smooth((2.5-y)/10) if r else smooth((130-z)/13)
                elif name=='Claude':
                    k=smooth((-y-5)/11) if not r else smooth((127-z)/12)
                else:k=smooth((3.8-y)/9) if r else smooth((128-z)/13)
        else:
            a,b=0,1
            k=smooth((z-99)/17)
        if title.startswith(('Damascene','Aurora •','Goldsmith •','Gesture •','Manicure •')):
            graph=coo_matrix((np.ones(f.size),(f.ravel(),f[:,[1,2,0]].ravel())),shape=(len(p),len(p)))
            _,labels=connected_components(graph,directed=False)
            def center(values):return (np.bincount(labels,values)/np.bincount(labels))[labels]
            cx,cy,cz=map(center,p.T)
            if title.startswith('Damascene'):
                a=np.where((cx<-16)&(cz<111),4,np.where((cx>19)&(cz>131),6,1))
            elif title.startswith('Aurora'):
                a=np.where((cx<-27)&(cy<-8),4,np.where((cx>16)&(cy<-6)&(cz<114),6,1))
            else:a=np.where(cx>0,6,4)
            b=a
        v=np.zeros((len(x),20),'u1')
        v[:,:6]=np.rint(p[:,[0,2,1]]*[-150,150,150]).astype('<i2',order='C').view('u1').reshape(-1,6)
        v[:,6:9]=np.rint(n[:,[0,2,1]]*[-127,127,127]).astype('i1').view('u1')
        v[:,9:12]=np.rint(np.sqrt(np.clip(c/2,0,1))*255)
        v[:,12]=idx
        v[:,13]=cloth
        v[:,14]=a
        v[:,15]=b
        v[:,16]=np.rint(k*255)
        weights=np.zeros((len(v),21))
        weights[np.arange(len(v)),a]=1-k
        weights[np.arange(len(v)),b]+=k
        jump=np.max([np.abs(weights[f[:,j]]-weights[f[:,j-1]]).sum(1).max() for j in range(3)])
        if jump.max()>1.38 and title not in ['Tapered trousers','Riding trousers']:print('discontinuity',title,jump.max(),flush=True)
        if uv is not None:
            u=np.rint(np.clip(uv*2,0,1)*4095).astype('u4')
            v[:,17:20]=(u[:,0]+4096*u[:,1]).astype('<u4').view('u1').reshape(-1,4)[:,:3]
        parts.append(v)
        triangles.append(f+count)
        count+=len(p)
    rng=np.random.default_rng(1219)
    for o in sc.objects:
        if o.hide_render or o.type not in ['MESH','CURVES']:continue
        cat=o.users_collection[0].name
        if cat.startswith('Studio') or 'Solar codex' in cat or o.parent and o.parent.name.startswith(('Starlight','Suspension')) or ' • contact' in o.name:continue
        if o.type=='CURVES':
            d=o.data
            attr=lambda key:read(d.attributes[key].data,'vector')
            off=read(d.curve_offset_data,'value',1,'i').ravel()
            strands=len(off)-1
            limit=2310 if 'Framing' in o.name else 580 if 'Lynx' in o.name else 1750
            r=rng.choice(strands,min(limit,strands),replace=False)
            steps=12 if 'Lynx' not in o.name else 5
            index=np.rint(np.linspace(off[r],off[r+1]-1,steps).T).astype('i')
            p=attr('position')[index]
            n=attr('Nap')[index]
            c=attr('Iris')[index]
            tangent=np.gradient(p,axis=1)
            side=unit(np.cross(n,tangent))
            width=read(d.attributes['radius'].data,'value',1)[index]*1.9
            width=np.clip(width,.014,.067)*np.linspace(1,.18,steps)[None,:,None]
            ribbon=np.stack([p-side*width,p+side*width],axis=2).reshape(-1,3)
            f=(np.arange(len(r)*steps).reshape(-1,steps)[:,:-1].reshape(-1,1)*2+np.array([0,1,2,1,3,2])).reshape(-1,3)
            append(o,ribbon,n.reshape(-1,3).repeat(2,axis=0),c.reshape(-1,3).repeat(2,axis=0),None,255,0,f)
            continue
        m=o.evaluated_get(dep).data
        if not len(m.loop_triangles):continue
        idx,tint,cloth=mats[m.materials[0].name]
        p=read(m.vertices,'co')
        n=read(m.vertex_normals,'vector')
        f=read(m.loop_triangles,'vertices',3,'i')
        c=np.broadcast_to(tint,p.shape).copy()
        uv=None
        if cloth==5:
            uv=np.zeros((len(p),2))
            uv[read(m.loops,'vertex_index',1,'i').ravel()]=read(m.uv_layers.active.data,'uv',2)
            c[:]=1
        else:
            for key in ['Paint','Velvet','Light','Paper']:
                field=m.color_attributes.get(key)
                if field and field.domain=='POINT':
                    val=read(field.data,'color',4)[:,:3]
                    if key in ['Light','Paper']:c=val;idx=254
                    else:c*=val
        if len(m.materials)>1 and 'Glacier' in cat:
            ids=read(m.polygons,'material_index',1,'i').ravel()[read(m.loop_triangles,'polygon_index',1,'i').ravel()]
            for slot in np.unique(ids):
                sub=f[ids==slot]
                vi,remap=np.unique(sub.ravel(),return_inverse=True)
                rid,shade,mode=mats[m.materials[slot].name]
                append(o,p[vi],n[vi],np.broadcast_to(shade,(len(vi),3)),None,rid,mode,remap.reshape(-1,3))
            continue
        if len(f)>40 and cloth!=5:
            ratio=.145 if cloth==5 else .051 if len(f)>60000 else .128 if len(f)>3500 else .19
            if 'Glacier' in cat:ratio=.91
            if 'Sterling' in cat or 'Cinnamon' in cat or 'Twilight' in cat or 'Cascades' in cat or 'Plait' in cat:ratio=.34
            if 'silver quills' in o.name:ratio=.18
            if 'Vesper' in cat and 'Finger' in o.name:ratio=.44
            target=max(24,int(len(f)*ratio))
            q,t=fs.simplify(p,f,target_count=target,agg=6)
            if len(t)>0:
                dist,nearest=cKDTree(p).query(q,k=4)
                weights=1/np.maximum(1e-7,dist)**2
                weights/=weights.sum(1,keepdims=True)
                def sample(t):return np.einsum('ij,ijk->ik',weights,t[nearest])
                n=unit(sample(n))
                c=sample(c)
                p,f=q,t
        append(o,p,n,c,uv,idx,cloth,f)
    v=np.vstack(parts)
    f=np.vstack(triangles).astype('<u4')
    assert f.max()<len(v)
    tables=np.rint(np.sqrt(np.clip(np.stack(rows)/4,0,1))*255).astype('u1')
    data=struct.pack('<4sIII',b'PC17',len(v),f.size,len(rows))+tables.tobytes()+v.T.tobytes()+f.tobytes()
    out=root/'site'/('couture-'+name.lower()+'.bin')
    out.write_bytes(gzip.compress(data,compresslevel=7,mtime=0))
    print(name,len(v),len(f),len(rows),out.stat().st_size,flush=True)
for arg in sys.argv[1:]:bake(Path(arg))
