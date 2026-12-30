import * as T from 'three'
import {maps} from './maps.js'
import {ink,gunmetal,slate,sand,bone,trim,ember,honey,jade,campusSign} from './campus-kit.js'

function court(kit,patch){
  const {x,z,w,d}=patch,cross=w>d
  const line=(u,v,len,size=.083)=>kit.plate(x+(cross?v:u),.022,z+(cross?u:v),cross?size:len,cross?len:size,'lines',sand)
  const ring=(u,v,r,n=50)=>{
    for(let i=0;i<n;i++){
      const angle=i*Math.PI*2/n
      kit.stripe(x+(cross?v:u)+r*Math.cos(angle),.023,z+(cross?u:v)+r*Math.sin(angle),2*Math.PI*r/n+.01,.094,angle+Math.PI*.5,'lines',sand)
    }
  }
  for(const side of [-1,1]){
    line(0,side*23,27)
    line(13.5*side,0,.105,46)
    line(0,side*17.5,10)
    line(0,side*16,21)
    for(const k of [-1,1]){
      line(k*5,side*20.25,.096,5.5)
      line(k*10.5,side*19.5,.096,7)
    }
    line(0,side*18.9,.39,.36)
  }
  line(0,0,27)
  ring(0,0,4.17)
  line(0,0,.35,.365)
}
function avenue(kit,layout){
  const {plate}=kit
  plate(0,-.026,0,432.7,432.7,'sidewalk',0xcdd1cc,3.5)
  for(let i=0;i<2;i++)for(const r of layout.roads){
    const mark=(off,y,pos,w,len,key,color,scale)=>plate(i?pos:r+off,y,i?r+off:pos,i?len:w,i?w:len,key,color,scale)
    mark(0,-.018+.002*i,0,10,432,'road',0xfbfaff,2.4)
    for(let j=0;j<5;j++){
      const center=(j-2)*84
      for(const s of [-1,1]){
        mark(4.85*s,-.006,center,.31,74,'pavers',0xc8cfcd,1.5)
        mark(4.47*s,.001,center,.098,74,'lines',0xffc564)
        mark(4.22*s,.001,center,.097,74,'lines',0xffc564)
        mark(2.03*s,.003,center-29*s,3.84,.273,'lines',bone)
        for(let m=0;m<12;m++)mark((m-5.5)*.684,.006,center+s*33.14,.36,3.29,'lines',sand)
        for(let k=0;k<4;k++){
          const u=center-25+k*16
          mark(4.55*s,.001,u,.38,.78,'paint',ink)
          for(let n=0;n<9;n++)mark(4.55*s,.004,u-.334+n*.083,.337,.041,'metal',slate)
        }
      }
      for(let k=-5;k<=5;k++)mark(0,.002,center+5.35*k,.128,2.75,'lines',bone)
    }
  }
}
function paving(kit,layout){
  for(const b of layout.districts){
    const {x,z,w,d,kind}=b
    const hue=kind==='arts'||kind==='academy'?0xefe0d2:kind==='lab'?0xd1e1e8:0xe5e4dc
    kit.plate(x,0,z,w,d,'pavers',hue,2.85)
    for(const sign of [-1,1]){
      kit.plate(x+sign*35.92,.002,z,.53,72.36,'path',0xb59766)
      kit.plate(x,.002,z+sign*35.9,71.25,.53,'path',0xb59766)
      kit.plate(x+sign*34.51,.003,z,.116,69.15,'path',0x636c77)
      kit.plate(x,.003,z+sign*34.51,68.94,.116,'path',0x636c77)
    }
  }
  for(const patch of layout.surfaces){
    const {x,z,w,d,kind}=patch
    if(kind==='track'){
      kit.plate(x,.006,z,w,d,'sport',0xf88462)
      for(let i=1;i<5;i++)for(const s of [-1,1]){
        const horizontal=w>d
        const offset=(Math.min(w,d)/2-i*.912)*s
        kit.plate(x+(horizontal?0:offset),.009,z+(horizontal?offset:0),horizontal?w-.64:.064,horizontal?.064:d-.64,'lines',bone)
      }
    }else if(kind==='court'){
      kit.plate(x,.015,z,w,d,'sport',0x6cd8cf)
      court(kit,patch)
    }else if(kind==='lawn'){
      kit.plate(x,.01,z,w+.58,d+.58,'sidewalk',0xc8c6bb,1.8)
      kit.plate(x,.016,z,w,d,'lawn',0xe2e2c7,2.237)
    }else if(kind==='paving'){
      kit.plate(x,.006,z,w,d,'path',0xdfdacd,3.93)
      for(let i=0;i<Math.floor(w/4);i++)kit.plate(x-(w-.46)*.5+4*i,.008,z,.078,d,'pavers',0xa3a9a3)
    }else if(kind==='water'){
      kit.plate(x,.608,z,w,d,'water',0x66d7ed)
      for(const side of [-1,1]){
        kit.plate(x+(w*.5-.2)*side,.618,z,.087,d-.34,'glow',0x59cbde)
        kit.plate(x,.618,z+(d*.5-.2)*side,w-.39,.087,'glow',0x59cbde)
      }
    }
  }
}
function seaWall(kit){
  const b={x:0,z:0,w:432,d:432}
  for(let side=0;side<4;side++){
    const f=kit.facade(b,side)
    f.beam(0,-2.42,.58,433.12,3.56,.58,'shell',0x9babaf)
    f.beam(0,1.14,.65,433.27,.23,.72,'metal',slate)
    f.beam(0,1.37,.66,433.29,.023,.73,'metal',bone)
    for(let k=0;k<48;k++){
      const u=9*(k-23.5)
      f.beam(u,.012,.021,.189,1.32,.106,'metal',gunmetal)
      f.beam(u+4.5,.385,.029,8.88,.157,.044,'metal',0x83979e)
      if(k%3===0){
        f.beam(u+4.5,.556,.023,3.36,.571,.047,'paint',gunmetal)
        const along=side<2?1:-1,dx=side%2?0:along,dz=side%2?-along:0
        const x=dx*(u+4.5)-dz*215.963,z=dz*(u+4.5)+dx*215.963
        kit.facade({x,z,w:0,d:0},(side+2)%4).sign(0,.624,.004,2.84,.419,campusSign)
      }
    }
  }
}

function mountains(group){
  let seed=310480
  function random(){seed=Math.imul(1664525,seed)+1013904223>>>0;return seed/4294967296}
  const n=440
  const g=new T.PlaneGeometry(1,1,n,12),p=g.attributes.position
  const tint=[],color=new T.Color()
  for(let v=0;v<=12;v++)for(let u=0;u<=n;u++){
    const t=u/n*Math.PI*2,h=1-v/12
    const noise=Math.cos(5*t)+Math.sin(9*t+.3)*.74+Math.cos(17*t)*.29+Math.cos(33*t)*.16
    const peak=Math.max(26,78+noise*31+Math.sin(74*t)*2.7)
    const radius=443-85*(1-h)+random()*10+14*Math.sin(21*t)*h
    const y=(peak+random()*4)*h-3.4
    p.setXYZ(v*(n+1)+u,radius*Math.cos(t),y,radius*Math.sin(t))
    color.setRGB(.064,.156,.168).multiplyScalar(.57+h*.28+random()*.326)
    tint.push(color.r,color.g,color.b)
  }
  g.computeVertexNormals()
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  const land=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  land.name='Harbor · hills'
  group.add(land)
}

function towers(group){
  const matrix=new T.Matrix4(),col=new T.Color(),mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),440)
  let seed=3941,count=0
  const next=()=>{seed=Math.imul(seed,1664525)+1013904223>>>0;return seed/4294967296}
  for(let i=0;i<142;i++){
    const angle=(i+.32*next())/142*Math.PI*2
    if(Math.sin(4*angle)<-.86)continue
    const radius=(238+Math.pow(next(),.61)*86)/Math.max(.98*Math.abs(Math.cos(angle)),.98*Math.abs(Math.sin(angle)))
    const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius
    const w=10+next()*18,d=10+next()*18,h=15+Math.pow(next(),2.7)*91
    const tint=[0x7c97a7,0xa1acb0,0xbdafa8,0x7c9a9e,0x526e83,0x879fa6][i%6]
    function place(y,u,v,t,s,shade){
      if(count>=440)return
      mesh.setMatrixAt(count,matrix.makeScale(u,t,v).setPosition(x+s,y+t*.5,z))
      mesh.setColorAt(count++,col.set(shade))
    }
    place(-2.35,w,d,h,0,tint)
    place(h-2.36,w*.72,d*.68,2+next()*7,0,0x8298a7)
    if(i%4===0)place(h-1,.63,.58,8.34,0,ink)
    if(i%2)place(-2,w*.34,d+1,h-3,w*.25,0xc3c1b8)
  }
  mesh.count=count;mesh.name='Harbor · skyline'
  mesh.material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 towerPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntowerPoint=(instanceMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader='varying vec3 towerPoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 st=vec2((towerPoint.x+towerPoint.z)*.424,towerPoint.y*.29);
      vec2 flatSize=abs(fract(st)-.5);
      vec2 px=fwidth(st);
      vec2 pane=1.-smoothstep(vec2(.33,.289)-.49*px,vec2(.33,.289)+.49*px+.0005,flatSize);
      float seed=fract(sin(dot(floor(st),vec2(41.1,54.41)))*41736.31);
      float room=pane.x*pane.y;
      vec3 tint=mix(vec3(.105,.196,.253),vec3(.224,.36,.424),seed);
      diffuseColor.rgb=mix(diffuseColor.rgb,tint,room*.82);
    `)
  }
  group.add(mesh)
}
export function campusGround(kit,group,layout){
  avenue(kit,layout)
  paving(kit,layout)
  seaWall(kit)
  kit.flush(group,'Plaza')
  const water=new T.Mesh(new T.PlaneGeometry(1400,1400),new T.MeshStandardMaterial({map:maps.glass,color:0x5098bc,roughness:.38,metalness:.15}))
  const uv=water.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*87,uv.getY(i)*87)
  water.name='Harbor · channel'
  water.rotation.x=-Math.PI*.5;water.position.y=-2.31
  group.add(water)
  mountains(group)
  towers(group)
}
