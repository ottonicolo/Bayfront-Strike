import {emblemPath} from './gate.js'
import {lettering,signGroup} from './lettering.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {meadow} from './paving.js'
import {maps,polish} from './maps.js'
const tau=Math.PI*2
const up=new T.Vector3(0,1,0)
function parts(){
  const bins={}
  function add(g,at,color,key,turn){
    if(turn)g.applyQuaternion(turn)
    g.translate(...at)
    const cols=[]
    const rgb=new T.Color(color)
    for(let i=0;i<g.attributes.position.count;i++)cols.push(rgb.r,rgb.g,rgb.b)
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    ;(bins[key]??=[]).push(g)
  }
  function block(x,y,z,w,h,d,tone,key='frame',a=0){
    const g=new T.BoxGeometry(w,h,d)
    if(key==='timber'){
      const {uv,position,normal}=g.attributes
      for(let i=0;i<uv.count;i++){
        const long=Math.abs(normal.getX(i))>.7?position.getZ(i):position.getX(i)
        const across=Math.abs(normal.getY(i))>.7?position.getZ(i):position.getY(i)
        uv.setXY(i,long/1.53+z*.62,across/.85+x*.68)
      }
    }
    g.rotateY(a);add(g,[x,y,z],tone,key)
  }
  function link(p,q,w,d,color,key='frame',r=false){
    const axis=q.clone().sub(p)
    const len=axis.length()
    const g=r?new T.CylinderGeometry(d,w,len,12,1):new T.BoxGeometry(w,len,d)
    add(g,p.clone().lerp(q,.5).toArray(),color,key,new T.Quaternion().setFromUnitVectors(up,axis.normalize()))
  }
  function flush(parent,solid){
    for(const [key,gs] of Object.entries(bins)){
      const m=new T.MeshStandardMaterial({vertexColors:true,roughness:key==='timber'?.68:.46,metalness:key==='timber'?0:.29})
      if(key==='timber'){
        m.map=maps.wood;m.bumpMap=maps.wood;m.bumpScale=.003
        m.customProgramCacheKey=()=> 'Pavilion slats'
        m.onBeforeCompile=s=>{
          s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
            #include <map_fragment>
            float visibleGrain=1.-smoothstep(.002,.023,length(fwidth(vMapUv)));
            float ray=texture2D(map,vMapUv*vec2(2.83,7.06)).g;
            float fibre=clamp((ray-.24)*.89,-.207,.326);
            diffuseColor.rgb*=1.+visibleGrain*fibre;
          `).replace('#include <roughnessmap_fragment>',`
            #include <roughnessmap_fragment>
            roughnessFactor-=visibleGrain*(.102+.32*fibre);
          `)
        }
      }
      m.name=key==='timber'?'Slatted hardwood':key==='clock'?'Painted steel':'Stainless steel'
      const mesh=new T.Mesh(mergeGeometries(gs),m)
      mesh.receiveShadow=mesh.castShadow=true
      mesh.name='University Square · '+key
      ;(key==='fittings'?parent:solid).add(mesh)
      for(const g of gs)g.dispose()
    }
  }
  return {block,link,flush,add}
}

function dial(){
  const base=new T.Group(),parts=[]
  const add=(g,x,y,z,hex,angle=0)=>{
    g.rotateZ(angle)
    g.translate(x,y,z)
    const c=new T.Color(hex),n=g.attributes.position.count,colors=new Float32Array(n*3)
    for(let i=0;i<n;i++)c.toArray(colors,i*3)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(g)
  }
  const ring=(outer,inner,from,to,hex)=>{
    const g=new T.CylinderGeometry(outer,outer,to-from,112,1,true)
    g.rotateX(Math.PI/2)
    add(g,0,0,(from+to)/2,hex)
    add(new T.RingGeometry(inner,outer,112),0,0,to,hex)
    const back=new T.CylinderGeometry(inner,inner,to-from,112,1,true)
    back.rotateX(Math.PI/2)
    const n=back.attributes.normal,id=back.index.array
    for(let i=0;i<n.array.length;i++)n.array[i]*=-1
    for(let i=0;i<id.length;i+=3){const k=id[i];id[i]=id[i+1];id[i+1]=k}
    add(back,0,0,(from+to)/2,hex)
  }
  const border=0x24252a
  ring(.534,.501,.541,.572,border)
  ring(.511,.492,.571,.622,0x12151b)
  ring(.508,.505,.619,.624,0x574b47)
  ring(.494,.482,.552,.61,0x787271)
  const plate=new T.Mesh(new T.CircleGeometry(.491,112),new T.MeshStandardMaterial({color:0xf9f7ef,roughness:.59,emissive:0x737476}))
  plate.position.z=.555
  plate.material.name='Translucent enamel'
  plate.name='Clock · dial'
  base.add(plate)
  for(let i=0;i<60;i++){
    const a=i*tau/60,big=i%5===0
    const r=big?.4375:.4455
    add(new T.BoxGeometry(big?.0129:.0048,big?.032:.018,.003),Math.sin(a)*r,Math.cos(a)*r,.557,0x121418,-a)
    if(big){
      const x=Math.sin(a)*.352,y=Math.cos(a)*.352
      lettering(base,String(i/5||12),.142,.084,(u,v,r)=>new T.Vector3(u+x,y+v,.55587+r),0x101116,0,.0036)
    }
  }
  signGroup(base)
  const body=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,metalness:.412,roughness:.37}))
  body.material.name='Graphite aluminium'
  body.name='Clock · bezel and index'
  base.add(body)
  for(const p of parts)p.dispose()
  const glass=new T.MeshBasicMaterial({color:0xd4eceb,transparent:true,opacity:.103,depthWrite:false})
  glass.name='Clock · glass'
  const env={value:null},hasEnv={value:0}
  glass.onBeforeCompile=s=>{
    s.uniforms.reflectedCourt=env
    s.uniforms.haveCourt=hasEnv
    s.vertexShader='varying vec3 dialPoint; varying vec3 dialN;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      dialPoint=(modelMatrix*vec4(position,1.)).xyz;
      dialN=normalize(mat3(modelMatrix)*vec3(position.xy*.123,1.));
    `)
    s.fragmentShader=polish+'varying vec3 dialPoint; varying vec3 dialN; uniform samplerCube reflectedCourt; uniform float haveCourt;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 n=normalize(dialN);
      vec3 v=normalize(cameraPosition-dialPoint);
      vec3 q=reflect(-v,n);
      vec3 bg=mix(vec3(.5,.713,.79),brushedReflection(reflectedCourt,q),haveCourt);
      float f=pow(1.-clamp(dot(n,v),0.,1.),3.2);
      diffuseColor.a=.081+f*.486;
      diffuseColor.rgb=bg*vec3(.82,.88,.91);
    `)
  }
  const cover=new T.Mesh(new T.CircleGeometry(.49,112),glass)
  cover.position.z=.613
  cover.name='Clock · crystal'
  base.add(cover)
  return {base,reflect:t=>{env.value=t;hasEnv.value=1}}
}
function clock(garden,mesh){
  const x=-23.46,z=43.062,b=meadow
  const steel=0xa52040,black=0x141b23
  const side=.496
  const p=(i,y)=>new T.Vector3(x+[side,side,-side,-side][i%4],b+y,z+[side,-side,-side,side][i%4])
  const {link,block,add}=mesh
  const h=4.464
  const face=dial()
  const needles=[],hand=new T.MeshStandardMaterial({color:0x161414,roughness:.44})
  hand.name='Enamel steel'
  const start=Math.PI/2
  const stud=(pos,axis,r,l,hex,n=6)=>{
    const g=new T.CylinderGeometry(r,r,l,n)
    const q=new T.Quaternion().setFromUnitVectors(up,axis)
    add(g,pos.toArray(),hex,'fittings',q)
  }
  for(let j=0;j<4;j++){
    const out=new T.Vector3(Math.cos(j*start),0,-Math.sin(j*start))
    const line=p(j+1,0).sub(p(j,0)).normalize()
    link(p(j,-.02),p(j,h),.075,.075,steel,'clock')
    link(p(j,0),p(j,.034),.174,.174,black,'clock')
    for(const dx of [-.062,.062])for(const dz of [-.062,.062]){
      const pad=p(j,.04).add(new T.Vector3(dx,0,dz))
      stud(pad,up,.019,.011,0x7e7771,12)
      stud(pad.addScaledVector(up,.009),up,.012,.016,0xaeaaaa)
    }
    for(let k=0;k<5;k++){
      const a=h*k/5+.141,yEnd=h*(k+1)/5+(k===4?0:.141)
      const attach=(v,t,d)=>p(j,v).addScaledVector(out,d).addScaledVector(line,t)
      link(attach(a,.039,0),attach(a,.954,0),.055,.055,steel,'clock')
      link(attach(a,.033,.013),attach(yEnd,.959,.013),.052,.036,steel,'clock')
      link(attach(yEnd,.033,-.024),attach(a,.959,-.024),.052,.036,0x931933,'clock')
      for(const [u,v] of [[.496,(yEnd+a)/2],[.049,a],[.943,a]]){
        const center=attach(v,u,.047)
        stud(center,out,.023,.016,0x842138,16)
        stud(center.addScaledVector(out,.012),out,.013,.018,0xc15866)
      }
      for(const u of [.042,.95]){
        const t=attach(a,u,.034)
        block(t.x,t.y,t.z,.107,.132,.012,0xb53750,'fittings',j*start+Math.PI/2)
      }
    }
    const group=face.base.clone()
    group.position.set(x,b+h+.58,z)
    group.rotation.y=j*start
    group.name='Clock · '+(j+1)
    for(const [n,w,l,zz] of [[0,.035,.247,.568],[1,.023,.384,.583]]){
      const shape=new T.Shape()
      shape.moveTo(-w*.41,-.077)
      shape.lineTo(-w*.53,.027)
      shape.lineTo(-w*.436,l-.029)
      shape.lineTo(0,l)
      shape.lineTo(w*.436,l-.029)
      shape.lineTo(w*.53,.027)
      shape.lineTo(w*.41,-.077)
      shape.closePath()
      const g=new T.ExtrudeGeometry(shape,{depth:.008,bevelEnabled:true,bevelThickness:.0013,bevelSize:.001,bevelSegments:1})
      const m=new T.Mesh(g,hand)
      m.name=n?'Minute hand':'Hour hand'
      m.position.z=zz
      needles.push(m);group.add(m)
    }
    const pivot=new T.Mesh(new T.CylinderGeometry(.027,.032,.032,40),hand)
    pivot.rotation.x=Math.PI/2;pivot.position.z=.587
    pivot.name='Clock · spindle'
    group.add(pivot);garden.add(group)
    for(const t of [0,1])for(const y of [h+.081,h+1.078]){
      const a=p(j+t,y).addScaledVector(out,.053)
      stud(a,out,.012,.008,0x79797a,14)
    }
  }
  block(x,b+h+.581,z,1.087,1.165,1.087,black,'clock')
  block(x,b+h+.005,z,1.168,.069,1.168,0x212529,'clock')
  block(x,b+h+1.178,z,1.156,.083,1.156,0x161a20,'clock')
  block(x,b+h+1.234,z,1.103,.042,1.103,0x272c31,'clock')
  let minute=-1
  const tick=()=>{
    const stamp=Math.floor(Date.now()/60000)
    if(stamp===minute)return
    minute=stamp
    const local=stamp+480
    needles.forEach((needle,i)=>{needle.rotation.z=-(i%2?local%60/60:local%720/720)*tau})
  }
  tick.reflect=face.reflect
  return tick
}

function platform(x,z,a,flip,parts){
  const base=meadow
  const large=flip===1
  const rx=large?4.62:3.91,rz=large?2.21:2.06
  const center=rx*.38*flip
  const tones=[0xf1c49c,0xe1bd9f,0xf8c498,0xd8b196,0xe9b993]
  function slats(mid,long,short,number,height,h,cut=0){
    const gap=.004
    const step=short*2/number
    for(let i=0;i<number;i++){
      const v0=i*step-short+gap*.5,v1=v0+step-gap
      const edge=Math.max(Math.abs(v0),Math.abs(v1))
      const split=cut>0&&Math.min(Math.abs(v0),Math.abs(v1))<cut
      const tint=tones[(i*3+Math.floor(i/6))%5]
      const n=edge>short-.12||split&&edge>cut-.12?12:2
      for(const side of split?[-1,1]:[0]){
        const g=new T.BoxGeometry(1,h,v1-v0,1,1,n)
        const {uv,position:p,normal}=g.attributes
        for(let j=0;j<p.count;j++){
          const v=(v0+v1)*.5+p.getZ(j)
          const length=long*Math.sqrt(Math.max(.00001,1-(v/short)**2))
          const chord=Math.sqrt(Math.max(0,cut*cut-v*v))
          const low=side>0?chord:mid-length,high=side<0?-chord:mid+length
          const u=p.getX(j)<0?low:high
          const y=p.getY(j)
          p.setXYZ(j,u,height+y,v)
          const grain=Math.abs(normal.getX(j))>.5?v:u
          const cross=Math.abs(normal.getY(j))>.5?v:y
          uv.setXY(j,grain/2.13+i*.954,cross/.68+i*.273)
        }
        g.computeVertexNormals()
        g.rotateY(a)
        parts.add(g,[x,base,z],tint,'timber')
      }
    }
  }
  function wrap(mid,long,short,profile,count,tint,style='timber',gap=0){
    const pos=[],uv=[],ids=[]
    const p=(a,b,y)=>[mid+(long+b)*Math.cos(a),y,(short+b)*Math.sin(a)]
    let travel=0
    for(let j=0;j<count;j++){
      const a0=(j+gap/2)*tau/count,a1=(j+1-gap/2)*tau/count
      const w=Math.hypot(long*(Math.cos(a1)-Math.cos(a0)),short*(Math.sin(a1)-Math.sin(a0)))
      const face=(q0,q1,q2,q3,r,s)=>{
        const start=pos.length/3
        pos.push(...q0,...q1,...q2,...q3)
        if(gap)uv.push(r,travel,s,travel,s,travel+w,r,travel+w)
        else uv.push(travel,r,travel,s,travel+w,s,travel+w,r)
        ids.push(start,start+1,start+2,start,start+2,start+3)
      }
      let h=0
      for(let i=1;i<profile.length;i++){
        const [u0,y0]=profile[i-1],[u1,y1]=profile[i]
        const next=h+Math.hypot(u1-u0,y1-y0)
        face(p(a0,u0,y0),p(a0,u1,y1),p(a1,u1,y1),p(a1,u0,y0),h,next)
        h=next
      }
      if(gap){
        const corners=angle=>profile.slice(0,4).map(pt=>p(angle,...pt))
        face(...corners(a0),0,h)
        face(...corners(a1).reverse(),0,h)
      }
      travel+=w
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(ids)
    g.computeVertexNormals()
    g.rotateY(a)
    parts.add(g,[x,base,z],tint,style)
  }
  slats(center,rx-.046,rz-.046,large?41:39,.362,.069,.893)
  wrap(center,rx,rz,[[-.153,-.011],[-.153,.334]],152,0x493028,'frame')
  wrap(center,rx,rz,[[-.148,.009],[-.097,.009],[-.096,.333],[-.148,.333]],184,0xdbab95,'timber',.129)
  wrap(center,rx,rz,[[-.128,.317],[-.012,.317],[.002,.326],[.002,.392],[-.006,.402],[-.083,.402],[-.093,.393]],240,0xf7d7a7)
  wrap(0,.902,.902,[[.016,.381],[.009,.4],[-.017,.4],[-.026,.391],[-.026,.019]],84,0x92694b,'frame')
  const raised=center+rx*.491*flip
  wrap(raised,1.27,.85,[[-.02,.39],[-.109,.789]],86,0x472f26,'frame')
  wrap(raised,1.27,.85,[[-.018,.395],[.038,.395],[-.051,.791],[-.107,.791]],84,0xeab297,'timber',.067)
  wrap(raised,1.27,.85,[[-.114,.779],[-.048,.779],[-.044,.793],[-.05,.813],[-.063,.82],[-.125,.82],[-.14,.81]],124,0xf0cba5)
  slats(raised,1.187,.773,17,.787,.053)
}

function flagTexture(index){
  const c=document.createElement('canvas')
  c.width=1536;c.height=1024
  const ctx=c.getContext('2d')
  ctx.scale(1.6,1.6)
  ctx.fillStyle=index===2?'#f8f7f3':index===0?'#e32629':'#db1d2c'
  ctx.fillRect(0,0,960,640)
  function star(x,y,r,a){
    ctx.beginPath()
    for(let j=0;j<10;j++){
      const b=a+j*Math.PI/5
      const radius=r*(j%2?.382:1)
      ctx.lineTo(x+Math.sin(b)*radius,y-Math.cos(b)*radius)
    }
    ctx.closePath();ctx.fill()
  }
  if(index===0){
    ctx.fillStyle='#ffda36'
    star(160,160,96,0)
    for(const [x,y] of [[10,2],[12,4],[12,7],[10,9]])star(x*32,y*32,32,Math.atan2(5-x,y-5))
  }else if(index===1){
    ctx.translate(480,320)
    for(let i=0;i<5;i++){
      ctx.rotate(tau/5)
      ctx.fillStyle='#fff'
      ctx.beginPath();ctx.moveTo(0,0)
      ctx.bezierCurveTo(-89,-61,-49,-194,65,-186)
      ctx.bezierCurveTo(18,-157,77,-83,7,-68)
      ctx.bezierCurveTo(-8,-58,-17,-42,0,0);ctx.fill()
      ctx.fillStyle=ctx.strokeStyle='#db1d2c'
      star(-9,-106,20,.26)
      ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-34,-51,-15,-78);ctx.stroke()
    }
  }else{
    ctx.save()
    ctx.translate(480,320)
    ctx.fillStyle='#9a1641'
    ctx.save()
    ctx.scale(348,-348)
    for(let j=0;j<4;j++){
      ctx.beginPath()
      emblemPath(ctx)
      ctx.fill()
      ctx.rotate(Math.PI/2)
    }
    ctx.restore()
    ctx.fillStyle='#86898b'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    function arc(text,font,radius,span,flip){
      ctx.font=font
      const steps=[...text].map(c=>ctx.measureText(c).width+2.5)
      const unit=span/steps.reduce((a,b)=>a+b,0)
      let a=-span/2
      for(let j=0;j<steps.length;j++){
        const half=steps[j]*unit*.5
        ctx.save()
        ctx.rotate((a+half)*flip)
        ctx.fillText(text[j],0,-radius*flip)
        ctx.restore()
        a+=2*half
      }
    }
    arc('THE HONG KONG POLYTECHNIC UNIVERSITY','600 23px Arial, sans-serif',218,3.18,1)
    arc('香港理工大學','600 32px sans-serif',214,1.31,-1)
    ctx.restore()
  }
  ctx.fillStyle='rgba(247,244,232,.96)'
  ctx.fillRect(0,0,12,640)
  ctx.strokeStyle='rgba(46,25,18,.27)'
  ctx.lineWidth=.82
  ctx.strokeRect(13,5,941,630)
  ctx.strokeRect(15,7,937,626)
  const t=new T.CanvasTexture(c);t.name=['National flag','Regional flag','University colours'][index];t.colorSpace=T.SRGBColorSpace
  t.anisotropy=8
  return t
}

function flags(garden,parts){
  const time={value:0}
  for(const [x,h,i,length] of [[-.66,9.26,1,2.27],[3,9.76,0,2.56],[6.66,7.95,2,2.02]]){
    const z=42.328
    const p=height=>new T.Vector3(x,meadow+height,z)
    const metal=0xfafbf9
    parts.link(p(0),p(h),.108,.047,metal,'poles',true)
    parts.link(p(.004),p(.047),.252,.249,0xc3c4bd,'poles',true)
    parts.link(p(.045),p(.11),.201,.125,metal,'poles',true)
    parts.link(p(.107),p(.133),.131,.121,0x93989c,'poles',true)
    parts.link(p(h-.082),p(h+.005),.064,.068,0x858a87,'poles',true)
    parts.add(new T.SphereGeometry(.092,18,12),p(h+.073).toArray(),0xf6f7f2,'poles')
    for(let j=0;j<6;j++){
      const u=tau*j/6
      const fastener=y=>p(y).add(new T.Vector3(.216*Math.sin(u),0,.216*Math.cos(u)))
      parts.link(fastener(.043),fastener(.064),.014,.013,0x85887f,'fittings',true)
    }
    for(const dx of [-.009,.009]){
      const q=p(h-.132).add(new T.Vector3(.063,0,dx-.043))
      parts.link(p(1.217).add(new T.Vector3(.119,0,dx-.071)),q,.0036,.0036,0xe4ded2,'fittings',true)
    }
    parts.block(x+.1,meadow+1.26,z-.066,.063,.178,.058,0x858581,'fittings',.61)
    for(const y of [h-.145,h-.145-length*2/3]){
      const a=p(y).add(new T.Vector3(.036,0,-.025))
      parts.link(a,p(y).add(new T.Vector3(.09,0,-.061)),.012,.012,0xbfc2bd,'fittings',true)
      parts.link(p(y-.023),p(y+.022),.068,.068,0xabadad,'fittings',true)
    }
    const geo=new T.PlaneGeometry(length,length*2/3,42,21)
    const pos=geo.attributes.position
    for(let j=0;j<pos.count;j++){
      const u=geo.attributes.uv.getX(j),v=geo.attributes.uv.getY(j)
      const curl=Math.sin(12*u-2*v+i*2.3)
      pos.setXYZ(j,.079+length*u*(.65+.026*curl),length*((v-1)*2/3-.61*u-.08*u*u),.113*curl*u+.132*Math.sin(u*7))
    }
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    geo.boundingSphere.radius+=.84
    const mat=new T.MeshLambertMaterial({map:flagTexture(i),side:T.DoubleSide})
    mat.name=mat.map.name
    mat.customProgramCacheKey=()=> 'cloth'
    mat.onBeforeCompile=s=>{
      s.uniforms.clock=time
      s.uniforms.phase={value:i*2.3}
      s.uniforms.span={value:length}
      s.vertexShader=`uniform float clock,phase,span;
      vec3 air(vec2 a){
        float u=a.x,v=a.y;
        float wind=clamp(.578+.186*sin(clock*.918)+.156*sin(clock*.361-.216*phase)+.041*sin(phase+clock*2.),.242,.94);
        float ripple=13.34*u-3.01*v-clock*3.327+phase;
        float edge=sin(16.43*u-1.741*clock+.82*phase);
        float fold=sin(ripple)*.069+.021*sin(2.*ripple+v*.523)+.035*edge;
        float weight=sqrt(1.-wind*wind)*(.813+.147*u);
        float drag=.142*(1.-wind)*sin(7.6*v-1.514*u+.46*clock);
        float twist=.029*sin(v*4.+7.4*u-clock*1.55+phase);
        return vec3(.079+span*u*(wind*(.927+.018*edge)+twist+.186*fold),
          span*((v-1.)*.66666667+u*(-weight+.026*cos(.796*ripple))),
          span*(.071*sin(7.14*u)*cos(clock*1.31+phase*.44)+u*(fold+drag)));
      }
      `+s.vertexShader.replace('#include <beginnormal_vertex>',`
        vec3 point=air(uv);
        vec3 objectNormal=normalize(cross(air(uv+vec2(.004,0.))-point,air(uv+vec2(0.,.004))-point));
      `).replace('#include <begin_vertex>','vec3 transformed=point;')
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        vec2 weave=vMapUv*vec2(844.,568.);
        float threads=sin(6.283*weave.x)+sin(6.283*weave.y);
        diffuseColor.rgb*=1.+.036*threads*(1.-smoothstep(.246,.449,max(fwidth(weave.x),fwidth(weave.y))));
      `).replace('#include <opaque_fragment>',`
        outgoingLight+=diffuseColor.rgb*(.106+.105*max(0.,dot(-normal,mat3(viewMatrix)*normalize(vec3(110.,199.,70.)))));
        #include <opaque_fragment>
      `)
    }
    const mesh=new T.Mesh(geo,mat)
    mesh.name=mat.name
    mesh.position.copy(p(h-.145));mesh.rotation.y=.61
    mesh.receiveShadow=true
    garden.add(mesh)
  }
  return t=>{time.value=t*.001}
}

export function fixtures(garden,solid){
  const components=parts()
  const time=clock(garden,components)
  const wave=flags(garden,components)
  platform(-14.72,55.18,2.79,1,components)
  platform(5.06,54.78,2.85159,-1,components)
  components.flush(garden,solid)
  time()
  const animate=now=>{time();wave(now)}
  animate.reflect=time.reflect
  return animate
}
