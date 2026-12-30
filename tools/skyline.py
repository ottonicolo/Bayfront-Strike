from pathlib import Path
import requests,json,gzip,argparse,struct,math
import numpy as np
import shapely as sh
from shore import streets
from skyterrain import read_dem,backdrop
from district import triangles,root
cache=root/"sources/skyline/buildings.json.gz"
url='https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query'
args=dict(geometry='836560,818350',geometryType='esriGeometryPoint',inSR=2326,outSR=2326,distance=1300,units='esriSRUnit_Meter',spatialRel='esriSpatialRelIntersects',outFields='OBJECTID,BuildingBlockType,Status,BaseHeight,TopHeight,Storeys',returnGeometry='true',f='json',orderByFields='OBJECTID ASC',geometryPrecision=2)
def fetch():
 first=requests.get(url,params={**args,'returnCountOnly':'true'},timeout=30).json()['count']
 collected=[]
 for start in range(0,first,1000):
  req=requests.get(url,params={**args,'resultRecordCount':1000,'resultOffset':start},timeout=75)
  req.raise_for_status()
  data=req.json()
  if data['spatialReference']['latestWkid']!=2326:raise ValueError('Grid')
  collected.extend(data['features'])
  print(start,len(collected),len(req.content),flush=True)
 if len(collected)!=first or len({f['attributes']['OBJECTID'] for f in collected})!=first:raise ValueError('Feature count')
 return gzip.compress(json.dumps(dict(features=collected,spatialReference=2326),separators=(',',':')).encode(),mtime=0)

def exclusion():
    masks=[]
    for folder in [root/'sources',root/'sources/district']:
        for f in sorted(folder.glob('B*.gltf')):
            t=triangles(f)
            q=t[:,:,[0,2]]
            if f.stem.startswith(('B36556','B36844')):
                hull=sh.concave_hull(sh.MultiPoint(q.reshape(-1,2)),ratio=.32)
            else:
                hull=sh.MultiPoint(q.reshape(-1,2)).convex_hull
            masks.append(hull.buffer(.48))
    return sh.union_all(masks)

def quantize(path):
    p=np.asarray(path)
    return np.rint(np.column_stack([(p[:,0]-836560)*20,(818350-p[:,1])*20])).astype(np.int32)

def skirts(sheets,roads,masses):
    pieces=[]
    for f in sorted((root/'sources').glob('T*.gltf')):
        t=triangles(f)
        keep=(t[:,:,0].max(1)>=-267)&(t[:,:,0].min(1)<=352)&(t[:,:,2].min(1)<=286)&(t[:,:,2].max(1)>=-402)
        pts=np.rint(t*100).astype(np.int32)
        near=((t[:,:,0].min(1)<-266.98)|((t[:,:,2].min(1)<-249.98)&(t[:,:,0].max(1)>189.97))|(t[:,:,0].max(1)>351.98)|(t[:,:,2].max(1)>285.98)|(t[:,:,2].min(1)<-401.98))&keep
        edges={}
        for tri in pts[near]:
            for j in range(3):
                a,b=tuple(tri[j-1]),tuple(tri[j])
                key=(a,b) if a<b else (b,a)
                if key in edges:del edges[key]
                else:edges[key]=[a,b]
        for a,b in edges.values():
            x0,h0,z0=np.asarray(a)*.01
            x1,h1,z1=np.asarray(b)*.01
            if (max(z0,z1)<-401.98 or min(z0,z1)>285.98 or max(x0,x1)<-266.98
                or min(x0,x1)>351.98 or (min(z0,z1)<-249.98 and min(x0,x1)>189.97)):
                pieces.extend([[x0,h0-.033,z0],[x1,h1-.033,z1]])
    return backdrop(sheets,pieces,roads,masses)

def mesh(payload,sheets,roads):
    data=json.loads(gzip.decompress(payload))
    if data['spatialReference']!=2326:raise ValueError('Projection')
    cover=exclusion()
    sh.prepare(cover)
    parts=[]
    masses=[]
    footprints=[]
    podiums=[]
    vertices=triangles_count=0
    for f in data['features']:
        a=f['attributes']
        if a['Status']!='Active' or a['BuildingBlockType'] not in ('Tower','Podium'):continue
        lower,upper=a['BaseHeight'],a['TopHeight']
        if lower is None or upper is None or upper-lower<3.5:continue
        rings=f['geometry']['rings']
        outside=quantize(rings[0])
        inside=[quantize(k) for k in rings[1:]]
        shape=sh.make_valid(sh.Polygon(outside*.05,[r*.05 for r in inside]))
        if sh.intersects(cover,shape):
            if sh.intersection(cover,shape).area>.15*shape.area:continue
        for poly in sh.get_parts(shape):
            if poly.geom_type!='Polygon' or poly.area<34:continue
            x,z=poly.centroid.coords[0]
            d=math.hypot(x,z)
            if d>1300 or (d>600 and upper<15) or (d>950 and upper<29):continue
            poly=poly.simplify(max(.46,d*.0018),preserve_topology=True)
            if poly.area<32:continue
            loops=[np.rint(np.asarray(r.coords[:-1])*20).astype(np.int32) for r in (poly.exterior,*poly.interiors)]
            if max(abs(loop).max() for loop in loops)>32767:raise ValueError(a['OBJECTID'])
            floors=max(1,min(120,a['Storeys'] or round((upper-lower)/3.42)))
            tone=a['OBJECTID']%255
            sector=int((math.atan2(z,x)+math.pi)*8/math.pi)%16
            base=round(lower*20)
            top=round(upper*20)
            count=sum(len(loop) for loop in loops)
            masses.append((poly,upper-lower))
            if a['BuildingBlockType']=='Podium':footprints.append(poly)
            else:podiums.append((len(parts),poly))
            encoded=struct.pack('<BBhhBBH',sector,tone,base,top,floors,len(loops),count)
            for loop in loops:encoded+=struct.pack('<H',len(loop))+loop.astype('<i2').tobytes()
            parts.append(encoded)
            vertices+=count
            triangles_count+=count*3-2+2*(len(loops)-1)
    stack=sh.STRtree(footprints)
    for i,poly in podiums:
        if any(sh.intersection(poly,footprints[k]).area>.74*poly.area for k in stack.query(poly)):
            parts[i]=bytes([parts[i][0]|16])+parts[i][1:]
    terrain,coast=skirts(sheets,roads,masses)
    result=b'OPS1'+struct.pack('<I',len(parts))+b''.join(parts)+terrain
    print('Skyline',len(data['features']),len(parts),vertices,triangles_count,len(result))
    return result,coast

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--fetch',action='store_true')
    options=parser.parse_args()
    if options.fetch:
        cache.parent.mkdir(exist_ok=True,parents=True)
        payload=fetch()
        cache.with_suffix('.part').write_bytes(payload)
        cache.with_suffix('.part').replace(cache)
    data,coast=mesh(cache.read_bytes(),read_dem(cache.parent,options.fetch),streets(options.fetch))
    for name,content in [('shore',coast),('skyline',data)]:
        dest=root/('site/'+name+'.bin')
        dest.with_suffix('.part').write_bytes(content)
        dest.with_suffix('.part').replace(dest)
