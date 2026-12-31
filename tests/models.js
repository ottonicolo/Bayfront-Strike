import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'

const poses={
  square:[[-39,13.33,90],[-21,14.25,47],56],
  steps:[[-42,13.02,99.85],[-24,12.46,67],53],
  garden:[[-45,78,105],[-25.2,11.64,66],51],
  innovation:[[40,33,-100],[-29,41,-128],57],
  tower:[[39,62,-54],[-28,41,-124],53],
  campus:[[222,272,149],[0,14,-38],54]
}
const round=n=>Math.round(n*1000)/1000
const coordinates=p=>p.toArray().map(round)
function geometry(g,summary,name,check){
  const {position,normal,uv}=g.attributes
  const n=g.index?.count??position.count
  check(position.itemSize===3&&position.count>0&&n%3===0,name+' invalid triangle attributes')
  summary.vertices+=position.count
  if(normal)summary.normalCount+=normal.count
  if(g.index)check(!g.index.array.some(i=>i>=position.count),name+' index out of range')
  if(normal)check(normal.count===position.count&&normal.itemSize===3,name+' malformed normals')
  else summary.flatShaded.push(name)
  if(uv)check(uv.count===position.count&&uv.itemSize===2,name+' malformed UV')
  let bad=0
  for(let i=0;i<position.count;i++){
    const v=position.getX(i)+position.getY(i)+position.getZ(i)
    if(!Number.isFinite(v))bad++
    if(uv&&!Number.isFinite(uv.getX(i)+uv.getY(i)))bad++
    if(normal){
      const x=normal.getX(i),y=normal.getY(i),z=normal.getZ(i)
      const length=x*x+y*y+z*z
      if(!(length>.94&&length<1.06))bad++
    }
  }
  check(!bad,name+' invalid positions, UVs or unit normals: '+bad)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3()
  const ix=i=>g.index?g.index.getX(i):i
  let reversed=0,collapsed=0
  for(let i=0;i<n;i+=3){
    const x=ix(i),y=ix(i+1),z=ix(i+2)
    a.fromBufferAttribute(position,x)
    b.fromBufferAttribute(position,y).sub(a)
    c.fromBufferAttribute(position,z).sub(a)
    b.cross(c)
    if(b.lengthSq()<1e-16){collapsed++;continue}
    if(!normal)continue
    v.fromBufferAttribute(normal,x).add(w.fromBufferAttribute(normal,y)).add(w.fromBufferAttribute(normal,z))
    if(b.dot(v)<0&&b.dot(v)**2>b.lengthSq()*v.lengthSq()*.64)reversed++
  }
  summary.collapsed+=collapsed
  summary.reversed+=reversed
  if(reversed||collapsed)summary.suspects.push({name,reversed,collapsed,triangles:n/3})
}

async function inspect(file){
  const errors=[],warnings=[]
  const check=(ok,why)=>{if(!ok&&errors.length<40)errors.push(why)}
  const square=file==='PolyU-Battleground-Canopy.glb'
  const cameras=square?['square','steps','garden']:['square','garden','innovation','tower','campus']
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
  renderer.setSize(1440,900)
  document.body.appendChild(renderer.domElement)
  const gl=renderer.getContext()
  const t0=performance.now()
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const model=await loader.loadAsync('/'+file)
  const loadMs=round(performance.now()-t0)
  const root=model.scene,doc=model.parser.json,meta=doc.asset.extras||{}
  root.updateMatrixWorld(true)
  check(doc.asset.version==='2.0'&&doc.scenes?.length>0,'Invalid glTF scene')
  check(!!doc.asset.copyright,'Missing attribution')
  check(meta.horizontalCRS==='EPSG:2326'&&meta.elevation==='HKPD','Missing coordinate reference')
  check(meta.units==='metres'&&meta.axis==='east, up, south','Unexpected units or axes')
  check([836560,818350,0].every((x,i)=>meta.origin?.[i]===x),'Invalid survey origin')
  check([...doc.buffers,...doc.images].every(e=>!e.uri||e.uri.startsWith('data:')),'External dependencies')
  const nodes=doc.nodes,groups=nodes.filter(n=>n.children?.length)
  const top=nodes[doc.scenes[doc.scene??0].nodes[0]]
  const levels=(top.children||[]).map(i=>nodes[i].name)
  check(!!top.name&&nodes.every(n=>n.name?.trim())&&doc.meshes.every(m=>m.name?.trim()),'Unnamed objects')
  for(const name of square?['University Square','Routes']:['University Square','Routes','Buildings','Terrain']){
    check(levels.includes(name),'Missing group '+name)
  }
  const summary={meshes:0,vertices:0,normalCount:0,triangles:0,collapsed:0,reversed:0,flatShaded:[],suspects:[]}
  const geometrySeen=new Set(),materials=new Set(),textures=new Set()
  let lawn,tower,steps
  root.traverse(o=>{
    const name=nodes[model.parser.associations.get(o)?.nodes]?.name||o.userData.name||o.name
    if(name==='University Square · lawn'&&o.isMesh)lawn=o
    if(name==='University Square · two granite steps'&&o.isMesh)steps=o
    if(name==='Jockey Club Innovation Tower'&&!o.isMesh&&!tower)tower=o
    if(!o.isMesh)return
    const g=o.geometry
    check(o.matrixWorld.elements.every(Number.isFinite)&&Math.abs(o.matrixWorld.determinant())>1e-15,name+' invalid transform')
    summary.meshes++
    summary.triangles+=(g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)
    if(!geometrySeen.has(g)){geometry(g,summary,name,check);geometrySeen.add(g)}
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      materials.add(m)
      if(m.map){
        check(!!g.attributes.uv,name+' missing texture coordinates')
        check(m.map.colorSpace===T.SRGBColorSpace,name+' missing sRGB base color')
      }
      for(const v of Object.values(m))if(v?.isTexture)textures.add(v)
    }
    o.castShadow=!o.material.transparent
    o.receiveShadow=true
  })
  summary.uniqueGeometries=geometrySeen.size
  summary.materials=materials.size
  summary.suspects.sort((a,b)=>b.reversed+b.collapsed-a.reversed-a.collapsed)
  summary.suspects=summary.suspects.slice(0,16)
  check(summary.meshes&&summary.triangles,'Empty scene')
  check(summary.normalCount>0,'No stored normals')
  check(summary.normalCount>summary.vertices*.5,'Majority of vertices lack normals')
  if(meta.triangles!=null)check(summary.triangles===meta.triangles,'Triangle metadata differs from the loaded scene')
  check(summary.reversed<summary.triangles*.1,'Systematic normal reversal')
  check(summary.collapsed<summary.triangles*.05,'Too many collapsed triangles')
  if(summary.flatShaded.length)warnings.push(summary.flatShaded.length+' geometries rely on flat face normals')
  if(summary.reversed)warnings.push(summary.reversed+' triangles oppose their vertex normals')
  if(summary.collapsed)warnings.push(summary.collapsed+' triangles have negligible area')
  const images=await model.parser.getDependencies('texture')
  const textureStats={active:textures.size,embedded:doc.images.length,megapixels:0,sizes:{},types:{}}
  for(const img of doc.images)textureStats.types[img.mimeType]=(textureStats.types[img.mimeType]||0)+1
  for(const tex of images){
    const w=tex?.image?.width,h=tex?.image?.height
    check(w&&h&&Math.max(w,h)<=renderer.capabilities.maxTextureSize,'Undecoded or oversized image '+(tex?.name||''))
    if(!w||!h)continue
    const key=w+'×'+h
    textureStats.sizes[key]=(textureStats.sizes[key]||0)+1
    textureStats.megapixels+=w*h
  }
  textureStats.rgbaBaseMiB=round(textureStats.megapixels*4/1048576)
  textureStats.megapixels=round(textureStats.megapixels/1e6)
  check(images.length&&textures.size&&[...textures].every(t=>t.image?.width&&t.image?.height),'Missing loaded textures')
  const bounds=new T.Box3().setFromObject(root,true)
  const dimensions={min:coordinates(bounds.min),max:coordinates(bounds.max)}
  check(!bounds.isEmpty()&&[...dimensions.min,...dimensions.max].every(Number.isFinite),'Invalid world bounds')
  function landmark(o,key,min,max,tolerance=1.4){
    check(!!o,'Missing '+key)
    if(!o)return
    const b=new T.Box3().setFromObject(o,true)
    dimensions[key]={min:coordinates(b.min),max:coordinates(b.max)}
    check(b.min.distanceTo(new T.Vector3(...min))<tolerance&&b.max.distanceTo(new T.Vector3(...max))<tolerance,key+' scale or position mismatch')
  }
  landmark(lawn,'lawn',[-50.31,11.638,36.32],[-.45,11.638,99.77])
  landmark(steps,'steps',[-50.99,11.27,33.12],[.93,11.64,100.45])
  if(!square){
    landmark(tower,'innovation',[-69.86,11.15,-172.34],[14.07,75.65,-72.37],.08)
    const anchors=[[-19.897,12.79,-81.924],[-16.16,12.79,-86.911],[-14.586,12.768,-79.264],[-8.607,12.79,-76.734]].map(x=>new T.Vector3(...x))
    const error=anchors.map(()=>Infinity),p=new T.Vector3()
    tower?.traverse(o=>{
      if(!o.isMesh)return
      const pos=o.geometry.attributes.position
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
        if(Math.abs(p.y-12.79)>.12)continue
        for(let j=0;j<anchors.length;j++)error[j]=Math.min(error[j],p.distanceTo(anchors[j]))
      }
    })
    dimensions.innovationEntryError=error.map(round)
    check(error.every(d=>d<.04),'JCIT entrance or stair landing shifted')
  }
  if(lawn){
    const b=new T.Box3(),p=new T.Vector3()
    const transform=new T.Matrix4().makeRotationY(.27053).multiply(lawn.matrixWorld)
    const positions=lawn.geometry.attributes.position
    for(let i=0;i<positions.count;i++)b.expandByPoint(p.fromBufferAttribute(positions,i).applyMatrix4(transform))
    const span=b.getSize(p)
    dimensions.lawnSizeMetres=[round(span.x),round(span.z)]
    check(Math.abs(span.x-36.27)<.18&&Math.abs(span.z-55.79)<.18,'Lawn metric dimensions')
    const ray=new T.Raycaster(new T.Vector3(-25.3,21,67.2),new T.Vector3(0,-1,0))
    const ground=ray.intersectObject(lawn)[0]
    dimensions.lawnHeight=ground?round(ground.point.y):null
    check(ground&&Math.abs(ground.point.y-11.638)<.05,'Lawn centre height')
  }
  const scene=new T.Scene(),sun=new T.DirectionalLight(0xfff0dc,2.55)
  scene.background=new T.Color(0xcadfea)
  scene.add(root,new T.HemisphereLight(0xf4f9ff,0xecdac8,1.87),sun,sun.target)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(2048)
  sun.shadow.bias=-.00019
  sun.shadow.normalBias=.073
  const pixels=new Uint8Array(1440*900*4)
  window.draw=view=>{
    const [p,q,fov]=poses[view]
    const camera=new T.PerspectiveCamera(fov,1.6,.18,3500)
    camera.position.fromArray(p)
    camera.lookAt(...q)
    const r=view==='campus'?337:view==='innovation'?99:68
    sun.target.position.fromArray(q)
    sun.position.copy(sun.target.position).add(new T.Vector3(144,299,130))
    Object.assign(sun.shadow.camera,{near:.3,far:860,left:-r,right:r,top:r,bottom:-r})
    sun.shadow.camera.updateProjectionMatrix()
    renderer.render(scene,camera)
    gl.readPixels(0,0,1440,900,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    const gpuError=gl.getError()
    let sum=0,squared=0,n=0,different=0
    for(let i=0;i<pixels.length;i+=68){
      const y=pixels[i]*.213+pixels[i+1]*.715+pixels[i+2]*.072
      sum+=y;squared+=y*y;n++
      if(Math.abs(pixels[i]-202)+Math.abs(pixels[i+1]-223)+Math.abs(pixels[i+2]-234)>11)different++
    }
    const deviation=Math.sqrt(Math.max(0,squared/n-(sum/n)**2))
    const {triangles,calls}=renderer.info.render
    const passed=!gl.isContextLost()&&!gpuError&&triangles>0&&different/n>.075&&deviation>6
    return {view,p,q,fov,passed,triangles,calls,gpuError,coverage:round(different/n),deviation:round(deviation)}
  }
  return {loadMs,cameras,metadata:meta,groups:groups.length,topLevel:levels,dimensions,summary,textures:textureStats,errors,warnings}
}
window.inspect=name=>Promise.race([
  inspect(name),new Promise((_,reject)=>setTimeout(()=>reject(Error('Loading timeout')),180000))
])
