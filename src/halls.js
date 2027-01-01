import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {furnishings,roomName,roomType,storeyHeight} from './floorplan.js'
import {languageIndex} from './language.js'
import {maps} from './maps.js'
import {grained,bounce,partitionGlass,displayAtlas,lacquer} from './interior-light.js'
import {campusWindows} from './campus-windows.js'
import {signAtlas,signFont} from './wayfinding.js'
import {bayType,deskLabels,displayBay} from './display-bays.js'

const counterDetails=new Set(['glass','shadow','panels','spines0','leaf'])

export function createHalls(){
  const group=new T.Group()
  const sun=new T.DirectionalLight(0xfff2de,1.42)
  sun.position.set(8,13,5)
  group.name='PolyU interiors'
  group.add(new T.HemisphereLight(0xfff8eb,0xe3efff,2.04),sun,sun.target)
  const kit=workshop(),layers=new Map()
  let current=null,lang=-1,center=-1,disposed=false,standby=null,atlas=null
  function release(layer){
    layer.removeFromParent()
    layer.traverse(mesh=>{
      if(mesh.isInstancedMesh)mesh.dispose()
      else if(mesh.isMesh){
        if(mesh.material!==atlas?.material){
          mesh.material.map?.dispose()
          mesh.material.dispose()
        }
        mesh.geometry.dispose()
      }
    })
  }
  function discard(){
    if(!standby)return
    for(const layer of standby.layers)release(layer)
    standby=null
  }
  function attach(layer){
    layers.set(layer.userData.level,layer)
    group.add(layer)
  }
  function switchHouse(house,locale){
    const reuse=lang===locale&&standby?.house===house?standby.layers:null
    if(reuse)standby=null
    else discard()
    if(center===0&&lang===locale&&current!==house)standby={house:current,layers:[]}
    for(const [i,layer] of layers){
      if(standby&&i<2){
        layer.removeFromParent()
        standby.layers.push(layer)
      }else release(layer)
    }
    layers.clear()
    if(reuse)for(const layer of reuse)attach(layer)
    if(lang!==locale){
      atlas?.dispose()
      atlas=locale<0?null:signAtlas(locale,wording)
    }
    current=house;lang=locale;center=-1
  }
  function allocate(house,i){
    const layer=new T.Group(),stair=new T.Group(),room=new T.Group()
    const {sign,finish}=signage(layer,atlas)
    const core=drawing(kit,stair)
    stairwell(core,sign,house,i,lang)
    core.finish()
    if(!i)layer.userData.cases=stair.children.filter(mesh=>counterDetails.has(mesh.name))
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
    layer.traverse(o=>{
      o.updateMatrix()
      o.matrixAutoUpdate=false
    })
    return layer
  }
  function cached(house,i){
    return lang===languageIndex()&&(house===current&&layers.has(i)||standby?.house===house&&standby.layers.some(l=>l.userData.level===i))
  }
  function prefetch(house,i,upload){
    if(disposed||!house?.floors||i<0||i>house.floors||cached(house,i))return
    const locale=languageIndex()
    if(lang!==locale)switchHouse(null,locale)
    const layer=allocate(house,i)
    layer.traverse(o=>{
      if(o.isInstancedMesh)o.computeBoundingSphere()
      else if(o.isMesh)o.geometry.computeBoundingSphere()
    })
    upload?.(layer)
    if(house===current&&Math.abs(center-i)<=2){
      layer.visible=false
      attach(layer)
    }else{
      if(standby?.house!==house||standby.layers.length===2)discard()
      standby??={house,layers:[]}
      standby.layers.push(layer)
    }
    return layer
  }
  function samples(){
    const sample=new T.Group(),white=new T.Color()
    for(const model of Object.values(kit.models)){
      const mesh=new T.InstancedMesh(...model,1)
      mesh.setColorAt(0,white)
      sample.add(mesh)
    }
    group.add(sample)
    return ()=>{
      sample.removeFromParent()
      for(const mesh of sample.children)mesh.dispose()
    }
  }
  function reset(){group.visible=false}
  function update(house,eye,level){
    if(disposed||!house||!house.floors)return reset()
    const locale=languageIndex(),h=storeyHeight(house),elevation=(eye?.y??house.base)-house.base
    const i=Math.min(house.floors,Math.max(0,Number.isInteger(level)?level:Math.floor(elevation/h)))
    if(house===current&&lang===locale&&center!==i&&standby?.house===house){
      for(const layer of standby.layers)attach(layer)
      standby=null
    }
    if(house!==current||lang!==locale){
      switchHouse(house,locale)
      kit.height.value=h
      kit.view.anchor(house)
      group.position.set(house.plan.x,house.base,house.plan.z)
      group.rotation.y=house.plan.yaw
    }
    group.visible=true
    if(center!==i){
      center=i
      if(i>1)discard()
      for(const [j,layer] of layers){
        if(Math.abs(i-j)>2){release(layer);layers.delete(j)}
        else layer.visible=Math.abs(i-j)<=1
      }
      for(let j=Math.max(i-1,0);j<=Math.min(i+1,house.floors);j++)if(!layers.has(j))attach(allocate(house,j))
    }
    for(const [j,layer] of layers){
      const room=layer.children[1]
      room.visible=i===j||elevation>j*h-.21&&elevation<(j+1)*h+.21
      if(j===0)for(const mesh of layer.userData.cases)mesh.visible=room.visible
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
  return {group,update,reset,dispose,cached,prefetch,samples,climate:kit.view.update}
}

const pi=Math.PI,quarter=pi/2,red=0xa02337,ivory=0xfffcf1,white=0xf3f2e8,alloy=0xa5b1b2,steel=0x445359,ink=0x202c35
const walnut=0xb98152,oak=0xdfb884,ash=0xdee4df,moss=0x536f5d,teal=0x1c767a,honey=0xf1b633
const bookTones=[red,0xcebea6,0x566472,0x7c9a94,0x344858,honey,0xd47647,0x897564,0xe4dece,0x2f6b63,0x566672,0xc39984]

function workshop(){
  const flat=lacquer(),light=new T.MeshBasicMaterial({toneMapped:false})
  const glass=partitionGlass()
  const shade=new T.PlaneGeometry(1,1,6,6).rotateX(-quarter)
  const pos=shade.attributes.position,rgba=[]
  for(let i=0;i<pos.count;i++){
    const dist=Math.hypot(pos.getX(i)*2,pos.getZ(i)*2)
    rgba.push(1,1,1,Math.max(0,1-dist*dist)**2*.475)
  }
  shade.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  const cube=new T.BoxGeometry(),round=new RoundedBoxGeometry(1,1,1,1,.16)
  const tube=new T.CylinderGeometry(.5,.5,1,12),disc=new T.CylinderGeometry(.5,.5,1,40)
  const frond=new T.PlaneGeometry(1,1,4,8),vertices=frond.attributes.position
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),t=vertices.getY(i)+.5
    const curl=t*t*(.64-.27*t)+.061*Math.sin(5*t)
    vertices.setXYZ(i,x*.926+.036*t*Math.sin(4*t),t-.5-.123*t*t*t,curl-.79*Math.abs(x))
  }
  frond.computeVertexNormals()
  const leafSurface=new T.MeshLambertMaterial({map:maps.fern??null,alphaTest:.44,side:T.DoubleSide})
  const view=campusWindows()
  const hoop=new T.TorusGeometry(.467,.033,7,28).rotateX(quarter)
  const models={
    frond:[frond,leafSurface],window:[cube,view.material],hoop:[hoop,flat],
    reliefs:[new T.PlaneGeometry(),displayAtlas('reliefs',.5)],
    folio:[new T.PlaneGeometry(),displayAtlas('folio',.5)],panels:[new T.PlaneGeometry(),displayAtlas('panels',.526)],
    enamel:[cube,flat],treads:[cube,grained('limestone',1.4,0,5,2.4)],tile:[cube,grained('textiles',.667,1.66,2)],
    wood:[cube,grained('wood',.812,0,3,1.7)],carpet:[cube,grained('textiles',1.09,2,1)],plaster:[cube,grained('concrete',.57,0,0,1.13)],
    acoustic:[cube,grained('acoustic',1.04,0,4,1.02)],glass:[cube,glass],light:[cube,light],post:[tube,flat],disc:[disc,flat],skylight:[disc,light],
    cushion:[round,flat],leaf:[new T.SphereGeometry(.5,7,5),flat],
    shadow:[shade,new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,toneMapped:false})]
  }
  for(const [name,key] of [['spines','spines'],['art','studies']]){
    const paper=new T.MeshLambertMaterial({map:maps[key]??null})
    for(let i=0;i<2;i++){
      const plane=new T.PlaneGeometry(),uv=plane.attributes.uv
      for(let k=0;k<uv.count;k++)uv.setXY(k,.003+.994*uv.getX(k),.503-.5*i+.494*uv.getY(k))
      models[name+i]=[plane,paper]
    }
  }
  const height={value:4}
  const gloss=new Map([[leafSurface,.34],[flat,.512],[models.tile[1],1.24],[models.wood[1],.745],[models.treads[1],.24]])
  for(const material of new Set(Object.values(models).map(m=>m[1])))if(material.isMeshLambertMaterial)bounce(material,height,view,gloss.get(material)??.038)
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
  return {models,color,dispose,height,buffer,view}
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
    if(key==='folio'||key==='panels'||key==='reliefs'){
      batch.tones[i*3]=tone&1
      batch.tones[i*3+1]=tone<2?1:0
      batch.tones[i*3+2]=key==='folio'?.866:.963
    }else kit.color(tone).toArray(batch.tones,i*3)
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

function signage(node,atlas){
  const signs=node.userData.signs=[]
  function sign(text,x,y,z,w,h,yaw=0,tone=ivory){
    signs.push({text,x,y,z,w,h,yaw,tone})
  }
  function finish(){
    if(!globalThis.document?.createElement||!signs.length)return
    const shared=atlas?.mesh(signs)
    if(shared){
      shared.renderOrder=3
      shared.name='Wayfinding'
      node.add(shared)
      return
    }
    const canvas=document.createElement('canvas'),pen=canvas.getContext('2d')
    if(!pen)return
    const font=signFont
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
  ...deskLabels,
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
  box(x,.009,z-.275,w*2,.018,.48,steel,'tile')
  for(let i=0;i<4;i++)box(x,.019,z-.45+i*.079,w*2-.068,.003,.018,alloy)
}
function lobbyEnds(art,sign,building,h,lang,accent,lining,trim){
  const {box,rod}=art,{entry,left,right,end}=building.plan
  if(right-left<4.45)return
  const top=h-.354,height=top-.239,y=(top+.239)*.5
  for(const [door,z,side] of [[-7.8,9,1],[entry,end,-1]]){
    const yaw=side===1?0:pi
    const v=depth=>z+side*depth
    for(const dir of [-1,1]){
      const start=door+dir*1.25
      const span=(dir<0?start-left:right-start)-.144
      if(span<1.18)continue
      const u=d=>start+dir*d
      const x=u(span*.5)
      box(x,.1,v(.079),span,.2,.037,steel)
      box(x,y,v(.078),span,height,.044,ink)
      box(x,top-.026,v(.118),span,.054,.052,trim)
      box(x,top-.074,v(.131),span-.055,.032,.027,0xffe3b4,'light')
      const board=Math.min(span,Math.max(2.2,Math.min(3.489,span*.425)))
      const center=u(board*.5)
      box(center,y,v(.109),board-.038,height-.047,.027,accent)
      const mid=Math.min(1.561,y)
      sign(building.code,center,mid+.426,v(.127),board-.226,.718,yaw)
      sign(building.names?.[lang]??building.code,center,mid-.118,v(.127),board-.269,.24,yaw)
      box(center,mid-.365,v(.124),board*.696,.017,.012,trim)
      const label=side>0?wording.stairs:wording.street
      sign(label[lang],center+dir*.157,mid-.632,v(.127),board*.56,.228,yaw)
      const tip=center-dir*Math.min(.534,board*.338)
      const back=tip+dir*.248
      rod(tip,mid-.632,v(.127),back,mid-.632,v(.127),.036,ivory)
      for(const s of [-1,1])rod(tip,mid-.632,v(.127),tip+dir*.107,mid-.632+s*.097,v(.127),.034,ivory)
      const rest=span-board
      if(rest<.2)continue
      const ribs=Math.ceil(rest/.146),step=rest/ribs
      for(let j=0;j<ribs;j++){
        box(u(board+(j+.5)*step),y,v(.116),step*.748,height-.08,.039,lining,'wood')
      }
      if(rest<2.39)continue
      const count=Math.min(4,Math.max(1,Math.round(rest/5)))
      for(let j=0;j<count;j++){
        const a=u(board+(j+.5)*rest/count)
        const size=Math.min(rest/count-.405,(height-.43)*2,4.49)
        const pattern=(building.id+(side<0?2:0)+j)%4
        box(a,y,v(.143),size+.093,size*.5+.093,.029,steel)
        box(a,y,v(.158),size+.036,size*.5+.036,.015,trim)
        box(a,y,v(.168),size,size*.5,.004,pattern,'reliefs',yaw)
        box(a,y+size*.25+.104,v(.151),size*.691,.061,.058,ink)
        box(a,y+size*.25+.07,v(.165),size*.657,.014,.031,ivory,'light')
      }
    }
  }
}

function passage(art,sign,building,h,lang){
  const {box}=art,{left,right,end,entry}=building.plan
  const w=right-left,d=end-9,x=(left+right)*.5,z=(9+end)*.5
  doorway(art,sign,-7.8,9,1.1,h,Math.min(-10,left),Math.max(-5.6,right),wording.street[lang],building.code+'   '+wording.stairs[lang])
  doorway(art,sign,entry,end,1.1,h,left,right,wording.street[lang])
  box(x,-.08,z,w,.16,d,0xd1cbbc,'tile')
  box(x,h-.08,z,w,.16,d,0xe1e6dc,'plaster')
  const bands=Math.max(1,Math.round(d/3.72)),runs=Math.max(1,Math.round(w/3.61))
  const library=building.type==='library',studio=building.type==='design'
  const technical=building.type==='lab',sports=building.type==='sport'
  const accent=library?red:studio?ink:technical?0x11556a:sports?0x3e6759:building.type==='office'?0x4b5562:0x873138
  const lining=studio?0xd3e2e6:technical?0x9bb8be:library?0xdfba89:0xc79c70
  const trim=studio||technical?alloy:0xbf9654
  lobbyEnds(art,sign,building,h,lang,accent,lining,trim)
  const pitch=d/bands,main=building.id??0
  for(const side of [-1,1]){
    const u=x+side*w*.5
    const inward=-side*quarter
    if(side<0)box(u+side*.055,h*.5,z,.11,h,d,ivory,'plaster')
    let prints=0
    box(u-side*.014,.087,z,.032,.174,d,steel)
    box(u-side*.024,.556,z,.048,.756,d,lining,studio||technical?'enamel':'wood')
    box(u-side*.035,.932,z,.075,.051,d,steel)
    box(u-side*.051,.952,z,.083,.023,d,trim)
    box(u-side*.034,h-.392,z,.088,.248,d,steel)
    box(u-side*.084,h-.519,z,.082,.026,d,0xffefcc,'light')
    box(u-side*.282,.004,z,.044,.008,d,accent)
    box(u-side*.354,.004,z,.027,.008,d,trim)
    for(let i=0;i<bands;i++){
      const v=9+(i+.5)*pitch
      const length=pitch-.485,major=i===(side<0?0:bands-1)
      const bay=side>0&&bayType(building,bands,i)
      if(side>0&&!bay)box(u+.055,h*.5,v,.11,h,pitch,ivory,'plaster')
      const frame=Math.min(2.422,length-.134,(h-1.756)*1.84),height=frame*.5
      const centre=1.064+height*.5
      const top=h-.557
      const print=!major&&((i+side+1)%3!==1||bands<=3)
      if(bay){
        displayBay(art,sign,bay,u,v,pitch,h,main+i,accent,lining,lang,dressForm)
      }else if(print){
        const artSlot=(main+prints+++(side>0?2:0))%4
        const inset=w>4.45&&bands>=6&&prints%3===2
        box(u-side*.023,centre,v,.055,height+.148,frame+.148,steel)
        box(u-side*.066,centre,v,.036,height+.096,frame+.096,ivory)
        box(u-side*.086,centre,v,frame,height,.003,artSlot,inset?'reliefs':'folio',inward)
        box(u-side*.067,centre+height*.5+.175,v,.142,.062,frame*.583,steel)
        box(u-side*.094,centre+height*.5+.136,v,.079,.019,frame*.56,0xffe2be,'light')
        for(const j of [-1,1])box(u-side*.075,centre,v+j*(frame*.5+.067),.071,height+.16,.022,trim)
      }else{
        box(u-side*.026,(top+.99)*.5,v,.061,top-.99,length,major?accent:0x424a50)
        if(major){
          box(u-side*.068,1.235,v,.032,.04,length*.73,trim)
          sign(building.code+'    G/F',u-side*.068,1.955,v,Math.min(1.74,length-.24),.432,inward)
          sign(building.names?.[lang]??building.code,u-side*.068,1.525,v,Math.min(2.11,length-.31),.213,inward)
        }else{
          const count=Math.ceil(length/.139)
          for(let j=0;j<count;j++){
            const offset=length*((j+.5)/count-.5)
            box(u-side*.081,(top+.99)*.5,v+offset,.074,top-.99,length/count*.676,lining,studio?'enamel':'wood',studio?side*.271:0)
          }
        }
      }
      for(const j of [-1,1]){
        const wall=v+j*(pitch*.5-.124)
        box(u-side*.028,(h-.358)*.5,wall,.059,h-.381,.068,alloy)
        if(j<0)box(u-side*.065,1.684,wall,.048,1.069,.019,0xffe7c5,'light')
      }
    }
  }
  for(let i=0;i<bands;i++)for(let j=0;j<runs;j++){
    const u=left+(j+.5)*w/runs,v=9+(i+.5)*d/bands
    const size=Math.min(1.88,d/bands-.38)
    box(u,h-.207,v,.51,.088,size,alloy)
    box(u,h-.257,v,.433,.024,size-.092,ivory,'light')
  }
  for(let j=0;j<=runs;j++){
    const u=left+.055+(w-.11)*j/runs
    box(u,h-.196,z,.044,.072,d,steel)
    if(j&&j<runs)box(u,h-.237,z,.016,.023,d,0xffefcf,'light')
  }
  for(let i=0;i<bands;i++){
    const v=9+i*pitch+.076
    box(x,h-.225,v,w-.2,.123,.068,alloy)
    box(x,h-.302,v,w-.243,.044,.053,steel)
    if(w>6){
      const route=-7.8+(entry+7.8)*(i+.5)/bands
      const y=h-.641
      const distance=v+pitch*.486
      if(i===Math.floor(bands*.5)||i%4===2){
        for(const s of [-1,1])box(route+s*.9,h-.301,distance,.029,.297,.043,alloy)
        box(route,y,distance,2.297,.446,.102,accent)
        box(route,y-.215,distance,2.291,.022,.115,trim)
        sign(building.code+'    '+wording.stairs[lang],route,y,distance+.056,1.97,.269)
        sign(wording.street[lang],route,y,distance-.056,1.833,.269,pi)
      }
    }
  }
  const inset=Math.min(d*.38,1.34)
  const dx=entry+7.8,dz=d-2*inset
  for(const [u,v] of [[-7.8,9+inset*.5],[entry,end-inset*.5]])box(u,.006,v,.133,.012,inset,teal)
  const distance=Math.hypot(dx,dz),angle=Math.atan2(dx,dz)
  box(x,.005,z,.141,.01,distance,teal,'enamel',angle)
  box(x,.011,z,.055,.003,distance,0xabe0d3,'enamel',angle)
  if(w>5){
    for(const offset of [-.55,.55]){
      box(x+offset*Math.cos(angle),.005,z-offset*Math.sin(angle),.037,.01,distance,trim,'enamel',angle)
    }
  }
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

function pillars(art,h,finish){
  const {box}=art,{band,design,type}=finish
  const sports=type==='court'||type==='fitness'
  const wall=type==='fitness'?0x9ccac5:sports?0xc9dfcd:type==='auditorium'?0xdcd2c2:design?ivory:white
  box(2.2,h*.5,-9.03,15.6,h,.14,wall,'plaster')
  box(10.03,h*.5,0,.14,h,18,wall,'plaster')
  box(2.2,h*.5,9.03,15.6,h,.14,white,'plaster')
  box(2.2,-.08,5.74,15.6,.16,6.52,design?0xe3e5df:0xd7d3c6,'tile')
  for(const z of [3.13,5.95]){
    box(2.2,.003,z,15.54,.006,.054,steel)
    box(2.2,.004,z+.094,15.54,.008,.08,band)
  }
  for(const x of [-5.506,9.934])box(x,.083,-3.2,.05,.166,11.38,steel)
  for(const z of [-8.937,8.935])box(2.2,.083,z,15.49,.166,.045,steel)
  box(9.934,.083,5.67,.05,.166,6.35,steel)
  box(2.2,h-.21,4.5,15.55,.085,2.9,design?white:ash,'acoustic')
  for(const z of [3.26,5.76]){
    box(2.2,h-.263,z,15.5,.04,.125,alloy)
    box(2.2,h-.29,z,15.46,.024,.079,ivory,'light')
  }
  for(let j=0;j<13;j++){
    const x=-4.975+j*1.196
    box(x,h-.259,4.5,.019,.018,2.39,0x9ca9a5)
  }
}

const roomFinishes=[
  [0x346276,0x4b6068,0x416b77,0x699197,0xf0debf],
  [0x7d4043,0x63595b,0x873a44,0xb76148,0xdeaf7e],
  [0x336c65,0x576b64,0x39716d,0x648369,0xe7d3b1],
  [0x865b3a,0x625c53,0x475d6c,0x8a694e,0xdfba90],
  [0x555776,0x595c6d,0x5c6181,0x465776,0xe9c99c]
]
function finishes(building,type,i){
  const {code}=building,seed=(building.id||0)*7+i*3
  const design=building.type==='design',library=building.type==='library'
  const [band,carpet,seat,other,wood]=roomFinishes[(Math.floor(i/3)+seed)%roomFinishes.length]
  const study=type==='classroom'||type==='seminar'
  const wheeled=study&&['CD','CF','DE','BC'].includes(code)
  const individual=type==='classroom'&&(code==='W'||code==='U'||code==='BC'&&i===4)
  const tablet=type==='lecture'&&code==='HJ'||type==='classroom'&&['DE','CD','CF'].includes(code)
  const textile=code==='V'&&i===13||type==='workshop'&&(code==='MN'||code==='QT')||code==='ST'&&i===6
  const result={type,code,i,seed,design,library,band,carpet,seat,other,wood,wheeled,individual,tablet,textile}
  if(type==='auditorium'){
    const blackBox=code==='CCST'
    result.band=blackBox?0x5e4162:red
    result.seat=blackBox?0x6f477d:0xae293a
    result.other=blackBox?0x684077:0x9d2333
  }else if(library){
    result.band=0x507768
    result.carpet=i%2?0x859288:0x778580
    result.wood=0xf2d9ae
    result.seat=0x739b69
    result.other=0x647474
  }else if(design){
    result.band=0x4c6068
    result.seat=0xe7e8e0
    result.other=0x475459
    result.wood=0xebd6b9
  }else if(type==='lecture'){
    result.seat=seed%2?0xc56934:0xab3445
    result.other=seed%2?0x7f9649:0xa73e3d
  }else if(type==='court'||type==='fitness'){
    result.band=0x25614c
    result.carpet=0x4e595c
  }
  else if(type==='cafe'){
    result.band=0x625240
    result.seat=0x76503c
    result.other=0x987555
  }
  return result
}

function windows({box},h,{design,seed,code,i},cabinet){
  const y1=h-.394,y=design?.34:.813,high=(cabinet?.h??1.04)+.12
  const split=-5.34+3*(3.76+5.34)/8
  const spans=cabinet?.x<0?[[-5.34,split,high],[split,3.76,y],[6.61,9.78,y]]:[[-5.34,3.76,y],[6.61,9.78,high]]
  for(const [start,end,y0] of spans){
    const width=end-start,count=Math.round(width/1.21),step=width/count,xmid=(start+end)*.5
    const height=y1-y0,centre=(y0+y1)*.5,rail=y0+height*(design?.39:.324)
    box(xmid,centre,8.89,width,height,.135,steel)
    box(xmid,y0-.045,8.778,width+.07,.09,.341,ash)
    box(xmid,y0-.093,8.815,width+.035,.014,.221,steel)
    box(xmid,y1+.04,8.76,width,.088,.265,alloy)
    box(xmid,y1-.009,8.673,width,.032,.101,steel)
    for(let j=0;j<=count;j++){
      if(j===count&&end===split)break
      const u=start+j*step
      box(u,centre,8.762,.064,height,.126,steel)
      box(u,centre,8.696,.044,height,.025,alloy)
      if(j===count)break
      const x=u+step*.5
      box(x,centre,8.815,step-.057,height-.09,.039,0xffffff,'window')
      box(x,(y0+rail)*.5,8.753,step-.069,rail-y0-.071,.03,0x9ebfc4,'glass')
      for(let k=0;k<3;k++)box(x,rail-.143-k*.05,8.723,step-.078,.015,.024,0xcbd9d7)
      box(x,rail,8.755,step-.042,.069,.102,alloy)
      box(x,rail+.056,8.715,.162,.044,.117,ink)
      box(x-.039,rail+.087,8.654,.181,.025,.043,steel)
      const slats=design?2:3+((j>>1)+seed)%4
      for(let k=0;k<slats;k++)box(x,y1-.102-k*.081,8.718,step-.072,.018,.128,0xe6e8df,'enamel',0,.32)
      if(design)box(x,centre,8.64,.087,height*1.013,.133,white,'enamel',0,0,.183)
    }
    if(code==='V'&&i===13){
      for(let j=0;j<Math.floor(width/.115);j++){
        const angle=.345*Math.sin(j*.24)
        box(start+.08+j*.115,centre,8.583,.024,height,.133,white,'enamel',angle)
      }
    }
  }
}

function ceiling({box,rod},building,h,finish){
  const {type,library,design,i,seed}=finish
  const court=type==='court',show=type==='gallery',stage=type==='auditorium'
  const studio=design||type==='studio'||type==='workshop'
  const top=library&&i===building.floors-1
  box(2.2,h-.173,-3.26,15.6,.021,11.48,stage?0x404144:studio&&!top&&!show?0x999e9a:ivory,'acoustic')
  if(top){
    for(const x of [-1.59,5.99]){
      box(x,h-.189,-3.22,5.76,.042,5.76,0xa29f92,'disc')
      box(x,h-.223,-3.22,5.64,.054,5.64,white,'disc')
      box(x,h-.261,-3.22,5.29,.039,5.29,0xe1e6de,'disc')
      box(x,h-.285,-3.22,5.17,.024,5.17,0xeaf8fc,'skylight')
      for(const z of [-7.62,1.14])for(let k=-1;k<=1;k++){
        box(x+k*2.08,h-.202,z,.183,.032,.183,alloy,'disc')
        box(x+k*2.08,h-.221,z,.131,.019,.131,ivory,'skylight')
      }
    }
  }else if(show||stage){
    for(const z of [-6.98,-4.19,-1.28,1.41]){
      box(2.2,h-.24,z,15.41,.114,.097,ink)
      if(stage)box(2.2,h-.245,z+.235,15.41,.091,.113,steel)
      for(let k=0;k<7;k++){
        const x=2.2+2.12*(k-3),angle=stage?.47:.22*((k+seed)%3-1)
        box(x,h-.306,z,.055,.139,.055,ink)
        box(x,h-.442,z,.166,.242,.166,ink,'post',0,angle)
        box(x,h-.441-.127*Math.cos(angle),z-.127*Math.sin(angle),.13,.018,.13,stage?0xffe4b7:ivory,'skylight',0,angle)
      }
    }
    if(stage)for(const x of [-5.29,9.69]){
      box(x,h-.247,-3.24,.29,.13,11.31,0x6a5f57)
      box(x,h-.317,-3.24,.132,.026,11.3,0xffdcaf,'light')
    }
  }else if(studio){
    for(const x of [-4.52,1.87,8.46]){
      box(x,h-.321,-3.26,.366,.263,11.41,0xcbcfcb)
      for(let j=0;j<6;j++)box(x,h-.326,-8.43+j*1.99,.385,.278,.043,0x838e91)
    }
    for(let j=0;j<9;j++){
      const z=-8.23+j*1.255
      box(2.2,h-.211,z,15.31,.039,.064,steel)
      for(const x of [-2.49,5.93]){
        box(x,h-.334,z,3.72,.057,.119,white)
        box(x,h-.372,z,3.66,.032,.089,ivory,'light')
        for(const s of [-1,1])box(x+s*1.566,h-.276,z,.024,.097,.022,steel)
      }
    }
  }else if(court){
    for(const z of [-8,-5.6,-3.2,-.8,1.6]){
      box(2.2,h-.193,z,15.44,.057,.108,0x74877e)
      box(2.2,h-.409,z,15.44,.063,.133,0xe6ebdf)
      for(let j=0;j<15;j++)box(-4.94+j*1.022,h-.302,z,1.05,.046,.071,0x74877e,'enamel',0,0,j%2?.214:-.214)
      for(const x of [-3.23,2.2,7.63]){
        box(x,h-.471,z,.928,.072,.386,steel)
        box(x,h-.513,z,.866,.026,.319,ivory,'light')
      }
    }
  }else{
    for(let j=1;j<13;j++)box(-5.56+j*1.286,h-.19,-3.2,.018,.014,11.34,0xb0b5b0)
    for(let j=1;j<10;j++)box(2.2,h-.192,-8.95+j*1.14,15.47,.015,.02,0xb0b5b0)
    if(library){
      for(let j=0;j<8;j++){
        const x=-4.424+1.894*j
        box(x,h-.222,-3.23,.157,.076,10.77,steel)
        box(x,h-.267,-3.23,.098,.021,10.71,ivory,'light')
      }
    }else if(type==='cafe'){
      for(let j=0;j<39;j++)box(-5.17+j*.388,h-.248,-3.26,.085,.144,11.42,walnut,'wood')
      for(const z of [-6.05,-3.28,.87])for(const x of [-2.98,2.06,7.1]){
        const drop=Math.min(.89,h-2.98)
        rod(x,h-.19,z,x,h-drop,z,.019,ink)
        box(x,h-drop,z,.226,.189,.226,ink,'post')
        box(x,h-drop-.113,z,.488,.074,.488,0x8a6043,'disc')
        box(x,h-drop-.16,z,.412,.027,.412,0xffe0ad,'skylight')
      }
    }else for(let j=0;j<5;j++)for(const z of [-7.2,-4.65,-2.1,.46]){
      const x=-3.62+j*2.91
      box(x,h-.211,z,1.115,.079,.45,steel)
      box(x,h-.258,z,1.064,.026,.421,ivory,'light')
      if(seed%2)box(x,h-.275,z,1.076,.016,.022,alloy)
    }
  }
  if(!court&&!stage&&!show&&!studio)for(const x of [-4.9,9.24])for(const z of [-3.84,.29]){
    box(x,h-.207,z,.59,.052,.577,alloy)
    box(x,h-.237,z,.526,.019,.519,steel)
    for(let j=0;j<6;j++)box(x,h-.249,z+.078*(j-2.5),.51,.019,.04,ash)
  }
  if(['lecture','classroom','seminar','meeting'].includes(type)){
    for(const x of type==='classroom'||type==='seminar'?[2.2]:[-1.68,6.08]){
      rod(x,h-.16,-3.36,x,h-.486,-3.36,.049,steel)
      box(x,h-.46,-3.36,.319,.041,.163,steel)
      box(x,h-.55,-3.36,.5,.155,.37,white,'cushion')
      box(x-.114,h-.56,-3.57,.104,.08,.104,ink,'post',0,quarter)
      box(x-.114,h-.56,-3.618,.072,.014,.072,0xc0e6ff,'skylight',0,quarter)
      for(let k=0;k<5;k++)box(x+.027+k*.032,h-.555,-3.546,.013,.076,.017,steel)
    }
  }
}

function courtLines({box,rod},h){
  const w=11.59,d=8.115,x=2.2,z=-3.2
  for(let j=0;j<43;j++)box(x,.001,-8.73+j*.267,15.39,.002,.009,0xc49463)
  for(const s of [-1,1]){
    box(x+s*w/2,.004,z,.043,.008,d,ink)
    box(x,.004,z+s*d/2,w,.008,.044,ink)
    box(x+s*3.31,.005,z,.032,.01,d-.02,ivory)
    box(x,.005,z+s*3.16,w,.01,.033,ivory)
    for(const t of [-1,1])box(x+s*4.553,.004,z+t*1.047,2.498,.008,.043,ink)
    box(x+s*3.31,.006,z,.043,.012,2.123,ink)
    for(let k=0;k<14;k++){
      const angle=(k+.5)*pi/14
      box(x+s*(3.31-1.047*Math.sin(angle)),.006,z+1.047*Math.cos(angle),.242,.012,.037,ink,'enamel',-s*angle)
    }
  }
  box(x,.0055,z,.042,.011,d,ink)
  for(let k=0;k<36;k++){
    const angle=k*pi/18
    box(x+1.075*Math.sin(angle),.006,z+1.075*Math.cos(angle),.194,.012,.035,ink,'enamel',angle)
  }
  const rim=Math.min(3.05,h-.973)
  for(const s of [-1,1]){
    const u=s===1?9.57:-5.16
    box(u,rim+.35,z,.114,.93,1.608,0x33765c)
    box(u-s*.063,rim+.35,z,.015,.861,1.535,white)
    box(u-s*.078,rim+.184,z,.019,.398,.682,0x37715a)
    box(u-s*.087,rim+.184,z,.016,.333,.61,white)
    for(const t of [-1,1])box(u+s*.206,rim+.474,z+t*.581,.332,.088,.069,steel)
    box(u-s*.361,rim,z,.51,.51,.51,0xcc512b,'hoop')
    box(u-s*.116,rim,z,.198,.064,.156,0xcb512c)
    for(let j=0;j<12;j++){
      const angle=j*pi/6
      for(const t of [-1,1]){
        const b=angle+t*pi/6,u0=u-s*.361
        rod(u0+.235*Math.cos(angle),rim,z+.235*Math.sin(angle),u0+.156*Math.cos(b),rim-.29,z+.156*Math.sin(b),.009,ivory)
      }
    }
  }
}

function stageWall(art,sign,house,i,lang){
  const {box}=art,h=storeyHeight(house),dark=house.code==='CCST'
  box(2.2,h*.47,-8.895,15.468,h*.929,.128,ink,'acoustic')
  const width=7.18,height=Math.min(h-.948,2.671)
  box(2.2,.594+height*.5,-8.804,width+.144,height+.139,.085,0x181921)
  box(2.2,.594+height*.5,-8.756,width,height,.017,0xe2e8e1,'light')
  sign(house.names?.[lang]??house.code,2.2,.741+height*.5,-8.741,5.91,.528,0,red)
  sign(roomName(house,i,lang),2.2,.314+height*.5,-8.74,3.44,.281,0,steel)
  for(const s of [-1,1]){
    const curtain=dark?0x332e3d:0x871d32
    for(let j=0;j<21;j++){
      const x=2.2+s*(3.75+j*.19),depth=.073*Math.cos(j*pi)
      box(x,h*.472,-8.723+depth,.286,h*.918,.161,curtain,'enamel',j%2?.76:-.76)
    }
    const x=2.2+s*6.923
    for(let j=0;j<4;j++){
      const y=h-.609-j*.153
      box(x,y,-8.362,.426,.145,.279,ink,'enamel',0,-.042*j)
      box(x,y,-8.207,.346,.106,.047,0x34383e,'acoustic',0,-.042*j)
    }
    box(x,h-.373,-8.365,.044,.411,.044,steel)
  }
  box(2.2,h-.327,-8.514,15.378,.311,.157,dark?ink:0x6b1f2d)
  box(2.2,h-.485,-8.514,15.38,.031,.166,dark?steel:0xc5a373)
  for(const x of [-2.86,2.2,7.26]){
    const w=x===2.2?4.27:3.498
    box(x,.002,-2.582,w,.004,7.535,dark?0x594458:0x88444a,'carpet')
    for(const s of [-1,1])box(x+s*(w-.039)*.5,.004,-2.582,.035,.008,7.513,0xb09274)
  }
  box(2.2,.004,-7.832,15.12,.008,2.135,0xb68159,'wood')
  box(2.2,.007,-6.754,15.12,.013,.042,0x543a32)
}

function sideWall({at,box},h,finish){
  const {type,seat,wood,design,library,band,code}=finish
  const court=type==='court',theatre=type==='auditorium'
  for(const s of [-1,1]){
    at(s<0?-5.53:9.96,-3.25,-s*quarter)
    if(court){
      for(let j=0;j<14;j++){
        const u=(j-6.5)*.789
        box(u,.819,.024,.779,1.323,.04,0x598e77)
        box(u,h-.719,.031,.776,.751,.056,0xaccbb7,'acoustic')
      }
      box(0,1.497,.035,11.261,.06,.067,white)
    }else if(theatre){
      for(let j=0;j<9;j++){
        const u=(j-4)*1.214
        box(u,h*.493,.034,1.192,h-.467,.062,code==='CCST'?0x45444c:wood,'acoustic')
        if(j%2===0){
          box(u,h-.53,.08,.201,.321,.046,steel)
          box(u,h-.535,.109,.131,.238,.027,0xffdbad,'light')
        }
      }
      box(0,.238,.046,11.328,.143,.093,seat)
    }else if(design){
      for(let j=0;j<6;j++){
        const u=(j-2.5)*1.81
        box(u,h*.494,.027,1.79,h-.444,.046,white)
        box(u-.21,h-.545,.058,1.52,.035,.027,0xc4ccce,'enamel',0,0,.134)
      }
    }else{
      const y=library?.491:.334
      box(0,y,.03,11.326,2*y-.328,.054,library?wood:ash,'wood')
      box(0,y*2-.145,.04,11.337,.064,.071,band)
      box(0,h-.384,.031,11.324,.376,.064,library?wood:0xd5dad4,'acoustic')
      for(let j=1;j<9;j++)box((j-4.5)*1.313,h-.384,.066,.019,.368,.012,alloy)
    }
  }
  at()
}

function wallClock({box},x,y,z){
  box(x,y,z,.436,.058,.436,ink,'disc',0,quarter)
  box(x,y,z+.033,.388,.014,.388,ivory,'disc',0,quarter)
  for(let j=0;j<12;j++){
    const a=j*pi/6
    box(x+.164*Math.sin(a),y+.164*Math.cos(a),z+.043,.012,j%3?.019:.04,.006,steel,'enamel',0,0,-a)
  }
  box(x-.044,y+.017,z+.054,.103,.015,.009,ink,'enamel',0,0,-.352)
  box(x+.052,y+.046,z+.057,.145,.011,.009,ink,'enamel',0,0,.719)
  box(x,y,z+.069,.027,.013,.027,red,'post',0,quarter)
}

function featureWall(art,sign,house,i,finish,lang){
  const {box}=art,h=storeyHeight(house)
  const {type,wood,band,library,design}=finish
  if(type==='auditorium')return stageWall(art,sign,house,i,lang)
  if(['classroom','lecture','seminar','meeting'].includes(type)){
    const single=type==='classroom'||type==='seminar'
    const upper=type==='lecture'?0xb88761:design?white:wood
    const board=type==='classroom'&&finish.seed%2?0x48675e:0xe5ede5
    box(2.2,h*.48,-8.905,15.47,h-.217,.1,upper,design?'acoustic':'wood')
    for(let j=0;j<46;j++)box(-5.361+.336*j,h*.48,-8.845,.019,h-.236,.022,design?alloy:0x906747)
    for(const x of single?[2.2]:[-1.68,6.08]){
      const w=single?6.481:4.908,height=Math.min(2.78,h-1.17)
      box(x,.784+height/2,-8.779,w+.128,height+.137,.126,ink)
      box(x,.784+height/2,-8.707,w,height,.03,0xe5edea,'light')
      box(x,height+.919,-8.731,w+.354,.139,.24,alloy)
      box(x,.775,-8.687,w,.048,.049,band)
      const study=design||['MN','QT','ST'].includes(house.code)
      const slide=study?1:type==='meeting'?0:3
      if(single||x<0){
        const wide=Math.min(w*.596,(height-.21)*1.96)
        const left=x+(wide-w)*.5+.071
        box(left,.784+height*.5,-8.684,wide-.011,height-.144,.004,slide,'panels')
        const side=x+wide*.5+.035
        box(x-w*.5+wide+.195,.784+height*.5,-8.682,.023,height*.82,.008,band)
        sign(house.code+'    '+floorCode(house,i),side,.893+height*.515,-8.678,(w-wide)*.734,.383,0,red)
        sign(roomName(house,i,lang),side,.658+height*.449,-8.678,(w-wide)*.793,.243,0,ink)
      }else{
        box(x,.784+height*.5,-8.684,w-.185,height-.136,.004,slide===3?0:3,'panels')
      }
      for(const s of [-1,1]){
        const u=x+s*(w*.5+.454)
        box(u,h-.754,-8.7,.318,.58,.414,ink,'cushion')
        box(u,h-.756,-8.491,.271,.467,.029,0x333939,'acoustic')
        box(u,h-.916,-8.471,.089,.018,.089,steel,'post',0,quarter)
        if(!single)continue
        const centre=x+s*5.749
        box(centre,1.56,-8.778,3.245,1.561,.118,steel)
        box(centre,1.56,-8.71,3.17,1.487,.023,board)
        box(centre,.792,-8.634,3.251,.042,.238,alloy)
        box(centre-.371,.844,-8.621,.154,.067,.084,ink)
        for(let j=0;j<3;j++)box(centre+j*.163,.827,-8.627,.137,.028,.03,[red,teal,ink][j])
      }
    }
    if(single)wallClock(art,7.946,2.731,-8.78)
    else if(type==='lecture')wallClock(art,2.2,2.666,-8.789)
  }else if(type==='court'){
    for(let j=0;j<20;j++)box(-5.11+j*.769,.886,-8.917,.758,1.437,.076,0x598e77)
    box(2.2,1.642,-8.914,15.39,.07,.084,ivory)
    box(2.2,2.294,-8.911,5.28,.822,.09,band)
    sign(roomName(house,i,lang),2.2,2.293,-8.855,4.88,.459,0,ivory)
    wallClock(art,5.561,2.301,-8.911)
  }else if(['cafe','studio','workshop','office','fitness','reading','laboratory'].includes(type)){
    const timber=library||type==='cafe'
    const fascia=type==='fitness'?0x33694e:type==='cafe'?0x65432b:design?0x526168:steel
    const fasciaY=Math.min(h-.545,2.89)
    box(2.2,fasciaY,-8.882,15.36,.49,.122,fascia,timber?'wood':'enamel')
    box(2.2,fasciaY-.266,-8.815,15.34,.042,.105,ivory,'light')
    sign(roomName(house,i,lang),2.2,fasciaY,-8.809,4.59,.408)
    if(type!=='fitness')wallClock(art,8.655,fasciaY,-8.789)
    if(type==='cafe'){
      const centre=Math.min(1.891,fasciaY-.944)
      for(const s of [-1,1]){
        const x=2.2+5.445*s
        box(x,centre,-8.887,2.491,1.339,.122,ink)
        box(x,centre,-8.822,2.383,1.225,.004,2,s<0?'panels':'folio')
        box(x,centre-.628,-8.802,2.459,.031,.106,walnut,'wood')
      }
    }
    if(type==='laboratory'||type==='reading'){
      for(const x of [-3.15,2.05,7.25])box(x,2.162,-8.886,3.25,.077,.154,band)
    }
  }else{
    const y=Math.min(2.117,h*.536)
    box(2.2,h*.48,-8.891,15.32,h-.267,.115,library?0xa8805b:ash,'acoustic')
    const count=library?66:30
    for(let j=0;j<count;j++){
      const x=2.2+(j-(count-1)*.5)*15.257/count
      box(x,h*.478,-8.787,library?.161:.443,h-.337,.091,library?wood:white,library?'wood':'enamel')
    }
    box(2.2,y,-8.717,6.093,.965,.073,band)
    sign(roomName(house,i,lang),2.2,y,-8.671,5.56,.467)
    box(2.2,y-.494,-8.696,6.114,.024,.087,0xffdba7,'light')
  }
}

function exhibition({box,at},x,z,yaw,w,id,print=false){
  const h=w*.5,y=1.542
  at(x,z,yaw)
  box(0,y-.021,.009,w+.255,h+.26,.027,steel)
  box(0,y,.038,w+.226,h+.226,.065,walnut,'wood')
  box(0,y,.076,w+.152,h+.152,.022,ivory)
  box(0,y,.093,w,h,.004,0xffffff,(print?'art':'exhibit')+id)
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
  const finish=finishes(building,type,i),{design,library,band,carpet}=finish
  const timber=type==='court'||type==='cafe'||type==='auditorium',stone=design||type==='gallery'
  const level=floorCode(building,i),code=building.code||'PolyU'
  const name=building.names?.[lang]??building.names?.[0]??code
  const pieces=furnishings(building,i)
  pillars(art,h,finish)
  windows(art,h,finish,pieces.find(a=>a.kind==='cabinet'&&a.style===3))
  box(2.2,-.08,-3.26,15.6,.16,11.48,timber?0xe0b483:stone?0xe3e4de:carpet,timber?'wood':stone?'tile':'carpet')
  if(library&&type==='commons')for(const x of [-2.98,2.06,7.1]){
    box(x,.002,-3.188,3.34,.004,9.542,0x97ad80,'carpet')
    for(const s of [-1,1])box(x+s*1.671,.003,-3.188,.026,.006,9.542,0xa4bb91)
  }
  box(2.2,h-.173,5.74,15.6,.021,6.52,white)
  ceiling(art,building,h,finish)
  sideWall(art,h,finish)
  featureWall(art,sign,building,i,finish,lang)
  if(type==='court')courtLines(art,h)
  box(4.94,h*.496,8.885,1.624,h*.99,.143,red)
  for(const s of [-1,1]){
    box(4.94+s*.827,h*.482,8.865,.037,h*.963,.112,steel)
    box(4.94+s*.994,h*.482,8.871,.262,h*.963,.136,design?white:finish.wood,design?'enamel':'wood')
  }
  sign(level,4.94,1.53,8.793,1.41,.774,pi)
  sign(code,4.94,2.211,8.794,1.166,.433,pi)
  box(9.918,1.647,4.44,.099,1.5,3.29,ink)
  box(9.835,1.001,4.44,.068,.039,3.184,band)
  box(9.842,2.322,4.44,.066,.088,3.195,red)
  sign(name,9.842,1.947,4.44,2.971,.313,-quarter)
  sign(roomName(building,i,lang),9.842,1.54,4.44,2.924,.347,-quarter)
  sign(code+'   '+level,9.842,1.154,4.44,2.1,.268,-quarter)
  box(-3.298,h-.455,4.57,.165,.403,2.099,red)
  sign(wording.stairs[lang],-3.203,h-.455,4.57,1.82,.341,quarter)
  box(-3.298,h-.259,4.57,.186,.024,2.12,steel)
  for(const z of [3.63,5.51])box(-3.298,h-.235,z,.059,.148,.059,steel)
  sign(name,-3.394,h-.455,4.57,1.927,.256,-quarter)
  const boards=pieces.filter(a=>['partition','glass'].includes(a.kind)&&a.z===2.48).sort((a,b)=>a.x-b.x)
  if(boards.length){
    for(let j=1;j<boards.length;j++){
      const l=boards[j-1].x+boards[j-1].w*.5,r=boards[j].x-boards[j].w*.5,x=(l+r)/2
      const w=r-l
      box(x,h*.5+1.133,2.48,w,h-2.266,.157,white,'plaster')
      box(x,2.295,2.483,w-.012,.048,.219,steel)
      box(x,2.292,2.598,w-.142,.026,.023,ivory,'light')
      box(x,.003,2.488,w-.022,.006,.175,alloy)
      box(x,2.444,2.563,w-.016,.342,.044,red)
      sign(code+String(i).padStart(2,'0')+(j===1?'A':'B'),x,2.444,2.6,w*.867,.313)
      for(const side of [-1,1]){
        const u=x+side*(w*.5-.027)
        box(u,1.141,2.48,.058,2.282,.192,steel)
        box(u,.149,2.48,.066,.298,.208,alloy)
        box(u,1.131,2.581,.031,1.676,.017,alloy)
      }
    }
    const mid=boards[1]
    box(mid.x,2.433,2.57,mid.w-.264,.376,.045,ink)
    sign(roomName(building,i,lang),mid.x,2.435,2.609,mid.w*.86,.337)
  }else{
    box(2.2,h-.463,2.425,5.672,.444,.147,red)
    sign(roomName(building,i,lang),2.2,h-.46,2.516,5,.402)
    for(const x of [-.3,4.7])box(x,h-.218,2.425,.043,.207,.043,steel)
  }
  const wallOffset=type==='auditorium'?.067:design?.053:0
  const selection=(i+({library:3,design:1,academic:0,sport:2,gallery:1,office:2}[building.type]??building.id??0))%4
  if(boards.length){
    const broad=boards[0].w>boards[2].w?boards[0]:boards[2]
    exhibition(art,broad.x,2.559,0,2.48,selection)
    if(['workshop','classroom','laboratory','seminar','reading','lecture'].includes(type)){
      exhibition(art,-5.528+wallOffset,-3.37,quarter,2.41,design||type==='workshop'||library?0:1,true)
    }
  }else if(type!=='court')exhibition(art,-5.528+wallOffset,-3.51,quarter,2.88,selection)
  if(type!=='court')exhibition(art,9.958-wallOffset,-3.86,-quarter,2.86,(selection+1+(i%2))%4)
  let rack=0
  for(const piece of pieces){
    furniture(art,piece,finish)
    if(piece.kind==='lectern')sign(code,piece.x,.555,piece.z+piece.d*.5+.006,.326,.148)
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

function materialCabinet({box},w,d,h,finish,shade){
  const base=.894,face=-d*.5+.105
  box(0,.052,0,w-.111,.104,d-.103,ink)
  box(0,.484,-.016,w-.034,.766,d-.049,steel)
  box(0,.892,0,w,.057,d,finish.wood,'wood')
  for(let k=0;k<4;k++){
    const x=(k-1.5)*(w-.041)*.25
    box(x,.481,d*.5-.023,(w-.089)*.25,.746,.041,ash)
    box(x,.752,d*.5-.005,.244,.027,.026,steel)
  }
  box(0,(base+h)*.5-.02,face-.047,w-.086,h-base-.085,.106,0xe5e5dc,'acoustic')
  box(0,h-.033,0,w,.066,d,white)
  box(0,h-.073,d*.5-.124,w-.145,.019,.058,ivory,'light')
  for(const s of [-1,1])box(s*(w-.049)*.5,(base+h)*.5-.02,0,.04,h-base-.087,d-.014,white)
  if(finish.textile){
    box(0,1.368,0,w-.072,.044,d-.022,white)
    for(let j=0;j<7;j++){
      const x=(j-3)*.378
      box(x,1.502,-.019,.224,.578,.224,bookTones[(shade+j)%12],'post',0,quarter)
      box(x,1.502,-.019,.097,.586,.097,0x705b42,'post',0,quarter)
      for(let k=0;k<4;k++)box(x,.946+k*.058,0,.326,.056,.464,bookTones[(shade+j+3*k)%12])
    }
  }else if(finish.type==='workshop'){
    for(const y of [1.34,1.69])box(0,y,face+.028,w-.152,.049,.064,steel)
    for(let k=0;k<10;k++){
      const x=(k-4.5)*.252
      const y=1.622+(k%3)*.023
      box(x,y,face+.074,.035,.266,.037,alloy)
      box(x,y-.13,face+.074,.051,.171,.053,k%3?0xad5335:steel)
      if(k%3)box(x,y+.129,face+.074,.128,.035,.044,steel)
    }
    for(let k=0;k<5;k++){
      const x=(k-2)*.53
      box(x,1.041,0,.471,.245,.399,k%2?0x62777c:0x456574)
      box(x,1.156,0,.5,.033,.433,alloy)
      box(x,1.035,.207,.133,.049,.016,ivory)
    }
  }else{
    box(0,1.402,0,w-.083,.051,d-.031,finish.wood,'wood')
    for(let j=0;j<8;j++){
      const x=(j-3.5)*.332
      box(x,1.116,0,.313,.392,.398,bookTones[(shade+j)%12])
      box(x,1.168,.204,.084,.031,.013,white)
      for(let k=0;k<3;k++)box(x+(k-1)*.077,1.605,.042,.068,.354,.281,bookTones[(j+k+shade)%12])
    }
  }
}

function computerStorage({box},w,d,h,centre){
  box(0,.47,0,w-.07,.921,d-.046,steel)
  box(0,1.412,-d*.5+.043,w-.086,.93,.064,0x899694)
  box(0,h-.025,0,w,.05,d,ash)
  box(0,.924,0,w,.051,d,ash)
  for(const s of [-1,1])box(s*(w-.053)*.5,(h-.046)*.5,0,.041,h-.046,d-.012,white)
  for(let j=0;j<4;j++){
    const x=(j-1.5)*(w-.085)*.25
    box(x,.478,d*.5-.017,(w-.14)*.25,.797,.034,0xc4cdcc)
    box(x,.793,d*.5,.19,.023,.022,steel)
  }
  box(0,h-.056,.11,w-.119,.014,.068,ivory,'light')
  if(centre){
    for(const s of [-1,1]){
      const x=s*.737
      box(x,1.141,0,.664,.386,.454,0xd4d6d5)
      for(let k=0;k<3;k++)box(x,1.012+k*.098,.225,.632,.017,.022,steel)
      box(x,1.348,0,.639,.183,.377,ink)
      box(x,1.443,0,.696,.096,.448,ash)
      box(x,1.532,-.065,.488,.116,.299,white)
      box(x+.185,1.446,.205,.178,.087,.057,steel)
      box(x+.185,1.45,.239,.103,.046,.013,0x8abebb,'light')
      box(x,1.281,.153,.347,.013,.188,white)
    }
  }else{
    box(0,1.421,0,w-.081,.036,d-.028,steel)
    for(let j=0;j<6;j++){
      const x=(j-2.5)*.46
      box(x,1.1525,.019,.38,.406,.382,0x3b4b54)
      box(x,1.195,.213,.109,.032,.016,white)
      box(x,1.05,.21,.318,.024,.014,ink)
      for(let k=0;k<3;k++){
        const u=x+(k-1)*.119
        box(u,1.602,.033,.098,.326,.321,k===2?red:ash)
        box(u,1.628,.197,.066,.129,.012,ivory)
      }
    }
  }
}

function cafeBackbar({box},w,d,h){
  box(0,.048,0,w-.13,.096,d-.12,ink)
  box(0,.509,-.031,w-.022,.833,d-.065,0x674738,'wood')
  box(0,.953,0,w,.072,d,0xdacab1,'tile')
  for(let j=0;j<13;j++){
    const x=(j-6)*(w-.043)/13
    box(x,.505,d*.5-.037,(w-.26)/13,.78,.058,0x986b49,'wood')
    box(x,.825,d*.5-.006,.278,.024,.024,ink)
  }
  box(0,1.398,-d*.5+.063,w-.028,.813,.113,0x61736d,'tile')
  box(0,h-.036,0,w,.072,d,ink)
  box(0,h-.085,.219,w-.15,.029,.121,0xffe0aa,'light')
  for(const s of [-1,1]){
    const centre=s*3.69
    for(const u of [-1,0,1])box(centre+1.132*u,1.39,0,.041,.811,d,0x7e5a3d,'wood')
    box(centre,1.39,0,2.292,.041,d-.013,0xc59365,'wood')
    for(let j=0;j<8;j++){
      const x=centre+(j-3.5)*.273
      const y=j%2?1.4105:.989
      box(x,y+.127,.013,.168,.254,.168,0x40342f,'post')
      box(x,y+.127,.013,.174,.12,.174,bookTones[j],'post')
      box(x,y+.265,.013,.183,.027,.183,alloy,'post')
    }
  }
  for(const s of [-1,1]){
    const x=1.463*s
    box(x,1.069,.036,.344,.159,.43,ink)
    box(x,1.264,-.036,.316,.284,.262,0xb4aca2)
    box(x,1.406,.017,.332,.127,.298,steel)
    box(x,1.586,0,.296,.234,.296,0x614736,'post')
    box(x,1.704,0,.319,.028,.319,ink,'post')
    box(x,1.288,.137,.068,.147,.069,alloy,'post')
  }
  box(0,1.059,.018,1.346,.139,.537,steel)
  box(0,1.376,-.103,1.282,.49,.282,0xa49f96)
  box(0,1.568,.028,1.406,.225,.542,0x693928)
  box(0,1.676,.028,1.429,.031,.55,alloy)
  for(let j=0;j<3;j++){
    const x=(j-1)*.401
    box(x,1.385,.183,.125,.144,.125,ink,'post')
    box(x,1.579,.306,.154,.058,.018,0x8db5b2,'light')
    box(x,1.201,.176,.109,.146,.109,white,'post')
  }
}

const sides=[-1,1]
function legs(box,w,d,height,thickness=.054,material=steel){
  for(const s of sides)for(const t of sides){
    const x=s*(w*.5-.09),z=t*(d*.5-.08)
    box(x,height*.5,z,thickness,height,thickness,material)
    if(w>.55)box(x,.035,z,thickness+.013,.07,thickness+.013,ink)
  }
}

function monitor(box,finish,shade,x,y,z){
  const secondary=finish.code==='M'&&finish.i===4
  const off=(shade+(x>0?1:0))%5===0
  box(x,y+.012,z,.274,.024,.171,0x39454f)
  box(x,y+.141,z-.058,.059,.27,.062,steel)
  box(x,y+.296,z,.562,.343,.054,ink,'enamel',0,-.063)
  box(x,y+.303,z+.029,.531,.298,.008,off?0x1c2a2d:secondary?0x273548:0x243d48,'light',0,-.063)
  if(!off){
    const study=finish.design||['MN','QT','ST'].includes(finish.code)
    const index=(shade+(x>0?1:0))%5
    if(index===4)box(x,y+.304,z+.039,.51,.254,.005,0xd3dddd,'art'+(shade%2),0,-.063)
    else box(x,y+.304,z+.039,.518,.271,.005,index===3?3:study?1:0,'panels',0,-.063)
    box(x-.124,y+.167,z+.046,.234,.009,.004,0x517882,'light',0,-.063)
    for(let j=0;j<3;j++)box(x+.204+j*.017,y+.167,z+.046,.011,.008,.004,j?0xc0d8f8:0x78c5aa,'light',0,-.063)
  }
  box(x+.231,y+.14,z+.026,.01,.005,.006,off?0xc67f43:0xa9edda,'light')
  box(x,y+.016,z+.266,.411,.027,.143,ink)
  for(let j=0;j<4;j++)box(x-.008,y+.033,z+.213+j*.03,.371,.009,.021,steel)
  for(let j=0;j<13;j++)box(x-.17+.024*j,y+.037,z+.26,.004,.003,.121,ink)
  box(x-.038,y+.035,z+.322,.161,.011,.014,steel)
  box(x+.132,y+.036,z+.26,.014,.012,.121,ink)
  box(x+.158,y+.038,z+.311,.015,.003,.008,0x6fc6be,'light')
  box(x+.279,y+.002,z+.255,.156,.004,.212,0x3d4547)
  box(x+.277,y+.025,z+.249,.058,.043,.086,ink,'cushion')
  if(secondary){
    box(x+.427,y+.12,z-.035,.102,.24,.309,0x252a32)
    box(x+.427,y+.193,z+.122,.064,.018,.011,steel)
    for(let j=0;j<4;j++)box(x+.427,y+.042+j*.017,z+.121,.081,.006,.009,0x3e4c50)
    box(x+.454,y+.163,z+.123,.008,.008,.007,0xb1efcc,'light')
  }
}

function studyModel(box,shade,u,v){
  box(u,v+.017,0,.913,.034,.722,0xb69a79)
  box(u,v+.037,0,.883,.011,.702,0xe7decb)
  if(shade%2){
    for(let j=0;j<6;j++){
      const angle=j*.039,x=u-.062+j*.027,y=v+.057+j*.032
      const width=.55-.022*j
      box(x,y,0,width,.031,.245,0x7a9195,'enamel',angle)
      box(x,y+.015,0,width+.062,.011,.282,ivory,'enamel',angle)
    }
    box(u,v+.048,.209,.728,.012,.042,0x837d6e)
  }else for(let j=0;j<5;j++){
    const y=.127+.046*Math.sin(j*.87+shade),x=u+.142*(j-2)
    box(x,v+.042+y*.5,.068*Math.cos(j),.112,y,.373,ivory,'enamel',.072*j)
    box(x,v+.046+y,.068*Math.cos(j),.118,.013,.383,j===2?0xc06555:white,'enamel',.072*j)
    for(let k=1;k<=2;k++)box(x,v+.042+y*k/3,.068*Math.cos(j),.113,.013,.377,0xa09d94,'enamel',.072*j)
  }
  for(let j=0;j<3;j++){
    const x=u+.21+j*.074
    box(x,v+.081,-.278,.014,.088,.014,walnut)
    box(x,v+.132,-.278,.078,.092,.072,0x839976,'leaf')
  }
}

function plot(box,x,y,z,width,id,yaw){
  box(x,y+.003,z,width,.006,width*.5,ivory,'enamel',yaw)
  box(x,y+.008,z,width-.01,width*.49,.002,0xf7f4e8,'art'+id,yaw,-quarter)
}

function dressForm(box,shade,u,v){
  const cloth=shade%3===1?0x814052:shade%3?0xd6a779:0xddd3c1
  box(u,v+.016,0,.212,.032,.212,steel,'post')
  box(u,v+.14,0,.022,.247,.022,alloy,'post')
  box(u,v+.239,0,.203,.179,.151,cloth,'leaf')
  box(u,v+.305,0,.152,.157,.124,cloth,'post')
  box(u,v+.393,0,.214,.177,.149,cloth,'leaf')
  box(u,v+.421,0,.262,.089,.123,cloth,'leaf')
  box(u,v+.465,0,.072,.064,.079,cloth,'post')
  box(u,v+.504,0,.078,.014,.083,walnut,'post')
  box(u,v+.525,0,.036,.036,.036,walnut,'leaf')
  box(u,v+.302,0,.163,.018,.134,ink,'post')
  for(const s of sides){
    box(u+s*.121,v+.416,0,.015,.024,.024,walnut,'post',0,0,quarter)
    box(u+s*.028,v+.419,.063,.018,.084,.012,ivory,'enamel',0,0,-s*.573)
  }
}

function printer(box,finish,x,v){
  const frame=finish.design?white:0x394952
  box(x,v+.043,0,.682,.086,.633,frame)
  box(x,v+.535,0,.682,.046,.633,frame)
  for(const s of sides)for(const t of sides)box(x+s*.319,v+.298,t*.293,.044,.43,.044,frame)
  box(x,v+.298,-.295,.598,.431,.03,steel)
  box(x,v+.298,.023,.61,.424,.554,0x739ea9,'glass')
  box(x,v+.187,0,.465,.025,.413,alloy)
  box(x,v+.205,0,.419,.011,.391,0x456b78)
  for(const s of sides)box(x+s*.203,v+.131,0,.023,.091,.224,steel)
  box(x,v+.464,-.042,.569,.03,.034,alloy)
  box(x,v+.464,.035,.569,.03,.034,alloy)
  box(x,v+.437,0,.107,.117,.128,ink)
  box(x,v+.365,0,.022,.038,.022,honey,'post')
  for(let j=0;j<5;j++)box(x,v+.222+j*.025,0,.152-j*.014,.026,.11,finish.band,'enamel',j*.205)
  box(x,v+.506,-.179,.446,.022,.033,0xc1e5ff,'light')
  box(x+.183,v+.045,.319,.117,.04,.012,0x62b0c0,'light')
}

function workbench(box,finish,shade,style,y){
  if(finish.textile){
    if(finish.type==='studio'){
      plot(box,-.633,y,.013,.426,0,-.108)
      for(let k=0;k<5;k++)box(-.766+k*.061,y+.026+k*.005,-.194,.123,.017,.179,bookTones[(shade+k)%12],'enamel',.09)
    }else dressForm(box,shade,-.73,y)
    box(.543,y+.006,0,1.418,.012,.793,0x798d84)
    for(let j=0;j<5;j++)box(.525,y+.017+j*.017,0,.828,.017,.539,bookTones[(shade+j)%12],'enamel',.025*j)
    for(let j=0;j<4;j++){
      const x=-1.428+j*.145
      box(x,y+.069,-.036,.139,1.049,.139,bookTones[(j+shade*2)%12],'post',0,quarter)
      box(x,y+.069,-.036,.071,1.058,.071,0x675b47,'post',0,quarter)
    }
    return
  }
  studyModel(box,shade,-.678,y)
  if(style)printer(box,finish,.727,y)
  else{
    box(.716,y+.009,0,1.151,.018,.837,0x427266)
    plot(box,.666,y+.018,.017,.883,0,.087)
    box(.728,y+.027,-.277,.71,.018,.045,0xcbac7c,'enamel',.079)
    for(let j=0;j<2;j++)box(1.217+j*.034,y+.025,.039,.012,.014,.245,j?steel:honey,'enamel',-.116)
  }
  box(-.645,y+.046,-.5,.092,.83,.092,0xe9e2cc,'post',0,0,quarter)
  box(-.645,y+.046,-.5,.048,.839,.048,walnut,'post',0,0,quarter)
}

function furniture(art,a,finish){
  const {box,rod,at,shadow}=art,{x,z,h,kind,yaw,shade,style}=a
  at(x,z,yaw)
  const turned=Math.abs(Math.sin(yaw))>.5,w=turned?a.d:a.w,d=turned?a.w:a.d
  if(kind==='partition'||kind==='display'||kind==='glass'){
    const wide=kind==='display',band=finish.band
    if(kind==='glass'){
      box(0,h/2,0,w-.055,h-.062,d-.064,0x7bb3c5,'glass')
      const count=Math.max(1,Math.round(w/1.22))
      for(let j=0;j<=count;j++)box((j/count-.5)*(w-.044),h*.5,0,.044,h,d,steel)
      for(const y of [.094,2.208,h-.08])box(0,y,0,w-.034,.062,d-.005,steel)
      for(let j=0;j<5;j++)box(0,.974+.06*j,0,w-.041,.028,d-.055,0xc0d5d2)
      box(0,1.298,0,w-.043,.045,d-.05,band)
      box(0,.141,0,w-.04,.028,d-.019,alloy)
      box(0,2.151,0,w-.04,.02,d-.042,alloy)
    }else{
      box(0,h/2,0,w,h,d,wide?ivory:ash,'plaster')
      box(0,.08,0,w-.012,.158,d+.009,steel)
      for(const s of sides){
        box(0,h-.236,s*(d*.5+.003),w,.138,.018,wide?steel:band)
        if(wide){
          const width=Math.min(w-.387,3.97),height=width*.5
          box(0,1.56,s*(d*.5+.009),width+.211,height+.211,.021,alloy)
          box(0,1.56,s*(d*.5+.026),width+.165,height+.165,.018,white)
          box(0,1.56,s*(d*.5+.04),width,height,.005,0xffffff,'art'+((shade+(s===1?0:1))%2),s===1?0:pi)
          box(0,1.56+height*.5+.153,s*(d*.5+.039),width*.75,.048,.077,steel)
          box(0,1.56+height*.5+.125,s*(d*.5+.05),width*.729,.017,.043,ivory,'light')
        }
      }
    }
    return
  }
  shadow(.035,.052,w*1.34+.229,d*1.32+.293)
  switch(kind){
    case 'chair':{
      const padded=style===1||style===2
      const m4=finish.code==='M'&&finish.i===4
      const color=m4?0x823147:finish.type==='reading'?ivory:shade%4?finish.seat:finish.other
      if(padded){
        box(0,.0395,0,.333,.079,.276,ink)
        box(0,.233,0,.134,.355,.132,steel)
        for(const s of sides){
          box(s*.224,.438,.019,.036,.293,.062,ink)
          box(s*.224,.577,.013,.056,.053,.359,style===2?walnut:ink)
        }
      }else if(m4||finish.type==='office'||finish.wheeled){
        box(0,.234,0,.067,.351,.067,steel,'post')
        for(let j=0;j<5;j++){
          const angle=Math.PI*.4*j
          box(.096*Math.sin(angle),.072,.096*Math.cos(angle),.033,.032,.211,ink,'enamel',angle)
          box(.181*Math.sin(angle),.032,.181*Math.cos(angle),.042,.064,.063,steel)
        }
      }else if(finish.type==='seminar'||finish.type==='meeting'||finish.type==='commons'){
        for(const s of sides){
          box(s*.172,.0235,0,.034,.047,.448,steel)
          box(s*.172,.216,-.143,.034,.391,.037,steel,'enamel',0,.189)
        }
      }else legs(box,w,d,.419,.032,finish.design?alloy:steel)
      if(finish.tablet){
        box(.202,.514,-.097,.039,.274,.045,steel)
        box(.165,.64,-.126,.174,.036,.085,steel)
        box(.121,.668,-.134,.236,.024,.225,0xe0d6bd,'wood')
      }
      box(0,.43,0,padded?.497:.441,.091,.445,color,'cushion')
      box(0,.634,.175,padded?.489:.449,.371,.108,color,'cushion',0,.119)
      box(0,.393,-.214,padded?.427:.381,.013,.015,padded?walnut:steel)
      for(const s of sides)box(s*.164,.585,.223,.026,.021,.016,alloy,'enamel',0,.119)
      if(padded){
        box(0,.637,.227,.424,.27,.017,style===2?0x503c3c:0x383e40,'enamel',0,.119)
        box(0,.72,.245,.111,.04,.011,0xcfbf99,'enamel',0,.119)
      }else{
        box(0,.706,.237,.155,.028,.014,steel,'enamel',0,.119)
        for(const s of sides)box(s*.178,.483,.178,.025,.124,.063,alloy)
      }
      break
    }
    case 'lectern':
      box(0,.044,0,w,.088,d,ink)
      box(0,.496,0,w-.18,.871,d-.086,finish.wood,'wood')
      box(0,.903,0,w,.088,d,white)
      box(0,.531,d*.5-.052,w-.232,.594,.031,0x613c2b)
      for(let j=0;j<17;j++)box((j-8)*.069,.536,d*.5-.032,.044,.577,.032,walnut,'wood')
      box(0,.553,d*.5-.009,.399,.207,.02,finish.band)
      box(.192,.956,-.075,.455,.019,.186,ink)
      box(.192,1.068,-.038,.449,.222,.032,steel,'cushion',0,.275)
      box(.192,1.072,-.055,.407,.181,.008,0x2d4658,'light',0,.275)
      box(-.254,.971,-.089,.209,.053,.163,ink,'enamel',0,.117)
      box(-.266,.997,-.085,.144,.005,.111,0x80b8c3,'light',0,.117)
      box(-.405,.958,.135,.096,.034,.096,ink,'post')
      rod(-.405,.969,.135,-.405,1.148,-.023,.017,ink)
      rod(-.405,1.148,-.023,-.405,1.166,-.083,.017,ink)
      box(-.405,1.168,-.093,.034,.041,.073,ink,'cushion',0,.152)
      break
    case 'table':
    case 'desk':
    case 'computer':
    case 'carrel':
    case 'worktable':{
      const round=kind==='table'&&style===2
      const top=Math.min(h,.766)
      if(round){
        box(0,.042,0,.708,.084,.708,steel,'disc')
        box(0,top*.5,0,.113,top,.113,alloy,'post')
        box(0,top-.044,0,w,.058,d,finish.wood,'disc')
        box(0,top-.011,0,w-.004,.022,d-.004,finish.type==='cafe'?oak:white,'disc')
        if(finish.type==='commons')box(0,top+.003,0,.105,.008,.105,steel,'post')
      }else{
        if(kind!=='desk')legs(box,w,d,top-.063,kind==='worktable'?.079:.047)
        box(0,top-.078,0,w-.104,.066,d-.118,steel)
        if(kind!=='desk'||!finish.individual){
          for(const s of sides)box(0,top-.048,s*d*.5,w-.008,.007,.004,kind==='desk'?alloy:walnut)
        }
        const surface=kind==='desk'||kind==='computer'&&!style||kind==='worktable'&&finish.design?white:finish.wood
        if(kind==='desk'&&finish.individual){
          for(const s of sides){
            box(s*w*.254,top-.03,0,w*.49,.06,d,surface,'wood')
            box(s*.116,.342,.012,.035,.613,.055,steel)
            box(s*.116,.036,0,.054,.044,d-.085,steel)
          }
        }else box(0,top-.03,0,w,.06,d,surface,'wood')
        if(kind==='desk'){
          box(0,.561,-d*.383,w-.273,.256,.03,style?steel:ash,'acoustic')
          for(const s of sides){
            const u=s*w*.334
            box(u,.0365,0,.102,.073,d-.024,steel)
            box(u,.37,0,.075,.621,.064,alloy)
            box(u,top+.004,-d*.307,.133,.009,.079,ink)
            box(u,top+.009,-d*.308,.098,.004,.006,alloy)
            box(u+.045,top+.01,-d*.307+.023,.019,.004,.009,finish.band)
            box(u,.133,-d*.038,.051,.041,.048,steel)
          }
          if(!style&&shade%4===1)plot(box,.351,top,0,.436,1,-.082)
          if(!style&&finish.wheeled){
            for(const s of sides)for(const t of sides){
              box(s*w*.334,.04,t*(d*.5-.065),.069,.074,.061,ink)
            }
          }
        }
        if(kind==='table'){
          const n=style?3:1
          for(let j=0;j<n;j++){
            const u=(j-(n-1)*.5)*1.39
            box(u,top+.004,0,.326,.009,.106,steel)
            box(u,top+.01,0,.285,.005,.081,alloy)
          }
        }
        if(kind==='computer'){
          for(const s of sides)monitor(box,finish,shade,s*.787,top,-.119)
          if(style)box(0,1.002,-.398,w,.472,.043,finish.band,'acoustic')
          else box(0,.493,-.323,w-.219,.167,.088,alloy)
        }
        if(kind==='carrel'){
          const color=finish.i%2?0x477f7c:0xdca826
          box(0,1.006,-.402,w,.485,.045,color)
          for(const u of [-1.563,0,1.563]){
            box(u,1.004,0,.054,.491,d,color)
            box(u,1.004,d*.5,.055,.49,.012,0xebe4c8)
          }
          for(const s of sides){
            const u=s*.784
            box(u,1.213,-.319,1.148,.061,.141,white)
            box(u,1.179,-.301,1.052,.015,.077,0xfff4de,'light')
            box(u,.849,-.37,.212,.082,.04,steel)
            for(const j of sides)box(u+.048*j,.848,-.347,.039,.04,.012,ash)
          }
          if(shade%2){
            const u=shade%3?.723:-.799
            box(u,top+.029,.019,.305,.058,.23,bookTones[shade],'enamel',.075)
            box(u,top+.034,.019,.302,.036,.234,ivory,'enamel',.075)
            box(u,top+.061,.019,.308,.008,.24,bookTones[shade],'enamel',.075)
            box(u-.128,top+.065,.029,.007,.003,.23,0xc59343,'enamel',.075)
            box(u+.014,top+.065,-.022,.184,.003,.038,0xfbf2d8,'enamel',.075)
            box(u+.024,top+.065,.015,.117,.003,.008,0xc59343,'enamel',.075)
            box(u+.072,top+.031,.136,.018,.004,.043,finish.band,'enamel',.075)
          }
        }
        if(kind==='worktable')workbench(box,finish,shade,style,top)
      }
      break
    }
    case 'bookcase':{
      if(finish.code==='M'&&finish.type==='laboratory'){
        computerStorage(art,w,d,h,Math.abs(x-2.2)<1)
        break
      }
      const n=Math.round(w/1.1),rows=5,span=(w-.057)/n,rise=(h-.18)/rows
      const back=finish.type==='stacks',trim=back?finish.wood:ash
      box(0,.076,0,w-.046,.152,d-.084,steel)
      for(let j=0;j<=n;j++){
        const u=(j-n*.5)*span
        box(u,h*.5,0,.055,h,d,trim,j===0||j===n?'wood':'enamel')
        for(const s of sides)box(u,h*.495,s*(d*.5-.002),.023,h-.112,.013,alloy)
      }
      if(!back)box(0,h*.5,-d*.5+.028,w-.085,h-.103,.042,0x5f5e57)
      for(let k=0;k<=rows;k++){
        const y=.153+k*rise
        box(0,y,0,w-.037,.046,d-.012,white)
        for(const s of sides)box(0,y,s*(d*.5-.005),w-.018,.017,.009,0xabb0a7)
      }
      for(let k=0;k<rows;k++)for(let j=0;j<n;j++){
        const q=(shade*11+j*17+k*7+j*k*13)%31,loose=q%4,sign=q%3?1:-1
        const height=rise-.117+.008*(q%6),depth=d-.143-.016*(q%3)
        const bottom=.176+k*rise,gap=loose===3?.25:loose===2?.179:.014
        const sw=span-gap-.063,x=(j-(n-1)*.5)*span-sign*gap*.5
        const key='spines'+((q>>1)%2)
        const tone=[0xffffff,0xf4efdc,0xe1eaed,0xf9e6c9][(q+k)%4]
        box(x,bottom+height*.5,0,sw,height,depth,0xc3b89e)
        box(x,bottom+height*.5,depth*.5+.002,sw,height,.002,tone,key)
        if(back)box(x,bottom+height*.5,-depth*.5-.002,sw,height,.002,tone,'spines'+(q%2),pi)
        const u=x+sign*sw*.5
        if(loose===2){
          box(u+sign*.039,bottom+height*.47,0,.06,height*.94,depth+.006,bookTones[q%12])
          box(u+sign*.039,bottom+.055,0,.054,.033,depth+.011,ivory)
          box(u+sign*.039,bottom+height*.771,0,.058,.01,depth+.012,honey)
          box(u+sign*.113,bottom+height*.437,0,.037,height*.87,depth-.018,bookTones[(q+5)%12],'enamel',0,0,sign*.199)
        }else if(loose===3){
          for(let t=0;t<2+(q%3);t++){
            const c=bookTones[(t+shade+q)%12]
            box(u+sign*(.13+.007*(t%2)),bottom+.027+.054*t,0,.208,.054,depth-.015,c,'enamel',t*.023)
            box(u+sign*(.13+.007*(t%2)),bottom+.027+.054*t,0,.195,.036,depth-.009,0xf2e7ca,'enamel',t*.023)
          }
        }
      }
      break
    }
    case 'locker':
    case 'cabinet':{
      if(finish.type==='court'&&kind==='locker'){
        box(0,h*.5,-.044,w-.012,h,d-.093,0x42765c)
        for(let j=0;j<5;j++)box((j-2)*w*.2,h*.5,d*.5-.053,w*.2-.013,h-.018,.101,0x3f836c,'cushion')
        box(0,h-.046,0,w,.053,d,0x78a494)
        break
      }
      if(style===1){
        materialCabinet(art,w,d,h,finish,shade)
        break
      }
      if(style===2){
        cafeBackbar(art,w,d,h)
        break
      }
      const locker=kind==='locker',count=Math.max(2,Math.round(w/(locker?.46:.76))),span=(w-.054)/count
      box(0,.092,0,w-.042,.184,d-.054,steel)
      box(0,h*.5+.052,-.027,w-.008,h-.135,d-.063,locker?ink:walnut,locker?'enamel':'wood')
      for(let j=0;j<count;j++){
        const x=(j-(count-1)/2)*span
        const tone=locker?[0x356c6b,0x537977,0x476968,0x345c66][(j+shade)%4]:style===3?ash:finish.wood
        box(x,h*.5+.071,d*.5-.034,span-.021,h-.193,.058,tone,locker?'enamel':'wood')
        box(x+span*.292,h*.535,d*.5-.004,.035,.154,.03,steel)
        if(locker){
          for(let k=0;k<3;k++)box(x,h-.153-k*.053,d*.5-.004,span*.55,.024,.01,ink)
          box(x,h-.385,d*.5-.004,span*.317,.09,.01,ivory)
        }else box(x,h*.72,d*.5-.004,span-.05,.021,.01,steel)
      }
      box(0,h-.012,0,w,.024,d,locker?steel:finish.wood,locker?'enamel':'wood')
      break
    }
    case 'sofa':{
      const color=shade%2?finish.seat:finish.other
      box(0,.031,0,w-.283,.062,d-.245,ink)
      box(0,.171,0,w-.154,.237,d-.137,ink,'cushion')
      box(0,.267,0,w-.066,.082,d-.079,color,'cushion')
      for(const s of sides)box(s*(w*.5-.092),.41,0,.184,.469,d,color,'cushion')
      const count=Math.round(w/.93),span=(w-.38)/count
      for(let j=0;j<count;j++){
        const x=(j-(count-1)*.5)*span
        box(x,.375,.09,span-.014,.186,d-.198,color,'cushion')
        box(x,(h+.281)*.5,-d*.315,span-.008,h-.292,.224,color,'cushion',0,-.114)
      }
      break
    }
    case 'bench':
      for(const s of sides){
        box(s*w*.326,h*.421,0,.106,h*.842,d-.119,steel)
        box(s*w*.326,.026,0,.266,.052,d-.099,ink)
      }
      if(finish.type==='fitness'&&z<1){
        if(x< -3||x>7.3){
          for(const s of sides)box(0,.294,s*.116,w,.063,.065,steel)
          for(let j=0;j<7;j++){
            const u=(j-3)*.21
            box(u,.401,0,.038,.405,.038,alloy,'post',0,quarter)
            for(const s of sides)box(u,.401,s*.152,.156,.138,.156,ink,'post',0,quarter)
          }
        }else{
          box(0,.395,0,w-.152,.079,.195,alloy)
          box(-w*.142,h-.047,0,w*.668,.094,.402,ink,'cushion')
          box(w*.332,h-.047,0,w*.25,.094,.397,ink,'cushion')
        }
      }else for(let j=0;j<5;j++)box(0,h-.048,(j-2)*d*.198,w,.096,d*.183,finish.wood,'wood')
      break
    case 'counter':
      box(0,.061,0,w,.122,d-.165,ink)
      box(0,.558,0,w-.174,.987,d-.139,0x745138,'wood')
      for(let j=1;j<53;j++)box((j-26)*w/53,.56,d*.5-.049,.109,.949,.074,0xb87c50,'wood')
      box(0,1.053,0,w,.097,d,0xebe5d5,'tile')
      for(const s of sides){
        box(s*3.29,1.133,0,.376,.065,.296,steel)
        box(s*3.29,1.205,0,.396,.139,.049,ink,'cushion',0,.242)
        box(s*3.29,1.197,.028,.356,.108,.016,0x354a52,'light',0,.242)
        box(s*2.013,1.112,-.041,1.143,.036,.499,walnut,'wood')
        for(let j=0;j<6;j++){
          const u=s*(1.556+j*.183)
          box(u,1.188,-.037,.108,.123,.108,ivory,'post')
          box(u,1.187,-.037,.111,.067,.111,finish.band,'post')
          box(u,1.254,-.037,.117,.016,.117,white,'post')
        }
      }
      for(let j=0;j<3;j++){
        const u=(j-1)*.376
        box(u,1.1175,-.098,.344,.032,.422,steel)
        for(let k=0;k<4;k++)box(u,1.139+k*.032,-.098,.333,.032,.412,0x6a5240)
      }
      break
    case 'planter':
      box(0,.042,0,.413,.084,.413,steel,'post')
      box(0,.304,0,.451,.482,.451,0xdfdccc,'disc')
      box(0,.545,0,.475,.039,.475,alloy,'disc')
      box(0,.564,0,.425,.018,.425,0x40362e,'post')
      for(let j=0;j<18;j++){
        const angle=j*2.4+shade,tilt=.095+j*.054,height=.674-j*.021+.034*Math.sin(j*4.13+shade)
        const length=.193-j*.008,radius=Math.sin(tilt)*height*.5
        const dx=Math.sin(angle),dz=Math.cos(angle),bottom=.565+length
        rod(.013*dx,.549,.013*dz,.047*dx,bottom+.042,.047*dz,.009,0x517630)
        const spread=radius+.045
        box(spread*dx,bottom+height*.5*Math.cos(tilt),spread*dz,
          .434-j*.008,height,.163,[0xf3f4dd,0xf5ffce,0xbedfbe,0xd8f5fb][j%4],'frond',angle,tilt,.052*Math.sin(angle*3))
      }
      break
    case 'plinth':
      box(0,.056,0,w-.066,.112,d-.066,steel)
      box(0,.498,0,w,.823,d,white)
      box(0,.911,0,w-.041,.029,d-.041,0xffedcf,'light')
      box(0,.943,0,w,.042,d,ivory)
      box(0,1.434,0,w-.097,.935,d-.097,0xa9d4d5,'glass')
      box(0,1.906,0,w-.081,.035,d-.081,white)
      for(const s of sides)for(const t of sides)box(s*.536,1.416,t*.536,.017,.964,.017,alloy)
      box(.259,1.002,.442,.297,.107,.016,white,'enamel',0,-.703)
      box(.259,1.005,.451,.214,.014,.009,ink,'enamel',0,-.703)
      if(style===0){
        box(0,1.386,0,.146,.85,.147,steel)
        for(let j=0;j<11;j++)box(0,1.009+j*.077,0,.729,.061,.414,j%2?0xa6303c:walnut,'wood',j*.241)
      }else if(style===1){
        box(0,1.247,0,.654,.566,.614,steel,'leaf')
        box(0,1.617,0,.445,.478,.483,red,'leaf')
        box(0,1.526,0,.883,.039,.86,0xd1a755,'disc',0,.52)
      }else{
        box(0,.979,0,.959,.037,.677,ink)
        for(let j=0;j<9;j++){
          const height=.475+.351*Math.sin(j*.36)
          box((j-4)*.099,.996+height*.5,0,.068,height,.53,j%2?alloy:ivory,'enamel',.101*Math.sin(.77*j))
        }
      }
      break
    case 'treadmill':
      box(0,.019,0,w-.101,.038,d-.178,ink)
      box(0,.137,0,w,.219,d,steel,'cushion')
      box(0,.229,.078,w-.184,.084,d-.256,ink,'cushion')
      for(const s of sides){
        box(s*.415,.245,.079,.079,.045,d-.287,alloy)
        box(s*.415,.269,.079,.027,.009,d-.324,steel)
        rod(s*.403,.163,-.65,s*.403,1.161,-.85,.084,alloy)
        rod(s*.403,.994,-.802,s*.403,.947,-.133,.086,ink)
        box(s*.403,.956,-.271,.093,.088,.157,steel,'cushion',0,.064)
        box(s*.32,1.256,-.851,.103,.02,.103,ink,'post',0,.41)
      }
      box(0,.289,-.945,.841,.189,.262,steel,'cushion')
      box(0,1.163,-.857,.943,.184,.39,steel,'cushion',0,.418)
      box(0,1.24,-.826,.419,.055,.249,ink,'cushion',0,.418)
      box(0,1.272,-.811,.375,.017,.222,0x2c4a58,'light',0,.418)
      box(0,1.233,-.651,.082,.064,.057,red)
      for(let j=0;j<5;j++)box((j-2)*.063,1.307,-.861,.044,.016,.049,j===2?0x79bd94:0x628c9d,'light',0,.418)
      break
  }
}
