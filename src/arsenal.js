import * as T from 'three'

const graphite=0x272f37,blue=0x364550,slate=0x485660,edge=0x70808a,alloy=0x9ba6a8
const dark=0x151c23,black=0x080e14,carbon=0x24303a,leather=0x19232c,mesh=0x33444b
const pearl=0xdddcd1,sand=0xb3b7b3,teal=0x1d887e,mint=0x4fead0,gold=0xf7ae48
const cos=Math.cos,sin=Math.sin
const clamp=v=>Math.max(0,Math.min(1,v))
const mix=(a,b,t)=>a+(b-a)*t
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const curve=(p,a,b,c,d)=>ease((p-a)/(b-a))*(1-ease((p-c)/(d-c)))
const profiles={
  rifle:{title:'KESTREL',code:'R-24',capacity:24,length:548,sightY:92,sightZ:-48,
    hipDepth:447,aimDepth:272,side:182,drop:152,grip:289,rear:97},
  smg:{title:'SWIFT',code:'S-32',capacity:32,length:355,sightY:78,sightZ:-37,
    hipDepth:399,aimDepth:266,side:169,drop:144,grip:211,rear:82},
  marksman:{title:'HARRIER',code:'M-10',capacity:10,length:756,sightY:107,sightZ:64,
    hipDepth:526,aimDepth:205,side:203,drop:164,grip:338,rear:123},
  pistol:{title:'FINCH',code:'P-12',capacity:12,length:211,sightY:46,sightZ:57,
    hipDepth:391,aimDepth:288,side:123,drop:112,grip:75,rear:73}
}

const alloys=new Set([slate,edge,alloy,graphite,blue]),weaves=new Set([mesh,leather,carbon])
const palette=new Map()
function pigment(id){
  if(!palette.has(id)){
    const color=new T.Color(id)
    const steel=alloys.has(id),cloth=weaves.has(id),glow=id===mint||id===gold
    const rough=cloth?.86:steel?(id===edge?.36:.486):glow?.31:id===dark?.58:.39
    const metal=steel?.53:cloth?.016:id===dark?.24:.13
    palette.set(id,[color.r,color.g,color.b,rough,metal,glow?1.14:0,cloth?1:0])
  }
  return palette.get(id)
}
function surface(){
  const m=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true})
  m.onBeforeCompile=shader=>{
    const header='varying vec4 inlay; varying vec3 pointMm; varying vec4 edges;\n'
    shader.vertexShader='attribute vec4 finish; attribute vec4 wear; '+header+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n inlay=finish; pointMm=position; edges=wear;')
    shader.fragmentShader=header+`
      float grainAt(vec3 q){
        q=fract(q*vec3(.1031,.103,.0973));
        q+=dot(q,q.yxz+31.21);
        return fract((q.x+q.z)*q.y);
      }
      `+shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      roughnessFactor=inlay.x;
      metalnessFactor=inlay.y;
      #include <normal_fragment_begin>
      vec3 p=pointMm;
      float g=grainAt(floor(p*2.85))-.5;
      vec2 dir=vec2(p.z+p.x*.81,p.y-p.x*.63);
      vec2 waves=vec2(dir.x+dir.y,dir.x-dir.y)*3.05;
      vec2 anti=1.-smoothstep(vec2(.45),vec2(2.5),fwidth(waves));
      vec2 weft=sin(waves)*anti;
      float twill=dot(weft,vec2(.132,.113));
      vec2 nudge=mix(vec2(g,grainAt(floor(p*3.17))-.5)*.042,weft*.091,inlay.w);
      normal=normalize(normal+vec3(nudge,0.));
      float brush=sin(p.y*11.+p.x*2.1+p.z*.42)*.043;
      float patina=grainAt(floor(vec3(p.x*5.,p.y*5.,p.z*.43)))-.5;
      float fine=1.-smoothstep(.62,2.,length(fwidth(p)));
      diffuseColor.rgb*=1.+fine*(g*.176+patina*.127*inlay.y)+mix(brush*fine,twill,inlay.w);
      roughnessFactor=clamp(roughnessFactor+fine*g*.107,.14,.98);
      float lower=mix(.56,1.,smoothstep(-76.,15.,p.y));
      diffuseColor.rgb*=lower;
      float border=min(min(edges.x,edges.y),min(edges.z,edges.w));
      float wear=(1.-smoothstep(.0,.52+min(1.,.57*fwidth(border)),border))*(.71+.33*g)*(1.-inlay.w);
      diffuseColor.rgb+=vec3(.053,.066,.068)*wear;
      roughnessFactor-=min(.102,wear*.23);
      totalEmissiveRadiance+=inlay.z*diffuseColor.rgb;`)
    .replace('#include <opaque_fragment>',`
      vec3 V=normalize(vViewPosition);
      vec3 spec=reflect(-V,normal);
      float rim=pow(1.-abs(dot(V,normal)),3.);
      float band=smoothstep(.67,.94,spec.y)+.65*smoothstep(.8,.99,dot(spec,normalize(vec3(-.9,.22,.47))));
      float sweep=pow(max(0.,dot(spec,normalize(vec3(.73,.3,-.63)))),18.);
      outgoingLight+=mix(vec3(.59,.81,.90),vec3(1.,.91,.76),smoothstep(.02,.86,spec.x))*
        (.023+.15*inlay.y)*(.51*band+.40*rim+1.63*sweep+.21*max(0.,spec.y))*(1.-.86*inlay.w);
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>'bayfront-gear'
  return m
}

function corners(w,h,r){
  const a=w/2,b=h/2,t=Math.min(a*.92,b*.92,r)
  return [[-a+t,-b],[a-t,-b],[a,-b+t],[a,b-t],[a-t,b],[-a+t,b],[-a,b-t],[-a,-b+t]]
}
const circle=(r,n)=>Array.from({length:n},(_,i)=>[r*cos(i*Math.PI*2/n),r*sin(i*Math.PI*2/n)])
const layer=(x,y,z,w,h,r)=>corners(w,h,r).map(([u,v])=>[x+u,y+v,z])

function lineDistance(p,a,b){
  const u=p[0]-a[0],v=p[1]-a[1],w=p[2]-a[2]
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2]
  return Math.sqrt(Math.max(0,u*u+v*v+w*w-(u*x+v*y+w*z)**2/Math.max(.00001,x*x+y*y+z*z)))
}
function shadeCorners(g,ranges){
  const {position,normal,color}=g.attributes,p=position.array,n=normal.array,c=color.array
  const ambient=new Float32Array(p.length/3)
  for(let j=0;j<ranges.length;j+=2){
    const start=ranges[j],end=ranges[j+1]
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity
    for(let i=start;i<end;i+=3){
      x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i])
      y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1])
      z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2])
    }
    const w=x1-x0,h=y1-y0,d=z1-z0
    const r2=Math.min(.074*(w*h+w*d+h*d),.13*(w+h+d-Math.max(w,h,d))**2)
    if(r2<180)continue
    const x=(x1+x0)/2,y=(y1+y0)/2,z=(z1+z0)/2
    for(let i=0;i<p.length;i+=3){
      if(i===start)i=end
      if(i>=p.length)break
      const dz=z-p[i+2]
      if(dz*dz>r2*12)continue
      const dx=x-p[i],dy=y-p[i+1]
      const dist=dx*dx+dy*dy+dz*dz
      if(dist>r2*12)continue
      const f=dx*n[i]+dy*n[i+1]+dz*n[i+2]
      if(f>0)ambient[i/3]+=f/Math.sqrt(dist)*Math.min(.8,r2/dist)
    }
  }
  for(let i=0;i<p.length;i+=3){
    const shade=.35+.65/(1+.91*ambient[i/3])
    c[i]*=shade;c[i+1]*=shade;c[i+2]*=shade
  }
}

class Batch{
  constructor(){
    this.xyz=[]
    this.rgb=[]
    this.finish=[]
    this.indices=[]
    this.wear=[]
    this.solids=[]
  }
  face(pts,id,reverse=false){
    const n=this.xyz.length/3,[r,g,b,a,m,e,t]=pigment(id)
    if(pts.length===4){
      for(let i=0;i<4;i++){
        const p=pts[i],a=pts[(i+1)%4],b=pts[(i+2)%4],c=pts[(i+3)%4]
        const d1=lineDistance(p,a,b),d2=lineDistance(p,b,c)
        if(i===0)this.wear.push(0,d1,d2,0)
        if(i===1)this.wear.push(0,0,d1,d2)
        if(i===2)this.wear.push(d2,0,0,d1)
        if(i===3)this.wear.push(d1,d2,0,0)
      }
    }else for(let i=0;i<pts.length;i++)this.wear.push(100,100,100,100)
    for(const p of pts){
      this.xyz.push(...p)
      this.rgb.push(r,g,b)
      this.finish.push(a,m,e,t)
    }
    for(let i=2;i<pts.length;i++){
      if(reverse)this.indices.push(n,n+i,n+i-1)
      else this.indices.push(n,n+i-1,n+i)
    }
  }
  join(a,b,id){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      this.face([a[i],a[j],b[j],b[i]],id)
    }
  }
  solid(loops,id){
    const start=this.xyz.length
    this.face(loops[0],id,true)
    for(let i=1;i<loops.length;i++)this.join(loops[i-1],loops[i],id)
    this.face(loops.at(-1),id)
    this.solids.push(start,this.xyz.length)
  }
  box(x,y,z,w,h,d,id,r=0){
    if(!r){
      const loop=t=>[[x-w/2,y-h/2,t],[x+w/2,y-h/2,t],[x+w/2,y+h/2,t],[x-w/2,y+h/2,t]]
      this.solid([loop(z-d/2),loop(z+d/2)],id)
      return
    }
    const a=z-d/2,b=z+d/2,q=Math.min(r*.46,w*.19,h*.19,d*.183)
    this.solid([layer(x,y,a,w-2*q,h-2*q,r*.71),layer(x,y,a+q,w,h,r),
      layer(x,y,b-q,w,h,r),layer(x,y,b,w-2*q,h-2*q,r*.71)],id)
  }
  shell(id,...sections){
    this.solid(sections.map(([z,y,w,h,r=4,x=0])=>layer(x,y,z,w,h,r)),id)
  }
  panel(x,w,zy,id){
    this.solid([x-w/2,x+w/2].map(u=>zy.map(([z,y])=>[u,y,z])),id)
  }
  tube(a,b,r,id,n=12,q=r){
    const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u).normalize()
    const side=(Math.abs(dir.z)>.8?new T.Vector3(1,0,0):new T.Vector3(0,0,1)).cross(dir).normalize()
    const other=dir.clone().cross(side),ring=(p,t)=>circle(t,n).map(([x,y])=>p.clone().addScaledVector(side,x).addScaledVector(other,y).toArray())
    this.solid([ring(u,r),ring(v,q)],id)
  }
  barrel(z,l,r,id,n=16,k=r){
    this.tube([0,0,z],[0,0,z+l],r,id,n,k)
  }
  ring(x,y,z,d,id,outer,inner){
    const points=(shape,t)=>shape.map(([u,v])=>[x+u,y+v,z+t*d/2])
    const a=points(outer,-1),b=points(outer,1),c=points(inner,-1),e=points(inner,1)
    this.join(a,b,id);this.join(e,c,id);this.join(b,e,id);this.join(c,a,id)
  }
  basis(a,b,fn){
    const first=this.xyz.length
    const f=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize()
    const u=new T.Vector3(0,1,0).cross(f).normalize(),v=f.clone().cross(u)
    const p=new T.Vector3()
    fn()
    for(let i=first;i<this.xyz.length;i+=3){
      p.set(...a).addScaledVector(u,this.xyz[i]).addScaledVector(v,this.xyz[i+1]).addScaledVector(f,this.xyz[i+2])
      p.toArray(this.xyz,i)
    }
  }
  pad(x,y,z,w,h,d,id){
    const start=this.xyz.length/3,n=12
    for(let j=-3;j<=3;j++){
      const s=j*Math.PI/6,k=Math.pow(Math.max(.0001,cos(s)),.68)
      const t=z+d*Math.sign(s)*Math.pow(Math.abs(sin(s)),.68)*.5
      for(let i=0;i<n;i++){
        const a=i*Math.PI*2/n
        const a1=cos(a),a2=sin(a)
        this.xyz.push(x+w*.5*k*Math.sign(a1)*Math.pow(Math.abs(a1),.71),y+h*.5*k*Math.sign(a2)*Math.pow(Math.abs(a2),.71),t)
        const [r,g,b,m,s,e,c]=pigment(id)
        this.rgb.push(r,g,b)
        this.finish.push(m,s,e,c)
        this.wear.push(100,100,100,100)
        if(j!==-3){
          const p=start+(j+2)*n+i,q=start+(j+2)*n+(i+1)%n
          this.indices.push(p,q,q+n,p,q+n,p+n)
        }
      }
    }
  }
  screw(x,y,z,r=3){
    const s=x<0?-1:1
    this.tube([x-s,y,z],[x+s*.42,y,z],r,black,10)
    this.tube([x+s*.36,y,z],[x+s*1.07,y,z],r*.76,edge,8)
    this.tube([x+s*1.02,y,z],[x+s*1.17,y,z],r*.437,dark,6)
  }
  mount(group,name,material){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.setAttribute('finish',new T.Float32BufferAttribute(this.finish,4))
    g.setAttribute('wear',new T.Float32BufferAttribute(this.wear,4))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    shadeCorners(g,this.solids)
    const piece=new T.Mesh(g,material)
    piece.name=name
    group.add(piece)
    return piece
  }
}
function insignia(){
  if(typeof document==='undefined')return new T.MeshBasicMaterial({color:mint})
  const canvas=document.createElement('canvas')
  canvas.width=1536;canvas.height=1024
  const a=canvas.getContext('2d')
  const block=(x,y,w,h,col)=>{a.fillStyle=col;a.fillRect(x,y,w,h)}
  const word=(t,x,y,size,col,w=1100)=>{
    a.font='900 '+size+'px "Arial Black",Arial,sans-serif'
    a.fillStyle=col
    a.fillText(t,x,y,w)
  }
  const cyan='#57f3d4',cream='#ecebdc',ember='#ffba4f',bg='#121b22'
  block(0,0,1536,1024,bg)
  for(const [i,{title:name,code:id}] of Object.values(profiles).entries()){
    const y=160*i
    a.save()
    a.translate(0,y)
    for(let j=0;j<3;j++){
      a.fillStyle=j===0?cyan:cream
      a.beginPath()
      a.moveTo(28+j*46,36);a.lineTo(65+j*46,36);a.lineTo(97+j*46,81)
      a.lineTo(65+j*46,126);a.lineTo(28+j*46,126);a.lineTo(60+j*46,81);a.fill()
    }
    word(name,222,116,107,cream,704)
    block(962,26,5,104,'#536973')
    word(id,1013,110,88,cyan,236)
    for(let k=0;k<23;k++)block(1294+k*9,42,k%3===0?7:3,75,k%5?cream:ember)
    a.restore()
  }
  block(0,640,1536,160,'#202931')
  word('BAYFRONT',30,757,99,cream,703)
  for(let i=0;i<6;i++)block(809+i*23,673,14,87,i===0?ember:cyan)
  word('04 / 7C',1003,755,85,'#bdc9c9',425)
  for(let i=0;i<10;i++){
    const x=i*152
    word(String(i),x+20,984,195,cyan,117)
  }
  block(1450,658,38,118,cyan)
  block(1493,658,38,118,ember)
  const atlas=new T.CanvasTexture(canvas)
  atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=8
  const material=new T.MeshBasicMaterial({map:atlas,toneMapped:false,side:T.DoubleSide})
  material.name='Instrument ink'
  return material
}

function markings(group,material,key,spec){
  const id=Object.keys(profiles).indexOf(key)
  const xyz=[],uv=[],indices=[],digits=[]
  const rect=(n,x,y,w,h)=>{
    for(const [s,t] of [[0,1],[1,1],[1,0],[0,0]]){
      uv[n++]=(x+3+(w-6)*s)/1536
      uv[n++]=1-(y+3+(h-6)*t)/1024
    }
  }
  const panel=(x,y,z,w,h,side,row,index=-1)=>{
    const n=xyz.length/3
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      xyz.push(x+(side?0:u*w/2),y+v*h/2,z+(side?u*w/2:0))
    }
    indices.push(n,n+1,n+2,n,n+2,n+3)
    if(index<0)rect(uv.length,0,row*160,1536,160)
    else{
      digits.push(uv.length)
      rect(uv.length,index*152,800,152,224)
    }
  }
  if(key==='pistol')panel(-24.08,7,-48,87,9,true,id)
  else{
    panel(-38.24,-6,-10,109,12.5,true,id)
    panel(0,-11,spec.rear+.87,45,5,false,4)
  }
  const z=spec.rear+.9,y=key==='pistol'?4:9,h=key==='pistol'?12:17.3
  for(let k=0;k<2;k++)panel((k-.5)*h*.718,y,z,h*.733,h,false,0,k)
  const bar=xyz.length/3,length=key==='pistol'?22:31
  panel(0,y-h*.571,z+.18,length,1.36,false,4)
  const g=new T.BufferGeometry()
  const pos=new T.Float32BufferAttribute(xyz,3)
  g.setAttribute('position',pos)
  const attr=new T.Float32BufferAttribute(uv,2)
  g.setAttribute('uv',attr)
  g.setIndex(indices)
  const badge=new T.Mesh(g,material)
  badge.name='Identification'
  group.add(badge)
  let value=-1,capacity=0
  return (ammo,maxAmmo)=>{
    const amount=Math.max(0,Math.min(99,ammo|0))
    if(value===amount&&capacity===maxAmmo)return
    value=amount
    capacity=maxAmmo
    const fraction=clamp(amount/Math.max(1,maxAmmo))
    const edge=length*(Math.max(.065,fraction)-.5)
    pos.setX(bar+1,edge)
    pos.setX(bar+2,edge)
    pos.needsUpdate=true
    for(let k=bar;k<bar+4;k++)attr.setXY(k,(fraction<.26?1512:1469)/1536,.297)
    for(let j=0;j<2;j++){
      const offset=digits[j],x=(j?amount%10:Math.floor(amount/10))*152
      for(let k=0;k<4;k++)attr.setX(offset/2+k,(x+(k===0||k===3?3:149))/1536)
    }
    attr.needsUpdate=true
  }
}

function optic(group,body,key,spec){
  const y=spec.sightY,z=spec.sightZ,long=key==='marksman',mini=key==='smg'
  if(key==='pistol'){
    for(const d of [-1,1]){
      body.box(d*12,40,55,13,15,17,dark,2)
      body.box(d*10.4,44,63.8,5,4,1,mint)
    }
    body.box(0,38.5,-158,6,15,8,dark,1)
    body.box(0,43.8,-153.4,3.3,4.1,1,mint)
    return ()=>{}
  }
  const depth=long?142:mini?24:43
  const loop=(w,h)=>long?circle(w/2,40):corners(w,h,mini?7:12)
  const w=long?105:mini?74:85,h=long?105:mini?52:67
  const ring=(q,d,a,b,c)=>{
    body.ring(0,y,z+q,d,c,loop(w+a,h+a),loop(w+b,h+b))
  }
  const centre=z-depth*.5
  body.box(0,46,centre,43,17,depth+19,dark,4)
  body.box(0,54,centre,54,8,depth+9,slate,3)
  if(long){
    body.tube([0,y,z-249],[0,y,z-178],49,dark,28,57)
    body.tube([0,y,z-178],[0,y,z-59],30,graphite,24)
    body.tube([0,y,z-232],[0,y,z-199],53,pearl,28,55.2)
    body.tube([0,y,z-195],[0,y,z-189],56,teal,28)
    body.tube([0,y,z-187],[0,y,z-184],57,slate,28)
    body.tube([0,y,z-68],[0,y,z-18],37,blue,28,51)
    for(const offset of [-177,-165,-83,-70]){
      body.tube([0,y,z+offset],[0,y,z+offset+7],37,slate,24)
    }
    body.tube([0,y+26,z-117],[0,y+58,z-117],23,dark,20)
    body.tube([0,y+52,z-117],[0,y+55,z-117],23.6,teal,20)
    for(let i=0;i<22;i++){
      const a=Math.PI*i/11
      body.box(cos(a)*22.9,y+45,z-117+sin(a)*22.9,2.3,10,2.3,edge)
    }
    body.tube([-49,y,z-113],[-21,y,z-113],19,dark,20)
    body.tube([-51,y,z-113],[-48,y,z-113],15,edge,20)
    body.tube([-52,y,z-113],[-50,y,z-113],13,graphite,20)
    body.tube([-53,y,z-113],[-52,y,z-113],6.5,slate,16)
    body.box(-53,y+7,z-113,1,6,3.1,mint)
    ring(-15,29,5,-11,graphite)
    ring(-23,4,7,-8,teal)
    ring(-7,5,6,-9,slate)
    for(let k=0;k<44;k++){
      const a=k*Math.PI/22
      body.tube([55*cos(a),y+55*sin(a),z-19],[55*cos(a),y+55*sin(a),z-11],1.45,edge,5)
    }
    for(let k=0;k<32;k++){
      const a=k*Math.PI/16
      const q=k%8===0?gold:k%4===0?mint:edge
      const r=k%4===0?48.87:50.14
      body.tube([r*cos(a),y+r*sin(a),z+3.26],[52*cos(a),y+52*sin(a),z+3.26],k%4===0?.79:.5,q,5)
    }
  }else{
    ring(-depth*.5,depth,3,-10,mini?graphite:blue)
    ring(-depth+4,4,5,-9,black)
    ring(-6,3,5,-8,teal)
    for(const d of [-1,1]){
      body.box(d*w*.435,y-h*.36,centre,12,21,depth-3,graphite,3)
      body.screw(d*(w*.435+6),y-h*.34,centre,4.1)
      body.box(d*(w*.5-3.7),y+h*.16,z+3,2.1,8.9,1,mint)
    }
    if(mini){
      for(const d of [-1,1]){
        body.panel(d*(w*.5+3),8,[[centre-21,y-h*.46],[centre-7,y+h*.24],[centre+8,y+h*.34],[centre+21,y-h*.07],[centre+10,y-h*.41]],pearl)
        body.box(d*40.5,y-3,z+6,4.7,5.4,7,teal)
        body.screw(d*44.5,y-3,centre,4.4)
      }
      body.box(0,y+h*.5,z-7,23,5.3,17,dark,1)
      body.box(0,y+h*.5,z+2,13,2.8,2,gold)
    }else{
      body.tube([-w*.5-12,y-7,centre],[-w*.5+3,y-7,centre],10,dark,14)
      body.tube([-w*.5-13,y-7,centre],[-w*.5-9,y-7,centre],8,edge,14)
      body.tube([-w*.5-14,y-7,centre],[-w*.5-12,y-7,centre],6,dark,14)
      body.box(-w*.5-14,y-4,centre,1,4,2,mint)
    }
  }
  ring(.3,5,2,-8,black)
  ring(2.2,2,-5,-10,slate)
  const rx=w/2-4.7,ry=h/2-4.7
  const windowShape=new T.Shape()
  const contour=loop(w-9,h-9)
  contour.forEach(([x,q],i)=>i?windowShape.lineTo(x,q):windowShape.moveTo(x,q))
  windowShape.closePath()
  const g=new T.ShapeGeometry(windowShape)
  const uniforms={focus:{value:0},range:{value:new T.Vector2(rx,ry)},scope:{value:long?1:0}}
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    vertexShader:`varying vec2 lens;
      void main(){lens=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 lens;
      uniform vec2 range;
      uniform float focus;
      uniform float scope;
      void main(){
        vec2 p=lens/range;
        float r=length(p);
        float a=max(.55*fwidth(r),.002);
        vec2 xy=abs(p);
        float halo=scope>.5?r:max(xy.x,xy.y);
        float crosshair=1.-smoothstep(.003,.003+a,min(xy.x,xy.y));
        float dotSize=mix(.024,.011,scope);
        float d=1.-smoothstep(dotSize,dotSize+a,r);
        float ring=(1.-smoothstep(.009,.009+a,abs(r-.156)))*smoothstep(.056,.086,min(xy.x,xy.y));
        float tick=1.-smoothstep(.004,.004+a,abs(fract(r*8.+.5)-.5)*.125);
        float tickSize=.022+.019*step(.5,cos(r*25.13274));
        float pins=tick*(1.-smoothstep(tickSize,tickSize+a,min(xy.x,xy.y)))*smoothstep(.02,.16,r);
        float hair=max(pins,crosshair*smoothstep(.058,.14,r))*(scope>.5?.91:0.);
        float rim=dotSize+mix(.012,.006,scope);
        hair=max(hair,(1.-smoothstep(rim,rim+a,r))*.79);
        float vignette=scope*smoothstep(.865,1.,r);
        float clip=smoothstep(.56,1.,halo);
        float glare=.17*pow(max(0.,1.-abs(p.x+p.y*.52+.47)),7.);
        vec3 ink=mix(vec3(.024,.081,.109),vec3(.069,.203,.187),.5+.5*p.y);
        ink+=vec3(.23,.5,.53)*glare;
        float optical=mix(.16+.51*scope,.018,focus)+clip*.39+glare*.67+vignette*.62;
        float alignment=mix(.28,1.,smoothstep(.33,.95,focus));
        hair*=alignment;
        float mark=clamp(max(d,ring*(1.-scope))+exp(-r*26.)*.12,0.,1.)*alignment;
        vec3 rgb=mix(mix(ink,vec3(.014,.023,.025),hair),vec3(.22,1.,.81),mark);
        gl_FragColor=vec4(rgb,clamp(max(optical,max(hair,mark)),0.,1.));
        #include <colorspace_fragment>
      }`
  })
  const lens=new T.Mesh(g,mat)
  lens.name='Reflex'
  lens.position.set(0,y,z+3.1)
  lens.renderOrder=4
  group.add(lens)
  if(long){
    const mask=new T.Mesh(g,new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide}))
    mask.name='Eyepiece aperture'
    mask.renderOrder=-8
    mask.position.set(0,y,z+2.93)
    group.add(mask)
  }
  return t=>{uniforms.focus.value=t}
}
function digit(b,points,r){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],p=points[i],f=i===1?1:i===2?.95:.824
    b.tube(a,p,r*f,i===1?carbon:leather,10,r*f*.932)
    const start=a.map((v,k)=>mix(v,p[k],.12)),end=a.map((v,k)=>mix(v,p[k],i===points.length-1?.79:.82))
    b.tube(start,end,r*f*1.053,i===1?mesh:carbon,10,r*f)
    if(i===1||i===points.length-1)b.pad(...p,r*f*1.96,r*f*1.96,r*f*1.96,leather)
  }
}
function forearm(b,a,m,end,dir){
  const point=t=>a.map((v,k)=>mix(v,m[k],t))
  b.tube(a,m,64,carbon,16,46)
  b.tube(m,end,46,leather,16,36)
  b.pad(...m,95,93,93,leather)
  b.tube(point(.535),point(.913),55,mesh,16,50)
  for(const t of [.51,.86,.925])b.tube(point(t),point(t+.034),t===.51?56:52,dark,16)
  const p=t=>m.map((v,k)=>mix(v,end[k],t))
  b.tube(p(.07),p(.36),49,graphite,16,47)
  b.tube(p(.124),p(.175),49.8,teal,16)
  b.tube(p(.386),p(.414),44.7,edge,16)
  b.tube(p(.779),p(.845),40,dark,16)
  b.basis(p(.219),m,()=>{
    b.shell(blue,[-29,36,38,11],[-17,40,54,19],[16,40,54,20],[22,38,42,17])
    b.box(0,47,-2,41,12,38,slate,3)
    b.box(0,52,-2,35,6,31,dark,2)
    b.box(0,55,-2,27,1.7,23,black)
    for(let k=-1;k<=1;k++)b.box(k*8,56,-2,4.7,1.2,16-4*k,k===1?gold:mint)
    for(const d of [-1,1]){
      b.box(d*24,42,1,6,8,25,pearl,1.9)
      b.box(d*24,46,2,3,1.1,10,graphite)
    }
    b.shell(graphite,[-86,32,22,9],[-76,35,42,11],[-61,36,44,13],[-37,34,46,16])
    b.box(0,40,-60,19,6,36,blue,2)
    for(let i=0;i<3;i++)b.box(0,43.1,-67+7*i,11,1.2,2.2,i===1?teal:alloy)
  })
  b.basis(point(.704),a,()=>{
    b.shell(blue,[-66,41,42,16],[-41,44,63,20],[34,47,64,20],[50,46,54,18])
    b.shell(slate,[-47,50,35,12],[1,52,53,13],[40,53,56,16])
    b.box(0,57,13,35,6,39,dark,2)
    for(let i=0;i<4;i++)b.box(0,60,-1+9*i,24,3,4,blue,1)
    b.box(dir*15,60,7,2,1.4,22,teal)
    for(const k of [-1,1]){
      b.box(k*30,42,-3,8,12,64,graphite,3)
      b.box(k*29,49,4,3,3,48,teal)
      for(let i=0;i<7;i++)b.box(k*36,39,55+i*6,2.6,2,3.2,sand)
    }
  })
}
function rightHand(b,short){
  const u=short?0:4
  forearm(b,[236,-211,207],[83,-129,127],[30,-85,65],1)
  b.pad(28,-65,36,53,66,89,leather)
  b.pad(20,-64,7,49,77,50,carbon)
  for(let i=0;i<3;i++){
    const y=-59-16*i,z=-13+i*5+u
    digit(b,[[27,y,z+18],[19,y-3,z-6],[-6,y-3,z-9],[-21,y,z+3],[-19,y,z+19]],10.2-.62*i)
  }
  digit(b,[[34,-39,21],[36,-31,-12],[24,-33,-44],[4,-37,-49],[-5,-39,-40]],10.6)
  digit(b,[[25,-48,63],[-3,-47,40],[-22,-48,25],[-25,-45,-3]],13)
  b.pad(43,-40,23,25,19,59,graphite)
}

function leftHand(hand,compact,pistol){
  if(pistol){
    forearm(hand,[-279,-208,275],[-139,-93,113],[-49,-36,53],-1)
    hand.pad(-44,-17,35,56,60,77,carbon)
    for(let i=0;i<3;i++){
      const y=-12-i*15
      digit(hand,[[-48,y,13],[-42,y,-11],[-18,y-1,-18],[10,y-1,-20],[27,y,-5]],9.6-.43*i)
    }
    digit(hand,[[-54,1,49],[-49,23,24],[-35,26,1],[-30,24,-24]],12.7)
    hand.pad(-52,5,26,27,30,51,mesh)
    hand.box(-49,29,23,16,11,23,graphite,3.7)
    hand.box(-49,34,23,10,3,17,blue,1)
    hand.box(-49,36,23,8,1.3,2,mint)
    hand.pad(-54,-9,41,46,51,57,mesh)
    hand.box(-47,10,48,33,11,28,graphite,4.4)
    hand.box(-47,15,48,23,5,20,blue,2.5)
    for(let i=0;i<3;i++)hand.box(-55+i*8,18,48,4,1,13,i===1?teal:slate)
    for(let i=0;i<4;i++)hand.tube([-45-5*i,4,54],[-38-6*i,7,74],1.12,carbon,5)
    return
  }
  forearm(hand,[-412,-211,313],[-162,-96,146],[-63,-44,58],-1)
  hand.tube([-87,-57,82],[-34,-23,15],36,carbon,15,31)
  hand.pad(-41,-27,22,48,65,92,leather)
  hand.pad(-14,-53,2,72,29,78,carbon)
  for(let i=0;i<4;i++){
    const z=-31+19*i,r=10.7-.46*Math.abs(1-i)
    const k=compact?3:0
    digit(hand,[[-39,-30,z+4],[-18,-51,z],[18,-51+k,z-3],[37,-32+k,z-4],[36,-11+k,z-7]],r)
    hand.pad(-46,-24,z,16,23,16,mesh)
  }
  digit(hand,[[-57,-31,46],[-55,-5,23],[-45,5,-4],[-40,8,-38],[-33,6,-57]],13.6)
  hand.pad(-55,-8,25,25,32,43,carbon)
  hand.pad(-45,14,-21,15,9,33,mesh)
  hand.box(-46,17,-19,14,7,24,slate,2)
  hand.box(-46,20,-19,8,2,17,blue)
  for(let i=0;i<3;i++)hand.box(-46,21,-26+5*i,5,1.2,2,dark)
  hand.pad(-40,13,-47,15,10,18,leather)
  hand.box(-60,4,22,23,9,25,slate,3)
  hand.box(-61,8,22,13,3,15,graphite,1)
  hand.box(-61,9.8,22,8,1.1,2,mint)
  for(let i=0;i<3;i++)hand.tube([-59,-36+i*4.3,19],[-52,-31+i*4.3,-28],1.16,blue,5)
}
function receiver(b,bolt,key,spec){
  const rear=spec.rear,fast=key==='smg',long=key==='marksman'
  b.shell(graphite,[-217,0,51,51,8],[-199,0,64,65,9],[-149,1,70,73,11],[rear-21,1,70,73,11],[rear-7,0,63,65,9],[rear,0,60,62,9])
  b.shell(dark,[-173,-29,61,21],[-116,-38,63,35],[-65,-39,62,33],[-16,-31,53,23],[41,-34,46,25])
  b.shell(blue,[rear-16,-10,53,48],[rear+2,-29,57,44],[rear+27,-47,47,24],[rear+104,-54,45,21])
  b.shell(dark,[rear+11,-36,54,25],[rear+44,-56,58,28],[rear+109,-65,52,32])
  b.panel(0,37,[[-23,-34],[14,-32],[39,-116],[34,-129],[1,-132],[-12,-111]],carbon)
  b.panel(0,42,[[-9,-55],[11,-52],[30,-112],[19,-114],[2,-111]],dark)
  b.box(0,-52,-43,15,7,59,dark,2)
  b.box(0,-41,-61,14,23,8,dark,1)
  b.box(0,-40,-37,6,21,4,edge,1)
  for(const d of [-1,1]){
    b.panel(34*d,6,[[-154,21],[-129,32],[rear-31,32],[rear-11,15],[rear-11,-12],[rear-28,-27],[-144,-27],[-154,-14]],fast?teal:long?slate:pearl)
    b.panel(36.5*d,2,[[-145,-13],[-139,-22],[rear-28,-22],[rear-18,-14]],slate)
    b.panel(36.73*d,2,[[-135,20],[-122,27],[36,27],[45,18],[34,11],[-129,11]],dark)
    b.box(37.32*d,-6,-10,1.4,14,111,black)
    b.box(37.42*d,19,-58,2.1,7.2,136,black)
    bolt.box(d*38.45,19,-83,3.8,6.6,69,edge)
    bolt.box(d*40.58,19,-87,4.7,11,18,dark,2)
    bolt.box(d*43.75,19,-87,2.3,6,10,alloy)
    for(let k=0;k<6;k++)b.box(38*d,-7,-83-k*6,2.7,7.3,3.1,k===1||k===0?mint:graphite)
    b.box(37.66*d,-25,-6,2.2,2,80,teal)
    if(fast){
      b.panel(37.38*d,3,[[27,27],[49,27],[65,11],[65,-9],[54,-15],[44,-14],[51,4]],pearl)
      b.box(39*d,18,46,3,4.5,8,gold)
    }else if(long){
      b.panel(37.37*d,2,[[33,27],[78,27],[90,15],[84,9],[65,9],[58,15],[47,15]],pearl)
      for(let i=0;i<4;i++)b.box(38*d,-7,58+i*6,2.6,11,3,i===3?gold:graphite)
    }
    for(let i=0;i<3;i++){
      b.panel(37.92*d,1,[[44+i*6,-13],[48+i*6,-13],[46+i*6,-19],[42+i*6,-19]],i?alloy:teal)
    }
    for(const z of [-139,51])b.screw(37*d,2,z,4.1)
    b.screw(37*d,-18,-127,2.9)
    for(let i=0;i<4;i++){
      const z=-172-7*i
      b.box(33*d,2,z,3,30,3.85,dark,1)
    }
  }
  b.box(0,35,-56,38,8,rear+139,dark,3)
  for(let i=0;i<20;i++)b.box(0,39,rear-22-i*11.6,32,8,7.2,i%4===0?blue:graphite,1.6)
  b.box(0,37,rear-11,43,11,20,graphite,3)
  if(fast){
    b.shell(blue,[0,37,28,7],[8,42,39,11,3],[rear-21,42,42,11,3],[rear-8,34,44,11,3])
    b.box(0,47.5,34,23,3.5,45,dark,1.4)
    b.box(0,49,31,5,1.7,31,teal)
  }else if(long){
    for(const d of [-1,1]){
      b.box(d*25,34,rear-47,7,9,50,blue,2)
      b.box(d*25,38,rear-36,3,2,20,edge)
    }
  }
  b.box(0,43,rear-9,24,2,5,edge)
  b.box(0,8,rear-2,53,32,5,dark,5)
  b.box(0,8,rear+.34,40,23,1,black,2)
  for(const d of [-1,1]){
    b.box(23*d,9,rear+.53,2.3,15,1.4,teal)
    b.box(23*d,14,rear+1.29,2.2,4,1.2,mint)
    b.box(19*d,27,rear+.01,10,2.4,1.6,edge)
  }
  for(let i=-1;i<=1;i++)b.box(i*9,-20,rear+.12,6.3,2,1.36,i===0?gold:dark)
}

function assembly(b,key,spec){
  const long=key==='marksman',fast=key==='smg',len=spec.length
  const nose=fast?-267:long?-490:-398
  b.barrel(-len,len-139,12,dark)
  b.barrel(nose-52,55,16.2,slate)
  b.barrel(nose-15,16,21,dark)
  b.barrel(nose-27,11,18.5,edge)
  b.barrel(nose-25,5,19,long?gold:teal)
  b.shell(dark,[nose-9,0,47,49,8],[nose+13,0,56,62,10],[-158,0,58,63,7])
  b.box(0,-33,(nose-151)/2,32,9,-nose-136,graphite,2)
  if(fast){
    b.shell(pearl,[-282,0,50,52,12],[-261,2,65,65,11],[-199,2,65,65,11],[-173,2,53,56,9])
    b.barrel(-len,76,27,graphite,10)
    for(let i=0;i<5;i++)b.barrel(-len+i*11,5,28.6,i===3?teal:dark,10)
    b.barrel(-len+66,5,28.6,mint,10)
    for(let j=0;j<4;j++){
      const z=-209-13*j
      for(const x of [-32,32])b.box(x,13,z,4.2,15,7,dark,1.5)
    }
  }else{
    b.shell(long?slate:blue,[nose-10,6,50,46,10],[nose+17,3,63,65,11],[-208,3,63,65,11],[-171,4,56,57,8])
    for(const d of [-1,1]){
      b.panel(32*d,5,[[nose+4,16],[nose+29,29],[-222,29],[-197,6],[-212,-12],[nose+33,-12]],long?graphite:pearl)
      const n=long?14:9
      for(let i=0;i<n;i++){
        const z=nose+44+i*17
        b.panel(34.6*d,2,[[z-3,19],[z+7,19],[z+2,1],[z-8,1]],black)
        b.panel(35.68*d,1,[[z-1,17],[z+4,17],[z+1,14],[z-2,14]],i%4===0?teal:blue)
      }
      b.box(d*31.5,-17,(nose-196)/2,3,4,-nose-224,teal)
      b.screw(d*34.6,13,nose+27,3.6)
    }
    b.box(0,37,(nose-156)/2,29,5,-nose-136,dark,1)
    for(let i=0;i<(long?24:16);i++)b.box(0,42,nose+19+i*11,33,6.5,7,blue,1)
    b.barrel(-len,10,21,black,12)
    b.barrel(-len+7,long?112:59,20,graphite,12)
    if(long){
      for(let i=0;i<5;i++)b.barrel(-len+12+i*19,13,23,slate,10)
      b.barrel(-len+115,7,20,teal)
      b.barrel(-len+125,7,21,dark)
      b.barrel(-len+143,90,15,graphite,16)
    }else{
      for(let i=0;i<3;i++)b.barrel(-len+13+i*9,5,21.3,blue,12)
      b.barrel(-len+43,6,21.2,teal)
      b.barrel(-len+53,3,21.2,mint)
    }
  }
  const mid=fast?-257:nose+17
  b.box(0,43,mid,19,18,11,dark,3)
  b.box(0,52,mid,4,6,6,gold,1)
  for(const d of [-1,1])b.box(d*9,51,mid,4,15,13,dark,1)
}
function sidearm(b,slide,spec){
  const rear=spec.rear
  b.shell(dark,[-192,-11,33,19,4],[-174,-13,40,26,6],[-73,-14,42,27],[-17,-20,47,34],[49,-18,47,30],[69,-15,39,24])
  b.panel(0,38,[[-23,-31],[23,-28],[41,-115],[35,-128],[3,-124],[-10,-113]],carbon)
  b.box(0,-48,-38,15,6,57,dark,2)
  b.box(0,-36,-65,13,24,8,dark,1)
  b.box(0,-35,-37,6,19,5,edge,1)
  b.barrel(-211,41,12,graphite,12)
  b.barrel(-207,8,12.85,slate,12)
  b.barrel(-197,4,13,teal,12)
  slide.shell(blue,[-190,11,36,28,5],[-174,11,44,35,7],[50,11,44,35,7],[rear-3,10,40,31,5],[rear,10,38,29,4])
  slide.box(0,28,-57,20,5,197,dark,1)
  slide.box(0,31,-37,14,2,95,graphite)
  for(const d of [-1,1]){
    slide.panel(22.15*d,2.1,[[-167,8],[-154,21],[-16,21],[-2,10],[-12,0],[-160,0]],pearl)
    for(let i=0;i<6;i++){
      const z=6+i*8
      slide.panel(d*22,3,[[z-4,21],[z,21],[z+7,-3],[z+2,-3]],dark)
    }
    for(let i=0;i<4;i++)slide.box(23*d,7,-113-10*i,2.44,10,6,black)
    b.screw(d*21.2,-17,-24,3.2)
    slide.box(d*16.4,23,-63,2,3.2,146,teal)
    b.box(d*21,-16,-134,2,4,73,dark)
  }
  for(let i=0;i<7;i++)b.box(0,-27,-163+i*11,35,5.4,6.4,slate,1)
  slide.box(-23.45,7,-48,.86,11,89,black)
  slide.box(0,18,-115,18,27,50,black,3)
  slide.box(0,31,-115,14,3,44,alloy,1)
  slide.box(0,5,rear-1,34,17,3.5,dark,2)
  slide.box(0,17,rear+.3,16,2.5,1,teal)
}

function cassette(b,key){
  if(key==='pistol'){
    b.box(0,0,0,32,76,35,slate,4)
    b.box(0,-40,0,41,12,48,dark,3)
    b.box(0,-40,24,13,4,2,gold)
    b.box(0,38,0,27,7,29,dark,2)
    b.tube([0,40,-13],[0,40,12],6,gold,8)
    return
  }
  const n=key==='smg'?118:key==='marksman'?63:91
  const r=key==='smg'?15:21,d=key==='smg'?21:35
  const shift=key==='smg'?10:key==='marksman'?0:-15
  b.panel(0,r*2,[[-d,26],[d,26],[d,-n*.58],[d+shift,-n],[-d+shift,-n],[-d,-n*.52]],graphite)
  b.box(0,-n,shift,r*2+6,11,d*2+9,slate,2)
  b.box(0,25,0,r*2+1.2,6,d*2+1,slate,1.5)
  b.box(0,28,0,r*2-6,2,d*2-5,dark)
  for(const side of [-1,1]){
    b.box(side*(r-3),30,0,5,8,d*2-12,edge,1.4)
    b.tube([side*r*.35,31,-d+9],[side*r*.35,31,d-6],r*.32,gold,9)
    b.tube([side*r*.35,31,-d+8],[side*r*.35,31,-d+2],r*.32,edge,9,1.6)
  }
  b.box(0,-n+7,shift,r*2+3,4,d*2+3,teal)
  for(const x of [-r,r]){
    for(let i=-1;i<=1;i++)b.panel(x,3,[[i*13-3,12],[i*13+3,12],[i*13+shift+3,-n+16],[i*13+shift-3,-n+16]],dark)
    b.box(x,-13,0,4,9,30,blue)
    b.box(x,-13,3,5,3,9,gold)
  }
}

function flashEffect(){
  const mat=new T.ShaderMaterial({
    uniforms:{age:{value:1},seed:{value:0},aim:{value:0}},
    transparent:true,depthWrite:false,depthTest:false,toneMapped:false,
    blending:T.AdditiveBlending,
    vertexShader:`varying vec2 spark;
      void main(){
        spark=uv-.5;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=position.xy*vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`varying vec2 spark;
      uniform float age;
      uniform float seed;
      uniform float aim;
      void main(){
        vec2 p=spark*2.;
        float r=length(p),a=atan(p.y,p.x+.000001)+seed;
        float sparkline=.36*sin(a*3.)+.2*sin(7.*a-10.*age);
        float spike=pow(max(0.,sin(a*5.+sparkline)),10.);
        float flare=pow(max(0.,sin(a*11.+age)),36.);
        float core=exp(-r*r*41.);
        float rays=exp(-r*4.1)*spike*1.9+flare*.44*exp(-r*2.);
        float haze=exp(-r*r*4.)*.28;
        float flicker=.80+.16*sin(16.*a+age*7.+p.y*9.)+.11*cos(29.*a+r*15.);
        float dist=r-(.31+.55*age+.14*sin(5.*a));
        float cinders=pow(max(.0,sin(a*12.)),77.)*exp(-110.*dist*dist);
        float f=((rays+core+haze)*flicker+cinders*.67)*(1.-smoothstep(.73,1.,r));
        vec3 color=mix(vec3(1.,.31,.044),vec3(.79,1.,.96),core);
        gl_FragColor=vec4(color,f*(1.-smoothstep(.025,1.,age))*(1.-.69*aim));
        #include <colorspace_fragment>
      }`
  })
  const flash=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  flash.name='Discharge'
  flash.renderOrder=9
  flash.frustumCulled=false
  flash.visible=false
  return flash
}
function buildArm(root,key,metal,ink){
  const spec=profiles[key],pistol=key==='pistol'
  const group=new T.Group()
  group.name=spec.title
  root.add(group)
  const body=new Batch(),action=new Batch(),clip=new Batch(),glove=new Batch()
  if(pistol)sidearm(body,action,spec)
  else{
    receiver(body,action,key,spec)
    assembly(body,key,spec)
  }
  rightHand(body,pistol)
  leftHand(glove,key==='smg',pistol)
  cassette(clip,key)
  const lens=optic(group,pistol?action:body,key,spec)
  body.mount(group,'Frame',metal)
  const bolt=action.mount(group,'Action',metal)
  const digits=markings(pistol?bolt:group,ink,key,spec)
  const magazine=clip.mount(group,'Cell',metal)
  const left=glove.mount(group,'Support glove',metal)
  const magY=pistol?-94:-51,magZ=pistol?15:key==='smg'?-111:-124
  const grip=new T.Vector3(pistol?14:0,pistol?-49:0,pistol?-20:-spec.grip)
  const socket=new T.Vector3(0,pistol?-38:key==='smg'?-74:key==='marksman'?-35:-52,0)
  const target=new T.Vector3()
  function pose({ammo,maxAmmo=spec.capacity,reload,ads,kick}){
    digits(ammo,maxAmmo)
    lens(ads)
    const unload=curve(reload,.235,.448,.514,.726),reach=curve(reload,.035,.236,.75,.958)
    const snap=curve(reload,.707,.729,.752,.855)
    const sweep=curve(reload,.306,.521,.581,.69)
    const arc=curve(reload,.314,.427,.469,.582)
    const slide=unload*(pistol?111:167)
    magazine.position.set(-sweep*57+18*arc,magY-slide+snap*5-arc*281,magZ+sweep*(pistol?-123:22)+80*arc)
    magazine.rotation.set(sweep*.235,sweep*.48-arc*.234,-sweep*.22)
    left.position.copy(grip).lerp(target.copy(socket).add(magazine.position),reach)
    left.position.y-=39*sin(reach*Math.PI)
    left.position.x-=38*sin(reach*Math.PI)
    left.rotation.set(.35*reach+.11*sweep,.37*reach+.14*sweep,-.41*reach-.15*sweep)
    bolt.position.z=(pistol?29:21)*(kick+curve(reload,.777,.853,.865,.92))
  }
  pose({ammo:spec.capacity,reload:0,ads:0,kick:0})
  group.visible=false
  return {group,spec,pose}
}

export function createArsenal(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,16/9,5,1900)
  const rig=new T.Group()
  scene.add(rig)
  scene.add(new T.HemisphereLight(0xe2f1ff,0xb6a284,1.61))
  for(const [x,y,z,color,power] of [[-2,4,1,0xfff4df,2.28],[3,1,-2,0xc1defe,2.44],[-1,-.3,2,0xd1ebff,.72]]){
    const lamp=new T.DirectionalLight(color,power)
    lamp.position.set(x,y,z)
    scene.add(lamp)
  }
  const metal=surface(),ink=insignia(),models={}
  for(const key of Object.keys(profiles))models[key]=buildArm(rig,key,metal,ink)
  const flash=flashEffect(),light=new T.PointLight(0xffb765,0,488,2)
  rig.add(flash,light)
  const slots=Object.values(models)
  let warming=0,firing=false
  let current=null,stride=0,walking=0,run=0,air=0,crouching=0,landing=0,ground=true
  function update(state){
    const {dt=1/60,time=0,weapon='rifle',speed=0,sprint=false,crouch=false,grounded=true,
      fire=10,reload=0,draw=1}=state
    const ratio=state.aspect??state.width/state.height
    const aspect=Number.isFinite(ratio)&&ratio>0?ratio:16/9
    const model=models[weapon]||models.rifle
    if(current!==model){
      if(current&&!warming)current.group.visible=false
      current=model
      model.group.visible=true
    }
    const spec=model.spec
    const t=Math.min(.084,Math.max(0,dt)),alpha=1-Math.exp(-t*13)
    walking=mix(walking,grounded?clamp(speed/4.4):0,alpha)
    run=mix(run,sprint&&speed>1?1:0,alpha)
    crouching=mix(crouching,clamp(crouch),alpha)
    air=mix(air,grounded?0:1,alpha*.78)
    if(!ground&&grounded)landing=Math.min(1,air*1.47)
    landing*=Math.exp(-t*9.8)
    ground=grounded
    stride+=t*Math.min(13.6,speed*2.13)
    const load=curve(reload,0,.22,.725,1)
    const raise=(1-ease(draw))
    const ads=clamp(state.ads||0)*(1-load)*(1-raise)*(1-run)
    const hip=1-ads
    const shot=draw>=.99&&fire>=0&&fire<.55?fire:10
    const kick=Math.exp(-shot*18)*cos(34*shot)
    const power=weapon==='smg'?.68:weapon==='marksman'?1.36:weapon==='pistol'?1.12:1
    const recoil=power*kick,bob=sin(stride),bounce=cos(2*stride)
    const narrow=clamp((1.43-aspect)/.98)
    if(camera.aspect!==aspect){
      camera.aspect=aspect
      camera.fov=57+narrow*14
      camera.updateProjectionMatrix()
    }
    const x=(spec.side-narrow*102+sin(time*1.71)*1.56+bob*walking*9-43*run-61*load+27*raise)*hip
    const y=(-spec.drop-narrow*28+sin(time*2.03)*1.47+bounce*walking*5.2-31*run-14*air-14*landing+5*crouching+37*load-207*raise)*hip-spec.sightY*ads
    const focus=weapon==='marksman'?Math.max(spec.aimDepth,spec.sightZ+4+62/(aspect*Math.tan(camera.fov*Math.PI/360))):spec.aimDepth
    const z=-mix(spec.hipDepth,focus,ads)
    rig.position.set(x,y+4.1*recoil,z+recoil*19-hip*(narrow*19+sin(reload*Math.PI*2)*18))
    rig.rotation.set(hip*(.132+.006*sin(time*1.93)+bounce*walking*.013-.233*run-.069*air-.071*landing-.62*raise+.29*load)+recoil*(.048-.019*ads),
      hip*(.166-narrow*.106+.007*sin(time*1.64)+bob*walking*.021+.58*run+.186*load-.24*raise)+.008*recoil,
      hip*(-.046-.017*bob*walking+.21*run+.471*load-.423*raise)+recoil*.008,'YXZ')
    const ammo=state.ammo??spec.capacity
    model.pose({ammo,maxAmmo:state.maxAmmo,reload,ads,kick:Math.max(0,kick)})
    firing=shot<.082
    flash.visible=warming>0||firing
    light.intensity=firing?65500*Math.exp(-shot*37):0
    if(firing){
      const age=shot/.082
      const size=(weapon==='pistol'?87:weapon==='smg'?99:140)*(.72+.41*sin(age*Math.PI))*(1-ads*.33)
      flash.scale.set(size,size,1)
      flash.position.set(0,0,-spec.length-21)
      flash.material.uniforms.age.value=age
      flash.material.uniforms.aim.value=ads
      flash.material.uniforms.seed.value=ammo*1.137
      light.position.set(-74,47,-spec.length-11)
    }
  }
  function warm(fn){
    warming++
    for(const m of slots)m.group.visible=true
    flash.visible=true
    const restore=()=>{
      if(--warming)return
      for(const m of slots)m.group.visible=m===current
      flash.visible=firing
    }
    try{
      const value=fn(scene,camera)
      if(value&&typeof value.then==='function')return Promise.resolve(value).finally(restore)
      restore()
      return value
    }catch(e){restore();throw e}
  }
  update({weapon:'rifle'})
  return {scene,camera,update,warm}
}
