import * as T from 'three'
import {building} from './places.js'
import {sameSpace,spaceRay,surfaceAt} from './storeys.js'

const capacity=768,stride=16,turn=Math.PI*2
const trace=0,spark=1,burst=2,wave=3,shield=4,shard=5
const teams=[new T.Color(0x44f3d0),new T.Color(0xff8046)]
const hot=new T.Color(0xffae43),straw=new T.Color(0xffda8d),ice=new T.Color(0xbbfff8)
const up=new T.Vector3(0,1,0),across=new T.Vector3(1,0,0)
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z)
const clamp=n=>Math.max(0,Math.min(1,n))

function illumination(){
  return new T.ShaderMaterial({
    name:'Pulse light',
    transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,forceSinglePass:true,
    toneMapped:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`
      attribute vec4 origin;
      attribute vec4 axis;
      attribute vec4 emission;
      attribute vec4 cycle;
      varying vec4 tint;
      varying vec4 shape;
      varying vec2 uvLocal;
      varying vec3 eye;
      varying vec2 lengthHint;
      void main(){
        float kind=axis.w;
        tint=emission;
        shape=vec4(kind,cycle.xyz);
        vec2 q=position.xy;
        uvLocal=q;
        vec3 a=(modelViewMatrix*vec4(origin.xyz,1.)).xyz;
        float radius=origin.w;
        float zoom=projectionMatrix[1][1];
        vec3 p=a;
        if(kind<1.5){
          vec3 b=(modelViewMatrix*vec4(axis.xyz,1.)).xyz;
          if(max(a.z,b.z)>-.12){
            if(min(a.z,b.z)>-.125){
              gl_Position=vec4(2.,2.,2.,1.);
              return;
            }
            if(a.z>-.12)a=mix(a,b,(-.12-a.z)/(b.z-a.z));
            else b=mix(b,a,(-.12-b.z)/(a.z-b.z));
          }
          vec2 delta=a.xy*b.z-b.xy*a.z;
          vec2 dir=delta/max(length(delta),.000001);
          if(dot(dir,dir)<.01)dir=vec2(1.,0.);
          p=mix(a,b,q.x*.5+.5);
          float unit=-p.z/zoom;
          float wide=clamp(radius,.0074*unit,.015*unit);
          p.xy+=(vec2(-dir.y,dir.x)*q.y+dir*q.x*(kind>.5?.57:0.))*wide;
        }else if(kind<2.5){
          float unit=max(.01,-a.z/zoom);
          p.xy+=q*clamp(radius,unit*.011,unit*.208);
        }else if(kind<3.5){
          vec3 n=axis.xyz;
          vec3 u=normalize(cross(n,abs(n.y)>.9?vec3(0.,0.,1.):vec3(0.,1.,0.)));
          vec3 v=cross(n,u);
          p+=mat3(modelViewMatrix)*(q.x*u+q.y*v)*radius;
        }else if(kind<4.5){
          p+=modelViewMatrix[1].xyz*axis.x*q.y;
          p.x+=q.x*radius;
        }else{
          float r=cycle.y+cycle.x*cycle.z;
          vec2 local=mat2(cos(r),sin(r),-sin(r),cos(r))*vec2(q.x*axis.x,q.y);
          float unit=max(.01,-a.z/zoom);
          p.xy+=local*clamp(radius,unit*.0025,unit*.04);
        }
        lengthHint=vec2(q.x,1.)*(-p.z);
        eye=vec3(p.xy*zoom,-p.z);
        gl_Position=projectionMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      varying vec4 tint;
      varying vec4 shape;
      varying vec2 uvLocal;
      varying vec3 eye;
      varying vec2 lengthHint;
      void main(){
        vec2 q=uvLocal;
        float kind=shape.x,t=shape.y,seed=shape.z;
        float heat=0.,alpha=1.,cover=.65;
        if(kind<1.5){
          float v=abs(q.y);
          float ridge=exp(-v*v*15.);
          float fall=exp(-v*v*5.);
          float s=lengthHint.x/max(.001,lengthHint.y)*.5+.5;
          if(kind<.5){
            float advance=clamp(t*1.65+.16,0.,1.);
            float front=(advance-s)*5.;
            float tail=1.-smoothstep(.26,.79,advance-s);
            float knot=exp(-front*front*2.5);
            float flash=smoothstep(-.27,.04,advance-s)*tail;
            heat=.33*ridge+.52*knot;
            alpha=(ridge*.97+fall*.32)*(.23+.94*flash+.83*knot);
            alpha*=smoothstep(.0,.083,s)*(1.-smoothstep(.928,1.,s));
          }else{
            heat=.79*ridge*s+.13;
            alpha=(ridge*1.17+fall*.34)*smoothstep(.0,.51,s)*(1.-smoothstep(.8,1.,s));
          }
        }else if(kind<2.5){
          float r=length(q);
          float a=atan(q.y,q.x+.000001)+seed;
          float rays=pow(abs(cos(3.*a+.45*sin(5.*a))),17.);
          float flare=exp(-min(abs(q.x)*24.,abs(q.y)*69.));
          heat=exp(-r*r*18.);
          alpha=heat*.83+exp(-r*3.)*(.37+1.19*rays)+flare*.27;
          alpha*=1.-smoothstep(.57,1.,r);
          cover=.34;
        }else if(kind<3.5){
          float r=length(q);
          float angle=atan(q.y,q.x+.000001);
          float edge=abs(r-.875);
          float pixel=max(fwidth(r),.00001);
          float strip=1.-smoothstep(.003,.016+pixel,edge);
          float sector=smoothstep(-.88,-.82,cos(8.*angle+seed+t*2.));
          float echo=1.-smoothstep(.003,.012+pixel,abs(r-.748));
          float ticks=smoothstep(.95,.985,cos(48.*angle+seed));
          float fall=exp(-max(.0,.875-r)*10.)*(1.-smoothstep(.878,.982,r));
          heat=.48*strip;
          alpha=clamp(strip*sector+.52*echo*ticks+.27*fall,0.,1.)*min(1.,.034/pixel+.24);
          cover=.72;
        }else if(kind<4.5){
          float x=abs(q.x);
          float y=abs(q.y);
          float frame=max(x+.39*max(y-.56,.0),y-.05);
          float d=abs(frame-.826);
          float pixel=max(fwidth(d),.006);
          float sides=smoothstep(.16,.39,y)*(1.-smoothstep(.75,.89,y));
          float fall=1.-smoothstep(.0,.24,d);
          float band=1.-smoothstep(.003,.018+pixel,d);
          float glint=exp(-abs(q.y+1.-t*2.55)*8.);
          float scan=smoothstep(.07,.24,fract(q.y*16.+t*.75));
          alpha=(.88*band+.29*fall*scan)*sides+glint*fall*.49;
          heat=.45*glint+.21*band;
        }else{
          float edge=max(abs(q.x),abs(q.y));
          float face=1.-smoothstep(.49,.84,edge);
          heat=.4+.38*step(.0,q.x+q.y);
          alpha=face+.54*(1.-smoothstep(.53,1.,edge));
        }
        float center=length(eye.xy)/max(.01,eye.z);
        alpha*=mix(.45,1.,smoothstep(.006,.048,center))*smoothstep(.15,.67,eye.z);
        alpha=clamp(alpha*tint.a,0.,1.);
        if(alpha<.004)discard;
        gl_FragColor=vec4(mix(tint.rgb,vec3(1.),clamp(heat,0.,1.)),alpha);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=alpha;
        gl_FragColor.a*=cover;
      }
    `
  })
}

function batch(group){
  const geo=new T.InstancedBufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  geo.setIndex([0,1,2,0,2,3])
  const data=new T.InstancedInterleavedBuffer(new Float32Array(capacity*stride),stride,1)
  data.setUsage(T.DynamicDrawUsage)
  for(const [i,key] of ['origin','axis','emission','cycle'].entries()){
    geo.setAttribute(key,new T.InterleavedBufferAttribute(data,4,i*4))
  }
  geo.instanceCount=0
  const mesh=new T.Mesh(geo,illumination())
  mesh.name='Light trails'
  mesh.visible=false
  mesh.frustumCulled=false
  mesh.renderOrder=6
  group.add(mesh)
  return {mesh,data}
}

function faceNormal(arena,p,dir,out){
  if(p.y<.003)return out.copy(up)
  if(!arena?.floor)return out.copy(dir).negate()
  if(Math.abs(p.x)>=arena.width-.0005||Math.abs(p.z)>=arena.depth-.0005)return null
  const k=arena.indexOf(p.x-dir.x*.0001,p.z-dir.z*.0001)
  const floor=arena.floor[k]
  if(dir.y<0&&Math.abs(p.y-(floor||arena.wall[k])*.01)<.002)return out.copy(up)
  if(dir.y>0&&floor&&Math.abs(p.y-arena.ceiling[k]*.01)<.002)return out.set(0,-1,0)
  const x=Math.abs(2*p.x-Math.round(2*p.x)),z=Math.abs(2*p.z-Math.round(2*p.z))
  if(x<=z&&x<.004&&dir.x)return out.set(-Math.sign(dir.x),0,0)
  if(z<.004&&dir.z)return out.set(0,0,-Math.sign(dir.z))
  return out.copy(dir).negate()
}

export function createImpact(){
  const group=new T.Group()
  group.name='PolyU Battleground / Impact'
  const {mesh,data}=batch(group),geo=mesh.geometry,buffer=data.array
  const slots=Array.from({length:capacity},()=>({
    p:new T.Vector3(),v:new T.Vector3(),kind:0,tint:ice,age:0,life:0,
    alpha:0,size:0,seed:0,gravity:0,spin:0
  }))
  let used=0,cursor=0,seed=31791
  const random=()=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
  function emit(kind,p,tint,size,alpha,life,age=0){
    const slot=used<capacity?slots[used++]:slots[cursor++%capacity]
    slot.p.copy(p)
    slot.v.set(0,0,0)
    slot.kind=kind
    slot.tint=tint
    slot.size=size
    slot.alpha=alpha
    slot.life=life
    slot.age=age
    slot.seed=random()*turn
    slot.gravity=0
    slot.spin=0
    return slot
  }

  const dir=new T.Vector3(),right=new T.Vector3(),vertical=new T.Vector3()
  const hit=new T.Vector3(),normal=new T.Vector3(),muzzle=new T.Vector3(),site=new T.Vector3()
  const from=new T.Vector3(),to=new T.Vector3()
  function radiate(point,n,tint,count,force,age,dust=false){
    right.crossVectors(n,Math.abs(n.y)>.8?across:up).normalize()
    vertical.crossVectors(n,right)
    for(let j=0;j<count;j++){
      const angle=turn*(j+random())/count
      const speed=(2.49+random()*5.3)*force
      const scatter=(.64+.48*random())*speed
      const bit=emit(spark,point,j%3?tint:straw,.013+.018*random(),dust?.55:1.13,.132+random()*.169,age+.006)
      bit.v.copy(n).multiplyScalar(speed*(.13+random()*.66))
      bit.v.addScaledVector(right,Math.sin(angle)*scatter).addScaledVector(vertical,Math.cos(angle)*scatter)
      bit.v.y+=.57
      bit.gravity=12.5+random()*6
    }
  }

  function shoot(game,e,frames,age){
    if(!valid(e.start)||!valid(e.point))return
    dir.subVectors(e.point,e.start)
    const distance=dir.length()
    if(distance<.025)return
    dir.multiplyScalar(1/distance)
    const actor=game.actors[e.id],observer=game.view
    const first=e.id===observer.id,received=e.target===observer.id
    const power=e.weapon==='marksman'?1.31:e.weapon==='pistol'?.84:e.weapon==='smg'?.87:1
    const traceColor=actor?.team?teams[1]:teams[0]
    const ads=first?clamp(observer.ads||0):0
    muzzle.copy(e.start)
    const actual=(!first||shoulder)&&frames?.muzzle?.(e.id>0?e.id-1:99,site)
    if(valid(actual)&&muzzle.distanceToSquared(actual)<5)muzzle.copy(actual)
    else if(first){
      const yaw=observer.yaw||0
      const advance=Math.min(distance*.52,.83)
      right.set(Math.cos(yaw),0,-Math.sin(yaw))
      vertical.crossVectors(right,dir).normalize()
      muzzle.addScaledVector(dir,advance)
      muzzle.addScaledVector(right,advance*.167*(1-.93*ads))
      muzzle.addScaledVector(vertical,-advance*.158*(1-.72*ads))
    }
    if(distance>.65){
      const opacity=(first?.86:received?.91:.83)*(1-ads*.69)
      const flight=emit(trace,muzzle,traceColor,.019*power,opacity,.053+.019*power,age)
      flight.v.copy(e.point)
    }
    const tagged=e.target>=0
    if(received||(!tagged&&!e.solid))return
    if(tagged)normal.copy(dir).negate()
    else if(observer.place&&game.arena?.floor){
      hit.copy(e.point).addScaledVector(dir,-.019)
      let best=.025
      normal.copy(dir).negate()
      for(let axis=0;axis<3;axis++){
        const sign=Math.sign(dir.getComponent(axis))
        if(!sign)continue
        site.set(0,0,0).setComponent(axis,sign)
        const span=spaceRay(game.arena,observer,hit,site,best)
        if(span<best){normal.copy(site).negate();best=span}
      }
    }
    else if(!faceNormal(game.arena,e.point,dir,normal))return
    hit.copy(e.point).addScaledVector(normal,tagged?.036:normal.y>.8?.041:.077)
    const hue=tagged?traceColor:hot
    const intensity=first?.89-.36*ads:.98
    emit(burst,hit,tagged?hue:straw,(tagged?.247:.188)*power,intensity,.122,age)
    radiate(hit,normal,hue,(tagged?9:7)+(power>1?3:0),power*(tagged?1.04:.95),age)
    if(!tagged)emit(wave,hit,hue,.174*power,.66,.157,age).v.copy(normal)
  }

  function outline(actor,hue,age,head,strong){
    const h=.934-.30*(actor.crouch||0)
    site.copy(actor.position)
    site.y+=h
    const light=emit(shield,site,hue,strong?.59:.523,strong?.92:head?.76:.54,strong?.245:.143,age)
    light.v.x=h
  }
  function shatter(game,e,age){
    const target=game.actors[e.target]
    if(!target||game.view.id===target.id)return
    const base=target.position,hue=teams[target.team?1:0]
    outline(target,hue,age,e.head,true)
    site.copy(base)
    const house=target.place&&building(game.arena,target.place)
    const floor=house?surfaceAt(house,site,target.inside):game.arena?.surface?.(site)??site.y
    site.y=floor+.042
    emit(wave,site,hue,1.14,.91,.47,age).v.copy(up)
    const delay=.71
    emit(wave,site,hue,.77,.53,.47,age-delay).v.copy(up)
    for(let j=0;j<24;j++){
      const late=j>=13
      const angle=random()*turn,radius=late?.08+random()*.42:.15+random()*.19
      const x=Math.sin(angle),z=Math.cos(angle)
      const y=late?floor+.05+random()*.15:base.y+.23+random()*(1.33-.57*(target.crouch||0))
      site.set(base.x+x*radius,y,base.z+z*radius)
      const life=late?.4+random()*.126:.293+random()*.367
      const wait=late?delay+random()*.075:random()*.069
      const bit=emit(shard,site,j%4?hue:ice,.019+random()*.043,.96,life,age-wait)
      const rise=late?.54+random()*1.74:.4+random()*1.65
      const speed=late?.19+random()*.47:.34+random()*1.3
      bit.v.set(x*speed,rise,z*speed)
      bit.gravity=late?1.1:3.75
      bit.spin=(random()-.5)*9
    }
  }
  function signal(game,e,age){
    if(game.view.inside)return
    const pulse=e.kind==='pulse',end=e.kind==='result',breaking=e.kind==='break'
    const node=game.arena?.goals?.[e.node??game.linked]
    if(!node||end&&e.reason!=='uploaded')return
    const hue=breaking?teams[0]:end?ice:pulse?hot:teams[1]
    const y=game.arena.elevation(node[0],node[1])
    site.set(node[0],y+.101,node[1])
    emit(wave,site,hue,pulse?2.74:3.46,pulse?.46:.92,pulse?.58:.79,age).v.copy(up)
    if(pulse)return
    emit(wave,site,hue,2.81,.59,.68,age-.14).v.copy(up)
    radiate(site,up,hue,14,1.49,age)
    for(let j=0;j<16;j++){
      const a=turn*j/16
      const x=node[0]+2.19*Math.cos(a),z=node[1]+2.19*Math.sin(a)
      site.set(x,(game.arena.elevation(x,z)||y)+.105,z)
      const bit=emit(shard,site,hue,.035,.93,.54,age-.081*random())
      bit.v.set(0,1.2+random()*1.83,0)
      bit.spin=.7
    }
  }
  function consume(game,e,frames){
    const source=game.actors[e.id],target=game.actors[e.target]
    if(source&&!sameSpace(source,game.view)||target&&!sameSpace(target,game.view))return
    if(game.mode==='royale'&&e.id!==game.view.id&&e.target!==game.view.id){
      const p=game.view.position,q=game.actors[e.id]?.position
      if(q&&p.distanceToSquared(q)>10000){
        const end=e.point||game.actors[e.target]?.position
        if(!end||p.distanceToSquared(end)>10000)return
      }
    }
    const age=Math.min(.024,Math.max(0,(game.time-e.t)||0))
    switch(e.kind){
      case 'prepare':case 'start':reset();break
      case 'shot':shoot(game,e,frames,age);break
      case 'hit':{
        const target=game.actors[e.target]
        if(target?.alive&&target!==game.view)outline(target,teams[target.team?1:0],age,e.head,false)
        break
      }
      case 'kill':shatter(game,e,age);break
      case 'land':case 'spawn':{
        const actor=game.actors[e.id]
        if(!actor?.alive||actor===game.view||actor.inactive||actor.active===false)break
        site.copy(actor.position)
        site.y+=.035
        const land=e.kind==='land'
        emit(wave,site,teams[actor.team?1:0],land?.53:.81,land?.38:.59,land?.24:.42,age).v.copy(up)
        if(land)radiate(site,up,ice,4,.43,age,true)
        break
      }
      case 'link':case 'break':case 'pulse':case 'result':signal(game,e,age);break
    }
  }

  function reset(){
    used=cursor=0
    seed=31791
    mesh.visible=false
    geo.instanceCount=0
  }
  const range={start:0,count:0}
  let shoulder=false,room=0
  function update(game,events,dt,frames,third=false){
    shoulder=third
    const next=game.view.inside?game.view.place:0
    if(next!==room){room=next;reset()}
    const elapsed=Math.max(0,dt||0)
    for(let i=used-1;i>=0;i--){
      const e=slots[i]
      e.age+=elapsed
      if(e.age>=e.life){
        slots[i]=slots[--used]
        slots[used]=e
      }
    }
    for(const event of events)consume(game,event,frames)
    let n=0
    for(let j=0;j<used;j++){
      const e=slots[j],age=e.age
      if(age<0)continue
      const t=age/e.life,left=1-t,kind=e.kind
      let alpha=e.alpha,size=e.size
      from.copy(e.p)
      to.copy(e.v)
      if(kind===spark||kind===shard){
        from.addScaledVector(e.v,age)
        from.y-=.5*e.gravity*age*age
        if(kind===spark){
          const lag=Math.max(0,age-.037*left-.0135)
          to.copy(from)
          from.copy(e.p).addScaledVector(e.v,lag)
          from.y-=.5*e.gravity*lag*lag
          alpha*=left*(1+.72*t)
          size*=1-.37*t
        }else{
          to.set(.46+.31*Math.sin(e.seed),0,0)
          size*=1-.6*t*t
          alpha*=1-t*t
        }
      }else if(kind===wave){
        size*=1-.9*left*left
        alpha*=1-t*t
      }else if(kind===shield){
        size*=1+.19*t
        alpha*=left*left
      }else if(kind===burst){
        size*=.64+.54*t
        alpha*=left*left
      }else alpha*=1-t*t
      const i=stride*n++
      from.toArray(buffer,i)
      buffer[i+3]=size
      to.toArray(buffer,i+4)
      buffer[i+7]=kind
      e.tint.toArray(buffer,i+8)
      buffer[i+11]=alpha
      buffer[i+12]=t
      buffer[i+13]=e.seed
      buffer[i+14]=e.spin
    }
    geo.instanceCount=n
    mesh.visible=n>0
    if(!n)return
    range.count=n*stride
    data.clearUpdateRanges()
    data.updateRanges.push(range)
    data.needsUpdate=true
  }
  function warm(fn){
    const shown=group.visible,prior=mesh.visible,count=geo.instanceCount
    group.visible=mesh.visible=true
    geo.instanceCount=Math.max(count,1)
    try{return fn()}finally{
      group.visible=shown
      mesh.visible=prior
      geo.instanceCount=count
    }
  }
  return {group,update,reset,warm}
}
