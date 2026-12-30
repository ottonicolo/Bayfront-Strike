import {stationPanels} from './station-panels.js'
import * as T from 'three'

const angle=Math.PI*.03,c=Math.cos(angle),s=Math.sin(angle)
const floorY=9.8,ceilingY=12.61
const toWorld=([u,v,h=floorY])=>[u*c-v*s,h,u*s+v*c]
const hub=[355.069,9.713,-1.574]
const start=[341.085,9.713,21.981]
const fromWorld=([x,y,z])=>[x*c+z*s,z*c-x*s,y]
const path=[[162.12,56.55],[162.12,15.31],[172.21,14.28],[185.71,14.28],[198,15.31],[250.22,15.31],[250.22,-8.1],[309.50,-8.1]]
export const subwayRoute=[...path.map(toWorld),start,hub]
const flights=[
  ['A2',175.20,182.88,15.74,17.91,13.6],
  ['A3',175.03,185.05,-20.17,-14.85,13.6],
  ['B2',252.91,260.69,36.26,40.92,13.79]
]

function cutSlab(mesh){
  const g=mesh.geometry
  const pos=g.attributes.position,ix=g.index.array
  const v=new T.Vector3(),out=[],points=[]
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i)
    points.push([c*v.x+s*v.z,-s*v.x+c*v.z,v.y])
  }
  const boxes=flights.map(([name,x,u,z,v])=>[x,u,z,v,9.6,name==='A2'?17.02:14.42])
  boxes.push([165.73,174.821,69.78,89.65,9.71,12.63],[165.73,174.821,146.95,166.84,9.71,12.63],
    [170.54,174.829,89.59,147.04,9.76,16.823],[170.54,182.31,106.16,130.45,13.79,17.99],
    [174.84,184.42,15.05,18.6,13.61,17.65],[158.5,165.73,12.73,210.51,9.7,12.68],[165.73,254.02,12.73,17.91,9.7,12.68],
    [167.94,175.03,-20.17,12.74,9.7,12.68],[246.41,254.02,-11.44,44.34,9.7,12.68],
    [206.86,246.67,32.45,44.34,9.7,12.68],[254.02,342.1,-11.45,-4.59,9.62,12.65],
    [338.7,356.1,-36.39,-7.10,9.6,12.47])
  for(const [a,b,d,e,y,h] of boxes){
    const pieces=out.length?out.splice(0):ix
    const planes=[[0,a,1],[0,b,-1],[1,d,1],[1,e,-1],[2,y,1],[2,h,-1]]
    for(let k=0;k<pieces.length;k+=3){
      const i=pieces[k],j=pieces[k+1],l=pieces[k+2]
      const A=points[i],B=points[j],C=points[l]
      if(Math.max(A[0],B[0],C[0])<=a||Math.min(A[0],B[0],C[0])>=b||
        Math.max(A[1],B[1],C[1])<=d||Math.min(A[1],B[1],C[1])>=e||
        Math.max(A[2],B[2],C[2])<=y||Math.min(A[2],B[2],C[2])>=h){
        out.push(i,j,l)
        continue
      }
      let f=[i,j,l]
      for(const [axis,limit,sign] of planes){
        const outer=[],inner=[]
        for(let m=0;m<f.length;m++){
          const n=f[m],p=f[(m+1)%f.length]
          const u=points[n],w=points[p]
          const D=(u[axis]-limit)*sign,E=(w[axis]-limit)*sign
          if(D<=0)outer.push(n)
          if(D>=0)inner.push(n)
          if(D*E<0){
            const t=D/(D-E),q=points.length
            points.push(u.map((r,z)=>r+(w[z]-r)*t))
            outer.push(q);inner.push(q)
          }
        }
        for(let m=2;m<outer.length;m++)out.push(outer[0],outer[m-1],outer[m])
        if(inner.length<3)break
        f=inner
      }
    }
  }
  const fresh=new T.BufferGeometry(),xyz=[]
  for(const i of out){
    const [x,z,y]=points[i]
    xyz.push(x*c-z*s,y,z*c+x*s)
  }
  fresh.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  fresh.setIndex(Array.from({length:xyz.length/3},(_,i)=>i))
  fresh.computeVertexNormals()
  mesh.geometry=fresh
  g.dispose()
}

function batch(fine=false){
  const xyz=[],rgb=[],indices=[],tone=new T.Color()
  function quad(a,b,c,d,color){
    const k=xyz.length/3
    tone.set(color)
    for(const v of [a,b,c,d]){
      xyz.push(...v)
      rgb.push(tone.r,tone.g,tone.b)
    }
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  function beam(a,b,width,height,color){
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
    const x=-dz/len*width/2,z=dx/len*width/2
    const row=(p,t)=>[p[0]+t*x,p[1]-height/2,p[2]+t*z]
    const q=[row(a,-1),row(a,1),row(b,1),row(b,-1)]
    const top=q.map(([u,y,v])=>[u,y+height,v])
    const overhead=fine&&a[1]>12.18&&a[1]<12.62&&a[1]===b[1]
    if(!overhead)quad(...top,color)
    if(fine&&height<=.009&&a[1]<10.08)return
    quad(...q,color)
    const delta=overhead&&len>.38?2:1
    for(let i=delta-1;i<4;i+=delta){
      const j=(i+1)%4
      quad(q[i],q[j],top[j],top[i],color)
    }
  }

  function box(x,y,z,w,h,d,color){
    beam([x-w/2,y,z],[x+w/2,y,z],d,h,color)
  }
  function shaft(a,b,r,color,steps=10){
    const p=new T.Vector3(...a),q=new T.Vector3(...b),axis=q.clone().sub(p).normalize()
    const v=new T.Vector3(Math.abs(axis.y)>.9?1:0,Math.abs(axis.y)>.9?0:1,0)
    const basis=v.cross(axis).normalize(),binormal=axis.clone().cross(basis)
    const at=(point,t)=>point.clone().addScaledVector(basis,r*Math.cos(t)).addScaledVector(binormal,r*Math.sin(t)).toArray()
    const side=Math.PI*2/steps
    for(let i=0;i<steps;i++){
      const t=side*i,j=t+side
      quad(at(p,t),at(p,j),at(q,j),at(q,t),color)
    }
  }
  function mount(group,name,kind='fittings'){
    const g=new T.BufferGeometry()
    for(const [k,arr,size] of [['position',xyz,3],['color',rgb,3]])g.setAttribute(k,new T.Float32BufferAttribute(arr,size))
    g.setIndex(indices)
    g.computeVertexNormals()
    const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
    material.name='U1 '+name
    material.customProgramCacheKey=()=>'station-'+kind
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 loc;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n loc=position;')
      shader.fragmentShader=`varying vec3 loc;
      float grain(vec2 p){
        vec3 u=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        u+=dot(u,u.yzx+33.33);
        return fract((u.x+u.y)*u.z);
      }
      float seam(vec2 g,float width){
        vec2 aa=max(fwidth(g),vec2(.0001));
        vec2 v=abs(fract(g+.5)-.5);
        vec2 d=(1.-smoothstep(vec2(.0),aa*.65+width,v))*min(vec2(1.),2.*width/aa);
        return max(d.x,d.y);
      }
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 n=normalize(cross(dFdx(loc),dFdy(loc)));
      vec2 surface=abs(n.y)>.5?loc.xz:vec2(abs(n.x)>.5?loc.z:loc.x,loc.y);
      float grit=grain(floor(surface*305.))-.5;
      float waves=cos(loc.x*1.57)*cos(loc.z*1.57);
      ${kind==='floor'?`
        vec2 tiles=(loc.xz-vec2(158.5,12.73))/.30;
        float mark=grain(floor(tiles));
        float band=step(17.2,mod(floor(tiles.x),20.))+step(17.2,mod(floor(tiles.y),20.));
        float warm=grain(floor(tiles*.5));
        float shine=pow(max(0.,cos((loc.x-162.04)*1.57)),40.)+pow(max(0.,cos((loc.z-13.7)*1.74)),42.);
        float side=loc.x<165.73?abs(loc.x-162.115):abs(loc.z-15.32);
        float hall=1.-step(.5,abs(loc.x-162.1)/7.2);
        float edge=hall>.5?max(0.,3.615-side):max(0.,2.5-side);
        float shadow=loc.z<0.||loc.z>17.91&&loc.x>165.73?1.:.84+.16*smoothstep(0.,.78,edge);
        float tube=hall>.5?abs(abs(loc.x-162.11)-1.92):abs(abs(loc.z-14.83)-.855);
        float highlight=1.-smoothstep(.05,.44,tube+.038*grit);
        float shade=(.797+.151*waves+.12*(mark-.5)+.17*grit)*shadow;
        float band2=step(.943,mark)*.14;
        float tread=loc.z>12.73&&loc.x<165.73?abs(loc.x-162.115):abs(loc.z-15.32);
        float dark=1.-smoothstep(.295,.306,abs(tread-(hall>.5?2.72:1.67)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.73,.70,.65),band2);
        diffuseColor.rgb*=1.-.29*dark*step(12.72,loc.z)*step(loc.x,246.412);
        diffuseColor.rgb*=shade*(1.-.135*min(1.,band))*(1.-.54*seam(tiles,.013));
        diffuseColor.rgb+=vec3(.133,.124,.113)*(shine+.64*highlight)*(.6+.38*warm)*(.72+.26*waves);`:kind==='wall'?`
        float edge=smoothstep(9.8,10.45,loc.y)*(1.-smoothstep(11.69,12.76,loc.y));
        float cool=grain(floor(surface/vec2(.63,.45)));
        diffuseColor.rgb*=(.284+.382*edge+.145*waves+.19*grit+.078*(cool-.5))*(1.-.15*seam(surface/vec2(1.21,.6),.003));`:`
        float light=.60+.233*abs(n.y)+.11*abs(n.x)+.14*n.y;
        if(n.y<-.8&&loc.y>12.45&&loc.y<12.7){
          float strips=seam(surface/vec2(1.20,.55),.0055);
          light*=.631-.27*strips+.136*waves;
        }
        if(loc.x>170.52&&loc.x<174.78&&loc.z>93.8&&loc.z<142.82&&n.y>.85&&diffuseColor.g<.203){
          diffuseColor.rgb*=1.-.46*seam(vec2(loc.x*52.,.2),.107);
        }
        float polish=step(.38,diffuseColor.g)*step(diffuseColor.g,.54);
        float gleam=.01+.07*abs(cos(surface.x*1.2+surface.y*1.5))+.094*abs(sin(surface.y*13.));
        diffuseColor.rgb*=mix(light*(.898+.075*waves+.083*grit),1.52,smoothstep(.905,.96,diffuseColor.g));
        diffuseColor.rgb+=polish*gleam;`}
      `)
    }
    const m=new T.Mesh(g,material)
    m.name='U1 / '+name
    group.add(m)
  }
  return {quad,beam,box,shaft,mount}
}

const ivory=0xe5ddd1,metal=0xa2a8a8,rim=0x424c50,light=0xfffdfa
function interior({floor,walls,hardware,trim}){
  const room=(l,r,a,b)=>{
    const plane=y=>[[l,y,a],[r,y,a],[r,y,b],[l,y,b]]
    floor.quad(...plane(floorY),0xb2a08a)
    hardware.quad(...plane(ceilingY),0xe1e0d6)
  }
  function side(x,z,u,v){
    walls.quad([x,floorY,z],[u,floorY,v],[u,ceilingY,v],[x,ceilingY,z],ivory)
    for(const [y,w,h,tone] of [[9.872,.038,.145,0x505354],[12.32,.055,.038,metal],[12.386,.055,.043,metal]])
      trim.beam([x,y,z],[u,y,v],w,h,tone)
  }
  const north=(x,z,v)=>side(x,z,x,v),east=(x,u,z)=>side(x,z,u,z)
  room(158.5,165.73,12.73,210.5)
  room(165.73,168.71,30.98,41.45)
  room(165.73,175.2,12.73,17.91)
  room(175.2,182.88,12.73,15.74)
  room(182.88,246.41,12.73,17.91)
  room(212.82,214.28,17.91,19.56)
  room(167.94,173.32,-20.17,12.73)
  room(173.32,175.03,-20.17,-14.85)
  room(246.41,254.02,-11.44,36.26)
  room(246.41,252.91,36.26,40.92)
  room(246.41,254.02,40.92,44.34)
  room(234.55,246.41,32.45,36.17)
  room(206.86,246.41,36.17,40.3)
  room(206.86,215.18,40.3,44.34)
  room(254.02,267.92,-11.44,-4.78)
  room(267.92,288.45,-11.44,-5.50)
  room(288.45,309.5,-11.44,-4.78)
  north(158.5,12.73,54.12)
  north(158.5,59.06,210.5)
  east(158.5,165.73,210.5)
  north(165.73,17.91,30.98)
  east(165.73,168.71,30.98)
  north(168.71,30.98,41.45)
  east(165.73,168.71,41.45)
  north(165.73,41.45,69.8)
  north(165.73,86.1,150.5)
  north(165.73,166.8,210.5)
  east(158.5,167.94,12.73)
  north(167.94,-20.17,12.73)
  east(167.94,175.03,-20.17)
  east(173.32,175.03,-14.85)
  north(173.32,-14.85,12.73)
  east(173.32,246.41,12.73)
  east(165.73,175.2,17.91)
  east(182.88,212.82,17.91)
  north(212.82,17.91,19.56)
  east(212.82,214.28,19.56)
  north(214.28,17.91,19.56)
  east(214.28,246.41,17.91)
  north(246.41,-11.44,12.73)
  north(246.41,17.91,32.45)
  north(246.41,40.3,44.34)
  east(246.41,254.02,44.34)
  north(254.02,-4.78,36.26)
  north(254.02,40.92,44.34)
  east(234.55,246.41,32.45)
  north(234.55,32.45,36.17)
  east(206.86,234.55,36.17)
  north(206.86,36.17,44.34)
  east(206.86,215.18,44.34)
  north(215.18,40.3,44.34)
  east(215.18,246.41,40.3)
  east(246.41,309.5,-11.44)
  east(254.02,267.92,-4.78)
  north(267.92,-5.50,-4.78)
  east(267.92,288.45,-5.5)
  north(288.45,-5.50,-4.78)
  east(288.45,309.5,-4.78)
}

function lights({trim},x,z,u,v,w=4.8,panels=false){
  const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len
  const at=(t,y,l)=>[x+t*dx-l*dz,y,z+t*dz+l*dx]
  function run(a,b,y,l,depth,h,color){trim.beam(at(a,y,l),at(b,y,l),depth,h,color)}
  const count=Math.max(1,Math.round(len/2.45)),stride=len/count
  for(let i=0;i<count;i++){
    const t=i*stride
    trim.beam(at(t,panels?12.58:12.49,-w*.494),at(t,panels?12.58:12.49,w*.494),panels?.028:.11,panels?.06:.235,panels?rim:0xc5c4ba)
    if(!panels&&i%4===0)trim.beam(at(t+.55,12.452,-w*.499),at(t+.55,12.452,w*.499),.032,.03,metal)
  }
  for(const dir of [-1,1]){
    const l=w*dir*.27
    run(0,len,12.32,l,.143,.093,0x616863)
    for(const shift of [.19,.27])run(0,len,12.38,l+dir*shift,.038,.044,metal)
    for(let i=0;i<count;i++){
      const a=stride*i+.12,b=a+stride*.81
      run(a,b,12.263,l,.175,.073,0xe1dfce)
      for(const d of [-.04,.04])run(a+.044,b-.044,12.21,l+d,.055,.055,light)
      for(const t of [a+.04,b-.04])run(t,t+.041,12.21,l,.138,.058,0x7c817e)
    }
  }
  if(panels){
    run(0,len,12.555,0,.226,.054,0xd4d3ca)
    for(let i=0;i<Math.floor(len/5);i++){
      const a=i*5+.53
      run(a,a+1.5,12.492,0,.173,.073,0x3f4546)
      for(const v of [-1,0,1])run(a+.02,a+1.48,12.45,v*.052,.018,.023,0x9ca09c)
    }
  }else{
    run(0,len,12.43,-w*.44,.098,.111,0x8e433c)
    for(const d of [-1,1]){
      run(0,len,12.265,w*.43*d,.047,.041,0x51504b)
      run(0,len,12.197,w*.43*d,.035,.034,0xa49f98)
      for(let j=0;j<count;j+=2)run(j*stride+.1,j*stride+.134,12.29,w*.43*d,.083,.26,metal)
    }
  }
}

function entrance({hardware,trim},[name,x,u,z,v,top]){
  const w=v-z,m=(z+v)/2,tread=(u-x-.82)/22,rise=(top-floorY)/22
  const side=name==='A2',open=name==='B2'
  const left=x+11*tread,right=left+.82,half=(top+floorY)/2
  const nosing=0x454749
  for(let i=0;i<22;i++){
    const a=x+tread*i+(i>=11?.82:0),h=floorY+(i+1)*rise
    hardware.box(a+tread*.5,h-.106,m,tread+.001,.212,w,0xb4b0aa)
    trim.box(a+.044,h+.002,m,.085,.007,w-.07,nosing)
    for(const t of [.021,.051])trim.box(a+t,h+.007,m,.009,.004,w-.085,metal)
  }
  hardware.box((left+right)/2,half-.11,m,.822,.22,w,0xc2bcb4)
  hardware.box(u+.17,top-.118,m,.36,.234,w,0xb1aaa1)
  const rails=side?[z+.12,v-.12]:[z+.12,m,v-.12]
  for(const mid of rails){
    for(const [a,b,h,j] of [[x,left,floorY,half],[left,right,half,half],[right,u,half,top]]){
      const first=mid===m?hardware:trim
      first.beam([a,h+.949,mid],[b,j+.949,mid],.065,.069,metal)
      if(mid===m)first.beam([a,h+.46,mid],[b,j+.46,mid],.032,.048,metal)
      const n=Math.max(1,Math.ceil((b-a)/1.15))
      for(let k=0;k<n;k++){
        const p=a+(b-a)*(k+.24)/n,y=h+(j-h)*(k+.24)/n
        if(mid===m)first.box(p,y+.478,mid,.055,.95,.055,rim)
        else trim.beam([p,y+.924,mid],[p,y+.86,mid<m?z:v],.043,.044,metal)
      }
    }
  }
  for(const dir of [-1,1]){
    const mid=m+dir*(w*.5+.06)
    const cap=top+(side?.16:open?.12:1.27)
    hardware.box((x+u)/2,(9.61+cap)/2,mid,u-x+.15,cap-9.61,.12,ivory)
    hardware.box((x+u)/2,top+1.08,mid,u-x+.19,.059,.14,metal)
    if(!side&&!open){
      hardware.box((x+u)/2,top+1.036,mid,u-x+.11,.098,.21,0x515758)
      hardware.box((x+u)/2,top+2.338,mid,u-x+.11,.698,.089,ivory)
    }
    if(side){
      hardware.box((x+u)/2,top+.6,mid,u-x+.08,.83,.069,0x92acb0)
      for(let i=0;i<=7;i++)trim.box(x+(u-x)*i/7,top+.6,mid,.063,.96,.109,rim)
    }
    if(open){
      for(let i=0;i<=57;i++)trim.box(x+(u-x)*i/57,top+.57,mid,.044,1.014,.05,metal)
      hardware.box((x+u)/2,top+.56,mid,u-x+.07,.059,.082,metal)
    }
    if(!open)for(let i=0;i<4;i++)hardware.box(x+(u-x)*i/3,top+1.35,mid,.13,2.73,.13,0xcdcfc9)
    for(const [a,b,h,j] of [[x,left,floorY,half],[left,right,half,half],[right,u,half,top]]){
      const q=mid-dir*.061
      trim.beam([a,h+.128,q],[b,j+.128,q],.024,.169,0x504f48)
    }
  }
  const head=name==='A3'?top+1.23:top+.16
  hardware.box(x-.051,(head+12.41)/2,m,.101,head-12.41,w+.032,ivory)
  hardware.box(x-.095,top+1.075,m,.081,.072,w+.18,metal)
  for(let i=0;i<=Math.ceil(w*7);i++)trim.box(x-.08,top+.58,z+w*i/Math.ceil(w*7),.049,1.03,.04,metal)
  if(!open){
    hardware.box((u+x)/2,top+2.77,m,u-x+.82,.225,w+.63,0xdcd9cc)
    if(!side){
      const arc=(t,y)=>[u+.4+1.95*Math.sin(t),top+y,m+Math.cos(t)*(w+.63)/2]
      for(let i=0;i<30;i++){
        const a=i*Math.PI/30,b=(i+1)*Math.PI/30
        hardware.quad(arc(a,2.66),arc(b,2.66),arc(b,3.031),arc(a,3.031),0xdad8d1)
        for(const y of [2.66,3.031])hardware.quad([u+.4,top+y,m],arc(a,y),arc((a+b)*.5,y),arc(b,y),0xd8d4c8)
      }
    }
    for(let i=0;i<9;i++)trim.box(x+(u-x)*i/8,top+2.58,m,.129,.174,w+.53,metal)
    for(const d of [-.36,.36])trim.box((u+x)/2,top+2.49,m+d*w,u-x+.04,.045,.105,light)
  }
}

function trainBranch(batches){
  const {hardware,trim,floor}=batches
  for(const dir of [1,-1]){
    const v=dir===1?89.63:147.01
    const z=t=>v+t*dir
    const x0=165.73,x1=170.51,x2=174.79
    floor.box((x0+x1)/2,9.68,z(-11.65),x1-x0,.24,16.3,0xb6ae99)
    floor.box((x1+x2)/2,9.68,z(-9.9),x2-x1,.24,19.8,0xb6ae99)
    hardware.box((x0+x2)/2,12.54,z(-9.9),x2-x0,.12,19.8,0xddddcf)
    for(let i=0;i<7;i++)for(const x of [168,172.3])trim.box(x,12.455,z(-.9-i*2.96),1.45,.048,.42,light)
    for(const t of [-19.8,-3.5])hardware.box(168.12,11.17,z(t),x1-x0,2.74,.128,ivory)
    hardware.box(172.65,11.17,z(-19.8),x2-x1,2.74,.128,ivory)
    hardware.box(170.54,11.17,z(-1.75),.1,2.74,3.5,ivory)
    hardware.box(174.78,11.17,z(-9.9),.1,2.74,19.8,ivory)
    const m=z(-9.91)
    for(const x of [170.56,174.718]){
      const l=x<171?3.5:19.78
      trim.box(x,9.901,z(-l/2),.078,.2,l,0x4e5053)
      trim.box(x,12.31,z(-l/2),.076,.164,l,0x883a3c)
    }
    trim.box(172.567,12.446,m,.139,.09,19.69,0x656660)
    trim.box(172.567,9.81,z(-4.264),.23,.01,8.32,0x4c4542)
    trim.box(169.035,9.81,z(-8.381),6.945,.01,.235,0x4c4542)
    for(let i=0;i<8;i++)trim.box(174.705,11.092,z(-1.2-i*2.441),.036,2.58,.021,0xaaa899)
    escalators(batches,z)
  }
  upperHall(batches)
}

function escalators({hardware,trim},z){
  const hi=13.8,begin=4.2,span=8.1,run=16.56,pitch=span/22
  const plate=(a,b,y,color)=>hardware.box(172.58,y-.093,z((a+b)/2),4.18,.186,b-a,color)
  plate(0,begin,9.8,0x9e9e95)
  plate(begin+span,run,hi,0xa1a098)
  hardware.box(172.58,16.91,z(10.38),4.228,.19,12.4,0xcccac3)
  hardware.box(172.58,14.65,z(begin),4.228,4.43,.141,ivory)
  hardware.box(172.58,12.525,z(begin/2),4.228,.197,begin,ivory)
  trim.box(172.582,12.542,z(4.07),4.144,.163,.147,0x343a3a)
  trim.box(172.582,12.438,z(4.05),4.144,.051,.112,0x8c3434)
  for(const a of [1.1,3.112])trim.box(172.58,12.384,z(a),2.343,.065,.256,light)
  for(const x of [170.584,174.674]){
    for(const k of [.31,1.26]){
      for(const [a,b,y,h] of [[0,begin,9.8,9.8],[begin,begin+span,9.8,hi],[begin+span,run,hi,hi]])
        trim.beam([x,y+k,z(a)],[x,h+k,z(b)],.052,k<1?.518:.088,k<1?0x616464:0xb1acab)
    }
    trim.box(x,16.16,z(10.37),.107,.297,12.19,0x88283a)
  }
  for(const x of [170.518,174.754]){
    hardware.box(x,13.256,z(run*.5),.108,7.248,run,ivory)
    for(let j=0;j<4;j++)trim.box(x,16.654,z(5.9+j*2.74),.52,.213,1.85,light)
  }
  for(const x of [171.55,173.47]){
    for(let i=0;i<22;i++){
      const y=9.8+4*(i+1)/22,q=begin+pitch*i
      hardware.box(x,y-.102,z(q+pitch*.5),1.962,.204,pitch+.002,0x575958)
      trim.box(x,y+.003,z(q+.029),1.287,.006,.043,0xd5ba48)
      for(const d of [-1,1])trim.box(x+d*.604,y+.003,z(q+.19),.038,.006,pitch-.045,0xe1ca61)
    }
    for(const [q,h] of [[3.21,9.8],[13.29,hi]]){
      for(let i=-14;i<=14;i++)trim.box(x+i*.042,h+.006,z(q),.012,.007,1.864,0x51585d)
      for(const j of [-.94,0,.94])trim.box(x,h+.008,z(q+j),1.232,.006,.021,0x5a5f62)
    }
    for(const d of [-1,1]){
      const u=x+d*.697
      for(const [a,b,y,h] of [[2.31,begin,9.8,9.8],[begin,begin+span,9.8,hi],[begin+span,14.23,hi,hi]]){
        const band=(e,w,t,color,batch=hardware)=>batch.beam([u,y+e,z(a)],[u,h+e,z(b)],w,t,color)
        band(.199,.296,.451,metal)
        band(.639,.117,.68,0x84969b)
        band(1.029,.162,.096,0x222325)
        band(.373,.313,.026,0xe8d5a3,trim)
      }
      for(const [a,y,r] of [[2.31,9.8,-1],[14.23,hi,1]]){
        const point=(t,k,v)=>[u+v,y+.715+Math.cos(t)*k,z(a+r*Math.sin(t)*k)]
        for(let i=0;i<10;i++){
          const t=i*Math.PI/10,b=(i+1)*Math.PI/10
          trim.quad(point(t,.357,-.081),point(b,.357,-.081),point(b,.357,.081),point(t,.357,.081),0x272928)
          for(const q of [-.08,.08])trim.quad(point(t,.357,q),point(b,.357,q),point(b,.287,q),point(t,.287,q),0x222325)
        }
      }
    }
  }
}

function upperHall({hardware,trim,floor}){
  const l=170.505,r=182.31,a=106.19,b=130.45
  floor.quad([l,13.8,a],[r,13.8,a],[r,13.8,b],[l,13.8,b],0xc7c1b4)
  hardware.box(176.405,18.07,118.305,r-l,.176,b-a,0xc3bdb4)
  hardware.box(l,15.85,118.305,.118,4.23,b-a,0x8a9896)
  hardware.box(r,15.85,118.305,.158,4.23,b-a,0xc8c3b4)
  for(const [v,d] of [[a,1],[b,-1]]){
    hardware.box(178.475,15.87,v,7.668,4.241,.117,ivory)
    hardware.box(172.594,17.377,v,4.23,1.188,.136,ivory)
    for(const x of [175.126,181.34])hardware.box(x,15.868,v+1.92*d,.48,4.231,.45,0xb6b9b4)
    for(const x of [177.541,179.85]){
      hardware.box(x,15.244,v+.087*d,2.285,2.9,.203,0x708687)
      for(const q of [-1,0,1])trim.box(x+q*1.126,15.244,v+.211*d,.05,2.9,.067,metal)
      for(const y of [13.934,14.959,16.541])trim.box(x,y,v+.211*d,2.292,.089,.067,metal)
    }
  }
  for(let i=0;i<10;i++){
    const z=a+.93+2.48*i
    trim.box(176.405,17.814,z,11.636,.3,.164,0x555e63)
    trim.box(170.618,15.95,z,.089,4.13,.118,0x444a50)
    for(const y of [13.932,14.87,16.216,17.763])trim.box(170.624,y,z,.076,.08,2.462,0x42474b)
    for(const x of [172.68,176.48,180.28])trim.box(x,17.607,z,.274,.065,1.87,light)
  }
  for(let i=0;i<9;i++){
    const z=108.85+2.36*i
    hardware.box(182.13,16.658,z,.293,1.127,2.36,0x862d36)
    trim.shaft([181.865,16.684,z],[181.975,16.684,z],.154,0x4b5254,16)
    trim.box(181.965,16.684,z,.03,.234,.253,0x24282a)
  }
  for(const z of [108.82,110.18,111.54,112.90,123.62,124.98,126.34,127.70]){
    hardware.box(181.967,14.817,z,.523,2.054,1.159,0xe3dfd6)
    hardware.box(181.615,14.707,z,.239,1.814,.697,0x27333b)
    trim.box(181.482,15.072,z,.043,.287,.455,0x496787)
    trim.box(181.482,14.78,z,.038,.156,.265,0xa7beba)
    trim.box(181.46,14.389,z,.069,.105,.48,0x827759)
    trim.box(181.453,14.368,z,.123,.033,.42,0x343738)
    trim.box(181.447,14.811,z+.197,.116,.093,.136,0xf2bb39)
    for(let i=0;i<3;i++)trim.box(181.444,15.145-i*.067,z-.021,.042,.031,.306,0xbddbd2)
    for(let i=0;i<4;i++)trim.box(181.451,14.765,z-.283+i*.051,.071,.027,.039,0xb6c3bf)
  }
  hardware.box(182.075,15.02,118.307,.311,2.43,7.136,0xcbc8bb)
  for(const z of [109.36,127.23])trim.box(175.47,13.812,z,6.23,.012,.257,0x343738)
  trim.box(172.47,13.812,118.285,.257,.012,22.64,0x343738)
}

function joinBridges({floor,walls,trim,hardware}){
  floor.quad([157.16,9.86,54.12],[158.5,9.8,54.12],[158.5,9.8,59.06],[157.16,9.86,59.06],0xa9a399)
  for(const z of [54.12,59.06]){
    hardware.box(157.84,10.279,z,1.38,.91,.094,0x938983)
    hardware.box(157.84,10.934,z,1.38,.065,.093,metal)
    for(let i=0;i<=10;i++)trim.box(157.22+.121*i,10.45,z-.005,.032,.95,.04,metal)
    for(const y of [11.045,11.721,12.007])trim.box(157.84,y,z,1.378,.035,.049,metal)
  }
  hardware.box(157.86,12.24,56.59,1.49,.24,5.02,0xaca7a2)
  trim.box(158.53,9.818,56.59,.12,.031,4.92,0x343939)
  for(const z of [54.23,58.95])for(const x of [157.28,158.37])trim.box(x,10.99,z,.083,2.29,.082,metal)
  hardware.box(158.47,12.31,56.59,.18,.46,5.02,ivory)
  for(const z of [54.17,59.01])hardware.box(157.287,10.99,z,.183,2.342,.178,0x9a9590)
  for(const z of [54.49,58.71])trim.beam([157.17,9.865,z],[158.48,9.818,z],.064,.004,0xe0b52c)
  trim.box(157.29,12.059,56.59,.061,.045,4.81,0x90382e)
  const pts=[[309.5,-8.11,9.8],fromWorld(start),fromWorld(hub)]
  const widths=[3.33,2.78,2.775]
  const dir=pts.slice(1).map(([x,z],i)=>new T.Vector2(x-pts[i][0],z-pts[i][1]).normalize())
  const lateral=pts.map((p,i)=>{
    const u=dir[i-1]||dir[i],v=dir[i]||u
    const d=u.clone().add(v).divideScalar(1+u.dot(v))
    return [-d.y,d.x]
  })
  lateral[0]=[0,1]
  hardware.box(309.51,12.36,-8.11,.085,.50,6.76,0x7b807a)
  for(let i=0;i<2;i++){
    const [x,z,y]=pts[i],[u,v,h]=pts[i+1]
    function at(t,d,b){
      const a=widths[i],c=widths[i+1],A=lateral[i],C=lateral[i+1]
      return [x+(u-x)*t+d*((1-t)*a*A[0]+t*c*C[0]),y+(h-y)*t+b,z+(v-z)*t+d*((1-t)*a*A[1]+t*c*C[1])]
    }
    const plate=(e,d,t,mat,color)=>mat.quad(at(0,e,t),at(1,e,t),at(1,d,t),at(0,d,t),color)
    plate(-1,1,0,floor,0xa89f90)
    plate(-1,1,-.43,hardware,0xa6a39e)
    plate(-1,1,2.32,hardware,0xcac7bd)
    plate(-1,1,2.75,hardware,0xb4c5bd)
    for(const d of [-1,1]){
      for(const [a,b] of [[-.43,0],[2.32,2.75]])hardware.quad(at(0,d,a),at(1,d,a),at(1,d,b),at(0,d,b),0xa3ada7)
      if(i===0){
        walls.quad(at(0,d,0),at(1,d,0),at(1,d,2.32),at(0,d,2.32),0xdbd8cf)
        for(const j of [.112,1.02,2.17])trim.beam(at(0,d*.98,j),at(1,d*.98,j),.094,j===1.02?.06:.165,metal)
      }else{
        for(const j of [.11,.48,.82,1.13])hardware.beam(at(0,d*.938,j),at(1,d*.938,j),.078,j===.11?.21:.061,metal)
        for(let j=0;j<9;j++){
          const [a,b,c]=at(j/9,d*.938,1.17)
          hardware.box(a,b,c,.115,2.36,.115,rim)
        }
      }
      for(let j=0;j<7;j++)trim.beam(at((j+.1)/7,d*.46,2.28),at((j+.67)/7,d*.46,2.28),.125,.061,light)
    }
    for(let k=0;k<6;k++)plate(.011*k-.026,.011*k-.019,.012,trim,i?0xddba45:0x433e35)
  }
}

function guidance({trim}){
  function strip(x,z,u,v){
    const w=Math.hypot(x-u,z-v),dx=(u-x)/w,dz=(v-z)/w
    const line=(t,h,q,color)=>trim.beam([x+t*dz,h,z-t*dx],[u+t*dz,h,v-t*dx],q,.007,color)
    line(0,9.805,.298,0x363431)
    for(let i=-2;i<=2;i++)line(i*.053,9.812,.026,0x514d46)
  }
  for(const pair of [[160.81,14.62,160.81,210.49],[158.54,56.6,160.81,56.6],[160.81,14.62,171.23,14.62],
    [171.23,14.62,171.23,-17.43],[171.23,-17.43,175.09,-17.43],[171.23,14.62,185.06,14.62],
    [174.16,14.62,174.16,16.84],[174.16,16.84,175.20,16.84],[185.06,14.62,249.12,14.62],
    [249.12,38.66,249.12,-8.98],[249.12,38.66,252.91,38.66],[209.46,38.66,249.12,38.66],
    [249.12,-8.98,305.3,-8.98],[305.3,-8.98,305.3,-8.11],[305.3,-8.11,309.51,-8.11],[160.81,75.7,174.21,75.7],[160.81,156,173,156]])strip(...pair)
  for(const [x,z] of [[160.81,14.62],[160.81,56.6],[171.23,14.62],[174.16,14.62],[249.12,14.62],[249.12,-8.98],[249.12,38.66],[171.23,-17.43]]){
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)trim.box(x+.055*i,9.82,z+.055*j,.032,.008,.032,0x69635c)
  }
}

export function concourse(scene,campus){
  const podium=campus.getObjectByName('Station podium')
  if(!podium)return
  campus.getObjectByName('B367411835001063A0')?.removeFromParent()
  cutSlab(podium)
  const root=new T.Group(),detail=new T.Group()
  root.rotation.y=detail.rotation.y=-angle
  campus.add(root);scene.add(detail)
  const floor=batch(),walls=batch(),trim=batch(true),hardware=batch()
  const batches={floor,walls,hardware,trim}
  interior(batches)
  trainBranch(batches)
  for(const f of flights)entrance(batches,f)
  joinBridges(batches)
  guidance(batches)
  for(const row of [[162.11,12.81,162.11,210.48,7.14],[165.73,14.83,246.41,14.83,3.16,true],[170.63,-20.13,170.63,12.7,5.21],
    [250.19,-11.38,250.19,44.3,7.34],[254.04,-8.27,309.4,-8.27,5.86,true],[206.92,38.26,246.4,38.26,4]])lights(batches,...row)
  stationPanels(detail,hardware,trim)
  floor.mount(root,'ceramic floor','floor')
  walls.mount(root,'terrazzo walls','wall')
  hardware.mount(root,'deck and stairs')
  trim.mount(detail,'luminaires and services')
}
