import * as T from 'three'

const angle=Math.PI*.03,c=Math.cos(angle),s=Math.sin(angle)
const hub=[354.5*c-.8*s,-354.5*s-.8*c,11.64]
const bend=hub[0]+(hub[1]+9)*(.52*c-.854*s)/(.854*c+.52*s)
const path=[[178.4,42.73,9.86],[178.4,16,9.86],[264,16,9.86],[264,-9,9.86],[bend,-9,10.48],hub]
export const subwayRoute=[[178.4,54,9.86],...path].map(([u,v,h])=>[u*c-v*s,h,u*s+v*c])
const flights=[[192,19,1,13.6],[255,19,1,13.79],[178.4,13,-1,13.6]]

function cutSlab(mesh){
  const g=mesh.geometry
  const pos=g.attributes.position,ix=g.index.array
  const v=new T.Vector3(),out=[],points=[]
  for(let i=0;i<pos.count;i++){
    v.fromBufferAttribute(pos,i)
    points.push([c*v.x+s*v.z,-s*v.x+c*v.z,v.y])
  }
  const boxes=flights.map(([x,z,d])=>[x-1.88,x+1.88,Math.min(z,z+10*d),Math.max(z,z+10*d),9.8,14.4])
  boxes.push([346.5,357,-39,-29,9,14.21])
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

function batch(){
  const xyz=[],rgb=[],uv=[],indices=[],tone=new T.Color()
  function quad(a,b,c,d,color,w=1,h=1){
    const k=xyz.length/3
    for(const v of [a,b,c,d]){
      xyz.push(...v)
      tone.set(color)
      rgb.push(tone.r,tone.g,tone.b)
    }
    uv.push(0,0,w,0,w,h,0,h)
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  function beam(a,b,width,height,color){
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz)
    const x=-dz/len*width/2,z=dx/len*width/2
    const row=(p,t)=>[p[0]+t*x,p[1]-height/2,p[2]+t*z]
    const q=[row(a,-1),row(a,1),row(b,1),row(b,-1)]
    const top=q.map(([u,y,v])=>[u,y+height,v])
    quad(...top,color,len,width)
    quad(...q,color,len,width)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      quad(q[i],q[j],top[j],top[i],color,i%2?len:width,height)
    }
  }
  function mount(group,name,finish){
    const g=new T.BufferGeometry()
    for(const [k,arr,size] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(arr,size))
    g.setIndex(indices)
    g.computeVertexNormals()
    const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
    material.name='U1 '+name
    if(finish){
      material.customProgramCacheKey=()=>name
      material.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec2 st; varying vec3 loc;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n st=uv;loc=position;')
        shader.fragmentShader='varying vec2 st; varying vec3 loc;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec2 grid=${finish==='floor'?'loc.xz':'st'}/${finish==='floor'?'vec2(.6)':'vec2(.20,.10)'};
          vec2 aa=max(fwidth(grid),vec2(.0001));
          vec2 m=abs(fract(grid+.5)-.5);
          vec2 line=(1.-smoothstep(vec2(.0),aa+.009,m))*min(vec2(1.),.02/aa);
          float grain=fract(52.982*fract(dot(floor(st*335.),vec2(.06711,.005837))));
          float tint=fract(49.33*fract(dot(floor(grid),vec2(.02711,.085837))));
          float pool=cos(st.x*1.571);
          diffuseColor.rgb*=(.945+.095*tint+.117*pool+.154*(grain-.5))*(1.-.37*max(line.x,line.y));
          ${finish==='floor'?`
          float edge=smoothstep(0.,.72,min(st.y,6.-st.y));
          float shine=pow(max(0.,cos((st.y-1.5)*2.094)),18.);
          diffuseColor.rgb*=.62+.38*edge;
          diffuseColor.rgb+=vec3(.17,.157,.142)*shine*(.6+.4*pool);`:`
          diffuseColor.rgb*=.65+.35*smoothstep(0.,.48,st.y);
          diffuseColor.rgb*=1.-.38*smoothstep(2.18,3.04,st.y);
          diffuseColor.rgb*=.79+.23*smoothstep(.4,2.37,st.y);`}
        `)
      }
    }else{
      material.customProgramCacheKey=()=>'u1-metal'
      material.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 loc;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nloc=position;')
        shader.fragmentShader='varying vec3 loc;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          vec3 n=normalize(cross(dFdx(loc),dFdy(loc)));
          float light=.67+.23*abs(n.y)+.08*abs(n.x)+.08*n.y;
          float spot=.957+.043*cos(loc.x*1.55)*cos(loc.z*1.55);
          diffuseColor.rgb*=mix(light*spot,1.25,smoothstep(.91,.98,diffuseColor.g));
        `)
      }
    }
    const m=new T.Mesh(g,material)
    m.name='U1 / '+name
    group.add(m)
  }
  return {quad,beam,mount}
}

function directions(parent,at,angle,exit,cn,en,arrow,width=3.4){
  if(typeof document==='undefined')return
  const canvas=document.createElement('canvas')
  canvas.width=1536;canvas.height=256
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#122534';ctx.fillRect(0,0,1536,256)
  ctx.fillStyle='#008850';ctx.fillRect(10,10,200,236)
  ctx.fillStyle='#fff';ctx.font='bold 78px sans-serif'
  ctx.fillText('出口',31,111);ctx.font='bold 65px sans-serif';ctx.fillText('EXIT',34,205)
  ctx.fillStyle='#245774';ctx.fillRect(220,10,244,236)
  ctx.font='bold 131px Arial';ctx.textAlign='center';ctx.fillStyle='white';ctx.fillText(exit,342,174,220)
  ctx.textAlign='left';ctx.font='600 93px "PingFang HK",sans-serif';ctx.fillText(cn,503,113,775)
  ctx.font='500 66px Arial';ctx.fillText(en,505,211,770)
  ctx.translate(1410,127);ctx.rotate(arrow*Math.PI*.5)
  ctx.lineWidth=25;ctx.strokeStyle='white'
  ctx.beginPath();ctx.moveTo(0,82);ctx.lineTo(0,-71);ctx.moveTo(-72,-6);ctx.lineTo(0,-78);ctx.lineTo(72,-6);ctx.stroke()
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  const panel=new T.Mesh(new T.PlaneGeometry(width,width/6),new T.MeshBasicMaterial({map:texture}))
  panel.name='U1 / '+exit+' · '+en
  panel.position.set(...at);panel.rotation.y=angle
  parent.add(panel)
}

export function concourse(scene,campus){
  const podium=campus.getObjectByName('Station podium')
  if(!podium)return
  cutSlab(podium)
  const root=new T.Group(),detail=new T.Group()
  root.rotation.y=detail.rotation.y=-angle
  campus.add(root);scene.add(detail)
  const floor=batch(),walls=batch(),trim=batch(),tactile=batch(),hardware=batch(),ceiling=batch()
  const silver=0xacb5b9,ink=0x223341,yellow=0xe2b03b
  const directionsOf=path.slice(1).map(([x,z],i)=>new T.Vector2(x-path[i][0],z-path[i][1]).normalize())
  const joints=path.map((p,i)=>{
    const u=directionsOf[i-1]||directionsOf[i],v=directionsOf[i]||u
    const t=u.clone().add(v).divideScalar(1+u.dot(v))
    return [-t.y,t.x]
  })
  const covers=[12.99,13.01,13.04,13.04,13.32,14.16]
  for(let i=0;i<path.length-1;i++){
    const [x,z,y]=path[i],[x2,z2,y2]=path[i+1],length=Math.hypot(x2-x,z2-z)
    const [a,b]=joints[i],[d,e]=joints[i+1]
    const unit=directionsOf[i]
    const at=(t,w,h=0,top=false)=>[x+w*a+(x2-x+w*(d-a))*t,(top?covers[i]+(covers[i+1]-covers[i])*t:y+(y2-y)*t)+h,z+w*b+(z2-z+w*(e-b))*t]
    const strip=(target,r,q,h,color,top=false)=>target.quad(at(0,r,h,top),at(1,r,h,top),at(1,q,h,top),at(0,q,h,top),color,length,q-r)
    strip(floor,-3,3,0,0xb4b1a9)
    strip(ceiling,-3,3,0,0x565854,true)
    for(let k=0;k<6;k++)strip(tactile,-.18+.063*k,-.146+.063*k,.009,yellow)
    for(const w of [-1,1]){
      const span=i===1&&w===1?[[0,192-1.88],[192+1.88,255-1.88],[255+1.88,Infinity]]:i===1?[[0,176.52],[180.28,Infinity]]:[[0,Infinity]]
      const front=at(0,3*w)[0],back=at(1,3*w)[0]
      for(const [left,right] of span){
        const u=left===0?0:(left-front)/(back-front),v=right===Infinity?1:(right-front)/(back-front)
        const L=length*(v-u)
        walls.quad(at(u,3*w),at(v,3*w),at(v,3*w,0,true),at(u,3*w,0,true),0xe2ded2,L,3)
        for(const [h,k,color] of [[.105,.21,0x4d5657],[.244,.028,silver],[1.16,.024,0x99a6a9],[2.15,.105,0x306877],[2.24,.044,0x81aaa9]]){
          trim.beam(at(u,2.988*w,h),at(v,2.988*w,h),.02,k,color)
        }
        for(let j=1;j<L/5;j++){
          const t=u+j*5/length
          trim.beam(at(t,2.957*w,1.25),at(t+.095/length,2.957*w,1.25),.08,2.48,silver)
        }
      }
      for(const r of [2.69,2.82,2.93])trim.beam(at(0,r*w,-.08,true),at(1,r*w,-.08,true),.066,.11,0x414747)
      for(let j=0;j<Math.floor(length/2);j++){
        const u=(j+.12)/Math.floor(length/2),v=(j+.88)/Math.floor(length/2)
        trim.beam(at(u,1.42*w,-.064,true),at(v,1.42*w,-.064,true),.38,.12,0xced2ca)
        for(const a of [-.082,.082])trim.beam(at(u,1.42*w+a,-.132,true),at(v,1.42*w+a,-.132,true),.111,.024,0xfffef0)
      }
    }
    for(let j=0;j<length/.15;j++){
      const t=j*.15/length
      trim.beam(at(t,-2.62,-.023,true),at(t,2.62,-.023,true),.067,.064,0xcaccbd)
    }
    if(i<4)for(let k=-4;k<=4;k++)for(let j=-4;j<=4;j++){
      const p=at(1,k*.08,.014)
      p[0]+=unit.x*j*.08;p[2]+=unit.y*j*.08
      tactile.beam([p[0]-.023,p[1],p[2]],[p[0]+.023,p[1],p[2]],.045,.012,yellow)
    }
  }
  for(const [x,z,d,y] of flights){
    const rise=(y-9.86)/22
    for(let i=0;i<22;i++){
      const step=z+d*(.92+(i+.5)*.322+(i>=11?1.41:0)),high=9.86+(i+1)*rise
      hardware.beam([x-1.89,high-.121,step],[x+1.89,high-.121,step],.323,.242,0xa8a8a3)
      trim.beam([x-1.84,high+.002,step-d*.13],[x+1.84,high+.002,step-d*.13],.04,.005,i===0||i===11||i===21?yellow:0x545855)
    }
    for(const [dist,len,h] of [[.44,1,9.86],[5.167,1.445,(y+9.86)*.5],[9.82,.96,y]]){
      hardware.beam([x-1.9,h-.12,z+d*dist],[x+1.9,h-.12,z+d*dist],len,.24,0xbbb9b1)
    }
    for(const sign of [-1,1]){
      const side=x+sign*1.92
      hardware.beam([side,12.38,z],[side,12.38,z+d*10.21],.134,5.1,0xb9b9b0)
      hardware.beam([side,14.95,z],[side,14.95,z+d*10.21],.146,.06,silver)
      for(const [a,b,h1,h2] of [[0,.92,9.86,9.86],[.92,4.462,9.86,9.86+rise*11],[4.462,5.872,9.86+rise*11,9.86+rise*11],[5.872,9.414,9.86+rise*11,y],[9.414,10.24,y,y]]){
        const rail=side-sign*.185
        trim.beam([rail,h1+.95,z+d*a],[rail,h2+.95,z+d*b],.063,.062,0xe6e6e4)
        for(const t of [0,.5])trim.beam([rail,h1+.889+(h2-h1)*t,z+d*(a+(b-a)*t)],[side,h1+.889+(h2-h1)*t,z+d*(a+(b-a)*t)],.04,.04,ink)
      }
    }
    hardware.beam([x-1.88,14.22,z],[x+1.88,14.22,z],.15,1.32,0xb1babd)
    hardware.beam([x-2.14,17.02,z+d*5.1],[x+2.14,17.02,z+d*5.1],10.73,.21,0xbfc3ba)
    for(const side of [-1,1])for(const t of [.23,5.14,9.95]){
      const u=x+side*1.91
      hardware.beam([u-.08,15.89,z+d*t],[u+.08,15.89,z+d*t],.16,2.13,0x63767c)
    }
    for(let j=0;j<26;j++)trim.beam([x-2,16.84,z+d*j*.4],[x+2,16.84,z+d*j*.4],.061,.094,0x465558)
  }
  function sign(x,z,y,dir,exit,cn,en,arrow,width=3.4){
    const nx=Math.sin(dir),nz=Math.cos(dir),h=width/6
    hardware.beam([x-nz*width*.504,y,z+nx*width*.504],[x+nz*width*.504,y,z-nx*width*.504],.104,h+.03,ink)
    for(const side of [-1,1]){
      const u=x+nz*width*.36*side,v=z-nx*width*.36*side
      trim.beam([u-.018,y+h/2+.135,v],[u+.018,y+h/2+.135,v],.036,.285,silver)
    }
    directions(detail,[x+nx*.057,y,z+nz*.057],dir,exit,cn,en,arrow,width)
    if(exit==='A1'||exit==='B1'){
      const bay=exit==='A1'
      const back=bay?0:(z===16&&x<201?-1:x===264?1:0)
      directions(detail,[x-nx*.057,y,z-nz*.057],dir+Math.PI,bay?'B1':'A1',bay?'紅磡灣':'香港理工大學',bay?'Hung Hom Bay':'PolyU',back,width)
    }
  }
  const west=-Math.PI/2,east=-west
  sign(175.7,54,12.48,west,'B1','紅磡灣','Hung Hom Bay',-1,3.12)
  sign(178.4,41,12.42,0,'B1','紅磡灣','Hung Hom Bay',0)
  sign(178.4,21,12.42,0,'B1','紅磡灣','Hung Hom Bay',1)
  sign(192,18.89,12.45,Math.PI,'A2','車站大堂','Station concourse',0,2.96)
  sign(178.4,13.13,12.45,0,'A3','巴士總站','Bus terminus',0,2.96)
  sign(255,18.89,12.45,Math.PI,'B2','車站大堂','Station concourse',0,2.96)
  sign(199,16,12.44,west,'B1','紅磡灣','Hung Hom Bay',0)
  sign(204,16,12.44,east,'A1','香港理工大學','PolyU',0)
  sign(259,16,12.44,west,'B1','紅磡灣','Hung Hom Bay',-1)
  sign(189,16,12.44,east,'A1','香港理工大學','PolyU',-1)
  sign(264,4,12.44,0,'B1','紅磡灣','Hung Hom Bay',1)
  sign(316,-9,12.8,east,'A1','香港理工大學','PolyU',0)
  sign(290,-9,12.61,west,'B1','理大紅磡灣校園','PolyU Hung Hom Bay',0,3.24)
  sign(328,-9,12.83,west,'B1','紅磡灣','Hung Hom Bay',0,2.86)
  sign(280,-9,12.51,east,'A1','香港理工大學','PolyU',-1)
  for(const x of [208,225,242,285,302,319]){
    const z=x<260?16:-9
    const h=x<260?9.86:9.86+(x-264)*.62/(bend-264)
    for(const dir of [-1,1]){
      const face=z+2.89*dir
      hardware.beam([x-1.65,h+1.47,face],[x+1.65,h+1.47,face],.137,1.52,0x546064)
      const w=face-.078*dir
      trim.beam([x-1.59,h+1.47,w],[x+1.59,h+1.47,w],.036,1.402,0xeae5d8)
      const v=w-.021*dir
      const palette=(x<260)===(dir>0)?[0x295067,0x64969b,0xbb5751]:[0xaa3a3d,0xd58453,0x395c6c]
      const base=h+1.06
      for(let j=0;j<34;j++){
        const u=x-1.50+j*.089
        const r=Math.sin(j*4.817+x*dir)*.5+.5
        const height=.09+(.20+.65*r)*Math.pow(Math.sin(j*.115+x),2)
        trim.beam([u,base+height/2,v],[u+.09,base+height/2,v],.006,height,palette[j%2])
        if(height>.52)trim.beam([u+.033,base+height+.05,v],[u+.043,base+height+.05,v],.006,.11,palette[0])
        if(j%3)trim.beam([u,base-.07-r*.058,v],[u+.091,base-.07-r*.058,v],.006,.021,palette[1])
      }
      const sun=x+dir*.69
      for(let k=0;k<36;k++){
        const y=(k-17.5)*.011
        const dx=Math.sqrt(.040-y*y)
        trim.beam([sun-dx,h+1.913+y,v+.006*dir],[sun+dx,h+1.913+y,v+.006*dir],.002,.0114,palette[2])
      }
    }
  }
  floor.mount(root,'granite','floor')
  walls.mount(root,'glazed tile','wall')
  ceiling.mount(root,'soffit')
  hardware.mount(root,'entrances')
  trim.mount(detail,'fixtures')
  tactile.mount(detail,'tactile guides')
}
