import * as T from 'three'

const castVertex=`
  uniform mat4 frameCast;
  uniform highp sampler2D frameHulls;
  attribute vec4 pose;
  varying float fade;
  void main(){
    fade=pose.y;
    vec3 part=texelFetch(frameHulls,ivec2(gl_VertexID,int(pose.x)),0).xyz;
    part.yz+=pose.zw;
    vec4 clip=frameCast*instanceMatrix*vec4(part,1.);
    gl_Position=vec4(clip.xyz*2.-1.,1.);
  }`

let basis
const outlines=new WeakMap(),warming=new WeakMap()

function directions(){
  if(basis)return basis
  const unit=new T.IcosahedronGeometry(1,1)
  const positions=unit.attributes.position
  const vertices=[],indices=[],ids=new Map()
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i)
    const key=[x,y,z].join(',')
    if(!ids.has(key)){
      ids.set(key,vertices.length/3)
      vertices.push(x,y,z)
    }
    indices.push(ids.get(key))
  }
  unit.dispose()
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.setIndex(indices)
  const pairs=[]
  for(let i=0;i<vertices.length;i+=3){
    const x=vertices[i],y=vertices[i+1],z=vertices[i+2]
    const opposite=ids.get([-x,-y,-z].join(','))
    if(opposite>i/3)pairs.push({x,y,z,high:4*(i/3),low:4*opposite,ix:x<0?0:3,iy:y<0?1:4,iz:z<0?2:5})
  }
  basis={geometry,pairs,size:4*vertices.length/3}
  return basis
}

const blockSize=48
function project({points,boxes},n){
  const {pairs,size}=directions()
  const hull=new Float32Array(size)
  let end=0
  for(let offset=0;offset<n;offset+=blockSize){
    const limit=Math.min(n,offset+blockSize)
    let left=Infinity,bottom=Infinity,back=Infinity,right=-Infinity,top=-Infinity,front=-Infinity
    for(let k=offset;k<limit;k+=3){
      const x=points[k],y=points[k+1],z=points[k+2]
      left=Math.min(left,x);bottom=Math.min(bottom,y);back=Math.min(back,z)
      right=Math.max(right,x);top=Math.max(top,y);front=Math.max(front,z)
    }
    boxes[end++]=left;boxes[end++]=bottom;boxes[end++]=back
    boxes[end++]=right;boxes[end++]=top;boxes[end++]=front
  }
  for(const {x,y,z,high,low,ix,iy,iz} of pairs){
    let max=-Infinity,min=Infinity,a=0,b=0
    for(let box=0,offset=0;box<end;box+=6,offset+=blockSize){
      if(x*boxes[box+ix]+y*boxes[box+iy]+z*boxes[box+iz]<=max&&
         x*boxes[box+3-ix]+y*boxes[box+5-iy]+z*boxes[box+7-iz]>=min)continue
      const limit=Math.min(n,offset+blockSize)
      for(let k=offset;k<limit;k+=3){
        const d=x*points[k]+y*points[k+1]+z*points[k+2]
        if(d>max){max=d;a=k}
        if(d<min){min=d;b=k}
      }
    }
    hull[high]=points[a];hull[high+1]=points[a+1];hull[high+2]=points[a+2];hull[high+3]=1
    hull[low]=points[b];hull[low+1]=points[b+1];hull[low+2]=points[b+2];hull[low+3]=1
  }
  return hull
}

function movingGroups(p,travel,index){
  const lists=new Map()
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    const y=(p.getY(a)+p.getY(b)+p.getY(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3
    const key=travel.getZ(a)>0?(travel.getX(a)===0?1:2):y>.067?3:y<-.082?4:5+Math.floor((.05-z)/.245)
    if(!lists.has(key))lists.set(key,new Set())
    lists.get(key).add(a).add(b).add(c)
  }
  return lists.values()
}

function hasTravel(data){
  if(data)for(let i=0;i<data.length;i++)if(data[i])return true
  return false
}

function outline(geometry,work){
  const {position:p,travel,textile}=geometry.attributes,index=geometry.index
  const tail=travel?.normalized===true&&textile?.array[2]===29
  const known=outlines.get(p)
  if(known&&known.index===index&&known.travel===travel&&known.tail===tail&&
     known.vertices===p.version&&known.faces===index.version&&known.motion===travel?.version)return known.rows
  if(!work.tags||work.tags.length<p.count){
    const count=Math.max(2048,p.count)
    work.tags=new Uint8Array(count)
    work.points=new Float64Array(count*3)
    work.boxes=new Float64Array(Math.ceil(count*3/blockSize)*6)
  }
  const {tags,points}=work,rows=[]
  if(!tail&&hasTravel(travel?.array)){
    for(const group of movingGroups(p,travel,index.array)){
      let n=0
      const id=group.values().next().value
      for(const i of group){
        points[n++]=p.getX(i);points[n++]=p.getY(i);points[n++]=p.getZ(i)
      }
      rows.push({hull:project(work,n),moving:travel.getZ(id),dy:travel.getX(id),dz:travel.getY(id)})
    }
  }else if(index.count){
    tags.fill(0,0,p.count)
    const ids=index.array,xyz=p.array
    const direct=p.itemSize===3&&!p.normalized&&!p.isInterleavedBufferAttribute
    let n=0
    for(let j=0;j<ids.length;j++){
      const i=ids[j]
      if(tags[i])continue
      tags[i]=1
      if(direct){
        const k=i*3
        points[n++]=xyz[k];points[n++]=xyz[k+1];points[n++]=xyz[k+2]
      }else{
        points[n++]=p.getX(i);points[n++]=p.getY(i);points[n++]=p.getZ(i)
      }
    }
    rows.push({hull:project(work,n),moving:0,dy:0,dz:0})
  }
  outlines.set(p,{index,travel,tail,vertices:p.version,faces:index.version,motion:travel?.version,rows})
  return rows
}

const yields=()=>new Promise(resolve=>setTimeout(resolve,0))
export function preheatFrameShadows(bodies,yieldFrame=yields,budgetMs=4){
  const group=bodies.group
  if(warming.has(group))return warming.get(group)
  async function run(){
    const work={}
    let deadline=performance.now()+budgetMs
    for(const source of group.children){
      if(!source.isInstancedMesh||!source.receiveShadow)continue
      outline(source.geometry,work)
      if(performance.now()>=deadline){
        await yieldFrame()
        deadline=performance.now()+budgetMs
      }
    }
  }
  const ready=Promise.resolve().then(run).finally(()=>warming.delete(group))
  warming.set(group,ready)
  return ready
}

function silhouette(bodies,cast){
  const basis=directions(),geometry=basis.geometry.clone()
  const parts=[],work={}
  for(const source of bodies.group.children){
    if(!source.isInstancedMesh||!source.receiveShadow)continue
    for(const row of outline(source.geometry,work))parts.push({source,row:parts.length,...row})
  }
  const capacity=parts.reduce((n,p)=>n+p.source.instanceMatrix.count,0)
  const pose=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  geometry.setAttribute('pose',pose.setUsage(T.DynamicDrawUsage))
  const hulls=new Float32Array(parts.length*basis.size)
  for(const part of parts)hulls.set(part.hull,part.row*basis.size)
  const map=new T.DataTexture(hulls,basis.size/4,parts.length,T.RGBAFormat,T.FloatType)
  map.needsUpdate=true
  const material=new T.ShaderMaterial({
    uniforms:{frameCast:{value:cast},frameHulls:{value:map}},vertexShader:castVertex,fragmentShader:castFragment,
    colorWrite:false,side:T.DoubleSide,toneMapped:false
  })
  const proxy=new T.InstancedMesh(geometry,material,capacity)
  proxy.frustumCulled=false
  proxy.matrixAutoUpdate=false
  proxy.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const smooth=T.MathUtils.smoothstep
  function update(){
    let count=0
    for(const {source,row,moving,dy,dz} of parts){
      if(!source.visible||!source.count)continue
      proxy.instanceMatrix.array.set(source.instanceMatrix.array.subarray(0,source.count*16),count*16)
      const state=source.geometry.attributes.pulse
      for(let i=0;i<source.count;i++){
        const f=moving&&state.getW(i)
        const grab=f?smooth(f,.04,.26)*(1-smooth(f,.79,.98)):0
        const slide=f?smooth(f,.28,.45)*(1-smooth(f,.52,.75)):0
        pose.setXYZW(count++,row,state.getZ(i),dy*grab-.136*slide,dz*grab+.014*slide)
      }
    }
    proxy.count=count
    if(count){
      proxy.instanceMatrix.clearUpdateRanges()
      proxy.instanceMatrix.addUpdateRange(0,count*16)
      pose.clearUpdateRanges()
      pose.addUpdateRange(0,count*4)
      proxy.instanceMatrix.needsUpdate=pose.needsUpdate=true
    }
    return count
  }
  function dispose(){
    proxy.dispose()
    geometry.dispose()
    map.dispose()
    material.dispose()
  }
  return {proxy,update,dispose}
}
const castFragment=`
  varying float fade;
  void main(){
    if(fade>0.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<fade)discard;
    gl_FragColor=vec4(0.);
  }`
const receive=`
  #include <lights_fragment_end>
  if(framePower>0.&&all(greaterThan(frameCoord,vec3(0.)))&&all(lessThan(frameCoord,vec3(1.)))){
    vec3 uvh=frameCoord-vec3(0.,0.,.00035);
    vec3 ox=vec3(framePixel.x,0.,0.);
    vec3 oy=vec3(0.,framePixel.y,0.);
    float light=texture(frameDepth,uvh+ox)+texture(frameDepth,uvh-ox)
               +texture(frameDepth,uvh+oy)+texture(frameDepth,uvh-oy);
    float dim=framePower*(1.-.25*light);
    reflectedLight.directDiffuse*=1.-.97*dim;
    reflectedLight.directSpecular*=1.-dim;
    reflectedLight.indirectDiffuse*=1.-.082*dim;
  }`

function install(material,uniforms){
  const original=material.onBeforeCompile,cache=material.customProgramCacheKey,key=cache.call(material)
  function apply(shader,renderer){
    original.call(this,shader,renderer)
    Object.assign(shader.uniforms,uniforms)
    const varying='varying vec3 frameCoord;\n'
    shader.vertexShader='uniform mat4 frameProject;\n'+varying+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 framePosition=vec4(transformed,1.);
      #ifdef USE_BATCHING
        framePosition=batchingMatrix*framePosition;
      #endif
      #ifdef USE_INSTANCING
        framePosition=instanceMatrix*framePosition;
      #endif
      frameCoord=(frameProject*modelMatrix*framePosition).xyz;`)
    shader.fragmentShader='uniform highp sampler2DShadow frameDepth; uniform vec2 framePixel; uniform float framePower;\n'+varying+
      shader.fragmentShader.replace('#include <lights_fragment_end>',receive)
  }
  material.onBeforeCompile=apply
  material.customProgramCacheKey=()=>key+'-frame-light'
  material.needsUpdate=true
  return ()=>{
    if(material.onBeforeCompile!==apply)return
    material.onBeforeCompile=original
    material.customProgramCacheKey=cache
    material.needsUpdate=true
  }
}

export function createFrameShadows(renderer,scene,fields,bodies,compact=false){
  const disabled={enabled:false,update(){},dispose(){}}
  if(compact||!renderer.shadowMap.enabled)return disabled
  const sun=scene.children.find(o=>o.isDirectionalLight&&o.castShadow)
  if(!sun||renderer.capabilities.maxTextureSize<1664||!bodies.group.children.some(o=>o.isInstancedMesh&&o.receiveShadow))return disabled
  const width=1152,height=1664
  const depthTexture=new T.DepthTexture(width,height,T.UnsignedShortType)
  depthTexture.compareFunction=T.LessEqualCompare
  depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter
  const buffer=new T.WebGLRenderTarget(width,height,{format:T.RedFormat,depthTexture})
  const surface=new T.Matrix4(),cast=new T.Matrix4()
  const uniforms={
    frameDepth:{value:depthTexture},framePixel:{value:new T.Vector2(.64/width,.64/height)},
    frameProject:{value:surface},framePower:{value:0}
  }
  const receiving=new Set()
  const names=new Set([
    'University Square · lawn','University Square · grass blades','University Square · two granite steps',
    'Stair flights','Eastern wings · limestone/solid','CDEF Court · paving/solid','CDEF Court · brick/solid',
    'J west / walkway','Li Ka Shing Tower · podium hall · finish/solid','Shaw / arcade paving'
  ])
  function collect(o){
    if(!o.isMesh||!o.receiveShadow)return
    const name=o.name||o.parent?.name||''
    if(!names.has(name)&&!/^B(?:3655618355|3659318508|3662618344)/.test(name))return
    for(const material of [o.material].flat()){
      if(material.isMeshStandardMaterial||material.isMeshLambertMaterial||material.isMeshPhongMaterial)receiving.add(material)
    }
  }
  scene.traverse(collect)
  for(const field of Object.values(fields))field.group.traverse(collect)
  const restore=Array.from(receiving,m=>install(m,uniforms))
  function attach(group){
    const material=group.getObjectByName('Roof · decks')?.material
    if(!material||receiving.has(material))return
    receiving.add(material)
    restore.push(install(material,uniforms))
  }
  const shadows=new T.Scene(),camera=new T.Camera(),body=silhouette(bodies,cast)
  shadows.add(body.proxy)
  const inverse=new T.Matrix4(),dir=new T.Vector3(),target=new T.Vector3()
  let ready=false,disposed=false
  function update(active,layout,quality,observer,climate){
    const enabled=quality!=='performance'&&bodies.group.visible
    uniforms.framePower.value=0
    if(disposed||!enabled&&ready)return
    active.group.updateWorldMatrix(true,false)
    inverse.copy(active.group.matrixWorld).invert()
    sun.getWorldPosition(dir).sub(sun.target.getWorldPosition(target)).transformDirection(inverse)
    if(dir.y<.08)return
    const u=.5/(Math.min(42,layout.width)+2.8),v=.5/(Math.min(58,layout.depth)+2.8)
    const focus=layout.id==='campus'?observer:null
    const reference=observer?.y??12
    const x=(focus?.x??0)-dir.x*reference/dir.y,z=(focus?.z??0)-dir.z*reference/dir.y
    const offsetX=.5-Math.round(x*u*width)/width,offsetZ=.5-Math.round(z*v*height)/height
    cast.set(u,-dir.x*u/dir.y,0,offsetX,0,-dir.z*v/dir.y,v,offsetZ,0,-.008,0,.96,0,0,0,1)
    surface.multiplyMatrices(cast,inverse)
    bodies.group.updateMatrix()
    cast.multiply(bodies.group.matrix)
    const count=body.update()
    if(!count&&ready)return
    const previous=renderer.getRenderTarget(),clear=renderer.autoClear
    const face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel()
    try{
      renderer.setRenderTarget(buffer)
      renderer.autoClear=false
      renderer.clear(false,true,false)
      renderer.render(shadows,camera)
      ready=true
      const power=climate?1-.43*climate.x-.27*climate.y-.19*climate.w:1
      uniforms.framePower.value=enabled&&count?power:0
    }finally{
      renderer.autoClear=clear
      renderer.setRenderTarget(previous,face,mip)
    }
  }
  function dispose(){
    if(disposed)return
    disposed=true
    for(const undo of restore)undo()
    body.dispose()
    buffer.dispose()
  }
  return {enabled:true,update,attach,dispose}
}
