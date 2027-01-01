import {Vector3} from 'three'
import {Tailor,contrast,trim,hide,trouser,shoe,rib,stripe,metal,badge,paw,seam,sole,thread,silver,dark,sides,tint} from './animal-tailor.js'

export function makeBelt(quality,id){
  const q=new Tailor(quality)
  const gold=id===1,sport=id===2
  const loop=gold?trim:sport?contrast:hide
  q.puff(trouser,[[-191,213,198,6],[-173,332,259,6],[-128,433,335,8],[-76,471,369,3],[-6,449,356],[70,408,333]],.48,.848)
  q.band(hide,0,485,390,68,0,.808)
  if(!q.detail){
    q.block(metal,0,0,-203,102,55,36)
    return q.finish()
  }
  q.buckle(metal,0,0,-208,114,70)
  if(!gold){
    q.pad(id===3?trim:metal,12,1,-217,75,47,21,8)
    q.pad(hide,23,1,-231,33,10,8,4)
  }
  for(const s of sides){
    q.pad(loop,s*(gold?149:99),0,gold?-167:-191,gold?54:27,83,32,7,0,-s*(gold?28:16))
    q.pad(loop,s*154,0,167,44,84,33,8,0,180+s*28)
    if(!gold&&!sport)q.pocket(id===3?contrast:hide,s*219,-42,-97,142,133,87,-s*59,0,id===3?2:0)
    else q.pad(loop,s*236,-2,-48,54,81,37,8,0,-s*79)
  }
  if(q.high){
    q.collarStitch(tint(thread,.63),21,489,394,0,96,.808,2.82)
    q.collarStitch(tint(metal,.67),-21,490,394,0,96,.808,2.35)
    q.arc(tint(hide,.51),-24,489,392,0,0,2.1,-.5,.5,.808)
    q.pipe(tint(trouser,.608),[[0,-31,-186],[0,-93,-181],[0,-149,-151],[0,-166,-135]],3.16)
    q.stitch(thread,[[6,-34,-187],[6,-93,-182],[6,-149,-152]],1.27,8.4)
    if(!gold&&!sport){
      q.pipe(trim,[[-135,-22,-192],[-145,-44,-196],[-147,-96,-195],[-132,-111,-194],[-118,-105,-193],[-127,-56,-192],[-135,-22,-192]],6.62,8)
      q.pad(metal,-143,-36,-192,28,21,21,5,0,19)
    }
  }
  return q.finish()
}

export function makeTrouser(quality,id){
  const q=new Tailor(quality),baggy=id===3||id===6
  const w=baggy?263:246
  q.puff(trouser,q.far?
    [[-394,124,132],[-299,215,215],[-61,241,269],[38,186,173]]:
    [[-402,71,79],[-389,138,140],[-359,176,176],[-321,187,192],[-293,198,207],[-267,w-13,227],[-251,w-20,219],
      [-205,w,244],[-129,w+8,273],[-68,w+6,276],[0,217,241],[53,149,168],[72,49,52]],1.34,.887,q.steps(18,9))
  if(!q.detail)return q.finish()
  if([0,1,3,6].includes(id)){
    const w=id===1?107:139
    q.pocket(id===3?contrast:id===6?trim:hide,0,-204,-123,w,id===3?107:127,51,0,0,id===6?2:id===1?1:0)
    if(id===1||id===3)q.band(hide,-93,252,279,31)
    if(id===6)q.pad(hide,1,-102,-148,96,31,15,8)
  }else if(id===2||id===5||id===7){
    q.belt(id===7?badge:contrast,[[0,-328,-109],[0,-210,-126],[0,-128,-141],[0,-29,-137]],id===2?47:76,14)
    q.belt(id===7?trim:stripe,[[0,-316,-119],[0,-214,-137],[0,-126,-153],[0,-62,-148]],id===5?23:12,9)
    if(id===5)q.band(hide,-170,252,276,39)
    if(id===7)q.pad(contrast,0,-194,-138,89,72,24,16,-7)
  }else{
    for(const y of [-225,-173])q.band(y===-225?trim:hide,y,249,271,33)
    q.pad(hide,0,-195,-136,88,111,37,13)
    q.pad(stripe,0,-195,-158,56,18,12,4)
  }
  if(q.high)for(const s of sides){
    q.cord(tint(trouser,.593),q.panelLine(s*2.137,2,10,.72),2.18)
    q.cord(tint(trouser,.662),q.panelLine(s*6.12,2,10,.91),2.271)
    q.stitch(tint(trouser,1.27),q.panelLine(s*2.271,2,10,1.36),1.83,9.8)
  }
  return q.finish()
}
export function makeCuff(quality,id){
  const q=new Tailor(quality),guard=id!==0&&id!==2
  const deep=id===2||id===4?206:221
  q.puff(trouser,q.far?[[-334,124,131],[-219,186,201],[-61,221,220],[66,135,144]]:
    [[-332,89,91],[-294,93,99],[-239,97,103],[-197,102,109],[-155,137,140],[-141,deep-34,188],[-132,deep+3,222],
      [-111,deep-6,211],[-86,deep,213],[-36,deep+5,225],[13,216,227],[37,215,218],[48,201,209],[64,173,169],[79,83,99]],1.11,.903,q.steps(17,9))
  if(q.far)q.band(rib,-157,174,181,44)
  else q.loft(rib,[[-187,115,119],[-168,167,174],[-158,180,186],[-134,187,193]],q.steps(19,10),.933)
  if(q.high)q.loft(tint(trouser,.815),[[16,214,222],[22,231,237],[31,232,239],[45,228,235],[51,211,218]],18,.912)
  if(guard){
    const w=id===4?130:147,h=id===3?96:id===7?163:119
    q.pad(dark,0,-46,-99,w+18,h+18,52,26,-8)
    q.pad(id===1||id===3?trim:id===7?badge:hide,0,-46,-117,w,h,47,22,-8)
    if(q.detail){
      if([4,5,6,7].includes(id)){
        q.pad(id===6?contrast:trim,0,-39,-140,w*.647,id===7?41:15,10,7,-9)
        if(id!==6)q.pad(contrast,0,-67,-137,w*.497,8,9,5,-9)
      }
      if(q.high){
        const panel=id===1||id===3?trim:id===7?badge:hide
        for(const sign of sides){
          const x=sign*w*.363
          q.cord(tint(panel,.537),[[x,-46+h*.288,-144],[x,-46-h*.295,-137]],2.12,4)
          q.stitch(tint(thread,.62),[[x-sign*4,-46+h*.28,-144],[x-sign*4,-46-h*.26,-137]],1.36,7.19)
        }
        for(const k of [-1,0,1])q.cord(tint(panel,.71),[[-w*.262,-45+k*9,-142+k],[0,-49+k*9,-142+k],[w*.262,-45+k*9,-142+k]],1.847,4)
      }
      q.stitch(tint(trouser,.771),[[-43,-86,-137],[43,-86,-137]],1.55,7.3)
    }
  }else if(q.high){
    for(const s of sides)q.cord(tint(trouser,.718),q.panelLine(s*1.927,5,11,.89),2.38,5)
    if(id===2)q.band(contrast,-143,208,216,19)
  }
  return q.finish()
}

function bare(q){
  q.loft(paw,[[-124,166,277,-52],[-107,201,312,-55],[-72,221,315,-56],[-39,218,277,-29],[-21,204,250,-21],[17,179,204,-11],[81,167,179],[130,174,181],[161,172,168],[174,141,149]],q.steps(18,11,7),.87)
  if(q.detail){
    for(let j=-1;j<=1;j++){
      const x=65*j,z=-167+24*j*j
      q.loft(paw,[[-121,41,68,z,x],[-113,71,103,z,x],[-99,82,126,z,x],[-79,86,129,z,x],[-65,84,126,z+2,x],[-42,76,107,z+17,x],[-25,61,93,z+42,x],[-14,31,38,z+55,x]],q.steps(14,7),.931)
    }
    q.loft(rib,[[106,161,167],[114,187,196],[125,199,206],[160,197,204],[177,173,182]],q.steps(18,10),.884)
    if(q.high){
      q.band(tint(rib,.71),127,201,208,9)
      q.collarStitch(thread,147,201,208,0,42,.887)
      for(const s of sides){
        const path=[[s*31,-109,-193],[s*33,-91,-199],[s*33,-72,-202],[s*37,-49,-185],[s*42,-28,-169]]
        q.cord(tint(paw,.613),path,1.461)
      }
    }
  }
}

const profile=[
  [-83,209,348,-59],[-71,216,359,-63],[-58,216,359,-64],[-42,214,350,-60],[-29,211,335,-55],
  [-17,209,313,-48],[0,205,283,-37],[17,202,251,-25],[42,192,217,-13],[66,184,196,-5],[87,189,196,-4]
]
const outsole=[[-121.5,186,308,-55],[-121,199,333,-57],[-116,213,351,-58],[-107,222,364,-60],[-87,223,369,-61],[-74,220,365,-61],[-68,211,351,-61]]
const power=v=>Math.abs(v)<1e-7?0:Math.sign(v)*Math.abs(v)**.834
function lastAt(rows,y){
  let i=1
  while(i<rows.length-1&&rows[i][0]<y)i++
  const lo=rows[i-1],hi=rows[i]
  const t=Math.max(0,Math.min(1,(y-lo[0])/(hi[0]-lo[0])))
  return [(lo[1]+t*(hi[1]-lo[1]))*.5,(lo[2]+t*(hi[2]-lo[2]))*.5,lo[3]+t*(hi[3]-lo[3])]
}
function onShoe(rows,t,y,bias=0){
  const [w,d,z]=lastAt(rows,y)
  return new Vector3(power(Math.sin(t))*(w+bias),y,z-power(Math.cos(t))*(d+bias))
}
function instep(rows,x,y,bias=0){
  const [w,d,z]=lastAt(rows,y)
  return [x,y,z-d*Math.pow(Math.max(0,1-Math.abs(x/w)**(2/.834)),.417)-bias]
}
function patch(q,c,rows,n,m,coordinates){
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const [t,y,bias,brightness=1]=coordinates(i/n,j/m)
    const v=onShoe(rows,t,y,bias)
    const a=q.vertex(v,c,brightness)
    if(j&&i<n)q.ids.push(a-n-1,a,a+1,a-n-1,a+1,a-n)
  }
}
function tread(q,id){
  const sport=id===3
  const n=q.steps(28,12,8)
  q.loft(sole,q.high?outsole:[[-124,186,308,-55],outsole[3],outsole[5],outsole[6]],n,.834)
  if(q.far)return
  patch(q,sport?badge:tint(metal,.637),outsole,n,q.steps(3,2),(u,v)=>{
    const t=Math.PI*2*u,rise=Math.max(Math.cos(t),0)**7
    return [t,-97+29*v+(v-.17)*rise*3,v===0?-2:v===1?.6:3.4,.842+.158*v]
  })
  if(q.high){
    const tread=id===1?hide:trim
    for(const [t,w] of [[0,.55],[1.16,.263],[-1.16,.263],[2.35,.377],[-2.35,.377],[Math.PI,.691]]){
      patch(q,tread,outsole,t===0?14:8,4,(u,v)=>{
        const side=2*u-1,center=(1-side*side)
        const bump=t===0?27:13
        return [t+w*side,-119+v*(13+bump*center),u===0||u===1||v===0||v===1?-3.6:5.4,.782+.207*v]
      })
    }
    for(let k=0;k<7;k++){
      const z=69-k*42,w=k===6?97:k===0?87:k===5||k===1?134:158
      q.pad(tint(sole,.86),0,-118,z,w,12,25,6)
    }
  }
}
function toe(q,rows,id){
  const c=id===1||id===4?trim:id===3?badge:hide
  const shape=(u,v)=>{
    const theta=(u-.5)*2.59
    const edge=1-(u*2-1)**2
    const h=29+36*edge**.897
    const offset=(q.high?6:9)*Math.min(1,14*u,14*(1-u),v*6,(1-v)*7)
    return [theta,-79+h*v,offset,v<.096?.621:v>.88?.84:.979]
  }
  patch(q,c,rows,q.steps(24,10),q.steps(8,3),shape)
  if(q.high){
    const path=[]
    for(let k=0;k<=20;k++){
      const [t,y]=shape(.048+.904*k/20,.833)
      path.push(onShoe(rows,t,y,6.31).toArray())
    }
    q.pipe(tint(c,.639),path,1.954,5)
    q.stitch(thread,path.map(([x,y,z])=>[x,y-3,z-2.5]),1.26,7.11)
  }
  for(const s of sides){
    patch(q,id===3?badge:stripe,rows,q.steps(16,7),q.steps(4,2),(u,v)=>{
      const along=s===1?u:1-u
      const t=s*(.81+1.625*along)
      const height=-58+88*along+5.37*Math.sin(7*along)
      const margin=Math.min(1,u*12,(1-u)*12,v*4,(1-v)*4)
      return [t,height+v*(16+5*along),margin*(q.high?5.1:8),.769+.217*v]
    })
  }
}
function lacing(q,rows,high){
  const color=high?hide:dark
  const n=q.steps(9,5)
  patch(q,color,rows,n,q.steps(6,3),(u,v)=>[(u-.5)*1.43,-12+v*112,4.3,.827+.168*v])
  if(q.high)for(const s of sides){
    const edge=[]
    for(const y of [-11,1,17,35,52,71,95])edge.push(instep(rows,s*64,y,3))
    q.pipe(hide,edge,12,q.steps(8,5))
    for(const y of [3,32,63]){
      const [,cy,z]=instep(rows,s*61,y,17)
      const center=new Vector3(s*61,cy,z)
      const x=new Vector3(.941,0,s*.343),up=new Vector3(-s*.18,.814,.518)
      const path=[]
      for(let k=0;k<=8;k++){
        const a=k*Math.PI/4
        path.push(center.clone().addScaledVector(x,10.83*Math.cos(a)).addScaledVector(up,9.76*Math.sin(a)).toArray())
      }
      q.cord(metal,path,3.52,4)
    }
  }
  if(q.high){
    for(let i=0;i<2;i++)for(const sign of sides){
      const path=[]
      for(let j=0;j<=8;j++){
        const t=j/8,u=(2*t-1)*sign
        path.push(instep(rows,61*u,3+i*29+29*t,18+Math.sin(Math.PI*t)*(sign>0?6.4:-2.29)))
      }
      q.pipe(trim,path,5.25,6)
    }
    q.pipe(trim,[instep(rows,-61,3,19),instep(rows,-37,1,14),instep(rows,0,0,12),instep(rows,37,1,14),instep(rows,61,3,19)],5.28,6)
    for(const s of sides){
      q.cord(hide,[[s*62,66,-98],[s*43,77,-112],[s*29,87,-111]],6.32,5)
      q.stitch(tint(thread,.73),[[s*51,68,-121],[s*51,97,-119]],1.87,6.43)
    }
    return
  }
  for(let i=0;i<3;i++){
    const y=3+29*i
    const path=[]
    const count=q.steps(6,2)
    for(let k=0;k<=count;k++){
      const t=k*2/count-1
      path.push(instep(rows,61*t,y+2*Math.sin(t*Math.PI),12+4*t*t))
    }
    q.pipe(trim,path,7.65,q.steps(8,4))
  }
}
export function makeShoe(quality,id){
  const q=new Tailor(quality)
  if(id===2){
    bare(q)
    return q.finish()
  }
  const high=id===1||id===4
  const shaft=high?144:123
  const rows=[...profile,[shaft-14,193,202,-3],[shaft,181,189,-3],[shaft+9,159,169,-3]]
  tread(q,id)
  q.loft(shoe,q.high?rows:q.far?[rows[0],rows[3],rows[7],rows[10],rows.at(-1)]:
    [rows[0],rows[2],rows[4],rows[6],rows[8],rows[10],rows[12],rows.at(-1)],q.steps(28,12,7),.834)
  if(q.far)return q.finish()
  if(q.high)q.loft(hide,[[shaft-45,177,182],[shaft-40,205,217],[shaft-35,208,219],[shaft-17,211,222],[shaft-9,182,195]],20,.839)
  q.loft(rib,q.high?[[shaft-21,198,211],[shaft-14,215,224],[shaft+4,218,224],[shaft+15,215,222],[shaft+19,183,191],[shaft+24,149,156]]:
    [[shaft-44,186,196],[shaft-25,209,216],[shaft+11,219,224],[shaft+24,149,156]],q.steps(22,10),.881)
  q.pad(hide,0,88,-103,121,64,31,22,-8)
  q.pad(trim,0,92,-118,71,18,13,7,-8)
  q.pad(trim,0,33,99,61,91,19,14,0,180)
  toe(q,rows,id)
  lacing(q,rows,high)
  if(q.high){
    q.collarStitch(tint(thread,.85),shaft+7,222,229,0,41,.88,2.91)
    q.belt(hide,[[0,66,91],[0,99,118],[0,shaft+14,120],[0,shaft+38,112],[0,shaft+41,90],[0,shaft+2,77]],42,12)
    q.cord(trim,[[-15,shaft+21,121],[0,shaft+21,121],[15,shaft+21,121]],2.781)
    for(const s of sides){
      q.stitch(thread,[[s*11,shaft-12,126],[s*11,shaft+14,126]],1.81,6)
      const path=[]
      for(let k=0;k<=9;k++){
        const u=.209+.759*k/9
        path.push(onShoe(rows,s*(.81+u*1.625),-58+88*u+5.37*Math.sin(7*u)+3,5.54).toArray())
      }
      q.cord(tint(hide,.582),path,2.7,4)
    }
  }
  if(high&&q.high)for(const s of sides){
    q.pad(hide,s*92,110,-1,124,47,24,11,0,-s*90)
    q.pad(metal,s*104,110,-6,66,29,14,8,0,-s*90)
  }
  return q.finish()
}
