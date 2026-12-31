import * as T from 'three'
import {buildings} from './places.js'
import {maps} from './maps.js'

const template=new T.BoxGeometry(),palette=new Map()
const color=hex=>{
  if(!palette.has(hex))palette.set(hex,new T.Color(hex))
  return palette.get(hex)
}
const warm=0xe8e3d4,steel=0xacc2bf,slate=0x2e424c,ash=0x566369,ink=0x17262d
const red=0xb43836,white=0xfdf8e7,mint=0x6dffe0,yellow=0xfac65f

function sheet(group,name,material,scale=1,paved=false){
  const positions=[],normals=[],colors=[],uv=[],indices=[]
  const slabs=paved?[]:null
  let ox=0,oy=0,oz=0,c=1,s=0
  function anchor(x,y,z,yaw=0){
    ox=x;oy=y;oz=z
    c=Math.cos(yaw);s=Math.sin(yaw)
  }
  function vertex(x,y,z,nx,ny,nz,tone,u,v){
    positions.push(ox+c*x+s*z,oy+y,oz+c*z-s*x)
    normals.push(c*nx+s*nz,ny,c*nz-s*nx)
    colors.push(tone.r,tone.g,tone.b)
    uv.push(u,v)
  }
  function box(x,y,z,w,h,d,rgb){
    const tone=color(rgb),base=positions.length/3
    const {position:p,normal:n,uv:tex}=template.attributes
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)*w,b=p.getY(i)*h,e=p.getZ(i)*d
      const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i)
      const u=(nx?d:w)*tex.getX(i)/scale,v=(ny?d:h)*tex.getY(i)/scale
      vertex(x+a,y+b,z+e,nx,ny,nz,tone,u,v)
      if(slabs)slabs.push(ny>0?w:0,ny>0?d:0)
    }
    for(const i of template.index.array)indices.push(base+i)
  }
  function label(x,y,z,w,h,rgb,flat=true,region=[0,0,1,1]){
    const [l,b,r,t]=region,base=positions.length/3,tone=color(rgb)
    for(const [a,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const u=a<0?l:r,v=j<0?b:t
      if(flat)vertex(x+a*w*.5,y,z-j*h*.5,0,1,0,tone,u,v)
      else vertex(x-a*w*.5,y+j*h*.5,z,0,0,-1,tone,u,v)
    }
    indices.push(base,base+1,base+2,base,base+2,base+3)
  }
  function finish(){
    if(!indices.length){material.dispose();return}
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(slabs)geometry.setAttribute('slabSize',new T.Float32BufferAttribute(slabs,2))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setIndex(indices)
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

const facades={
  VA:-44.35,AG:-82.86,DE:11.31,GH:-83.83,GHX:-83.75,P:75.14,PQ:74.34,
  QT:74.47,TU:75.38,R:20.36,S:-78.1,WH:-183.42,UG:17.47
}

function backing(arena,h){
  const wall=facades[h.code]
  if(!Number.isFinite(wall))return null
  const [cx,cz]=arena.campusCenter
  const {x,z,yaw}=h.door,c=Math.cos(yaw),s=Math.sin(yaw)
  const depth=Math.abs(s)>.5?(wall-cx-x)*s:(wall-cz-z)*c
  return depth>.59&&depth<2.32?depth-.15:null
}

function recessed(arena,door,front){
  const {x,z,yaw}=door,c=Math.cos(yaw),s=Math.sin(yaw)
  const d=front-.197
  return [-1,-.75,-.5,-.25,0,.25,.5,.75,1].every(u=>!arena.fits(x+c*u+s*d,z-s*u+c*d))
}

export function roofDoor(h){
  return {x:h.x,y:h.y,z:h.z+h.depth/2-.45,yaw:0}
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
  const deck=sheet(group,'Roof · decks',roof,2.73,true)
  const rails=sheet(group,'Roof · parapets',alloy,1.16)
  const doors=sheet(group,'Access · doorways',trim)
  const panes=sheet(group,'Access · laminated glass',glass,1.1)
  const lit=sheet(group,'Access · lighting',light)
  const paths=sheet(group,'Access · arrows',arrows)
  const letters=text?sheet(group,'Access · block codes',text):null
  const batches=[deck,rails,doors,panes,lit,paths]
  const reverse=[]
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
  function portal(h,top){
    const p=top?roofDoor(h):h.door
    if(!p)return
    for(const b of batches)b.anchor(p.x,p.y,p.z,p.yaw)
    if(!top&&h.code==='L'){
      paths.label(0,.057,-.296,1.67,1.439,mint)
      const [cx,cz]=arena.campusCenter
      for(const b of batches)b.anchor(19.664-cx,11.352,56.065-cz,Math.PI/2)
      fascia(h,3.01,2.34,0)
      for(const sign of [-1,1]){
        rails.box(sign*1.029,1.316,.076,.039,2.587,.029,ash)
        lit.box(sign*1.029,1.292,.054,.021,2.371,.018,mint)
      }
      return
    }
    const offset=top?-.45:backing(arena,h)
    const front=offset??.49
    const closed=top||offset!==null&&recessed(arena,p,front)
    const ceiling=top?0:arena.ceiling?.[arena.indexOf(p.x,p.z)]*.01
    const height=top?2.5:ceiling?T.MathUtils.clamp(ceiling-p.y-.07,1.92,2.53):2.53
    const width=top?2.7:2.5
    if(top){
      deck.box(0,height*.5,.019,width-.058,height-.044,.851,0xb9b7a8)
      rails.box(0,height-.039,0,width,.078,.9,0xd1d6cd)
      rails.box(0,.077,.018,width,.154,.85,ash)
    }else if(closed){
      rails.box(0,height*.5,front+.267,width-.042,height-.019,.344,slate)
      rails.box(0,.024,front+.035,width-.054,.048,.23,steel)
    }else if(offset===null){
      reverse.push({h,p,front,height,width})
    }else{
      rails.box(0,height-.197,front+.232,width-.032,.371,.41,slate)
      for(const side of [-1,1])rails.box(side*(width*.5-.072),height*.446,front+.243,.127,height*.89,.292,ash)
    }
    if(closed){
      doors.box(0,(height-.387)*.5,front+.051,2.134,height-.391,.095,ink)
      for(const sign of [-1,1]){
        doors.box(sign*.513,(height-.398)*.5,front+.002,1.006,height-.409,.024,ash)
        doors.box(sign*.513,height-.956,front-.011,.685,.752,.024,ink)
        panes.label(sign*.513,height-.956,front-.026,.638,.698,white,false)
        for(const n of [0,1]){
          doors.label(sign*.513,height-1.108-.041*n,front-.031,.632,.016,warm,false)
          rails.box(sign*.988,.387+n*(height-1.18),front-.025,.031,.109,.041,steel)
        }
        rails.box(sign*.513,.174,front-.016,.965,.236,.02,steel)
        for(const y of [.848,1.297])doors.box(sign*.104,y,front-.056,.026,.042,.118,ink)
        rails.box(sign*.104,1.072,front-.121,.029,.526,.032,white)
      }
      doors.box(1.16,1.165,front-.061,.106,.265,.091,slate)
      lit.box(1.16,1.236,front-.113,.075,.033,.012,mint)
    }
    for(const sign of [-1,1]){
      const x=sign*(width*.5-.072)
      rails.box(x,height*.46,front+.049,.105,height*.92,.147,steel)
      doors.box(x,.139,front+.046,.14,.278,.161,slate)
      lit.box(x,height*.526,front-.029,.018,height*.562,.012,mint)
    }
    fascia(h,height,width,front)
    paths.label(0,top?.023:.048,top?-1.406:Math.min(.05,front-.935),1.84,1.596,mint)
  }
  for(const h of list){
    const {x,y,z,width:w,depth:d}=h
    for(const b of batches)b.anchor(x,y,z)
    const thickness=Math.max(.27,h.skirt??0)
    deck.box(0,-thickness*.5,0,w,thickness,d,0xc5ccc4)
    for(const side of [-1,1]){
      const u=side*(w-.123)*.5,v=side*(d-.123)*.5
      rails.box(u,.438,0,.118,.876,d-.244,steel)
      rails.box(0,.438,v,w,.876,.118,steel)
      doors.box(u,.914,0,.12,.072,d-.24,slate)
      doors.box(0,.914,v,w,.072,.12,slate)
      doors.box(u-side*.075,.119,0,.075,.238,d-.237,ash)
      doors.box(0,.119,v-side*.075,w-.24,.238,.075,ash)
      for(const t of [-1,1]){
        const a=side*(w/2-.51),b=t*(d/2-.51)
        lit.label(a-side*.468,.009,b,.987,.065,yellow)
        lit.label(a,.009,b-t*.468,.065,.987,yellow)
        lit.box(u,.949,t*(d*.5-.413),.062,.012,.48,white)
      }
    }
    const size=Math.min(7.4,w*.52,d*.51)
    letters?.label(0,.014,-d*.16,size,size*.5,white,true,print.cells.get(h.code))
    portal(h,true)
    portal(h,false)
  }
  for(const {h,p,front,height,width} of reverse){
    for(const b of batches)b.anchor(p.x,p.y,p.z,p.yaw+Math.PI)
    fascia(h,height,width,-front-.089)
    for(const sign of [-1,1])lit.box(sign*(width*.5-.072),height*.526,-front-.127,.018,height*.562,.012,mint)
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
