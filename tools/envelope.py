from geometry import root, file, np
from shapely import Polygon,union_all,get_parts
from collections import defaultdict
import json,sys
def planes(path,minArea=2):
    sets=defaultdict(list)
    for v,i,n,uv,img in file(path):
        pts=v[i]
        nor=np.cross(pts[:,1]-pts[:,0],pts[:,2]-pts[:,0])
        mag=np.linalg.norm(nor,axis=-1)
        nor/=np.maximum(mag[:,None],1e-10)
        keep=(abs(nor[:,1])<.005)&(mag>.001)
        if not keep.any():continue
        x,y,z=pts[keep].transpose(2,0,1)
        nn=nor[keep]
        yaw=np.arctan2(nn[:,0],nn[:,2])
        for j,angle in enumerate(np.round(yaw*1800/np.pi)):
            a=np.deg2rad(angle/10)
            key=(int(angle)%3600,round((x[j,0]*np.sin(a)+z[j,0]*np.cos(a))*10))
            sets[key].append((pts[keep][j] if False else np.stack((x[j],y[j],z[j]),axis=1),mag[keep][j]*.5,nn[j],img))
    output=[]
    for (ang,dist),items in sets.items():
        size=sum(x[1] for x in items)
        if size<minArea:continue
        n=sum(w*normal for _,w,normal,_ in items)
        n/=np.linalg.norm(n)
        a=np.arctan2(n[0],n[2])
        p=np.array([p for p,*_ in items])
        d=(p[:,:,0]*np.sin(a)+p[:,:,2]*np.cos(a)).mean()
        u=p[:,:,0]*np.cos(a)-p[:,:,2]*np.sin(a)
        polys=[Polygon(t) for t in np.stack((u,p[:,:,1]),axis=-1)]
        wall=union_all(polys,grid_size=.003).buffer(.02,join_style='mitre').buffer(-.02,join_style='mitre').simplify(.015)
        for area in get_parts(wall):
            if area.area<minArea:continue
            u0,y0,u1,y1=area.bounds
            output.append((area.area,(u1-u0)*(y1-y0),(u0,y0,u1,y1),a,d,area,path.stem))
    return sorted(output,reverse=True,key=lambda s:s[0])
if __name__=='__main__':
    for f in sorted((root/'sources').glob('B*.gltf')):
        if not any(f.stem.startswith('B36'+i) for i in sys.argv[1:]):continue
        data=planes(f)
        print(f.stem,len(data),round(sum(x[0] for x in data)))
        for j,(ar,b,(u0,y0,u1,y1),a,d,p,name) in enumerate(data[:24]):
            m=(u0+u1)/2
            z=d*np.cos(a)-m*np.sin(a)
            x=d*np.sin(a)+m*np.cos(a)
            print('%02d %4d %4.2f θ%6.1f  u%6.1f v%6.1f  w%5.1f  y%5.1f-%5.1f'%(j,ar,ar/b,(a*180/np.pi+15.5+180)%360-180,.96363*x+.26724*z,.96363*z-.26724*x,u1-u0,y0,y1))
