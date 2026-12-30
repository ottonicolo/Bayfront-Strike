import * as T from 'three'
import {Bay,location3} from './fabric.js'
import {noiseGLSL} from './surface.js'

const iron=0x465154,rim=0xa2aba9,ink=0x202b31,stone=0xc0bbb1
const local=new T.Matrix4().makeRotationY(.27053)
const world=new T.Matrix4().makeRotationY(-.27053)

function concrete(d,campus,maps){
  const finish=new T.MeshLambertMaterial({vertexColors:true,map:maps.concrete})
  finish.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 wallGrid;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nwallGrid=uv;')
    s.fragmentShader=noiseGLSL+'varying vec2 wallGrid;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 f=fract(wallGrid),slope=max(fwidth(wallGrid),vec2(.00001));
      vec2 seam=abs(f-.5);
      vec2 joint=smoothstep(.495-slope*.54,.495+slope*.54,seam)*min(vec2(1.),vec2(.009)/slope);
      float shadow=max(joint.x,joint.y);
      float w=length(slope);
      float circle=length(seam-vec2(.32,.337));
      float tie=(1.-smoothstep(.008-w*.4,.012+w*.4,circle))*(1.-smoothstep(.023,.068,w));
      float wash=valueNoise(wallGrid*vec2(4.9,.27));
      float streak=valueNoise(wallGrid*vec2(21.,.822));
      diffuseColor.rgb*=(.966+.093*hash2(floor(wallGrid))+.18*wash+.088*streak)*(1.-.43*shadow-.56*tie);
    `)
  }
  d.palette.cast=finish
  const wall=d.layer('cast')
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),normal=new T.Vector3()
  const nodes=new Map(),facets=[]
  function join(v,n){
    const key=Math.round(v.x*700)+'/'+Math.round(v.y*700)+'/'+Math.round(v.z*700)
    let node=nodes.get(key)
    if(!node)nodes.set(key,node={point:v.clone(),normals:[]})
    if(!node.normals.some(f=>f.dot(n)>.9999))node.normals.push(n)
    return node
  }
  const tint=new T.Color(0xc1c7cb)
  function cover(vertices,n,distance){
    const base=wall.p.length/3
    const points=vertices.map(({point,normal,scale})=>{
      const k=n.dot(normal)
      return k>.39?point.clone().addScaledVector(normal,distance*scale):point.clone().addScaledVector(n,distance)
    })
    const facing=n.clone().transformDirection(world).multiplyScalar(distance<0?-1:1)
    for(const v of points){
      if(Math.abs(n.y)>.9)wall.uv.push(v.x*.714,v.z/1.48)
      else wall.uv.push((Math.abs(n.z)>.58?v.x:v.z)*.714,(v.y-4.743)/1.48)
      v.applyMatrix4(world)
      wall.p.push(v.x,v.y,v.z)
      wall.n.push(facing.x,facing.y,facing.z)
      wall.colors.push(tint.r,tint.g,tint.b)
    }
    wall.i.push(base,base+1,base+2)
  }
  function accept(v){
    return v.x>=-107.32&&v.x<=-95.7&&v.z>=-100.1&&v.z<=-93.8&&v.y>=7.73&&v.y<=14.22||
      v.x>=-123.71&&v.x<=-105.32&&v.z>=-102.68&&v.z<=-85.61&&v.y>=4.47&&v.y<=13.59||
      v.x>=-113.6&&v.x<=-95.27&&v.z>=-87.42&&v.z<=-74.77&&v.y>=7.29&&v.y<=12.52&&
      Math.abs(v.z-.7*v.x+7.32)<3.96
  }
  campus.traverse(o=>{
    if(!o.isMesh||!o.material.userData.detail?.startsWith('B365561835502063A0_'))return
    const m=new T.Matrix4().multiplyMatrices(local,o.matrixWorld)
    const {index,attributes:{position}}=o.geometry
    const read=(v,j)=>v.fromBufferAttribute(position,index.getX(j)).applyMatrix4(m)
    for(let i=0;i<index.count;i+=3){
      if(!accept(read(a,i))||!accept(read(b,i+1))||!accept(read(c,i+2)))continue
      T.Triangle.getNormal(a,b,c,normal)
      const ledge=[a,b,c].every(v=>v.y>7.68&&v.y<7.81&&(v.z< -91.91||v.x< -122.21))&&Math.abs(normal.y)>.9
      if(normal.lengthSq()<.9||!ledge&&Math.abs(normal.y)>.625)continue
      const direction=normal.clone()
      facets.push([join(a,direction),join(b,direction),join(c,direction),direction])
    }
  })
  for(const node of nodes.values())node.normal=node.normals.reduce((v,n)=>v.add(n),new T.Vector3()).normalize()
  for(const node of nodes.values()){
    node.scale=1/Math.max(.39,Math.min(...node.normals.map(n=>node.normal.dot(n))))
  }
  for(const [p,q,r,n] of facets){
    cover([p,q,r],n,.012)
    cover([p,r,q],n,-.012)
  }
  const soffit=[
    [-121.513,-92.83],[-121.423,-93.551],[-119.524,-98.219],[-118.035,-101.493],[-117.363,-101.752],
    [-116.915,-101.887],[-116.351,-101.82],[-106.904,-99.246],[-106.818,-96.69],[-106.378,-92.227],
    [-105.716,-86.374],[-107.83,-86.78],[-111.291,-89.241],[-113.665,-86.845],[-121.114,-92.052]
  ].map(([x,z])=>new T.Vector2(x,z))
  const down=new T.Vector3(0,-1,0)
  for(const triangle of T.ShapeUtils.triangulateShape(soffit,[])){
    const vertices=triangle.map(i=>({point:new T.Vector3(soffit[i].x,10.12,soffit[i].y),normal:down,scale:1}))
    cover(vertices,down,0)
  }
}

function face(d,x,z,angle,base=0,slope=0,skew=0){
  const a=angle*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a)
  return new Bay(d,18,(u,y,t)=>{
    const depth=base+slope*(y-6)+skew*u+t
    return location3(x+u*cs+depth*sn,y,z-u*sn+depth*cs)
  })
}

function grille(b,x,y,w,h,count,shade=iron){
  b.box('frame',x,y,.054,w,h,.105,ink)
  for(const k of [-1,1]){
    b.box('frame',x+k*w*.5,y,.086,.03,h+.035,.08,shade)
    b.box('frame',x,y+k*h*.5,.086,w,.031,.08,shade)
  }
  for(let i=0;i<count;i++){
    const h0=y-h/2+(i+.5)*h/count
    b.box('frame',x,h0,.119,w-.03,.46*h/count,.067,shade,'FDT')
  }
}

function doorway(b,x,w,h,tone,pair=false){
  const y=4.72+h*.5
  b.box('frame',x,y,-.063,w+.189,h+.106,.105,iron)
  b.box('frame',x,y,-.121,w-.013,h-.046,.037,tone,'BRL')
  b.box('frame',x,y,.047,w,h,.102,ink)
  b.box('frame',x,y+h/2,.094,w+.138,.071,.176,iron)
  for(const k of [-1,1])b.box('frame',x+k*w*.5,y,.084,.066,h,.154,iron)
  const width=(w-.086)/(pair?2:1)
  for(const k of pair?[-1,1]:[1]){
    const m=x+(pair?k*width*.5:0),edge=m+(pair?-k:1)*(width*.5-.107)
    b.box('frame',m,y-.012,.115,width-.014,h-.077,.035,tone)
    b.box('frame',m,4.885,.137,width-.062,.235,.014,rim,'FRT')
    b.box('frame',edge,5.771,.146,.075,.343,.025,iron)
    b.box('frame',edge,5.772,.185,.028,.306,.031,0xd0d6d4)
    for(const level of [5.665,5.877])b.box('frame',edge,level,.16,.029,.03,.072,rim)
    for(const level of [5.031,5.864,y+h/2-.26])b.box('frame',2*m-edge+.061*Math.sign(m-edge),level,.142,.026,.101,.034,0xbfc4c6)
  }
}

function services(d){
  const front=face(d,-114.5,-87.1,0,.136,.148,-.018)
  doorway(front,.08,1.604,2.408,0x535e62,true)
  grille(front,-2.03,7.063,.937,.259,4)
  grille(face(d,-114.5,-87.1,0,.22,.19),2.811,7.264,.876,.244,4)
  const end=face(d,-106.3,-93.1,97.5,-.242,.042,-.005)
  doorway(end,2.349,1.033,2.34,0x7a8181)
  end.box('frame',2.59,6.18,.145,.185,.328,.019,0xcbd0c8)
  end.box('frame',3.041,5.72,.053,.112,.223,.102,iron)
  const rear=face(d,-111.9,-99.3,164,.127,.126,-.004)
  rear.box('frame',-2.16,6.214,-.078,4.147,2.988,.159,ink)
  rear.box('frame',-2.16,6.214,.028,4.139,2.988,.08,ink)
  for(let i=0;i<5;i++){
    const u=-3.801+i*.817
    rear.box('frame',u,6.218,-.171,.783,2.873,.029,0x28434b)
    rear.box('frame',u,6.218,.076,.784,2.873,.022,0x29414c)
    for(let j=0;j<7;j++)rear.box('frame',u,4.987+j*.414,.094,.816,.037,.029,iron,'FT')
  }
  for(let i=0;i<=5;i++)rear.box('frame',-4.213+i*.817,6.216,-.009,.077,2.991,.447,rim)
  const west=face(d,-119.4,-94.3,-112,-.285,.422,.004)
  doorway(west,-5.31,.924,2.266,0x454f53)
  doorway(west,-1.914,.986,2.29,0x747872)
  const vent=face(d,-119.4,-94.3,-112,-.205,.372,-.012)
  grille(vent,2.73,6.778,.765,.29,4)
  vent.box('frame',2.73,6.778,-.054,.824,.354,.159,iron)
  for(const k of [-1,1])west.box('frame',k*6.338,6.174,.043,.127,3.005,.131,iron)
  for(const x of [-1.218,-.849]){
    west.box('frame',x,6.177,.179,.048,3.052,.064,rim)
    for(const y of [5.063,6.573,7.401]){
      west.box('frame',x,y,.097,.058,.04,.164,iron)
      west.box('frame',x,y,.181,.074,.041,.081,iron)
    }
  }
}

function yard(d){
  const b=face(d,-119.4,-94.3,-112)
  b.box('plaster/solid',0,4.708,1.365,13.32,.244,3.445,stone)
  for(const [x,length,height,depth] of [[-1.51,2.131,1.172,1.251],[.481,1.625,1.01,.895],[3.97,2.78,1.524,1.456],[5.985,.824,.827,.99]]){
    const z=1.01,y=4.88+height*.5,w=length
    b.box('frame/solid',x,y,z,w,height,depth,0xb3bab7)
    b.box('frame',x,4.876,z,w+.016,.103,depth+.017,iron)
    b.box('frame',x,y+height*.5,z,w+.074,.073,depth+.07,0xe0e3dc)
    const count=w>1.7?2:1
    for(let i=0;i<count;i++){
      const u=x+w*((i+.5)/count-.5),r=z+depth*.5
      b.box('frame',u,y,r+.016,w/count-.113,height-.248,.049,0x465152,'F')
      for(let j=0;j<15;j++)b.box('frame',u,y+(height-.238)*(j-7)/15,r+.052,w/count-.123,(height-.249)*.042,.049,rim,'FTD')
      for(const k of [-1,1])b.box('frame',u+k*(w/count*.5-.05),y,r+.039,.039,height-.15,.053,0xd5d7d1,'FRL')
    }
  }
  for(let i=0;i<5;i++){
    const x=2.92+i*.48
    b.box('frame',x,5.37,1.993,.379,1.051,.416,0xc1c6c3)
    b.box('frame',x,5.887,1.991,.39,.048,.433,0xe5e5dd)
  }
  const gate=2.982,end=6.574
  d.palette.wire=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  function fence(at,width){
    const layer=d.layer('wire/solid')
    const n=Math.ceil((width*.5+1.236)/.116)
    for(const flip of [1,-1])for(let i=-n;i<=n;i++){
      const t=i*.116
      const lo=Math.max(-1.237,-width*.5-t),hi=Math.min(1.237,width*.5-t)
      if(hi-lo<.019)continue
      const point=(v,q)=>at(t+v+q,6.126+v*flip,.004*flip)
      layer.face(point(lo,-.004),point(lo,.004),point(hi,.004),point(hi,-.004),0x8e9a9d)
    }
  }
  fence((x,y,z)=>b.at(x,y,z+gate),end*2)
  for(const k of [-1,1]){
    fence((x,y,z)=>b.at(k*(end+z),y,x+1.28),3.412)
    for(const y of [4.877,7.375])b.box('frame',k*end,y,1.28,.043,.048,3.412,rim)
    for(const z of [-.425,1.196])b.post('frame/solid',k*end,6.138,z,.034,2.68,iron,8)
    b.box('frame',0,6.126+k*1.249,gate,end*2,.05,.048,rim)
  }
  for(let i=0;i<=7;i++)b.post('frame/solid',-end+i*end*2/7,6.138,gate,.034,2.68,iron,8)
  for(const i of [1,2]){
    const u=-end+i*end*2/7
    b.box('frame',u+.057,6.136,gate+.029,.042,2.458,.043,rim)
    for(const y of [5.163,7.056])b.box('frame',u+.036,y,gate+.047,.142,.092,.066,iron)
  }
  b.box('frame',-end+4*end/7+.048,6.012,gate+.082,.162,.231,.044,iron)
}

function roofGarden(d,maps){
  const top=7.942
  const loop=[[-122.308,-87.192],[-122.131,-87.057],[-114.528,-87.196],[-120.716,-91.426]]
  d.palette.grass=new T.MeshLambertMaterial({vertexColors:true,map:maps.lawn})
  d.layer('grass').face(...loop.map(([x,z])=>location3(x,top,z)),0xd0d7ba,loop.flatMap(([x,z])=>[x*.746,z*.746]))
  for(let i=0;i<4;i++){
    const b=d.axis(...loop[i],...loop[(i+1)%4])
    b.box('stone',b.length/2,7.888,.005,b.length+.016,.18,.155,0x8d8877)
  }
}

export function poolNorth(d,campus,maps){
  concrete(d,campus,maps)
  services(d)
  yard(d)
  roofGarden(d,maps)
}
