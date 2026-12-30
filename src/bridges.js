import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {arches,hangers} from './bridge-layout.js'
import {cutVolume} from './stair-fit.js'

const v=(x,y,z)=>new T.Vector3(x,y,z)
const yAxis=v(0,1,0)
const lift=(p,h)=>p.clone().addScaledVector(yAxis,h)
const mix=(a,b,u)=>a.clone().lerp(b,u)
const clamp=T.MathUtils.clamp
function interpolate(rows,d,col){
  const n=rows.findIndex(x=>x[0]>=d)
  if(n===-1)return rows[rows.length-1][col]
  if(n===0)return rows[0][col]
  const a=rows[n-1],b=rows[n]
  return T.MathUtils.lerp(a[col],b[col],(d-a[0])/(b[0]-a[0]))
}

export function layer(compact=false){
  const points=[],uv=[],indices=[],rgb=[]
  const tone=new T.Color()
  function vertex(p,s,t){
    points.push(p.x,p.y,p.z)
    if(!compact)uv.push(s,t)
    rgb.push(tone.r,tone.g,tone.b)
  }
  function panel(a,b,c,d,color=0xffffff,s=0,t=0){
    tone.set(color)
    const i=points.length/3,w=a.distanceTo(b),h=a.distanceTo(d)
    vertex(a,s,t)
    vertex(b,s+w,t)
    vertex(c,s+w,t+h)
    vertex(d,s,t+h)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  function beam(a,b,w,h,color,axis=yAxis){
    const dir=b.clone().sub(a).normalize()
    if(Math.abs(dir.dot(axis))>.995)axis=v(1,0,0)
    const x=dir.clone().cross(axis).setLength(w*.5)
    const y=x.clone().cross(dir).setLength(h*.5)
    const corners=[x.clone().add(y),y.clone().sub(x),x.clone().add(y).negate(),x.clone().sub(y)]
    const left=corners.map(delta=>a.clone().add(delta)),right=corners.map(delta=>b.clone().add(delta))
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      panel(left[i],right[i],right[j],left[j],color)
    }
    panel(...left,color)
    panel(...right.reverse(),color)
  }
  function pipe(a,b,r,color,sides=8,capped=false){
    const dir=b.clone().sub(a).normalize()
    const x=dir.clone().cross(Math.abs(dir.y)>.95?v(1,0,0):yAxis).normalize(),y=dir.clone().cross(x)
    tone.set(color)
    const start=points.length/3
    for(let j=0;j<sides;j++){
      const angle=Math.PI*2*j/sides
      const rad=x.clone().multiplyScalar(r*Math.cos(angle)).addScaledVector(y,r*Math.sin(angle))
      vertex(a.clone().add(rad),0,0)
      vertex(b.clone().add(rad),0,1)
      const i=start+j*2,k=start+(j+1)%sides*2
      indices.push(i,k,i+1,i+1,k,k+1)
    }
    if(capped){
      for(const p of capped==='top'?[b]:[a,b]){
        const center=points.length/3
        vertex(p,.5,.5)
        for(let j=0;j<sides;j++){
          const angle=Math.PI*2*j/sides,c=Math.cos(angle),s=Math.sin(angle)
          vertex(p.clone().addScaledVector(x,c*r).addScaledVector(y,s*r),c*.5+.5,s*.5+.5)
          const l=center+j+1,k=center+(j+1)%sides+1
          if(p===a)indices.push(center,k,l)
          else indices.push(center,l,k)
        }
      }
    }
  }
  function mesh(parent,material,name,shadow=true){
    if(!points.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setAttribute('color',compact?new T.Uint8BufferAttribute(Uint8Array.from(rgb,x=>Math.round(x*255)),3,true):new T.Float32BufferAttribute(rgb,3))
    if(!compact)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    const obj=new T.Mesh(g,material)
    obj.name=name
    obj.castShadow=shadow
    obj.receiveShadow=true
    parent.add(obj)
  }
  return {panel,beam,pipe,mesh}
}

const xRows=[
  [-.85,-.54,19.091],[0,-.54,19.102],[4,-.56,19.42],[8,-.60,19.66],[12,-.68,19.865],
  [16,-.74,20.035],[20,-.79,20.19],[24,-.78,20.269],[28,-.73,20.318],[32,-.69,20.338],
  [36,-.61,20.304],[40,-.55,20.254],[44,-.435,20.164],[48,-.335,20.052],[52,-.12,19.946],
  [56,.05,19.823],[60,.30,19.682],[64,.54,19.49],[68,.80,19.16],[72,1.09,18.807],
  [76,1.35,18.476],[80,1.66,18.162],[84,1.95,17.882],[88,2.20,17.76],[90,2.34,17.76],[96,2.34,17.343],[103.65,2.34,16.808]
]
function xBasis(d,s,h){
  return v(15.27-.3810053*d+.92457285*s,h,-170.97-.92457285*d-.3810053*s)
}
export function xDeck(d,s=0,h=0){
  return xBasis(d,interpolate(xRows,d,1)+s,interpolate(xRows,d,2)+h)
}
const pRows=[
  [65,62.24,10.7],[71,64.14,10.71],[77.3,66.03,10.81],[81.1,67.09,10.93],
  [82.8,67.55,11.11],[86.7,69.79,11.5],[95,69.91,11.54],[103,70.03,11.51],
  [113,70.2,11.27],[123.1,70.38,11.12],[135.9,70.52,10.61],[140.7,70.64,10.34],[151.4,70.78,9.86]
]
export function pDeck(x,s=0,h=0){
  return v(x,interpolate(pRows,x,2)+h,interpolate(pRows,x,1)+s)
}

function archBridge(scene,campus,maps,hasZ){
  const frame=layer(true),floor=layer(),glass=layer(true),metal=layer(true),lamps=layer(true)
  const zinc=0xc8d1d3,white=0xe4e7e5,grey=0x65727b,edge=0x354956
  const width=3.33
  const joints=[-.85,0,...Array.from({length:52},(_,i)=>(i+1)*90/52)]
  const roof=(d,u)=>xDeck(d,u,3.10+u*.035)
  for(let i=1;i<joints.length;i++){
    const a=joints[i-1],b=joints[i]
    floor.panel(xDeck(a,-width),xDeck(a,width),xDeck(b,width),xDeck(b,-width),0xd1c1ad,0,a)
    frame.panel(xDeck(a,width,-.79),xDeck(a,-width,-.79),xDeck(b,-width,-.79),xDeck(b,width,-.79),grey)
    const cap=roof(b,0)
    metal.beam(roof(b,-3.62),roof(b,3.62),.075,.10,white)
    for(const s of [-1,1]){
      const side=s*width
      frame.panel(xDeck(a,side,-.79),xDeck(b,side,-.79),xDeck(b,side),xDeck(a,side),zinc)
      frame.beam(xDeck(a,side,-.11),xDeck(b,side,-.11),.13,.15,white)
      const post=side*.946
      frame.beam(xDeck(a,post,.065),xDeck(b,post,.065),.10,.13,grey)
      frame.pipe(xDeck(a,post,1.4),xDeck(b,post,1.4),.032,zinc)
      metal.beam(xDeck(b,post,.1),xDeck(b,post,1.4),.035,.042,zinc)
      glass.panel(xDeck(a,post,.11),xDeck(b,post,.11),xDeck(b,post,1.38),xDeck(a,post,1.38),0xc8eeea)
      glass.panel(roof(a,0),roof(b,0),roof(b,s*3.6),roof(a,s*3.6),0x84b1be)
      metal.beam(roof(a,s*3.6),roof(b,s*3.6),.085,.25,zinc)
      metal.beam(roof(a,s*2.24),roof(b,s*2.24),.095,.21,white)
      metal.beam(roof(a,s*.91),roof(b,s*.91),.044,.063,grey)
      if(i%2===0||i===1){
        const base=xDeck(b,s*2.93)
        frame.beam(base,roof(b,s*2.37),.092,.14,white)
        metal.beam(lift(base,-.021),lift(base,.048),.221,.231,grey)
        metal.beam(lift(base,.045),lift(base,.118),.155,.164,zinc)
        for(const j of [-1,1]){
          const bolt=xDeck(b+.081*j,s*2.93+.081*j)
          metal.pipe(lift(bolt,.045),lift(bolt,.067),.014,edge,6,'top')
        }
        metal.beam(mix(base,roof(b,s*2.37),.61),roof(b,s*3.37),.064,.073,zinc)
        metal.beam(roof(b,s*2.37),lift(cap,-.10),.082,.135,zinc)
        lamps.beam(lift(roof(b,s*.59),-.109),lift(roof(b,s*1.87),-.109),.10,.042,0xfff3d4)
      }
      if(b<64&&i%2===0){
        const center=interpolate(xRows,b,1)
        const rim=(s>0?5.62:-4.37)+Math.max(0,b-38)*.018
        metal.beam(xDeck(b,side,-.56),xDeck(b,rim-center,-.66),.16,.26,grey)
      }
    }
  }
  for(const set of hangers)for(const [d,s,h] of set){
    const sign=Math.sign(s),to=d<31?d+3:d-3
    const anchor=xDeck(to,sign*3.34,-.32)
    const start=xBasis(d,s,h)
    metal.pipe(start,anchor,.058,0x9dabb3)
    metal.pipe(mix(start,anchor,.90),anchor,.106,grey)
  }
  for(const [d,h] of [[63.5,4.61],[87.3,4.83]]){
    const top=xDeck(d,0,-.74),base=top.clone().setY(h)
    const fork=lift(top,-2.28)
    frame.beam(base,fork,2.02,1.63,0xb4aaa0)
    for(const sign of [-1,1])frame.beam(fork,xDeck(d,sign*3.05,-.74),1.43,.88,0xbdb8ac)
  }
  if(hasZ){
    const span=d=>3.33-1.44*clamp((d-90)/9,0,1)
    const edge=d=>span(d)-.054*width
    const eave=(d,sign)=>roof(d,sign*(span(d)+.27))
    for(const sign of [-1,1]){
      const rail=edge(90)*sign
      frame.pipe(xDeck(89.82,rail,1.4),xDeck(90.007,rail,1.4),.04,grey)
      frame.pipe(xDeck(89.96,rail,.92),xDeck(90.04,rail,.92),.046,grey,8,true)
    }
    for(let i=0;i<8;i++){
      const a=90+i*13.65/8,b=90+(i+1)*13.65/8
      floor.panel(xDeck(a,-span(a)),xDeck(a,span(a)),xDeck(b,span(b)),xDeck(b,-span(b)),0xd1c1ad,0,a)
      frame.panel(xDeck(a,span(a),-.61),xDeck(a,-span(a),-.61),xDeck(b,-span(b),-.61),xDeck(b,span(b),-.61),grey)
      for(const sign of [-1,1]){
        const x=sign*span(a),y=sign*span(b)
        frame.panel(xDeck(a,x,-.61),xDeck(b,y,-.61),xDeck(b,y),xDeck(a,x),zinc)
        const u=sign*edge(a),w=sign*edge(b)
        frame.beam(xDeck(a,u,.068),xDeck(b,w,.068),.10,.136,grey)
        frame.pipe(xDeck(a,u,1.4),xDeck(b,w,1.4),.032,zinc)
        frame.pipe(xDeck(a,u,.92),xDeck(b,w,.92),.027,zinc)
        frame.beam(xDeck(b,w),xDeck(b,w,1.40),.047,.054,zinc)
        glass.panel(xDeck(a,u,.11),xDeck(b,w,.11),xDeck(b,w,1.38),xDeck(a,u,1.38),0xb1cecf)
        if(i<5){
          const p=eave(a,sign),q=eave(b,sign)
          glass.panel(p,q,roof(b,0),roof(a,0),0x95bac3)
          metal.beam(p,q,.083,.175,zinc)
          metal.beam(q,roof(b,0),.075,.11,white)
          if(i%2===0){
            metal.beam(q,xDeck(b,w,1.39),.058,.075,grey)
            lamps.beam(lift(q,-.072),lift(roof(b,0),-.072),.058,.043,0xfff4d1)
          }
        }
      }
    }
  }else for(const h of [.09,.71,1.4])frame.beam(xDeck(90,-3.25,h),xDeck(90,3.25,h),.067,.061,grey)
  for(const d of [0,29.43,58.85,90]){
    for(const f of [-.044,.044]){
      metal.beam(xDeck(d+f,-3.28,.001),xDeck(d+f,3.28,.001),.026,.009,zinc)
    }
    metal.beam(xDeck(d,-3.28,.002),xDeck(d,3.28,.002),.063,.004,edge)
  }
  const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.66,side:T.DoubleSide,map:maps.wood??null})
  stone.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 boards;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nboards=uv;')
    s.fragmentShader='varying vec2 boards;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 tiles=boards/vec2(1.665,.156);
      tiles.x+=.5*mod(floor(tiles.y),2.);
      vec2 w=fwidth(tiles)*.61+.0001;
      vec2 gap=abs(fract(tiles+.5)-.5);
      vec2 cut=1.-smoothstep(vec2(.001,.011)-w,vec2(.001,.011)+w,gap);
      float detail=1.-smoothstep(.18,.75,w.y);
      float plank=fract(sin(dot(floor(tiles),vec2(41.14,1.019)))*564.88);
      diffuseColor.rgb*=1.07+.236*(plank-.5)-.71*max(cut.x,cut.y)*detail;
      vec2 mount=abs(gap*vec2(1.665,.156)-vec2(.041,.036));
      float stud=1.-smoothstep(.004,.009,length(mount));
      float rim=(1.-smoothstep(.009,.012,length(mount)))-stud;
      float nearby=1.-smoothstep(.002,.008,length(fwidth(boards)));
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.51*rim*nearby),vec3(.31,.33,.34),stud*nearby);
    `)
  }
  floor.mesh(campus,stone,'X–Z / deck')
  frame.mesh(campus,alloy(),'X–Z / structure')
  metal.mesh(scene,alloy(),'X–Z / canopy')
  glass.mesh(campus,new T.MeshPhongMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,opacity:.32,depthWrite:false,shininess:78,specular:0xdde7f0}),'X–Z / glazing',false)
  lamps.mesh(scene,new T.MeshBasicMaterial({vertexColors:true}),'X–Z / lighting',false)
}
const alloy=()=>new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.42,side:T.DoubleSide})

function keepArch(mesh,index){
  const source=mesh.geometry.index.array
  const output=[]
  for(const [a,b] of arches[index])for(let k=a*3;k<=(b*3+2);k++)output.push(source[k])
  mesh.geometry.setIndex(output)
  mesh.material=new T.MeshStandardMaterial({color:0xd9dfe0,side:T.DoubleSide,metalness:.2,roughness:.44})
}

function portal(mesh,side){
  if(side==='X'){
    cutVolume(mesh,p=>{
      const x=p.x-15.27,z=p.z+170.97
      const d=-.3810053*x-.92457285*z
      const s=.92457285*x-.3810053*z+.54
      return [d+1.15,.46-d,s+3.18,3.18-s,p.y-19.08,22.3-p.y]
    })
  }else{
    cutVolume(mesh,p=>{
      const s=p.z-64.42-(p.x-72)*.29
      return [p.x-65,77-p.x,s+1.9,1.87-s,p.y-10.715,13.21-p.y]
    })
  }
}

function pickets(mesh,rail,trim,surfaces){
  const g=mesh.geometry,pos=g.attributes.position
  const a=g.index.array
  const vertex=i=>new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
  const zinc=0xbcc3c3,grey=0x8b9092
  const anchors=new Set()
  const up=new T.Raycaster(v(0,0,0),yAxis,1.43,3.48)
  const down=new T.Raycaster(v(0,0,0),v(0,-1,0),0,.95)
  up.firstHitOnly=down.firstHitOnly=true
  function upright(p){
    const key=[p.x,p.z].map(x=>Math.round(x*32)).join(':')
    if(anchors.has(key))return
    anchors.add(key)
    up.ray.origin.copy(p)
    down.ray.origin.copy(p).y+=.24
    const soffit=up.intersectObjects(surfaces,false)[0]?.point
    const foot=down.intersectObjects(surfaces,false)[0]?.point||p
    const base=lift(foot,-.016)
    rail.pipe(base,lift(p,1.11),.035,grey)
    trim.pipe(base,lift(foot,.052),.079,0x565e61)
    trim.pipe(lift(foot,.05),lift(foot,.071),.082,grey,8,'top')
    if(soffit){
      rail.beam(base,lift(soffit,.011),.074,.074,zinc)
      trim.beam(lift(soffit,-.061),lift(soffit,.012),.142,.142,grey)
    }else trim.pipe(lift(p,1.09),lift(p,1.16),.048,zinc,8,true)
  }
  for(let i=0;i<a.length;i+=6){
    const corners=Array.from(new Set(a.slice(i,i+6)),vertex)
    const p=corners.sort((a,b)=>a.y-b.y)[0]
    const q=corners.find(other=>Math.hypot(p.x-other.x,p.z-other.z)>.32)
    if(!q||Math.abs(p.y-q.y)>p.distanceTo(q)*.28)continue
    for(const end of [p,q]){
      if(end.distanceToSquared(v(130.486,8.723,77.854))<.0025)end.set(130.32,8.723,78.944)
      if(end.distanceToSquared(v(134.324,8.726,78.839))<.0025)end.set(134.301,8.726,78.944)
      if(end.distanceToSquared(v(133.281,6.706,84.581))<.0025)end.set(133.247,6.706,84.832)
    }
    const length=p.distanceTo(q)
    for(const height of [.10,.88,1.1])rail.pipe(lift(p,height),lift(q,height),height===1.1?.035:.024,zinc)
    const n=Math.max(1,Math.ceil(length/1.48))
    upright(q)
    for(let j=0;j<n;j++){
      upright(mix(p,q,j/n))
      const m=Math.ceil(length/n/.142)
      for(let k=1;k<m;k++){
        const pick=mix(p,q,(j+k/m)/n)
        trim.pipe(lift(pick,.106),lift(pick,.872),.011,grey,5)
      }
    }
  }
  mesh.visible=false
}

function passage(mesh,deck,ceiling){
  const pos=mesh.geometry.attributes.position
  const inv=mesh.matrixWorld.clone().invert()
  const verts=[],p=new T.Vector3()
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
    const track=pDeck(p.x)
    const height=p.y-track.y
    if(p.x>69&&p.x<152&&Math.abs(p.z-track.z)<4.59&&height>1.36&&height<2.37){
      p.y=track.y+2.37
      const local=p.clone().applyMatrix4(inv)
      pos.setXYZ(i,local.x,local.y,local.z)
    }
    verts.push(p.clone())
  }
  pos.needsUpdate=true
  mesh.geometry.computeBoundingSphere()
  mesh.geometry.computeBoundingBox()
  const index=mesh.geometry.index.array
  for(let i=0;i<index.length;i+=3){
    const a=verts[index[i]],b=verts[index[i+1]],c=verts[index[i+2]]
    const middle=a.clone().add(b).add(c).multiplyScalar(1/3)
    const center=pDeck(middle.x)
    const h=middle.y-center.y
    if(Math.abs(middle.z-center.z)>3.95||middle.x<70||middle.x>152)continue
    const norm=b.clone().sub(a).cross(c.clone().sub(a)).normalize().y
    if(Math.abs(norm)<.962)continue
    if(Math.abs(h)<.34)deck.push([a,b,c])
    if(h>2.12&&h<2.53)ceiling.push([a,b,c])
  }
}

function panels(scene,triangles,isDeck,maps){
  const positions=[],uv=[]
  for(const face of triangles)for(const p of face){
    positions.push(p.x,p.y+(isDeck?.012:-.012),p.z)
    const offset=p.z-pDeck(p.x).z
    uv.push(p.x*.65,offset*.65)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  const m=new T.MeshStandardMaterial({map:(isDeck?maps.stone:maps.concrete)??null,color:isDeck?0xcdc7bb:0xf1eee5,side:T.DoubleSide,roughness:.84})
  m.customProgramCacheKey=()=>isDeck?'walkway':'soffit'
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 walkway;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nwalkway=uv/.65;')
    s.fragmentShader='varying vec2 walkway;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 scale=${isDeck?'vec2(.2,.2)':'vec2(2.1,.115)'};
      vec2 st=walkway/scale;
      vec2 w=fwidth(st)*.56+.0001;
      vec2 distanceToJoint=abs(fract(st+.5)-.5);
      vec2 cut=1.-smoothstep(.013-w,.013+w,distanceToJoint);
      float vis=1.-smoothstep(.18,.7,max(w.x,w.y));
      diffuseColor.rgb*=1.-.48*max(cut.x,cut.y)*vis;
      ${isDeck?`
        float lateral=abs(walkway.y);
        float band=1.-smoothstep(.165-.2*w.y,.165+.2*w.y,abs(lateral-1.305));
        float ribs=1.-smoothstep(.027,.102,max(w.x,w.y));
        float ridge=abs(fract((lateral-1.305)/.045+.5)-.5)*.045;
        float crest=1.-smoothstep(.010-w.y*.2,.010+w.y*.2,ridge);
        float cap=1.-smoothstep(.125-w.x*.2,.125+w.x*.2,abs(fract(walkway.x/.30+.5)-.5)*.30);
        float side=1.-smoothstep(.003-w.y*.2,.003+w.y*.2,abs(ridge-.009));
        float seam=smoothstep(.158-w.y*.2,.158+w.y*.2,abs(lateral-1.305));
        float relief=mix(.97,.85+.29*crest*cap-.15*side*cap-.32*seam,ribs);
        diffuseColor.rgb*=mix(vec3(1.),vec3(1.27,.88,.36)*relief,band);
        vec2 motif=abs(vec2(fract(walkway.x/8.)-.5,walkway.y/8.))*8.;
        float line=max(motif.x,motif.y);
        if(line>.69&&line<1.10)diffuseColor.rgb*=vec3(.63,.46,.44);
      `:''}
    `)
  }
  const obj=new T.Mesh(g,m)
  obj.name=isDeck?'P / paving':'P / ceiling'
  obj.receiveShadow=true
  scene.add(obj)
}

export function bridges(scene,campus,maps={}){
  campus.updateMatrixWorld(true)
  const rail=layer(true),trim=layer(true),lamp=layer(true)
  const deck=[],ceiling=[],barriers=[],surfaces=[]
  let hasArch=false,hasZ=false
  campus.traverse(o=>{
    if(!o.isMesh)return
    const detail=o.material.userData.detail||''
    const arch=/^I365401851903063A0_00([1-4])\./.exec(detail)
    if(arch){
      keepArch(o,Number(arch[1])-1)
      hasArch=true
    }
    if(/^B365291865802063A0_00[12]/.test(detail)){
      hasZ=true
      cutVolume(o,p=>{
        const x=p.x-15.27,z=p.z+170.97
        const d=-.3810053*x-.92457285*z
        const u=.92457285*x-.3810053*z-2.34
        return [d-86,99.45-d,u+3.71,3.71-u,p.y-17.08,21.14-p.y]
      })
    }
    if(/^B365291865802063A0_00[45]/.test(detail)){
      cutVolume(o,p=>{
        const x=p.x-15.27,z=p.z+170.97
        const d=-.3810053*x-.92457285*z
        const u=.92457285*x-.3810053*z-2.34
        return [d-95,103.62-d,u+1.915,1.915-u,p.y-16.799,20.38-p.y]
      })
    }
    if(/^B365931850802063A0_00[16]\./.test(detail))portal(o,'X')
    if(/^B365561835502063A0_0(08|09|11|52)\./.test(detail))portal(o,'P')
    if(detail.startsWith('I366301824103063A0_020.'))barriers.push(o)
    else if(detail.startsWith('I366301824103063A0_')){
      passage(o,deck,ceiling)
      surfaces.push(o)
    }else if(o.name==='Stair flights')surfaces.push(o)
  })
  if(barriers.length){
    const targets=surfaces.map(o=>{
      const tree=new MeshBVH(o.geometry,{indirect:true,setBoundingBox:false})
      const target=new T.Mesh(o.geometry,o.material)
      target.matrixWorld.copy(o.matrixWorld)
      target.raycast=tree.raycastObject3D.bind(tree,o)
      return target
    })
    for(const o of barriers)pickets(o,rail,trim,targets)
  }
  if(hasArch)archBridge(scene,campus,maps,hasZ)
  if(!deck.length)return
  for(let x=73;x<151;x+=3.85){
    for(const sign of [-1,1]){
      const start=pDeck(x,sign*1.04,2.234)
      const end=pDeck(x+1.16,sign*1.04,2.234)
      trim.beam(lift(start,.054),lift(end,.054),.2,.074,0x6f7475)
      lamp.beam(start,end,.133,.043,0xfff6da)
    }
  }
  const c=Math.cos(.27053),s=Math.sin(.27053)
  const local=(u,z,h)=>v(u*c-z*s,h,u*s+z*c)
  const aisle=(d,offset,h)=>local(d-offset*Math.SQRT1_2,d-40+offset*Math.SQRT1_2,h)
  for(let i=0;i<5;i++){
    const d=73.38+1.695*i
    trim.beam(aisle(d-.409,.18,13.013),aisle(d+.409,.18,13.013),.296,.064,0x666563)
    lamp.beam(aisle(d-.383,.18,12.974),aisle(d+.383,.18,12.974),.251,.021,0xfff4de)
  }
  const wall=(d,h=11.635,gap=.087)=>aisle(d,2.21-(d-74)*.02-gap,h)
  trim.beam(wall(73.75,10.788,.01),wall(81.76,10.788,.01),.058,.163,0x92887e)
  rail.pipe(wall(73.95),wall(81.51),.025,0xc6b9ac,10)
  for(let i=0;i<9;i++){
    const d=73.95+.945*i
    trim.pipe(wall(d),wall(d,11.635,-.03),.021,0x99958f)
    trim.pipe(wall(d,11.635,.008),wall(d,11.635,-.045),.058,0x716b60,12,true)
  }
  trim.beam(local(75.171,26.51,10.787),local(75.064,32.75,10.787),.13,.17,0x918675)
  panels(scene,deck,true,maps)
  panels(scene,ceiling,false,maps)
  rail.mesh(campus,alloy(),'P / handrails')
  trim.mesh(scene,alloy(),'P / balusters',false)
  lamp.mesh(scene,new T.MeshBasicMaterial({vertexColors:true}),'P / lamps',false)
}
