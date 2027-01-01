import * as T from 'three'
import {aircraftSkin} from './transit-finish.js'
import {dropPlane,dropRules} from './drop.js'

const pi=Math.PI,tau=2*pi
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const activeDrop=game=>game.drop&&!game.drop.done&&(!game.mode||game.mode==='royale')
const flying=stage=>stage==='plane'||stage==='fall'||stage==='chute'
const colors=[0x9fc1ff,0xff643b,0x38dfb4,0xfcd256,0xcf75ee,0x4aabf0,0xea5679,0xb3cb5d].map(v=>new T.Color(v))
const body=0x485968,belly=0x233344,steel=0x81909a,white=0xfffaf1,trim=0x15232e
const seal=0x0b131b,glass=0x153648,alert=0xff8e38,paint=0xa02337,band=0x5b1a2b,brass=0xb08856
const poseCache=new WeakMap()

export function airPosture(a,time,out={}){
  const stage=a.drop?.stage
  if(!flying(stage)||a.alive===false)return null
  const elapsed=Math.max(0,a.drop.elapsed||0),opening=stage==='chute'
  const sway=time*2.6+(a.id||0)*1.7
  const open=opening?smooth(0,.47,elapsed):0
  const flight=opening&&Number.isFinite(a.drop.exit)?Math.max(elapsed,time-a.drop.exit):elapsed
  const dive=stage==='plane'?0:smooth(0,.38,flight)*(1-open)
  const drag=opening?Math.sin(elapsed*8.4)*Math.exp(-elapsed*2.8):0
  out.open=open
  out.dive=dive
  out.hip=.85+dive*.1+open*.068
  out.lean=-.09-dive*1.21+open*(.22+.055*Math.sin(sway))+.24*drag
  out.bank=(.013+dive*.09+open*.067)*Math.sin(sway*.74)
  out.sway=.046*Math.sin(sway*1.6)
  return out
}

function blocked(field,from,ray,t){
  const x=from.x+ray.x*t,z=from.z+ray.z*t,height=(from.y+ray.y*t-.18)*100
  for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
    const u=x+i*.172,v=z+j*.172
    if(Math.abs(u)>=field.width||Math.abs(v)>=field.depth)continue
    const k=field.indexOf(u,v)
    if(Math.max(field.floor[k],field.wall[k],field.ceiling[k],field.roof?.[k]||0)>height)return true
  }
  return false
}

function cameraTravel(field,from,ray){
  if(!field?.indexOf||!field.floor||!field.wall||!field.ceiling){
    const hit=field?.wallDistance?.(from,ray,1)
    return Number.isFinite(hit)&&hit<1?clamp(hit-.045):1
  }
  const n=Math.max(1,Math.ceil(5*Math.hypot(ray.x,ray.z)))
  for(let i=1;i<=n;i++){
    if(!blocked(field,from,ray,i/n))continue
    let lo=(i-1)/n,hi=i/n
    for(let j=0;j<5;j++){
      const mid=(hi+lo)*.5
      if(blocked(field,from,ray,mid))hi=mid
      else lo=mid
    }
    return lo
  }
  return 1
}

export function airCamera(game,camera,aspect=camera?.aspect||16/9,fov=camera?.fov||72){
  const a=game.view||game.hero,stage=a?.drop?.stage
  if(!activeDrop(game)||!flying(stage)||a.alive===false)return null
  const ref=camera||game
  let pose=poseCache.get(ref)
  if(!pose){
    pose={position:new T.Vector3(),yaw:0,pitch:0,roll:0,third:true,fov:72,origin:new T.Vector3(),offset:new T.Vector3()}
    poseCache.set(ref,pose)
  }
  const {position,origin,offset}=pose
  const time=game.drop.time||0,elapsed=a.drop.elapsed||0
  const flight=stage==='chute'&&Number.isFinite(a.drop.exit)?Math.max(elapsed,time-a.drop.exit):elapsed
  const plane=stage==='plane'?1:1-smooth(0,.54,flight)
  const open=stage==='chute'?smooth(.03,.64,elapsed):0
  const rush=stage==='fall'?smooth(5,32,-a.vy||0):0
  const craft=plane?dropPlane(game):null
  const yaw=a.yaw??craft?.yaw??0
  const pitch=clamp((a.pitch??-.55)*(1-.13*open)-.055-.085*rush,-1.49,.19+.09*open)
  const sin=Math.sin(yaw),cos=Math.cos(yaw),up=Math.cos(pitch),down=-Math.sin(pitch)
  const steep=smooth(.43,1.1,-pitch)
  const height=1.04+open*(.78-.94*steep)
  const size=clamp(1.62/Math.max(.45,aspect),1,1.62)
  const view=clamp(fov+5*rush+open*2,60,93)
  const zoom=.727/Math.tan(view*pi/360)
  const dropRange=(3.75+open*(4.87-5.12*steep))*clamp(zoom,.89,1.19)
  const range=mix(dropRange,Math.max(18.8,20.7*size*zoom),plane)
  const lift=mix(.05+.16*rush,-range*.134,plane)
  const shoulder=(.41+.16*steep)*(1-plane)
  origin.set(a.position.x,a.position.y+height,a.position.z)
  if(craft){
    origin.x-=Math.sin(craft.yaw)*dropRules.tail*plane
    origin.y+=(dropRules.deck-height)*plane
    origin.z-=Math.cos(craft.yaw)*dropRules.tail*plane
  }
  const back=range*up-lift*down
  offset.set(back*sin+shoulder*cos,range*down+lift*up,back*cos-shoulder*sin)
  let elevation=pitch
  if(!plane&&origin.y<126){
    const distance=cameraTravel(game.arena,origin,offset)
    if(distance<1){
      offset.multiplyScalar(distance)
      const horizontal=Math.hypot(offset.x,offset.z)
      const height=mix(2.35,offset.y,smooth(1.1,3.8,horizontal))
      if(height>offset.y){
        elevation=clamp(pitch+Math.atan2(offset.y,horizontal)-Math.atan2(height,horizontal),-1.51,.25)
        offset.y=height
      }
    }
  }
  position.copy(origin).add(offset)
  position.y=Math.max(a.position.y+.36,position.y)
  pose.yaw=yaw
  pose.pitch=elevation
  pose.roll=.008*Math.sin(time*2.4)*plane+.013*Math.sin(time*12.6)*rush+.024*Math.sin(time*2.2)*open
  pose.fov=view
  return pose
}

function builder(){
  const positions=[],indices=[],colors=[]
  const palette=new Map()
  function face(color,points){
    let rgb=palette.get(color)
    if(!rgb){rgb=new T.Color(color);palette.set(color,rgb)}
    const start=positions.length/3
    for(let i=0;i<points.length;i++){
      const v=points[i]
      positions.push(v[0],v[1],v[2])
      colors.push(rgb.r,rgb.g,rgb.b)
      if(i>1)indices.push(start,start+i-1,start+i)
    }
  }
  function bridge(color,a,b,wrap=true){
    const n=a.length
    for(let i=0;i<(wrap?n:n-1);i++){
      const k=(i+1)%n
      face(typeof color==='function'?color(i):color,[a[i],b[i],b[k],a[k]])
    }
  }
  function box(c,x,y,z,w,h,d,spin=0){
    const cs=Math.cos(spin),sn=Math.sin(spin)
    function row(v){
      return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,k])=>[
        x+(cs*w*i-sn*h*v)*.5,y+(sn*w*i+cs*h*v)*.5,z+k*d*.5])
    }
    const a=row(-1),b=row(1)
    bridge(c,a,b)
    face(c,a)
    face(c,b.reverse())
  }
  const u=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3()
  function rod(c,a,b,r,n=5,cap=false){
    u.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
    if(Math.abs(u.y)<.95)v.set(-u.z,0,u.x)
    else v.set(0,u.z,-u.y)
    v.normalize()
    w.crossVectors(u,v)
    const row=p=>Array.from({length:n},(_,i)=>{
      const cosine=Math.cos(tau*i/n)*r,sine=Math.sin(tau*i/n)*r
      return [p[0]+v.x*cosine+w.x*sine,p[1]+v.y*cosine+w.y*sine,p[2]+v.z*cosine+w.z*sine]
    })
    const a1=row(a),b1=row(b)
    bridge(c,a1,b1)
    if(cap===true)face(c,a1)
    if(cap)face(c,b1.reverse())
  }
  function done(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    g.computeBoundingBox()
    return g
  }
  return {face,bridge,box,rod,done}
}

const circle=(x,y,z,w,h,n)=>Array.from({length:n},(_,i)=>[x+w*Math.sin(tau*i/n),y+h*Math.cos(tau*i/n),z])
function transport(near){
  const {face,bridge,box,rod,done}=builder()
  const sides=near?28:12
  const sidePaint=i=>{
    const c=Math.cos((i+.5)*tau/sides)
    return c<-.53?belly:c<-.31?band:c<.1?paint:c>.5?white:steel
  }
  const profile=[[-10.25,-.36,.25,.29],[-9.82,-.33,.94,.76],[-8.65,-.15,1.57,1.2],
    [-7.32,.13,1.84,1.85],[-5.9,.17,1.94,2.08],[2.6,.17,1.94,2.08],[5.93,.18,1.89,2.04],[7.08,.18,1.81,1.96]]
  const rings=profile.map(([z,y,w,h])=>circle(0,y,z,w,h,sides))
  for(let i=1;i<rings.length;i++)bridge(i<2?trim:sidePaint,rings[i-1],rings[i])
  face(trim,rings[0].slice().reverse())
  const rim=circle(0,.18,7.08,1.68,1.82,sides)
  bridge(steel,rings.at(-1),rim)
  const rear=circle(0,.18,3.67,1.65,1.82,sides)
  bridge(0x293340,rim,rear)
  face(seal,rear)
  box(steel,0,-1.66,6.66,2.82,.22,5.94)
  box(trim,0,-1.555,6.67,2.38,.022,5.84)
  box(alert,0,-1.595,9.61,2.83,.106,.08)
  const windshield=angle=>[1.659*Math.sin(angle),-.14+1.301*Math.cos(angle),-8.6]
  const canopy=angle=>[1.907*Math.sin(angle),.14+1.94*Math.cos(angle),-7.325]
  for(let k=-3;k<3;k++){
    const a=k*.48,b=a+.48
    face(glass,[windshield(a),windshield(b),canopy(b),canopy(a)])
    if(near){
      rod(trim,windshield(a),canopy(a),.055)
      rod(steel,windshield(a),windshield(b),.043)
      rod(steel,canopy(a),canopy(b),.063)
    }
  }
  function wing(side,span,chord,base,high,thickness){
    const contour=near?[[0,-.035],[.038,.22],[.19,.42],[.38,.48],[.72,.29],[1,.035],[1,-.06],[.49,-.38],[.17,-.35],[.03,-.22]]:
      [[0,0],[.34,.48],[1,.045],[.39,-.36]]
    return contour.map(([d,y])=>[side*span,high+y*thickness,base+d*chord])
  }
  for(const s of [-1,1]){
    const stations=near?[1.18,2.82,4.38,6.52,7.79,8,9.58,10.85,11.18,11.8,12.24]:[1.2,7.8,10.8,12.24]
    const rows=stations.map(x=>{
      const u=(x-1.18)/11.06
      return wing(s,x,4.66-2.88*u,-2.95+2.01*u,1.55+.65*u,.93-.63*u)
    })
    for(let i=1;i<rows.length;i++){
      const x=stations[i]
      bridge(x>11.8?white:x>10.85?paint:x>9.58?band:x===8?paint:white,rows[i-1],rows[i])
    }
    face(white,rows.at(-1))
    if(near){
      const point=(x,t)=>{
        const u=(x-1.18)/11.06
        const h=t<=.38?.42+(t-.19)*.06/.19:.48-(t-.38)*.19/.34
        return [s*x,1.571+.65*u+h*(.93-.63*u),-2.95+2.01*u+t*(4.66-2.88*u)]
      }
      for(const x of [2.64,3.38,5.17,6.91,7.79,9.58,10.89,11.78]){
        for(const [a,b] of [[.19,.38],[.38,.72]]){
          face(0x81949e,[point(x,a),point(x+.034,a),point(x+.034,b),point(x,b)])
        }
      }
      for(const x of [3.36,6.9,8.85,10.77]){
        rod(steel,point(x,.635),point(x,.716),.041,5,true)
      }
      for(const base of [.2,.416]){
        const tip=point(5.98,base),inner=point(5.98,base+.108)
        for(const x of [5.17,6.79])face(paint,[tip,point(x,base+.169),point(x,base+.277),inner])
      }
    }
    const pod=4.36*s
    const nozzles=[[-3.89,.37,1.36],[-3.49,.73,1.36],[-3.23,.81,1.36],[-.58,.79,1.36],
      [1.72,.56,1.35],[7.78,.36,1.68],[10.38,.17,1.89]]
    const nacelles=nozzles.map(([z,r,y])=>circle(pod,y,z,r,r*1.01,near?18:8))
    for(let i=1;i<nacelles.length;i++)bridge([0,seal,steel,trim,body,body,band][i],nacelles[i-1],nacelles[i])
    face(seal,nacelles[0]);face(steel,nacelles.at(-1))
    const tail=wing(s,4.36,2.52,7.82,1.84,.43)
    const center=wing(s,0,2.6,7.73,1.84,.43)
    if(!near)bridge(body,center,tail)
    else{
      let last=center
      for(const [x,tone] of [[.087,trim],[.24,steel],[2.79,white],[2.88,band],[3.08,white],[3.75,paint],[3.84,white],[4.36,body]]){
        const ratio=x/4.36
        const panel=wing(s,x,2.6-.08*ratio,7.73+.09*ratio,1.84,.43)
        bridge(k=>k===0||k===9?trim:k===1?steel:k===4&&tone===white?0xc6cbd0:k>=5?body:tone,last,panel)
        last=panel
      }
      const plate=(x,t,offset=.015)=>{
        const ratio=x/4.36
        const curve=t<.38?.42+(t-.19)*.06/.19:t<.72?.48-(t-.38)*.19/.34:.29-(t-.72)*.255/.28
        return [s*x,1.84+.43*curve+offset,7.73+.09*ratio+t*(2.6-.08*ratio)]
      }
      for(const x of [.704,1.933,2.73,4.04]){
        for(const [a,b] of [[.19,.38],[.38,.72],[.72,.978]])face(0x556272,[plate(x,a),plate(x+.021,a),plate(x+.021,b),plate(x,b)])
      }
      for(const a of [.689,.716,.957]){
        face(trim,[plate(.277,a),plate(4.226,a),plate(4.226,a+.014),plate(.277,a+.014)])
      }
      for(const x of [.4,1.156,2.45,3.368,4.117]){
        rod(steel,plate(x,.628,.036),plate(x,.808,.055),.038,6,true)
        rod(trim,plate(x,.698,.046),plate(x,.739,.055),.054,6,false)
      }
      for(const t of [.235,.427]){
        face(paint,[plate(.844,t),plate(1.246,t),plate(1.829,t+.126),plate(1.428,t+.126)])
      }
      for(const x of [.466,2.28,2.5]){
        face(steel,[plate(x,.291),plate(x+.106,.291),plate(x+.106,.499),plate(x,.499)])
        for(let k=0;k<3;k++){
          const t=.317+k*.057
          face(trim,[plate(x+.015,t,.024),plate(x+.09,t,.024),plate(x+.09,t+.022,.024),plate(x+.015,t+.022,.024)])
        }
      }
      rod(steel,[pod,1.965,2.04],[pod,2.064,7.675],.037,6)
      rod(paint,[pod,1.951,4.3],[pod,2.047,5.29],.072,7)
      for(let j=0;j<3;j++){
        const z=2.86+j*1.3
        rod(steel,[pod-.091,1.984+.029*j,z],[pod+.091,1.984+.029*j,z],.037,6)
      }
    }
    const fin=(x,y0,y1)=>[[pod+x,1.57+y0,6.71+y1],[pod+x,4.43+y0,9.15+y1],[pod+x,4.48+y0,10.29+y1],[pod+x,1.55+y0,10.12+y1]]
    const left=fin(-.13,0,0),right=fin(.13,0,0)
    bridge(trim,left,right)
    face(body,left);face(body,right.reverse())
    for(const offset of [-.133,.133]){
      const x=pod+offset
      face(paint,[[x,2.23,7.57],[x,3.9,9.08],[x,3.9,10.07],[x,2.23,8.57]])
      face(white,[[x,3.98,8.89],[x,4.31,9.19],[x,4.31,10.13],[x,3.98,10.11]])
    }
    if(!near)continue
    rod(steel,[s*1.63,-.32,6.46],[s*1.39,-1.54,9.31],.054,8)
    rod(belly,[s*1.66,-.295,6.43],[s*1.53,-.96,8.03],.082,8)
    box(trim,s*1.365,-1.443,8.24,.095,.22,2.62)
    box(alert,s*1.365,-1.323,8.24,.087,.025,2.62)
    box(steel,s*1.05,-1.532,6.7,.05,.04,5.72)
    box(alert,s*.87,-1.528,6.72,.046,.02,5.71)
    for(let j=0;j<10;j++)box(brass,s*.972,-1.513,4.15+j*.566,.045,.024,.225)
    for(let j=0;j<5;j++){
      const z=-5.55+j*1.61
      rod(trim,[s*1.88,.38,z],[s*1.962,.38,z],.31,12,'outer')
      rod(steel,[s*1.96,.38,z],[s*1.978,.38,z],.266,12,'outer')
      rod(glass,[s*1.977,.38,z],[s*2,.38,z],.22,12,'outer')
    }
    for(let j=0;j<4;j++){
      const z=4.28+j*.71
      box(trim,s*1.31,-.5,z,.44,.13,.63)
      box(0x654747,s*1.52,-.135,z,.15,.73,.612)
      box(seal,s*1.435,-.134,z,.034,.75,.064)
      box(brass,s*1.419,-.23,z,.04,.091,.135)
    }
    for(const x of [2.24,3.4,5.25,7.23,8.97,10.36]){
      const u=(x-1.18)/11.06,z=-2.95+2.01*u+4.66-2.88*u
      rod(belly,[s*x,1.37+.67*u,z-.51],[s*x,1.46+.67*u,z+.21],.066,5,true)
    }
    for(let i=0;i<4;i++){
      const z=-2.98+i*.17
      rod(steel,[pod-.55,.805,z],[pod+.55,.805,z],.033,5)
    }
    rod(trim,[pod-.07,1.33,-4.12],[pod-.07,1.33,-3.66],.245,12,true)
    box(steel,s*1.62,-1.06,1.12,.74,.56,4.7)
    box(belly,s*1.62,-1.365,1.1,.65,.07,3.7)
    box(white,s*1.999,-1.059,2.1,.026,.107,1.8)
    rod(steel,[s*1.42,1.04,3.8],[s*1.42,1.04,6.93],.044)
    box(alert,s*1.49,-.12,7.098,.2,.24,.064)
  }
  if(near){
    for(let i=0;i<5;i++){
      const z=3.87+i*.71
      const a=circle(0,.18,z,1.65,1.79,sides),b=circle(0,.18,z+.08,1.65,1.79,sides)
      bridge(0x677781,a,b)
    }
    for(let i=0;i<28;i++){
      const z=3.99+i*.201
      face(i%3?body:steel,[[-.815,-1.53,z],[-.815,-1.53,z+.027],[.815,-1.53,z+.027],[.815,-1.53,z]])
    }
    for(let i=0;i<9;i++){
      const x=(i-4)*.27
      face(alert,[[x-.119,-1.524,9.29],[x+.017,-1.524,9.29],[x+.13,-1.524,9.55],[x-.004,-1.524,9.55]])
    }
    for(let i=0;i<3;i++)for(const s of [-1,1])box(steel,s*.39,.08+i*.4,3.73,.705,.36,.062)
    box(trim,0,2.28,-1.25,.22,.145,1.74)
    for(const s of [-1,1]){
      rod(steel,[s*.63,2.155,1.677],[s*.62,2.102,6.11],.026,6)
      for(const z of [1.108,3.74,5.744]){
        const y=2.267-Math.max(0,z-2.6)*.011
        for(let j=0;j<3;j++){
          const u=j*.208,v=(j+1)*.208
          rod(0x9b9c99,[s*u,y-u*u*.306,z],[s*v,y-v*v*.306,z],.018,5)
        }
      }
    }
    for(const s of [-1,1]){
      for(const z of [-4.22,-2.33,.17,3.6]){
        const x=s*.57
        box(steel,x,2.176,z,.251,.054,.493)
        for(let i=0;i<4;i++){
          const u=z-.137+i*.089
          face(trim,[[x-.082,2.208,u],[x+.082,2.208,u],[x+.082,2.208,u+.046],[x-.082,2.208,u+.046]])
        }
      }
    }
    box(steel,0,2.249,2.54,.69,.055,1.06)
    box(white,0,2.285,2.54,.589,.034,.951)
    for(let i=0;i<6;i++)box(steel,0,2.319,2.206+i*.129,.507,.027,.058)
    box(paint,0,2.246,4.563,.666,.042,.343)
    box(white,0,2.276,4.564,.36,.023,.051)
    rod(steel,[0,2.31,-1.4],[0,2.89,-.98],.061)
  }
  return done()
}

function propeller(){
  const {face,rod,done}=builder()
  rod(steel,[0,0,-.17],[0,0,.16],.239,16,true)
  rod(band,[0,0,-.31],[0,0,-.17],.163,16,true)
  for(let j=0;j<6;j++){
    const angle=tau*j/6,cs=Math.cos(angle),sn=Math.sin(angle)
    const p=(u,v,z)=>[cs*u-sn*v,sn*u+cs*v,z]
    face(trim,[p(.16,-.061,0),p(.48,-.129,.051),p(1.89,-.066,.059),p(1.89,.105,-.06),p(.4,.137,-.071),p(.16,.051,0)])
    face(white,[p(1.89,-.066,.059),p(2,-.049,.057),p(2,.095,-.055),p(1.89,.105,-.06)])
    face(alert,[p(2,-.049,.057),p(2.12,-.025,.035),p(2.12,.069,-.036),p(2,.095,-.055)])
  }
  return done()
}

function lamps(){
  const {box,done}=builder()
  for(const side of [-1,1]){
    box(side===-1?0xff352c:0x58ffad,side*12.235,2.225,-.583,.099,.128,.29)
    box(0xfff3bd,side*4.36,4.448,10.15,.17,.12,.19)
    for(let i=0;i<4;i++)box(i===3?0x98ffb1:0xd5f0ff,side*1.265,1.276,4.63+i*.75,.075,.083,.44)
    box(0xfba331,side*1.317,-1.284,8.25,.045,.02,2.57)
  }
  return done()
}

function cell(u,v,upper,puff=0){
  const extent=Math.abs(u),camber=Math.sin(pi*v)
  const x=3.48*Math.sin(1.12*u)/Math.sin(1.12)
  const y=3.94+.92*Math.cos(u*1.695)+.22*camber-.24*v
  const thick=(.115+.073*camber+.082*puff)*(1-.8*v**3)
  const z=(v-.46)*(2.72-.38*extent*extent)+.41*u*u
  return [x,y+upper*thick,z]
}
function wing(level){
  const {face,bridge,rod,done}=builder()
  const count=level===2?9:level===1?7:5
  const per=level===2?4:level===1?2:1
  const profile=level===2?[0,.046,.14,.32,.54,.72,.85,.945,1]:level===1?[0,.18,.55,.87,1]:[0,.47,1]
  for(let i=0;i<count;i++){
    const edge=i===0||i===count-1
    const center=i===(count-1)/2
    const wingtip=i===1||i===count-2
    const base=edge?0x3a4654:center?0xecefee:wingtip?0xbcc7d0:0xffffff
    let top,under
    for(let j=0;j<=per;j++){
      const u=(i+j/per)*2/count-1
      const pillow=Math.sin(j*pi/per)
      const above=profile.map(v=>cell(u,v,1,pillow))
      const below=profile.map(v=>cell(u,v,-1,pillow))
      if(j){
        const shade=k=>edge||center?base:k===profile.length-2?0x4b5570:k===0?0xf5fdff:base
        bridge(shade,top,above,false)
        if(level){
          bridge(shade,below,under,false)
          face(0x202a3a,[top[0],under[0],below[0],above[0]])
          face(trim,[top.at(-1),above.at(-1),below.at(-1),under.at(-1)])
        }
        if(level===2){
          rod(white,top[0],above[0],.016,4)
          rod(steel,under[0],below[0],.014,4)
        }
      }
      if(level===2&&j===0){
        rod(trim,above[0],below[0],.014,4)
        for(let k=1;k<profile.length;k++)rod(steel,above[k-1],above[k],.009,3)
      }
      if(level&&((i===0&&!j)||(i===count-1&&j===per)))bridge(trim,above,below,false)
      top=above;under=below
    }
  }
  for(const s of [-1,1]){
    const pilot=[s*.242,-.012,.034],riser=[s*.323,.53,-.104]
    if(level===0){
      const line=(color,to,w)=>{
        const edge=(p,d)=>[p[0]+d,p[1],p[2]+d*.54*s]
        face(color,[edge(pilot,-w),edge(to,-w),edge(to,w),edge(pilot,w)])
      }
      line(trim,cell(s*.82,.34,-1),.018)
      line(steel,cell(s*.24,.57,-1),.014)
      continue
    }
    rod(trim,pilot,riser,.026,5)
    if(level===2)for(const t of [.21,.36,.74])rod(brass,[s*(.236+.081*t),-.012+.54*t,.034-.138*t],[s*(.27+.081*t),-.012+.54*t,.034-.138*t],.032,4)
    if(level===2){
      rod(white,[s*.196,-.014,-.056],riser,.014,5)
      rod(alert,[s*.295,.39,-.106],[s*.355,.48,-.116],.024,5,true)
      rod(steel,[s*.29,.524,-.097],[s*.356,.524,-.097],.024,6,true)
    }
    for(const v of level===2?[.13,.5,.87]:[.3,.76]){
      for(let j=0;j<2;j++){
        const mid=[s*(.65+j*.49),1.75,(v-.45)*.78]
        rod(j?trim:steel,riser,mid,level===2?.007:.012,4)
        for(let k=0;k<(level===2?3:2);k++){
          const u=s*(.11+j*.445+k*(level===2?.222:.4))
          rod(k%2?white:trim,mid,cell(u,v,-1),level===2?.005:.009,3)
        }
      }
    }
  }
  return done()
}

function harness(){
  const {box,rod,done}=builder()
  for(const s of [-1,1]){
    const track=[[.151,.031,.171],[.17,.301,.243],[.161,.49,.146],[.151,.566,.029],
      [.141,.492,-.127],[.108,.21,-.194],[.161,.05,-.155]]
    const points=track.map(([x,y,z])=>[s*x,y,z])
    for(let i=1;i<points.length;i++){
      rod(seal,points[i-1],points[i],.034,6)
      const outside=p=>[p[0]+s*.03,p[1],p[2]]
      rod(steel,outside(points[i-1]),outside(points[i]),.007,3)
    }
    box(brass,s*.126,.352,-.174,.082,.093,.033,-.15*s)
    box(trim,s*.126,.352,-.193,.055,.045,.019,-.15*s)
    box(alert,s*.126,.336,-.206,.051,.012,.011)
    box(steel,s*.157,.558,.051,.091,.042,.104)
  }
  box(trim,0,.278,-.197,.228,.043,.021)
  box(steel,0,.278,-.215,.071,.058,.018)
  box(trim,0,.05,-.16,.326,.092,.042)
  box(brass,.012,.049,-.189,.094,.087,.027)
  return done()
}

function airRays(){
  const p=[],c=[],indices=[]
  for(const [x,z] of [[1,0],[0,1]]){
    const i=p.length/3
    p.push(0,-.51,0,x,0,z,0,.49,0,-x,0,-z,0,0,0)
    for(const alpha of [0,.11,0,.11,.77])c.push(.75,.93,1,alpha)
    for(let j=0;j<4;j++)indices.push(i+4,i+j,i+(j+1)%4)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,4))
  g.setIndex(indices)
  g.computeBoundingSphere()
  g.computeBoundingBox()
  return g
}

export function createAirlift(){
  const group=new T.Group(),craft=new T.Group()
  group.name='Air deployment';craft.name='Twin boom transport'
  group.add(craft)
  const metal=aircraftSkin(),cloth=aircraftSkin(true)
  const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  const trail=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.36,depthWrite:false})
  const components=[],batches=[]
  function attach(object,name,parent=craft){
    object.name=name
    components.push(object)
    parent.add(object)
    return object
  }
  const close=attach(new T.Mesh(transport(true),metal),'Aircraft')
  const distant=attach(new T.Mesh(transport(false),metal),'Distant aircraft')
  const lights=attach(new T.Mesh(lamps(),glow),'Cabin and navigation lights')
  const blades=propeller()
  const rotors=[-1,1].map((s,i)=>{
    const rotor=attach(new T.Mesh(blades,metal),'Propeller '+i)
    rotor.position.set(s*4.36,1.36,-4.02)
    return rotor
  })
  function batch(name,geometry,material,capacity,tint=false){
    const object=new T.InstancedMesh(geometry,material,capacity)
    object.matrixAutoUpdate=false
    object.frustumCulled=false
    object.userData={matrixRange:{start:0,count:0},colorRange:{start:0,count:0},colorChanged:false}
    object.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if(tint){
      object.setColorAt(0,colors[0])
      object.instanceColor.setUsage(T.DynamicDrawUsage)
    }
    batches.push(object)
    return attach(object,name,group)
  }
  const wings=[batch('Distant parafoils',wing(0),cloth,dropRules.players,true),
    batch('Parafoils',wing(1),cloth,24,true),batch('Cellular parafoils',wing(2),cloth,8,true)]
  const straps=batch('Harnesses',harness(),metal,28)
  const rays=batch('Slipstream',airRays(),trail,38)
  const sphere=new T.Sphere(),local=new T.Matrix4(),base=new T.Matrix4(),matrix=new T.Matrix4()
  const angles=new T.Euler(0,0,0,'YXZ'),up=new T.Vector3(0,1,0),wind=new T.Vector3(),scale=new T.Vector3(),rotation=new T.Quaternion()
  const air={},sorted=[],pool=Array.from({length:dropRules.players},()=>({actor:null,d2:0}))
  const compare=(a,b)=>a.d2-b.d2
  function reset(){
    group.visible=craft.visible=false
    for(const entry of sorted)entry.actor=null
    sorted.length=0
    for(const mesh of batches){mesh.visible=false;mesh.count=0}
  }
  function update(game,eye,frustum){
    reset()
    if(!activeDrop(game)||!game.actors)return
    const time=game.drop.time||0,view=game.view||game.hero
    let flyingCount=0
    for(const a of game.actors){
      const stage=a.drop?.stage
      if(!flying(stage)||a.alive===false||a.inactive||a.active===false)continue
      flyingCount++
      if(stage==='plane'&&a!==view)continue
      const p=a.position
      const dist=(p.x-eye.x)**2+(p.y-eye.y)**2+(p.z-eye.z)**2
      if(a!==view){
        if(dist>330**2||stage==='fall'&&dist>=32**2)continue
        sphere.center.set(p.x,p.y+3.14,p.z);sphere.radius=5.4
        if(frustum&&!frustum.intersectsSphere(sphere))continue
      }
      const entry=pool[sorted.length]
      if(!entry)break
      entry.actor=a
      entry.d2=a===view?-1:dist
      sorted.push(entry)
    }
    if(!flyingCount)return
    sorted.sort(compare)
    const path=dropPlane(game)
    craft.position.set(path.x,path.y,path.z)
    sphere.center.copy(craft.position);sphere.radius=16.6
    const d2=eye.distanceToSquared(craft.position)
    craft.visible=d2<508**2&&(!frustum||frustum.intersectsSphere(sphere))
    if(craft.visible){
      craft.rotation.set(0,path.yaw,0)
      const near=d2<87**2
      close.visible=lights.visible=near
      distant.visible=!near
      for(let i=0;i<2;i++){
        rotors[i].visible=near
        rotors[i].rotation.z=(i?1:-1)*(time*17.82+i*.5)
      }
    }
    for(const entry of sorted){
      const a=entry.actor,d2=entry.d2
      const p=a.position,yaw=a.yaw||0
      airPosture(a,time,air)
      if(d2<32**2&&straps.count<28){
        base.makeRotationY(yaw).setPosition(p)
        local.makeRotationFromEuler(angles.set(air.lean,0,air.bank)).setPosition(0,air.hip,0)
        straps.setMatrixAt(straps.count++,matrix.multiplyMatrices(base,local))
      }
      if(a.drop.stage!=='chute')continue
      const mesh=d2<32**2&&wings[2].count<8?wings[2]:d2<92**2&&wings[1].count<24?wings[1]:wings[0]
      const age=a.drop.elapsed||0
      const inflate=smooth(.045,.51,age)
      const bounce=age>.51?.07*Math.exp(-4.3*(age-.51))*Math.sin((age-.51)*12):0
      const spread=.055+.945*inflate+bounce
      const depth=.104+.896*smooth(.04,.59,age)
      const pull=.131+.869*smooth(0,.34,age)-bounce*.6
      const phase=time*2.35+(a.id||0)*2.2
      const tilt=.036*Math.sin(phase)+.035*air.open
      angles.set(tilt,yaw,-air.bank*.96)
      matrix.makeRotationFromEuler(angles).scale(scale.set(spread,pull,depth))
      matrix.setPosition(p.x,p.y+air.hip+.488,p.z)
      mesh.setMatrixAt(mesh.count,matrix)
      const tint=colors[game.squadSize>1?(a.team*3+1)&7:(a.id*5+1)&7]
      const values=mesh.instanceColor.array,k=mesh.count*3
      if(values[k]!==Math.fround(tint.r)||values[k+1]!==Math.fround(tint.g)||values[k+2]!==Math.fround(tint.b)){
        mesh.setColorAt(mesh.count,tint)
        mesh.userData.colorChanged=true
      }
      mesh.count++
    }
    if(view?.drop?.stage==='fall'){
      const speed=clamp((-(view.vy||0)-4)/28)
      if(speed>0){
        const p=view.position
        wind.set(-view.moveX||0,-view.vy,-view.moveZ||0).normalize()
        rotation.setFromUnitVectors(up,wind)
        trail.opacity=.41*speed
        for(let i=0;i<38;i++){
          const phase=i*2.39996+time*.157
          const r=1.27+(i*.7163%1)*3.3
          const t=((time*(1.19+(i%5)*.138)+i*.3947)%1-.5)*11
          const thickness=.009+(i%5)*.0016
          scale.set(thickness,1.21+(i%8)*.33,thickness)
          sphere.center.set(p.x+Math.cos(phase)*r,p.y+1,p.z+Math.sin(phase)*r).addScaledVector(wind,t)
          rays.setMatrixAt(rays.count++,matrix.compose(sphere.center,rotation,scale))
        }
      }
    }
    group.visible=craft.visible
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      if(!mesh.visible)continue
      group.visible=true
      const cache=mesh.userData
      cache.matrixRange.count=mesh.count*16
      mesh.instanceMatrix.updateRanges[0]=cache.matrixRange
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor){
        const grew=cache.colorRange.count<mesh.count*3
        cache.colorRange.count=mesh.count*3
        if(grew||cache.colorChanged){
          mesh.instanceColor.updateRanges[0]=cache.colorRange
          mesh.instanceColor.needsUpdate=true
          cache.colorChanged=false
        }
      }
    }
  }
  function warm(fn){
    const visible=group.visible,plane=craft.visible
    const state=components.map(m=>[m.visible,m.frustumCulled,m.count])
    group.visible=craft.visible=true
    for(const m of components){
      m.visible=true
      m.frustumCulled=false
      if(m.isInstancedMesh&&!m.count){
        m.count=1
        m.setMatrixAt(0,matrix.makeTranslation(0,-100000,0))
        m.instanceMatrix.needsUpdate=true
      }
    }
    try{return fn()}finally{
      for(let i=0;i<components.length;i++){
        const m=components[i]
        m.visible=state[i][0]
        m.frustumCulled=state[i][1]
        if(m.isInstancedMesh)m.count=state[i][2]
      }
      group.visible=visible;craft.visible=plane
    }
  }
  function dispose(){
    const geometries=new Set()
    for(const mesh of components){
      geometries.add(mesh.geometry)
      if(mesh.isInstancedMesh)mesh.dispose()
    }
    for(const g of geometries)g.dispose()
    for(const m of [metal,cloth,glow,trail])m.dispose()
  }
  reset()
  return {group,update,reset,warm,dispose}
}
