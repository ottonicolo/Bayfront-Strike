import * as T from 'three'
import {leafLight} from './botany.js'
import {maps} from './maps.js'

const tau=Math.PI*2
const up=new T.Vector3(0,1,0)
const v=(x,y,z)=>new T.Vector3(x,y,z)
const radial=(a,r,h)=>v(r*Math.cos(a),h,r*Math.sin(a))
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)

function surface(){
  const positions=[],normals=[],uv=[],colors=[],indices=[]
  function put(p,n,u,t,r,g,b){
    positions.push(p.x,p.y,p.z)
    normals.push(n.x,n.y,n.z)
    colors.push(r,g,b)
    uv.push(u,t)
    return positions.length/3-1
  }
  function join(i,width){
    indices.push(i-width-1,i-width,i,i-width-1,i,i-1)
  }
  function finish(){
    const geometry=new T.BufferGeometry()
    for(const [key,array,size] of [['position',positions,3],['normal',normals,3],['uv',uv,2],['color',colors,3]])geometry.setAttribute(key,new T.Float32BufferAttribute(array,size))
    geometry.setIndex(indices)
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }
  return {positions,put,join,finish}
}

function limb(dst,path,radii,sides){
  let last,length=0
  const wrap=Math.max(1,Math.round(tau*radii[0]/.67))
  for(let i=0;i<path.length;i++){
    const p=path[i]
    if(i)length+=path[i-1].distanceTo(p)
    const axis=path[Math.min(path.length-1,i+1)].clone().sub(path[Math.max(i-1,0)]).normalize()
    const x=last?last.projectOnPlane(axis).normalize():v(1,0,0).projectOnPlane(axis).normalize()
    const z=axis.clone().cross(x)
    last=x
    for(let j=0;j<=sides;j++){
      const a=j*tau/sides
      const grain=Math.sin(5*a+.81*length)*.037+Math.sin(3*a-.47*length)*.044
      const n=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z,Math.sin(a))
      const q=p.clone().addScaledVector(n,radii[i]*(1+grain))
      const shade=(.552+grain)*(.48+.52*T.MathUtils.smoothstep(q.y,.026,.55))
      const k=dst.put(q,n,j*wrap/sides,length/.76,shade,shade*.95,shade*.84)
      if(i&&j)dst.join(k,sides+1)
    }
  }
}

function spray(dst,origin,axis,tilt,width,height,shade,curved){
  const x=axis.clone().cross(up).normalize().applyAxisAngle(axis,tilt)
  const n=x.clone().cross(axis)
  const steps=curved?2:1
  for(let i=0;i<=steps;i++){
    const t=i/steps
    const edge=curved?.097*Math.sin(Math.PI*t):0
    const normal=n.clone().addScaledVector(axis,-.3*Math.cos(Math.PI*t)).normalize()
    const intensity=shade*(.62+.38*t)
    for(let j=0;j<=1;j++){
      const p=origin.clone().addScaledVector(axis,height*(t-.012)).addScaledVector(x,width*(j-.466)).addScaledVector(n,height*edge)
      const k=dst.put(p,normal,j,t,intensity*.8,intensity,intensity*.87)
      if(i&&j)dst.join(k,2)
    }
  }
}

function shape(kind,compact){
  const rnd=random(3569+kind*719)
  const trunk=surface(),leaves=surface(),tips=surface()
  const broad=kind===2,pruned=kind===3
  const width=[3.48,3.16,4.22,2.48][kind]
  const angle=rnd()*tau
  const fork=radial(angle,.052,3.12)
  const neck=radial(angle+2.1,.188,4.13)
  const leader=radial(angle+1.57,.26,5.51)
  limb(trunk,[v(0,-.066,0),v(0,.109,0),radial(angle,.021,.422),radial(angle-.53,.046,1.58),fork,neck,leader],
    [.441,.393,.361,.336,.28,.199,.091],compact?11:18)

  const branches=compact?6:8
  for(let i=0;i<=branches;i++){
    const terminal=i===branches
    const a=angle+i*2.399963+rnd()*.42
    const level=i/branches
    const foot=terminal?leader:fork.clone().lerp(neck,level).lerp(leader,level*.26)
    const reach=width*(terminal?.074:(.499+.084*rnd())*(1-.39*level))
    const head=radial(a,reach,terminal?6.63:4.21+level*1.773+.436*rnd())
    const elbow=foot.clone().lerp(head,.48).add(radial(a-.83,.118,.207))
    const radius=.098+.047*(1-level)
    limb(trunk,[foot,elbow,head],[radius,radius*.673,.04],compact?5:7)
    const forks=terminal?5:4
    for(let j=0;j<forks;j++){
      const b=terminal?a+j*tau/forks:a+(j-1.5)*.96+rnd()*.24
      const start=j===0?elbow.clone().lerp(head,.29):head
      const point=start.clone().add(radial(b,width*(.16+.09*rnd()),.07+.55*rnd()))
      const node=start.clone().lerp(point,.56).add(radial(b+.84,.094,.131))
      limb(trunk,compact?[start,point]:[start,node,point],compact?[.048,.012]:[.048,.031,.012],compact?3:4)
      const count=compact?4:6
      for(let k=0;k<count+1;k++){
        const fine=k===count
        const c=b+k*2.399963+rnd()*.63
        const y=terminal?-.24+rnd()*1.12:-.52+k/count*1.29+.24*rnd()
        const direction=radial(c,Math.sqrt(Math.max(.015,1-y*y)),y).add(radial(b,.35,.02)).normalize()
        const scale=(broad?1.51:pruned?1.04:1.28)*(.85+.35*rnd())*(compact?1.16:1)
        const sky=Math.hypot(point.x,point.z)/width*.39+point.y*.094
        const shade=(.777+.387*rnd()+y*.119)*sky
        const root=k===0&&!compact?node:point
        spray(fine?tips:leaves,root,direction,rnd()*Math.PI,scale,scale*(.85+.16*rnd()),shade,!compact)
      }
    }
  }
  let summit=0
  for(const dst of [trunk,leaves,tips]){
    const p=dst.positions
    for(let i=0;i<p.length;i+=3){
      const y=p[i+1]
      if(y>2.5){
        const factor=Math.min(1,width/Math.hypot(p[i],p[i+2]))
        p[i]*=factor
        p[i+2]*=factor
        if(pruned&&p[i]<-.41)p[i]=-.41+(p[i]+.41)*.368
      }
      summit=Math.max(summit,y)
    }
  }
  return [trunk,leaves,tips].map(dst=>dst.finish().scale(1,8/summit,1))
}

function treePit(compact){
  const soil=surface(),rim=surface(),roots=surface(),rnd=random(275)
  const sides=compact?16:28
  for(let i=0;i<=sides;i++){
    const a=-tau*i/sides
    for(const r of [.271,.56,.75,.824]){
      const p=radial(a,r,.037)
      const s=r<.3?.13:r<.6?.52:r<.8?.95:.46
      const k=soil.put(p,up,p.x+.5,p.z+.5,s,s,s)
      if(i&&r>.271)soil.join(k,4)
    }
    for(const [r,h,n] of [[.824,.03,-1],[.824,.052,-1],[.84,.064,0],[.904,.064,0],[.917,.052,1],[.917,.002,1]]){
      const normal=n?radial(a,n,0):up
      const s=h<.03?.23:n?.51:.83
      const k=rim.put(radial(a,r,h),normal,a,r+h,s,s*.95,s*.86)
      if(i&&h!==.03)rim.join(k,6)
    }
  }
  const count=compact?5:8
  for(let i=0;i<count;i++){
    const a=i*tau/count+rnd()*.24
    const reach=.517+rnd()*.188
    limb(roots,[radial(a,.24,.36+rnd()*.23),radial(a,.37,.082),radial(a+.11,reach,.031),radial(a+.32,reach+.103,-.022)],
      [.127,.077,.026,.012],compact?4:5)
  }
  return [soil.finish(),rim.finish(),roots.finish()]
}

function bed(compact){
  const green=surface(),blooms=surface(),blades=surface(),rnd=random(6892)
  const clumps=compact?8:10
  for(let i=0;i<clumps;i++){
    const angle=i*2.399963
    const root=radial(angle,Math.sqrt(i/clumps)*.515,-.007)
    const count=compact?4:5
    for(let j=0;j<count;j++){
      const a=j*2.39996+i*.721+rnd()*.47
      const axis=radial(a,.37+.67*rnd(),.51+.52*rnd()).normalize()
      const flower=j===1&&i%3===0
      const size=flower?.428:.31+.103*rnd()
      spray(flower?blooms:green,root,axis,rnd()*Math.PI,size*1.14,size,.83+.42*rnd(),!compact&&flower)
    }
  }
  const fronds=compact?8:11
  for(let j=0;j<fronds;j++){
    const a=j*2.39996+rnd()*.42,c=Math.cos(a),s=Math.sin(a)
    const lift=j/fronds
    const reach=.42-lift*.307
    const rows=compact?3:4
    for(let i=0;i<=rows;i++){
      const t=i/rows
      const spread=reach*(.04+t**1.186)
      const rise=.527*t-(.354-lift*.194)*t*t
      const tone=(.386+.56*t)*(.91+.27*lift)
      for(const u of [-1,0,1]){
        const x=.058*u
        const n=v(-c*(1-t)+u*s*.42,.73,-s*(1-t)-u*c*.42).normalize()
        const p=v(c*spread-s*x,rise-.008-.018*Math.abs(u)*t,s*spread+c*x)
        const k=blades.put(p,n,.5+u*.256,t,tone*.75,tone,tone*.82)
        if(i&&u>-1)blades.join(k,3)
      }
    }
  }
  return [green.finish(),blooms.finish(),blades.finish()]
}

function shade(){
  const positions=[],colors=[],indices=[]
  const n=24
  for(let i=0;i<=n;i++){
    const a=-tau*i/n
    for(const [r,weight] of [[.392,.67],[.84,.32],[1.17,.182],[1.75,.077],[3.05,.045],[4.14,0]]){
      const offset=Math.max(0,r-1)*.49
      positions.push(r*Math.cos(a)-offset,.028,r*Math.sin(a)-offset*.64)
      colors.push(.009,.017,.023,weight)
      const k=positions.length/3-1
      if(i&&r>.392)indices.push(k-7,k-6,k,k-7,k,k-1)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  geometry.setIndex(indices)
  return geometry
}

function foliage(name,texture,wind,fade=0){
  const material=leafLight(new T.MeshLambertMaterial({
    map:texture||null,vertexColors:true,alphaTest:.321,side:T.DoubleSide
  }),.619)
  material.name=name
  const light=material.onBeforeCompile
  material.customProgramCacheKey=()=> 'campus-foliage-'+Number(!!wind)+'-'+fade
  material.onBeforeCompile=shader=>{
    light(shader)
    if(wind){
      shader.uniforms.canopyTime=wind
      shader.vertexShader='uniform float canopyTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 plot=instanceMatrix[3].xz;
        float hue=sin(dot(plot,vec2(.672,.938)));
        vColor.rgb*=vec3(1.)+hue*vec3(.113,.048,-.078);
        float nearby=1.-smoothstep(38.,89.,length(plot-cameraPosition.xz));
        float phase=dot(plot+position.xz,vec2(.421,.683));
        float wind=sin(phase+canopyTime*1.67)+.29*sin(4.76*phase+canopyTime*3.81);
        float sway=mix(.009,.035,step(1.,position.y))*nearby*uv.y*uv.y;
        transformed.xz+=vec2(.74,.39)*wind*sway;
      `)
    }
    if(fade)shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',
      'diffuseColor.a *= 1. - smoothstep('+(.61*fade).toFixed(1)+', '+fade.toFixed(1)+', length(vViewPosition));\n#include <alphatest_fragment>')
  }
  return material
}

function pose(x,y,z,angle,width,height,depth,center,radius){
  const rotation=new T.Quaternion().setFromAxisAngle(up,angle)
  const matrix=new T.Matrix4().compose(v(x,y,z),rotation,v(width,height,depth))
  return {matrix,bounds:new T.Sphere(v(x,y+center,z),radius)}
}

function batch(parent,views,list,range,parts){
  if(!list.length)return
  const n=list.length
  const mask=new Uint8Array(n).fill(1)
  let matrix,count=n
  const objects=parts.map(([geometry,material,cast])=>{
    const mesh=new T.InstancedMesh(geometry,material,n)
    mesh.name='Campus · '+material.name
    if(matrix)mesh.instanceMatrix=matrix
    else{
      matrix=mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      for(let i=0;i<n;i++)mesh.setMatrixAt(i,list[i].matrix)
    }
    mesh.frustumCulled=false
    mesh.receiveShadow=!material.transparent
    if(cast){
      mesh.castShadow=true
      mesh.onBeforeShadow=()=>{mesh.count=n}
      mesh.onAfterShadow=()=>{mesh.count=count}
    }
    parent.add(mesh)
    return mesh
  })
  views.push((eye,frustum,hidden)=>{
    let changed=false
    for(let i=0;i<n;i++){
      const sphere=list[i].bounds
      const nearby=eye.distanceToSquared(sphere.center)<(range+sphere.radius)**2
      const p=sphere.center
      const visible=Number(nearby&&(!frustum||frustum.intersectsSphere(sphere))&&!hidden(p.x,p.y,p.z,sphere.radius))
      if(mask[i]!==visible){
        mask[i]=visible
        changed=true
      }
    }
    if(!changed)return
    count=0
    let rear=n
    for(let i=0;i<n;i++){
      const j=mask[i]?count++:--rear
      list[i].matrix.toArray(matrix.array,16*j)
    }
    matrix.needsUpdate=true
    for(const mesh of objects){
      mesh.count=count
      mesh.visible=count>0||mesh.castShadow
    }
  })
}

function buildings(layout){
  const blocks=layout.blocks.filter(b=>b.style==='building')
  const panels=Array.from({length:4},()=>new Float64Array(blocks.length*9))
  const ends=new Uint16Array(4)
  let x,y,z
  function slope(list,i,value){
    list[i]=value
    list[i+1]=Math.abs(value)
  }
  function face(side,depth,left,right,bottom,top){
    if(depth<.16||left>=depth||right<=-depth)return
    const d=depth+.113
    const list=panels[side]
    const k=ends[side]
    list[k]=d
    slope(list,k+1,(left+.103)/d)
    slope(list,k+3,(right-.103)/d)
    slope(list,k+5,(bottom+.08)/d)
    slope(list,k+7,(top-.14)/d)
    ends[side]+=9
  }
  function prepare(eye){
    if(x===eye.x&&y===eye.y&&z===eye.z)return
    x=eye.x;y=eye.y;z=eye.z
    ends.fill(0)
    for(const b of blocks){
      const l=b.x0-x,r=b.x1-x,f=b.z0-z,k=b.z1-z
      if(l>0)face(0,l,f,k,b.y0-y,b.y1-y)
      else if(r<0)face(1,-r,f,k,b.y0-y,b.y1-y)
      if(f>0)face(2,f,l,r,b.y0-y,b.y1-y)
      else if(k<0)face(3,-k,l,r,b.y0-y,b.y1-y)
    }
  }
  function hidden(cx,cy,cz,radius){
    const u=cx-x,v=cz-z,h=cy-y
    const east=Math.abs(u)>Math.abs(v)
    const side=east?(u>0?0:1):(v>0?2:3)
    const d=Math.abs(east?u:v),a=east?v:u
    const p=panels[side],end=ends[side]
    for(let i=0;i<end;i+=9){
      if(d-radius>p[i]&&
        a-radius>=p[i+1]*d+p[i+2]*radius&&a+radius<=p[i+3]*d-p[i+4]*radius&&
        h-radius>=p[i+5]*d+p[i+6]*radius&&h+radius<=p[i+7]*d-p[i+8]*radius)return true
    }
    return false
  }
  return {prepare,hidden}
}

function pruning(blocks,t){
  let distance=4,angle=null
  for(const b of blocks){
    const x=t.x-b.x,z=t.z-b.z
    const dx=Math.sign(x)*Math.max(0,Math.abs(x)-b.w*.5)
    const dz=Math.sign(z)*Math.max(0,Math.abs(z)-b.d*.5)
    const d=dx*dx+dz*dz
    if(d>=distance*distance)continue
    angle=Math.atan2(-dz,dx)
    distance=Math.sqrt(d)
  }
  return angle
}

export function campusGrove(group,layout,compact){
  const rnd=random(53719),views=[],occlusion=buildings(layout)
  const wood=new T.MeshStandardMaterial({
    map:maps.bark||null,bumpMap:maps.bark||null,bumpScale:.012,
    vertexColors:true,name:'Bark',roughness:1
  })
  const soil=new T.MeshStandardMaterial({map:maps.mulch||null,vertexColors:true,name:'Tree pits',roughness:1})
  const stone=new T.MeshStandardMaterial({map:maps.stone||null,vertexColors:true,name:'Edging',roughness:.89})
  const contact=new T.MeshBasicMaterial({transparent:true,depthWrite:false,vertexColors:true,name:'Tree shade'})
  const detail=compact?61:92,wind=compact?null:{value:0}
  const crown=foliage('Tree crowns',maps.leaf,wind),shoot=foliage('New growth',maps.banyan,wind,detail)
  const trees=Array.from({length:4},()=>[]),pits=[],shadows=[]
  const walls=layout.blocks.filter(b=>b.style!=='tree'&&b.h>3).concat(layout.canopies)
  for(const tree of layout.trees){
    const {x,z,h}=tree
    const turn=pruning(walls,tree)
    const kind=turn!==null?3:h>=9.4?2:Math.floor(rnd()*2)
    const angle=turn??tau*rnd()
    const w=.93+.091*rnd(),d=.931+.093*rnd()
    trees[kind].push(pose(x,0,z,angle,w,h/8,d,h*.5,Math.hypot(4.4,h*.5)))
    pits.push(pose(x,0,z,angle,1,1,1,.23,1.06))
    shadows.push(pose(x,0,z,0,.945+.088*rnd(),1,.947+.086*rnd(),0,6.4))
  }
  for(let i=0;i<trees.length;i++){
    const [trunk,canopy,tips]=shape(i,compact)
    batch(group,views,trees[i],500,[[trunk,wood,true],[canopy,crown,true]])
    batch(group,views,trees[i],detail,[[tips,shoot,false]])
  }
  const [mulch,rim,roots]=treePit(compact)
  batch(group,views,pits,compact?108:161,[[mulch,soil],[rim,stone],[roots,wood]])
  batch(group,views,shadows,229,[[shade(),contact]])

  const [bush,flowers,fern]=bed(compact)
  const brush=[],flowering=[],ferns=[]
  let reach=0
  for(const patch of [bush,flowers,fern]){
    const p=patch.attributes.position
    for(let j=0;j<p.count;j++)reach=Math.max(reach,Math.hypot(p.getX(j),p.getZ(j)))
  }
  for(const b of layout.blocks){
    if(b.style!=='planter'||b.h<.9)continue
    const w=b.w-.74,d=b.d-.74
    const nx=Math.max(1,Math.round(w/1.12)),nz=Math.max(1,Math.round(d/1.12))
    const type=rnd()
    const limit=(1.455-b.h)/.45
    const radius=(Math.min(w/nx,d/nz)*.5+.304)/reach
    for(let x=0;x<nx;x++)for(let z=0;z<nz;z++){
      const px=b.x+w*((x+.5)/nx-.5),pz=b.z+d*((z+.5)/nz-.5)
      const h=Math.min(limit,.74+.245*rnd())
      const item=pose(px,b.h-.04,pz,Math.PI*rnd(),Math.min(radius,w/nx),h,Math.min(radius,d/nz),.151,1.28)
      brush.push(item)
      if(type<.59&&rnd()<.78)flowering.push(item)
      if(type>.33&&rnd()<.73)ferns.push(item)
    }
  }
  const shrub=foliage('Dwarf fig',maps.banyan,wind)
  const blossom=foliage('Hibiscus',maps.hibiscus,wind,detail)
  const blade=foliage('Bird’s nest fern',maps.fern,wind,detail)
  batch(group,views,brush,300,[[bush,shrub,true]])
  batch(group,views,flowering,detail,[[flowers,blossom]])
  batch(group,views,ferns,detail,[[fern,blade]])
  function update(time,eye,camera,frustum){
    if(wind)wind.value=time
    if(!eye)return
    occlusion.prepare(eye)
    for(let i=0;i<views.length;i++)views[i](eye,frustum,occlusion.hidden)
  }
  update.hidden=occlusion.hidden
  return update
}
