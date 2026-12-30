from pathlib import Path
import requests,json,zlib,io,zipfile,struct
import shapely as sh
import numpy as np
from scipy.ndimage import binary_dilation,distance_transform_edt
from shore import sea_level,field,quay
from district import sample,triangles,root
from concurrent.futures import ThreadPoolExecutor
from inspect_tiles import URL,part,directory

tiles=['11-NW-25B','11-SW-5A','11-SW-5B','11-NW-24D','11-NW-24B','11-NW-20C','11-NW-20D','11-SW-4B','11-SW-4D','11-SW-5C','11-SW-5D','11-SE-1A','11-NE-21C','11-NE-21A','11-NW-19D']

def read_dem(cache,online):
    cache.mkdir(exist_ok=True,parents=True)
    local=cache/'terrain.json'
    metadata=json.loads(local.read_text()) if local.exists() else {}
    if online:
        args=dict(geometry='835360,817150,837760,819550',geometryType='esriGeometryEnvelope',inSR=2326,spatialRel='esriSpatialRelIntersects',outFields='SHEETNO,Format_glTF',returnGeometry='false',f='json')
        rows=requests.get(URL,params=args,timeout=30).json()['features']
        addresses={r['attributes']['SHEETNO']:r['attributes']['Format_glTF'] for r in rows}
    total=0
    result=[]
    for key in tiles:
        if key not in metadata:
            if not online:raise ValueError('Missing terrain sheet '+key)
            try:items=directory(addresses[key])
            except Exception:
                start,data=part(addresses[key],'-2097152')
                with zipfile.ZipFile(io.BytesIO(data)) as source:
                    items={e.filename:[start+e.header_offset,e.compress_size,e.file_size,e.CRC] for e in source.infolist()}
            metadata[key]={p:entry for p,entry in items.items() if p.startswith('TERRAIN') and p.endswith(('.gltf','.bin'))}
            local.write_text(json.dumps(metadata,separators=(',',':')))
        if len(metadata[key])!=2:raise ValueError('Unexpected terrain files '+key)
        for full,entry in metadata[key].items():
            offset,n,size,crc=entry
            name=cache/Path(full).name
            if name.suffix=='.gltf':result.append(name)
            if name.exists() and name.stat().st_size==size and zlib.crc32(name.read_bytes())==crc:continue
            if not online:raise ValueError(name.name)
            print(key,name.name,n,size,flush=True)
            total+=n
            if total>71000000:raise ValueError('Terrain payload budget')
            end=offset+n+256
            def block(start):return part(addresses[key],f'{start}-{min(end-1,start+599999)}')[1]
            with ThreadPoolExecutor(3) as pool:
                data=b''.join(pool.map(block,range(offset,end,600000)))
            h=struct.unpack_from('<IHHHHHIIIHH',data)
            if h[0]!=0x04034b50:raise ValueError('ZIP header')
            start=30+h[-1]+h[-2]
            payload=data[start:start+n]
            if h[3]==8:payload=zlib.decompress(payload,-15)
            if len(payload)!=size or zlib.crc32(payload)!=crc:raise ValueError(name.name)
            name.write_bytes(payload)
    return result


def backdrop(sheets,edges,roads,masses):
    radius,step=1368,3
    axis=np.arange(-radius,radius+1,step)
    x,z=np.meshgrid(axis,axis)
    heights=np.full(x.shape,-31000,dtype=np.int16)
    for f in sheets+sorted((root/'sources').glob('T*.gltf')):
        sample(triangles(f),heights,step,radius)
    missing=heights==-31000
    nearest=distance_transform_edt(missing,return_distances=False,return_indices=True)
    heights[missing]=heights[tuple(nearest[:,missing])]
    sea=sea_level(heights,step)
    bank=binary_dilation(sea)&(~sea)|binary_dilation(~sea)&sea
    heights[sea]=130
    heights[bank&(~sea)]=np.maximum(heights[bank&(~sea)],355)
    dist=np.maximum.reduce([-267-x,x-352,-402-z,z-286,np.minimum(x-190,-250-z)])
    near=(x%6==0)&(z%6==0)
    fine=((x%12==0)&(z%12==0)&(dist<120))|((z< -380)&(x<100)&(x> -110)&(z> -554))
    ramp=(x>24)&(x<113)&(z>282)&(z<449)
    reef=bank&((x%6==0)|(z%6==0))&(np.hypot(x,z)<1100)
    select=((near&((dist<23)|fine))|((x%36==0)&(z%36==0))|reef|ramp)&(dist>=-10)&(np.hypot(x,z)<1370)
    surface=heights*.01-.15-np.maximum(0,1-dist*.5)*.36
    t=z[ramp]
    center=np.where(t<300,45.33+(t-254.33)*.33577,np.where(t<363,60.67+(t-300.)*.184,72.26+(t-363.)*.157))
    width=12.64-1.95*np.clip((t-361.)/80.,0.,1.)
    offset=np.abs(x[ramp]-center)-width
    plateau=np.maximum(-.26,2.43-.058*(t-300.))
    anchor=np.clip((t-288.)/14.,0.,1.)*np.clip((443.-t)/6.,0.,1.)
    face=np.where(offset<2.64,plateau,4.19)
    weight=np.clip((7.31-offset)/2.12,0.,1.)*anchor
    surface[ramp]=np.maximum(surface[ramp]*(1.-weight)+weight*face,-.26)
    xyz=np.stack((x,z,surface),axis=-1)[select]
    raw=np.concatenate([np.array(edges)[:,[0,2,1]],xyz])
    geom=sh.delaunay_triangles(sh.MultiPoint(raw))
    tris=sh.get_coordinates(geom,include_z=True).reshape((-1,4,3))[:,:3,:]
    x,z,_=tris.mean(axis=1).T
    keep=np.maximum.reduce([-267-x,x-352,-402-z,z-286,np.minimum(x-190,-250-z)])>=-9
    tris=tris[keep][:,:,[0,2,1]].reshape(-1,3)
    if not np.isfinite(tris).all():raise ValueError('Invalid terrain')
    corners=np.array([[-1970,-2.3,-1970],[-1970,-2.3,1970],[1970,-2.3,-1970],[1970,-2.3,1970]])
    tris=np.concatenate([tris,quay(sea,step),corners[[0,1,2,2,1,3]]])
    coast=field(roads,sea,step,masses,heights)
    print('Terrain',len(sheets)+3,'sheets',int((select&~missing).sum()),'sampled heights',len(tris)//3,'triangles')
    print('Harbour',len(roads),'road lines',len(coast),'bytes')
    return tris.astype('<f4').tobytes(),coast
