import * as T from 'three'
import {Tailor,cloth,contrast,trim,hide,stripe,metal,silk,flying,tint,shadow,thread} from './animal-tailor.js'
import {tau} from './suit-geometry.js'

const weave=[
  [414,594,193,3,-1],[422,613,214,3,1],[469,614,179,2,-1],[473,606,195,2,1],
  [446,618,207,3,-1],[436,631,208,3,1],[428,615,209,3,-1],[474,617,195,2,1],
  [418,614,217,3,1],[441,602,183,2,-1],[468,611,198,2,-1],[462,620,194,2,-1]
]

function coiled(q,id){
  const [low,high,radius,turns,direction]=weave[id]
  const n=q.steps(38,15),edges=[]
  const compact=id===0||id===2||id===9||id===11
  const rows=q.high?
    [[0,-24,.41],[.061,-10,.562],[.166,-2,.776],[.329,2,.938],[.475,.8,.939],[.69,2,.997],[.879,-2,.913],[.951,-9,.632]]:
    [[0,-13,.638],[.207,-1,.846],[.68,1,.99],[.94,-6,.866]]
  for(let k=0;k<turns;k++){
    for(let j=0;j<rows.length;j++){
      const [t,offset,shade]=rows[j],pts=[]
      for(let i=0;i<n;i++){
        const a=tau*i/n,u=Math.sin(a),v=Math.cos(a),front=Math.max(v,0),phase=1.301*id
        const bend=front**2
        const lower=low+47*(1-bend)+13*Math.cos(a*2+phase)
        const top=high+27*(1-bend)+10*Math.sin(2*a+.37*phase)
        const spread=(top-lower)/turns
        const swing=.424*Math.tanh(direction*2.17*Math.sin(a*2)*front+.513*Math.sin(a*2+phase))
        const anchor=l=>lower+spread*(l+(l>0&&l<turns?(l===1?1:-1)*swing:0))
        const y=anchor(k)*(1-t)+anchor(k+1)*t
        const relief=Math.cos(a*3+phase-.514*k+.76*t)
        const pucker=Math.max(0,Math.cos(a*6+phase+k*.92-t*1.64))**6
        const rolls=1-(k+t)/turns
        const r=radius+offset+5.54*relief-4.9*pucker+Math.sin(a+phase)*4.7
        const drop=compact?32:17
        const z=v<0?r-23:r+front*(drop*rolls+4.3*relief)
        const fluting=q.high?1.941*Math.sin(t*8.74+1.33*relief+2*a)*Math.sin(Math.PI*t):0
        const p=new T.Vector3(u*(r+fluting),y+3.12*relief+1.51*pucker,-v*(z+fluting))
        p.shade=.961+.091*relief-.089*pucker+fluting*.039
        pts.push(p)
      }
      if(q.high&&j===2&&k<2)edges.push(pts)
      if(!k&&!j)q.face(silk,pts,.43)
      q.grid(silk,pts,shade,k>0||j>0)
    }
  }
  const rim=[]
  for(let i=0;i<n;i++){
    const a=tau*i/n,u=Math.sin(a),v=Math.cos(a)
    rim.push(new T.Vector3(u*(radius-38),high+64-22*Math.max(v,0)+7*Math.sin(a*2),-v*(radius-51)))
  }
  q.grid(silk,rim,.695)
  q.face(silk,rim.reverse(),.68)
  for(const ring of edges){
    const line=[]
    for(let i=0;i<=n;i++){
      const a=tau*i/n,point=ring[i%n]
      line.push([point.x+Math.sin(a)*1.18,point.y,point.z-Math.cos(a)*1.18])
    }
    q.cord(tint(silk,.731),line,2.04,4)
    q.stitch(tint(thread,.644),line.map(([x,y,z])=>[x*1.008,y+1.678,z*1.008]),1.478,16.21)
  }
}

function standing(q,c,accent,high){
  const n=q.steps(42,19)
  const edge=high?.263:.226
  function strip(color,section){
    for(let i=0;i<=n;i++){
      const a=edge+(tau-2*edge)*i/n,u=Math.sin(a),v=Math.cos(a)
      const rise=1-Math.max(0,v)**3.14
      const pts=[]
      for(const [f,depth,shade] of section){
        const arc=3.3*Math.cos(a*3-1.16*f)
        const r=(high?214:193)+f*(high?33:47)+depth+arc
        const z=(high?223:211)+f*17+depth+arc
        const y=high?366+rise*107+f*(51+148*rise):381+rise*92+f*(93+68*rise)
        const p=new T.Vector3(u*r*(.887+.113*f),y+arc,-v*z)
        p.shade=shade
        pts.push(p)
      }
      if(i===0)q.face(color,pts,.824)
      q.grid(color,pts,1,i>0)
      if(i===n)q.face(color,pts.reverse(),.854)
    }
  }
  strip(c,[[1,-7,.951],[.969,0,1],[.867,3,.966],[.574,2,.885],[.281,0,.942],[0,-3,.571],[0,-22,.477],[.716,-25,.591],[.961,-23,.727]])
  strip(accent,[[.869,3,.817],[.849,5,1],[.726,5,.997],[.709,3,.771],[.709,-4,.674],[.869,-4,.672]])
}

function streamer(q,id,short=false){
  const width=short?110:id===8?159:id===5?103:125
  const sign=id===5||id===8?1:-1
  const len=short?.756:id===6?.64:id===4?.938:1
  const count=q.steps(22,11,5),across=q.steps(6,4,2)
  const first=q.p.length/3
  const divisions=across*2+2
  const drop=id===8?202:id===6?117:short?99:24
  const cords=[],edges=[[],[]]
  for(let j=0;j<=count;j++){
    const t=j/count
    const x=sign*(78+len*456*t)
    const y=559+(short?-22:0)+t*(65-drop)+Math.sin(t*6.33+2)*t*(short?25:52)
    const z=129+212*Math.sin(t*1.436)+t*(short?89:26)
    const w=width*(.48+.52*Math.sqrt(t))
    const twist=.34+.31*Math.cos(t*5.23)+.674*t+(short?.65:0)
    const ring=[],shade=[]
    for(let i=0;i<divisions;i++){
      const edge=i<=across?1:-1
      const s=(i<=across?i:2*across+1-i)/across,u=2*s-1
      const fold=(u*u-.43)*12+5.5*Math.cos(4.4*u-5.61*t)
      const b=fold+edge*(short?4:5.4)
      const p=new T.Vector3(x+sign*t*(10*Math.sin(2.4*u+t*8)-u*13)-sign*5*u,
        y+.5*w*u*Math.cos(twist)+b*Math.sin(twist),z+.5*w*u*Math.sin(twist)-b*Math.cos(twist))
      p.drift=t
      if(q.high&&(i===0||i===across))edges[Number(i===across)].push(p)
      ring.push(p)
      shade.push((.84+.16*t)*(.933+.063*Math.sin(2.39*u-6.81*t))*(i===1||i===across-1?.913:1))
    }
    const c=t>=.908&&t<.968?tint(flying,.618):flying
    if(sign>0){ring.reverse();shade.reverse()}
    for(let i=0;i<divisions;i++){
      q.vertex(ring[i],c,shade[i])
      if(j){
        const a=first+j*divisions+i,b=first+j*divisions+(i+1)%divisions
        q.ids.push(a-divisions,a,b,a-divisions,b,b-divisions)
      }
    }
    if(j===count||j===0){
      if(j===count)cords.push(...ring)
      for(let i=0;i<across;i++){
        const a=first+j*divisions+i,b=a+1,d=first+(j+1)*divisions-i-1
        if(j)q.ids.push(a,d,b,b,d,d-1)
        else q.ids.push(a,b,d,b,d-1,d)
      }
    }
  }
  if(q.high&&!short)for(const line of edges){
    const offset=q.p.length/3
    q.cord(tint(flying,.647),line.map(p=>p.toArray()),2.97,4)
    const end=q.p.length/3
    for(let j=offset;j<end;j++)q.tex[4*j]=Math.max(0,Math.min(1,(Math.floor((j-offset)/4)-1)/count))
  }
  if(q.high&&id===8&&!short){
    for(let i=0;i<across;i++){
      const p=cords[i],k=q.tex.length
      const fringe=33+Math.sin(i*2.47)*6
      q.pipe(flying,[[p.x,p.y,p.z],[p.x+fringe*.6,p.y-11,p.z+7],[p.x+fringe,p.y-26,p.z+2,2.5]],6,5)
      for(let j=k;j<q.tex.length;j+=4)q.tex[j]=1
    }
  }
}
function knotWing(q,s){
  const steps=q.steps(15,7),across=q.steps(12,6)
  const color=flying
  for(let i=0;i<=steps;i++){
    const t=i/steps
    const x=-201-t*(s>0?232:256)
    const y=554+8*s+54*t+Math.sin(t*2.14)*s*78
    const z=-76+84*t+23*Math.sin(t*5.2+s)
    const wave=Math.sin(t*Math.PI)
    const h=6+21*(1-t)+wave*34
    const d=4+wave*15
    const pts=[]
    for(let j=0;j<across;j++){
      const a=tau*j/across,u=Math.cos(a),v=Math.sin(a)
      const p=new T.Vector3(x+u*wave*13,y+u*h+v*7,z+v*d+u*wave*s*19)
      p.drift=t
      p.shade=.847+.137*u+.043*Math.cos(3*a+5*t)
      pts.push(p)
    }
    if(!i)q.face(color,pts,.637)
    q.grid(color,pts,.85+.15*wave,i>0)
    if(i===steps)q.face(color,pts.reverse(),.751)
  }
}
function bandana(q,id){
  const scarf=id===7
  const rows=[[462,343,316],[480,387,332],[519,403,337],[548,386,333],[565,371,314]]
  q.loft(silk,rows,q.steps(32,14,7),.931,(p,a,j,u,v)=>{
    const front=Math.max(0,v),pleat=Math.cos(4*a-.64*j)
    p.y-=Math.pow(front,5.4)*(scarf?122:94)*(1-j*.181)+Math.sin(2*a+.37*j)*9
    p.z-=front*(62-9*j+pleat*7)
    p.shade=.813+.142*pleat
  })
  coiled(q,id)
  if(!scarf){
    for(const s of [-1,1])knotWing(q,s)
    q.oval(tint(silk,.72),-212,561,-69,109,119,124)
    q.oval(silk,-217,563,-86,73,113,104)
  }
}
function hood(q,id){
  const c=id===6?contrast:cloth
  q.loft(c,[[348,261,151,149],[387,376,211,163],[449,429,288,112],[521,459,352,54],[549,409,327,51],[558,350,286,46]],
    q.steps(26,14,8),.943,(p,t,j,u,v)=>{
      p.y-=Math.max(0,-v)*Math.cos(1.52*u)*31*(1-j*.15)
      p.z+=Math.sin(4*t-j*.54)*11
    })
  if(q.high){
    q.cord(tint(c,.597),[[0,329,218],[0,369,264],[0,431,264],[0,452,249],[0,507,218]],3.372)
    for(const s of [-1,1]){
      const x=102*s
      q.oval(metal,x,472,-176,24,21,12,8)
      q.pipe(thread,[[x,475,-180],[s*96,443,-195],[s*83,382,-208],[s*70,341,-217]],4.2,6)
      q.pad(trim,s*69,336,-217,11,27,12,4,-3,0,-s*9)
    }
  }
}
export function makeRuff(quality,id){
  const q=new Tailor(quality)
  if(q.far){
    q.loft(silk,[[468,383,359],[544,459,409],[624,386,347]],8,.913)
    if([0,4,5,8].includes(id))streamer(q,id)
    return q.finish()
  }
  q.loft(tint(silk,.714),[[433,307,264],[559,305,268],[639,292,252],[685,226,196]],q.steps(17,9))
  if(id===7||id===10)bandana(q,id)
  else if(id===3||id===11){
    hood(q,id)
    if(id===11)standing(q,contrast,shadow,false)
    coiled(q,id)
  }else if(id===9){
    standing(q,hide,trim,false)
    coiled(q,id)
  }else if(id===2){
    standing(q,cloth,trim,false)
    coiled(q,id)
  }else{
    if(id===0)standing(q,hide,stripe,true)
    if(id===6)hood(q,id)
    coiled(q,id)
    if(id!==1){
      streamer(q,id)
      if(q.high&&id!==6&&id!==8)streamer(q,id,true)
    }
  }
  return q.finish()
}
