import * as T from 'three'
import {airPosture} from './airlift.js'
import {makeHead,makeBun,makeHaircut,haircutId,shieldLine} from './suit-head.js'
import {makeAnimal,animalNames} from './animal-head.js'
import {AnimalMotion,bindExpression} from './animal-motion.js'
import {makeAnimalHat,hatMounts} from './animal-gear.js'
import {wildlife,bodyWidth} from './animal-outfit.js'
import {makePaw} from './animal-sleeves.js'
import {makeBody,makePack} from './suit-body.js'
import {makePelvis,makeUpper,makeForearm,makeThigh,makeShin,makeBoot,makeGlove} from './suit-limbs.js'
import {suitMaterial,suitEffects,suitVisor} from './suit-material.js'
import {portraitMaterial} from './portrait-material.js'

const pi=Math.PI,rad=pi/180
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h))
const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const coat=(rgb,metal=.23,rough=.4,team=0,light=0)=>[...new T.Color(rgb).toArray(),team,light,metal,rough]
const rubber=coat(0x101820,.08,.82),joint=coat(0x212b36,.38,.48),graphite=coat(0x384751,.31,.39)
const titanium=coat(0x839199,.49,.31),alloy=coat(0xbac5c9,.48,.33)
const paint=coat(0xf3f4f5,.17,.36,1,.13),trim=coat(0x9ba7ac,.24,.36,1,.06)
const lens=coat(0xfbffff,.08,.2,1,1.23)
const glass=coat(0x101c29,.26,.22),brass=coat(0xe7ab6c,.44,.31)

function part(build){
  const p=[],n=[],rgb=[],surface=[],edge=[],travel=[],ids=[],solids=[]
  const scratch=new T.Vector3(),normal=new T.Vector3(),ab=new T.Vector3()
  function face(color,points,tint=1){
    const first=p.length/3
    normal.subVectors(points[1],points[0]).cross(scratch.subVectors(points[2],points[0])).normalize()
    if(normal.lengthSq()<.5)throw Error('Invalid frame surface')
    for(let i=0;i<points.length;i++){
      const v=points[i]
      p.push(v.x*.001,v.y*.001,v.z*.001)
      travel.push(0,0,0)
      n.push(normal.x,normal.y,normal.z)
      if(points.length===4){
        for(let k=0;k<4;k++){
          const a=points[k],b=points[(k+1)%4]
          ab.subVectors(b,a).normalize()
          edge.push(scratch.subVectors(v,a).cross(ab).length())
        }
      }else edge.push(100,100,100,100)
      rgb.push(color[0]*tint,color[1]*tint,color[2]*tint)
      surface.push(color[3],color[4],color[5],color[6])
      if(i>1)ids.push(first,first+i-1,first+i)
    }
  }
  function join(c,rings){
    const bounds=new T.Box3()
    for(const row of rings)for(const pt of row)bounds.expandByPoint(pt)
    const {x,y,z}=bounds.getSize(scratch)
    const radius=.32*Math.sqrt(x*y+x*z+y*z)
    const center=bounds.getCenter(new T.Vector3())
    const from=p.length
    face(c,rings[0],.78)
    for(let j=1;j<rings.length;j++){
      const a=rings[j-1],b=rings[j],count=a.length
      for(let i=0;i<count;i++){
        const k=(i+1)%count
        face(c,[a[i],b[i],b[k],a[k]],j===1&&rings.length>2?.85:1)
      }
    }
    face(c,rings.at(-1).reverse())
    if(radius>11)solids.push({center,radius,from,to:p.length})
  }
  function loft(c,x,z,layers,corner=.205){
    join(c,layers.map(([y,w,d,dz=0,dx=0])=>{
      const u=w/2,v=d/2,k=corner*Math.min(w,d)
      return [[k-u,-v],[u-k,-v],[u,k-v],[u,v-k],[u-k,v],[k-u,v],[-u,v-k],[-u,k-v]].map(
        ([a,b])=>new T.Vector3(x+a+dx,y,z+b+dz))
    }))
  }
  function shell(c,x,y,z,w,h,d,b=6){
    loft(c,x,z,[[y-h/2,w-2*b,d-2*b],[y-h/2+b,w,d],[y+h/2-b,w,d],[y+h/2,w-2*b,d-2*b]])
  }
  function box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const rot=new T.Euler(rx*rad,ry*rad,rz*rad,'YXZ'),center=new T.Vector3(x,y,z)
    join(c,[-1,1].map(s=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(
      ([u,v])=>new T.Vector3(u*w/2,s*h/2,v*d/2).applyEuler(rot).add(center))))
  }
  function pin(c,x,y,z,r,h,axis='x',count=10){
    const center=new T.Vector3(x,y,z)
    join(c,[-1,1].map(s=>Array.from({length:count},(_,i)=>{
      const a=(i+.5)*2*pi/count,u=r*Math.cos(a),v=r*Math.sin(a),t=s*h/2
      return (axis==='x'?new T.Vector3(t,-u,v):axis==='y'?new T.Vector3(u,t,v):new T.Vector3(u,-v,t)).add(center)
    })))
  }
  function slide(y,z,draw){
    const from=travel.length
    draw()
    for(let i=from;i<travel.length;i+=3){
      travel[i]=y
      travel[i+1]=z
      travel[i+2]=1
    }
  }
  build({box,loft,shell,pin,slide})
  for(let i=0;i<p.length;i+=3){
    let ambient=0
    for(const {center,radius,from,to} of solids){
      if(i>=from&&i<to)continue
      const dx=center.x-p[i]*1000,dy=center.y-p[i+1]*1000,dz=center.z-p[i+2]*1000
      const facing=dx*n[i]+dy*n[i+1]+dz*n[i+2]
      if(facing<=0)continue
      const d2=dx*dx+dy*dy+dz*dz
      if(d2>16*radius*radius)continue
      ambient+=facing/Math.sqrt(d2)*Math.min(.85,radius*radius/d2)
    }
    const strength=.43+.57/(1+ambient*1.24)
    for(let j=i;j<i+3;j++)rgb[j]*=strength
  }
  const geo=new T.BufferGeometry()
  for(const [key,values,size] of [['position',p,3],['normal',n,3],['color',rgb,3],['coating',surface,4],['margins',edge,4],['travel',travel,3]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(values,size))
  }
  geo.setAttribute('textile',new T.BufferAttribute(new Float32Array(p.length/3*4),4))
  geo.setIndex(ids)
  geo.computeBoundingSphere()
  return geo
}

const weapons={
  rifle:{muzzle:.86,grip:.251,support:.487},
  smg:{muzzle:.688,grip:.226,support:.445},
  marksman:{muzzle:1.06,grip:.27,support:.495},
  pistol:{muzzle:.572,grip:.352,support:.393}
}
function weapon(type,{box,shell,pin,slide}){
  const spec=weapons[type],length=spec.muzzle*1000,g=spec.grip*1000,f=spec.support*1000
  const pistol=type==='pistol',long=type==='marksman',compact=type==='smg'
  const front=pistol?length-51:compact?length-112:long?length-270:length-171
  const back=pistol?g-43:g-71
  const core=pistol?front:g+139
  const w=pistol?64:89
  if(!pistol){
    shell(rubber,0,-20,11,87,172,54,7)
    box(graphite,0,-20,-back/2,60,71,back)
    box(titanium,0,11,-back/2,71,28,back)
    box(trim,0,32,-72,76,21,139)
    box(joint,0,-68,-75,41,27,151,14)
    for(let i=0;i<4;i++)box(rubber,0,-19,-33-i*26,63,26,12)
  }
  shell(graphite,0,-9,-(back+core)/2,w,pistol?91:139,core-back,8)
  shell(joint,0,23,-(back+core)/2,w+8,pistol?60:69,core-back+9,8)
  shell(alloy,0,18,-(back+core)/2,w+12,39,core-back-4,5)
  for(const s of [-1,1]){
    box(glass,s*(w*.5+7),16,-g-43,4,19,83)
    box(lens,s*(w*.5+10),16,-g-18,3,7,23)
    box(trim,s*(w*.5+10),16,-g-56,3,6,37)
    box(brass,s*(w*.5+10),16,-g-78,3,9,5)
    box(titanium,s*(w*.5+4),45,-g-15,4,6,81)
    pin(titanium,s*(w*.5+2),-25,-g-76,10,8,'x',8)
    pin(rubber,s*(w*.5+7),-25,-g-76,5,3,'x',6)
  }
  box(rubber,0,-115,-g+9,51,152,63,10)
  box(joint,0,-96,-g-50,24,12,72)
  box(joint,0,-72,-g-85,26,59,13)
  if(pistol){
    slide(0,0,()=>{
      box(graphite,0,-167,-g+13,46,78,56)
      box(paint,0,-203,-g+13,52,12,59)
    })
  }else{
    slide(0,0,()=>{
      box(rubber,0,-134,-g-118,54,161,80,-6)
      box(graphite,0,-129,-g-118,63,116,89,-6)
      box(trim,0,-209,-g-126,66,21,93,-6)
      for(let i=0;i<3;i++)box(joint,0,-122,-g-94-i*24,66,74,12,-6)
    })
    shell(joint,0,-4,-(core+front)/2,79,106,front-core+11,7)
    shell(graphite,0,10,-(core+front)/2,86,69,front-core-15,7)
    for(let i=0;i<(compact?5:long?12:9);i++)box(rubber,0,13,-front+27+i*26,89,24,15,17)
    box(trim,0,-34,-front+44,84,15,78)
    box(rubber,0,-63,-f,55,31,137)
    pin(titanium,0,0,-(front+length)*.5,19,length-front,'z')
    pin(joint,0,0,-front-28,33,54,'z')
    pin(paint,0,0,-front-48,34,12,'z')
    if(long)pin(graphite,0,0,-length+121,29,91,'z')
  }
  pin(joint,0,0,-length+35,pistol?29:35,68,'z',12)
  pin(titanium,0,0,-length+4,pistol?31:37,11,'z',12)
  pin(rubber,0,0,-length-2,24,4,'z',12)
  pin(brass,0,0,-length-5,15,3,'z',12)
  pin(joint,0,0,-length-7,10,3,'z',10)
  if(!pistol)for(let i=0;i<3;i++)box(rubber,0,0,-length+21+13*i,69,19,7)
  const sightZ=-g-47
  box(rubber,0,59,sightZ,54,17,113)
  if(long){
    pin(rubber,0,104,sightZ,36,254,'z',12)
    for(const s of [-1,1]){
      pin(titanium,0,104,sightZ+111*s,45,31,'z',12)
      pin(glass,0,104,sightZ+129*s,40,8,'z',12)
      pin(trim,0,104,sightZ+134*s,27,4,'z',12)
      box(graphite,0,85,sightZ+53*s,77,60,18)
      box(lens,s*14,124,sightZ+136*s,8,4,4)
    }
    pin(joint,0,141,sightZ,22,27,'y')
    pin(titanium,0,104,sightZ,17,94)
  }else{
    const top=pistol?104:124
    for(const s of [-1,1])box(joint,s*29,(top+62)/2,sightZ,11,top-62,47)
    box(graphite,0,top,sightZ,67,12,47)
    for(const s of [-1,1])box(lens,s*29,top-13,sightZ+24,5,13,3)
    box(trim,0,top+6,sightZ,49,3,21)
    box(lens,0,top-14,sightZ-20,9,10,5)
    box(paint,0,71,sightZ+16,36,8,13)
  }
  if(!pistol){
    const rail=(front+core)/2
    box(joint,0,54,-rail,52,17,front-core-6)
    for(let i=0;i<6;i++)box(graphite,0,66,-rail-65+i*20,58,8,12)
    box(titanium,0,75,-front+29,22,52,12)
  }
  shell(joint,38,-120,-g+5,76,110,100,11)
  box(titanium,78,-118,-g+5,9,65,53)
  for(let i=0;i<3;i++)box(graphite,7,-154+i*24,-g-34,63,21,42,0,14)
  box(rubber,31,-73,-g-34,28,25,83,6)
  slide(-.069,spec.support-spec.grip-(pistol?-.013:.118),()=>{
    shell(graphite,-44,pistol?-124:-69,-f,77,pistol?109:86,103,11)
    box(titanium,-81,pistol?-124:-69,-f,9,53,60)
    for(let i=0;i<4;i++)box(joint,2,pistol?-152:-91,-f-34+i*23,75,37,20)
    box(paint,-55,pistol?-115:-58,-f+50,32,33,12)
  })
}

function glow(){
  const geo=new T.BufferGeometry()
  const p=[],uv=[],indices=[]
  for(let i=0;i<3;i++){
    const first=i*4
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      const u=b-.5,v=-a
      if(i===0)p.push(a-.5,u,1)
      else if(i===1)p.push(u*.44,0,v)
      else p.push(0,u*.44,v)
      uv.push(a,b)
    }
    indices.push(first,first+1,first+2,first,first+2,first+3)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,forceSinglePass:true,
    vertexShader:`
      attribute vec4 pulse;
      varying vec3 uvw;
      varying float power;
      void main(){
        power=pulse.x;
        bool halo=position.z>.5;
        uvw=vec3(uv,halo?1.:0.);
        vec4 p=halo?modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.):modelViewMatrix*instanceMatrix*vec4(position,1.);
        if(halo)p.xy+=position.xy*length(instanceMatrix[0].xyz)*1.23;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 uvw;
      varying float power;
      void main(){
        vec2 q=abs(uvw.xy*2.-1.);
        float l=length(q);
        float a=uvw.z>.5?max(0.,1.-l):max(0.,1.-length(vec2(uvw.x,q.y)));
        float streak=uvw.z>.5?exp(-min(q.x,q.y)*55.)*a:exp(-q.y*14.)*a;
        float heat=power*(pow(a,3.)*1.72+streak*.69);
        gl_FragColor=vec4(mix(vec3(1.,.38,.072),vec3(1.,.96,.75),clamp(heat,0.,1.)),heat);
        #include <colorspace_fragment>
      }`
  })
  return [geo,material]
}

function contact(){
  return [new T.PlaneGeometry(1,1).rotateX(-pi/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec4 pulse;
      varying vec2 delta;
      varying float strength;
      void main(){
        strength=pulse.x;
        delta=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 delta;
      varying float strength;
      void main(){
        float a=max(0.,1.-dot(delta,delta));
        gl_FragColor=vec4(.007,.012,.021,a*a*strength);
        #include <colorspace_fragment>
      }`
  })]
}

const templates=new Map()
function sourceFor(name,build){
  let source=templates.get(name)
  if(!source){source=build();templates.set(name,source)}
  return source
}
function shellFor(name,build){
  const source=sourceFor(name,build)
  const geometry=new T.BufferGeometry()
  geometry.boundingSphere=source.boundingSphere.clone()
  geometry.setIndex(source.index)
  for(const [key,attribute] of Object.entries(source.attributes))geometry.setAttribute(key,attribute)
  return geometry
}

function distantWeapon({box}){
  box(graphite,0,0,-279,79,107,581)
  box(joint,0,-89,-249,68,139,131,7)
  box(rubber,0,3,-679,42,40,292)
  box(steelTip,0,77,-311,65,61,173)
  box(trim,0,19,-482,84,34,126)
  box(lens,0,16,-317,84,17,97)
  box(titanium,0,3,-804,57,53,35)
  for(const s of [-1,1])box(rubber,s*56,-94,-376+s*114,76,103,115)
}
const steelTip=coat(0x455964,.49,.36)

function operatorSuits(register,portrait){
  function costume(quality){
    function piece(name,build,many=1,id=0,mat){
      const key=(quality===1?'Close ':quality===-1?'Distant ':'')+name+(id?' '+id:'')
      return register(key,()=>build(quality,id),mat,many)
    }
    function collection(name,build,many=1,shared=false){
      if(shared)return new Array(8).fill(piece(name,build,many))
      return Array.from({length:8},(_,id)=>piece(name,build,many,id))
    }
    return {
      heads:collection('Helmet',makeHead),
      haircuts:collection('Wind hair',makeHaircut),
      pets:animalNames.map((name,id)=>piece('Animal '+name,()=>makeAnimal(quality,id),1,0,portrait)),
      wild:wildlife(quality,piece),
      hats:collection('Animal hat',makeAnimalHat),
      bodies:collection('Chest',makeBody),
      packs:collection('Backpack',makePack,1,quality<0),
      hips:piece('Pelvis',makePelvis),
      sleeves:collection('Upper arms',makeUpper,2,quality<1),
      lower:piece('Forearms',makeForearm,2),
      legs:collection('Thighs',makeThigh,2,quality<0),
      shins:collection('Shins',makeShin,2,quality<0),
      boots:piece('Boots',makeBoot,2)
    }
  }
  return {medium:costume(0),detailed:costume(1),distant:costume(-1)}
}

function operatorParts(register){
  const bun=register('Tied hair',makeBun)
  const gloves=[-1,1].map(s=>register('Glove '+s,()=>makeGlove(s)))
  const pawSet=(name,style)=>[-1,1].map(s=>register(name+s,()=>makePaw(s,style)))
  const paws=pawSet('Paw ',''),bare=pawSet('Bare paw ','bare')
  const guns={}
  for(const name of Object.keys(weapons))guns[name]=register(name,()=>part(b=>weapon(name,b)))
  const farGun=register('Distant carbine',()=>part(distantWeapon))
  return {bun,gloves,paws,bare,guns,farGun}
}

let preparation
const defer=()=>new Promise(resolve=>setTimeout(resolve,0))
export function preheatFrames(yieldFrame=defer,budgetMs=5){
  if(preparation)return preparation
  const pending=[]
  function enqueue(key,build){
    if(!templates.has(key))pending.push({key,build})
  }
  operatorSuits(enqueue)
  operatorParts(enqueue)
  async function run(){
    let deadline=performance.now()+budgetMs
    for(let i=0;i<pending.length;i++){
      const {key,build}=pending[i]
      if(templates.has(key))continue
      sourceFor(key,build)
      if(performance.now()>=deadline&&i+1<pending.length){
        await yieldFrame()
        deadline=performance.now()+budgetMs
      }
    }
  }
  preparation=Promise.resolve().then(run).catch(error=>{preparation=null;throw error})
  return preparation
}

export function createFrames(count){
  const {material,clock,advance}=suitMaterial()
  const portrait=portraitMaterial(clock)
  const group=new T.Group()
  group.name='PolyU Battleground / Operators'
  const batches=[]
  function batch(name,geometry,mat=material,multiple=1){
    const capacity=Math.max(1,count*multiple)
    const pulse=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    geometry.setAttribute('pulse',pulse.setUsage(T.DynamicDrawUsage))
    const outfit=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    geometry.setAttribute('outfit',outfit.setUsage(T.DynamicDrawUsage))
    const mesh=new T.InstancedMesh(geometry,mat,capacity)
    mesh.name=name
    mesh.matrixAutoUpdate=false
    mesh.userData={
      matrixRange:{start:0,count:0},styleRange:{start:0,count:0},
      outfitChanged:false,pulseChanged:false,
      expression:mat===portrait?bindExpression(geometry,capacity):null
    }
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.receiveShadow=mat===material||mat===portrait
    mesh.count=0
    mesh.visible=false
    batches.push(mesh)
    group.add(mesh)
    return mesh
  }
  function register(key,build,mat,multiple){
    return batch(key,shellFor(key,build),mat,multiple)
  }
  const {medium,detailed,distant}=operatorSuits(register,portrait)
  const visor=batch('Face shield',...suitVisor(shieldLine))
  visor.renderOrder=2
  const {bun,gloves,paws,bare,guns,farGun}=operatorParts(register)
  const aura=batch('Suit particles',...suitEffects(clock))
  aura.renderOrder=3
  const flare=batch('Muzzle flash',...glow())
  const shade=batch('Contact',...contact(),3)
  flare.renderOrder=4
  shade.renderOrder=-1

  const root=new T.Matrix4(),world=new T.Matrix4(),local=new T.Matrix4(),gun=new T.Matrix4()
  const turnPart=new T.Matrix4()
  const waist=new T.Matrix4(),spine=new T.Matrix4(),angle=new T.Euler(0,0,0,'YXZ')
  const start=new T.Vector3(),end=new T.Vector3(),center=new T.Vector3(),scale=new T.Vector3()
  const axis=new T.Vector3(),pole=new T.Vector3(),middle=new T.Vector3()
  const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3()
  const gait=Float64Array.from({length:count},(_,i)=>(i*.382)%1)
  const motion=new Float32Array(count),heading=new Float32Array(count)
  const gestures=Array.from({length:count},()=>new AnimalMotion())
  const tips=Array.from({length:count},()=>new T.Vector3())
  const active=new Uint8Array(count)
  function muzzle(index,out=new T.Vector3()){
    return active[index]?out.copy(tips[index]):null
  }
  const levels=new Int8Array(count),air={},grip=new T.Vector3()
  let team,flash,dissolve,reload,dye,fx,face,seed,width

  function writeStyle(attr,i,a,b,c,d){
    const data=attr.array,k=i*4
    if(data[k]===a&&data[k+1]===b&&data[k+2]===c&&data[k+3]===d)return false
    attr.setXYZW(i,a,b,c,d)
    return true
  }
  function put(mesh,m,signal=team,motion=reload){
    const i=mesh.count++
    mesh.setMatrixAt(i,world.multiplyMatrices(root,m))
    const {outfit,pulse}=mesh.geometry.attributes
    if(writeStyle(outfit,i,dye,fx,face,Math.fround(seed)))mesh.userData.outfitChanged=true
    if(writeStyle(pulse,i,Math.fround(signal),Math.fround(flash),Math.fround(dissolve),Math.fround(motion)))mesh.userData.pulseChanged=true
  }
  function place(m,point,pitch,yaw,roll){
    angle.set(pitch,yaw,roll)
    return m.makeRotationFromEuler(angle).setPosition(point)
  }
  function wrist(mesh,limit){
    x.set(0,-1,0).transformDirection(local)
    y.subVectors(end,middle).normalize()
    const cosine=clamp(x.dot(y),-1,1)
    if(cosine<Math.cos(limit)){
      z.crossVectors(x,y)
      if(z.lengthSq()<.000001)z.set(1,0,0).transformDirection(local)
      local.premultiply(turnPart.makeRotationAxis(z.normalize(),Math.acos(cosine)-limit)).setPosition(end)
    }
    put(mesh,local.scale(scale.setScalar(.58+.42*width)))
  }
  function segment(mesh,a,b,length,ca,sa,swivel=0){
    y.subVectors(a,b)
    const extent=y.length()
    y.multiplyScalar(1/extent)
    z.set(ca,0,-sa).cross(y)
    if(z.lengthSq()<.001)z.set(0,0,1).cross(y)
    z.normalize()
    x.crossVectors(y,z)
    y.multiplyScalar(extent/length)
    if(width!==1){x.multiplyScalar(width);z.multiplyScalar(width)}
    local.makeBasis(x,y,z).setPosition(a)
    if(swivel)local.multiply(turnPart.makeRotationY(swivel))
    put(mesh,local)
  }
  function jointPair(first,last,a,b,l1,l2,px,py,pz,ca=1,sa=0,swivel=0,knee=0){
    axis.subVectors(b,a)
    const dist=axis.length()
    axis.multiplyScalar(1/dist)
    const along=(dist*dist+l1*l1-l2*l2)/(2*dist)
    const height=Math.sqrt(Math.max(0,l1*l1-along*along))
    pole.set(px,py,pz)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    middle.copy(a).addScaledVector(axis,along)
    if(knee&&height>.0001&&middle.y+pole.y*height<knee){
      x.set(0,1,0).addScaledVector(axis,-axis.y)
      const up=x.length()
      if(up>.0001){
        x.multiplyScalar(1/up)
        z.crossVectors(axis,x)
        const t=clamp((knee-middle.y)/(height*up),-1,1)
        const side=pole.dot(z)<0?-1:1
        pole.copy(x).multiplyScalar(t).addScaledVector(z,side*Math.sqrt(1-t*t))
      }
    }
    middle.addScaledVector(pole,height)
    segment(first,a,middle,l1,ca,sa,swivel)
    segment(last,middle,b,l2,ca,sa)
  }
  function shadow(u,v,w,d,strength){
    local.makeScale(w,1,d).setPosition(u,.027,v)
    put(shade,local,strength*(1-dissolve))
  }
  function update(actors,time=0,dt=0,wardrobe,eye,observer){
    advance(time)
    active.fill(0)
    for(const mesh of batches)mesh.count=0
    for(let i=0;i<count;i++){
      const actor=actors[i]
      if(!actor){
        motion[i]=heading[i]=0
        continue
      }
      const death=actor.alive?0:actor.death??10
      if(death>1.23){
        motion[i]=heading[i]=0
        gestures[i].id=-1
        continue
      }
      const preview=actor.preview===true
      const flight=actor.drop&&airPosture(actor,time,air)
      const style=wardrobe?.[i]
      const headId=style?.head&7,bodyId=style?.body&7,packId=style?.pack&7,pantsId=style?.pants&7
      face=style?.face|0;dye=style?.dye&15;fx=style?.fx&7
      if(face<0||face>=8+animalNames.length)face=0
      const animal=face>=8
      seed=preview&&animal?.17:((actor.id??i)*.61803399+face*.067)%1
      const species=face-8
      width=animal?bodyWidth[species]:(face>=4?.867:.931)*(1-.009*(face%4))
      let level=0,detail=1
      if(preview)level=1
      else if(eye){
        const dx=actor.position.x-eye.x,dy=actor.position.y-eye.y,dz=actor.position.z-eye.z,range=dx*dx+dy*dy+dz*dz
        level=range<(levels[i]===1?225:144)?1:range>(levels[i]===-1?1024:1444)?-1:0
        if(flight&&(observer?actor!==observer:actor.id!==0))level=range<324?0:-1
        if(animal&&level===0)detail=1-ease(576,1024,range)
      }
      levels[i]=level
      const suit=level===1?detailed:level===-1?distant:medium
      const {heads,haircuts,pets,hats,wild}=suit
      const coat=animal?wild.outer[species][bodyId]:null
      const suitLegs=animal?wild.inner[species][pantsId]:null
      const shins=animal?suitLegs.shin:suit.shins[pantsId]
      const upper=animal?coat.upper:suit.sleeves[bodyId]
      const lower=animal?coat.lower:suit.lower
      const head=heads[headId],torso=animal?coat.jacket:suit.bodies[bodyId]
      const pack=animal?(packId||species===2||species===6?wild.packs[packId]:null):suit.packs[packId]
      const hips=animal?suitLegs.belt:suit.hips
      const thighs=animal?suitLegs.thigh:suit.legs[pantsId]
      const boots=animal?suitLegs.shoe:suit.boots
      const arms=animal?(species===3||species===11?bare:paws):gloves
      team=actor.team?1:0
      reload=clamp(actor.reload??0)
      const hit=1-ease(.015,.186,actor.hit??10),fire=actor.fire??10
      const recoil=(1-ease(.008,.15,fire))*(actor.alive?1:0)
      flash=hit*.96
      dissolve=ease(.83,1.23,death)
      const dip=ease(.02,.47,death),fall=ease(.13,.67,death),rest=ease(.33,.69,death)
      const standing=1-fall
      const speed=flight?0:clamp(actor.speed??0,0,9),yaw=actor.yaw??0,pitch=clamp(actor.pitch??0,-1,1)
      const running=ease(2.5,6.3,speed)
      const frequency=1.03+.218*speed
      const step=clamp(dt,0,.1)
      motion[i]+=(ease(.03,1.3,speed)-motion[i])*(1-Math.exp(-18*step))
      const walk=flight?0:motion[i]*(1-dip)
      const vx=actor.moveX??0,vz=actor.moveZ??0,len=Math.hypot(vx,vz)
      const forward=len>.01?(Math.sin(yaw)*vx+Math.cos(yaw)*vz)/len:-1
      const lateral=len>.01?(Math.cos(yaw)*vx-Math.sin(yaw)*vz)/len:0
      const dir=Math.atan2(-lateral,-forward)
      const turn=Math.abs(dir)>pi*.5+.18*Math.sign(heading[i]*dir)?dir-Math.sign(dir)*pi:dir
      heading[i]+=(clamp(turn,-1.19,1.19)*walk-heading[i])*(1-Math.exp(-14*step))
      const facing=heading[i]*standing,ca=Math.cos(facing),sa=Math.sin(facing)
      gait[i]=(gait[i]+frequency*step*walk)%1
      const wave=Math.cos(2*pi*gait[i]),bounce=Math.sin(4*pi*gait[i])
      const breath=Math.sin(time*2.9+i*2.153)*(1-walk)*standing
      const side=(i%2?1:-1)
      const sway=wave*walk*.03+side*.066*fall
      const crouch=clamp(actor.crouch??0)
      const crouching=crouch*(1-dip)
      const h=flight?flight.hip:.852+breath*.004-(.031+.048*running+.017*bounce)*walk-.014*hit*standing-.399*dip-.199*rest-crouch*(.598-.399*dip-.199*rest)
      const roll=flight?flight.bank:preview?0:(.03*wave*walk-.105*lateral*walk+.062*hit*side)*standing
      const high=ease(.08,.92,pitch)*standing
      const twist=flight?0:preview?0:(-.235+.113*wave*walk+.051*recoil-.089*hit*side-.135*high)*standing
      const lean=flight?flight.lean:preview?0:(-.076-.104*walk+pitch*.096+.121*hit-.205*(dip-rest))*standing+1.582*fall
      const gesture=gestures[i]
      if(animal)gesture.update(actor,species,seed,time,step,walk,wave,bounce,standing,recoil,hit,level>=0&&detail>0)
      else gesture.id=-1
      root.makeRotationY(yaw).setPosition(actor.position)
      center.set(sway,h,.07*fall+.087*crouching)
      const spineY=center.y
      if(animal)center.y-=.108*(1-crouching)*standing-.061*crouching*walk
      place(waist,center,flight?lean*.82:fall*.72,facing+.097*wave*walk,preview?0:.015*wave*walk)
      put(hips,local.copy(waist).scale(scale.set((.161+.839*width)*(animal?1.055:1),1,animal?1.039*width:width)))
      if(animal&&wild.tails[species]){
        const kick=gesture.lift-(species===7?.932:.861)*crouching-.86*fall
        turnPart.makeRotationFromEuler(angle.set(kick,gesture.wag,0))
        turnPart.elements[12]=-turnPart.elements[8]*.129*width
        local.copy(waist).multiply(turnPart)
        put(wild.tails[species],local.scale(scale.set(1,1-.11*crouching,width)))
      }
      center.y=spineY
      place(spine,center,lean,twist,roll)
      center.set(0,(animal?-.108:.343)+.026*walk,0).applyMatrix4(spine)
      place(local,center,lean,twist,roll)
      local.scale(scale.set(animal?1.061*width:width,1,animal?1.041*width:width))
      put(torso,local)
      if(pack)put(pack,local)
      if(animal)put(coat.scarf,local)
      if(fx&&level>=0&&actor.alive){
        if(animal)local.setPosition(center.set(0,.305+.026*walk,0).applyMatrix4(spine))
        put(aura,local,Number(preview))
      }
      center.set(0,(animal?.678:.772)+.04*walk,-.008+.061*walk+(.012*pitch+.051*Math.max(0,-pitch))*standing).applyMatrix4(spine)
      if(preview)place(local,center,0,0,0)
      else place(local,center,flight?lean*.69+pitch*.13:clamp(pitch*.81-.013+hit*.19,-.52,.58)*standing+fall*1.51,
        .019*breath-.045*walk*wave+side*.22*fall,roll*.42)
      const skull=.57+.518*width
      local.scale(animal?scale.setScalar(1.21):scale.set(skull,1.017,skull))
      if(animal){
        const pet=pets[species]
        if(level>=0)gesture.write(pet.userData.expression,pet.count,detail)
        put(pet,local,team,headId)
        if(headId)put(hats[headId],local.multiply(hatMounts[species]))
      }else{
        put(head,local)
        if(headId===0)put(haircuts[haircutId(face)],local)
        if(level>=0&&headId===3)put(visor,local)
        if(level>=0&&face>=4&&headId!==2&&headId!==6&&headId!==5)put(bun,local)
      }
      if(!flight&&actor.grounded!==false)shadow(sway,.19*fall,1.09+.23*fall,.89+1.21*fall,.35)

      const type=actor.weapon??'rifle',spec=weapons[type]??weapons.rifle
      const pistol=type==='pistol'
      const draw=1-ease(0,1,actor.draw??1)
      const service=ease(0,.29,reload)*(1-ease(.75,1,reload))
      const grab=ease(.04,.26,reload)*(1-ease(.79,.98,reload))
      const slide=ease(.28,.45,reload)*(1-ease(.52,.75,reload))
      const ads=clamp(actor.ads??0)*standing*(1-high)*(1-draw)*(1-service)
      const aim=(pitch*(1-.78*service)+.073*recoil+.009*breath-.049*walk*(1-ads)-.61*draw-.125*service)*standing+.17*fall
      center.set((pistol?.072:.155)+.063*high+.12*fall-.006*ads,.474+.003*breath-.032*high+.069*ads+.026*walk,
        -.118+.019*recoil-.066*fall-.026*high-.044*ads-(pistol?.054*high:0)).applyMatrix4(spine)
      const gunTilt=Math.max(aim,-Math.asin(clamp((center.y-.063)/(spec.muzzle+.01))))
      place(gun,center,gunTilt,-.017*wave*walk+.49*fall+.127*service,roll-.123*walk-.362*fall-.58*service)
      if(!flight&&!preview)put(level<0&&!pistol?farGun:guns[type]??guns.rifle,gun)
      if(!flight&&actor.alive&&!preview){
        center.set(0,0,-spec.muzzle-.01).applyMatrix4(gun)
        tips[i].copy(center).applyMatrix4(root)
        active[i]=1
      }
      if(!flight&&!preview&&actor.alive&&fire<.082){
        const strength=1-ease(.012,.082,fire)
        const size=(pistol?.22:type==='marksman'?.44:.316)*(.56+.44*strength)
        put(flare,local.copy(gun).setPosition(center).scale(scale.setScalar(size)),strength)
      }
      const shoulderX=(animal?.251:.218)*width,shoulderY=animal?.363:.491
      const hipX=animal?.036+.082*width:.029+.072*width
      const upperLength=animal?.292:.314,lowerLength=animal?.285:.301
      const legLength=animal?.333:.416,calfLength=animal?.327:.41
      for(let s=-1;s<=1;s+=2){
        if(flight){
          const d=flight.dive,o=flight.open,swing=flight.sway*s
          start.set(s*shoulderX,shoulderY,0).applyMatrix4(spine)
          end.set(s*(.247+.449*d),.295+.399*d+swing*d,-.235+.186*d).applyMatrix4(spine)
          end.lerp(grip.set(s*.317,flight.hip+.897,-.111),o)
          jointPair(upper,lower,start,end,upperLength,lowerLength,s*.633,-.89+.23*d,.383+.32*d)
          if(level>=0){
            place(local,end,.19-.93*d-2.71*o,s*.17,-s*(.27+.92*d))
            if(animal)wrist(arms[s===1?1:0],.64)
            else put(arms[s===1?1:0],local.scale(scale.setScalar(.58+.42*width)))
          }
          start.set(s*hipX,animal?.029:.053,0).applyMatrix4(waist)
          end.set(s*(.143+.149*d+.03*o),.106+d*(1.137+swing)+o*(.164-swing),s*.131*(1-d)+d*.571-o*.174)
          jointPair(thighs,shins,start,end,legLength,calfLength,s*.216,-.92*d,-1+1.17*d,1,0,animal?-s*.827:0)
          const size=.484+.516*width
          put(boots,place(local,end,-1.78*d-.167*o,-s*.172,swing).scale(scale.set(size,1,size)))
          continue
        }
        start.set(s*shoulderX,shoulderY+.026*high+.026*walk,preview?0:s===1?0:-.027-.042*high-.047*ads).applyMatrix4(spine)
        if(preview&&animal){
          end.set(s*.343*width,-.175,-.066).applyMatrix4(spine)
          jointPair(upper,lower,start,end,upperLength,lowerLength,s*.46,-.84,.51)
          place(local,end,.14,s*.12,-s*.075)
          wrist(arms[s===1?1:0],.62)
        }else if(preview){
          end.set(s*.283*width,-.105,-.079).applyMatrix4(spine)
          jointPair(upper,lower,start,end,.314,.301,s*.393,-.262,.833)
          put(gloves[s===1?1:0],place(local,end,.186+.029*breath,s*.121,-s*.082).scale(scale.setScalar(.58+.42*width)))
        }else{
          if(s===1)end.set(.068,-.119,-spec.grip+.023)
          else end.set(-.074,(pistol?-.12:-.073)-.069*grab-.136*slide,
            -spec.support+.017+(spec.support-spec.grip-(pistol?-.013:.118))*grab+.014*slide)
          end.applyMatrix4(gun)
          jointPair(upper,lower,start,end,upperLength,lowerLength,s*.88,-1+1.15*fall,.39)
        }

        const phase=(gait[i]+(s===1?.5:0))%1
        const stance=.563-.195*running
        const pass=clamp((phase-stance)/(1-stance))
        const lift=Math.sin(pass*pi)*walk
        const stride=Math.min(.43,.5*speed*stance/frequency)*walk*(1-.64*crouching)
        const drift=stride*(phase<stance?1-2*phase/stance:2*ease(0,1,pass)-1)
        const toe=(-.405+.681*pass)*lift+.118*fall
        const across=drift*(lateral*ca-forward*sa)
        const along=drift*(lateral*sa+forward*ca)+s*(preview?0:.093)*(1-walk*.88)-.524*fall-(s<0?.288:.011)*crouching
        const spread=(preview?(animal?.172:.139):.154)+.038*Math.abs(lateral)*walk+.059*fall+.031*crouching
        const offset=s*Math.max(.126,spread+s*across)
        const u=offset*ca+along*sa,v=along*ca-offset*sa
        const footHeight=(animal?.124:.105)+lift*(.121+.095*running)+.011*fall
        start.set(s*hipX,(animal?.028:preview?.069:.053)*(1-walk)*(1-crouching)*standing,0).applyMatrix4(waist)
        end.set(u,footHeight,v)
        const out=s*(.21+.28*fall)
        jointPair(thighs,shins,start,end,legLength,calfLength,out*ca-standing*sa,1.18*fall+(animal?.417*crouching:0),-out*sa-standing*ca,ca,sa,animal?-s*.827:0,animal?.19:0)
        const size=.484+.516*width
        put(boots,place(local,end,toe,facing-s*(preview?.105:.139),0).scale(scale.set(size,1,size)))
        if(actor.grounded!==false)shadow(u,v-.045,.447,.583,.49-.36*lift)
      }
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      if(mesh.visible){
        const matrix=mesh.instanceMatrix,signal=mesh.geometry.attributes.pulse,outfit=mesh.geometry.attributes.outfit
        const cache=mesh.userData
        const grew=cache.styleRange.count<mesh.count*4
        cache.matrixRange.count=mesh.count*16
        cache.styleRange.count=mesh.count*4
        matrix.updateRanges[0]=cache.matrixRange
        matrix.needsUpdate=true
        if(grew||cache.pulseChanged){
          signal.updateRanges[0]=cache.styleRange
          signal.needsUpdate=true
        }
        if(grew||cache.outfitChanged){
          outfit.updateRanges[0]=cache.styleRange
          outfit.needsUpdate=true
        }
        if(cache.expression?.pending){
          const {data,range}=cache.expression
          range.count=mesh.count*8
          data.updateRanges[0]=range
          data.needsUpdate=true
          cache.expression.pending=false
        }
        cache.pulseChanged=cache.outfitChanged=false
      }
    }
  }
  function warm(fn){
    const shown=group.visible
    const pending=batches.filter(m=>m.count===0)
    group.visible=true
    for(const m of pending){
      m.count=1
      m.visible=true
      m.setMatrixAt(0,local.makeTranslation(0,-100000,0))
      m.instanceMatrix.needsUpdate=true
    }
    try{return fn()}finally{
      for(const m of pending){
        m.count=0
        m.visible=false
      }
      group.visible=shown
    }
  }
  function dispose(){
    const materials=new Set()
    for(const mesh of batches){
      materials.add(mesh.material)
      mesh.geometry.dispose()
      mesh.dispose()
    }
    for(const mat of materials)mat.dispose()
  }
  return {group,update,warm,muzzle,dispose}
}
