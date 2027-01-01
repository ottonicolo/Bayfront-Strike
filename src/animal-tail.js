import * as T from 'three'
import {Tailor} from './animal-tailor.js'
import {tone,tau} from './suit-geometry.js'
import {animalProfiles} from './animal-motion.js'

const cream=0xffe5bb,ivory=0xfff6e2,mahogany=0xc65225,coal=0x33313c,smoke=0x818697,gold=0xe99c42
const tails=[
  [[[0,-80,128,26],[2,-67,193,61],[5,-66,228,49],[7,-66,252,2]],[ivory],.9],
  [[[0,-57,133,56],[-84,-64,244,101],[-228,-109,337,174],[-356,-216,338,192],[-395,-353,308,157],[-377,-442,274,92],[-357,-472,242,5]],
    [mahogany,.165,cream,.266,mahogany,.412,cream,.529,mahogany,.683,cream,.789,mahogany,.885,cream],1.13],
  [[[0,-69,131,39],[93,-101,225,56],[227,-113,283,93],[343,-62,305,98],[427,41,306,80],[453,152,287,50],[434,229,272,3]],
    [0xeeac4d,.668,0xffcc70,.87,0xffe2a9],1.54],
  [[[0,-79,138,47],[107,-124,227,58],[255,-98,264,53],[369,12,274,49],[403,137,234,50],[363,248,207,49],[371,339,184,48],[436,395,174,35],[470,382,169,3]],
    [0x888598,.14,0x58546b,.188,0xadadbf,.291,0x5b5668,.339,0xa7a4b0,.433,0x545166,.479,0xbab4bb,.56,0x525063,.629,0xbdb7be,.739,0x4e485c,.804,0xd2c9cb,.884,0x716676,.941,ivory],.33],
  [[[0,-98,122,39],[-133,-179,253,77],[-259,-208,311,136],[-397,-119,307,148],[-443,43,272,118],[-423,178,232,66],[-465,283,182,5]],
    [0xc0441c,.19,0xf36619,.602,0xff8024,.695,ivory],1.42],
  [[[0,-82,129,34],[3,-88,218,104],[6,-69,284,70],[8,-56,309,3]],[ivory],1.08],
  [[[0,-69,136,36],[76,-148,227,58],[164,-254,293,104],[287,-316,292,128],[392,-338,267,96],[505,-408,219,5]],
    [0x454e68,.352,smoke,.661,0xd5d4d5,.832,ivory],1.27],
  [[[0,-88,138,29],[79,-152,223,22],[217,-248,234,18],[285,-394,219,16],[324,-467,216,21],[387,-495,204,44],[472,-487,200,3]],
    [0xb96231,.697,0x54313a],.23],
  [[[0,-74,129,23],[21,-85,224,78],[42,-143,258,65],[59,-198,262,4]],[cream],.96],
  [[[0,-78,137,34],[88,-155,219,32],[274,-168,235,26],[401,-85,223,22],[446,24,207,22],[453,98,188,42],[428,148,191,60],[428,216,164,4]],
    [gold,.713,0x763133,.826,0x91452c],.37],
  [[[0,-69,133,52],[-115,-144,243,57],[-262,-93,285,52],[-338,51,263,49],[-329,189,227,47],[-394,291,200,42],[-455,297,159,5]],
    [0xef781d,.14,coal,.196,0xf08423,.31,coal,.362,0xf58522,.477,coal,.527,0xf88825,.635,coal,.687,0xff9829,.786,coal,.845,0xffae53,.917,ivory],.36],
  null
]
export const tailWaves=tails.slice(0,-1).map(([path],id)=>{
  const {tempo,wag}=animalProfiles[id]
  let length=0
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    length+=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  }
  return new T.Vector4(tempo,wag*8.5,length*.001,Math.sign(path.at(-1)[0]))
})

function spine(rows,steps){
  const result=[],curve=new T.CatmullRomCurve3(rows.map(([x,y,z])=>new T.Vector3(x,y,z)))
  const side=new T.Vector3(0,1,0),dir=new T.Vector3()
  for(let j=0;j<=steps;j++){
    const t=j/steps
    const u=curve.getUtoTmapping(t)
    const p=curve.getPoint(u),d=curve.getTangent(u,dir)
    side.addScaledVector(d,-side.dot(d)).normalize()
    const n=new T.Vector3().crossVectors(side,d)
    const span=u*(rows.length-1),k=Math.min(rows.length-2,Math.floor(span)),w=span-k
    const a=rows[k][3],b=rows[k+1][3],prev=rows[Math.max(k-1,0)][3],next=rows[Math.min(k+2,rows.length-1)][3]
    const r=Math.max(2,a+w*.5*(b-prev+w*(2*prev-5*a+4*b-next+w*(3*(a-b)+next-prev))))
    result.push({p,side:side.clone(),n,r,t,tangent:d.clone()})
  }
  return result
}
function shadeAt(colors,t){
  let c=colors[0]
  for(let i=1;i<colors.length&&t>=colors[i];i+=2)c=colors[i+1]
  return c
}
function radial(row,a,radius){
  const p=row.p.clone().addScaledVector(row.side,Math.cos(a)*radius).addScaledVector(row.n,Math.sin(a)*radius)
  p.drift=row.t
  p.radial=Math.cos(a)
  p.blend=Math.sin(a)
  return p
}
function brush(q,id,rows,colors,texture,tiny){
  const long=texture>.67,tuft=id===7||id===9
  const amount=tiny?49:tuft?48:long?122:73
  const steps=rows.length-1
  for(let i=0;i<amount;i++){
    const phase=i*.618033989%1
    const rise=tuft?.745:.121
    const t=rise+phase*(.963-rise)
    const root=Math.min(steps-2,Math.floor(t*steps))
    const tip=Math.min(steps,root+(tiny?2:i%3+(long?4:3)))
    const theta=1.83143*i+.269*Math.sin(i*8.55)
    const radius=rows[root].r
    const broad=tuft?.239:long?.156:.105
    const pitch=(.22+.15*Math.sin(4.1*i))*(i%2?1:-1)
    const reach=(long?.107:tuft?.173:.068)*(.77+.32*Math.sin(7.13*i))
    const n=tiny?3:4
    const base=q.p.length/3
    for(let j=0;j<n;j++){
      const u=j/(n-1)
      const row=rows[Math.round(root+(tip-root)*u)]
      const w=broad*(1-.93*u*u)
      const first=base+j*3
      for(let k=-1;k<=1;k++){
        const a=theta+k*w+pitch*u*u
        const arc=.024*texture*(Math.sin(a*3+3.7*row.t)+.73*Math.cos(5*a-row.t*2.7))
        const h=reach*(u+.19*Math.sin(Math.PI*u))-.037-(1-u)*k*k*.076
        const pos=radial(row,a,Math.max(1,row.r*(1+arc)+radius*h))
        const c=shadeAt(colors,row.t+.01*Math.sin(a*7.36)-u*.013)
        q.vertex(pos,c,.788+.137*Math.cos(a)+.068*u+.079*(1-k*k))
        if(j&&k<1){
          const v=first+k+1
          q.ids.push(v-3,v,v+1,v-3,v+1,v-2)
        }
      }
    }
  }
  for(let i=0;i<amount*3;i++){
    const t=(i*.38196601)%1
    const k=Math.min(steps-1,Math.floor((tuft?.73+t*.258:.174+t*.786)*steps))
    const row=rows[k],a=i*2.4235
    const arc=.024*texture*(Math.sin(a*3+3.7*row.t)+.73*Math.cos(5*a-row.t*2.7))
    const w=1.58/Math.max(7,row.r),r=row.r*(1+arc)
    const first=q.p.length/3
    const c=shadeAt(colors,row.t+arc*.75)
    const tip=radial(row,a+.022,r+(long?6.97:3.72))
    tip.addScaledVector(row.tangent,(long?16.3:9.1)*(.82+.269*Math.sin(a)))
    q.vertex(radial(row,a-w,r-1.21),c,.774)
    q.vertex(tip,c,.988)
    q.vertex(radial(row,a+w,r-1.21),c,.846)
    q.ids.push(first,first+1,first+2,first+2,first+1,first)
  }
}

export function makeTail(quality,id){
  const [rows,bands,texture]=tails[id],q=new Tailor(quality)
  const tiny=rows.length===4
  const steps=tiny?q.steps(10,6,3):q.steps(40,20,9)
  const n=tiny?q.steps(13,8,5):q.steps(16,9,6)
  const spineRows=spine(rows,steps)
  const colors=bands.map((c,i)=>i%2?c:tone(c,29,.018,.843))
  for(let j=0;j<=steps;j++){
    const row=spineRows[j],pts=[]
    const start=q.p.length/3
    for(let i=0;i<n;i++){
      const a=i*tau/n
      const wave=Math.sin(3*a+3.7*row.t)+.73*Math.cos(5*a-row.t*2.7)
      const p=radial(row,a,row.r*(1+.024*texture*wave))
      const t=row.t+texture*.017*wave
      const c=shadeAt(colors,t)
      pts.push(p)
      q.vertex(p,c,(.833+.14*Math.cos(a)+.045*wave)*(.62+.38*Math.min(1,row.t*5)))
      if(j){
        const a=start+i,b=start+(i+1)%n
        q.ids.push(a-n,a,b,a-n,b,b-n)
      }
    }
    if(!j)for(let i=2;i<n;i++)q.ids.push(0,i-1,i)
    if(j===steps)q.face(colors.at(-1),pts.reverse(),.927)
  }
  const baseVertices=q.p.length/3
  if(q.high)brush(q,id,spineRows,colors,texture,tiny)
  const geometry=q.finish()
  const {travel,textile}=geometry.attributes
  const tangent=new T.BufferAttribute(new Int8Array(travel.array.buffer),3,true)
  const surface=geometry.attributes.normal,strand=new T.Vector3(),base=new T.Vector3()
  for(let i=0;i<travel.count;i++){
    const row=spineRows[Math.round(textile.getX(i)*steps)]
    const d=row.tangent
    tangent.setXYZ(i,d.x,d.y,d.z)
    if(i>=baseVertices){
      const x=textile.getY(i),z=textile.getW(i)
      strand.copy(row.side).multiplyScalar(x).addScaledVector(row.n,z)
      base.fromBufferAttribute(surface,i)
      if(base.dot(strand)<0)base.negate()
      strand.lerp(base,.229).normalize()
      surface.setXYZ(i,strand.x,strand.y,strand.z)
    }
  }
  geometry.setAttribute('travel',tangent)
  return geometry
}
