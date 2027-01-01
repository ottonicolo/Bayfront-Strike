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
  if(q.high&&texture>.7){
    const count=tiny?6:12
    for(let j=1;j<steps-1;j+=tiny?2:4)for(let i=0;i<count;i++){
      const a=tau*(i/count+.47*j)+.079*Math.sin(i*21.7)
      const length=tiny?3:5+((j+i)%3),end=Math.min(steps,j+length),start=spineRows[j]
      for(let k=j;k<=end;k++){
        const row=spineRows[k],u=(k-j)/(end-j)
        const extent=(tiny?.75:.41)*(.65+.35*Math.sin(u*Math.PI)-.61*u*u)
        const first=q.p.length/3
        for(let h=-1;h<=1;h++){
          const t=a+extent*h-.09*u
          const c=shadeAt(colors,row.t+.008*Math.cos(t*6))
          const step=(.084*texture+.033*Math.cos(i*5.23))*(1-.851*h*h)
          const p=radial(row,t,row.r*(.95+.072*u)+start.r*(step*u-.01))
          q.vertex(p,c,.838+.143*Math.cos(t)+.097*(1-h*h))
          if(k>j&&h<1){
            const a=first+h+1
            q.ids.push(a-3,a,a+1,a-3,a+1,a-2)
          }
        }
      }
    }
  }
  const geometry=q.finish()
  const {travel,textile}=geometry.attributes
  const tangent=new T.BufferAttribute(new Int8Array(travel.array.buffer),3,true)
  for(let i=0;i<travel.count;i++){
    const row=spineRows[Math.round(textile.getX(i)*steps)]
    const d=row.tangent
    tangent.setXYZ(i,d.x,d.y,d.z)
  }
  geometry.setAttribute('travel',tangent)
  return geometry
}
