import {innovationEntry} from './innovationEntry.js'
import {lettering} from './lettering.js'
import * as T from 'three'
import {towerSurface} from './innovationGlass.js'
import {podium} from './innovationPodium.js'

const {abs,min,max,hypot,ceil,floor,round,sin,cos,PI}=Math
const up=new T.Vector3(0,1,0)
const elevations=[18.86,20.82,22.98,25.17,27.32,28.56,30.67,32.76,34.82,36.96,39.06,41.02,43.18,45.27,47.30,49.42,51.50,53.58,55.52,57.77,59.94,62.01,63.87,65.36,66.84,68.26,69.61,71.53,73.53,75.49]
const white=0xf2f6fc,lip=0xe7ebf2,alloy=0xbac7ce,frame=0x34454b
const position=(x,y,z)=>new T.Vector3(x,y,z)
const blend=(a,b,t)=>a.clone().lerp(b,t)
const travel=(p,n,t)=>p.clone().addScaledVector(n,t)
const ramp=(v,s,w)=>T.MathUtils.smoothstep(v,s-w,s+w)

function batch(){
  const p=[],c=[],uv=[],indices=[],color=new T.Color()
  function vertex(v,rgb,u=0,t=0,s=8){
    p.push(v.x,v.y,v.z)
    color.setHex(rgb)
    c.push(color.r,color.g,color.b)
    uv.push(u,t,s)
  }
  function triangle(a,b,d,rgb){
    const i=p.length/3
    vertex(a,rgb);vertex(b,rgb);vertex(d,rgb)
    indices.push(i,i+1,i+2)
  }
  function quad(a,b,d,e,rgb){
    const i=p.length/3
    vertex(a,rgb);vertex(b,rgb);vertex(d,rgb);vertex(e,rgb)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  function beam(a,b,r,n,color,depth=r){
    const tangent=b.clone().sub(a).normalize()
    const side=tangent.clone().cross(n).setLength(r*.5)
    const front=side.clone().cross(tangent).setLength(depth*.5)
    const ends=[a,b].map(q=>[1,-1].flatMap((k,i)=>[1,-1].map(j=>travel(travel(q,side,k),front,i?j:-j))))
    for(let k=0;k<4;k++)quad(ends[0][k],ends[0][(k+1)%4],ends[1][(k+1)%4],ends[1][k],color)
    quad(...ends[1],color)
    quad(...ends[0].reverse(),color)
  }
  function mesh(material){
    const g=new T.BufferGeometry()
    for(const [name,data] of [['position',p],['color',c],['panel',uv]])g.setAttribute(name,new T.Float32BufferAttribute(data,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const obj=new T.Mesh(g,material)
    obj.receiveShadow=obj.castShadow=true
    return obj
  }
  return {p,indices,vertex,triangle,quad,beam,mesh}
}

function sill(x,z){
  return 28.4-min(9.68,max(0,.327*(z+143)))*ramp(-x,36.5,9.5)
}

function classify(p,n){
  const {x,y,z}=p
  if(y>65&&y<75.56&&x>-33.2&&x<10&&z+.42*x>-168.4&&z+.535*x< -153.7&&z+1.06*x< -154.6&&!(y>73&&n.y>.85&&n.y<.994))return 8
  if(n.y>.999&&(abs(y-55.1)<.14||abs(y-59.2)<.14))return 9
  if(y<25.42&&z>-105&&x>-43&&(n.y>.25||n.y<-.24||n.z<-.4||y<16)){
    if(n.y>.75)return 4
    if(n.z>.62&&n.y>.18)return 5
    if(n.z<-.55&&n.x>.3&&n.y>.025)return 2
    if(n.y<-.6)return 2
    if(y<15.94&&z>-87&&n.z>.5&&n.x>.73&&abs(n.y)<.04)return -1
    return n.y<-.19?1:2
  }
  if(n.y>.52){
    if(y>42&&y<61&&n.y>.999)return 2
    if(y>61&&n.y>.8)return 3
    if(y>41&&n.y>.65)return 3
    return 2
  }
  if(n.y<-.55)return 2
  if(y>63.95&&abs(n.y)<.47)return 7
  if(y>41&&z>-117&&n.y>.34)return 2
  if(y<16.45)return 1
  return 0
}

function direction(p,n){
  if(n.z<-.72)return [.932,-.363,-.181]
  if(n.x<-.72&&n.z<-.4)return [.655,-.756,-.152]
  if(n.x<-.78)return [.16,.987,.143]
  if(n.x>.59&&n.z>.22)return [-.605,.797,.22]
  if(n.x>.78)return [.13,.992,.16]
  if(n.z>.75&&n.x<.12)return [.981,-.193,-.16]
  if(p.y>36&&p.z>-106)return [.965,-.262,-.15]
  return [.884,-.467,-.157]
}

function trace(a,b,c,u,v,w,level){
  const pts=[]
  function edge(p,q,s,t){
    if((s<=level)===(t<=level))return
    pts.push(blend(p,q,(level-s)/(t-s)))
  }
  edge(a,b,u,v);edge(b,c,v,w);edge(c,a,w,u)
  return pts
}

function skin(solid,shell,fins,accents){
  const slices=elevations.map(()=>[])
  let found=0
  solid.updateMatrixWorld(true)
  solid.traverse(o=>{
    const m=o.material
    if(!o.isMesh||!/^B365321848401063A0_/.test(m.name||m.userData.detail||''))return
    found++
    const g=o.geometry,attr=g.attributes.position,idx=g.index
    const vertex=i=>new T.Vector3().fromBufferAttribute(attr,idx?idx.getX(i):i).applyMatrix4(o.matrixWorld)
    const count=idx?idx.count:attr.count
    for(let i=0;i<count;i+=3){
      const a=vertex(i),b=vertex(i+1),c=vertex(i+2)
      const n=T.Triangle.getNormal(a,b,c,new T.Vector3())
      if(!n.lengthSq())continue
      const center=a.clone().add(b).add(c).divideScalar(3)
      const k=classify(center,n)
      if(k===-1)continue
      const [qx,qz,shear]=direction(center,n)
      const glass=k===0||k===7
      const project=v=>(qx*v.x+qz*v.z+(glass?shear*v.y:0))/(glass?1.37:k===1?1.55:1.31)
      const paint=v=>{
        let u=project(v),h=v.y/(glass?1:k===1?1.09:.973)
        if(n.y>.52||n.y<-.55){
          const angle=v.y<27?.645:v.y>61?-.501:.361
          u=(v.x*cos(angle)+v.z*sin(angle))/1.49
          h=(-v.x*sin(angle)+v.z*cos(angle))/1.02
        }
        const mech=k===8?(n.y>.6?0xb8b0a7:abs(n.y)<.3?0x73797b:0x878f8e):0xffffff
        shell.vertex(v,mech,u,h,k)
      }
      if(!(min(a.y,b.y,c.y)<=28.41&&(k===0||k===1)&&podium(shell,accents,[a,b,c],n,k,sill,paint))){
        const base=shell.p.length/3
        paint(a);paint(b);paint(c)
        shell.indices.push(base,base+1,base+2)
      }
      if(glass&&abs(n.y)<.48&&max(a.y,b.y,c.y)>=18.65){
        const lo=min(a.y,b.y,c.y),hi=max(a.y,b.y,c.y)
        for(let j=0;j<elevations.length;j++){
          const y=elevations[j]
          if(lo>y||hi<=y)continue
          const [s,t]=trace(a,b,c,a.y,b.y,c.y,y)
          if(!s||s.distanceToSquared(t)<.0000001)continue
          if(y<28.5&&y<min(sill(s.x,s.z),sill(t.x,t.z))-.04)continue
          if((t.x-s.x)*n.z-(t.z-s.z)*n.x<0)slices[j].push([s,t,n])
          else slices[j].push([t,s,n])
        }
        const u=project(a),v=project(b),w=project(c)
        for(let j=ceil(min(u,v,w));j<max(u,v,w);j++){
          const [s,t]=trace(a,b,c,u,v,w,j)
          if(!s||s.distanceToSquared(t)<.003)continue
          if(abs(s.y-t.y)>.001){
            const left=s.y-sill(s.x,s.z),right=t.y-sill(t.x,t.z)
            if(left<=0&&right<=0)continue
            if(left<0)s.lerp(t,-left/(right-left))
            if(right<0)t.lerp(s,-right/(left-right))
          }
          if(k===7&&min(s.x,t.x)<-29)continue
          const step=position(qx,0,qz).setLength(.027)
          const d=travel(s,n,.048),e=travel(t,n,.048)
          accents.quad(travel(d,step,-1),travel(d,step,1),travel(e,step,1),travel(e,step,-1),frame)
          accents.quad(travel(d,step,1),travel(s,step,1),travel(t,step,1),travel(e,step,1),alloy)
        }
      }
    }
    m.visible=false
    delete m.userData.detail
  })
  if(found)for(let j=0;j<slices.length;j++)ribbons(slices[j],j,fins)
  return found
}

function ribbons(segments,j,fins){
  const y=elevations[j]
  const upper=y>63.5,thin=j%2===0
  const joins=new Map()
  function junction(p){
    const key=round(p.x*500)*1000000+round(p.z*500)
    if(!joins.has(key))joins.set(key,{p,n:new T.Vector3(),count:0})
    return joins.get(key)
  }
  const lines=[]
  for(const [a,b,n] of segments){
    const start=junction(a),end=junction(b)
    for(const q of [start,end]){q.n.add(n);q.count++}
    lines.push([start,end])
  }
  const ends=Array.from(joins.values()).filter(q=>q.count===1)
  for(const a of ends){
    if(a.count!==1)continue
    let best=.0225,other
    for(const b of ends){
      if(b===a||b.count!==1||a.n.dot(b.n)<.3)continue
      const d=a.p.distanceToSquared(b.p)
      if(d<best){best=d;other=b}
    }
    if(!other)continue
    a.p.lerp(other.p,.5)
    a.n.add(other.n)
    other.p.copy(a.p)
    other.n.copy(a.n)
    a.count=other.count=2
  }
  for(const q of joins.values())q.n.normalize()
  const next=new Map(),incoming=new Set(),spans=[]
  for(const [a,b] of lines){
    if(next.has(a)||incoming.has(b)){
      spans.push([a,b,0,a.p.distanceTo(b.p)/1.37])
      continue
    }
    next.set(a,b)
    incoming.add(b)
  }
  function chain(start){
    const loop=[start]
    let q=start
    while(next.has(q)){
      const b=next.get(q)
      next.delete(q)
      q=b
      loop.push(q)
    }
    if(loop.length===1)return
    let distance=0
    const samples=[0]
    for(let i=1;i<loop.length;i++){
      distance+=loop[i-1].p.distanceTo(loop[i].p)
      samples.push(distance)
    }
    const pitch=distance>1.2?distance/round(distance/1.37):1.37
    for(let i=1;i<loop.length;i++){
      const a=loop[i-1]
      const begin=i-1
      while(i+1<loop.length){
        const mid=loop[i],b=loop[i+1]
        if(mid.count!==2||mid.n.dot(a.n)<.99999||mid.n.dot(b.n)<.99999||samples[i+1]<=samples[begin])break
        if(a.p.distanceTo(b.p)>1.73||mid.p.distanceToSquared(blend(a.p,b.p,(samples[i]-samples[begin])/(samples[i+1]-samples[begin])))>4e-6)break
        i++
      }
      spans.push([a,loop[i],samples[begin]/pitch,samples[i]/pitch])
    }
  }
  for(const a of next.keys())if(!incoming.has(a))chain(a)
  for(const a of next.keys())chain(a)
  function row(p,n,finish=1){
    const x=p.x,z=p.z
    const side=ramp(z,-145-.30*x,6)
    const east=ramp(x,-28,17)
    const valley=1-ramp(z,-117,2.3)
    const south=ramp(z,-113,3)
    const kink=ramp(z,-129+5*sin(j*1.41),1.62)
    const bend=ramp(x,-34+6*sin(j*2.4),2.21)
    const crest=ramp(x,-15+4*sin(j*1.1),2.95)
    const change=side*(.61*kink*east+.36*(1-bend)*south)+(1-side)*(.32*(1-bend)+.28*(1-crest))
    let shift=(thin?-.94:.79)*change
    if(upper)shift=-(1-ramp(x,-13-(29-j)*3.1+4*sin(j),2.74))*(j===29?0:.95)
    if(y<28.5)shift*=.24
    if(y>69.5)shift*=ramp(z,-154,3)
    const clear=upper?1:1.-.37*valley*side*(1-east)
    const taper=finish*(y<28.5?ramp(y-sill(x,z),.12,.71):1)
    const depth=taper*(upper?.55:(thin?.89:1.14)+.12*sin(.15*x+j))*clear
    const height=max(.075,taper*((upper?.64:thin?.74:.92)+.08*sin(.25*x+j)))
    const face=position(n.x,0,n.z).normalize()
    const move=(r,h)=>travel(travel(p,up,shift+h),face,r-(shift+h)*n.y-.15*(1-taper))
    return [move(-.09,.055),move(depth-.065,.055),move(depth,-.025),move(depth-.043,-.185),
      move(depth*.67,-height*.43),move(depth*.53,-height*.86),move(depth*.49,-height),move(-.13,-height+.035)]
  }
  const palette=[0xe9eaeb,white,white,white,lip,lip,alloy]
  function close(r){
    for(let i=1;i+1<r.length;i++)fins.triangle(r[0],r[i],r[i+1],lip)
  }
  for(const [a,b,first,last] of spans){
    const count=ceil(a.p.distanceTo(b.p)/(upper?2.45:2.87))
    const coverage=t=>min(a.count===1?.14+.86*ramp(t,.46,.52):1,b.count===1?.14+.86*ramp(1-t,.46,.52):1)
    let prev=row(a.p,a.n,coverage(0))
    if(a.count===1)close(prev)
    for(let i=1;i<=count;i++){
      const curr=row(blend(a.p,b.p,i/count),blend(a.n,b.n,i/count).normalize(),coverage(i/count))
      for(let k=0;k+1<curr.length;k++){
        const a=first+(last-first)*(i-1)/count,b=first+(last-first)*i/count
        const base=fins.p.length/3
        fins.vertex(prev[k],palette[k],a,k)
        fins.vertex(curr[k],palette[k],b,k)
        fins.vertex(curr[k+1],palette[k],b,k+1)
        fins.vertex(prev[k+1],palette[k],a,k+1)
        fins.indices.push(base,base+1,base+2,base,base+2,base+3)
      }
      prev=curr
    }
    if(b.count===1)close(prev)
  }
}
function entrance(frameWork,light,glaze,shell,hall){
  const origin=position(-19.89746,12.78974,-81.92383)
  const side=position(.599668,0,-.800249),out=position(.800249,0,.599668)
  const p=(u,h,d)=>travel(travel(travel(origin,side,u),up,h),out,d)
  const bar=(u,v,h,k,d,t,color,depth=t)=>frameWork.beam(p(u,h,d),p(v,k,d),t,out,color,depth)
  const pane=(a,b,c,d)=>glaze.quad(a,b,c,d,0xffffff)
  const face=(a,b,c,d,color)=>frameWork.quad(a,b,c,d,color)
  const steel=0x9daaad,bronze=0x636b6e,ink=0x19272f
  const q0=p(0,0,0),q1=p(6.233,0,0),q2=p(6.008,2.986,0),q3=p(1.371,2.908,0)
  pane(q0,q1,q2,q3)
  bar(.015,1.381,.018,2.915,.024,.073,alloy,.083)
  bar(6.22,6.00,.018,2.984,.02,.074,alloy,.083)
  bar(1.375,6.0,2.898,2.969,.019,.065,steel,.078)
  bar(.032,6.19,.036,.036,.022,.066,bronze,.092)
  bar(1.109,6.04,2.396,2.396,.028,.127,ink,.11)
  bar(1.13,6.03,2.432,2.432,.093,.072,steel,.018)
  for(let j=0;j<=4;j++){
    const u=1.389+j*1.106
    bar(u,u,.05,2.36,.014,.036,ink,.056)
    bar(u,u,.05,2.36,.05,.023,steel,.02)
    bar(u,u,2.46,2.91+j*.013,.004,.029,ink,.044)
    if(j===4)continue
    bar(u+.02,u+1.086,.097,.097,.02,.045,steel,.045)
    bar(u+.02,u+1.086,.96,.96,.017,.025,0xb2c4c7,.007)
    for(const edge of [.058,1.052])for(const h of [.196,2.21]){
      bar(u+edge-.049,u+edge+.049,h,h,.047,.066,bronze,.052)
    }
    const handle=u+(j%2?.109:.997)
    for(const h of [.79,1.52])frameWork.beam(p(handle,h,.017),p(handle,h,.112),.022,side,steel)
    bar(handle,handle,.674,1.647,.107,.029,0xd5d8dc)
    bar(handle,handle,.675,1.649,.126,.009,alloy)
  }
  bar(3.47,3.73,2.421,2.421,.11,.056,0x12171b,.08)
  hall.quad(p(-.13,.015,0),p(6.5,.015,0),p(6.5,.124,-5.12),p(-.13,.124,-5.12),0xb6b2a7)
  face(p(1.315,.023,-.083),p(5.854,.023,-.083),p(5.854,.058,-1.617),p(1.315,.058,-1.617),0x3e4241)
  for(let j=0;j<51;j++){
    const d=-.096-j*.03,h=.027-d*.023
    face(p(1.331,h,d),p(5.838,h,d),p(5.838,h,d-.009),p(1.331,h,d-.009),0x656867)
  }
  hall.quad(p(-.07,2.97,0),p(6.38,3.02,0),p(6.38,3.29,-5.1),p(-.07,3.27,-5.1),0x636966)
  hall.quad(p(-.18,0,-5),p(6.54,0,-5),p(6.54,3.37,-5),p(-.18,3.37,-5),0x2b3134)
  for(const u of [-.02,6.25]){
    hall.quad(p(u,0,.012),p(u,3.09,.012),p(u,3.42,-5.01),p(u,0,-5.01),0x7e8683)
  }
  for(let j=0;j<5;j++){
    const d=-.7-j*.89,h=2.92-d*.055
    light.quad(p(.15,h,d),p(5.96,h,d),p(5.96,h,d-.047),p(.15,h,d-.047),0xf7eddc)
    bar(.32,5.6,.018-.0213*d,.018-.0213*d,d,.005,0x878781,.005)
  }
  for(let j=0;j<12;j++){
    const h=.142*j+.062,d=-1.93-.243*j
    hall.beam(p(1.61,h,d),p(3.98,h,d),.142,out,0x444948,.243)
    bar(1.61,3.98,h+.07,h+.07,d+.121,.015,alloy)
  }
  for(const u of [1.57,4.02]){
    hall.quad(p(u,0,-1.78),p(u,.81,-1.78),p(u,2.54,-4.85),p(u,0,-4.85),0x979b9c)
    frameWork.beam(p(u,.82,-1.78),p(u,2.55,-4.85),.072,side,ink)
  }
  for(const u of [1.671,3.919]){
    const point=d=>p(u,.911-(d+1.77)*.56,d)
    frameWork.beam(point(-1.691),point(-4.94),.047,side,steel)
    for(const d of [-1.91,-3.27,-4.64]){
      frameWork.beam(point(d),point(d).addScaledVector(up,-.229),.027,side,bronze)
      frameWork.beam(point(d).addScaledVector(up,-.216),point(d).addScaledVector(up,-.216).addScaledVector(side,u<2?-.129:.129),.026,up,bronze)
    }
  }
  for(const u of [.009,6.221]){
    frameWork.beam(p(u,.14,-.06),p(u,.24,-5.05),.122,side,0x494f51,.066)
    for(const h of [1.61,1.96]){
      frameWork.beam(p(u,h,-1.246),p(u,h+1.12,-4.796),.086,side,bronze,.062)
      const s=u<1?u+.032:u-.032
      light.quad(p(s,h-.022,-1.263),p(s,h+.024,-1.263),p(s,h+1.135,-4.773),p(s,h+1.089,-4.773),0xf4cb91)
    }
  }
  innovationEntry(frameWork,light,shell,p)
}

function plant(accents){
  for(const [x,y,z,r] of [
    [-28.62,73.38,-151.006,1.255],[-26.098,73.38,-152.338,1.27],
    [-20.333,73.41,-153.676,1.232],[-17.667,73.34,-155.2,1.252],
    [-13.554,73.38,-157.499,1.252],[-10.848,73.38,-159,1.248],
    [-4.488,73.27,-163.297,.862]
  ]){
    const p=(a,l,h)=>position(x+r*l*cos(a),y+h,z+r*l*sin(a))
    const step=2*PI/28
    for(let i=0;i<28;i++){
      const a=i*step,b=a+step
      accents.quad(p(a,1.004,.028),p(b,1.004,.028),p(b,.909,.025),p(a,.909,.025),alloy)
      accents.quad(p(a,.91,.025),p(b,.91,.025),p(b,.14,.026),p(a,.14,.026),0x222b2e)
      if(!(i%2)){
        accents.quad(p(a,.14,.034),p(a+.206,.14,.034),p(b-.113,.9,.042),p(b-.32,.88,.042),0x687679)
        accents.quad(p(a,.14,.047),p(a+.031,.14,.047),p(a+.013,.92,.047),p(a,.92,.047),0xbec2c1)
      }
      for(const d of [.33,.58,.77])accents.quad(p(a,d,.049),p(b,d,.049),p(b,d+.012,.049),p(a,d+.012,.049),0x838f93)
    }
  }
}

function forecourt(shell){
  const control=[
    [-19.897,12.79,-81.924],[-16.16,12.79,-86.911],[-18.135,12.816,-81.117],
    [-16.602,12.79,-81.94],[-15.438,12.807,-79.676],[-15.28,12.79,-80.395],
    [-14.586,12.768,-79.264],[-12.456,12.79,-82.199],[-8.641,12.79,-80.678],
    [-9.511,12.79,-78.57],[-8.607,12.79,-76.734],[-8.264,12.79,-81.501],
    [-7.731,12.79,-80.137],[-15.435,12.79,-87.415],[-19.365,12.886,-81.516]
  ]
  const i=shell.p.length/3
  for(const [x,y,z] of control){
    shell.vertex(position(x,y+.011,z),0xffffff,(.6*x-.8*z)/.84,(.8*x+.6*z)/.42,10)
  }
  for(const face of [[2,1,0],[1,2,3],[3,2,4],[3,4,5],[5,4,6],[5,6,7],[5,7,1],[5,1,3],
    [8,7,6],[8,6,9],[9,6,10],[9,10,12],[12,8,9],[12,11,8],[11,7,8],[11,1,7],[13,1,11],[14,2,0]]){
    shell.indices.push(...face.map(k=>i+k))
  }
}

function towerName(root,metal){
  const a=-2.736
  const normal=position(sin(a),0,cos(a))
  const anchor=(u,h,d)=>{
    const p=position(-12.09+u*cos(a),70.21+h,-164.45-u*sin(a))
    return travel(p,normal,d-.118-.073*h)
  }
  for(const y of [-.133,.123])metal.beam(anchor(-7.918,y,-.042),anchor(7.918,y,-.042),.036,normal,0x42535c,.091)
  lettering(root,'Jockey Club Innovation Tower',16.2,1.03,anchor,0xf7f5ea)
}

export function innovation(scene,solid,maps){
  const shell=batch(),fins=batch(),accents=batch()
  if(!skin(solid,shell,fins,accents))return ()=>{}
  forecourt(shell)
  const root=new T.Group()
  const surface=towerSurface(maps)
  const metal=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  root.name='Jockey Club Innovation Tower'
  const near=new T.Group()
  const lights=batch(),glass=batch(),hall=batch()
  entrance(accents,lights,glass,shell,hall)
  const enclosure=hall.mesh(metal)
  enclosure.name='JCIT · entrance'
  const host=solid.getObjectByName('B365321848401063A0')||solid
  host.attach(enclosure)
  plant(accents)
  towerName(root,accents)
  const vision=new T.MeshPhongMaterial({color:0x637e89,side:T.DoubleSide,specular:0xd7f3ff,shininess:85,transparent:true,opacity:.39,depthWrite:false})
  const panes=glass.mesh(vision)
  const aluminium=metal.clone()
  aluminium.name='JCIT / aluminium fins'
  aluminium.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 panel; varying vec2 skinUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n skinUV=panel.xy;')
    shader.fragmentShader='varying vec2 skinUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float footprint=max(.00001,fwidth(skinUV.x));
      float seam=abs(fract(skinUV.x+.5)-.5);
      float reveal=1.-smoothstep(.0028-footprint*.5,.0028+footprint*.5,seam);
      float bevel=1.-smoothstep(.0048-footprint*.5,.0048+footprint*.5,abs(seam-.0055));
      float fade=step(.000011,footprint)*min(1.,.0056/footprint);
      diffuseColor.rgb*=1.+fade*(.082*bevel-.66*reveal);
    `)
  }
  panes.castShadow=false
  near.add(fins.mesh(aluminium),accents.mesh(metal),panes,lights.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})))
  root.add(shell.mesh(surface.material),near)
  scene.add(root)
  return texture=>{
    surface.reflect(texture)
    vision.envMap=texture
    vision.combine=T.MixOperation
    vision.reflectivity=.23
    vision.needsUpdate=true
  }
}
