import * as T from 'three'
import {cutVolume,clearRamp} from './stair-fit.js'
import {layer} from './bridges.js'
import {walkways} from './walkways.js'
import {points,faces} from './garden-layout.js'

const length=.66013171,side=.75114987
const xPoint=(d,s,h)=>new T.Vector3(16.677+length*d+side*s,h,-152.536-side*d+length*s)
const raise=(p,h)=>p.clone().setY(p.y+h)
const mix=(a,b,t)=>a.clone().lerp(b,t)
const steel=0xa2a9aa,trim=0x525f66
function plantings(scene,maps){
  const plants=new T.BufferGeometry(),vertices=[],uv=[],indices=[],tint=[]
  let seed=59207
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const pos=index=>xPoint(...points.slice(index*3,index*3+3))
  const c=new T.Color()
  for(let i=0;i<faces.length;i+=3){
    const a=pos(faces[i]),b=pos(faces[i+1]),d=pos(faces[i+2])
    const area=new T.Triangle(a,b,d).getArea()
    for(let j=0,amount=Math.floor(rand()+area*4.2);j<amount;j++){
      const root=Math.sqrt(rand()),r=rand()
      const p=a.clone().lerp(b.clone().lerp(d,r),root)
      const distance=length*(p.x-16.677)-side*(p.z+152.536)
      const s=side*(p.x-16.677)+length*(p.z+152.536)
      const spread=Math.sin(.92*distance+s*.45)+Math.cos(1.13*s)
      if(spread<.36&&distance<42||distance>45&&s>12||p.y<18.15)continue
      const scale=(.45+.21*rand())*(distance>42?1.28:.95)
      const angle=rand()*Math.PI*2
      const tone=rand()*.3+.65
      c.setRGB(.81*tone,tone,.76*tone)
      for(let k=0;k<2;k++){
        const start=vertices.length/3
        const x=Math.cos(angle+k*1.38)*scale*.5,z=Math.sin(angle+k*1.38)*scale*.5
        for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]){
          vertices.push(p.x+x*u+z*v*.44,p.y+scale*(v*.78-.21),p.z+z*u-x*v*.44)
          uv.push((u+1)/2,v)
          const hue=v?1:.51
          tint.push(c.r*hue,c.g*hue,c.b*hue)
        }
        indices.push(start,start+1,start+2,start,start+2,start+3)
      }
    }
  }
  plants.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  plants.setAttribute('color',new T.Float32BufferAttribute(tint,3))
  plants.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  plants.setIndex(indices)
  plants.computeVertexNormals()
  const mesh=new T.Mesh(plants,new T.MeshLambertMaterial({side:T.DoubleSide,map:maps.banyan??null,alphaTest:.45,vertexColors:true}))
  mesh.name='X / roof shrubs'
  mesh.receiveShadow=true
  scene.add(mesh)
}
function garden(scene,maps){
  plantings(scene,maps)
  const xyz=[],uv=[],colors=[]
  for(let i=0;i<points.length;i+=3){
    const d=points[i],s=points[i+1],p=xPoint(d,s,points[i+2])
    xyz.push(p.x,p.y,p.z)
    uv.push(d*.66,s*.66)
    const tone=.82+.09*Math.sin(d*2.44+s*.84)+.06*Math.sin(d*.7-s*2.42)
    colors.push(tone*.94,tone,tone*.84)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(faces.slice().reverse())
  geometry.computeVertexNormals()
  const mesh=new T.Mesh(geometry,new T.MeshLambertMaterial({map:maps.lawn??null,side:T.DoubleSide,vertexColors:true}))
  mesh.receiveShadow=true
  mesh.name='X / roof planting'
  clearRamp(mesh,406)
  scene.add(mesh)
}
function railing(frame,glass,path){
  for(let j=1;j<path.length;j++){
    const a=path[j-1],b=path[j],n=Math.ceil(a.distanceTo(b)/1.51)
    frame.beam(a,b,.119,.104,trim)
    frame.pipe(raise(a,1.08),raise(b,1.08),.039,steel,10)
    for(let k=0;k<n;k++){
      const foot=mix(a,b,k/n),left=mix(a,b,(k+.015)/n),right=mix(a,b,(k+.985)/n)
      glass.panel(raise(left,.08),raise(right,.08),raise(right,.985),raise(left,.985),0x9fbfc1)
      frame.beam(foot,raise(foot,1.055),.046,.06,steel)
      frame.beam(foot,raise(foot,.124),.105,.092,trim)
    }
  }
  const end=path[path.length-1]
  frame.beam(end,raise(end,1.055),.046,.06,steel)
}
function xLanding(campus){
  for(const id of ['B3659318508','B3658618503']){
    const model=campus.children.find(o=>o.name.startsWith(id))
    if(!model)continue
    model.traverse(o=>{
      if(!o.isMesh)return
      cutVolume(o,p=>{
        const dx=p.x-16.677,dz=p.z+152.536
        const d=length*dx-side*dz,s=side*dx+length*dz
        if(id==='B3658618503')return [d+2.1,15.55-d,s-.66,2.68-s,p.y-19.181,20.88-p.y]
        return [d+.09,15.94-d,s+4.351,-1.83-s,p.y-14.496,22.52-p.y]
      })
    })
  }
}
function coveredStair(frame,solid,glass,light){
  const stations=[[0,18.67,14.51],[1.4,18.67,14.51],[3.54,18.67,15.53],[10,22.41,18.61],[11,22.41,19.08],[15.95,22.41,19.08]]
  const left=-4.349,right=-1.901
  solid.panel(xPoint(-.14,left,14.52),xPoint(-.14,right,14.52),xPoint(.45,right,14.52),xPoint(.45,left,14.52),steel)
  solid.panel(xPoint(13.43,left,19.08),xPoint(13.43,right,19.08),xPoint(15.96,right,19.08),xPoint(15.96,left,19.08),0xc5c2b8)
  for(let j=1;j<stations.length;j++){
    const [d,h,y]=stations[j-1],[e,k,z]=stations[j]
    const n=Math.ceil((e-d)/1.58)
    for(const s of [left,right]){
      const a=xPoint(d,s,y),b=xPoint(e,s,z),c=xPoint(e,s,k),f=xPoint(d,s,h)
      const offset=s===left?.398:-.37
      solid.panel(a,b,xPoint(e,s,14.475),xPoint(d,s,14.475),0x7b8184)
      solid.panel(a,b,xPoint(e,s+offset,z),xPoint(d,s+offset,y),trim)
      glass.panel(a,b,c,f,0x94bec9)
      frame.beam(a,b,.088,.131,trim)
      frame.beam(f,c,.112,.156,steel)
      frame.beam(raise(f,-.42),raise(c,-.42),.052,.05,trim)
      for(let i=0;i<n;i++)solid.beam(mix(a,b,i/n),mix(f,c,i/n),.063,.075,steel)
      if(j===stations.length-1)solid.beam(b,c,.08,.08,steel)
    }
    for(const s of [-3.68,-2.54]){
      frame.beam(xPoint(d,s,h-.09),xPoint(e,s,k-.09),.092,.087,trim)
      light.beam(xPoint(d,s,h-.139),xPoint(e,s,k-.139),.056,.014,0xfff7dd)
    }
    const p=xPoint(d,left,h),q=xPoint(d,right,h),r=xPoint(e,right,k),t=xPoint(e,left,k)
    solid.panel(p,q,r,t,0xb4d1cf)
    for(let i=0;i<n;i++)frame.beam(mix(p,t,i/n),mix(q,r,i/n),.092,.176,steel)
    if(j===stations.length-1)frame.beam(t,r,.092,.176,steel)
  }
}
const curvedWall=[
  [12.35,13.79,14.51,18.75],[14.94,14.12,14.51,18.75],[17.54,14.63,14.51,18.75],[18.76,14.89,14.51,18.75],
  [20.63,15.30,14.58,18.75],[22.17,15.68,14.64,18.75],[24.03,16.12,14.71,18.75],[25.92,16.63,14.78,18.74],
  [27.61,17.05,14.85,18.74],[29.29,17.46,14.91,18.74],[30.94,17.84,14.98,18.74],[32.62,18.28,15.04,18.74],
  [34.81,18.85,15.13,18.63],[37.33,19.53,15.23,18.19],[39.24,19.93,15.30,17.87],[41.21,20.39,15.44,17.37],
  [42.31,20.66,15.48,17.05],[44.02,20.87,15.60,16.63]
]
function aquaticCentre(frame,panes,glass){
  const edge=[]
  for(let i=0;i<curvedWall.length;i++){
    const [d,s,y,h]=curvedWall[i]
    edge.push(xPoint(d,s+.11,h+.588))
    if(!i)continue
    const [e,u,z,k]=curvedWall[i-1]
    const a=xPoint(e,u+.087,z),b=xPoint(d,s+.087,y),c=xPoint(d,s+.044,h),f=xPoint(e,u+.044,k)
    const n=Math.round(a.distanceTo(b)/1.22)
    frame.beam(a,b,.18,.186,trim)
    frame.beam(f,c,.153,.11,steel)
    for(let j=0;j<n;j++){
      const l=mix(a,b,j/n),r=mix(a,b,(j+1)/n),t=mix(f,c,j/n),v=mix(f,c,(j+1)/n)
      panes.panel(l,r,v,t,[0x325767,0x3b6577,0x355869,0x436778][(i+j)%4])
      frame.beam(l,t,.081,.112,0x9ba5a6)
      frame.beam(raise(l,.315),raise(r,.315),.102,.059,0x7a8386)
      if(i<16)frame.beam(raise(t,-.522),raise(v,-.522),.099,.052,trim)
    }
  }
  railing(frame,glass,[xPoint(-3.58,12.06,19.41),xPoint(6.61,12.44,19.41),...edge])
  railing(frame,glass,[xPoint(-1.96,2.26,19.18),xPoint(4.41,1.77,19.18),xPoint(9.16,1.52,19.18),xPoint(15.31,1.51,19.18)])
}
function courtyard(scene,campus,maps){
  const at=(u,v,h)=>new T.Vector3(Math.cos(.27053)*u-Math.sin(.27053)*v,h,Math.sin(.27053)*u+Math.cos(.27053)*v)
  const frame=layer(),glass=layer()
  const floor=layer(),panel=layer()
  const walk=(u0,u1,v0,v1)=>{
    const a=at(u0,v0,11.373),b=at(u1,v0,11.373),c=at(u1,v1,11.373),d=at(u0,v1,11.373)
    floor.panel(a,b,c,d,0xc5c2ba,u0,v0)
    panel.panel(...[a,b,c,d].map(p=>raise(p,-.42)),0xa89d8d)
    for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]]){
      panel.panel(p,q,raise(q,-.42),raise(p,-.42),0x9e6954)
      frame.beam(raise(p,-.058),raise(q,-.058),.047,.108,0xaba698)
    }
  }
  walk(-55.98,-41.94,67.7,69.52)
  walk(-46.03,-41.94,69.52,103.46)
  walk(-54.12,-41.94,103.46,107.73)
  const edge=[at(-54.16,103.56,11.39),at(-55.02,87.45,11.39),at(-56,69.43,11.39),
    at(-45.93,69.43,11.39),at(-45.93,103.56,11.39),at(-54.16,103.56,11.39)]
  railing(frame,glass,edge)
  for(let i=1;i<edge.length;i++)for(const height of [.23,.49,.78]){
    frame.pipe(raise(edge[i-1],height),raise(edge[i],height),.014,steel)
  }
  const stone=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,map:maps.stone??null})
  stone.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      #ifdef USE_MAP
        vec2 tile=vMapUv/.64;
        vec2 w=fwidth(tile)*.7+.0001;
        vec2 lines=1.-smoothstep(vec2(.004)-w,vec2(.004)+w,abs(fract(tile+.5)-.5));
        diffuseColor.rgb*=1.-.44*max(lines.x,lines.y)*(1.-smoothstep(.02,.18,max(w.x,w.y)));
      #endif
    `)
  }
  floor.mesh(campus,stone,'J west / walkway')
  panel.mesh(campus,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:maps.concrete??null}),'J west / walkway soffits')
  frame.mesh(scene,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,metalness:.36,roughness:.35}),'J west / edge rails')
  glass.mesh(campus,new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,opacity:.33,depthWrite:false,shininess:83}),'J west / edge panels',false)
}
export function passages(scene,campus,maps={}){
  courtyard(scene,campus,maps)
  const reflect=walkways(scene,campus,maps)
  const frame=layer(),glass=layer(),solid=layer(),panes=layer(),light=layer()
  xLanding(campus)
  garden(scene,maps)
  coveredStair(frame,solid,glass,light)
  aquaticCentre(frame,panes,glass)
  const common={side:T.DoubleSide,vertexColors:true}
  const steelMaterial=new T.MeshStandardMaterial({...common,metalness:.42,roughness:.28})
  solid.mesh(campus,steelMaterial,'X / covered landing')
  glass.mesh(campus,new T.MeshPhongMaterial({...common,transparent:true,opacity:.38,depthWrite:false,shininess:83}),'X / glass railings',false)
  frame.mesh(scene,steelMaterial,'X / mullions')
  light.mesh(scene,new T.MeshBasicMaterial({...common,toneMapped:false}),'X / light housings',false)
  const glazing=new T.MeshStandardMaterial({...common,metalness:.67,roughness:.13,envMapIntensity:1.42})
  panes.mesh(scene,glazing,'X / pool enclosure',false)
  return texture=>{
    glazing.envMap=texture
    glazing.needsUpdate=true
    reflect?.(texture)
  }
}
