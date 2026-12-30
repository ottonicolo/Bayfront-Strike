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

function directions(){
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
  return geometry.setIndex(indices)
}

function outline(source,basis,parts,hulls){
  const {position:p,travel}=source.geometry.attributes
  const index=source.geometry.index.array,gun=travel.array.some(Boolean)
  const lists=new Map()
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2]
    let key=0
    if(gun){
      const y=(p.getY(a)+p.getY(b)+p.getY(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3
      if(travel.getZ(a)>0)key=travel.getX(a)===0?1:2
      else key=y>.067?3:y<-.082?4:5+Math.floor((.05-z)/.245)
    }
    if(!lists.has(key))lists.set(key,new Set())
    lists.get(key).add(a).add(b).add(c)
  }
  for(const group of lists.values()){
    const points=Array.from(group),id=points[0]
    for(let i=0;i<basis.count;i++){
      const x=basis.getX(i),y=basis.getY(i),z=basis.getZ(i)
      let best=-Infinity,at=0
      for(const j of points){
        const d=x*p.getX(j)+y*p.getY(j)+z*p.getZ(j)
        if(d>best){best=d;at=j}
      }
      hulls.push(p.getX(at),p.getY(at),p.getZ(at),1)
    }
    parts.push({source,row:parts.length,moving:travel.getZ(id),dy:travel.getX(id),dz:travel.getY(id)})
  }
}

function silhouette(bodies,cast){
  const geometry=directions(),basis=geometry.attributes.position
  const parts=[],hulls=[]
  for(const source of bodies.group.children){
    if(source.isInstancedMesh&&source.receiveShadow)outline(source,basis,parts,hulls)
  }
  const capacity=parts.reduce((n,p)=>n+p.source.instanceMatrix.count,0)
  const pose=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  geometry.setAttribute('pose',pose.setUsage(T.DynamicDrawUsage))
  const map=new T.DataTexture(new Float32Array(hulls),basis.count,parts.length,T.RGBAFormat,T.FloatType)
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
    vec3 uvh=frameCoord-vec3(0.,0.,.0014);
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
      frameCoord=(frameProject*modelMatrix*vec4(transformed,1.)).xyz;`)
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
  function collect(o){
    if(!o.isMesh||!o.receiveShadow)return
    if(o.name==='Arena · structure'||o.name==='Arena · deck'||o.name==='University Square · lawn'||
      o.name==='University Square · grass blades')receiving.add(o.material)
  }
  scene.traverse(collect)
  for(const field of Object.values(fields))field.group.traverse(collect)
  const restore=Array.from(receiving,m=>install(m,uniforms))
  const shadows=new T.Scene(),camera=new T.Camera(),body=silhouette(bodies,cast)
  shadows.add(body.proxy)
  const inverse=new T.Matrix4(),dir=new T.Vector3(),target=new T.Vector3()
  let ready=false,disposed=false
  function update(active,layout,quality){
    const enabled=quality!=='performance'&&bodies.group.visible
    uniforms.framePower.value=0
    if(disposed||!enabled&&ready)return
    active.group.updateWorldMatrix(true,false)
    inverse.copy(active.group.matrixWorld).invert()
    sun.getWorldPosition(dir).sub(sun.target.getWorldPosition(target)).transformDirection(inverse)
    if(dir.y<.08)return
    const u=.5/(layout.width+2.8),v=.5/(layout.depth+2.8)
    cast.set(u,-dir.x*u/dir.y,0,.5,0,-dir.z*v/dir.y,v,.5,0,-.08,0,.96,0,0,0,1)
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
      uniforms.framePower.value=enabled&&count?1:0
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
  return {enabled:true,update,dispose}
}
