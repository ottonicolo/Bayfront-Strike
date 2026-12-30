import * as T from 'three'

const halls={
  bayUG:{height:10.091,layer:17,group:'HHB / ',world:true,box:[490,554,30,117],center:[522.14,11.72,77.34]},
  bayFirst:{height:15.217,layer:18,group:'HHB / ',world:true,box:[490,554,30,117],center:[522.14,16.86,77.34]},
  tower:{height:12.305,layer:15,group:'Li Ka Shing Tower · podium hall',box:[-12.1,14.18,9.16,15.985],center:[1.37,13.93,13.68]},
  library:{height:11.352,layer:16,group:'Library · podium foyer',box:[19.685,35.581,51.88,60.23],center:[21.346,12.976,56.15]}
}
export function polishedStone(maps,room){
  const floor=new T.MeshStandardMaterial({map:maps.limestone||maps.stone,vertexColors:true,roughness:.36})
  floor.name='Honed limestone'
  floor.userData.room=room
  const active={value:0},surface={value:null}
  floor.customProgramCacheKey=()=> 'polished-stone-'+room
  floor.bindReflection=(texture,power)=>{
    surface.value=texture
    active.value=power
  }
  floor.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{floorReflection:surface,reflectance:active})
    s.vertexShader='varying vec3 mirrorUV;varying vec2 floorGrid;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      mirrorUV=gl_Position.xyw;
      vec2 xz=(modelMatrix*vec4(position,1.)).xz;
      vec2 plan=mat2(.963629,-.267242,.267242,.963629)*xz;
      ${room==='tower'?`vec2 local=mat2(.9999944,.0033558,-.0033558,.9999944)*(plan-vec2(-13.995,15.71));
      floorGrid=(local-vec2(15.644,-.595))/vec2(1.198,1.11);`:`floorGrid=(plan-vec2(19.958,56.065))/vec2(.93,.925);`}
    `)
    s.fragmentShader='varying vec3 mirrorUV;varying vec2 floorGrid;uniform highp sampler2D floorReflection;uniform float reflectance;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 d=abs(fract(floorGrid+.5)-.5);
      vec2 smoothness=max(vec2(.00025),fwidth(floorGrid)*.65);
      vec2 grout=1.-smoothstep(vec2(.00155)-smoothness,vec2(.00155)+smoothness,d);
      grout*=min(vec2(1.),.00272/smoothness);
      float edge=max(grout.x,grout.y);
      vec2 tile=floor(floorGrid);
      float p=fract(52.982*fract(dot(tile,vec2(.06711,.00584))));
      vec2 st=vMapUv*.934+vec2(.42,.58)*p;
      vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
      vec3 marble=textureGrad(map,st,dx,dy).rgb;
      vec3 cloud=texture2D(map,mat2(1.21,.64,-.64,1.21)*vMapUv).rgb;
      diffuseColor.rgb*=mix(marble,cloud,.23)*(.95+.098*p)*(1.-.525*edge);
    `).replace('#include <opaque_fragment>',`
      vec2 mirrorPoint=.5+.5*vec2(1.,-1.)*mirrorUV.xy/mirrorUV.z;
      vec2 waviness=(vec2(marble.g,cloud.b)-.61)*.0026;
      float cosine=max(0.,dot(normal,normalize(vViewPosition)));
      float fresnel=.063+.331*pow(1.-cosine,3.27);
      float level=1.53+1.43*cosine+(.71-cloud.g)*.625;
      float weight=fresnel*(1.-.835*edge)*reflectance;
      vec3 reflected=textureLod(floorReflection,mirrorPoint+waviness,level).rgb;
      outgoingLight=outgoingLight*(1.-weight*.91)+weight*reflected*1.16;
      #include <opaque_fragment>
    `)
  }
  return floor
}

export function polishedRooms(renderer,scene,camera,small){
  const surfaces=new Map(),mirrored=[]
  scene.traverse(o=>{
    if(o.isLight){
      for(const h of Object.values(halls))o.layers.enable(h.layer)
    }
    if(!o.isMesh)return
    if(o.material?.bindReflection)surfaces.set(halls[o.material.userData.room],o.material)
    else for(const h of Object.values(halls)){
      if(!h.world){
        if(o.name.startsWith(h.group))o.layers.enable(h.layer)
      }else if((o.parent?.name.startsWith(h.group)||o.name==='HHB / Directory')&&!o.name.startsWith('Upper levels')){
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
        const {min,max}=o.geometry.boundingBox
        if(max.y>h.height+.05&&min.y<h.height+6.3)o.layers.enable(h.layer)
      }
    }
    if(o.frustumCulled&&Object.values(halls).some(h=>o.layers.isEnabled(h.layer)))mirrored.push(o)
  })
  if(!surfaces.size)return
  const target=new T.WebGLRenderTarget(small?448:832,small?280:520,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const mirror=new T.PerspectiveCamera()
  const aim=new T.Vector3(),dir=new T.Vector3()
  const plane=new T.Plane(),clipping=new T.Vector4(),corner=new T.Vector4()
  const c=Math.cos(.27053),s=Math.sin(.27053)
  function draw(h,position,view,power){
    const old=renderer.getRenderTarget()
    mirror.layers.set(h.layer)
    mirror.position.copy(position)
    mirror.position.y=2*h.height-position.y
    view.y=-view.y
    mirror.lookAt(aim.copy(mirror.position).add(view))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
    if(h.world){
      mirror.updateMatrixWorld()
      plane.setComponents(0,1,0,-h.height-.011).applyMatrix4(mirror.matrixWorldInverse)
      clipping.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
      corner.set(Math.sign(clipping.x),Math.sign(clipping.y),1,1).applyMatrix4(mirror.projectionMatrixInverse)
      clipping.multiplyScalar(2/clipping.dot(corner))
      const projection=mirror.projectionMatrix.elements
      projection[2]=clipping.x
      projection[6]=clipping.y
      projection[10]=clipping.z+1
      projection[14]=clipping.w
      mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    }
    renderer.setRenderTarget(target)
    renderer.render(scene,mirror)
    renderer.setRenderTarget(old)
    surfaces.get(h).bindReflection(target.texture,power)
  }
  for(const o of mirrored)o.frustumCulled=false
  for(const [h] of surfaces){
    const [u,y,v]=h.center
    const center=h.world?new T.Vector3(u,y,v):new T.Vector3(c*u-s*v,y,s*u+c*v)
    draw(h,center,dir.set(.15,-.19,-1),0)
  }
  for(const o of mirrored)o.frustumCulled=true
  mirrored.length=0
  const before=scene.onBeforeRender
  scene.onBeforeRender=(r,view,eye,out)=>{
    if(eye===camera){
      const {x,y,z}=camera.position
      const u=c*x+s*z,v=c*z-s*x
      for(const [h,material] of surfaces){
        const [l,b,f,k]=h.box
        const a=h.world?x:u,d=h.world?z:v
        const distance=Math.hypot(Math.max(0,l-a,a-b),Math.max(0,f-d,d-k),Math.max(0,y-h.height-5))
        const power=T.MathUtils.smoothstep(y-h.height,0,.47)*(1-T.MathUtils.smoothstep(distance,2.75,10.86))
        if(h.world&&(y>h.height+5.22||y<h.height+.015))material.bindReflection(target.texture,0)
        else if(power>0)draw(h,camera.position,camera.getWorldDirection(dir),power)
        else material.bindReflection(target.texture,0)
      }
    }
    before(r,view,eye,out)
  }
}
