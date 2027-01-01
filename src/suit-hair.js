import {Vector3,CatmullRomCurve3} from 'three'
import {SuitPart,tau,tone,hair,carbon,rubber,nickel} from './suit-geometry.js'

const satin=tone(0xf4f0ff,8,.022,.43)
const velvet=tone(0xcac5d1,8,.017,.5)
const ridge=tone(0xfffaff,8,.032,.36)
const shield=tone(0x2b3140,9,.39,.174)
const rim=tone(0x27202a,0,.16,.34)
const mint=tone(0x81efd6,0,.31,.26)
const earbud=tone(0x22233b,0,.28,.42)
const button=tone(0x58c6eb,0,.27,.23)
const tie=tone(0x653556,0,.09,.47)
const front=[0,0,-1],top=[0,1,0],side=[1,0,0]

function capRing(q,first,count,reverse=false){
  for(let j=1;j<count-1;j++)q.ids.push(first,first+j+Number(reverse),first+j+Number(!reverse))
}

function comb(q){
  const g=q.finish()
  for(const [begin,sides,axis] of q.fibreAxes||[]){
    const ink=axis.toArray().map(c=>Math.round(128+c*122))
    for(let j=0;j<sides;j++)g.attributes.margins.setXYZW(begin+j,...ink,255)
  }
  return g
}

function lock(q,path,facing=front,depth=.64,color=satin,twists=0){
  const curve=new CatmullRomCurve3(path.map(([x,y,z])=>new Vector3(x,y,z)))
  const n=path.length-1,rows=q.high?Math.max(n*2+2,Math.abs(twists)*4):q.far?Math.max(3,n-2):n
  const sides=q.high?8:q.far?4:6
  const slopes=path.map((p,i)=>{
    if(i===0)return path[1][3]-p[3]
    if(i===n)return p[3]-path[i-1][3]
    const a=p[3]-path[i-1][3],b=path[i+1][3]-p[3]
    return a*b<=0?0:2*a*b/(a+b)
  })
  const radial=new Vector3(...facing),across=new Vector3()
  const accent=q.high&&path.at(-1)[3]<4&&path[0][1]>12&&(path[0][2]<-27||path[0][2]>125||color===ridge)
  const fibres=[]
  const seed=.48*path[0][0]+.71*path[0][1]
  const offset=Math.cos(seed)>0?1:-1
  const origin=new Vector3(),axis=new Vector3()
  for(let i=0;i<=rows;i++){
    const u=i/rows,k=Math.min(n-1,Math.floor(u*n)),w=u*n-k
    const ease=w*w*(3-2*w)
    const width=path[k][3]*(1-ease)+path[k+1][3]*ease+w*(1-w)*((1-w)*slopes[k]-w*slopes[k+1])
    curve.getPoint(u,origin)
    curve.getTangent(u,axis)
    radial.addScaledVector(axis,-axis.dot(radial))
    if(radial.lengthSq()<1e-5)radial.crossVectors(axis,Math.abs(axis.y)<.8?new Vector3(0,1,0):new Vector3(1,0,0))
    radial.normalize()
    across.crossVectors(radial,axis)
    if(accent&&i%2===0){
      const azimuth=offset*(.54+.61*u+.19*Math.cos(seed+4*u))+.36*u
      const wing=Math.sin(u*Math.PI),tip=u**5
      const radius=width*(.83+.13*u)+3.2*wing+4.5*tip
      const point=origin.clone().addScaledVector(radial,radius*Math.cos(azimuth)*depth+1.4)
        .addScaledVector(across,radius*Math.sin(azimuth)).addScaledVector(axis,tip*(6+4*Math.sin(seed)))
      fibres.push([...point.toArray(),.31+(1-u)*.77+1.94*wing])
    }
    const pts=[]
    for(let j=0;j<sides;j++){
      const a=tau*j/sides,b=a+.45*u-.14
      const braid=twists?Math.cos(2*a+tau*twists*u):0
      const band=Math.cos(3*a+u*1.34)
      const radius=width*(1+.028*band+.174*braid)
      const thickness=depth*(width>31?.91:.72+.19*width/31)
      const relief=Math.cos(b)*thickness+.09*Math.sin(2*b+.79*u)
      const point=origin.clone().addScaledVector(radial,radius*relief).addScaledVector(across,radius*Math.sin(b))
      point.shade=(.82+.38*Math.sin(Math.PI*u*.85))*(1+.12*band+.18*Math.cos(a)+.24*braid)
      pts.push(point)
    }
    const begin=q.p.length/3
    q.grid(color,pts,1,i>0)
    if(q.high){
      q.fibreAxes??=[]
      q.fibreAxes.push([begin,sides,axis.clone()])
    }
    for(let j=0;j<sides;j++){
      const offset=4*(begin+j),a=tau*j/sides
      q.tex[offset]=Math.cos(a)
      q.tex[offset+1]=Math.sin(a)
      q.tex[offset+3]=-u
    }
    if(!i||i===rows)capRing(q,begin,sides,i===rows)
  }
  if(accent)q.pipe(color===ridge?satin:ridge,fibres,2,4)
}

export function scalp(q){
  q.loft(hair,[[-67,188,204,11],[0,210,223,12],[56,216,232,14],[97,205,218,9],
    [132,179,186,12],[157,149,157,13],[182,116,116,10],[197,73,79,8],[203,42,46,6],[205,7,9,5]],q.high?28:q.far?8:14,.918,(p,t,i,u,v)=>{
    const ahead=Math.max(v,0)
    p.y+=i===0?134*ahead**1.35+53*u*u:i===1?79*ahead+16*u*u:i===2?39*ahead:i===3?15*ahead:0
    p.y+=Math.min(2.6,9-i)*Math.sin(5*t+i*.65)
    if(i>5)p.x-=(i-5)*2.6
    p.shade=.91+.094*Math.cos(8*t+i)
  })
  for(const s of [-1,1]){
    if(q.detail)lock(q,[[s*78,67,-28,14],[s*85,30,-31,13],[s*90,3,-31,10],[s*87,-28,-31,.65]],side,.65,velvet)
  }
}

function falls(q){
  for(const s of [-1,1]){
    if(q.high){
      for(let i=0;i<4;i++){
        const z=126-4.7*i*i,x=s*(15+21*i)
        lock(q,[[x*.7-9,119,z-34,17],[x*1.06,68,z-8,24],[x*1.15+8,8+3*s,z-1,25],
          [x*.91+11,-42+4*i,z-13,16],[x*.66-5,-87+7*i+5*s,z-29,.7]],front,.49,i%2?hair:velvet)
      }
    }else if(q.detail){
      lock(q,[[s*55,102,62,29],[s*73,41,89,34],[s*62,-29,84,27],[s*43,-80,65,.7]],front,.56,velvet)
    }
  }
}

function visor(q){
  const samples=q.high?[0,7,11,15,20,24,29,38,51,66,80,91,98,102,106,109]:
    q.far?[0,24,66,106]:[0,10,23,34,56,78,94,103,109]
  const edge=[...samples.slice(1).reverse().map(x=>-x),...samples]
  const profile=(x,height,offset)=>{
    const a=Math.abs(x),f=a/109,notch=Math.max(0,1-((a-5)/21)**2)
    const y0=67+18*notch+6*f*f
    const y1=133-15*f**3-7*Math.exp(-(a*a)/252)
    const y=y0+(y1-y0)*height
    const z=-133+55*f*f+offset+.23*(y-98)+2.8*(2*height-1)**2
    return new Vector3(x,y,z)
  }
  function lens(c,width,low,high,depth){
    const bevel=q.high?[[.06,3],[.26,.7],[.5,0],[.76,.7],[.94,3],[1,5],[1,depth-3],[.9,depth],[.12,depth],[0,depth-3],[0,5]]:
      [[.1,1],[.56,0],[.91,1],[1,4],[.93,depth],[.06,depth],[0,4]]
    for(let i=0;i<edge.length;i++){
      const u=edge[i]/109,fade=Math.abs(u)**17
      const pts=bevel.map(([t,z])=>{
        const h=low+(high-low)*(.5+(t-.5)*(1-.44*fade))
        const p=profile(width*u,h,z+(c===shield?-4:0)+3*fade)
        p.shade=.74+.26*Math.min(1,1.4*t)
        return p
      })
      const first=q.p.length/3
      pts.reverse()
      q.grid(c,pts,1,i>0)
      if(!i||i===edge.length-1)capRing(q,first,pts.length,i!==0)
    }
  }
  lens(rim,109,0,1,22)
  lens(shield,100,.2,.88,10)
  if(q.far)return
  for(const [h,r,c] of [[.205,1.92,mint],[.89,1.82,carbon]]){
    q.pipe(c,edge.map(x=>profile(x*.905,h+(.5-h)*.38*(x/109)**16,-2.9).toArray()),r,q.high?6:4)
  }
  const belt=[[99,96,-72],[112,88,-47],[116,77,3],[116,66,47],[114,60,85],[90,56,110],[66,52,126],[35,50,137]]
  const path=[...belt,[0,49,141],...belt.reverse().map(([x,y,z])=>[-x,y,z])]
  const hem=q.high?[[2,10],[2,-10],[1,-13],[-2,-14],[-10,-13],[-11,13],[-2,14],[1,13]]:
    [[2,13],[2,-13],[-12,-13],[-12,13]]
  const thread=[]
  for(let i=0;i<path.length;i++){
    const [x,y,z]=path[i],a=path[Math.max(i-1,0)],b=path[Math.min(i+1,path.length-1)]
    const dx=b[2]-a[2],dz=a[0]-b[0],r=Math.hypot(dx,dz)
    const at=(d,h)=>new Vector3(x+d*dx/r,y+h,z+d*dz/r)
    q.grid(rubber,hem.map(([d,h])=>at(d,h)),1,i>0)
    thread.push(at(2.2,-8).toArray())
  }
  if(q.high){
    q.pipe(carbon,thread,1.15,5)
    q.block(rim,0,49,143,55,30,8)
    q.block(carbon,0,49,148,43,21,4)
    q.block(mint,0,49,151,24,3,2)
  }
  for(const s of [-1,1]){
    q.block(rim,s*108,93,-63,17,38,31,9,24*s,-4*s)
    if(q.high){
      q.block(nickel,s*118,93,-62,5,30,11,9,24*s,-4*s)
      q.block(mint,s*121,93,-64,2,11,6,9,24*s,-4*s)
    }
  }
}

function swept(q){
  lock(q,[[-58,122,-18,16],[-47,157,-30,35],[-22,178,-37,32],[11,186,-35,21],[34,198,-28,10],[41,211,-23,.65]],front,.83)
  lock(q,[[-84,76,-8,12],[-89,112,-26,23],[-70,152,-42,31],[-38,175,-57,31],[-1,182,-61,23],[30,178,-65,.7]],front,.88,ridge)
  lock(q,[[-35,90,-73,18],[-23,130,-76,28],[7,150,-74,29],[45,157,-65,21],[69,174,-61,7],[73,194,-63,.7]],front,.73)
  lock(q,[[29,97,-72,20],[57,128,-65,26],[80,133,-52,25],[102,144,-35,12],[109,162,-31,.7]],front,.79)
  lock(q,[[57,72,-53,17],[83,98,-56,25],[107,103,-44,19],[123,115,-32,11],[132,132,-39,.7]],front,.71,ridge)
  if(q.detail){
    lock(q,[[-22,73,-89,14],[11,83,-95,17],[50,79,-92,20],[87,63,-102,18],[108,32,-101,13],[109,9,-91,7],[97,1,-85,.7]],front,.83)
    lock(q,[[-9,90,-99,9],[12,79,-111,10],[19,64,-112,8],[17,48,-109,5],[9,37,-104,.55]],front,.73,ridge)
    lock(q,[[46,87,-49,12],[80,83,-58,25],[105,75,-70,13],[124,62,-72,8],[133,43,-67,.7]],front,.78,velvet)
    for(const s of [-1,1]){
      lock(q,[[s*54,128,24,31],[s*78,98,54,38],[s*99,53,50,25],[s*116,35,53,.7]],side,.69)
      lock(q,[[s*69,66,-26,13],[s*92,44,-33,21],[s*106,38,-2,17],[s*117,49,21,.7]],side,.61)
      lock(q,[[s*79,64,34,15],[s*98,41,32,23],[s*98,4,42,16],[s*106,-17,65,.8]],side,.73,velvet)
      if(q.high){
        for(let i=0;i<3;i++){
          const x=s*(16+27*i)
          lock(q,[[x*.84+10,132,-57,18],[x+8,183-12*i,-8,23],[x*1.04-7,174-11*i,43,26],[x-16,140-9*i,80,24],[x*.82-12,101-9*i,108,13],[x*.54+6,86-8*i,128,.5]],top,.7,i===1?ridge:satin)
        }
      }
    }
  }
  if(q.high){
    lock(q,[[-90,113,-42,2],[-84,145,-46,4],[-64,164,-50,4],[-45,175,-54,2],[-17,178,-66,.38]],front,.7,ridge)
    lock(q,[[55,84,-103,6],[87,77,-108,5],[113,49,-99,3.4],[117,29,-93,1.5],[112,14,-88,.35]],front,.86)
    lock(q,[[16,91,-106,4],[32,71,-112,4.2],[36,56,-110,2.5],[32,44,-104,.52]],front,.65)
  }
  visor(q)
}

function ponytail(q){
  lock(q,[[0,104,75,24],[27,143,133,43],[66,112,175,51],[112,52,193,52],[170,62,202,42],
    [217,41,207,22],[231,9,211,10],[226,-17,213,.6]],side,.79)
  lock(q,[[19,122,131,26],[51,149,169,32],[83,127,190,28],[127,101,195,27],[164,118,202,18],[176,143,209,8],[170,158,212,.7]],top,.73,ridge)
  lock(q,[[38,120,131,27],[58,78,156,39],[93,26,165,38],[143,14,177,23],[177,-4,185,16],[185,-29,192,7],[179,-48,193,.7]],front,.69,velvet)
  if(q.detail){
    lock(q,[[10,110,105,15],[21,161,134,22],[52,180,158,19],[92,173,180,11],[119,151,186,.6]],top,.72,ridge)
    lock(q,[[28,87,95,15],[35,31,106,22],[68,-4,126,17],[96,-25,130,.65]],front,.8,satin)
    lock(q,[[56,136,153,15],[96,85,158,21],[141,73,167,17],[185,81,183,13],[213,64,189,8],[222,37,201,.75]],front,.61,ridge)
    q.pipe(tie,[[0,105,88],[12,120,112]],43,q.high?18:9)
    if(q.high){
      q.pipe(rim,[[7,114,98],[11,118,105]],45,16)
      lock(q,[[8,125,129,15],[40,126,196,23],[82,77,216,27],[144,46,235,24],[192,40,229,14],[230,15,219,.7]],front,.68)
      lock(q,[[33,135,142,25],[68,139,188,15],[93,126,207,17],[154,135,214,.7]],top,.86,velvet)
    }
  }
}

function headset(q){
  q.oval(rubber,103,-23,-16,25,29,26,q.high?11:6)
  q.pipe(earbud,[[104,-22,-11],[113,-22,-22]],10.5,q.high?11:6)
  q.pipe(earbud,[[104,-24,-18],[99,-44,-38],[91,-63,-58],[77,-75,-84],[60,-82,-100],[49,-82,-105]],2.18,q.high?7:4)
  q.pipe(earbud,[[57,-82,-102,4.5],[51,-82,-105,5.6],[38,-82,-109,5.1],[35,-82,-109,3.2]],5,q.high?10:6)
  if(q.high){
    q.pipe(button,[[113,-22,-22],[114,-22,-23]],4.9,10)
    q.pipe(nickel,[[113,-22,-22],[115,-22,-24]],2.9,10)
    q.pipe(rubber,[[108,-24,-14],[108,-7,3],[99,2,7],[94,-8,15]],2.7,5)
  }
}

export function makeBun(){
  const q=new SuitPart(1)
  for(const s of [-1,1]){
    lock(q,[[s*76,-31,53,14],[s*73,-8,87,21],[s*51,7,116,21],[s*22,34,123,18],[s*8,63,110,12],[9,81,99,.9]],front,.54,velvet)
    lock(q,[[s*66,-12,50,14],[s*65,-37,79,20],[s*41,-43,112,23],[s*17,-17,128,21],[s*8,22,126,14],[3,48,111,.7]],front,.55)
    lock(q,[[s*19,-23,93,18],[s*34,-48,107,16],[s*58,-56,101,9],[s*76,-69,86,.55]],front,.65,ridge)
  }
  return comb(q)
}

function gathered(q){
  if(q.detail){
    lock(q,[[-11,63,-96,1],[-1,94,-103,14],[24,117,-101,19],[50,125,-88,21],[83,109,-79,20],[111,92,-63,12],[125,108,-47,.6]],front,.71,ridge)
    lock(q,[[-11,63,-96,1],[-27,96,-98,18],[-56,107,-84,21],[-85,87,-61,18],[-99,55,-43,.8]],front,.71)
  }
  for(const s of [-1,1]){
    const off=s>0?13:-9
    lock(q,[[-11,85,-83,9],[s*24,116,-85,29],[s*62,129+off,-73,31],[s*86,96+off,-57,28],[s*105,74+off,-26,23],[s*113,65+off,7,.9]],front,.73)
    lock(q,[[s*4,102,-76,14],[s*36,145,-68,32],[s*60,159,-30,32],[s*79,142,17,33],[s*68,112,68,21],[s*33,105,94,5]],side,.82)
    if(q.detail){
      lock(q,[[s*59,110,-73,17],[s*80,74,-63,16],[s*96,50,-43,18],[s*114,48,-17,10],[s*126,61,0,.5]],front,.77,ridge)
      lock(q,[[s*66,87,-60,12],[s*82,56,-63,11],[s*85,24,-56,8],[s*81,-2,-53,6],[s*91,-38,-44,4],[s*88,-66,-35,2],[s*76,-79,-38,.45]],front,.72,ridge)
      lock(q,[[s*82,14,5,21],[s*92,28,36,24],[s*78,52,77,24],[s*49,82,97,23],[8,108,92,7]],side,.68,velvet)
      lock(q,[[s*74,-22,45,19],[s*89,-13,57,21],[s*85,18,95,20],[s*38,58,108,23],[8,104,110,13]],side,.77)
      if(q.high){
        lock(q,[[s*11,133,-53,23],[s*19,158,-45,27],[s*27,172,-6,32],[s*25,164,44,26],[s*14,138,97,18],[6,116,109,9]],top,.8,ridge)
        lock(q,[[s*57,82,-35,24],[s*96,83,-4,27],[s*104,86,36,19],[s*85,103,74,16],[s*38,119,97,7]],side,.64)
        lock(q,[[s*64,102,-67,6],[s*85,94,-61,8],[s*109,81,-44,8],[s*123,80,-25,.45]],front,.74)
      }
    }
  }
  if(q.high){
    lock(q,[[79,70,-66,5],[77,49,-70,3.5],[72,24,-69,2.4],[72,-2,-64,1.7],[80,-19,-53,.54]],front,.72,ridge)
    lock(q,[[-16,85,-99,4],[-40,114,-103,5],[-76,110,-85,4],[-99,92,-71,2],[-107,71,-64,.42]],front,.76,ridge)
  }
  ponytail(q)
  if(q.detail)headset(q)
}

function coil(q,x,y,z,radius,phase){
  const steps=q.high?7:q.far?4:5,rows=q.high?5:q.far?3:4
  for(let i=0;i<rows;i++){
    const u=i/(rows-1),angle=(u-.5)*2.49
    const root=radius*Math.cos(angle),ring=[]
    for(let j=0;j<steps;j++){
      const a=tau*j/steps,b=a+phase+u*.73
      const ridge=Math.cos(3*b+u*4.1)
      const w=root*(1+.092*ridge)
      const p=new Vector3(x+w*Math.sin(b)+radius*.29*(u-.5),y+radius*(.956*Math.sin(angle)+.076*Math.cos(2*b+u)),z-w*Math.cos(b))
      p.shade=.86+.4*u+.19*ridge
      ring.push(p)
    }
    const base=q.p.length/3
    q.grid(satin,ring,1,i>0)
    if(!i||i===rows-1)capRing(q,base,steps,i>0)
    for(let j=0;j<steps;j++){
      const k=(base+j)*4
      q.tex[k]=Math.cos(tau*j/steps)
      q.tex[k+1]=Math.sin(tau*j/steps)
      q.tex[k+3]=-u
    }
  }
}

function curls(q){
  const rows=q.high?[[17,98,63,31,23],[16,93,103,24,26],[13,83,140,14,26],[10,60,173,7,26],[6,32,192,4,24],[1,0,199,0,23]]:
    q.far?[[8,96,86,18,32],[5,63,161,8,35],[1,0,192,0,32]]:[[13,100,71,27,28],[11,84,124,16,32],[8,59,169,9,31],[3,23,193,0,28]]
  for(const [i,[n,r,y,tilt,size]] of rows.entries()){
    for(let j=0;j<n;j++){
      const phase=i*1.247+j*2.449
      const a=tau*(j+i*.489+.058*Math.cos(phase))/n
      const x=r*Math.sin(a),z=10-1.104*r*Math.cos(a)
      coil(q,x,y+tilt*Math.cos(a)+3.8*Math.sin(phase),z,size*(1+.11*Math.cos(phase)),phase)
    }
  }
  if(q.high){
    for(let j=-3;j<=3;j++){
      const a=j*.407
      coil(q,99*Math.sin(a),-10+4*j*j,114*Math.cos(a)+6,20+.8*j,j*1.19)
    }
    for(let j=-2;j<=2;j++){
      const a=j*.469+.13
      coil(q,85*Math.sin(a),-42+4*j*j,98*Math.cos(a)+9,19,j*1.49)
    }
  }
  if(q.detail)headset(q)
}

function braids(q){
  for(const s of [-1,1]){
    const line=(points,axis,shade,twists=7)=>lock(q,points.map(([x,y,z,w])=>[s*x,y,z,w]),axis,.86,shade,s*twists)
    line([[2,68,-96,2],[16,94,-107,19],[22,137,-82,24],[23,177,-55,24],[21,199,-12,22],[21,192,51,23],
      [16,170,83,20],[4,131,111,15]],front,ridge)
    line([[14,69,-93,2],[41,92,-97,17],[64,123,-76,22],[70,150,-31,22],[64,169,11,21],
      [59,164,57,21],[43,142,95,20],[9,135,117,11]],front,satin)
    line([[40,67,-83,3],[70,83,-81,16],[89,98,-52,19],[98,102,-11,19],[98,107,32,21],
      [86,116,72,20],[54,115,105,20],[12,126,119,12]],front,velvet)
    if(q.detail){
      line([[69,50,-62,5],[88,54,-49,13],[103,50,-13,18],[109,54,23,19],[99,65,65,19],
        [76,82,95,18],[43,102,117,15],[16,125,130,9]],side,satin,6)
      line([[88,7,25,8],[92,17,64,15],[72,36,96,17],[37,61,120,19],[16,117,130,11]],side,ridge,5)
      if(q.high)line([[66,-34,53,8],[68,3,92,17],[48,47,117,20],[28,81,128,17],[8,109,132,13]],front,satin,4)
    }
  }
  lock(q,[[3,110,92,34],[-27,117,134,48],[-14,152,164,56],[17,161,158,53],[37,139,139,38],[10,108,131,24]],top,.98,satin,5)
  if(q.detail){
    lock(q,[[1,101,128,16],[39,105,157,21],[49,153,178,24],[23,197,168,24],[-19,202,153,23],
      [-49,169,151,25],[-47,128,161,24],[-8,116,181,23],[23,147,187,16],[7,166,175,6]],top,.9,ridge,9)
    q.pipe(tie,[[1,112,110],[1,122,126]],41,q.high?16:8)
    headset(q)
  }
}

function quiff(q,copper){
  if(copper){
    lock(q,[[-60,84,-57,19],[-83,126,-49,29],[-67,168,-28,32],[-41,188,2,31],[-6,198,29,21],[28,191,58,3]],top,.81)
    lock(q,[[-54,107,-64,15],[-41,143,-84,33],[-17,170,-77,36],[20,178,-59,32],[55,173,-48,21],[76,184,-40,7],[75,201,-37,1]],front,.9,ridge)
    lock(q,[[-13,70,-93,3],[-6,107,-114,24],[30,139,-113,29],[61,139,-102,21],[72,156,-93,13],[67,183,-85,.7]],front,.7)
    lock(q,[[12,93,-94,12],[29,110,-114,19],[48,99,-116,16],[56,76,-113,10],[49,51,-105,1]],front,.83,ridge)
    lock(q,[[47,102,-63,14],[72,107,-84,24],[99,104,-68,23],[120,113,-54,8],[126,122,-43,.64]],front,.83,velvet)
  }else{
    lock(q,[[34,73,-85,3],[20,104,-110,28],[-21,151,-94,38],[-61,155,-72,33],[-91,142,-48,16],[-103,151,-22,.86]],front,.85,ridge)
    lock(q,[[18,87,-98,12],[-22,110,-115,26],[-58,102,-105,26],[-92,89,-79,19],[-119,100,-55,8],[-124,126,-41,1]],front,.73)
    lock(q,[[-36,105,-96,12],[-72,94,-85,28],[-91,61,-64,21],[-120,68,-54,12],[-129,88,-53,.55]],front,.84,velvet)
    lock(q,[[-37,122,-64,23],[-11,173,-63,37],[26,185,-48,37],[57,168,-55,22],[73,165,-58,11],[88,179,-54,.81]],top,.9)
    lock(q,[[24,65,-91,3],[48,98,-105,24],[79,104,-88,23],[101,90,-63,15],[120,100,-42,.95]],front,.86,ridge)
    if(q.detail)lock(q,[[5,129,-85,15],[-22,104,-113,16],[-27,79,-115,12],[-24,55,-109,7],[-13,43,-103,.65]],front,.78,ridge)
  }
  if(q.far)return
  for(const s of [-1,1]){
    lock(q,[[s*72,82,-53,15],[s*93,69,-45,24],[s*105,62,-10,22],[s*113,71,26,13],[s*108,88,48,.82]],side,.7,velvet)
    lock(q,[[s*48,144,-38,15],[s*76,121,-23,27],[s*98,106,15,27],[s*94,99,58,24],[s*70,114,94,1]],side,.78)
    lock(q,[[s*92,66,10,13],[s*102,54,47,22],[s*87,45,82,21],[s*63,16,104,18],[s*50,-29,106,1]],side,.84)
    if(q.high){
      for(let i=0;i<3;i++){
        const x=s*(14+26*i),offset=copper?16:-16
        lock(q,[[x+offset,146-8*i,-49,12],[x+offset,192-13*i,-16,26],[x,190-11*i,41,28],
          [x-offset,145-9*i,75,26],[x-offset,100-11*i,101,22],[x,51-11*i,123-6*i,19],[x+offset,-6+5*i,118-8*i,.58]],top,.71,i===1?ridge:satin)
        lock(q,[[x,44,98-5*i,14],[x,4,117-4*i,23],[x+offset,-38,111-7*i,16],[x+offset,-74+i*11,85-8*i,1]],front,.72,velvet)
      }
    }
  }
  if(copper)headset(q)
}

function parted(q){
  for(const s of [-1,1]){
    lock(q,[[s*2,66,-94,2],[s*22,98,-105,22],[s*54,93,-97,25],[s*85,58,-78,24],[s*108,35,-39,21],
      [s*109,32,4,22],[s*93,24,49,14],[s*47,-16,96,4]],front,.82)
    lock(q,[[s*3,92,-94,3],[s*29,134,-93,24],[s*61,137,-72,37],[s*89,107,-42,32],[s*101,79,4,29],[s*89,56,65,17],[s*40,38,95,7]],front,.82,ridge)
    if(q.detail){
      lock(q,[[s*72,61,-61,5],[s*85,29,-62,8],[s*87,-10,-58,7],[s*90,-43,-53,4],[s*79,-71,-49,.49]],front,.73,ridge)
      lock(q,[[s*4,137,-58,6],[s*24,180,-54,24],[s*54,180,-5,26],[s*76,145,48,27],[s*77,87,77,26],[s*49,37,119,20],[s*13,-8,120,8]],side,.9)
      lock(q,[[s*76,42,11,15],[s*96,10,52,24],[s*76,-27,92,26],[s*34,-31,130,23],[9,18,124,10]],side,.85,velvet)
      if(q.high){
        lock(q,[[s*1,105,-88,11],[s*16,163,-66,22],[s*24,201,-8,23],[s*25,188,55,25],[s*23,125,101,28],[s*19,50,129,27],[0,0,124,8]],top,.69,ridge)
        lock(q,[[s*37,136,-74,10],[s*59,120,-92,13],[s*92,77,-72,12],[s*116,58,-33,16],[s*111,53,24,14],[s*81,49,66,9]],side,.79)
      }
    }
  }
  lock(q,[[-5,25,91,26],[-17,-10,119,42],[-66,-32,130,41],[-112,-44,115,38],[-153,-64,81,32],[-166,-102,63,9]],front,.92,satin,6)
  if(q.detail){
    q.pipe(tie,[[-145,-57,90],[-157,-69,76]],32,q.high?12:7)
    lock(q,[[-148,-60,83,15],[-166,-82,74,24],[-180,-101,51,21],[-175,-119,24,13],[-153,-135,7,.72]],front,.9,ridge)
    headset(q)
  }
}

function bob(q){
  lock(q,[[29,64,-94,3],[14,105,-107,27],[-22,141,-99,31],[-70,117,-84,34],[-84,64,-74,29],[-108,35,-43,25],[-115,44,-17,7]],front,.86,ridge)
  lock(q,[[22,79,-89,3],[49,103,-98,25],[73,91,-86,24],[97,57,-64,22],[114,38,-31,18],[113,41,4,2]],front,.81,satin)
  for(const s of [-1,1]){
    const bias=s<0?19:-4
    lock(q,[[s*72,72,-30,14],[s*102,67,10,32],[s*104,4,45,27],[s*111,-54,47,31],[s*92,-91+bias,46,20],[s*67,-95+bias,29,1]],side,.96)
    lock(q,[[s*49,73,46,22],[s*65,2,96,46],[s*60,-65,111,48],[s*31,-91,108,31],[s*4,-88,81,6]],front,.89,velvet)
    if(q.detail){
      lock(q,[[s*78,53,-52,5],[s*90,10,-55,8],[s*84,-31,-60,7],[s*96,-60,-56,6],[s*97,-84,-53,4],[s*84,-91,-63,.68]],front,.77,ridge)
      lock(q,[[s*16,110,-72,15],[s*46,154+bias,-65,31],[s*66,163,-19,29],[s*96,112,16,32],[s*91,54,67,31],[s*102,-8,84,22],[s*75,-62,92,6]],side,.84)
      lock(q,[[s*69,68,-53,15],[s*99,72,-47,22],[s*114,38,-13,24],[s*118,0,29,18],[s*107,-32,53,19],[s*123,-76,57,7],[s*137,-83,48,.7]],side,.74,ridge)
      for(let i=0;i<(q.high?3:1);i++){
        const x=(14+28*i)*s
        lock(q,[[x+19,135,-46,12],[x+12,187-9*i,-16,26],[x-8,186-10*i,49,27],[x-18,134-16*i,97-6*i,24],
          [x-9,69-19*i,128-6*i,26],[x+14,7-11*i,128-7*i,26],[x+22,-56,142-7*i,29],[x,-93,129-6*i,18],[x-23,-104,95-6*i,2]],top,.8,i===1?satin:ridge)
      }
    }
  }
}

export const haircutId=face=>2*(face&3)+Number(face>=4)

export function makeHaircut(quality,style=0){
  const q=new SuitPart(quality)
  if(style<2)falls(q)
  if(style===2)curls(q)
  else if(style===3)braids(q)
  else if(style===4||style===6)quiff(q,style===6)
  else if(style===5)parted(q)
  else if(style===7)bob(q)
  else if(style&1)gathered(q)
  else swept(q)
  return comb(q)
}
