import * as T from 'three'
import {District,location3} from './fabric.js'
import {cells} from './cores.js'

const alloy=0xb4bbb9,bright=0xd8dccf,dark=0x394348,rust=0x795349,teal=0x387582
const pi2=Math.PI*2
const vents=new T.MeshStandardMaterial({vertexColors:true,roughness:.64,metalness:.36,side:T.DoubleSide})
vents.name='Plant screens'
vents.customProgramCacheKey=()=> 'plant-screens'
vents.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 screenUv;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nscreenUv=uv;')
  s.fragmentShader=`
    varying vec2 screenUv;
    float grille(float u,float w){
      float f=max(.00001,fwidth(u));
      return min(1.,w*2./f)*(1.-smoothstep(w-.54*f,w+.54*f,abs(fract(u+.5)-.5)));
    }
  `+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float kind=floor(screenUv.x*.5);
    vec2 q=vec2(screenUv.x-kind*2.,screenUv.y);
    if(kind<.5){
      vec2 p=(q-.5)*2.;
      float r=length(p);
      if(r>1.)discard;
      float ring=grille(r*13.,.067);
      float rib=grille(atan(p.x,p.y)*1.91,.025);
      if(max(ring,rib)<.33)discard;
      diffuseColor.rgb*=.77+.16*ring+.08*rib;
    }else if(kind<1.5){
      float blade=fract(q.y*19.);
      float slat=smoothstep(.04,.26,blade)*(1.-smoothstep(.78,1.,blade));
      slat=mix(slat,.55,smoothstep(.2,.8,fwidth(q.y*19.)));
      diffuseColor.rgb*=.136+.61*slat+.44*grille(q.x*4.,.019);
      diffuseColor.rgb*=.68+.32*smoothstep(.0,.14,min(q.y,1.-q.y));
    }else if(kind<2.5){
      float seam=max(grille(q.x*3.,.011),grille(q.y*2.,.012));
      diffuseColor.rgb*=1.-.29*seam-.171*grille(q.x*27.,.072);
    }else if(kind<3.5){
      float mesh=max(grille(q.x*13.,.115),grille(q.y*21.,.093));
      diffuseColor.rgb*=.23+.67*mesh;
    }else{
      vec2 p=(q-.5)*2.;
      float r=length(p);
      float vane=smoothstep(.16,.21,fract(atan(p.x,p.y)*1.114+r*.17));
      float rotor=r<.17?.72:.085+.21*vane+.31*grille(r*9.,.072);
      diffuseColor.rgb*=mix(rotor,1.,smoothstep(.836,.88,r))-.46*grille((r-.891)*.5,.012);
    }
  `)
}

function station(name,maps){
  const d=new District('Roof · '+name,maps,[0,41,0],[65,15,65])
  d.palette.vents=vents
  Object.assign(d.stats,{rotors:0,racks:0,machines:0,pipes:0,rails:0})
  const b=d.axis(0,0,1,0),steel=d.layer('frame')
  function axis(x,z,a=0){return d.axis(x,z,x+Math.cos(a),z+Math.sin(a))}
  function panel(b,x,h,z,w,l,kind,tint,face=0){
    const p=(u,v)=>face?b.at(x+u*w*face,h+v*l,z):b.at(x+u*w,h,z-v*l)
    const k=kind*2
    d.layer('vents').face(p(-.5,-.5),p(.5,-.5),p(.5,.5),p(-.5,.5),tint,[k,0,k+1,0,k+1,1,k,1])
  }
  function pipeSeg(v,w,r,tint,n=7){
    const a=new T.Vector3(...v),z=new T.Vector3(...w)
    const dir=z.clone().sub(a).normalize()
    const right=new T.Vector3().crossVectors(dir,Math.abs(dir.y)>.92?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
    const up=new T.Vector3().crossVectors(dir,right)
    const p=(x,i)=>{
      const q=x.clone().addScaledVector(right,r*Math.cos(pi2*i/n)).addScaledVector(up,r*Math.sin(pi2*i/n))
      return location3(q.x,q.y,q.z)
    }
    for(let i=0;i<n;i++)steel.face(p(a,i),p(a,i+1),p(z,i+1),p(z,i),tint)
  }
  function pipe(path,r=.14,tint=alloy,base=null){
    d.stats.pipes++
    const pts=path.map(q=>new T.Vector3(...q))
    const line=[]
    for(let i=0;i<pts.length;i++){
      const v=pts[i]
      if(!i||i===pts.length-1){line.push(v);continue}
      const a=pts[i-1],z=pts[i+1]
      const len=Math.min(r*2.64,a.distanceTo(v)*.36,z.distanceTo(v)*.36)
      const near=v.clone().lerp(a,len/a.distanceTo(v))
      const far=v.clone().lerp(z,len/z.distanceTo(v))
      line.push(near)
      for(const t of [.25,.5,.75])line.push(near.clone().lerp(v,t).lerp(v.clone().lerp(far,t),t))
      line.push(far)
    }
    const ring=(center,normal,right)=>{
      const up=new T.Vector3().crossVectors(normal,right)
      const n=r>.202?10:7
      return Array.from({length:n},(_,i)=>{
        const q=center.clone().addScaledVector(right,r*Math.cos(pi2*i/n)).addScaledVector(up,r*Math.sin(pi2*i/n))
        return location3(q.x,q.y,q.z)
      })
    }
    let previous,right
    for(let i=0;i<line.length;i++){
      const before=i?line[i].clone().sub(line[i-1]).normalize():new T.Vector3()
      const after=i+1<line.length?line[i+1].clone().sub(line[i]).normalize():new T.Vector3()
      const normal=before.add(after).normalize()
      if(!right)right=new T.Vector3().crossVectors(normal,Math.abs(normal.y)>.92?new T.Vector3(1,0,0):new T.Vector3(0,1,0))
      right.addScaledVector(normal,-normal.dot(right)).normalize()
      const next=ring(line[i],normal,right)
      if(previous)for(let j=0;j<next.length;j++){
        const k=(j+1)%next.length
        steel.face(previous[j],previous[k],next[k],next[j],tint)
      }
      previous=next
    }
    for(let i=1;i<line.length;i++){
      const a=line[i-1],z=line[i]
      const length=a.distanceTo(z)
      if(length<.01)continue
      const delta=z.clone().sub(a).normalize()
      const end=(q,k)=>q.clone().addScaledVector(delta,k).toArray()
      if(length<1.45||Math.abs(delta.y)>.12)continue
      const count=Math.ceil(length/3.37)
      for(let j=0;j<count;j++){
        const p=a.clone().lerp(z,(j+.5)/count)
        pipeSeg(end(p,-.064),end(p,.064),r+.026,0x777f80,r>.202?10:7)
        if(base!==null&&p.y>base+.17)b.box('frame',p.x,(p.y+base)*.5-.075,p.z,.182,p.y-base-.112,.231,dark,'FRLTB')
      }
    }
  }
  function rail(x,z,u,v,h,tall=.98){
    const p=d.axis(x,z,u,v),n=Math.ceil(p.length/2.46)
    d.stats.rails++
    for(let j=0;j<=n;j++)p.box('frame',p.length*j/n,h+tall*.5,0,.065,tall+.05,.065,0x758082,'FRLB')
    for(const k of [.48,1])p.box(k===1?'frame/solid':'frame',p.length*.5,h+tall*k,0,p.length+.084,.055,.063,alloy)
  }
  function rotor(x,z,h,r,base=h-.56){
    d.stats.rotors++
    const count=r>1?26:20
    r+=.094
    b.post('frame',x,h+.024,z,r*.976,.064,0x222b30,count)
    const p=(a,v,y)=>b.at(x+Math.sin(a)*v,h+y,z+Math.cos(a)*v)
    for(let i=0;i<count;i++){
      const a=pi2*i/count,t=pi2*(i+1)/count
      steel.face(p(a,r+.047,base-h),p(t,r+.047,base-h),p(t,r,.158),p(a,r,.158),0x98a3a3)
      if(h-base>.17){
        steel.face(p(a,r+.076,base-h),p(t,r+.076,base-h),p(t,r+.076,base-h+.115),p(a,r+.076,base-h+.115),0x636d71)
        steel.face(p(a,r+.076,base-h+.115),p(t,r+.076,base-h+.115),p(t,r+.031,base-h+.115),p(a,r+.031,base-h+.115),alloy)
      }
      steel.face(p(a,r,.158),p(t,r,.158),p(t,r-.062,.158),p(a,r-.062,.158),bright)
      steel.face(p(a,r-.062,.158),p(t,r-.062,.158),p(t,r-.062,.043),p(a,r-.062,.043),0x575e5c)
    }
    const n=r>1.4?6:7
    for(let i=0;i<n;i++){
      const a=i*pi2/n+x
      steel.face(p(a,r*.12,.11),p(a+.18,r*.72,.128),p(a+.49,r*.703,.078),p(a+.56,r*.12,.072),alloy)
      steel.face(p(a+.18,r*.72,.128),p(a+.252,r*.906,.13),p(a+.503,r*.902,.076),p(a+.49,r*.703,.078),0x919897)
    }
    b.post('frame',x,h+.113,z,r*.178,.103,alloy,12,r*.142)
    panel(b,x,h+.174,z,2*r,2*r,0,0x738081)
  }
  function enclosure(x,z,y,w,l,depth=1.4,tint=bright,angle=0,top=true){
    d.stats.machines++
    w+=.224;l+=.224
    const a=axis(x,z,angle)
    a.box('frame/solid',0,y-depth*.5,0,w+.044,depth,l+.049,0x788380,'FRLBD')
    const end=axis(x,z,angle+Math.PI*.5)
    a.box('frame/solid',0,y+.023,0,w+.045,.079,l+.045,tint,'FRLTB')
    if(top)panel(a,0,y+.068,0,w-.059,l-.059,2,tint)
    for(const k of [-1,1]){
      panel(end,0,y-depth*.52,k*(w*.5+.051),l-.17,depth*.74,1,0x899593,k)
      panel(a,0,y-depth*.52,k*(l*.5+.056),w-.093,depth*.76,1,0x99a5a3,k)
      for(const j of [-1,1])a.box('frame',j*(w*.5-.039),y-depth*.51,k*(l*.5+.067),.082,depth*.92,.099,tint,'FRLB')
      a.box('frame',0,y-depth*.923,k*(l*.5+.063),w,.093,.12,alloy,'FRLTB')
    }
    return a
  }
  function rack(x,z,y,w,l,n,rows=2,angle=0,tint=bright){
    const a=enclosure(x,z,y,w,l,1.15,tint,angle,false)
    const diameter=Math.min(w/n,l/rows)*.982
    for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
      const u=((i+.5)/n-.5)*w,v=((j+.5)/rows-.5)*l
      panel(a,u,y+.074,v,diameter,diameter,4,tint)
    }
    d.stats.racks+=rows*n
  }
  function tray(x,z,u,v,h,w=.69){
    const p=d.axis(x,z,u,v),n=Math.ceil(p.length/2.32)
    const step=p.length/n
    p.box('frame',p.length*.5,h-.097,0,p.length,.157,w,dark,'FRLTB')
    for(const k of [-1,1])p.box('frame',p.length*.5,h-.04,k*w*.5,p.length,.213,.044,alloy,'FRLTB')
    for(let j=0;j<n;j++)panel(p,(j+.5)*step,h,0,step-.027,w-.04,3,0x9ca6a6)
  }
  function pump(x,z,y,angle=0,main=null){
    const a=axis(x,z,angle)
    a.box('frame/solid',0,y+.155,0,1.04,.325,1.69,0x606b6b,'FRLTB')
    a.box('frame',0,y+.558,.18,.678,.486,1.335,teal)
    for(let i=0;i<4;i++)a.box('frame',0,y+.534,.641-.186*i,.725,.596,.037,0x639299,'FRLTB')
    a.post('frame',0,y+.57,-.568,.317,.709,teal,8)
    a.post('frame',0,y+.953,-.568,.215,.089,bright,8)
    if(main!==null){
      const right=main>x
      pipeSeg([x,y+.64,z],[main,y+.64,z],.113,0x788584)
      pipeSeg([main,y+.64,z],[main,y+1.1,z],.113,0x788584)
      pipeSeg([x+(right ? .964 : -.964),y+.64,z],[x+(right?1.073:-1.073),y+.64,z],.152,teal)
    }
  }
  function lid(x,z,y,w,l,tint=rust,angle=0){
    const a=axis(x,z,angle)
    a.box('frame/solid',0,y+.203,0,w-.087,.448,l-.087,0x7f837e,'FRLTB')
    a.box('frame',0,y+.451,0,w,.086,l,tint,'FRLTB')
    a.box('frame',0,y+.514,0,w*.28,.043,.059,dark,'FRLTB')
  }
  function finish(scene,campus){
    d.finish(scene,campus)
    for(const o of d.buildings.children)if(o.material===vents)o.castShadow=false
  }
  return {b,panel,pipe,rail,rotor,enclosure,rack,tray,pump,lid,finish}
}

const blue=0x7399a6
function southWest({pipe,rotor,enclosure,rack,tray,pump,rail}){
  for(const unit of [
    [-88.32,128.85,41.72],[-85.85,128.89,41.72],[-88.34,136.14,41.72],[-85.86,136.11,41.72],
    [-91.72,144.12,41.738],[-89.92,145.94,41.738]
  ])rotor(...unit,.94)
  enclosure(-86.96,128.86,41.161,4.97,3.98,2.87)
  enclosure(-86.96,136.12,41.161,5.06,3.95,2.87)
  enclosure(-90.72,144.96,41.17,4.94,3.94,2.87,bright,.79)
  enclosure(-93.03,131.88,40.564,4.69,2.42,2.26,blue)
  enclosure(-93.01,135.4,40.564,4.73,2.64,2.26,blue)
  enclosure(-95.55,141.38,40.613,4.67,2.34,2.26,blue,.79)
  for(const i of [0,1]){
    const x=-98.14+i*.76,h=36.51+i*.23
    pipe([[x,35.68,124],[x,h,124],[x,h,137],[x-3,h,140],[x-3,35.71,140]],.236,alloy,35.727)
  }
  for(const z of [126.5,128.8,131.3,134.2])pump(-96.12,z,35.727,Math.PI*.5,-97.38)
  tray(-99.15,124,-99.15,137,35.856)
  rack(-62.65,176.40,38.714,2.45,2.3,2,2,-.785)
  rack(-59.66,173.33,38.714,2.27,2.44,2,2,-.785)
  for(const [x,z,h,w,l,a] of [
    [-70.13,170.91,37.512,2.18,3.76,.771],[-70.08,184.49,37.264,1.88,3.38,.773],[-78.99,176.87,37.264,3.28,1.75,.785],
    [-67.99,164.53,37.185,1.75,2.87,-.785],[-69.48,175.33,37.375,2.53,1.51,-.781],[-70.47,179.63,37.2,1.82,3.32,.77],
    [-53.46,160.69,37.72,2.05,1.3,0],[-52.98,163.94,37.516,2.38,1.92,.029],[-54.15,168.94,36.82,1.4,3.19,-.021]
  ])enclosure(x,z,h,w,l,h-36.056,0xb69b87,a)
  for(const [x,z,h=37.264] of [
    [-75.45,171.52],[-75.53,174.27],[-76.97,175.68],[-72.72,167.17],[-74.11,168.62],[-73.36,176.42],[-73.4,180.63],
    [-72.67,185.6],[-67.01,179.92],[-64.93,165.08],[-64.2,170.04],[-69.14,166.48,37.209],[-65.58,181.29,37.212]
  ])enclosure(x,z,h,1.52,1.52,h-36.056,z>175?0xad927a:0x998470,.785)
  for(const i of [0,.502]){
    pipe([[-76,36,181+i],[-76,36.67,181+i],[-66,36.67,171+i],[-66,36,171+i]],.152,alloy,36.056)
    pipe([[-54,36,167+i],[-54,36.52,167+i],[-43,36.52,167+i],[-43,36,167+i]],.132,alloy,36.056)
  }
  rail(-55.95,172.03,-40.2,172.03,36.056)
}

function southEast({b,pipe,enclosure,rack,tray,pump,rail}){
  for(const [z,l] of [[130.42,2.85],[134.6,2.84],[138.99,3.18],[143.58,3.16]])enclosure(-38.29,z,41.67,5.56,l,2.94)
  enclosure(-38.27,126.54,41.987,5.69,2.93,2.4,blue)
  enclosure(-36.5,157.35,41.888,6.94,2.5,2.4,blue)
  rack(-35.88,148.32,40.602,12.11,2.26,10)
  rack(-35.88,152.88,40.605,12.07,2.27,10)
  for(let j=0;j<10;j++)pump(-30.5,125.44+j*2.04,38.096,-Math.PI*.5,-32.26)
  for(const i of [0,.582]){
    const x=-32.26-i
    pipe([[x,38.04,124],[x,39.22,124],[x,39.22,145.32],[x,38.04,145.32]],.19,alloy,38.096)
    const h=36.63+i*.16
    pipe([[-28+i,36,120],[-28+i,h,117+i],[-25,h,117+i],[-23,h,115.4+i],[6,h,115.4+i],[10,h,119+i],[12,h,119+i],[12,36,119+i]],.171,alloy,36.056)
    pipe([[-26,36,169.7+i],[-26,h,169.7+i],[-11+i,h,169.7+i],[-11+i,h,173-i],[9,h,173-i],[9,36,173-i]],.151,alloy,36.056)
    pipe([[12+i,36,119],[12+i,h,119],[12+i,h,132],[15,h,132],[15,36,132]],.143,alloy,36.056)
    pipe([[15.7,h,151],[22-i,h,151],[22-i,h,155.8],[15.7,h,155.8]],.14,alloy,36.056)
  }
  tray(-33.95,125.32,-33.95,145.32,38.238)
  tray(-25,106.64,9,106.64,36.189)
  tray(-25,161.22,9,161.22,36.189)
  rail(-26,175.6,9,175.6,36.056)
  rail(-26,105.24,9,105.24,36.056)
  for(const z of [122,131])pipe([[12,36.72,z],[23,36.72,z],[23,36,z]],.146,alloy,36.056)
  for(const x of [14,16,18,20,22]){
    pipe([[x,36.72,122],[x,36.72,131]],.125,0xa5aca7,36.056)
    pump(x,126.3,36.056)
  }
  for(const z of [151,155.8]){
    b.box('frame/solid',15.7,36.9,z,2.43,1.76,2.89,0xb8b8a8,'FRLTB')
    enclosure(15.7,z,37.78,2.43,2.89,1.67)
  }
}

function central({b,pipe,rotor,enclosure,tray,pump,rail}){
  for(const [x,z,y,r,w,l,h] of [
    [-74.4,114.48,44.803,1.25,3.23,4.88,44.65],[-69.72,114.34,45.855,1.89,4.19,7.12,45.32],
    [-65.46,114.11,44.793,1.55],[-60.7,114.12,44.793,1.55],[-51.91,114.07,44.81,1.55],[-47.2,114.06,44.807,1.55]
  ]){
    enclosure(x===-74.4?-74.22:x+.037,z,h??44.37,w??3.7,l??6.74,(h??44.37)-40.762)
    rotor(x,z,y,r,h??44.37)
    pump(x,108.91,40.762,Math.PI*.5)
    pipe([[x,40.54,120.32],[x,41.74,120.32],[x,41.74,z+2.16]],.158)
  }
  for(const z of [111.3,113.84,116.43])enclosure(-56.13,z,43.864,2.62,2.15,2.64)
  for(const z of [108.93,113.42,118.14])enclosure(-79.12,z,43.788,2.63,2.14,2.64)
  for(const i of [0,.873]){
    const z=120.32+i,x=-98.03+i,h=40.54+i*.24
    pipe([[-82,39.6,z],[-82,h,z],[-42,h,z],[-42,39.6,z]],.289,alloy,39.675)
    pipe([[-94,39.65,67+i],[-94,h,67+i],[x,h,67+i],[x,h,101-i],[-94,h,101-i],[-94,39.67,101-i]],.252,alloy,39.68)
    pipe([[-81,39.64,53+i],[-81,h,53+i],[-47,h,53+i],[-47,39.64,53+i]],.201,alloy,39.68)
  }
  pipe([[-83.18,39.6,71],[-83.18,40.57,71],[-83.18,40.57,107],[-83.18,39.6,107]],.201,alloy,39.68)
  for(const [x,z,y] of [[-79.96,59.5,43.753],[-70.98,59.5,43.753],[-63.11,59.49,43.753],[-55.19,59.43,43.694],[-46.18,59.36,43.655]])enclosure(x,z,y,2.21,4.21,2.45)
  for(const x of [-95.85,-84.23])b.box('frame',x,44.24,86.4,.128,.188,21.35,alloy)
  for(const z of [75.78,97.02])b.box('frame',-90.04,44.24,z,11.71,.188,.128,alloy)
  for(let j=1;j<10;j++)b.box('frame',-95.85+1.162*j,44.202,86.4,.047,.089,21.27,alloy,'RLT')
  rail(-81,52.19,-46,52.19,39.68)
  rail(-82,121.97,-43,121.97,39.675)
  tray(-96.46,69,-96.46,100,39.812)
}

function east({b,panel,pipe,rotor,enclosure,rack,tray,pump,rail}){
  for(const [x,z,h,r] of [[88.22,-48.62,46.984,1.22],[88.32,-41.18,46.928,1.226]]){
    enclosure(88.35,z,46.21,4.88,3.2,3.32)
    rotor(x,z,h,r,46.21)
  }
  enclosure(83.16,-48.35,44.461,2.18,4.96,2.67,0x7c9985)
  enclosure(83.22,-41.53,44.354,2.26,4.99,2.67,0x7c9985)
  rack(82.66,-33.74,43.923,3.83,1.88,4)
  rack(87.69,-33.77,43.843,5.97,2.27,5)
  rack(87.11,-28.46,43.786,6.75,2.22,6)
  rack(87.14,-22.99,43.833,6.86,2.26,6)
  enclosure(83.16,-17.29,45.372,9.73,2.9,2.4,0xb39381)
  for(const i of [0,.739]){
    const x=77.47+i
    pipe([[x,40.51,-54],[x,41.54,-54],[x,41.54,-20],[x,40.51,-20]],.23,alloy,40.553)
  }
  for(const z of [-51.26,-48.73,-46.31,-43.87,-41.03])pump(80.55,z,40.553,-Math.PI*.5,78.209)
  rail(75.8,-51,75.8,-21,40.553)
  tray(79.3,-52,79.3,-22,40.693)
  for(const x of [56.18,60.8,65.32,69.82])panel(b,x,44.022,-55.72,4.42,1.044,2,alloy)
  enclosure(81.05,-96.11,43.999,4.6,2.49,2.04)
  enclosure(81.01,-87.77,44.01,4.55,2.52,2.04)
  enclosure(81.01,-79.44,43.956,4.64,2.52,2.04)
  rack(80.47,-71.14,43.925,5.74,1.95,6)
  rack(85.23,-71.15,43.932,2.62,1.92,3)
  for(const i of [0,.734]){
    const x=88.32+i
    pipe([[x,40.33,-103],[x,42.56,-103],[x,42.56,-73],[x,40.37,-73]],.218,0x67887b,40.396)
  }
  for(const x of [79.1,81.3,83.5,85.7])pump(x,-103.24,40.396)
}

function north({pipe,rotor,enclosure,tray,pump,rail}){
  for(const [z,row] of [[-118.59,[45.62,47.94,51.63,53.93,57.63,59.95]],[-111.02,[45.72,48.01,51.7,53.97,57.67,59.98]]]){
    for(let i=0;i<row.length;i+=2){
      const x=(row[i]+row[i+1])*.5
      enclosure(x,z,45.32,4.61,4.36,3.46)
      for(const u of row.slice(i,i+2))rotor(u,z,45.949,.98,45.32)
    }
  }
  enclosure(63.9,-114.82,46.48,3.61,6.14,3.67,0xa6a8a3)
  tray(43.2,-114.82,61.58,-114.82,41.983,.931)
  for(const z of [-118.67,-116.75,-114.81,-112.93,-111.04])pump(39.2,z,40.399,-Math.PI*.5,41.4)
  pipe([[41.4,40.38,-119.84],[41.4,41.47,-119.84],[41.4,41.47,-109.8],[41.4,40.38,-109.8]],.19,alloy,40.399)
  for(const z of [-116.04,-113.6])pipe([[41.4,40.32,z],[41.4,42.54,z],[62.82,42.54,z]],.191,alloy,41.835)
  rail(43,-122,61,-122,40.399)
  for(const z of [-156.44,-149.03,-141.64]){
    enclosure(84.37,z,44.297,5.23,3.45,2.412)
    pump(79.47,z,41.819,Math.PI*.5)
  }
  enclosure(83.97,-134.48,44.413,2.87,1.78,2.3)
  enclosure(87.26,-134.48,44.2,3.62,1.78,2.3)
  enclosure(85.42,-127.14,43.779,5.19,1.46,2.1)
  enclosure(77.79,-130.78,45.783,3.26,5.31,3.82)
  rotor(77.79,-130.78,45.856,1.39,45.783)
  for(const x of [76.08,76.81,90.17,90.9]){
    const z=x<80?-134.27:-127.33
    pipe([[x,40.37,-156.31],[x,41.343,-156.31],[x,41.343,z],[x,40.36,z]],.213,alloy,40.399)
  }
  rail(91.78,-156.6,91.78,-127.62,40.399)
  tray(89.16,-155.66,89.16,-136.62,40.535)
}

const hatches={
  A:[40.1,[-2,-2.9],[-3.59,.72]],
  B:[40.13],
  C:[43.5,[-3,-1.55],[0,-3],[3.45,.8],[-2.3,2.2]],
  D:[43.38,[-2.5,-3],[-1.2,-4],[.8,-3],[1.25,2.8],[2.3,2]],
  E:[43.37,[-3,-2],[2,2],[3,3]],
  F:[43.394,[-4,0],[-1.6,-4],[-1.2,4.2],[3.3,-2.35,rust]],
  G:[45.25,[-3.5,-3.31],[.3,-3.73],[3.67,-3.22]],
  H:[46.35,[-4.6,-1.19,rust],[4.51,-1.26,rust],[3.11,-2.86],[1.29,.02]],
  J:[43.48,[-3.37,-1.91,alloy],[-1.54,-1.23,0xb19b7e],[.14,-1.24,dark]],
  P:[48.23,[-3.35,-2.33],[-3.6,.21]],
  Q:[48.11,[-3.63,-2.47],[-3.68,.21],[-2.53,3.2]],
  R:[62.16,[.26,-3.1]],
  S:[48.11,[-1.11,1.52],[2.73,2.15]],
  T:[48.16,[-1,-2.13],[-3.27,.46]],
  U:[48.18,[-3.81,-1.93],[-3.26,.97]]
}

function core({lid,enclosure,pipe},key,x,z){
  const [h,...units]=hatches[key]
  for(const [u,v,color] of units)lid(x+u,z+v,h,1.05,1.05,color??('CDE'.includes(key)?rust:bright),'CDEFJ'.includes(key)?.785:0)
  if(key==='B')for(const [u,v,y,w,l,angle] of [
    [-79.93,182.73,42.102,1.51,1.73,-.746],[-78.63,184.03,41.82,1.23,1.91,-.779],[-81.6,184.06,41.41,1.15,1.17,.761],
    [-82.79,185.27,41.37,1.12,1.44,-.772],[-77.62,185.39,41.305,1.43,.71,-.775],[-85.13,185.88,41.201,.95,1.33,-.038]
  ])enclosure(u,v,y,w,l,y-40.13,0xa48874,angle)
  if(key==='P')enclosure(85.63,-3.64,50.3,2.04,3.02,2.91)
  if(key==='T')enclosure(84.31,-117.15,48.9,1.05,1.03,.735)
  if(key==='U')enclosure(83.61,-164.77,47.8,1.09,1.03,.57)
  if(key==='G')enclosure(-90.1,115.35,47.47,3.12,3,2.22)
  if(key==='H')for(const i of [0,.672])pipe([[-93.1+i,46.29,57.31],[-93.1+i,47.09,57.31],[-89.47+i,47.09,64.37],[-89.47+i,46.29,64.37]],.251,alloy,46.35)
  if(key==='S'){
    enclosure(26.04,-116.81,49.155,1.67,3.14,1.04)
    enclosure(32.78,-116.82,49.23,3.18,2.59,1.12)
  }
}

export function rooftops(scene,campus,maps){
  for(const [name,build] of [['AB',southWest],['CDE',southEast],['FGHJ',central],['PQR',east],['STU',north]]){
    const zone=station(name,maps)
    build(zone)
    for(const [key,x,z] of cells)if(name.includes(key))core(zone,key,x,z)
    zone.finish(scene,campus)
  }
}
