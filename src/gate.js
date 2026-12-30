import * as T from 'three'
import {lettering,signGroup} from './lettering.js'
import {masonry,satin} from './fabric.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const angle=-Math.atan2(21.75,12.34)
const point=(u,v,h)=>new T.Vector3(u,h,-v)
const pi=Math.PI

export function emblemPath(c){
  c.moveTo(-.375,.192)
  c.lineTo(-.117,.452)
  c.bezierCurveTo(.038,.610,.279,.372,.117,.216)
  c.lineTo(.063,.163)
  c.lineTo(.142,.084)
  c.lineTo(.078,.022)
  c.lineTo(-.143,.245)
  c.lineTo(-.08,.309)
  c.lineTo(0,.230)
  c.lineTo(.053,.282)
  c.bezierCurveTo(.125,.355,.019,.460,-.053,.389)
  c.lineTo(-.26,.181)
  c.quadraticCurveTo(-.321,.203,-.375,.192)
  return c
}

export function crest(){
  return new T.ExtrudeGeometry(emblemPath(new T.Shape()),{depth:.055,bevelSize:.003,bevelThickness:.003,bevelSegments:1,curveSegments:18})
}

function floor(root,ground,maps){
  const offset=new T.Vector3(-133.155,0,138.375)
  const f=new T.Matrix4().makeRotationY(-angle)
  const data=[],uv=[],idx=[]
  for(const piece of ground){
    const geom=piece.geometry,position=geom.getAttribute('position')
    const coords=new Float32Array(position.count*3)
    const p=new T.Vector3()
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(piece.matrixWorld).sub(offset).applyMatrix4(f)
      coords.set([p.x,p.y,p.z],i*3)
    }
    const ids=geom.index.array
    for(let j=0;j<ids.length;j+=3){
      const a=ids[j]*3,b=ids[j+1]*3,c=ids[j+2]*3
      if(Math.min(coords[a],coords[b],coords[c])>10||Math.max(coords[a],coords[b],coords[c])<-10||
          Math.min(coords[a+2],coords[b+2],coords[c+2])>32||Math.max(coords[a+2],coords[b+2],coords[c+2])<-.3)continue
      for(const k of [a,b,c]){
        idx.push(data.length/3)
        data.push(coords[k],coords[k+1]+.036,coords[k+2])
        uv.push(coords[k]/2.2,coords[k+2]/2.2)
      }
    }
  }
  if(!data.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(data,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  const mat=new T.MeshLambertMaterial({map:maps.stone,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 plaza;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplaza=position.xz;')
    s.fragmentShader='varying vec2 plaza;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=plaza;
      if(p.y<-.31||p.x< -9.35||p.x>9.3||p.y>31.21||p.y>30.45&&p.x>3.05||p.y>12.1&&p.x>5.08)discard;
      vec2 cell=abs(fract((p-vec2(.1,.44)) / 3.12+.5)-.5)*3.12;
      vec2 joint=abs(fract((p-vec2(.1,.44)) / .78+.5)-.5)*.78;
      float g=min(cell.x,cell.y),d=min(joint.x,joint.y);
      float a=clamp(.45*(fwidth(p.y)+fwidth(p.x)),.002,.036);
      vec3 stone=diffuseColor.rgb*vec3(.91,.96,1.03);
      stone=mix(stone,stone*vec3(1.20,.56,.38),1.-smoothstep(.147-a,.147+a,g));
      stone*=.50+.50*smoothstep(.002-a,.002+a,d);
      float lane=abs(p.x+3.79);
      if(lane<.15){
        float grip=abs(fract(lane/.066)-.5);
        stone=mix(stone,vec3(.94,.69,.31),1.-smoothstep(.195,.275,grip));
      }
      diffuseColor.rgb=stone;
    `)
  }
  const mesh=new T.Mesh(g,mat)
  mesh.receiveShadow=true;mesh.name='Forecourt paving'
  root.add(mesh)
}

export function gate(scene,solid,maps){
  const root=new T.Group(),body=new T.Group()
  root.name='Core A entrance';body.name='Core A structure'
  for(const group of [root,body]){
    group.rotation.y=angle
    group.position.set(-133.155,0,138.375)
  }
  const ground=[]
  solid.updateMatrixWorld(true)
  solid.traverse(o=>{if(o.isMesh&&o.material?.userData?.detail?.startsWith('T36000180000106E12_001'))ground.push(o)})
  floor(root,ground,maps)
  const buckets=new Map()
  const material={
    red:masonry(maps),
    bronze:satin(maps),
    wall:new T.MeshLambertMaterial({vertexColors:true,map:maps.concrete}),
    rail:new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.16,side:T.DoubleSide}),
    lamps:new T.MeshBasicMaterial({vertexColors:true}),
    plants:new T.MeshLambertMaterial({vertexColors:true,map:maps.gate||maps.lawn}),
    water:new T.MeshPhongMaterial({vertexColors:true,map:maps.gate||maps.lawn,shininess:75,specular:0x839dad}),
    emblem:new T.MeshStandardMaterial({vertexColors:true,roughness:.36,metalness:.15,side:T.DoubleSide}),
    foliage:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  }
  material.water.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 surface;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurface=position;')
    s.fragmentShader='varying vec3 surface;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 offset=cameraPosition.xz-vec2(-133.155,138.375);
      vec3 eye=vec3(dot(offset,vec2(.4934665,.8697648)),cameraPosition.y,dot(offset,vec2(-.8697648,.4934665)));
      vec3 reflected=(surface-eye)*vec3(1.,-1.,1.);
      float t=(-8.75-surface.x)/min(-.001,reflected.x);
      vec2 p=surface.zy+reflected.zy*t;
      p.y+=.046*cos(surface.z*37.+surface.x*11.)+.016*sin(surface.x*42.);
      vec3 leaf=texture2D(map,p/2.84).rgb;
      vec3 sky=vec3(.23,.34,.4);
      vec3 reflection=mix(leaf,sky,smoothstep(8.,8.3,p.y));
      diffuseColor.rgb=reflection*.54+vec3(.026,.062,.063);
    `)
  }
  function add(g,tint,kind='rail',collide=false){
    const name=kind+(collide?'-solid':'')
    if(!buckets.has(name))buckets.set(name,{items:[],kind,collide})
    const c=new T.Color(tint)
    const {position:p,normal:n,uv}=g.attributes
    const col=new Float32Array(p.count*3)
    const scale=kind==='red'?.9:kind==='wall'?2:kind==='bronze'?.76:kind==='plants'?2.84:kind==='water'?2.6:0
    for(let i=0;i<p.count;i++){
      col.set([c.r,c.g,c.b],i*3)
      if(scale)uv.setXY(i,(Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i))/scale,(Math.abs(n.getY(i))>.5?p.getZ(i):p.getY(i))/scale)
    }
    g.setAttribute('color',new T.BufferAttribute(col,3))
    if(!g.index)g.setIndex(Array.from({length:p.count},(_,i)=>i))
    buckets.get(name).items.push(g)
  }
  function box(u,v,h,w,d,y,c,kind='rail',collide=false){
    add(new T.BoxGeometry(w,y,d).translate(u,h,-v),c,kind,collide)
  }
  function cyl(u,v,h,r,height,tint,kind='rail',collide=false,n=20){
    add(new T.CylinderGeometry(r,r,height,n).translate(u,h,-v),tint,kind,collide)
  }
  function beam(a,b,r,c){
    const start=point(...a),end=point(...b),line=end.clone().sub(start)
    const geo=new T.CylinderGeometry(r,r,line.length(),7,1,true)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),line.normalize()))
    geo.translate(...start.lerp(end,.5).toArray())
    add(geo,c)
  }
  function panel(a,b,c,d,tint){
    const g=new T.PlaneGeometry()
    const p=g.attributes.position
    ;[a,b,d,c].forEach((xyz,i)=>p.setXYZ(i,...point(...xyz).toArray()))
    g.computeVertexNormals()
    add(g,tint)
  }
  function logo(u,v,h,size,tint,axis='front'){
    for(let i=0;i<4;i++){
      const g=crest()
      g.rotateZ(i*pi/2)
      g.scale(size,size,size*(axis==='down'?.07:1))
      if(axis==='side')g.rotateY(pi/2)
      if(axis==='down')g.rotateX(pi/2)
      add(g.translate(u,h,-v),tint,'emblem')
    }
  }
  function sign(lines,u,v,h,width,height,bright=false){
    for(const [i,line] of lines.entries()){
      const top=h+height*(.5-(i+.5)/lines.length)
      const layer=bright?.38:height/lines.length*.778
      const ink=bright?0xfff6e5:0x36312d
      lettering(root,line,width,layer,(x,y,t)=>point(u+x,v-t,top+y),ink,bright?45:12,bright?.036:.012)
    }
  }
  const bronze=0xb5a592,trim=0x625649,soffit=0xdac6ad,rust=0x9b2731
  const portal=0xfff5e2
  box(-7.56,-26.75,6.95,1.88,2.58,6.12,portal,'red',true)
  box(3.97,-26.54,6.94,4.16,2.19,6.35,portal,'red',true)
  box(-1.23,-26.56,9.47,14.56,2.24,1.42,portal,'red',true)
  box(-7.5,-28.14,6.98,2.02,.13,6.29,portal,'red',true)
  box(3.92,-28.14,6.98,4.26,.13,6.29,portal,'red',true)
  box(-1.23,-28.25,10.08,14.57,.68,.2,portal,'red',true)
  box(-1.23,-27.9,10.08,14.57,.36,.2,portal,'red',true)
  box(-2.37,-26.53,8.648,8.62,2.03,.15,trim)
  box(3.68,-28.218,6.925,3.86,.072,6.03,0x817567)
  const joints=[3.934,5.815,7.096,8.641,9.938]
  for(let i=1;i<joints.length;i++){
    const h=(joints[i]+joints[i-1])*.5
    for(let k=0;k<3;k++){
      box(2.393+k*1.286,-28.256,h,1.28,.011,joints[i]-joints[i-1]-.008,0xf3e8cd,'bronze')
    }
  }
  panel([-8.45,-28.58,9.99],[5.61,-28.58,9.99],[1.81,-28.31,8.63],[-6.55,-28.31,8.63],0xc0a98e)
  panel([-8.45,-28.58,9.99],[-6.55,-28.31,8.63],[-6.55,-28.18,8.63],[-8.45,-28.18,9.99],0xc7a98d)
  panel([1.81,-28.31,8.63],[5.61,-28.58,9.99],[5.61,-28.2,9.99],[1.81,-28.2,8.63],0xc7a98d)
  for(const u of [-5.63,-2.82,0,2.82]){
    const x=(u+8.45)*8.36/14.06-6.55
    beam([u,-28.591,9.99],[x,-28.321,8.63],.007,0x908070)
  }
  box(-2.37,-28.12,8.69,8.33,.34,.16,bronze)
  box(-6.54,-26.86,6.28,.05,2.65,4.67,trim)
  box(1.85,-26.86,6.28,.05,2.65,4.67,trim)
  for(let i=0;i<9;i++){
    const v=-28.17+.305*i
    for(const u of [-6.48,1.76])box(u,v,6.31,.16,.14,4.66,bronze)
    box(-2.36,v,8.575,8.44,.14,.13,bronze)
    if(i%3===1)box(-2.36,v,8.504,7.58,.046,.019,0xffe1a4,'lamps')
  }
  for(const h of [5.82,8.64])box(3.68,-28.264,h,3.84,.015,.012,0x988875)
  logo(3.65,-28.267,7.83,1.48,0xb80634)
  sign(['THE HONG KONG','POLYTECHNIC UNIVERSITY','香港理工大學'],3.66,-28.263,6.43,2.27,.64)
  for(const v of [-25.16,-13.03])box(4.54,v,6.14,.97,1.39,5.12,0xdac8ae,'red',true)
  box(4.54,-19.15,9.39,.77,13.65,1.58,portal,'red',true)
  for(let i=0;i<6;i++){
    box(4.05+i*.098,-19.1,8.51,.052,11.66,.16,bronze)
    for(const v of [-24.95,-13.34])box(4.05+i*.098,v,6.21,.052,.15,4.64,bronze)
  }
  box(-9.25,-19,9.23,.76,12.44,2.12,0x332f2e)
  for(let i=0;i<13;i++)box(-8.85,-24.43+i*.95,9.13,.08,.045,1.88,0x736351)
  box(-9.31,-18.89,11.05,1.23,12.58,1.82,portal,'red',true)
  box(-9.2,-18.89,12.01,1.65,12.71,.1,0xcfa58c)
  for(let j=0;j<4;j++)beam([-9.1,-25.14,12.21+j*.254],[-9.1,-12.63,12.21+j*.254],.021,0xa79983)
  for(let i=0;i<11;i++)cyl(-9.1,-25.14+i*1.25,12.55,.024,1.04,0xb7af9d)
  for(const side of [-1,1]){
    box(9.23*side,-6.12,6.96,.31,11.63,6.28,0xbdb8ae,'red',true)
    box(9.02*side,-6.20,5.57,.12,7.83,3.25,0x3d4e56)
    for(let i=0;i<9;i++)box(8.94*side,-10.09+i*.97,5.57,.11,.059,3.28,0x292925)
    box(side*9.06,-1.3,8.295,.42,2.64,3.74,0xb6a887,'red',true)
  }
  box(-9.23,-19.22,6.01,.55,11.66,4.45,0x403d36,'rail',true)
  box(-8.88,-19.22,6.06,.26,11.24,4,0xd9f6bc,'plants')
  for(const h of [4.19,8.16])box(-8.81,-19.22,h,.28,11.71,.135,0x454741)
  for(const v of [-25.02,-13.42])box(-8.81,v,6.16,.28,.16,4.13,0x454741)
  logo(-8.63,-19.22,6.18,3.39,0xb10629,'side')
  box(-8.23,-19.22,3.98,1.51,11.75,.445,0x777269,'wall',true)
  box(-8.23,-19.22,4.216,1.34,11.56,.04,0x6993a3,'water')
  for(let i=0;i<16;i++){
    const v=-24.62+i*.719
    cyl(-8.13,v,4.246,.064,.05,0x97988c)
    cyl(-8.13,v,4.337,.039,.19,0xc4e3dd,'lamps',false,7)
    add(new T.TorusGeometry(.135,.009,4,12).rotateX(pi/2).translate(-8.13,4.24,-v),0x91b9bc)
  }
  let seed=589
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function bed(u,v,w,d,h,count){
    box(u,v,h-.45,w,d,.9,0xffdabd,'red',true)
    box(u,v,h,w-.14,d-.14,.04,0x745343)
    for(let i=0;i<count;i++){
      const x=u+(rand()-.5)*(w-.3),z=v+(rand()-.5)*(d-.28)
      const y=h+.06+rand()*.11
      const c=rand()<.35?0xa6bb52:0x4d8837
      for(let j=0;j<7;j++){
        const g=new T.OctahedronGeometry(1)
        g.scale(.07,.155+rand()*.095,.019)
        g.rotateZ(.39+rand()*.87)
        g.rotateY(j*.898+rand()*.65)
        g.translate(x,y,-z)
        add(g,new T.Color(c).multiplyScalar(.76+rand()*.52),'foliage')
      }
      if(i%2===0){
        const tone=rand()<.3?0xfff0db:0xeb85aa
        for(let j=0;j<5;j++){
          const a=j*2*pi/5
          add(new T.OctahedronGeometry(.038).scale(1,.46,1).translate(x+.033*Math.cos(a),y+.175,-z+.033*Math.sin(a)),tone,'foliage')
        }
      }
    }
  }
  bed(4.64,-29.39,3.13,2.31,4.53,130)
  for(const v of [-23.51,-14.53])bed(4.63,v,.92,1.57,4.48,36)
  for(const side of [-1,1]){
    box(side*8.22,8.95,11.234,3.32,17.65,.024,0xc9b8a9,'wall')
    box(side*6.68,7.49,11.71,.26,14.83,.99,0xffe3c3,'red',true)
    box(side*6.68,7.49,12.21,.31,14.89,.071,0xac9483)
    box(side*8.12,0,11.75,3.04,.29,1.1,portal,'red',true)
    for(const v of [1.25,8.58,15.9,23.12]){
      cyl(side*8.51,v,13.65,.39,4.89,0xc8c8c5,'wall',true)
      cyl(side*8.51,v,15.94,.57,.28,0xc3c1b9,'wall')
    }
    for(const v of [-11.04,-5.9,-.78]){
      cyl(side*8.54,v,7.11,.34,6.64,0x968e83,'wall',true)
      cyl(side*8.54,v,10.1,.46,.31,0xc1baaa,'wall')
    }
  }
  for(const [v,len,width,top] of [[12.5,24.9,13.96,16.085],[-5.9,11.87,13.95,10.21]]){
    const bottom=top-1.18
    box(0,v,top,width,len,.09,0x584a3e,'rail',true)
    for(let i=-5;i<=5;i++)box(i*1.382,v,top-.085,.081,len,.14,rust)
    for(let i=0;i<=Math.floor(len/2.45);i++){
      const z=v-len/2+.036+i*2.45
      box(0,z,top-.1,width,.08,.137,rust)
      for(let j=-4;j<=4;j++){
        const x=j*1.54
        for(const side of [-1,1])beam([x,z,top-.14],[x+side*.77,z,bottom+.09],.038,rust)
      }
    }
    for(let i=-57;i<=57;i++)box(i*.119,v,bottom,.064,len,.115,0xd0c9bc)
    for(const edge of [-1,1]){
      box(0,v+edge*len/2,bottom,13.94,.067,.18,0xd1ccc5)
      box(edge*6.91,v,bottom,.1,len,.17,0xd1ccc5)
      box(edge*8.52,v,top-.16,3.18,len,.136,0xc7bba7,'wall')
      for(let m=0;m<len-1;m+=2.26){
        const z=v-len/2+m+.8
        for(const x of [7.56,9.34]){
          box(edge*x,z,top-.235,.65,.57,.04,0x60564c)
          box(edge*x,z,top-.262,.58,.49,.02,0xffe3ad,'lamps')
        }
      }
    }
  }
  logo(0,8.2,14.83,5.9,0xbb032f,'down')
  box(-.02,-12.036,10.88,18.45,.23,.96,0x514841,'rail',true)
  logo(-6.57,-12.191,10.87,.65,0xfff9eb)
  sign(['THE   HONG   KONG   POLYTECHNIC   UNIVERSITY    香港理工大學'],.63,-12.153,10.86,13.18,.81,true)
  for(const side of [-1,1]){
    box(side*8.21,-12,10.61,2.35,.42,1.7,portal,'red',true)
    for(let k=0;k<3;k++){
      const u=side*(3.23+k*1.13)
      box(u,-6.68,4.34,.269,1.71,.94,0xa49f92,'rail',true)
      box(u,-6.68,4.845,.265,1.71,.064,0x39474a)
      box(u,-7.27,4.89,.098,.12,.026,0x50ee9d,'lamps')
      box(u,-7.547,4.57,.104,.01,.045,0xe7e6d5,'lamps')
    }
  }
  for(const [v,h,len,w] of [[12.5,17.62,24.82,20.43],[-5.89,12.37,11.83,18.77]]){
    const rows=Math.floor(len/1.72),cols=Math.floor(w/1.04)
    box(0,v,h,w,len,.11,0x898c90,'rail',true)
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      box((j-(cols-1)/2)*1.04,v+(i-(rows-1)/2)*1.72,h+.076,1.016,1.69,.053,(i+j)%5?0x293444:0x314153)
    }
  }
  const canopy=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshLambertMaterial({map:maps.banyan||maps.leaf,alphaTest:.48,side:T.DoubleSide}),512)
  const leaf=new T.Object3D()
  let leafCount=0
  for(const [u,v,y,r,h] of [[6.77,-23.54,4.38,4.5,9.4],[7.71,-17.12,4.26,3.71,8.23],[-8.2,-25.01,4.06,1.62,5.6],[-9.85,-14.35,11.88,2.41,3.4]]){
    const rad=Math.min(.265,r*.061)
    cyl(u,v,y+h*.25,rad,h*.56,0x6b5843,'rail',true)
    for(let i=0;i<8;i++){
      const a=i*2.4+rand()*.25
      const x=u+Math.cos(a)*r*.62,z=v+Math.sin(a)*r*.62,top=y+h*(.68+rand()*.29)
      beam([u,v,y+h*.47],[x,z,top],rad*.45,0x746555)
      for(let j=0;j<15;j++){
        const tx=x+(rand()-.5)*r*.78,tz=z+(rand()-.5)*r*.78,ty=top+(rand()-.5)*r*.72
        leaf.position.copy(point(tx,tz,ty))
        leaf.rotation.set(rand()*pi,rand()*pi,rand()*pi)
        leaf.scale.setScalar(r*(.59+rand()*.35))
        leaf.updateMatrix()
        canopy.setMatrixAt(leafCount,leaf.matrix)
        canopy.setColorAt(leafCount,new T.Color(.89,1,.72).multiplyScalar(.78+rand()*.4))
        leafCount++
      }
    }
  }
  canopy.count=leafCount
  canopy.name='Forecourt trees'
  canopy.castShadow=canopy.receiveShadow=true
  root.add(canopy)
  for(const [name,{kind,items,collide}] of buckets){
    const g=mergeGeometries(items)
    for(const old of items)old.dispose()
    const mesh=new T.Mesh(g,material[kind])
    mesh.name='Core A '+name
    mesh.receiveShadow=true
    mesh.castShadow=collide||kind==='emblem'
    ;(collide?body:root).add(mesh)
  }
  signGroup(root)
  solid.add(body)
  scene.add(root)
}
