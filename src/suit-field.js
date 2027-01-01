import {Vector3,CatmullRomCurve3} from 'three'
import {tone,skin,patch,nickel,steel,thread} from './suit-geometry.js'

const scarf=tone(0xfffdfd,14,.011,.67)
const selvage=tone(0xd1c7c7,14,.026,.58)
const plate=tone(0xfffdff,15,.085,.521)
const insetSeam=tone(0xd1c5d8,16,.028,.61)
const edging=tone(0xeee5fb,15,.095,.422)
const webbing=tone(0xcfc8e0,15,.021,.703)
const liner=tone(0x453653,0,.075,.49)
const leather=tone(0x30273c,0,.076,.482)
const ceramic=tone(0x6d617b,0,.22,.375)
export const jersey=tone(0xfffeff,16,.008,.704)
const pair=[-1,1]

function badge(q,c,x,y,z,w,h,d,r,bow=.00081){
  const depth=Math.min(d*.48,r*.61)
  const rings=q.high&&w>43?[[depth,0,.97],[depth*.27,depth*.27,1.12],[0,depth,1],[0,d,.82]]:
    [[depth,0,1],[0,depth,1],[0,d,.83]]
  const count=q.high?(w>100?3:w>43?2:1):1
  for(let i=0;i<rings.length;i++){
    const [inset,layer,light]=rings[i],pts=[]
    for(let corner=0;corner<4;corner++)for(let j=0;j<=count;j++){
      const a=-(corner+j/count)*Math.PI*.5
      const u=(corner===0||corner===3?1:-1)*(w*.5-r)+(r-inset)*Math.cos(a)
      const v=(corner===0||corner===1?-1:1)*(h*.5-r)+(r-inset)*Math.sin(a)
      pts.push(new Vector3(x+u,y+v,z+layer+bow*x*(x+2*u)))
    }
    if(!i)q.face(c,pts)
    q.grid(c,pts,light,i>0)
    if(i===rings.length-1&&d>18)q.face(c,pts.reverse(),.8)
  }
}

function wrap(q){
  const folds=[
    [171,227,196,-20,0,.72],[184,268,229,-17,0,.86],[195,287,236,-18],
    [203,286,238,-19],[212,274,231,-18,0,.83],[219,286,242,-15],
    [228,295,249,-11],[241,291,249,-7],[247,275,233,-9,0,.76],
    [253,284,238,-6],[262,289,248,-3],[276,283,248,0],[288,268,232,3],
    [296,247,212,3],[298,211,185,4],[296,158,153,3],[278,136,130,3,0,.73]
  ]
  const rows=q.high?folds:folds.filter((_,i)=>(q.far?[0,2,11,14,16]:[0,2,4,6,8,10,12,14,16]).includes(i))
  const bias=[]
  q.loft(scarf,rows,q.high?32:q.far?8:14,.928,(p,a,i,u,v)=>{
    const t=(p.y-170)/128
    const drift=Math.sin(2*a+3.57*t)*5.1+3.2*Math.cos(3*a-2.9*t)
    p.y+=17-15*v+u*(18-43*t)+drift
    p.z+=3.8*Math.sin(4*a+t*2.2)+4.2*u
    p.x+=4.6*Math.sin(2*a+t*1.13)
    p.shade=(.96+.078*Math.sin(5*a-3*t))*(i===4||i===8?.76:1.)
    if(q.high&&i===3)bias.push([p.x+u,p.y,p.z-v])
  })
  if(q.high)q.pipe(selvage,[...bias,bias[0]],2.57,5)
}

function train(q,short){
  const nodes=short?[[-62,262,65],[-114,270,125],[-146,259,202],[-188,207,247],[-242,193,284],[-299,200,296]]:
    [[-58,278,64],[-95,293,148],[-133,276,222],[-192,235,284],[-244,232,328],[-309,252,365],[-386,229,390],[-453,183,409]]
  const curve=new CatmullRomCurve3(nodes.map(v=>new Vector3(...v)))
  const path=q.high?(short?11:16):q.far?4:6
  const cross=q.high?[-1,-.92,-.59,-.13,.42,.91,1]:q.far?[-1,1]:[-1,-.37,.42,1]
  const origin=new Vector3(),axis=new Vector3(),up=new Vector3(),facing=new Vector3()
  for(let i=0;i<=path;i++){
    const t=i/path
    curve.getPoint(t,origin)
    curve.getTangent(t,axis)
    up.set(.21*Math.sin(4*t),1,.61*Math.cos(t*4.5))
    up.addScaledVector(axis,-axis.dot(up)).normalize()
    facing.crossVectors(axis,up)
    const width=(short?23:38)*(1-.38*t+.22*Math.sin(Math.PI*t))
    const points=[],lane=[]
    for(const side of pair){
      for(let j=0;j<cross.length;j++){
        const u=cross[side===-1?cross.length-1-j:j]
        const fold=3.8*Math.sin(u*4.6+4*t)+1.7*Math.cos(8*u-5*t)
        const tip=i===path?u*9-11*(1-u*u):0
        const p=origin.clone().addScaledVector(up,width*u).addScaledVector(facing,fold+side*1.82).addScaledVector(axis,tip)
        p.shade=(Math.abs(u)>.9?.83:1.09)+.094*Math.sin(u*4.6+4*t)
        points.push(p)
        lane.push(u)
      }
    }
    const base=q.tex.length
    q.grid(scarf,points,1,i>0)
    if(i===path)q.face(scarf,points.reverse(),.72)
    for(let n=base;n<q.tex.length;n+=4){
      const id=(n-base)/4
      q.tex[n]=t
      q.tex[n+1]=lane[id<lane.length?id:lane.length*2-1-id]
      q.tex[n+3]=0
    }
  }
}

function harness(q,s){
  const anchors=[[115,79,-182],[115,142,-169],[125,186,-132],[136,222,-88],[139,241,-33],[139,244,20],
    [133,229,76],[127,199,111],[125,134,133],[124,22,145]]
  const section=q.high?[[-28,-5],[-29,3],[-26,8],[-21,9],[-17,7],[0,7],[17,7],[21,9],[26,8],[29,3],[28,-5]]:
    [[-27,-5],[-27,7],[27,7],[27,-5]]
  const axis=new Vector3(),up=new Vector3(),across=new Vector3()
  const bound=[[],[]]
  const path=anchors.map(([x,y,z])=>new Vector3(x*s,y,z))
  for(let i=0;i<path.length;i++){
    axis.subVectors(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)]).normalize()
    up.set(0,axis.z,-axis.y).normalize()
    across.crossVectors(up,axis)
    const pts=section.map(([x,y])=>{
      const p=path[i].clone().addScaledVector(up,y).addScaledVector(across,x)
      p.shade=Math.abs(x)>21?.88:1.15
      return p
    })
    q.grid(webbing,pts,1,i>0)
    if(q.high)for(const [j,lane] of bound.entries()){
      lane.push(path[i].clone().addScaledVector(up,9.2).addScaledVector(across,j?20:-20).toArray())
    }
  }
  badge(q,leather,s*122,157,-181,55,70,31,11)
  if(q.high){
    for(const hem of bound){
      q.pipe(edging,hem,2.24,5)
      q.stitch(thread,hem.slice(0,4).map(([x,y,z])=>[x,y,z-2.6]),1.21,6.7)
    }
    badge(q,ceramic,s*122,158,-185,45,59,12,8)
    badge(q,plate,s*122,159,-188,35,47,6,6)
  }
  badge(q,patch,s*122,166,-192,25,15,6,3)
  if(q.high){
    for(const v of pair){
      q.pipe(nickel,[[s*122+17*v,136,-188+s*3.2*v],[s*122+17*v,136,-192+s*3.2*v]],3.72,7)
      q.block(steel,s*122+v*7,148,-178+1.4*s*v,16,4,5,0,11*s,-18*v)
    }
    q.block(leather,s*116,107,-187,51,11,9,0,7*s)
    q.block(nickel,s*116,107,-193,31,5,4,0,7*s)
  }
}

function carrier(q,outer){
  const rows=[[-99,212,-131],[-91,270,-152],[-74,303,-163],[-38,324,-168],[41,336,-169],
    [69,328,-170],[94,300,-169],[117,256,-166],[142,229,-161],[154,197,-154],[158,151,-141]]
  const layers=q.high?rows:rows.filter((_,i)=>[0,2,4,6,8,10].includes(i))
  const depth=outer?82:41
  const shape=layers.map(([y,w,z])=>{
    const lift=outer?10:0
    return [outer?y:.94*y,w-(outer?0:15),depth,z+depth*.5+lift]
  })
  q.loft(outer?webbing:plate,shape,q.high?20:10,.518,(p,t,i,u,v)=>{
    p.z+=.00059*p.x*p.x
    p.shade=1+.089*v-.063*u*u
  })
  q.pending.pop()
}

function vest(q){
  if(q.far){
    q.loft(plate,[[-84,279,99,-113],[126,320,98,-104],[173,234,75,-98]],7,.52)
    q.block(patch,0,113,-153,155,22,8)
    return
  }
  carrier(q,true)
  if(q.high)carrier(q,false)
  for(const s of pair){
    harness(q,s)
    if(q.high){
      q.pipe(edging,[[s*79,151,-150],[s*108,133,-153],[s*118,107,-157],[s*146,78,-151],[s*155,47,-143],
        [s*150,-35,-141],[s*139,-66,-138],[s*118,-84,-144],[s*78,-90,-149]],2.6,6)
      q.pipe(plate,[[s*130,-33,-117],[s*166,-35,-88],[s*181,-29,-39],[s*181,-24,22],[s*153,-19,83],[s*115,-17,110]],18,8)
      q.pipe(edging,[[s*130,-57,-117],[s*163,-58,-87],[s*178,-55,-39],[s*178,-52,22],[s*151,-46,83],[s*115,-45,110]],10,6)
    }
  }
  badge(q,leather,0,104,-184,172,56,15,12)
  badge(q,patch,0,111,-188,144,16,6,5)
  badge(q,ceramic,0,94,-186,96,6,3,2)
  if(q.high){
    for(const s of pair){
      q.pipe(nickel,[[64*s,94,-180],[64*s,94,-185]],4.15,7)
      const end=70*s
      q.stitch(thread,[[0,141,-162],[end*.5,141,-161],[end,141,-159]],1.5)
      q.block(steel,s*30,94,-187,31,1.8,2,0,s*3)
      q.block(nickel,6*s,94,-189,11,4,3,0,0,s*22)
    }
  }
  for(const i of [-1,0,1]){
    const x=i*90
    badge(q,plate,x,-13,-202,85,143,91,16)
    badge(q,edging,x,29,-210,86,54,34,13)
    if(q.high)badge(q,liner,x,-29,-206,21,68,12,6)
    badge(q,leather,x,6,-215,36,27,15,6)
    if(q.high){
      badge(q,nickel,x,9,-218,23,6,5,2)
      badge(q,steel,x,-55,-209,14,8,4,3)
      const face=(u,y,z=-211.4)=>[x+u,y,z+.00081*x*(x+2*u)]
      for(const s of pair){
        q.pipe(webbing,[face(s*39,-2,-199),face(s*39,-59,-201),face(s*33,-72,-202),face(s*23,-80,-202),face(0,-80,-202)],2.8,5)
        q.stitch(thread,[face(s*31,-6,-203),face(s*31,-56,-203),face(s*26,-68,-203),face(s*19,-72,-203),face(0,-72,-203)],1.2)
        q.stitch(thread,[face(s*32,44),face(s*32,19),face(s*21,15)],1.28)
        q.block(ceramic,...face(s*8,34,-211),18,5,3,0,x*.091,s*22)
      }
      q.stitch(thread,[face(-32,46),face(32,46)],1.28,5.8)
    }
  }
}

export function fieldBody(q){
  q.loft(skin,[[192,134,120,1],[278,134,120,-2],[325,126,118,-3],[386,115,108,0]],q.high?22:q.tiny,.97)
  const cut=[[-214,367,226,6],[-185,369,236,4],[-163,355,228,5],[-133,350,224,4],
    [-115,357,236,4],[-73,370,247,1],[-30,391,267,0],[18,411,279,-5],
    [64,419,289,-7],[102,430,294,-5],[148,447,266,1],[181,449,234,3],
    [207,415,209,3],[228,356,186,5],[249,237,157,6],[256,170,145,8]]
  const rows=q.high?cut:cut.filter((_,i)=>(q.far?[0,3,9,11,14]:[0,1,3,5,7,9,10,11,13,15]).includes(i))
  q.loft(jersey,rows,q.high?28:q.size,.839,(p,t,i,u,v)=>{
    const fold=Math.sin(3*t+p.y*.067)+.5*Math.sin(6*t-p.y*.058)
    const amount=p.y>146?1.6:3.13
    p.x+=u*amount*fold
    p.z-=v*amount*fold
    p.y-=Math.max(0,p.y-164)*.213*u*u
    p.shade=.988+.072*fold
  })
  if(q.high){
    for(const s of pair){
      q.pipe(insetSeam,[[s*78,-209,-104],[s*90,-184,-106],[s*94,-151,-100],[s*104,-114,-103],[s*128,-71,-94],[s*161,-38,-78]],3.15,5)
      q.pipe(insetSeam,[[0,-181,-113],[s*47,-181,-111],[s*83,-181,-106],[s*119,-181,-92]],2.34,5)
    }
  }
  vest(q)
  for(let i=0;i<q.tex.length;i+=4)if(q.tex[i+2]!==6)q.tex[i+3]=2
  wrap(q)
  train(q,false)
  if(q.detail)train(q,true)
  return q.finish()
}
