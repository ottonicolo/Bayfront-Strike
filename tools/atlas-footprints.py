from ast import literal_eval
from pathlib import Path
import gzip
import json
import re
import numpy as np
import shapely as sh

root=Path(__file__).resolve().parents[1]
src=root/'src'
angle=.27053
c,s=np.cos(angle),np.sin(angle)
rotation=np.array([[c,0,s],[0,1,0],[-s,0,c]])
boundary=sh.box(-179,-260,167,246)

def models():
    data=gzip.decompress((root/'site/city.bin').read_bytes())
    pos=4+int.from_bytes(data[:4],'little')
    catalog=json.loads(data[4:pos])
    def stream(width,count):
        nonlocal pos
        raw=np.frombuffer(data,np.uint8,4*count*width,pos).reshape(width,4,count)
        pos+=4*count*width
        deltas=raw.transpose(0,2,1).copy().view('<i4').reshape(width,count)
        return np.cumsum(deltas,1,dtype=np.int32).T
    for code,matrix,parts in catalog:
        transform=np.array(matrix).reshape((4,4)).T
        meshes=[]
        for _,_,count,n in parts:
            vertices=stream(3,count)/1024
            indices=stream(1,n).reshape(-1,3)
            pos+=count*3
            if not code.startswith('B'):
                continue
            vertices=(vertices@transform[:3,:3].T+transform[:3,3])@rotation.T
            meshes.append(vertices[indices])
        if meshes:
            yield int(code[1:11]),np.concatenate(meshes)
    if pos!=len(data):
        raise ValueError('Inconsistent packed city length')

def parts(shapes):
    for poly in sh.get_parts(shapes):
        if poly.geom_type=='Polygon':
            yield poly
        elif poly.geom_type in ('GeometryCollection','MultiPolygon'):
            yield from parts(poly)

def merge(triangles):
    if len(triangles)==0:
        return sh.Polygon()
    shells=sh.polygons(triangles[:,:,[0,2]])
    good=sh.area(shells)>.007
    solid=sh.union_all(shells[good],grid_size=.018)
    return solid.buffer(.21,join_style='mitre').buffer(-.21,join_style='mitre').intersection(boundary)

def roundv(x):
    n=round(float(x),1)
    return int(n) if n.is_integer() else n

def path(coords):
    return [roundv(q) for pos in coords for q in pos]

def packed(poly,threshold):
    flat=poly.simplify(threshold).normalize()
    return [path(line.coords[:-1]) for line in [flat.exterior,*flat.interiors] if len(line.coords)>3 and sh.Polygon(line).area>1.25]

def footprints():
    roofs=[]
    deck=[]
    features=[]
    for key,t in models():
        bounds=t.min((0,1)),t.max((0,1))
        if not boundary.intersects(sh.box(*bounds[0][[0,2]],*bounds[1][[0,2]])):
            continue
        y=t[:,:,1].mean(1)
        if key in (3655618355,3659318508):
            base=merge(t[y>=8.4])
            for poly in parts(base):
                if poly.area>28:
                    deck.append(packed(poly,.39))
            continue
        high=bounds[1][1]
        if high<13.2 and key!=3649418350:
            continue
        frame=t[y>=min(14,high-.5)]
        visible=merge(frame)
        for poly in parts(visible):
            if poly.area<12:
                continue
            outline=packed(poly,.29)
            if outline:
                roofs.append([key,roundv(high),outline])
        if visible.area<220:
            continue
        cutoff=high-1.9
        upper=merge(t[y>cutoff])
        if upper.area>visible.area*.78:
            continue
        for poly in parts(upper):
            if poly.area>5 and sh.minimum_bounding_radius(poly)>1.7 and poly.area>poly.length*.3:
                details=packed(poly,.28)
                if details:features.append(details)
    return deck,sorted(roofs,key=lambda v:v[1]),features

def flora():
    edges=(src/'grounds-border.js').read_text()
    border=edges.split('const borderTrees={',1)[1].split('\n}',1)[0]
    code=(src/'grounds.js').read_text().replace('...borderTrees',border)
    def loops(group):
        obj=code.split('const '+group+'={',1)[1].split('\n}',1)[0]
        return literal_eval('['+re.sub(r'^\s*(\w+):','',obj,flags=re.M)+']')
    trees=[[x,z,roundv(min(3,max(.75,r*.75)))] for area in loops('sites') for x,z,_,r,*_ in area]
    beds=[list(map(roundv,shape)) for area in loops('gardens') for _,shape in area]
    return trees,beds

def routes():
    roads=(src/'streets.js').read_text()
    paths=[]
    for name,width in [('east',24),('west',15),('coreA',14),('northRoad',14),('frontage',6),('stairWalk',7)]:
        line=literal_eval(re.search(r'^const '+name+'=(.+)$',roads,re.M)[1])
        if name in ('west','east'):
            line=[((x-900)/3,(z-900)/3) for z,x in line]
        if name=='stairWalk':
            line=[(x,z) for z,x in line]
        campus=np.asarray(line)@np.array([[c,-s],[s,c]])
        paths.append([width,path(campus)])
    layout=(src/'stair-layout.js').read_text()
    flights=literal_eval(layout.split('export const flights=',1)[1].split('export const landings=',1)[0])
    runs=[]
    for _,steps,_,_,*v in flights:
        q=np.array(v).reshape(4,2)@np.array([[c,-s],[s,c]])
        if sh.Polygon(q[[0,1,3,2]]).intersects(boundary):
            runs.append([steps,*path(q)])
    cores=(src/'cores.js').read_text().split('export const cells=',1)[1].split('\n]',1)[0]+']'
    positions=[[letter,roundv(x),roundv(z)] for letter,x,z,*_ in literal_eval(cores.replace('null','None'))]
    return paths,runs,positions

if __name__=='__main__':
    platforms,buildings,details=footprints()
    trees,gardens=flora()
    roads,flights,cores=routes()
    groups=locals().copy()
    with (src/'polyu-outlines.js').open('w') as out:
        for name in ('platforms','buildings','details','gardens','trees','roads','flights','cores'):
            records=groups[name]
            print(name,len(records))
            out.write('export const '+name+'=[\n')
            out.write(',\n'.join('  '+json.dumps(row,separators=(',',':')) for row in records))
            out.write('\n]\n')
