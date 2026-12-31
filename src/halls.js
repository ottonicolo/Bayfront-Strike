import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {furnishings,roomName,roomType,storeyHeight} from './floorplan.js'
import {languageIndex} from './language.js'
import {maps} from './maps.js'

export function createHalls(){
  const group=new T.Group()
  const sun=new T.DirectionalLight(0xfff2de,1.42)
  sun.position.set(8,13,5)
  group.name='PolyU interiors'
  group.add(new T.HemisphereLight(0xfff8eb,0xe3efff,2.04),sun,sun.target)
  const kit=workshop(),layers=new Map()
  let current=null,lang=-1,center=-1,disposed=false,standby=null
  function release(layer){
    group.remove(layer)
    layer.traverse(mesh=>{
      if(mesh.isInstancedMesh)mesh.dispose()
      else if(mesh.isMesh){
        mesh.material.map?.dispose()
        mesh.material.dispose()
        mesh.geometry.dispose()
      }
    })
  }
  function discard(){
    if(!standby)return
    for(const layer of standby.layers)release(layer)
    standby=null
  }
  function switchHouse(house,locale){
    const reuse=lang===locale&&standby?.house===house?standby.layers:null
    if(reuse)standby=null
    else discard()
    if(center===0&&lang===locale)standby={house:current,layers:[]}
    for(const [i,layer] of layers){
      if(standby&&i<2){
        layer.removeFromParent()
        standby.layers.push(layer)
      }else release(layer)
    }
    layers.clear()
    if(reuse)for(const layer of reuse){
      layers.set(layer.userData.level,layer)
      group.add(layer)
    }
    current=house;lang=locale;center=-1
  }
  function allocate(house,i,lang){
    const layer=new T.Group(),stair=new T.Group(),room=new T.Group()
    const {sign,finish}=signage(layer)
    const core=drawing(kit,stair)
    stairwell(core,sign,house,i,lang)
    core.finish()
    if(i<house.floors){
      const art=drawing(kit,room)
      hall(art,sign,house,i,lang)
      art.finish()
    }
    stair.name='Stairs'
    room.name='Room'
    layer.add(stair,room)
    finish()
    layer.position.y=i*storeyHeight(house)
    layer.name=house.code+' '+floorCode(house,i)
    layer.userData.level=i
    layer.userData.room=roomType(house,i)
    layers.set(i,layer)
    group.add(layer)
  }
  function reset(){group.visible=false}
  function update(house,eye,level){
    if(disposed||!house||!house.floors)return reset()
    const locale=languageIndex(),h=storeyHeight(house),elevation=(eye?.y??house.base)-house.base
    if(house!==current||lang!==locale){
      switchHouse(house,locale)
      kit.height.value=h
      group.position.set(house.plan.x,house.base,house.plan.z)
      group.rotation.y=house.plan.yaw
    }
    group.visible=true
    const i=Math.min(house.floors,Math.max(0,Number.isInteger(level)?level:Math.floor(elevation/h)))
    if(center!==i){
      center=i
      if(i>1)discard()
      for(const [j,layer] of layers){
        if(Math.abs(i-j)>2){release(layer);layers.delete(j)}
        else layer.visible=Math.abs(i-j)<=1
      }
      for(let j=Math.max(i-1,0);j<=Math.min(i+1,house.floors);j++)if(!layers.has(j))allocate(house,j,lang)
    }
    for(const [j,layer] of layers){
      const room=layer.children[1]
      room.visible=i===j||elevation>j*h-.21&&elevation<(j+1)*h+.21
    }
    group.userData.level=center
    group.userData.code=house.code
    return group
  }
  function dispose(){
    if(disposed)return
    reset();switchHouse(null,-1)
    kit.dispose()
    group.clear()
    disposed=true
  }
  reset()
  return {group,update,reset,dispose}
}

const pi=Math.PI,quarter=pi/2,red=0xa02337,ivory=0xfffcf1,white=0xf3f2e8,alloy=0xa5b1b2,steel=0x445359,ink=0x202c35
const walnut=0xb98152,oak=0xdfb884,ash=0xdee4df,moss=0x536f5d,teal=0x1c767a,honey=0xf1b633
const bookTones=[red,0xcebea6,0x566472,0x7c9a94,0x344858,honey,0xd47647,0x897564,0xe4dece,0x2f6b63,0x566672,0xc39984]

function grained(name,scale,grid=0){
  const material=new T.MeshLambertMaterial({map:maps[name]??null})
  material.customProgramCacheKey=()=>name+'-'+scale+'-'+grid
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
      #if defined(USE_MAP) && defined(USE_INSTANCING)
        vec3 dim=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vMapUv*=vec2(abs(normal.x)>.5?dim.z:dim.x,abs(normal.y)>.5?dim.z:dim.y);
      #endif`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec2 uvFine=vMapUv*${scale.toFixed(3)};
        float tone=texture2D(map,uvFine).r;
        float fine=texture2D(map,uvFine*3.37).r;
        diffuseColor.rgb*=clamp(.64+tone*.84+fine*.24,.64,1.29);
        ${grid?`vec2 tileUv=vMapUv*${grid.toFixed(3)};
        vec2 edge=abs(fract(tileUv+.5)-.5);
        vec2 line=1.-smoothstep(vec2(.0005),vec2(.002)+fwidth(tileUv),edge);
        diffuseColor.rgb*=1.-.17*max(line.x,line.y)*(1.-smoothstep(.008,.05,max(fwidth(tileUv.x),fwidth(tileUv.y))));`:''}
      #endif`)
  }
  return material
}

function bounce(material,height){
  const program=material.onBeforeCompile,cache=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>'PolyU indoor · '+cache
  material.onBeforeCompile=shader=>{
    program(shader)
    shader.uniforms.hallHeight=height
    const common='varying vec3 hallSurface; varying vec3 hallNormal;\n'
    shader.vertexShader=common+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      hallSurface=(instanceMatrix*vec4(position,1.)).xyz;
      mat3 hallRotation=mat3(instanceMatrix);
      vec3 hallScale=vec3(dot(hallRotation[0],hallRotation[0]),dot(hallRotation[1],hallRotation[1]),dot(hallRotation[2],hallRotation[2]));
      hallNormal=normalize(hallRotation*(normal/max(hallScale,vec3(.000001))));`)
    shader.fragmentShader='uniform float hallHeight;'+common+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 hp=hallSurface;
      vec3 hn=normalize(hallNormal);
      float stairSide=1.-smoothstep(-5.7,-5.5,hp.x);
      float sideEdge=min(abs(hp.x-9.95),abs(hp.x+9.95));
      if(hp.z<2.48)sideEdge=min(sideEdge,abs(hp.x+5.6));
      float depthEdge=min(abs(hp.z-8.96),abs(hp.z+mix(8.96,5.45,stairSide)));
      float upEdge=min(abs(hp.y),abs(hallHeight-.17-hp.y));
      vec3 bounds=vec3(sideEdge,upEdge,depthEdge);
      vec3 fringe=exp2(-bounds*4.)*(1.-abs(hn));
      float shade=clamp(1.-dot(fringe,vec3(.34,.36,.28)),.37,1.);
      float pool=.5+.25*cos((hp.x+.71)*2.159)+.25*cos((hp.z-.46)*2.465);
      float overhead=1.-smoothstep(0.,1.1,abs(hp.y-hallHeight+.19));
      float daylight=smoothstep(3.2,8.68,hp.z)*(1.-stairSide);
      float bounceLight=.58+.42*hn.z;
      float gloss=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
      float underside=mix(1.,.79,max(-hn.y,0.));
      outgoingLight*=shade*underside*(.87+.19*pool+.12*overhead);
      outgoingLight*=mix(vec3(1.018,.989,.962),vec3(.963,1.08,1.19),daylight);
      outgoingLight+=vec3(.039,.052,.063)*bounceLight*daylight*shade;
      outgoingLight+=vec3(.018,.016,.012)*gloss*gloss*shade*pool;
      #include <opaque_fragment>`)
  }
}

function workshop(){
  const flat=new T.MeshLambertMaterial(),light=new T.MeshBasicMaterial({toneMapped:false})
  const glass=new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:.22,side:T.FrontSide})
  const shade=new T.PlaneGeometry(1,1,6,6).rotateX(-quarter)
  const pos=shade.attributes.position,rgba=[]
  for(let i=0;i<pos.count;i++){
    const dist=Math.hypot(pos.getX(i)*2,pos.getZ(i)*2)
    rgba.push(1,1,1,Math.max(0,1-dist*dist)**2*.34)
  }
  shade.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  const cube=new T.BoxGeometry(),round=new RoundedBoxGeometry(1,1,1,1,.16)
  const tube=new T.CylinderGeometry(.5,.5,1,12),disc=new T.CylinderGeometry(.5,.5,1,40)
  const windowPane=cube.clone(),sky=[]
  for(let j=0;j<windowPane.attributes.position.count;j++){
    const top=windowPane.attributes.position.getY(j)>0
    sky.push(...(top?[.403,.683,.844]:[.965,.957,.874]))
  }
  windowPane.setAttribute('color',new T.Float32BufferAttribute(sky,3))
  const hoop=new T.TorusGeometry(.467,.033,7,28).rotateX(quarter)
  const models={
    window:[windowPane,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})],hoop:[hoop,flat],
    enamel:[cube,flat],treads:[cube,grained('limestone',1.4)],tile:[cube,grained('aggregate',1.11,1.66)],
    wood:[cube,grained('wood',.75)],carpet:[cube,grained('aggregate',3.1)],plaster:[cube,grained('concrete',.45)],
    glass:[cube,glass],light:[cube,light],post:[tube,flat],disc:[disc,flat],skylight:[disc,light],
    cushion:[round,flat],leaf:[new T.SphereGeometry(.5,7,5),flat],
    shadow:[shade,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,toneMapped:false})]
  }
  const height={value:4}
  for(const material of new Set(Object.values(models).map(m=>m[1])))if(material.isMeshLambertMaterial)bounce(material,height)
  const gallery=new T.MeshBasicMaterial({map:maps.exhibits??null,color:0xf4f2ef,toneMapped:false})
  for(let i=0;i<4;i++){
    const plane=new T.PlaneGeometry()
    const uv=plane.attributes.uv
    for(let k=0;k<uv.count;k++)uv.setXY(k,.003+.5*(i%2)+.494*uv.getX(k),.003+(i<2?.5:0)+.494*uv.getY(k))
    models['exhibit'+i]=[plane,gallery]
  }
  const colors=new Map(),buffers=new Map()
  function buffer(key){
    let batch=buffers.get(key)
    if(!batch){
      batch={poses:new Float32Array(16*16),tones:new Float32Array(16*3)}
      buffers.set(key,batch)
    }
    batch.count=0
    return batch
  }
  function color(hex){
    if(!colors.has(hex))colors.set(hex,new T.Color(hex))
    return colors.get(hex)
  }
  function dispose(){
    for(const item of new Set(Object.values(models).flat()))item.dispose()
    colors.clear();buffers.clear()
  }
  return {models,color,dispose,height,buffer}
}

function drawing(kit,node){
  let ox=0,oz=0,heading=0,c=1,s=0
  const rot=new T.Euler(),matrix=new T.Matrix4(),size=new T.Vector3(),batches={}
  const direction=new T.Vector3(),up=new T.Vector3(0,1,0),q=new T.Quaternion()
  function at(x=0,z=0,angle=0){ox=x;oz=z;heading=angle;c=Math.cos(angle);s=Math.sin(angle)}
  function push(key,x,y,z,w,h,d,tone){
    const batch=batches[key]??=kit.buffer(key)
    const i=batch.count++
    if(i*16===batch.poses.length){
      const poses=new Float32Array(i*32),tones=new Float32Array(i*6)
      poses.set(batch.poses);tones.set(batch.tones)
      batch.poses=poses;batch.tones=tones
    }
    matrix.setPosition(ox+c*x+s*z,y,oz+c*z-s*x).scale(size.set(w,h,d))
    matrix.toArray(batch.poses,i*16)
    kit.color(tone).toArray(batch.tones,i*3)
  }
  function box(x,y,z,w,h,d,tone,key='enamel',yaw=0,pitch=0,roll=0){
    if(pitch||roll)matrix.makeRotationFromEuler(rot.set(pitch,heading+yaw,roll,'YXZ'))
    else matrix.makeRotationY(heading+yaw)
    push(key,x,y,z,w,h,d,tone)
  }
  function rod(x1,y1,z1,x2,y2,z2,d,tone){
    const dx=x2-x1,dz=z2-z1
    direction.set(c*dx+s*dz,y2-y1,c*dz-s*dx)
    const span=direction.length()
    matrix.makeRotationFromQuaternion(q.setFromUnitVectors(up,direction.normalize()))
    push('post',(x1+x2)*.5,(y1+y2)*.5,(z1+z2)*.5,d,span,d,tone)
  }
  function shadow(x,z,w,d){box(x,.011,z,w,1,d,0x191b20,'shadow')}
  function finish(){
    for(const [key,{poses,tones,count}] of Object.entries(batches)){
      const mesh=new T.InstancedMesh(...kit.models[key],count)
      mesh.name=key
      mesh.instanceMatrix.array.set(poses.subarray(0,count*16))
      mesh.instanceColor=new T.InstancedBufferAttribute(tones.slice(0,count*3),3)
      mesh.frustumCulled=false
      mesh.renderOrder=key==='glass'?2:key==='shadow'?1:0
      node.add(mesh)
    }
  }
  return {box,rod,shadow,at,finish}
}

function signage(node){
  const signs=node.userData.signs=[]
  function sign(text,x,y,z,w,h,yaw=0,tone=ivory){
    signs.push({text,x,y,z,w,h,yaw,tone})
  }
  function finish(){
    if(!globalThis.document?.createElement||!signs.length)return
    const canvas=document.createElement('canvas'),pen=canvas.getContext('2d')
    if(!pen)return
    const font='700 96px "Badge","Harbor",Arial,sans-serif'
    const rows=new Map(),lines=[]
    pen.font=font;pen.textAlign='center'
    for(const a of signs){
      if(rows.has(a.text))continue
      const span=Math.min(1024,Math.ceil(a.w/a.h*108)+12)
      const m=pen.measureText?.(a.text)
      const half=m?Math.max(m.width*.5,m.actualBoundingBoxLeft??0,m.actualBoundingBoxRight??0):span
      const trim=Math.max(0,Math.floor(span*.5-half-12))
      rows.set(a.text,{w:span-2*trim,h:120,span})
    }
    for(const rect of [...rows.values()].sort((a,b)=>b.w-a.w)){
      let line=lines.findIndex(end=>end+rect.w<=1024)
      if(line<0){line=lines.length;lines.push(0)}
      rect.x=lines[line];rect.y=line*rect.h
      lines[line]+=rect.w
    }
    const width=Math.max(...lines),height=lines.length*120
    canvas.width=width;canvas.height=height
    pen.fillStyle='white'
    pen.font=font;pen.textAlign='center';pen.textBaseline='middle'
    for(const [text,{x,y,w,h,span}] of rows)pen.fillText(text,x+w/2,y+h*.52,span-16)
    const tex=new T.CanvasTexture(canvas)
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=4
    const p=[],uv=[],colors=[],indices=[]
    for(const a of signs){
      const {x,y,w,h,span}=rows.get(a.text),c=Math.cos(a.yaw),s=Math.sin(a.yaw)
      const widthOnWall=a.w*(w-6)/(span-6)
      const base=p.length/3,color=new T.Color(a.tone)
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
        p.push(a.x+c*(u-.5)*widthOnWall,a.y+(v-.5)*a.h,a.z-s*(u-.5)*widthOnWall)
        colors.push(color.r,color.g,color.b)
        uv.push((x+3+u*(w-6))/width,1-(y+3+(1-v)*(h-6))/height)
      }
      indices.push(base,base+1,base+2,base+2,base+3,base)
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(indices)
    const label=new T.Mesh(geometry,new T.MeshBasicMaterial({map:tex,vertexColors:true,toneMapped:false,transparent:true,depthWrite:false}))
    label.renderOrder=3
    label.name='Wayfinding'
    node.add(label)
  }
  return {sign,finish}
}

const floorCode=(building,i)=>i===building.floors?'R/F':i?i+'/F':'G/F'
const wording={
  up:['Up','上楼','上樓'],down:['Down','下楼','落樓'],street:['Exit','出口','出口'],
  roof:['Roof','天台','天台'],stairs:['Stairs','楼梯','樓梯']
}
function doorway({box},sign,x,z,w,h,left,right,label,back){
  const a=x-w,b=x+w
  for(const [u,v] of [[left,a],[b,right]])if(v>u)box((u+v)/2,h*.5,z,v-u,h,.12,white,'plaster')
  box(x,(h+2.1)*.5,z,2*w,h-2.1,.12,white,'plaster')
  box(x,2.281,z,2*w+.15,.357,.147,teal)
  sign(label,x,2.29,z-.076,1.2,.263,pi)
  if(back)sign(back,x,2.29,z+.076,1.58,.263)
  box(x,2.111,z,2*w,.021,.177,ivory,'light')
  for(const side of [-1,1]){
    const u=x+side*(w+.03)
    box(u,1.054,z,.091,2.1,.173,steel)
    box(u,1.203,z,.027,1.44,.179,0xc2ffed,'light')
    box(u,.129,z,.096,.258,.186,alloy)
  }
  box(x,.009,z-.275,w*2,.018,.48,steel,'carpet')
}
function passage(art,sign,building,h,lang){
  const {box}=art,{left,right,end,entry}=building.plan
  const w=right-left,d=end-9,x=(left+right)*.5,z=(9+end)*.5
  doorway(art,sign,-7.8,9,1.1,h,Math.min(-10,left),Math.max(-5.6,right),wording.street[lang],building.code+'   '+wording.stairs[lang])
  doorway(art,sign,entry,end,1.1,h,left,right,wording.street[lang])
  box(x,-.08,z,w,.16,d,0xd1cbbc,'tile')
  box(x,h-.08,z,w,.16,d,0xe1e6dc,'plaster')
  const bands=Math.max(1,Math.round(d/3.37)),runs=Math.max(1,Math.round(w/3.65))
  for(const side of [-1,1]){
    const u=x+side*w*.5
    box(u+side*.055,h*.5,z,.11,h,d,white,'plaster')
    box(u-side*.013,.112,z,.031,.224,d,steel)
    box(u-side*.024,1.065,z,.053,.083,d,oak,'wood')
    box(u-side*.045,h-.45,z,.12,.13,d,steel)
    box(u-side*.084,h-.528,z,.051,.035,d,ivory,'light')
    box(u-side*.28,.004,z,.073,.008,d,teal)
    for(let i=0;i<bands;i++){
      const v=9+(i+.5)*d/bands
      const feature=(i+side+1)%3===0
      const length=d/bands-.48
      box(u-side*.026,1.891,v,.059,1.286,length,feature?red:ash)
      box(u-side*.063,1.893,v,.023,1.134,length-.165,feature?red:0xadc4c4)
      if(feature)sign(building.code+'    G/F',u-side*.086,1.93,v,Math.min(1.72,length-.21),.422,-side*quarter)
      else for(const m of [-1,0,1])box(u-side*.081,1.889,v+m*length*.236,.024,1.143,.037,0xd9e9ea)
    }
  }
  for(let i=0;i<bands;i++)for(let j=0;j<runs;j++){
    const u=left+(j+.5)*w/runs,v=9+(i+.5)*d/bands
    const size=Math.min(1.88,d/bands-.38)
    box(u,h-.207,v,.51,.088,size,alloy)
    box(u,h-.257,v,.433,.024,size-.092,ivory,'light')
  }
  const inset=Math.min(d*.38,1.34)
  const dx=entry+7.8,dz=d-2*inset
  for(const [u,v] of [[-7.8,9+inset*.5],[entry,end-inset*.5]])box(u,.006,v,.133,.012,inset,teal)
  box(x,.006,z,.133,.012,Math.hypot(dx,dz),teal,'enamel',Math.atan2(dx,dz))
}
function stairwell(art,sign,building,i,lang){
  const {box,rod}=art,h=storeyHeight(building),roof=i===building.floors
  const last=roof?6.6:9,top=roof?h-.18:h
  const deck=floorCode(building,i),code=building.code||'PolyU'
  box(-7.8,-.08,(2.5+last)/2,4.4,.16,last-2.5,0xc6c1b3,'tile')
  box(-10.03,h*.5,(last-5.5)*.5,.14,h,last+5.5,white,'plaster')
  box(-7.8,h*.5,-5.52,4.4,h,.14,0xeff0e9,'plaster')
  box(-5.6,h*.5,(roof?1.1:-6.5)*.5,.14,h,roof?12.1:11.5,ash,'plaster')
  box(-9.946,1.12,(last-5.5)*.5,.039,.088,last+5.5,red)
  box(-9.944,.067,(last+2.5)*.5,.044,.134,last-2.5,steel)
  if(!i)passage(art,sign,building,h,lang)
  else if(roof)doorway(art,sign,-6.7,last,1,h,-10,-5.6,wording.roof[lang])
  else box(-7.8,h*.5,last+.03,4.4,h,.14,white,'plaster')
  box(-7.8,top-.235,3.39,4.15,.16,.27,0xd5d6cc)
  box(-7.8,top-.321,3.39,3.95,.022,.19,ivory,'light')
  box(-7.8,h-.455,3.08,4.12,.42,.115,red)
  for(const [x,side] of [[-8.9,0],[-6.7,1]]){
    const label=side?(i?'down':'street'):(roof?'roof':'up')
    const next=side?Math.max(0,i-1):Math.min(building.floors,i+1)
    sign(wording[label][lang]+'   '+floorCode(building,next),x,h-.455,3.144,1.68,.3)
  }
  sign(code+'   '+deck,-7.8,h-.455,3.016,2.44,.32,pi)
  box(-9.912,1.53,4.94,.08,2.86,1.78,red)
  sign(code,-9.864,2.2,4.94,1.18,.57,quarter)
  sign(deck,-9.864,1.29,4.94,1.45,.88,quarter)
  if(i&&!roof){
    box(-7.8,1.51,last-.09,3.26,1.15,.085,ink)
    sign(code+'    '+deck,-7.8,1.73,last-.14,2.5,.46,pi)
    sign(roomName(building,i,lang),-7.8,1.28,last-.14,2.82,.32,pi)
    box(-7.8,.92,last-.106,3.26,.06,.1,red)
  }
  if(roof){
    box(-7.8,h-.08,.55,4.4,.16,12.1,white)
    box(-8.9,h*.5,2.45,2.2,h,.1,ash,'plaster')
    box(-8.9,1.43,2.517,1.42,1.31,.06,steel)
    sign(deck,-8.9,1.43,2.557,1.12,.68)
    box(-7.8,h-.23,-2.7,2.98,.043,.4,ivory,'light')
    return
  }
  if(!i){
    box(-7.8,-.08,-1.5,4.4,.16,8,0xb6b9af,'tile')
    box(-6.7,.53,2.45,2.2,1.06,.1,steel)
    box(-6.7,1.022,2.45,2.2,.068,.13,honey)
    box(-6.7,.635,2.508,1.3,.392,.034,red)
    sign(deck,-6.7,.635,2.53,1.08,.306)
  }
  const rise=h/28,step=5/14,half=h/2
  box(-7.8,half-.08,-4,4.4,.16,3,0xc3c3b7,'tile')
  box(-7.8,half+1.28,-5.425,4.13,1.77,.087,0x3c5258)
  box(-7.8,half+1.28,-5.376,.041,1.62,.015,ivory)
  sign(deck,-8.9,half+1.26,-5.37,1.63,.893)
  sign(floorCode(building,i+1),-6.7,half+1.26,-5.37,1.62,.893)
  box(-7.8,half+2.236,-5.33,3.99,.045,.219,ivory,'light')
  for(const s of [-1,1]){
    const x=-7.8+s*1.1,start=s===-1?0:half,z0=-2.5*s,end=start+half
    const mid=-7.8+s*.036,wall=-7.8+s*2.08
    for(let j=0;j<14;j++){
      const z=z0+(j+.5)*step*s,y=start+(j+1)*rise
      box(x,y-.085,z,2.2,.17,step,0xc6c5bb,'treads')
      box(x,y+.003,z-s*(step*.5-.048),2.1,.006,.049,j&&j<13?steel:honey)
      box(x,y-.051,z-s*(step*.5+.003),2.13,.055,.008,0xe1daca)
      if(j%3===0||j===13){
        rod(mid,y,z,mid,y+.897,z,.043,steel)
        rod(wall,y+.765,z,wall+s*.079,y+.765,z,.034,steel)
        rod(wall,y+.765,z,wall,y+.883,z,.031,steel)
      }
    }
    const slope=-s*Math.atan(h/10),length=Math.hypot(5,half)
    box(x,start+half*.5-.075,0,2.17,.105,length,0xacaea6,'enamel',0,slope)
    box(mid,start+half*.5+.49,0,.049,.764,length,alloy,'enamel',0,slope)
    for(const u of [mid,wall])rod(u,start+.95,z0,u,end+.95,-z0,.067,steel)
    rod(mid,start+.2,z0,mid,end+.2,-z0,.044,steel)
    rod(mid,start+.84,z0,mid,end+.84,-z0,.037,steel)
    box(mid,start+half*.5+.49,0,.052,.043,length,red,'enamel',0,slope)
  }
}

function pillars(art,h){
  const {box}=art
  box(2.2,h*.5,-9.03,15.6,h,.14,white,'plaster')
  box(10.03,h*.5,0,.14,h,18,white,'plaster')
  box(2.2,h*.5,9.03,15.6,h,.14,white,'plaster')
  box(2.2,-.08,5.74,15.6,.16,6.52,0xd7d3c6,'tile')
  for(const z of [3.13,5.95]){
    box(2.2,.004,z,15.54,.008,.083,steel)
    box(2.2,.005,z+.115,15.54,.01,.043,red)
  }
  for(const x of [-5.506,9.934])box(x,.083,-3.2,.05,.166,11.38,steel)
  for(const z of [-8.937,8.935])box(2.2,.083,z,15.49,.166,.045,steel)
  box(2.2,h-.2,4.5,15.55,.085,2.9,ash)
  for(const z of [3.26,5.76]){
    box(2.2,h-.25,z,15.5,.04,.125,alloy)
    box(2.2,h-.277,z,15.46,.024,.079,ivory,'light')
  }
  for(let i=0;i<13;i++){
    const x=-4.975+i*1.196
    box(x,h-.251,4.5,.019,.02,2.27,0x9ca9a5)
  }
}

function windows({box},h,design){
  const y0=.8,y1=h-.4,height=y1-y0
  for(const [start,end] of [[-5.34,3.76],[6.61,9.78]]){
    const width=end-start,count=Math.round(width/1.21),step=width/count
    box((start+end)/2,(y0+y1)/2,8.89,width,height,.135,steel)
    for(let i=0;i<count;i++){
      const x=start+(i+.5)*step
      box(x,(y0+y1)/2,8.815,step-.057,height-.09,.039,0xffffff,'window')
      box(x,y0+height*.175,8.786,step-.061,height*.31,.03,0x8fa6a7,'light')
      box(x,y0+height*.167,8.743,step-.074,height*.294,.027,0x7fa6b1,'glass')
      for(const s of [-1,1])box(x+s*(step*.5-.043),(y0+y1)/2,8.767,.025,height,.122,alloy)
      for(let j=0;j<3;j++)box(x,y0+.21+height*j*.063,8.722,step-.089,.018,.037,0xc4dbd8,'light')
      box(x,y0+height*.344+.067,8.715,.193,.046,.134,ink)
      box(x-.039,y0+height*.344+.099,8.643,.198,.027,.042,steel)
      box(x,y0+height*.344,8.755,step-.04,.069,.102,alloy)
      for(let j=0;j<5;j++)box(x,y1-.094-j*.098,8.728,step-.06,.023,.152,0xe6e8d9,'enamel',0,.3)
      if(design)box(x,(y0+y1)/2,8.704,.081,height,.146,white,'enamel',0,0,.109)
    }
    box((start+end)/2,y0-.042,8.768,width+.07,.084,.34,white)
  }
}

function ceiling(art,type,h,design,library){
  const {box,rod}=art
  const court=type==='court',show=type==='gallery',studio=design||type==='studio'
  box(2.2,h-.173,-3.26,15.6,.021,11.48,white)
  if(library){
    for(const x of [-2.78,2.2,7.18])for(const z of [-5.98,-.56]){
      box(x,h-.175,z,3.4,.035,3.4,0xbdbaa9,'disc')
      box(x,h-.207,z,3.21,.044,3.21,ivory,'disc')
      box(x,h-.235,z,2.86,.023,2.86,0xfdf7de,'skylight')
      box(x,h-.252,z,2.57,.016,2.57,0xdceffa,'skylight')
    }
    for(let j=0;j<10;j++)box(-4.74+1.54*j,h-.197,-3.2,.02,.023,11.32,0xc7c9bd)
  }else if(studio){
    for(let j=0;j<4;j++){
      const x0=-3.59+j*3.86
      for(let k=0;k<10;k++){
        const z=-8.32+k*1.06,offset=.66*Math.sin(k*.51),next=.66*Math.sin((k+1)*.51),a=Math.atan((next-offset)/1.06)
        const x=x0+(offset+next)*.5
        box(x,h-.249,z,.61,.19,1.113,white,'enamel',a)
        box(x,h-.351,z,.24,.02,1.126,ivory,'light',a)
      }
    }
  }else{
    for(let j=1;j<13;j++)box(-5.56+j*1.286,h-.192,-3.2,.023,.014,11.34,0x9da6a3)
    for(let j=1;j<10;j++)box(2.2,h-.193,-8.95+j*1.14,15.47,.015,.023,0x9da6a3)
    for(let i=0;i<5;i++){
      const x=-3.62+i*2.91
      if(show||court)box(x,h-.194,-3.2,.086,.059,11.29,steel)
      for(const z of [-7.2,-4.65,-2.1,.46]){
        if(show){
          box(x,h-.301,z,.154,.202,.154,steel,'post',0,.285)
          box(x,h-.397,z-.032,.131,.024,.131,ivory,'skylight',0,.285)
        }else{
          box(x,h-.211,z,1.115,.079,.45,steel)
          box(x,h-.258,z,1.064,.026,.421,ivory,'light')
        }
      }
    }
  }
  for(const x of [-4.9,8.99])for(const z of [-3.84,.29]){
    box(x,h-.182,z,.592,.044,.548,0xbcbfbb)
    for(let j=0;j<6;j++)box(x,h-.207,z+.073*(j-2.5),.482,.017,.023,steel)
  }
  if(['lecture','classroom','auditorium','seminar','meeting'].includes(type)){
    for(const x of type==='classroom'||type==='seminar'?[2.2]:[-1.68,6.08]){
      rod(x,h-.16,-3.36,x,h-.486,-3.36,.061,steel)
      box(x,h-.55,-3.36,.5,.155,.37,white,'cushion')
      box(x-.114,h-.56,-3.57,.092,.08,.083,ink,'post',0,quarter)
      box(x-.114,h-.56,-3.618,.062,.014,.062,0xc0e6ff,'skylight',0,quarter)
    }
  }
}

function courtLines({box,rod},h){
  const w=11.59,d=8.115,x=2.2,z=-3.2
  for(let j=0;j<43;j++)box(x,.002,-8.73+j*.267,15.39,.004,.011,0xb07a4b)
  for(const s of [-1,1]){
    box(x+s*w/2,.005,z,.053,.01,d,ivory)
    box(x,.005,z+s*d/2,w,.01,.054,ivory)
    box(x+s*3.31,.006,z,.044,.012,d-.02,honey)
    box(x,.006,z+s*3.16,w,.012,.038,honey)
  }
  box(x,.007,z,.05,.015,d,ivory)
  box(x,.008,z,2.31,.015,2.31,ivory,'disc')
  box(x,.0095,z,2.19,.017,2.19,red,'disc')
  for(const s of [-1,1]){
    const u=s===1?9.57:-5.16
    box(u,h-.626,z,.16,.91,1.62,white)
    box(u-s*.102,h-.655,z,.112,.42,.74,red)
    box(u-s*.159,h-.655,z,.045,.359,.65,white)
    box(u-s*.276,h-1.015,z,.535,.535,.535,red,'hoop')
    box(u-s*.097,h-1.015,z,.198,.064,.17,red)
    for(let j=0;j<12;j++){
      const a=j*pi/6,b=a+pi/6
      const x1=u-s*.276+.235*Math.cos(a),z1=z+.235*Math.sin(a)
      const x2=u-s*.276+.157*Math.cos(b),z2=z+.157*Math.sin(b)
      rod(x1,h-1.012,z1,x2,h-1.354,z2,.012,white)
    }
  }
}

function featureWall(art,sign,house,i,type,lang){
  const {box}=art,h=storeyHeight(house)
  const lecture=['classroom','lecture','auditorium','seminar','meeting'].includes(type)
  if(lecture){
    box(2.2,h*.45,-8.905,15.47,h*.9,.1,walnut,'wood')
    for(let j=0;j<58;j++)box(-5.21+.26*j,h*.45,-8.844,.029,h*.9,.024,0x78503b)
    const count=type==='classroom'||type==='seminar'?1:2
    for(const x of count===1?[2.2]:[-1.68,6.08]){
      const w=count===1?7.22:4.91,height=Math.min(2.78,h-1.17)
      box(x,.784+height/2,-8.779,w+.18,height+.135,.126,ink)
      box(x,.784+height/2,-8.699,w,height,.04,0xe5edea,'light')
      box(x,height+.919,-8.731,w+.354,.139,.24,alloy)
      box(x,.8,-8.654,w,.071,.053,red)
      sign(house.code+'    '+floorCode(house,i),x,.928+height*.49,-8.671,w*.47,.482,0,red)
      sign(roomName(house,i,lang),x,.516+height*.463,-8.67,w*.55,.271,0,ink)
      for(const s of [-1,1]){
        const u=x+s*(w/2+.52)
        box(u,h-.754,-8.7,.318,.58,.414,ink,'cushion')
        box(u,h-.816,-8.473,.193,.047,.193,steel,'post',0,quarter)
      }
    }
  }else if(['cafe','studio','workshop','office','fitness','reading','laboratory'].includes(type)){
    box(2.2,h-.532,-8.878,15.36,.49,.096,steel)
    box(2.2,h-.792,-8.846,15.34,.051,.089,ivory,'light')
    sign(roomName(house,i,lang),2.2,h-.54,-8.805,4.59,.408)
  }else{
    box(2.2,h*.48,-8.891,15.32,h*.92,.115,0xe2e1d8)
    for(let j=0;j<19;j++){
      const y=h*.413+Math.sin(.487*j)*.351
      box(-5.086+.798*j,y,-8.807,.73,Math.min(1.73,h*.47),.083,[0x7f182d,red,0xb0424d,0xd06157,0xd3a07d][j%5],'enamel',0,0,-.046)
    }
    box(2.2,h*.496,-8.74,6.92,.896,.064,ivory)
    sign(roomName(house,i,lang),2.2,h*.502,-8.698,6.2,.56,0,red)
  }
}

function exhibition({box,at},x,z,yaw,w,id){
  const h=w*.5,y=1.542
  at(x,z,yaw)
  box(0,y-.021,.009,w+.255,h+.26,.027,steel)
  box(0,y,.038,w+.226,h+.226,.065,walnut,'wood')
  box(0,y,.076,w+.152,h+.152,.022,ivory)
  box(0,y,.093,w,h,.004,0xffffff,'exhibit'+id)
  for(const sign of [-1,1]){
    box(sign*(w+.195)*.5,y,.093,.037,h+.222,.033,ink)
    box(0,y+sign*(h+.194)*.5,.094,w+.194,.037,.034,ink)
  }
  box(0,y+h*.5+.224,.071,w*.644,.044,.136,steel)
  box(0,y+h*.5+.199,.113,w*.628,.014,.057,0xffebbc,'light')
  box(w*.407,y-h*.5-.182,.028,.238,.081,.035,alloy)
  box(w*.376,y-h*.5-.177,.05,.06,.021,.012,ink)
  at()
}

function hall(art,sign,building,i,lang){
  const {box}=art,h=storeyHeight(building),type=roomType(building,i)
  const design=building.type==='design',library=building.type==='library'
  const timber=type==='court'||type==='cafe'||type==='auditorium',stone=design||type==='gallery'
  const level=floorCode(building,i),code=building.code||'PolyU'
  const name=building.names?.[lang]??building.names?.[0]??code
  pillars(art,h)
  windows(art,h,design)
  box(2.2,-.08,-3.26,15.6,.16,11.48,timber?0xe0b483:stone?0xe3e4de:library?0x80937b:0x596a71,timber?'wood':stone?'tile':'carpet')
  box(2.2,h-.173,5.74,15.6,.021,6.52,white)
  ceiling(art,type,h,design,library)
  featureWall(art,sign,building,i,type,lang)
  if(type==='court')courtLines(art,h)
  box(4.94,h*.496,8.885,1.624,h*.99,.143,red)
  sign(level,4.94,1.53,8.793,1.41,.774,pi)
  sign(code,4.94,2.211,8.794,1.166,.433,pi)
  box(9.918,1.647,4.44,.099,1.5,3.29,ink)
  box(9.842,2.322,4.44,.066,.088,3.195,red)
  sign(name,9.842,1.947,4.44,2.971,.313,-quarter)
  sign(roomName(building,i,lang),9.842,1.54,4.44,2.924,.347,-quarter)
  sign(code+'   '+level,9.842,1.154,4.44,2.1,.268,-quarter)
  box(-3.298,h-.455,4.57,.165,.403,2.099,red)
  sign(wording.stairs[lang],-3.203,h-.455,4.57,1.82,.341,quarter)
  box(-3.298,h-.259,4.57,.186,.024,2.12,steel)
  for(const z of [3.63,5.51])box(-3.298,h-.235,z,.059,.148,.059,steel)
  sign(name,-3.394,h-.455,4.57,1.927,.256,-quarter)
  const boards=furnishings(building,i).filter(a=>['partition','glass'].includes(a.kind)&&a.z===2.48).sort((a,b)=>a.x-b.x)
  if(boards.length){
    for(let j=1;j<boards.length;j++){
      const l=boards[j-1].x+boards[j-1].w*.5,r=boards[j].x-boards[j].w*.5,x=(l+r)/2
      const w=r-l
      box(x,h*.5+1.133,2.48,w,h-2.266,.157,white)
      box(x,2.444,2.563,w,.342,.044,red)
      sign(code+String(i).padStart(2,'0')+(j===1?'A':'B'),x,2.444,2.6,w*.867,.313)
      for(const side of [-1,1])box(x+side*(w*.5-.027),1.141,2.48,.058,2.282,.186,steel)
    }
    const mid=boards[1]
    box(mid.x,2.433,2.57,mid.w-.264,.376,.045,ink)
    sign(roomName(building,i,lang),mid.x,2.435,2.609,mid.w*.86,.337)
  }else{
    box(2.2,h-.463,2.425,5.672,.444,.147,red)
    sign(roomName(building,i,lang),2.2,h-.46,2.516,5,.402)
    for(const x of [-.3,4.7])box(x,h-.218,2.425,.043,.207,.043,steel)
  }
  const selection=(i+({library:3,design:1,academic:0,sport:2,gallery:1,office:2}[building.type]??building.id??0))%4
  if(boards.length){
    const broad=boards[0].w>boards[2].w?boards[0]:boards[2]
    exhibition(art,broad.x,2.559,0,2.48,selection)
  }else if(type!=='court')exhibition(art,-5.528,-3.51,quarter,2.88,selection)
  if(type!=='court')exhibition(art,9.958,-3.86,-quarter,2.86,(selection+1+(i%2))%4)
  let rack=0
  for(const piece of furnishings(building,i)){
    furniture(art,piece)
    if(type==='stacks'&&piece.kind==='bookcase'&&piece.z>-3){
      const u=piece.x,v=piece.z+piece.d*.5
      boxRack(art,sign,u,v,++rack,i)
    }
  }
  art.at()
}

function boxRack({at,box},sign,u,v,j,level){
  at()
  box(u,1.596,v+.017,.58,.405,.034,ink)
  box(u,1.847,v+.017,.58,.05,.034,red)
  sign(level+' · '+String(j).padStart(2,'0'),u,1.602,v+.044,.472,.214)
}

function furniture(art,a){
  const {box,rod,at,shadow}=art,{x,z,h,kind,yaw,shade,style}=a
  at(x,z,yaw)
  const turned=Math.abs(Math.sin(yaw))>.5,w=turned?a.d:a.w,d=turned?a.w:a.d
  const sides=[-1,1],pick=list=>list[shade%list.length]
  if(kind==='partition'||kind==='display'||kind==='glass'){
    const wide=kind==='display'
    if(kind==='glass'){
      box(0,h/2,0,w-.055,h-.062,d-.064,0x7bb3c5,'glass')
      const count=Math.max(1,Math.round(w/1.22))
      for(let j=0;j<=count;j++)box((j/count-.5)*(w-.044),h*.5,0,.044,h,d,steel)
      for(const y of [.094,2.208,h-.08])box(0,y,0,w,.062,d-.005,steel)
      for(let j=0;j<5;j++)box(0,.974+.06*j,0,w,.028,d-.055,0xc0d5d2)
      box(0,1.298,0,w,.058,d-.05,red)
    }else{
      box(0,h/2,0,w,h,d,wide?ivory:ash,'plaster')
      box(0,.079,0,w,.158,d+.009,steel)
      for(const s of sides){
        box(0,h-.236,s*(d*.5+.006),w,.138,.026,wide?steel:red)
        if(wide){
          box(0,1.61,s*(d*.5+.03),w*.807,1.42,.059,ink)
          box(0,1.61,s*(d*.5+.064),w*.778,1.367,.018,0xe7e0cc)
          for(let k=0;k<8;k++)box((k-3.5)*w*.081,1.61+.184*Math.sin(k),s*(d*.5+.082),w*.069,.73,.032,bookTones[(k+shade)%12],'enamel',0,0,-.239)
        }
      }
    }
    return
  }
  shadow(.035,.052,w*1.34+.229,d*1.32+.293)
  function legs(height,thickness=.054,material=steel){
    for(const s of sides)for(const t of sides){
      const x=s*(w*.5-.09),z=t*(d*.5-.08)
      box(x,height*.5,z,thickness,height,thickness,material)
      box(x,.035,z,thickness+.013,.07,thickness+.013,ink)
      shadow(x,z,.198,.166)
    }
  }
  function monitor(x,y,z){
    box(x,y+.013,z,.287,.024,.172,steel)
    box(x,y+.146,z-.019,.059,.278,.062,steel)
    box(x,y+.298,z,.582,.349,.061,ink,'cushion',0,-.067)
    box(x,y+.299,z+.034,.536,.296,.008,0x26495d,'light',0,-.067)
    box(x-.13,y+.326,z+.045,.18,.028,.009,0x88cbc5,'light')
    for(let k=0;k<5;k++){
      const span=.044+.052*((shade+k)%4)
      box(x-.215+span*.5,y+.291-k*.017,z+.05,span,.006,.01,0x73abb4,'light')
    }
    box(x+.115,y+.283,z+.049,.197,.152,.008,0x264050,'light')
    box(x+.152,y+.306,z+.056,.077,.065,.012,0x56908d,'light')
    box(x+.213,y+.145,z+.056,.012,.006,.008,0xa9edda,'light')
    box(x,y+.016,z+.239,.393,.029,.133,steel)
    for(let j=0;j<3;j++)box(x,y+.032,z+.194+j*.038,.361,.008,.021,ink)
    box(x+.267,y+.027,z+.239,.058,.048,.085,ink,'cushion')
  }
  function studyModel(u,v,scale=1){
    box(u,v+.021,0,.86*scale,.042,.692*scale,0xc6bb9f)
    for(let j=0;j<5;j++){
      const y=scale*(.133+.04*Math.sin(j*.87+shade))
      const dx=u+.137*scale*(j-2)
      box(dx,v+.045+y*.5,.068*Math.cos(j),.118*scale,y,.39*scale,ivory,'enamel',.09*j)
      box(dx,v+.051+y,.068*Math.cos(j),.123*scale,.019,.4*scale,j===2?red:white,'enamel',.09*j)
    }
  }
  switch(kind){
    case 'chair':{
      const color=style===2?red:style===1?pick([red,0xc25245,0x976351,0x713541,0xc4764b]):style===3?ivory:pick([teal,0x47737e,0x336077,0x3c6974])
      const padded=style===1||style===2
      if(padded){
        box(0,.052,0,.349,.101,.28,ink,'cushion')
        box(0,.244,0,.124,.38,.137,steel)
        for(const s of sides){
          box(s*.23,.433,.017,.034,.287,.064,ink)
          box(s*.23,.58,.01,.054,.052,.373,walnut,'cushion')
        }
      }else legs(.434,.036)
      box(0,.427,0,.447,.096,.456,color,'cushion')
      box(0,.63,.178,.45,.39,.112,color,'cushion',0,.122)
      if(!padded)box(0,.69,.242,.19,.031,.016,steel,'cushion')
      break
    }
    case 'lectern':
      box(0,.044,0,w,.088,d,ink)
      box(0,.496,0,w-.18,.871,d-.086,walnut,'wood')
      box(0,.903,0,w,.088,d,white)
      box(0,.596,d*.5-.023,w-.315,.307,.086,red)
      box(.22,1.033,-.094,.478,.254,.047,steel,'cushion',0,.258)
      rod(-.405,.938,.135,-.406,1.128,-.059,.026,ink)
      box(-.406,1.135,-.072,.052,.063,.105,ink,'cushion')
      break
    case 'table':
    case 'desk':
    case 'computer':
    case 'carrel':
    case 'worktable':{
      const round=kind==='table'&&style===2
      const top=Math.min(h,.766)
      if(round){
        box(0,.047,0,.708,.083,.708,steel,'disc')
        box(0,top*.5,0,.113,top,.113,alloy,'post')
        box(0,top-.037,0,w,.074,d,oak,'disc')
      }else{
        legs(top-.04,kind==='worktable'?.08:.052,steel)
        box(0,top-.08,0,w-.105,.073,d-.118,steel)
        box(0,top-.033,0,w,.066,d,kind==='desk'||kind==='computer'&&!style?white:oak,'wood')
        if(kind==='desk'){
          box(0,.568,-d*.41,w-.273,.257,.033,style?ink:ash)
          for(const s of sides){
            box(s*w*.334,.084,0,.096,.092,d-.02,steel)
            box(s*w*.334,.389,0,.061,.644,.055,alloy)
            box(s*w*.334,.767,-d*.34,.129,.021,.074,ink)
          }
          if(shade%3===1){
            box(.301,.783,0,.41,.019,.273,red,'enamel',-.08)
            box(.305,.795,0,.394,.015,.255,ivory,'enamel',-.08)
          }
        }
        if(kind==='computer'||kind==='carrel'){
          for(const s of sides)if(kind==='computer')monitor(s*.787,top,-.119)
          if(kind==='carrel'){
            box(0,1.006,-.402,w,.485,.045,honey)
            for(const u of [-1.563,0,1.563])box(u,1.004,0,.056,.491,d,honey)
            box(-.748,.802,-.11,.52,.067,.293,teal,'wood')
            box(-.753,.84,-.11,.453,.018,.293,ivory)
          }else if(style)box(0,1.013,-.398,w,.472,.043,teal)
        }
        if(kind==='worktable'){
          studyModel(-.62,top)
          if(style){
            box(.743,top+.042,.047,.675,.083,.637,ink)
            box(.743,top+.537,.047,.675,.042,.637,steel)
            for(const s of sides)for(const t of sides)box(.743+s*.319,top+.286,.047+t*.293,.036,.493,.039,alloy)
            box(.743,top+.3,.047,.651,.438,.59,0x488293,'glass')
            box(.743,top+.358,.047,.067,.303,.13,red)
          }else{
            box(.662,top+.017,.074,.989,.031,.66,teal)
            for(let j=0;j<3;j++)box(.662,top+.047+j*.045,.074,.82,.042,.522,ivory,'enamel',.12*j)
          }
        }
      }
      break
    }
    case 'bookcase':{
      const n=Math.round(w/1.1),rows=5,span=w/n
      box(0,.091,0,w,.182,d,steel)
      for(let j=0;j<=n;j++)box((j-n*.5)*(w-.06)/n,h*.5,0,.059,h,d,ash)
      for(let j=0;j<=rows;j++)box(0,.151+j*(h-.181)/rows,0,w,.061,d,white)
      for(let k=0;k<rows;k++)for(let j=0;j<n;j++){
        const count=8+(shade+j+2*k)%3,bw=(span-.113)/count,base=.182+k*(h-.181)/rows
        for(let t=0;t<count;t++){
          const u=-w*.5+j*span+.055+bw*(t+.5),q=(t*7+shade+j*3+k*5+t*k*13+shade*j*3)%97
          const height=.207+.015*(q%7),depth=d-.06-.012*(q%3)
          box(u,base+height*.5,0,bw*.94,height,depth,bookTones[q%bookTones.length])
          if(q%3===0)box(u,base+.062,0,bw*.84,.029,depth+.007,0xdcc7ac)
          if(q%2===1){
            box(u,base+height-.04,0,bw*.74,.012,depth+.009,0xdec8a1)
            box(u,base+height-.061,0,bw*.58,.006,depth+.009,0xdec8a1)
          }
        }
      }
      break
    }
    case 'locker':
    case 'cabinet':{
      const locker=kind==='locker',count=Math.max(2,Math.round(w/(locker?.46:.76))),span=(w-.054)/count
      box(0,.092,0,w,.184,d-.039,steel)
      box(0,h*.5+.061,-.029,w,h-.123,d-.058,locker?ink:walnut,locker?'enamel':'wood')
      for(let j=0;j<count;j++){
        const x=(j-(count-1)/2)*span
        const tone=locker?[teal,steel,red,0x326b80][(j+shade)%4]:style===3?ash:style===1?white:oak
        box(x,h*.5+.071,d*.5-.034,span-.021,h-.193,.058,tone,locker?'enamel':'wood')
        box(x+span*.292,h*.535,d*.5-.004,.035,.154,.03,steel)
        if(locker){
          for(let k=0;k<3;k++)box(x,h-.153-k*.053,d*.5-.004,span*.55,.024,.01,ink)
          box(x,h-.385,d*.5-.004,span*.317,.09,.01,ivory)
        }else box(x,h*.72,d*.5-.004,span-.05,.021,.01,steel)
      }
      if(style===2)for(let k=0;k<6;k++)box((k-2.5)*1.501,1.482,d*.5+.025,1.403,.543,.018,ink)
      break
    }
    case 'sofa':{
      const color=pick([moss,red,teal,0x847668])
      box(0,.172,0,w-.14,.274,d-.088,ink,'cushion')
      box(0,.57,-d*.342,w,h-.232,.234,color,'cushion',0,-.108)
      for(const s of sides)box(s*(w*.5-.092),.41,0,.184,.469,d,color,'cushion')
      const count=Math.round(w/.93),span=(w-.381)/count
      for(let j=0;j<count;j++)box((j-(count-1)*.5)*span,.373,.08,span-.018,.196,d-.195,color,'cushion')
      break
    }
    case 'bench':
      for(const s of sides){
        box(s*w*.326,h*.425,0,.109,h*.851,d-.12,steel)
        box(s*w*.326,.026,0,.27,.049,d-.099,ink)
      }
      for(let j=0;j<5;j++)box(0,h-.048,(j-2)*d*.198,w,.096,d*.183,style?steel:oak,'wood')
      break
    case 'counter':
      box(0,.061,0,w,.122,d-.165,ink)
      box(0,.596,0,w-.174,1.071,d-.085,walnut,'wood')
      for(let j=1;j<40;j++)box((j-20)*w/40,.599,d*.499,.048,.932,.086,oak,'wood')
      box(0,1.07,0,w,.104,d,0xebe5d5,'tile')
      for(const s of sides){
        box(s*3.29,1.147,0,.377,.076,.313,steel)
        box(s*3.29,1.207,0,.492,.139,.082,ink,'cushion',0,.152)
      }
      for(let j=0;j<12;j++)box((j-5.5)*.211,1.2,-.13,.104,.147,.104,j%2?red:ivory,'post')
      break
    case 'planter':
      box(0,.3,0,.452,.564,.452,0xe1dfd1,'disc')
      box(0,.535,0,.494,.043,.494,alloy,'disc')
      box(0,.582,0,.406,.021,.406,0x433730,'disc')
      for(let j=0;j<11;j++){
        const yaw=j*2.4+shade,tilt=.25+(j%4)*.24,height=.491+.069*(j%5)
        box(.133*Math.sin(yaw),.646+height*.448,.133*Math.cos(yaw),.136,height,.071,[moss,0x658454,0x285949,0x80a55a][j%4],'leaf',yaw,tilt)
      }
      break
    case 'plinth':
      box(0,.056,0,w-.066,.112,d-.066,steel)
      box(0,.5,0,w,.865,d,white)
      box(0,.939,0,w,.049,d,ivory)
      if(style===0){
        for(let j=0;j<11;j++)box(0,1+j*.082,0,.761,.06,.477,j%2?red:walnut,'wood',j*.24)
      }else if(style===1){
        box(0,1.264,0,.714,.607,.71,steel,'leaf')
        box(0,1.645,0,.479,.505,.494,red,'leaf')
        box(0,1.548,0,.917,.052,.908,honey,'disc',0,.499)
      }else{
        for(let j=0;j<9;j++)box((j-4)*.101,1.218+.164*Math.sin(j*.36),0,.068,.448+.351*Math.sin(j*.36),.544,j%2?alloy:ivory,'enamel',j*.075)
      }
      break
    case 'treadmill':
      box(0,.134,0,w,.231,d,steel,'cushion')
      box(0,.239,.038,w-.184,.084,d-.23,ink,'cushion')
      for(const s of sides){
        rod(s*.403,.163,-.65,s*.403,1.161,-.85,.084,alloy)
        rod(s*.403,.994,-.802,s*.403,.947,-.133,.086,ink)
      }
      box(0,1.163,-.857,.943,.184,.39,steel,'cushion',0,.418)
      box(0,1.26,-.827,.375,.103,.222,0x2d5265,'cushion',0,.418)
      box(0,1.233,-.651,.082,.064,.057,red)
      break
  }
}
