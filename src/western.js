import * as T from 'three'
import {District,location3} from './fabric.js'
import {ribbon,screens} from './wings.js'

const ivory=0xf5f5ec,rail=0x607174
const topY=16.5
function fabric(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d')
  ctx.fillStyle='white'
  ctx.fillRect(58,0,11,128)
  ctx.fillRect(0,58,128,11)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.name='Cord netting'
  map.anisotropy=8
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,map})
  m.name='Woven net'
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec2 dist=abs(fract(vMapUv)-.5);
      vec2 blur=max(vec2(.0001),fwidth(vMapUv));
      vec2 grid=(1.-smoothstep(.041-.51*blur,.041+.51*blur,dist))*min(vec2(1.),vec2(.12)/blur);
      grid=mix(grid,vec2(.082),smoothstep(.43,.98,blur));
      diffuseColor.a*=1.-(1.-grid.x)*(1.-grid.y);
    `)
  }
  return m
}

function court(d,mid){
  const x=-108.097,y=topY
  const surface=d.axis(x,mid,x+1,mid)
  const paint=(u,v,l,w)=>surface.box('coating',u,y+.046,v,l,.008,w,ivory,'T')
  surface.box('coating',0,y+.025,0,23.77,.032,10.97,0x619dc4,'T')
  for(const k of [-1,1]){
    paint(11.849*k,0,.072,10.97)
    paint(6.40*k,0,.05,8.23)
    paint(11.748*k,0,.115,.052)
    for(const v of [4.09,5.46])paint(0,k*v,23.77,.05)
    const v=6.399*k
    surface.post('pier/solid',0,y+.554,v,.049,1.11,0x44544a,16)
    surface.post('frame',0,y+.098,v,.085,.19,0x3b4845,18)
    surface.post('frame',0,y+1.116,v,.057,.073,0x263936,16)
    surface.box('frame',-.081,y+.77,v,.081,.17,.106,0x646c63)
    surface.box('frame',-.162,y+.831,v,.144,.027,.026,0xb2b4a8)
  }
  paint(0,0,12.83,.05)
  const fence=d.axis(x,mid-6.399,x,mid+6.399)
  const span=fence.length
  const lift=x=>y+.95+.156*Math.pow(2*x/span-1,2)
  for(let i=0;i<32;i++){
    const a=span*i/32,b=span*(i+1)/32
    const p=(x,h,offset=0)=>fence.at(x,h,offset)
    const u=lift(a),v=lift(b)
    d.layer('net/solid').face(p(a,y+.075),p(b,y+.075),p(b,v),p(a,u),0x18241d,[a/.043,0,b/.043,0,b/.043,(v-y)/.043,a/.043,(u-y)/.043])
    for(const side of [-1,1]){
      const t=side*.011
      const pts=[p(a,u-.054,t),p(b,v-.054,t),p(b,v,t),p(a,u,t)]
      if(side<0)pts.reverse()
      d.layer('frame').face(...pts,0xe6e5da)
    }
    d.layer('frame').face(p(a,u,.011),p(b,v,.011),p(b,v,-.011),p(a,u,-.011),ivory)
  }
  fence.box('frame',span/2,y+.496,0,.045,.945,.038,0xeeeadd)
}
function sports(d){
  const floor=d.axis(-108.2,14.55,-107.2,14.55)
  floor.box('coating',0,topY+.008,0,38.56,.018,38.55,0x53967f,'T')
  for(const v of [6.1,23.055])court(d,v)
  for(const k of [-1,1]){
    const z=(k>0?32.78:-3.74)-14.55
    for(let i=0;i<3;i++){
      const x=(i-1)*5.38
      for(const f of [-1,1]){
        floor.box('frame/solid',x+f*.956,16.735,z,.064,.463,.451,0x8b9691)
        floor.box('frame',x+f*.956,17.123,z+.17*k,.048,.571,.055,0x939e98)
      }
      for(let j=0;j<6;j++)floor.box('frame',x,16.963,z+.076*(j-2.5),2.4,.055,.07,0xe4e0c9)
      for(let j=0;j<3;j++)floor.box('frame',x,17.183+.106*j,z+.21*k,2.38,.091,.044,0xe7e5cf)
    }
  }
  const bounds=[[-127.12,33.32],[-89.32,33.25],[-89.4,-4.27],[-127.22,-4.19]]
  for(let i=0;i<4;i++){
    const bay=d.axis(...bounds[i],...bounds[(i+1)%4])
    const w=bay.length
    for(let j=0;j<=12;j++){
      const x=w*j/12,light=(i%2===0)&&(j===1||j===5||j===7||j===11)
      const height=light?6.29:3.49
      bay.post('frame',x,topY+height*.5,.003,.037,height,0x465751,10)
      if(light){
        bay.box('frame',x,22.705,-.18,.139,.107,.474,0x667973)
        bay.box('frame',x,22.754,-.419,.632,.207,.42,0x455354)
        bay.box('lamps',x,22.653,-.42,.516,.042,.348,0xeef6f0)
      }
    }
    for(const h of [18.32,19.953])bay.box('frame',w/2,h,.003,w,.057,.045,rail)
    d.layer('net/solid').face(bay.at(0,16.53,0),bay.at(w,16.53,0),bay.at(w,19.97,0),bay.at(0,19.97,0),0x415654,[0,0,w/.084,0,w/.084,41,0,41])
  }
  const front=d.axis(-87.00,35.76,-87.04,-6.619)
  const north=d.axis(-87.061,-6.62,-129.38,-6.541)
  const side=d.axis(-129.31,35.759,-86.939,35.71)
  for(const b of [front,north,side,d.axis(-129.4,-6.55,-129.32,35.79)]){
    const w=b.length
    b.box('frame',w/2,18.354,.04,w+.037,.093,.293,0x8e7967,'FTD')
    for(let i=1;i<4;i++)b.box('frame',i*w/4,15.02,.046,.033,6.521,.085,0x6b4433,'FRL')
    b.box('frame',w/2,11.766,.023,w,.152,.191,0x714735,'FD')
  }
  const base=d.axis(-87.017,35.68,-87.098,-4.09)
  ribbon(base,1.9,base.length-1.27,10.914,{opening:1.22,depth:.115})
  const entry=d.axis(-87.09,10.22,-87.1,.39)
  screens(entry,8.542,11.69,{size:2.79})
  d.hard.add(front.title('VS',37.441,13.3,.201,2.055,1.623))
  front.title('邵 逸 夫 體 育 館',29.66,13.7,.206,6.51,.55)
  front.title('SHAW SPORTS COMPLEX',29.66,13.151,.207,6.504,.468)
}

function boxPlant(b,x,z,base,count){
  for(let i=0;i<count;i++){
    const px=x+i*1.48
    b.box('frame/solid',px,base+.657,z,1.327,1.221,1.027,0xb8b7a8)
    b.box('frame',px,base+1.31,z,1.392,.106,1.067,0xd5d5c9)
    b.box('frame',px,base+.702,z+.531,1.146,.922,.053,0x414c4d)
    for(let j=0;j<10;j++)b.box('frame',px,base+.305+.087*j,z+.569,1.137,.031,.081,0x8d918f,'FTD')
    for(const k of [-1,1])b.box('frame',px+.496*k,base+.079,z,.105,.157,.945,0x778080)
    b.post('frame',px,base+1.404,z,.421,.133,0x464f55,16)
    for(let j=-5;j<=5;j++)b.box('frame',px+.071*j,base+1.47,z,.021,.037,Math.sqrt(1-j*j/34)*.835,0x7b827f,'TFRL')
  }
}

function amenities(d){
  const b=d.axis(0,0,1,0)
  const ext=[
    [-84.34,-9.25,-41.91,-9.315],[-41.91,-9.315,-42.012,-51.74],
    [-42.012,-51.74,-84.455,-51.68],[-84.455,-51.68,-84.34,-9.25]]
  const entries=[
    [-81.643,-10.228,-44.66,-10.31],[-44.66,-10.31,-44.736,-49.8],
    [-44.736,-49.8,-81.715,-49.78],[-81.715,-49.78,-81.643,-10.228]]
  for(let j=0;j<4;j++){
    const upper=d.axis(...ext[j]),lower=d.axis(...entries[j])
    const w=upper.length
    ribbon(upper,.084,w-.1,18.563,{opening:1.663,module:1.094,index:j})
    upper.box('frame',w/2,20.982,.043,w+.121,.073,.35,0xad9d88)
    upper.box('brick',w/2,16.868,.027,w+.051,1.526,.255,0xf8ece0,'FRLTD')
    upper.box('brick',w/2,20.103,.03,w+.051,1.376,.259,0xfff4ed,'FRLTD')
    if(j===0){
      upper.title('邵  逸  夫  樓',38.78,20.606,.209,5.42,.396)
      upper.title('SHAW AMENITIES BUILDING',37.02,20.085,.21,9.079,.438)
    }
    if(j===1){
      upper.title('VA',1.347,16.913,.227,1.81,1.34)
      upper.title('香 港 理 工 大 學 學 生 會',3.789,20.59,.213,5.55,.427)
      upper.title('THE HONG KONG POLYTECHNIC UNIVERSITY STUDENTS’ UNION',8.323,20.102,.215,14.873,.37)
    }
    screens(lower,11.29,16.065,{size:4.075,doors:j<2,closed:j>=2,depth:.154})
    lower.box('frame',lower.length/2,15.906,.106,lower.length,.331,.51,0x423b37)
    for(let k=0;k<9;k++)lower.box('lamps',.75+k*4.377,16.019,.716,.768,.032,.166,0xfff6d7,'D')
  }
  b.box('roof',-63.193,20.508,-30.499,41.4,.027,41.31,0xcac5a1,'T')
  for(const [u,v,w,h] of [[-77.3,-39.12,9.07,19.76],[-49.45,-32.04,8.92,17.52],[-62.65,-16.644,27.495,9.675],[-77.55,-14.367,8.376,5.21]]){
    b.box('frame',u,20.594,v,w+.211,.161,h+.208,0xb9b4a0,'FRLTDB')
    b.box('meadow',u,20.682,v,w,.061,h,0xb9ad75,'T')
    for(const s of [-1,1]){
      b.box('frame',u,20.698,v+s*h/2,w+.01,.053,.072,0xd3c7aa)
      b.box('frame',u+s*w/2,20.698,v,.07,.053,h,0xd3c7aa)
    }
  }
  const center=-63.147,middle=-30.581
  b.box('frame/solid',center,20.721,middle,15.328,.379,15.52,0xa39882)
  b.box('roofGlass',center,20.963,middle,14.828,.126,14.83,0xd6e6e7)
  for(let i=-4;i<=4;i++){
    b.box('frame',center+i*1.855,21.057,middle,.11,.16,14.932,0xb9b7a9)
    b.box('frame',center,21.066,middle+i*1.854,14.96,.151,.119,0xc0baa7)
  }
  for(const k of [-1,1])for(const l of [-1,1]){
    const x=center+k*6.52,z=middle+l*6.62
    b.box('roof',x,21.178,z,1.636,.17,1.632,0xdfdad0)
    b.post('frame',x,21.394,z,.263,.391,0x929999,16)
    b.post('frame',x,21.574,z,.39,.104,0xcccfcd,20)
  }
  for(const [x,z,w,h,t] of [[-78.184,-23,6.26,9.196,25.36],[-55.714,-45.4,9.15,6.39,24.506]]){
    const bay=d.axis(x-w/2,z+h/2,x+w/2,z+h/2)
    bay.box('frame',w/2,t,.05,w+.125,.08,.25,0xb3ae9d)
    bay.box('frame',w*.722,21.741,.089,1.389,2.417,.186,0x515758)
    bay.box('frame',w*.721,21.736,.218,1.268,2.307,.135,0x625d50)
    bay.post('frame',w*.742,21.611,.344,.02,.342,ivory,8)
    for(const j of [0,1]){
      const pos=1.25+j*1.752
      bay.box('frame',pos,22.011,.086,1.62,1.336,.188,0x293337)
      for(let i=0;i<11;i++)bay.box('frame',pos,21.436+i*.116,.18,1.581,.044,.126,0x52585a,'FTD')
    }
  }
  boxPlant(b,-50.31,-45.711,20.532,2)
  for(let j=0;j<3;j++)b.box('frame',-61.5,20.583,-40.65+j*.16,23,.087,.091,0x8c887a)
}

function recreation(d){
  const b=d.axis(0,0,1,0)
  const east=d.axis(-101.69,102.46,-101.792,57.785)
  const rear=d.axis(-128.412,76.21,-128.312,107.501)
  for(const [bay,l] of [[east,43.31],[rear,30.477],[d.axis(-119.42,57.71,-101.71,57.708),17.52]]){
    ribbon(bay,.113,l,14.901,{opening:2.486,module:1.196,index:2})
    bay.box('brick',l/2,12.483,.048,l,2.192,.305,0xf0e4df,'FRLTD')
    for(let j=0;j<Math.floor(l/4.51);j++)bay.box('frame',1.26+j*4.51,16.25,.262,1.062,.069,.611,0x787672)
  }
  for(let i=0;i<17;i++){
    const z=63.02+i*3.02
    const x=i<5?-110.91:-119.92
    const len=-102.42-x
    for(const dz of [-.55,.55])b.box('frame',x+len/2,17.385,z+dz,len,.951,.057,0xb4b7b1,'FRBL')
    const step=len/10
    for(let j=0;j<10;j++){
      const h=18.01+.228*Math.cos((j+.5)*.685)
      b.box('roofGlass',x+(j+.5)*step,h,z,step,.11,1.13,0xf9f9ff)
      b.box('frame',x+j*step,h+.074,z,.049,.196,1.206,0xbbbfc0)
    }
  }
  b.box('roof',-61.04,10.887,19,12.916,.047,32.41,0x75a696,'T')
  for(const pos of [-67.78,-54.32])b.box('frame',pos,11.223,19.12,.381,.086,32.44,0x92a49d)
  for(const pos of [2.541,35.55])b.box('frame',-61.09,11.223,pos,13.945,.086,.391,0x92a49d)
}

export function western(scene,campus,maps){
  const d=new District('Shaw Amenities Building and Sports Complex',maps,[-72,15.2,-5],[34,19,43])
  d.palette.roof=new T.MeshStandardMaterial({map:maps.roof,vertexColors:true,roughness:.87})
  d.palette.meadow=new T.MeshLambertMaterial({map:maps.lawn,vertexColors:true})
  d.palette.coating=new T.MeshStandardMaterial({map:maps.roof,vertexColors:true,roughness:.88,bumpMap:maps.aggregate,bumpScale:.001})
  d.palette.net=fabric()
  d.palette.roofGlass=new T.MeshPhongMaterial({color:0x6e959f,specular:0xb3e0f6,shininess:81,vertexColors:true})
  sports(d)
  amenities(d)
  recreation(d)
  return d.finish(scene,campus)
}
