import {stairEdges} from './stair-edges.js'
import {Batch,location3,masonry} from './fabric.js'
import {fitStairBatches,gatePoint} from './stair-fit.js'
import * as T from 'three'
import {flights,landings} from './stair-layout.js'

const stone=new Set([2001,2002,2003,2004,2005,28,63,73,89,116,143,144,153,183,187,194,198,226,234,238,248,292,406,457,463,511,581,2581,500,502,547,548,554,562,577,591,595,1079,1159])
const bridges=new Set([163,165,184,186,192,201,211,266,281,284,299,384,389,421,433,514])
const middle=new Set([65,119,121,122,125,135,138,155,210,225,233])
const openEdges=new Set([2005,61,63,78,79,80,89,115,144,1159,1175])
const up=new T.Vector3(0,1,0)
const mix=(a,b,u)=>a.clone().lerp(b,u)
const liftRail=(p,y)=>p.clone().addScaledVector(up,y)
const elevation=(v,h)=>v.clone().setY(h)
const vector=(x,z,y)=>new T.Vector3(x,y,z)
const color=(v,s=1)=>new T.Color(v).multiplyScalar(s)

function batch(textured=true){
  const position=[],uv=textured?[]:null,tint=[],index=[]
  function vertex(p,u,v,c){
    position.push(p.x,p.y,p.z)
    if(uv)uv.push(u,v)
    tint.push(c.r,c.g,c.b)
  }
  function face(a,b,c,d,ca,cb=ca,u=0,v=0,depth=a.distanceTo(d),leaf=false){
    const start=position.length/3
    vertex(a,u,v,ca)
    vertex(b,u+(leaf?1:a.distanceTo(b)),v,ca)
    vertex(c,u+(leaf?1:c.distanceTo(d)),v+depth,cb)
    vertex(d,u,v+depth,cb)
    index.push(start,start+1,start+2,start,start+2,start+3)
  }
  function tube(a,b,r,tone,n=8,cap=true){
    const delta=b.clone().sub(a).normalize()
    const x=new T.Vector3().crossVectors(delta,Math.abs(delta.y)>.9?new T.Vector3(1,0,0):up).normalize()
    const y=delta.clone().cross(x)
    const start=position.length/3
    for(let j=0;j<n;j++){
      const theta=Math.PI*2*j/n
      const v=x.clone().multiplyScalar(Math.cos(theta)*r).addScaledVector(y,r*Math.sin(theta))
      vertex(a.clone().add(v),0,0,tone)
      vertex(b.clone().add(v),0,0,tone)
      const p=start+j*2,q=start+((j+1)%n)*2
      index.push(p,q,p+1,p+1,q,q+1)
    }
    if(cap)for(let j=2;j<n;j++)index.push(start,start+2*j,start+2*j-2,start+1,start+2*j-1,start+2*j+1)
  }
  function rings(rows,n){
    let prev=-1
    for(const [origin,x,y,r,c] of rows){
      const start=position.length/3
      for(let k=0;k<n;k++){
        const a=k*Math.PI*2/n
        vertex(origin.clone().addScaledVector(x,r*Math.cos(a)).addScaledVector(y,r*Math.sin(a)),0,0,c)
        if(prev<0)continue
        const j=(k+1)%n
        index.push(prev+k,prev+j,start+k,start+k,prev+j,start+j)
      }
      prev=start
    }
  }
  function hook(end,axis,steel){
    const side=axis.clone().cross(up)
    const bend=liftRail(end,-.069).addScaledVector(axis,.171)
    const rows=[[end,up,side,.024,steel]]
    for(let j=0;j<=7;j++){
      const a=Math.PI*j/7
      const radial=up.clone().multiplyScalar(Math.cos(a)).addScaledVector(axis,Math.sin(a))
      rows.push([bend.clone().addScaledVector(radial,.069),radial,side,.024,steel])
    }
    rows.push([liftRail(end,-.138),up.clone().negate(),side,.024,steel])
    rings(rows,8)
  }
  function plate(base,axis,fasteners){
    const out=up.clone().cross(axis)
    const rows=[[-.003,.068,0x373c3e],[.012,.068,0x595953],[.02,.058,0xb1b1a8],[.02,.032,0xb6b7b1],[.045,.025,0x747876]]
    rings(rows.map(([y,r,c])=>[liftRail(base,y),axis,out,r,color(c)]),8)
    if(fasteners)for(const sign of [-1,1]){
      const p=base.clone().addScaledVector(out,.046*sign)
      tube(liftRail(p,.019),liftRail(p,.033),.009,color(0x656969),6)
    }
  }
  function bend(center,axis,pane,radius,tone,glassTint){
    const side=axis.clone().cross(up),rows=[]
    for(let i=0;i<=18;i++){
      const a=i*Math.PI/18
      const radial=up.clone().multiplyScalar(Math.cos(a)).addScaledVector(axis,Math.sin(a))
      const p=center.clone().addScaledVector(radial,radius)
      if(i)pane.face(center,rows.at(-1)[0],p,mix(center,p,.006),glassTint)
      rows.push([p,radial,side,.049,tone])
    }
    const elbow=rows.at(-1)[0]
    for(let i=1;i<=6;i++){
      const a=i*Math.PI/12
      const radial=up.clone().multiplyScalar(-Math.cos(a)).addScaledVector(axis,Math.sin(a))
      const p=elbow.clone().addScaledVector(axis,-.183*Math.sin(a)).addScaledVector(up,.261*(Math.cos(a)-1))
      rows.push([p,radial,side,.049,tone])
    }
    rings(rows,10)
    const end=rows.at(-1)[0]
    tube(liftRail(end,.018),liftRail(end,.055),.061,color(0x464a4b),10)
  }
  function add(parent,name,material){
    if(!index.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
    if(uv)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const colors=new T.Uint8BufferAttribute(tint.length,3,true)
    for(let i=0;i<tint.length;i++)colors.array[i]=Math.min(255,Math.round(tint[i]*255))
    geo.setAttribute('color',colors)
    geo.setIndex(index)
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material)
    mesh.name=name
    mesh.receiveShadow=mesh.castShadow=true
    parent.add(mesh)
  }
  return {face,tube,bend,hook,plate,rings,add}
}

function railSections(){
  const sections=new Map()
  function region(a,b=a){
    const x=Math.round((a.x+b.x)/94),z=Math.round((a.z+b.z)/94)
    const id=x+z*1024
    if(!sections.has(id))sections.set(id,batch(false))
    return sections.get(id)
  }
  function* add(parent,name,material){
    for(const section of sections.values()){
      section.add(parent,name,material)
      yield
    }
  }
  return {tube:(a,b,...args)=>region(a,b).tube(a,b,...args),region,add}
}

function rails(metal,fittings,left,right,bLeft,bRight,start,finish,count,lane){
  const near=mix(left,right,lane),far=mix(bLeft,bRight,lane)
  const axis=far.clone().sub(near).setY(0)
  const run=axis.length(),sections=Math.max(2,Math.ceil(run/1.25))
  axis.normalize()
  const tone=color(0xb9bab8)
  const rise=(finish-start)/count
  const point=(u,h)=>elevation(mix(near,far,u),start+rise*(.62+u*count)+h)
  const edge=Math.min(.08,.14/run)
  for(let i=0;i<=sections;i++){
    const f=edge+i*(1-2*edge)/sections
    const k=Math.floor(f*count)
    const t=T.MathUtils.clamp(f,(k+.25)/count,(k+.75)/count)
    const base=elevation(point(t,0),start+rise*Math.ceil(t*count))
    const over=i===0?edge:i===sections?1-edge:t
    const head=point(over,.924)
    metal.tube(base,head,.023,tone,8,false)
    fittings.region(base).plate(base,axis,i===0||i===sections)
  }
  const a=point(edge,.925),b=point(1-edge,.925)
  metal.tube(a,b,.024,tone,10)
  for(const h of [.57,.3])fittings.tube(point(edge,h),point(1-edge,h),.014,tone,6,false)
  for(const [end,sign] of [[a,-1],[b,1]])metal.region(end).hook(end,axis.clone().multiplyScalar(sign),tone)
}

function entrance(solid,scene,maps,tread,metal,fittings){
  const masonry=batch(),lights=batch(),greenery=batch()
  const p=gatePoint,red=color(0xc3785c),cap=color(0xcfac89),soil=color(0x55463a),iron=color(0xa89b8b)
  const slices=[[.31,2.79,3.84,5.12,5.79,4.47],[2.79,5.27,5.12,6.41,4.47,4.47],[5.27,6.71,6.41,6.41,4.47,4.47],[6.71,11.36,6.41,8.82,4.47,4.47],[11.36,12.84,8.82,8.82,4.47,4.47],[12.84,17.49,8.82,11.22,4.47,4.47]]
  let seed=1707
  function random(){seed=48271*seed%2147483647;return seed/2147483647}
  for(const [a,b,h,g,u,v] of slices){
    if(h===g)tread.face(p(-u,a,h+.011),p(u,a,h+.011),p(v,b,h+.011),p(-v,b,h+.011),cap,cap,0,-3,b-a)
    for(const sign of [-1,1]){
      const x=sign*u,y=sign*v,outer=sign*6.56
      const lipA=p(x,a,h+.68),lipB=p(y,b,g+.68)
      masonry.face(p(x,a,h-.12),p(y,b,g-.12),lipB,lipA,red,red,a,0,.80)
      masonry.face(lipA,lipB,p(y+sign*.24,b,g+.68),p(x+sign*.24,a,h+.68),cap,cap,a,0,.24)
      const last=g===11.22
      const sections=Math.ceil((b-a)/2.4)
      for(let j=0;j<sections;j++){
        const f=j/sections,t=(j+1)/sections,s=a+f*(b-a),e=a+t*(b-a)
        const height=Math.min(11.22,h+(g-h)*t+.79)
        const w0=x+f*(y-x)+sign*.24,w1=x+t*(y-x)+sign*.24
        const near=p(w0,s,height),far=p(w1,e,height)
        masonry.face(near,far,p(w1,e,h+(g-h)*t+.675),p(w0,s,h+(g-h)*f+.675),red,red,s,0,.7)
        masonry.face(p(outer,s,11.22),p(outer,e,11.22),p(outer,e,height),p(outer,s,height),red,red,s,0,11.22-height)
        masonry.face(p(outer,s,height),p(w0,s,height),p(w0,s,j===0?h-.04:h+(g-h)*f+.78),p(outer,s,j===0?h-.04:h+(g-h)*f+.78),red)
        masonry.face(near,far,p(outer,e,height),p(outer,s,height),last?cap:soil)
        if(!last)for(let k=0;k<(e-s)*36;k++){
          const depth=random(),along=s+(e-s)*depth
          const inner=w0+(w1-w0)*depth
          const center=inner+(outer-inner)*(.165+.67*random())
          const z=height+.02+random()*.18
          const leaf=random()>.93?color(0xff9672):color(0xaff691,.65+random()*.75)
          greenery.face(p(center-.22,along,height),p(center+.22,along,height),p(center+.18,along+.19,z+.155),p(center-.18,along+.19,z+.155),leaf,leaf,0,0,1,true)
          greenery.face(p(center,along-.18,height),p(center,along+.18,height),p(center+.17,along+.18,z+.15),p(center+.17,along-.18,z+.15),leaf,leaf,0,0,1,true)
        }
      }
      if(a===.31)masonry.face(p(x,a,h-.12),p(outer,a,h-.12),p(outer,a,11.22),p(x,a,h+.68),red)
      if(h!==g)for(let k=0;k<Math.ceil((b-a)/1.85);k++){
        const t=(k+.5)/Math.ceil((b-a)/1.85)
        const box=mix(lipA,lipB,t).addScaledVector(up,-.246)
        const end=box.clone().addScaledVector(p(-sign,0,0).sub(p(0,0,0)),.05)
        fittings.tube(box,end,.098,iron,10)
        lights.tube(end,mix(box,end,1.18),.065,color(0xffe1a0),10)
      }
    }
    const y=h+.97,z=g+.97
    const mid=(f,height)=>p(0,a+f*(b-a),height)
    for(const x of [-.062,.062]){
      const height=.97
      metal.tube(p(x,a,h+height),p(x,b,g+height),.035,iron,10)
      lights.tube(p(x,a,h+height-.036),p(x,b,g+height-.036),.017,color(0xffdc98))
    }
    for(let j=0;j<Math.ceil((b-a)/1.22);j++){
      const frac=(j+.1)/Math.ceil((b-a)/1.22)
      metal.tube(mid(frac,h+(g-h)*frac-.03),mid(frac,y+(z-y)*frac+.025),.048,iron)
    }
  }
  const brick=new T.MeshStandardMaterial({map:maps.brick??null,roughness:.91,vertexColors:true,side:T.DoubleSide})
  brick.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 fixture;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfixture=position;')
    shader.fragmentShader='varying vec3 fixture;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 d=fixture.xz-vec2(-133.155,138.375);
      float travel=dot(d,vec2(.8697638,-.4934683));
      float lateral=abs(dot(d,vec2(.4934683,.8697638)));
      float floorY=3.84+.517*(clamp(travel-.31,0.,4.96)+clamp(travel-6.71,0.,4.65)+clamp(travel-12.84,0.,4.65));
      float band=travel<5.27?mod(travel-.31,1.24)-.62:mod(travel-(travel<11.36?6.71:12.84),1.55)-.775;
      float delta=fixture.y-floorY-.434;
      float luminous=exp(-6.5*(band*band+delta*delta))*exp(-3.3*abs(lateral-(4.47+.532*max(0.,2.79-travel))));
      outgoingLight+=vec3(1.,.52,.189)*luminous*.43;
      #include <opaque_fragment>
    `)
  }
  masonry.add(solid,'Core A / planter walls',brick)
  greenery.add(scene,'Core A / beds',new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:maps.leaf??null,alphaTest:.41}))
  lights.add(scene,'Core A / stair lighting',new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))
}

function stairCheeks(solid,maps){
  const wall=new Batch(),cap=new Batch()
  const cheek=[
    [-15.43848,12.80651,-79.67578],[-16.97656,13.95196,-80.38281],[-16.53711,13.95196,-80.08203],
    [-14.58594,12.76843,-79.26367],[-18.18652,12.80651,-77.72949],[-19.72168,13.95196,-78.43945],
    [-19.57227,13.95196,-77.93262],[-15.50977,11.15527,-76.08203],[-16.84766,12.11180,-76.70996],
    [-15.46191,11.22817,-76.11523],[-29.56055,13.95196,-82.92871],[-19.56641,11.47428,-77.87500],
    [-18.21680,12.19384,-77.29687],[-15.43164,12.80624,-78.82910],[-17.32617,13.22330,-78.25879]
  ].map(p=>new T.Vector3(...p))
  for(const [i,j,k] of [[0,1,2],[2,3,0],[4,5,1],[1,0,4],[6,7,8],[7,9,8],[9,6,8],[5,4,10],[2,1,6],[6,1,5],
    [11,7,12],[7,6,12],[6,11,12],[9,3,13],[9,13,14],[14,13,2],[14,2,6],[3,2,13],[6,9,14]]){
    const a=cheek[i],b=cheek[j],c=cheek[k]
    const pts=[a,b,mix(b,c,.5),c]
    const uv=pts.flatMap(v=>[(v.x*.81-v.z*.58)/1.76,(v.x*.58+v.z*.81-v.y)/2.11])
    cap.face(...pts,0xf1efed,uv)
  }
  const [,,low,upper,x0,z0,x1,z1,x2,z2,x3,z3]=flights.find(f=>f[0]===406)
  for(const [base,head,side] of [
    [vector(x0,z0,low),vector(x2,z2,upper),1],
    [vector(x1,z1,low),vector(x3,z3,upper),-1]
  ]){
    const direction=head.clone().sub(base).setY(0)
    const run=direction.length()
    const out=direction.clone().cross(up).normalize().multiplyScalar(-side)
    const left=base.clone().addScaledVector(out,-.014)
    const right=head.clone().addScaledVector(out,-.014)
    const l=liftRail(left,.388),r=liftRail(right,.301)
    const footprint=[l,r,r.clone().addScaledVector(out,.262),l.clone().addScaledVector(out,.262)]
    for(let i=0;i<4;i++){
      const near=footprint[i],far=footprint[(i+1)%4]
      const span=i%2?.262:run
      const uv=[0,0,span,0,span,(far.y-low+.32),0,(near.y-low+.32)]
      wall.face(elevation(near,low-.32),elevation(far,low-.32),far,near,0xffebe3,uv)
      cap.face(near,far,liftRail(far,.05),liftRail(near,.05),0xb8aea2)
    }
    if(side<0)footprint.reverse()
    cap.face(...footprint.map(v=>liftRail(v,.05)),0xd1c5ae,footprint.flatMap(v=>[v.x,v.z]))
  }
  for(const [u,v] of [[20.579,-143.852],[20.489,-139.61]]){
    const at=(i,y,r)=>location3(u+Math.cos(i*Math.PI/14)*r,y,v+Math.sin(i*Math.PI/14)*r)
    for(let i=0;i<28;i++){
      const a=at(i,4.704,.267),b=at(i+1,4.704,.267),c=at(i+1,8.565,.217),d=at(i,8.565,.217)
      const x=i*.06,y=x+.06
      wall.face(a,b,c,d,0xf6e2d9,[x,0,y,0,y,3.861,x,3.861])
      for(const [h,H,r] of [[4.706,4.874,.273],[8.491,8.59,.228]]){
        cap.face(at(i,h,r),at(i+1,h,r),at(i+1,H,r),at(i,H,r),0xa7a9a4)
        cap.face(at(i,H,r),at(i+1,H,r),at(i+1,H,r-.04),at(i,H,r-.04),0xb8b7ad)
      }
    }
  }
  const material=masonry(maps)
  material.side=T.DoubleSide
  wall.flush(solid,material,'Stair cheeks')
  cap.flush(solid,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,map:maps.concrete??null,roughness:.89}),'Stair coping')
}

function escalatorRail(pos,points,s,sign,body,glass,rail,rubber,pane){
  const [[a,l],[b],[c,h],[d]]=points
  const slope=(h-l)/(c-b),flat=Math.min(.414,(b-a)*.58),crest=.524
  const curve=[[a,l,0]]
  for(let i=0;i<=5;i++){
    const f=i/5
    curve.push([b+flat*(2*f-1),l+slope*flat*f*f,slope*f])
  }
  for(let i=0;i<=6;i++){
    const f=i/6
    curve.push([c+crest*(2*f-1),h-slope*crest*(1-f)*(1-f),slope*(1-f)])
  }
  curve.push([d,h,0])
  const tangent=pos(s,d,0).sub(pos(s,a,0)).normalize(),side=tangent.clone().cross(up)
  const rows=[],trim=color(0x8f9797),seal=color(0x414648)
  for(const [i,[u,y,grade]] of curve.entries()){
    const n=up.clone().addScaledVector(tangent,-grade).normalize()
    rows.push([pos(s,u,y+1.05),n,side,.049,rubber])
    if(!i)continue
    const [x,Y]=curve[i-1]
    const previous=(offset,t)=>pos(s+offset*sign,x,Y+t)
    const next=(offset,t)=>pos(s+offset*sign,u,y+t)
    glass.face(previous(0,.218),next(0,.218),next(0,1.043),previous(0,1.043),pane)
    body.face(previous(-.021,.983),next(-.021,.983),next(-.021,1.023),previous(-.021,1.023),seal)
    body.face(previous(-.021,.982),next(-.021,.982),next(.02,.982),previous(.02,.982),trim)
    body.face(previous(.02,1.023),next(.02,1.023),next(.02,.982),previous(.02,.982),seal)
  }
  rail.rings(rows,10)
  const segments=Math.ceil((c-b)/1.46)
  for(let i=1;i<segments;i++){
    const u=b+(c-b)*i/segments,y=l+(h-l)*i/segments
    for(const dir of [-1,1]){
      const edge=(t,H)=>pos(s+.002*dir,u+t,y+H)
      body.face(edge(-.003,.26),edge(.003,.26),edge(.003,.985),edge(-.003,.985),trim)
    }
    body.face(pos(s,u-.005,y+.248),pos(s,u+.005,y+.248),pos(s+.079*sign,u+.005,y+.248),pos(s+.079*sign,u-.005,y+.248),seal)
  }
  const mount=(u,y)=>pos(s-sign*u,b,l+y),end=(u,y)=>pos(s-sign*u,c,h+y)
  for(const [offset,y,u,z,tone] of [[.001,.21,.015,.21,trim],[.015,.21,.015,.184,seal],[.015,.184,.047,.174,rubber],[.047,.174,.047,.161,seal],[.047,.161,.001,.163,rubber]]){
    body.face(mount(offset,y),end(offset,y),end(u,z),mount(u,z),tone)
  }
}

function escalator(solid,name,pos,points){
  const body=batch(),glass=batch(),rail=batch()
  const steel=color(0x879198),edge=color(0x4f575c),rubber=color(0x202126),pane=color(0xa1ced6)
  const base=points[0][1]-.07
  const [end,top]=points[3]
  for(let i=0;i<3;i++){
    const [a,h]=points[i],[b,k]=points[i+1]
    if(i!==1)body.face(pos(1.78,a,h),pos(3.48,a,h),pos(3.48,b,k),pos(1.78,b,k),steel)
    for(const sign of [-1,1]){
      const s=2.63+sign*.579,outer=2.63+sign*.841
      body.face(pos(s,a,h-.24),pos(s,b,k-.24),pos(s,b,k+.245),pos(s,a,h+.245),edge,steel)
      body.face(pos(s,a,h+.245),pos(s,b,k+.245),pos(outer,b,k+.245),pos(outer,a,h+.245),steel)
      body.face(pos(outer,a,base),pos(outer,b,base),pos(outer,b,k+.245),pos(outer,a,h+.245),edge,steel)
      if(i===1)escalatorRail(pos,points,s,sign,body,glass,rail,rubber,pane)
      rail.tube(pos(s,a,h+.25),pos(s,b,k+.25),.029,edge)
      if(i===1){
        for(const [lo,hi] of [[h,-1],[k,1]]){
          const stop=hi<0?points[0][0]:end
          rail.bend(pos(s,stop,lo+.766),pos(s,hi,0).sub(pos(s,0,0)).normalize(),glass,.284,rubber,pane)
          body.face(pos(s,stop,lo+.246),pos(outer,stop,lo+.246),pos(outer,stop,lo-.06),pos(s,stop,lo-.06),steel)
        }
      }
    }
  }
  body.face(pos(1.74,end-.48,top-.01),pos(3.536,end-.48,top-.01),pos(3.536,end,top-.01),pos(1.74,end,top-.01),steel)
  body.face(pos(1.74,end,top-.01),pos(3.536,end,top-.01),pos(3.536,end,base+.016),pos(1.74,end,base+.016),edge)
  for(const [d,h,sign] of [[...points[1],-1],[...points[2],1]]){
    const comb=color(0xd9b044)
    const strip=(left,right,start,stop,height,tone)=>{
      const at=(s,f)=>pos(2.63+s,d+sign*f,h+height)
      body.face(at(left,start),at(right,start),at(right,stop),at(left,stop),tone)
    }
    const length=sign<0?d-points[0][0]:end-d
    const deck=(x,u,H)=>pos(2.63+x,d+sign*u,h+H)
    strip(-.575,.575,.002,.082,.004,edge)
    strip(-.575,.575,.056,.104,.006,comb)
    strip(-.575,.575,.104,length-.011,.003,steel)
    strip(-.575,.575,length-.011,length,.004,edge)
    for(let j=0;j<96;j++){
      const x=(j-47.5)*.012
      body.face(deck(x-.003,.002,.005),deck(x+.003,.002,.005),deck(x+.004,.059,.007),deck(x-.004,.059,.007),comb)
      strip(x-.002,x+.002,.118,length-.03,.004,edge)
    }
    for(let u=.48;u<length-.09;u+=.49)strip(-.572,.572,u,u+.009,.005,edge)
    for(const x of [-.541,-.192,.192,.541])rail.tube(deck(x,.083,.005),deck(x,.083,.009),.007,edge,6)
    for(const dir of [-1,1]){
      const s=2.63+.574*dir
      const a=pos(s,d+sign*.055,h+.134),b=pos(s,d+sign*.25,h+.134)
      rail.tube(a,b,.023,rubber,8)
      const out=pos(2.63+dir*.556,0,0).sub(pos(s,0,0))
      rail.tube(a.clone().add(out),b.clone().add(out),.009,color(0xe1cc8e),6)
    }
  }
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.5,roughness:.28,side:T.DoubleSide})
  body.add(solid,name+' / escalator panels',metal)
  rail.add(solid,name+' / handrail',metal)
  glass.add(solid,name+' / escalator glass',new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.42,depthWrite:false,shininess:70}))
}

export function stairs(scene,solid,maps={}){
  const batches=stairBatches(scene,solid,maps)
  while(!batches.next().done){}
}

export function* stairBatches(scene,solid,maps={}){
  yield* fitStairBatches(solid)
  escalator(solid,'Z',(s,d,h)=>vector(-20.2982+.95979*s+.28074*d,-271.1329+.28074*s-.95979*d,h),
    [[-.77,16.81],[.2,16.81],[12.6,22.93],[14.58,22.93]])
  yield
  escalator(solid,'X',(s,d,h)=>vector(16.677+.66013171*d+.75114987*(s-5.73),-152.536-.75114987*d+.66013171*(s-5.73),h),
    [[.39,14.527],[1.4,14.527],[11,19.095],[13.45,19.095]])
  yield
  for(const [name,center] of [['North',-143.015],['South',-140.46]]){
    escalator(solid,'U '+name,(s,d,h)=>location3(d,h,center+T.MathUtils.clamp(s-2.63,-.64,.64)),
      [[21.005,4.777],[21.38,4.777],[35.37,12.186],[37.26,12.186]])
    yield
  }
  const tread=batch(),metal=railSections(),fittings=railSections()
  entrance(solid,scene,maps,tread,metal,fittings)
  yield
  stairCheeks(solid,maps)
  stairEdges(solid,tread,metal,fittings)
  yield
  for(const [id,h,x,z,r,s,i,j,a,b] of landings){
    const y=h+.012
    const tone=color(stone.has(id)||id>=3000?0xd1c8b8:0xc78a76)
    if(id===2002||id===2003){
      const floor=8.78
      const a0=vector(x,z,y),b0=vector(r,s,y),a1=vector(i,j,y),b1=vector(a,b,y)
      for(const [m,n] of [[a0,a1],[b0,b1],[a1,b1]])tread.face(m,n,elevation(n,floor),elevation(m,floor),color(0x8a5543))
    }
    if(id===3101){
      const a0=vector(x,z,y),b0=vector(r,s,y)
      const a1=a0.clone().add(vector(-2.3,-.606,-.54)),b1=b0.clone().add(vector(-2.3,-.606,-.54))
      tread.face(a1,b1,b0,a0,tone,tone,0,.01)
      for(const [a,b] of [[a0,a1],[b0,b1]])tread.face(a,b,elevation(b,y-.91),elevation(a,y-.91),tone)
    }
    if(id===3103){
      const a0=vector(x,z,y),b0=vector(r,s,y)
      for(const [u,v] of [[a0,b0],[a0,vector(i,j,y)],[b0,vector(a,b,y)]]){
        tread.face(u,v,liftRail(v,2.37),liftRail(u,2.37),tone,tone,0,0,.88)
      }
      tread.face(liftRail(a0,2.37),liftRail(b0,2.37),vector(a,b,y+2.37),vector(i,j,y+2.37),tone,tone,0,0,.88)
    }
    const span=id===2002||id===2003?Math.hypot(i-x,j-z):.9
    tread.face(vector(x,z,y),vector(r,s,y),vector(a,b,y),vector(i,j,y),tone,tone,0,span>.9?-span-.02:.01,span)
  }
  for(const [id,n,y0,y1,x0,z0,x1,z1,x2,z2,x3,z3] of flights){
    const l=vector(x0,z0,y0),r=vector(x1,z1,y0),tl=vector(x2,z2,y1),tr=vector(x3,z3,y1)
    const width=Math.min(l.distanceTo(r),tl.distanceTo(tr))
    const tone=id>=3200?0x848b91:id<0?0xb46d52:bridges.has(id)?0xa6a59e:stone.has(id)||id>=3000?0xd1c8b8:0xc78a76
    const start=y0+.009,finish=y1+.011
    const rise=(finish-start)/n
    const span=mix(l,r,.5).sub(mix(tl,tr,.5)).setY(0).length()/n
    for(let j=0;j<n;j++){
      const h=start+(j+1)*rise
      const a=elevation(mix(l,tl,j/n),h),b=elevation(mix(r,tr,j/n),h)
      const c=elevation(mix(r,tr,(j+1)/n),h),d=elevation(mix(l,tl,(j+1)/n),h)
      const low=h-rise
      const plinth=j===0?low-(id===511?.216:id===186?.183:.123):low
      const al=elevation(a,plinth),bl=elevation(b,plinth)
      const bevel=.009/span
      const lipA=mix(a,d,bevel),lipB=mix(b,c,bevel)
      const fa=elevation(a,h-.009),fb=elevation(b,h-.009)
      const shade=.95+Math.sin(id+71*j)*.045
      const u=id>=3200?650:id<0?-16:id*.183
      if((j===0||j===n-1)&&id>=0&&id<3200&&span>.232){
        const length=span-.009
        let left=lipA,right=lipB,depth=0
        const plate=color(0xe1bb69)
        for(const [next,h,paint] of [[.078,0,null],[.083,.002,0xb8955a],[.215,.002,0xe4bc67],[.219,0,null],[length,0,null]]){
          const l=liftRail(mix(lipA,d,next/length),h),r=liftRail(mix(lipB,c,next/length),h)
          const light=color(tone,shade*(1-.27*depth/length)),dark=color(tone,shade*(1-.27*next/length))
          tread.face(left,right,r,l,paint?color(paint):light,paint?plate:dark,u,2+depth,next-depth)
          left=l;right=r;depth=next
        }
      }else tread.face(lipA,lipB,c,d,color(tone,shade),color(tone,shade*.73),u,id<0?3:j===0||j===n-1?2:1,span-.009)
      tread.face(al,bl,fb,fa,color(tone,.53),color(tone,.83),u,-.5,rise-.009)
      tread.face(fa,fb,lipB,lipA,color(0xd5cabb),color(0xeee6d0),u,-.2)
      for(const [bottom,front,lip,back] of [[al,fa,lipA,d],[bl,fb,lipB,c]]){
        const base=elevation(bottom,Math.min(low-.105,plinth))
        tread.face(base,front,lip,elevation(lip,low-.10),color(tone,.72))
        tread.face(elevation(lip,low-.1),lip,back,elevation(back,h-.105),color(tone,.76))
      }
    }
    if(bridges.has(id)){
      for(const [a,b,out] of [[l,tl,r],[r,tr,l]]){
        const dark=color(0x646b6c),rim=color(0xaba89d)
        const normal=out.clone().sub(a).setLength(.047)
        const lip=t=>{
          const point=mix(a,b,t)
          const top=elevation(point,Math.min(point.y+rise+.056,b.y+.056))
          const inner=top.clone().add(normal)
          return [liftRail(point,-.228),top,inner,liftRail(point,-.066).add(normal)]
        }
        const start=lip(0),turn=lip(1-1/n),end=lip(1)
        for(const [[f,p,x,u],[g,q,z,v]] of [[start,turn],[turn,end]]){
          tread.face(f,g,q,p,dark,rim,0,-.89,.284+rise)
          tread.face(p,q,z,x,rim,rim,0,-.94,.047)
          tread.face(x,z,v,u,rim,dark,0,-.96,.122+rise)
        }
        for(const [f,p,x,u] of [start,end])tread.face(f,p,x,u,dark,dark,0,-.85,.047)
      }
    }
    if(id>=2002&&id<=2005){
      const base=id===2002||id===2003?8.78:start-.03
      const tone=color(0x94523f)
      for(const [a,b] of [[l,tl],[r,tr]])tread.face(elevation(a,base),elevation(b,base),elevation(b,finish-.078),elevation(a,start+.02),tone)
      if(id===2002)tread.face(elevation(l,base),elevation(r,base),elevation(r,start),elevation(l,start),tone)
    }
    if(id===2001){
      for(const [a,b] of [[l,tl],[r,tr]]){
        tread.face(elevation(a,start-.02),elevation(b,start-.02),elevation(b,finish),a,color(0x95533c))
        const end=b.clone().addScaledVector(vector(-.866,.5,0),3.26)
        tread.face(elevation(b,start-.02),elevation(end,start-.02),end,b,color(0x95533c))
        metal.tube(liftRail(b,.9),liftRail(end,.9),.03,color(0xb9b6ab))
        for(const f of [0,.5,.99]){
          const foot=mix(b,end,f)
          metal.tube(foot,liftRail(foot,.91),.024,color(0xb9b6ab))
        }
      }
    }
    const lanes=[]
    if(id>=0&&id<3200&&!openEdges.has(id)){
      const e=Math.min(.16,(bridges.has(id)?.235:width<1.28?.038:.09)/width)
      lanes.push(id===1079?-.021:id===187||id===194||id===226?.135:e)
      if(width>1.25||id===581||id===2581)lanes.push(1-e)
      if(middle.has(id)&&width>3.4)lanes.push(.45)
      if(width>9)lanes.push(.2,.4,.6,.8)
    }
    for(const lane of lanes)rails(metal,fittings,l,r,tl,tr,start,finish,n,lane)
    yield
  }
  const surface=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.88,map:maps.stone??null})
  surface.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 stair;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nstair=vec3(uv,dot(position.xz-vec2(-133.155,138.375),vec2(.4934683,.8697638)));')
    shader.fragmentShader='varying vec3 stair;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float relief=0.;
      vec2 p=vec2(stair.x,fract(stair.y));
      vec2 w=fwidth(stair.xy)*.65+.0001;
      float tile=stair.x<0.&&stair.y>=3.?.16:.68;
      float seam=abs(fract(stair.x/tile+.5)-.5)*tile;
      float detail=1.-smoothstep(.012,.055,max(w.x,w.y));
      float joint=1.-smoothstep(.002-w.x,.002+w.x,seam);
      diffuseColor.rgb*=1.-detail*joint*.50;
      if(stair.y< -1.){
        float groove=abs(fract(stair.y/.68+.5)-.5)*.68;
        diffuseColor.rgb*=1.-detail*.49*(1.-smoothstep(.002-w.y,.002+w.y,groove));
      }
      if(stair.x>=649.){
        float rib=abs(fract((stair.x-650.004)/.012)-.5);
        float taper=1.-smoothstep(.002,.012,w.x);
        diffuseColor.rgb*=1.-taper*.57*(1.-smoothstep(.09,.31,rib));
        relief=.0019*taper*smoothstep(.08,.26,rib);
        if(stair.y>=1.){
          float warning=min(min(stair.x-650.,651.16-stair.x),abs(p.y-.019));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.55,.052),1.-smoothstep(.016-w.y,.016+w.y,warning));
        }
      }else if(stair.y>=1.){
        float grip=abs(p.y-.033);
        float stripe=1.-smoothstep(.019-w.y,.019+w.y,grip);
        float ribs=1.-smoothstep(.001-w.y,.001+w.y,abs(grip-.008));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.097,.094,.086),stripe*(.55+.43*detail));
        diffuseColor.rgb+=detail*stripe*ribs*.074;
        relief=.0017*detail*stripe*(1.-.83*ribs);
        if(stair.y>=3.){
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.66,.36),1.-smoothstep(.055-w.y,.055+w.y,p.y));
        }else if(stair.y>=2.){
          vec2 stud=(fract((p-vec2(.024,.12))/.048+.5)-.5)*.048;
          float r=length(stud);
          float spot=1.-smoothstep(.010-w.x,.013+w.x,r);
          float band=1.-smoothstep(.07-w.y,.07+w.y,abs(p.y-.15));
          float joint=abs(fract(stair.x/.288+.5)-.5)*.288;
          float gate=smoothstep(.001-w.x,.001+w.x,joint);
          float shadow=1.-smoothstep(.014-w.x,.019+w.x,r);
          float emboss=spot*(.36+stud.y*12.)-.31*(shadow-spot);
          relief+=.0042*spot*detail*band;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.57,.343,.074)*(.81+detail*(emboss-.33*(1.-gate))),band*.83);
        }
      }
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 px=dFdx(vViewPosition),py=dFdy(vViewPosition);
      vec3 nx=cross(py,normal),ny=cross(normal,px);
      float area=dot(px,nx);
      normal=normalize(normal+(dFdx(relief)*nx+dFdy(relief)*ny)*sign(area)/max(abs(area),1.e-9));
    `).replace('#include <opaque_fragment>',`
      if(stair.x<0.){
        float lamp=exp(-4.*abs(stair.z))*.42+exp(-3.*abs(abs(stair.z)-4.47))*.21;
        outgoingLight+=vec3(1.,.58,.215)*lamp;
      }
      #include <opaque_fragment>
    `)
  }
  const steel=new T.MeshStandardMaterial({vertexColors:true,metalness:.47,roughness:.31})
  steel.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float shine=.021+.068*smoothstep(-.22,.14,reflected.y)
        +.091*exp(-34.*abs(reflected.y-.18));
      outgoingLight+=diffuseColor.rgb*vec3(.87,.96,1.05)*shine;
      #include <opaque_fragment>
    `)
  }
  tread.add(solid,'Stair flights',surface)
  yield
  yield* metal.add(solid,'Handrails',steel)
  yield* fittings.add(scene,'Rail fittings',steel)
}
