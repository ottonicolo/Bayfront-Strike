import * as T from 'three'
import {buildings} from './places.js'
import {maps} from './maps.js'
import {vestibule} from './vestibule.js'

const template=new T.BoxGeometry(),palette=new Map()
const color=hex=>{
  if(!palette.has(hex))palette.set(hex,new T.Color(hex))
  return palette.get(hex)
}
const warm=0xe8e3d4,steel=0xacc2bf,slate=0x2e424c,ash=0x566369,ink=0x17262d
const red=0xb43836,white=0xfdf8e7,mint=0x6dffe0,yellow=0xfac65f

function sheet(group,name,material,quads,scale=1,paved=false){
  let capacity=quads*4,count=0,draw=0
  let positions=new Float32Array(capacity*3),normals=new Float32Array(capacity*3)
  let colors=new Float32Array(capacity*3),uv=new Float32Array(capacity*2)
  let indices=new (capacity<65536?Uint16Array:Uint32Array)(quads*6)
  let slabs=paved?new Float32Array(capacity*2):null
  function reserve(n){
    if(count+n<=capacity)return
    capacity=Math.max(count+n,capacity*2)
    function grow(a,channels,Type=Float32Array){
      const next=new Type(capacity*channels)
      next.set(a)
      return next
    }
    positions=grow(positions,3);normals=grow(normals,3)
    colors=grow(colors,3);uv=grow(uv,2)
    indices=grow(indices,1.5,capacity<65536?Uint16Array:Uint32Array)
    if(slabs)slabs=grow(slabs,2)
  }
  let ox=0,oy=0,oz=0,c=1,s=0
  function anchor(x,y,z,yaw=0){
    ox=x;oy=y;oz=z
    c=Math.cos(yaw);s=Math.sin(yaw)
  }
  function vertex(x,y,z,nx,ny,nz,tone,u,v){
    const p=count*3,q=count*2
    positions[p]=ox+c*x+s*z;positions[p+1]=oy+y;positions[p+2]=oz+c*z-s*x
    normals[p]=c*nx+s*nz;normals[p+1]=ny;normals[p+2]=c*nz-s*nx
    colors[p]=tone.r;colors[p+1]=tone.g;colors[p+2]=tone.b
    uv[q]=u;uv[q+1]=v
    count++
  }
  function box(x,y,z,w,h,d,rgb,pitch=0,rake=0){
    const cp=Math.cos(pitch),sp=Math.sin(pitch),nzRear=rake?1/Math.hypot(1,rake):1
    const tone=color(rgb),base=count
    reserve(24)
    const {position:p,normal:n,uv:tex}=template.attributes
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)*w,b=p.getY(i)*h,e=p.getZ(i)*d
      const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i)
      const u=(nx?d:w)*tex.getX(i)/scale,v=(ny?d:h)*tex.getY(i)/scale
      if(pitch)vertex(x+a,y+cp*b-sp*e,z+sp*b+cp*e,nx,cp*ny-sp*nz,sp*ny+cp*nz,tone,u,v)
      else if(rake&&e>0)vertex(x+a,y+b,z+e+rake*a,nx-rake*nz*nzRear,ny,nz*nzRear,tone,u,v)
      else vertex(x+a,y+b,z+e,nx,ny,nz,tone,u,v)
      if(slabs&&ny>0){slabs[2*count-2]=w;slabs[2*count-1]=d}
    }
    const order=template.index.array
    for(let i=0;i<order.length;i++)indices[draw++]=base+order[i]
  }
  function label(x,y,z,w,h,rgb,flat=true,region=[0,0,1,1]){
    const [l,b,r,t]=region,base=count,tone=color(rgb)
    reserve(4)
    for(const [a,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const u=a<0?l:r,v=j<0?b:t
      if(flat)vertex(x+a*w*.5,y,z-j*h*.5,0,1,0,tone,u,v)
      else vertex(x-a*w*.5,y+j*h*.5,z,0,0,-1,tone,u,v)
    }
    indices[draw++]=base;indices[draw++]=base+1;indices[draw++]=base+2
    indices[draw++]=base;indices[draw++]=base+2;indices[draw++]=base+3
  }
  function finish(){
    if(!draw){material.dispose();return}
    const geometry=new T.BufferGeometry()
    const attr=(a,n)=>new T.BufferAttribute(a.subarray(0,count*n),n)
    geometry.setAttribute('position',attr(positions,3))
    geometry.setAttribute('normal',attr(normals,3))
    geometry.setAttribute('uv',attr(uv,2))
    if(slabs)geometry.setAttribute('slabSize',attr(slabs,2))
    geometry.setAttribute('color',attr(colors,3))
    geometry.setIndex(new T.BufferAttribute(indices.subarray(0,draw),1))
    geometry.computeBoundingSphere()
    const mesh=new T.Mesh(geometry,material)
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=!!material.isMeshStandardMaterial
    group.add(mesh)
    return mesh
  }
  return {anchor,box,label,finish}
}

function concrete(){
  const material=new T.MeshStandardMaterial({map:maps.concrete??null,bumpMap:maps.concrete??null,bumpScale:.00235,vertexColors:true,roughness:.87})
  material.customProgramCacheKey=()=> 'roof-paving'
  material.onBeforeCompile=shader=>{
    const varying='varying vec4 slab;\n'
    shader.vertexShader='attribute vec2 slabSize;\n'+varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      slab=vec4(uv*2.73,slabSize);`)
    shader.fragmentShader=varying+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 panel=slab.xy*floor(slab.zw/2.08)/max(vec2(1.),slab.zw);
      vec2 footprint=max(fwidth(panel),vec2(.0001));
      vec2 line=abs(fract(panel+.5)-.5);
      vec2 seams=1.-smoothstep(vec2(.002)-footprint*.53,vec2(.005)+footprint*.53,line);
      seams*=min(vec2(1.),vec2(.009)/footprint);
      vec2 wall=min(slab.xy,slab.zw-slab.xy);
      float shade=.681+.319*smoothstep(.12,.556,min(wall.x,wall.y));
      float joint=max(seams.x,seams.y);
      diffuseColor.rgb*=mix(1.,shade*(1.-.448*joint),step(3.,min(slab.z,slab.w)));`)
  }
  return material
}

function lettering(list){
  if(!globalThis.document?.createElement||!list.length)return null
  const codes=[...new Set(list.map(h=>h.code))]
  const canvas=document.createElement('canvas')
  const stripY=Math.ceil(codes.length/4)*128
  canvas.width=1024;canvas.height=stripY+Math.ceil(codes.length/2)*96
  const pen=canvas.getContext('2d')
  if(!pen)return null
  pen.font='900 92px "Badge","Helvetica Neue",Arial,sans-serif'
  pen.textAlign='center';pen.textBaseline='middle'
  pen.fillStyle='white'
  const cells=new Map(),titles=new Map()
  for(let i=0;i<codes.length;i++){
    const x=i%4,y=Math.floor(i/4)
    pen.fillText(codes[i],x*256+128,y*128+67,226)
    cells.set(codes[i],[(x+.015)/4,1-(y*128+126)/canvas.height,(x+.985)/4,1-(y*128+2)/canvas.height])
  }
  pen.textAlign='left'
  for(let i=0;i<codes.length;i++){
    const x=i%2,y=stripY+Math.floor(i/2)*96
    const h=list.find(h=>h.code===codes[i])
    pen.font='700 44px "Harbor","PingFang HK",sans-serif'
    pen.fillText(h.names[2],x*512+7,y+27,496)
    pen.font='600 32px "Helvetica Neue",Arial,sans-serif'
    pen.fillText(h.names[0],x*512+9,y+72,496)
    titles.set(h.code,[(x+.006)/2,1-(y+94)/canvas.height,(x+.994)/2,1-(y+2)/canvas.height])
  }
  const map=new T.CanvasTexture(canvas)
  map.name='Campus block lettering'
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return {map,cells,titles}
}

function guidelight(){
  return new T.ShaderMaterial({
    uniforms:{clock:{value:0}},
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      varying vec2 mark;
      varying float distanceToEye;
      void main(){
        mark=uv*2.-1.;
        vec4 p=modelViewMatrix*vec4(position,1.);
        distanceToEye=length(p.xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 mark;
      varying float distanceToEye;
      uniform float clock;
      void main(){
        vec2 a=abs(mark);
        float px=clamp(fwidth(mark.y),.0015,.086);
        float phase=clock*4.3;
        float power=.5+.5*sin(phase);
        float y=mark.y-a.x*.765;
        float chevron=min(abs(y+.52),abs(y+.083));
        float edge=max(a.x-.443,chevron-.081);
        float signal=1.-smoothstep(-px,px,edge);
        float corner=max(a.x,a.y);
        float frame=1.-smoothstep(.018-px,.018+px,abs(corner-.864));
        frame*=smoothstep(.36,.46,min(a.x,a.y));
        float halo=exp(-max(0.,edge)*12.);
        vec3 tone=mix(vec3(.018,.081,.083),vec3(.18,.996,.774),max(frame,signal));
        float alpha=(signal*(.78+.17*power)+.94*frame+.46*halo+.24*(1.-smoothstep(.65,.91,corner)));
        alpha*=1.-smoothstep(18.,47.,distanceToEye);
        if(alpha<.007)discard;
        gl_FragColor=vec4(tone,min(.989,alpha));
        #include <colorspace_fragment>
      }`
  })
}

export function roofDoor(h){
  return h.plan.hatch
}

export function createAccess(arena,list=buildings(arena),cube=null){
  const group=new T.Group()
  group.name='Campus · outdoor access'
  if(!list.length)return {group,update(){},dispose(){group.removeFromParent()}}
  const print=lettering(list)
  const roof=concrete()
  const alloy=new T.MeshStandardMaterial({map:maps.steel??null,vertexColors:true,roughness:.43,metalness:.24})
  const trim=new T.MeshStandardMaterial({vertexColors:true,bumpMap:maps.steel??null,bumpScale:.00155,roughness:.54,metalness:.18})
  const glass=new T.MeshBasicMaterial({map:maps.glass??null,envMap:cube,combine:T.MixOperation,reflectivity:.38,color:0x96bccc})
  const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-1})
  const text=print?new T.MeshBasicMaterial({map:print.map,alphaTest:.38,vertexColors:true,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}):null
  const arrows=guidelight()
  const n=list.length
  const deck=sheet(group,'Roof · decks',roof,12*n,2.73,true)
  const rails=sheet(group,'Roof · parapets',alloy,204*n,1.16)
  const doors=sheet(group,'Access · doorways',trim,212*n)
  const panes=sheet(group,'Access · laminated glass',glass,16*n,1.1)
  const lit=sheet(group,'Access · lighting',light,94*n)
  const paths=sheet(group,'Access · arrows',arrows,2*n)
  const letters=text?sheet(group,'Access · block codes',text,5*n):null
  const batches=[deck,rails,doors,panes,lit,paths]
  if(letters)batches.push(letters)
  function fascia(h,height,width,front){
    const y=height-.193,x=width*.5-.271
    rails.box(0,y,front+.004,width,.384,.082,steel)
    doors.box(0,y,front-.041,width-.046,.347,.036,ink)
    doors.box(x,y,front-.066,.382,.302,.026,red)
    letters?.label(x,y+.002,front-.084,.367,.234,white,false,print.cells.get(h.code))
    letters?.label(-.174,y,front-.067,Math.min(width-.732,1.71),.306,white,false,print.titles.get(h.code))
    lit.box(0,height-.384,front-.054,width-.117,.019,.039,mint)
    for(const sign of [-1,1]){
      const edge=sign*(width*.5-.041)
      lit.box(edge,y,front-.067,.011,.211,.013,warm)
    }
  }
  function entrance(h,top){
    const p=top?roofDoor(h):h.door
    for(const b of batches)b.anchor(p.x,p.y,p.z,p.yaw)
    if(!top){
      vestibule(arena,h,rails,doors,panes,lit)
      fascia(h,2.5,2.54,0)
      paths.label(0,.052,-1.062,1.64,1.444,mint)
      return
    }
    const width=2.7,half=1
    const thickness=width*.5-half
    const depth=.9
    for(const sign of [-1,1]){
      const u=sign*(half+.5*thickness)
      rails.box(u,1.054,depth*.5,thickness,2.108,depth,0xb9b7a8)
      doors.box(u,1.05,.002,thickness-.012,2.096,.046,steel)
      doors.box(u,.182,-.018,thickness,.363,.064,ash)
      panes.label(u,1.203,-.026,thickness-.049,1.43,white,false)
      lit.box(sign*(half+.02),1.202,-.038,.018,1.426,.012,mint)
      rails.box(u,2.074,-.045,thickness,.079,.056,ash)
    }
    rails.box(0,2.29,depth*.5,width,.386,depth,slate)
    rails.box(0,2.461,depth*.5,width+.012,.078,depth+.01,0xd1d6cd)
    fascia(h,2.5,width,0)
    rails.box(0,1.063,.872,2,2.123,.056,ink)
    deck.box(0,.009,.434,2,.018,.855,steel)
    paths.label(0,.024,-1.062,1.64,1.444,mint)
  }
  for(const h of list){
    const {x,y,z,width:w,depth:d}=h
    for(const b of batches)b.anchor(x,y,z)
    const thickness=Math.max(.27,h.skirt??0)
    deck.box(0,-thickness*.5,0,w,thickness,d,0xc5ccc4)
    for(const side of [-1,1]){
      const u=side*(w-.123)*.5,v=side*(d-.123)*.5
      rails.box(u,.047,0,.118,.094,d-.244,steel)
      rails.box(0,.047,v,w,.094,.118,steel)
      doors.box(u,.117,0,.12,.046,d-.24,slate)
      doors.box(0,.117,v,w,.046,.12,slate)
      doors.box(u-side*.075,.033,0,.075,.066,d-.237,ash)
      doors.box(0,.033,v,w-.24,.066,.075,ash)
      for(const t of [-1,1]){
        const a=side*(w/2-.51),b=t*(d/2-.51)
        lit.label(a-side*.468,.009,b,.987,.065,yellow)
        lit.label(a,.009,b-t*.468,.065,.987,yellow)
        lit.box(u,.141,t*(d*.5-.413),.062,.012,.48,white)
      }
    }
    const size=Math.min(7.4,w*.52,d*.51)
    letters?.label(0,.014,-d*.16,size,size*.5,white,true,print.cells.get(h.code))
    entrance(h,true)
    entrance(h,false)
  }
  for(const b of batches)b.finish()
  const glow=group.getObjectByName('Access · arrows')
  if(glow)glow.renderOrder=2
  function update(time,climate){
    const rain=climate?.y??0
    roof.roughness=.867-.519*rain
    roof.metalness=.026+.124*rain
    roof.color.setScalar(1-.31*rain)
    glass.reflectivity=.417-.244*(climate?.w??0)
    light.color.setScalar(.874+.091*Math.sin(time*3.87))
    arrows.uniforms.clock.value=time
  }
  function dispose(){
    group.removeFromParent()
    for(const m of group.children){m.geometry.dispose();m.material.dispose()}
    print?.map.dispose()
  }
  return {group,update,dispose}
}
