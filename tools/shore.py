import gzip,json,struct
from pathlib import Path
import numpy as np
import requests
from scipy.ndimage import distance_transform_edt,label,map_coordinates,gaussian_filter
import shapely as sh
from skimage.draw import polygon
from skimage.measure import find_contours

cache=Path(__file__).resolve().parents[1]/'sources/skyline/streets.json.gz'
url='https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637310758814_80061/FeatureServer/0/query'
args=dict(geometry='836560,818350',geometryType='esriGeometryPoint',inSR=2326,outSR=2326,distance=1360,units='esriSRUnit_Meter',spatialRel='esriSpatialRelIntersects',outFields='OBJECTID,STREETTYPE,ENGLISHSTREETNAME',returnGeometry='true',f='json',orderByFields='OBJECTID ASC',geometryPrecision=2)

def streets(online):
    if online and not cache.exists():
        response=requests.get(url,params=args,timeout=70)
        response.raise_for_status()
        data=response.json()
        verify(data)
        partial=cache.with_suffix('.part')
        partial.write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),mtime=0))
        partial.replace(cache)
    data=json.loads(gzip.decompress(cache.read_bytes()))
    verify(data)
    return data['features']

def verify(data):
    if data.get('exceededTransferLimit') or data['spatialReference']['latestWkid']!=2326:raise ValueError('Road data extent')
    ids=[f['attributes']['OBJECTID'] for f in data['features']]
    if len(ids)!=len(set(ids)) or len(ids)<800:raise ValueError('Road data count')

def sea_level(heights,step):
    h=heights.astype(np.int32)
    axis=(np.arange(len(h))-(len(h)-1)/2)*step
    x,z=np.meshgrid(axis,axis)
    wet=(np.abs(h-130)<=1)&(z>274)
    groups,_=label(wet)
    valid=np.bincount(groups.ravel())>(2350/step**2)
    valid[0]=False
    sea=valid[groups]
    return sea

def quay(sea,step):
    faces=[]
    for ring in find_contours(sea,.5):
        edge=(ring[:,::-1]-(len(sea)-1)*.5)*step
        line=sh.LineString(edge).simplify(2.74,preserve_topology=False)
        if line.length<41:continue
        points=sh.get_coordinates(line)
        for (x0,z0),(x1,z1) in zip(points,points[1:]):
            if np.hypot(x0,z0)>1150 or np.hypot(x1,z1)>1150:continue
            delta=np.array([z1-z0,0,x0-x1])
            if np.linalg.norm(delta)<.01:continue
            delta*=.42/np.linalg.norm(delta)
            a=np.array([x0,3.97,z0])
            b=np.array([x1,3.97,z1])
            drop=np.array([0.,-3.16,0.])
            for q in [delta,-delta]:
                faces.extend([a+q,b+q,b+q+drop,a+q,b+q+drop,a+q+drop])
            faces.extend([a+delta,b+delta,b-delta,a+delta,b-delta,a-delta])
    return np.array(faces).reshape(-1,3)

def shades(masses):
    size=1024
    shadow=np.zeros((size,size),dtype=np.float32)
    blocks=np.zeros_like(shadow)
    scale=size/2736
    def add(points,layer):
        x,y=(points*scale+size*.5-.5).T
        iy,ix=polygon(y,x,layer.shape)
        layer[iy,ix]=1.
    for poly,height in masses:
        points=sh.get_coordinates(poly.exterior)
        add(points,blocks)
        offset=np.array([-.55,-.35])*min(height,119.)
        projected=sh.convex_hull(sh.MultiPoint(np.concatenate([points,points+offset])))
        add(sh.get_coordinates(projected),shadow)
    gap=distance_transform_edt(1.-blocks)
    depth=32*np.exp(-gap*.176)+68*np.exp(-gap*.907)+88*gaussian_filter(shadow,.74)
    return np.rint(np.clip(depth,0,255)).astype('u1')

def field(lines,sea,step,masses,heights):
    size=2048
    factor=2048/2736
    grid=np.full((size,size),8.5,dtype=np.float32)
    spans=[]
    for f in lines:
        a=f['attributes']
        if a['STREETTYPE']=='Tunnel' or a['OBJECTID'] in (8496,16743,27209):continue
        name=a['ENGLISHSTREETNAME']
        width={'Main Road':7.72,'Secondary Road':4.95,'Track':1.62}[a['STREETTYPE']]
        if name=='SALISBURY ROAD':width=7.1
        if name=='HONG CHONG ROAD':width=8.95
        for route in f['geometry']['paths']:
            points=(np.array(route)[:,:2]-[836560,818350])*[1,-1]
            if len(points)<2:continue
            if a['OBJECTID']==8620:points=points[points[:,1]<-504]
            line=sh.LineString(points).simplify(.56)
            if name=='HUNG HOM BYPASS' and a['OBJECTID'] in (20865,28231,28232,28233):
                path=np.asarray(sh.get_coordinates(sh.segmentize(line,17.)),dtype='<f4')
                spans.append((a['OBJECTID'],path))
                if a['OBJECTID']==20865:continue
            path=sh.get_coordinates(line)
            ij=path*factor+size*.5-.5
            for start,end in zip(ij,ij[1:]):
                x,y=start
                dx,dy=end-start
                length=dx*dx+dy*dy
                if length<.001:continue
                pad=(width+9)*factor
                left,top=np.clip(np.floor(np.minimum(start,end)-pad),0,size).astype(int)
                right,bottom=np.clip(np.ceil(np.maximum(start,end)+pad),0,size).astype(int)
                if right<=left or bottom<=top:continue
                u=np.arange(left,right)-x
                v=np.arange(top,bottom)[:,None]-y
                t=np.clip((u*dx+v*dy)/length,0,1)
                d=np.hypot(u-t*dx,v-t*dy)/factor-width
                tile=grid[top:bottom,left:right]
                np.minimum(tile,d,out=tile)
    signed=(distance_transform_edt(sea)-distance_transform_edt(~sea))*step
    kernel=(np.arange(size)+.5)/factor/step
    coords=np.array(np.meshgrid(kernel,kernel,indexing='ij'),dtype=np.float32)
    edge=map_coordinates(signed,coords,order=1,mode='nearest')
    dz,dx=np.gradient(gaussian_filter(heights*.01,1.46),step)
    slope=map_coordinates(np.hypot(dx,dz),coords,order=1,mode='nearest')
    fade=np.clip((slope-.18)/.32,0,1)
    shade=np.clip(64+6.*grid,0,115)
    shade=shade*(1.-fade)+115*fade
    shade=np.where(edge> -5.5,np.clip(164+8.8*edge,116,255),shade)
    raster=np.rint(shade).astype('u1')
    dark=shades(masses)
    raster=np.concatenate([raster,np.hstack([dark[:512],dark[512:]])])
    header=b'OPS2'+struct.pack('<II',size,len(spans))
    for idx,path in sorted(spans):
        header+=struct.pack('<II',idx,len(path))+path.tobytes()
    return header+gzip.compress(raster.tobytes(),compresslevel=6,mtime=0)
