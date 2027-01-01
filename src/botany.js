import * as T from 'three'

export function understorey(maps){
  const m=new T.MeshStandardMaterial({map:maps.mulch,roughness:.966,vertexColors:true})
  m.name='Wood chip mulch'
  m.customProgramCacheKey=()=> 'planter-mulch'
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec2 xy=vMapUv*1.39;
      vec3 a=texture2D(map,xy).rgb;
      vec3 b=texture2D(map,mat2(.839,-.544,.544,.839)*xy*.73).rgb;
      float uneven=texture2D(map,xy*.348).r;
      float focus=1.-smoothstep(.002,.019,length(fwidth(xy)));
      float split=texture2D(map,xy*4.36).g;
      float relief=clamp(.56*a.r+.44*b.g+.26*split-.094,-.109,.227);
      diffuseColor.rgb*=mix(a,b,clamp(.15+2.36*uneven,.15,.83))*(1.115+uneven+focus*relief);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 rift=vec2(dFdx(relief),dFdy(relief));
      normal=normalize(normal+vec3(clamp(.004*rift/max(length(fwidth(xy)),.0007),vec2(-.33),vec2(.33))*focus,0.));
    `)
  }
  return m
}
export function leafLight(m,strength=.68){
  m.alphaToCoverage=true
  m.customProgramCacheKey=()=> 'foliage-'+strength
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 overhead=mat3(viewMatrix)*vec3(0.,1.,0.);
      vec3 oblique=mat3(viewMatrix)*normalize(vec3(110.,199.,70.));
      vec3 seeing=normalize(vViewPosition);
      float translucent=.195*pow(max(dot(seeing,-oblique),0.),3.);
      float closeCanopy=1.-smoothstep(1.8,12.,length(vViewPosition));
      float beeswax=pow(max(dot(reflect(-seeing,normal),oblique),0.),13.);
      float gleam=beeswax*(.15+.85*closeCanopy);
      #ifdef USE_MAP
        vec2 rib=vec2(dFdx(diffuseColor.g),dFdy(diffuseColor.g));
        vec2 furrow=clamp(.023*rib/max(length(fwidth(vMapUv)),.001),vec2(-.32),vec2(.32));
        normal=normalize(normal+vec3(closeCanopy*furrow,0.));
        diffuseColor.rgb*=1.+closeCanopy*clamp((diffuseColor.g-.147)*.72,-.1,.17);
      #endif
      float sideLight=.17+.25*abs(dot(normal,oblique))+.36*max(0.,dot(normal,overhead));
      normal=normalize(normal*.55+overhead*${strength.toFixed(3)});
    `).replace('#include <opaque_fragment>',`
      outgoingLight=outgoingLight*(.57+sideLight*.76+gleam*.46)+diffuseColor.rgb*(.063+translucent*vec3(1.,.97,.58));
      #include <opaque_fragment>
    `)
  }
  return m
}
function blade(){
  const p=[],uv=[],indices=[]
  for(let j=0;j<5;j++){
    const t=[0,.17,.58,.81,1][j]
    for(let s=-1;s<2;s++){
      const r=(.5-.5*Math.cos(t*Math.PI))*1.5
      p.push(s*.28-.034*r,.31*t-.385*t*t-.036*Math.abs(s)*Math.sin(t*3.142),t)
      uv.push(.5+.28*s,t)
      if(s>-1&&j>0){
        const i=p.length/3-1
        indices.push(i-4,i-1,i-3,i-3,i-1,i)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
export function shrubs(maps,touch){
  const material=leafLight(new T.MeshLambertMaterial({map:maps.ficus,side:T.DoubleSide,alphaTest:.382}),.49)
  material.name='Ficus microcarpa'
  const leaf=blade(),dummy=new T.Object3D()
  const groups=[]
  let seed=8211669
  const rnd=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  function grow(origin,size,wood){
    const n=5+Math.round(2*rnd())
    const brown=new T.Color(0xcbb997)
    const sides=touch?3:5
    for(let i=0;i<n;i++){
      const a=2.39996*i+rnd()*.63
      const len=size*(.657+rnd()*.421)
      const base=origin.clone()
      base.y-=.007
      const forward=new T.Vector3(Math.sin(a),0,Math.cos(a))
      const bend=(.118+.53*i/n)*len
      const pivot=base.clone().addScaledVector(forward,bend*.18)
      pivot.y+=len*.394
      const tip=pivot.clone().addScaledVector(forward,bend*.894)
      tip.y+=len*(.33+.123*rnd())
      wood.strip(base,pivot,.006,.004,4,brown,.35)
      wood.strip(pivot,tip,.004,.0017,4,brown,.35)
      for(let j=0;j<6;j++){
        const t=.001+j/5*.995
        const l=.085+rnd()*.061
        const angle=a+j*2.4+rnd()*.28
        dummy.position.copy(pivot).lerp(tip,t)
        dummy.rotation.set(-.1-.53*rnd()+.091*(1-t),angle,.616*(rnd()-.5),'YXZ')
        dummy.scale.set(l*(.71+.342*rnd()),l,l*(.94+.17*rnd()))
        dummy.updateMatrix()
        const pigment=new T.Color(.727+rnd()*.273,.91,.568+rnd()*.405)
        pigment.multiplyScalar(.68+.31*t+.56*rnd())
        if(i<sides)groups.push([dummy.matrix.clone(),pigment])
      }
    }
  }
  function finish(plot,name){
    if(!groups.length)return 0
    const mesh=new T.InstancedMesh(leaf,material,groups.length)
    mesh.name=name+' · fig shrubs'
    mesh.castShadow=mesh.receiveShadow=true
    groups.forEach(([matrix,color],k)=>{mesh.setMatrixAt(k,matrix);mesh.setColorAt(k,color)})
    plot.add(mesh)
    groups.length=0
    return mesh.count*leaf.index.count/3
  }
  return {grow,finish}
}
