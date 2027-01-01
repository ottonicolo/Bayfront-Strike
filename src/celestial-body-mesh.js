import * as T from 'three'

export const tau=Math.PI*2
export const mix=(a,b,t)=>a+(b-a)*t
export const sat=t=>Math.min(1,Math.max(0,t))
export function ease(a,b,v){
  const t=sat((v-a)/(b-a))
  return t*t*(3-2*t)
}
export function spline(path,t){
  const i=Math.min(path.length-2,Math.floor(sat(t)*(path.length-1)))
  const s=sat(t)*(path.length-1)-i
  const a=path[Math.max(0,i-1)],b=path[i],c=path[i+1],d=path[Math.min(path.length-1,i+2)]
  return b.map((v,k)=>v+s*.5*(c[k]-a[k]+s*(2*a[k]-5*v+4*c[k]-d[k]+s*(3*(v-c[k])+d[k]-a[k]))))
}
export function swatch(color,tile=0,amount=0,sheen=.04,glow=0){
  return {color,tile,amount,sheen,glow}
}
export const gild=swatch(0xf6b84c,0,0,.86,.06)
export const lightGold=swatch(0xffdf87,0,0,.7,.17)
export const metal=swatch(0xc7c3db,0,0,.78)
export const leather=swatch(0x2d2836,0,0,.19)
export const black=swatch(0x231b2b,0,0,.035)
export const peach=swatch(0xffd6be,0,0,.02)
export const tint=(sw,t)=>({...sw,gain:(sw.gain??1)*t})
export function chain(names,t){
  const n=names.length-1,k=Math.min(n-1,Math.floor(sat(t)*n))
  return [names[k],names[k+1],sat(t)*n-k]
}

export function atelier(){
  const coords=[],uv=[],rgb=[],coat=[],joint=[],mass=[],indices=[],weld=[]
  const bones=[],keys={},colors=new Map()
  function bone(key,parent,x,y,z){
    const at=[x,y,z]
    keys[key]=bones.length
    bones.push({key,parent,at})
    return key
  }
  function vertex(sw,link,p,u,v,k=1){
    if(typeof sw==='number')sw=swatch(sw)
    let c=colors.get(sw.color)
    if(!c){c=new T.Color(sw.color);colors.set(sw.color,c)}
    const t=(sw.gain??1)*k
    coords.push(p[0]*.001,p[1]*.001,p[2]*.001)
    rgb.push(c.r*t,c.g*t,c.b*t)
    uv.push(u,v)
    coat.push(sw.tile,sw.amount,sw.sheen,sw.glow)
    const [a,b,w]=Array.isArray(link)?link:[link,link,0]
    joint.push(keys[a],keys[b],0,0)
    mass.push(1-w,w,0,0)
  }
  function grid(sw,link,n,m,point,{reverse=false,loop=false,uvMap,shade}={}){
    const base=coords.length/3
    for(let j=0;j<=m;j++){
      const v=j/m
      for(let i=0;i<=n;i++){
        const u=i/n,p=point(u,v,i,j)
        const style=typeof sw==='function'?sw(u,v,p):sw
        const attach=typeof link==='function'?link(u,v,p):link
        const st=uvMap?uvMap(u,v,p):[u,v]
        vertex(style,attach,p,st[0],st[1],shade?shade(u,v,p):1)
        if(!i||!j)continue
        const d=base+j*(n+1)+i,c=d-1,b=d-n-1,a=b-1
        if(reverse)indices.push(a,c,b,b,c,d)
        else indices.push(a,b,c,b,d,c)
      }
      if(loop)weld.push(base+j*(n+1),base+j*(n+1)+n)
    }
    return point
  }
  function loft(sw,link,rows,n=20,options={}){
    const {x=0,z=0,detail=1,power=1,shape,span=[-Math.PI,Math.PI],cap=false}=options
    rows=rows.map(([y,r,d,z=0,x=0])=>[y,r,d,z,x])
    const m=(rows.length-1)*detail
    const levels=Array.from({length:m+1},(_,i)=>spline(rows,i/m))
    const warp=a=>power===1?a:Math.sign(a)*Math.abs(a)**power
    const point=(u,v,i,j)=>{
      const row=j==null?spline(rows,v):levels[j]
      const [y,r,d,off=0,side=0]=row
      const a=mix(span[0],span[1],u),s=warp(Math.sin(a)),c=warp(Math.cos(a))
      const p=[x+side+s*r,y,z+off-c*d]
      return shape?shape(p,a,v,row,u):p
    }
    const flip=rows[0][0]<rows.at(-1)[0]
    grid(sw,link,n,m,point,{...options,loop:span[1]-span[0]>=tau-.001,reverse:options.reverse??flip})
    if(cap){
      for(const v of [0,1]){
        const row=rows[v?rows.length-1:0],cx=x+(row[4]??0),cz=z+(row[3]??0)
        grid(sw,typeof link==='function'?(u,t,p)=>link(u,v,p):link,n,1,(u,t)=>{
          const [px,y,pz]=point(u,v)
          return [mix(px,cx,t*.999),mix(y,row[0],t),mix(pz,cz,t*.999)]
        },{reverse:v===0?!flip:flip})
      }
    }
    return point
  }
  function oval(sw,link,x,y,z,w,h,d,n=12,m=8,orient){
    const a=new T.Vector3()
    return grid(sw,link,n,m,(u,v)=>{
      const phi=Math.PI*(v-.5)*.999,r=Math.cos(phi)
      a.set(w*Math.sin(tau*u)*r,-h*Math.sin(phi),-d*Math.cos(tau*u)*r)
      if(orient)a.applyQuaternion(orient)
      return [x+a.x,y+a.y,z+a.z]
    },{loop:true})
  }
  function tube(sw,link,path,radius=1,opts={}){
    const {n=7,m=(path.length-1)*2,axis=[1,0,0],flat=1,twist=0,cap=false}=opts
    const rings=[],normal=new T.Vector3(...axis).normalize(),cross=new T.Vector3()
    const tangent=new T.Vector3(),prev=new T.Vector3(),turn=new T.Quaternion()
    for(let j=0;j<=m;j++){
      const v=j/m,p=spline(path,v),p0=spline(path,v-.001),p1=spline(path,v+.001)
      tangent.set(p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]).normalize()
      if(j)normal.applyQuaternion(turn.setFromUnitVectors(prev,tangent))
      else{
        if(Math.abs(tangent.dot(normal))>.98)normal.set(0,0,1)
        if(Math.abs(tangent.dot(normal))>.98)normal.set(0,1,0)
        normal.addScaledVector(tangent,-tangent.dot(normal)).normalize()
      }
      cross.crossVectors(tangent,normal).normalize()
      prev.copy(tangent)
      const r=Math.max(.04,p[3]??radius),h=Math.max(.04,p[4]??r*flat)
      rings.push({p,w:normal.clone().multiplyScalar(r),d:cross.clone().multiplyScalar(h)})
    }
    function point(u,v,i,j){
      const {p,w,d}=rings[j??Math.round(sat(v)*m)]
      const a=tau*u+v*twist,cs=Math.cos(a),sn=Math.sin(a)
      return [p[0]+w.x*cs+d.x*sn,p[1]+w.y*cs+d.y*sn,p[2]+w.z*cs+d.z*sn]
    }
    grid(sw,link,n,m,point,{...opts,loop:true})
    if(cap)for(const v of [0,1])grid(sw,typeof link==='function'?(u,t,p)=>link(u,v,p):link,n,1,(u,t)=>{
      const c=rings[v*m].p
      return point(u,v).map((q,i)=>mix(q,c[i],t*.999))
    },{reverse:v===0})
    return point
  }
  function patch(sw,link,rows,opts={}){
    const {n=3,m=rows.length-1}=opts
    const left=rows.map(r=>r[0]),right=rows.map(r=>r[1])
    const point=(u,v)=>{
      const a=spline(left,v),b=spline(right,v)
      return a.map((q,i)=>mix(q,b[i],u))
    }
    return grid(sw,link,n,m,point,opts)
  }
  function seam(sw,link,point,a,b,r=1.5,m=12,n=5){
    const path=Array.from({length:m+1},(_,i)=>point(mix(a[0],b[0],i/m),mix(a[1],b[1],i/m)))
    return tube(sw,link,path,r,{m,n})
  }
  function result(){
    const g=new T.BufferGeometry()
    for(const [key,values,size] of [['position',coords,3],['color',rgb,3],['uv',uv,2],['finish',coat,4],['skinIndex',joint,4],['skinWeight',mass,4]]){
      const attr=key==='skinIndex'?new T.Uint16BufferAttribute(values,size):new T.Float32BufferAttribute(values,size)
      g.setAttribute(key,attr)
    }
    g.setIndex(indices)
    g.computeVertexNormals()
    const attribute=g.attributes.normal,v=new T.Vector3(),w=new T.Vector3()
    for(let i=0;i<weld.length;i+=2){
      const a=weld[i],b=weld[i+1]
      v.fromBufferAttribute(attribute,a).add(w.fromBufferAttribute(attribute,b)).normalize()
      attribute.setXYZ(a,v.x,v.y,v.z)
      attribute.setXYZ(b,v.x,v.y,v.z)
    }
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return {geometry:g,bones}
  }
  return {bone,grid,loft,oval,tube,patch,seam,result}
}
