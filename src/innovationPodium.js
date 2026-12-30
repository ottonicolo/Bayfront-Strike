import * as T from 'three'

const sin=.882947593,cos=.469471563
const outward=new T.Vector3(sin,0,cos)
const along=new T.Vector3(cos,0,-sin)
const u=p=>cos*(p.x+24)-sin*(p.z+121)
const depth=p=>sin*(p.x+24)+cos*(p.z+121)
const move=(p,d)=>p.clone().addScaledVector(outward,d)
const across=(p,d)=>p.clone().addScaledVector(along,d)
const strip=(a,b)=>p=>(p.y-a[1])*(b[0]-a[0])-(u(p)-a[0])*(b[1]-a[1])
const glass=12,wall=11

const openings=[
  [[3.13,20.151],[8.106,20.151],[15.336,22.079],[10.692,22.079]],
  [[4.136,22.283],[9.131,22.283],[16.428,24.231],[11.703,24.231]],
  [[5.302,24.413],[10.222,24.413],[17.584,26.377],[12.821,26.377]],
  [[-17.602,19.294],[-11.563,19.294],[-10.799,19.726],[-16.833,19.726]],
  [[-17.931,21.441],[-9.284,21.441],[-8.632,21.874],[-17.232,21.874]],
  [[-19.321,23.469],[-14.772,23.469],[-14.059,23.893],[-18.656,23.893]],
  [[-19.323,24.565],[-17.437,24.565],[-16.852,24.819],[-18.864,24.819]],
  [[-10.421,12.735],[1.949,12.735],[3.542,15.474],[-6.718,15.474]]
].map((loop,id)=>({
  loop,id,
  planes:loop.map((a,i)=>strip(a,loop[(i+1)%4])),
  lower:id===7,vent:id>=3&&id<7,
  inset:id===7?.111:id<3?.171:.094
}))

function split(points,f){
  const inside=[],outside=[]
  let a=points.at(-1),s=f(a)
  for(const b of points){
    const t=f(b)
    if(s*t<0){
      const p=a.clone().lerp(b,s/(s-t))
      inside.push(p)
      outside.push(p)
    }
    if(t>=0)inside.push(b)
    if(t<=0)outside.push(b)
    a=b;s=t
  }
  return [inside,outside]
}

function polygon(batch,loop,paint){
  if(loop.length<3)return
  const base=batch.p.length/3
  for(const p of loop)paint(p)
  for(let i=2;i<loop.length;i++){
    const a=loop[i-1].clone().sub(loop[0]),b=loop[i].clone().sub(loop[0])
    if(a.cross(b).lengthSq()>1e-14)batch.indices.push(base,base+i-1,base+i)
  }
}

function line(points,distance,draw){
  let a=points.at(-1),s=distance(a),start
  for(const b of points){
    const t=distance(b)
    if((t<0)!==(s<0)){
      const p=a.clone().lerp(b,s/(s-t))
      if(start){
        if(start.distanceToSquared(p)>1e-7)draw(start,p)
        return
      }
      start=p
    }
    a=b;s=t
  }
}

function reveal(batch,frame,points,opening){
  const {planes,inset,vent,lower,loop}=opening
  const recessed=points.map(p=>move(p,-inset))
  const height=loop[2][1]-loop[0][1]
  const axis=p=>(u(p)-(p.y-loop[0][1])*(lower?.522:1.298))/(lower?1.411:1.087)
  polygon(batch,recessed,p=>batch.vertex(p,vent?0x20282c:lower?0x62828b:0x244251,axis(p),(p.y-loop[0][1])/height,vent?8:glass))
  for(let i=0;i<points.length;i++){
    const j=(i+1)%points.length
    const a=points[i],b=points[j]
    if(a.distanceToSquared(b)<1e-7)continue
    const side=planes.findIndex(f=>Math.abs(f(a))<1e-6&&Math.abs(f(b))<1e-6)
    if(side<0)continue
    const l=recessed[i],r=recessed[j]
    const left=move(a,-inset+.047),right=move(b,-inset+.047)
    frame.quad(a,b,right,left,side===0?0xd7dadd:side===2?0x758188:0xa8b4ba)
    frame.quad(left,right,r,l,0x203036)
  }
  if(vent){
    for(let j=1;j<6;j++){
      line(recessed,p=>p.y-loop[0][1]-height*j/6,(a,b)=>{
        const c=move(a,.079),d=move(b,.079)
        c.y-=.038;d.y-=.038
        frame.quad(a,b,d,c,0x59676a)
        frame.quad(c,d,d.clone().setY(d.y-.013),c.clone().setY(c.y-.013),0x879497)
      })
    }
  }else{
    const low=Math.ceil(Math.min(...recessed.map(axis)))
    const high=Math.max(...recessed.map(axis))
    for(let i=low;i<high;i++)line(recessed,p=>axis(p)-i,(a,b)=>{
      const l=move(a,.056),r=move(b,.056)
      frame.quad(across(l,-.041),across(l,.041),across(r,.041),across(r,-.041),0x25353d)
      for(const d of [-.041,.041])frame.quad(across(l,d),across(r,d),across(b,d),across(a,d),0x384b54)
    })
  }
}

function cut(batch,frame,points,lower){
  let parts=[points]
  for(const opening of openings){
    if(opening.lower!==lower)continue
    const next=[]
    for(const piece of parts){
      if(opening.planes.some(fn=>piece.every(p=>fn(p)<1e-6))){
        next.push(piece)
        continue
      }
      let inside=piece
      for(const plane of opening.planes){
        const [keep,trim]=split(inside,plane)
        if(trim.length>=3)next.push(trim)
        inside=keep
        if(inside.length<3)break
      }
      if(inside.length>=3)reveal(batch,frame,inside,opening)
    }
    parts=next
  }
  return parts
}

function lobby(shell,frame,points,n,north){
  const offset=north?-151.48:-119.324
  const h0=north?12.621:12.693
  const high=north?16.387:16.282
  const r=p=>(p.y-h0)/(high-h0)
  const pane=p=>(p.z-offset-(north?-2.221:.191)*r(p)-(north?0:.511))/(north?1.38:1.248)
  const toFront=(p,d)=>p.clone().addScaledVector(n,d)
  const bar=(a,b)=>frame.beam(toFront(a,.034),toFront(b,.034),.061,n,0x344044,.079)
  polygon(shell,points,p=>shell.vertex(p,0x344f59,pane(p),r(p),glass))
  for(let i=0;i<=8;i++)line(points,p=>pane(p)-.05-.986*i,bar)
  for(const h of [h0+.104,h0+2.465,high-.137])line(points,p=>p.y-h,bar)
  line(points,p=>p.y-h0-.061,(a,b)=>{
    frame.beam(toFront(a,.055),toFront(b,.055),.131,n,0x53616a,.106)
  })
  line(points,p=>p.y-h0-1.071,(a,b)=>{
    frame.beam(toFront(a,.043),toFront(b,.043),.025,n,0xc1c7c5,.01)
  })
  for(const direction of [-1,1]){
    const [trim]=split(points,p=>p.y-h0-.704)
    if(trim.length<3)continue
    const [grip]=split(trim,p=>h0+1.593-p.y)
    if(grip.length>=3)line(grip,p=>pane(p)-4-direction*.096,(a,b)=>{
      frame.beam(toFront(a,.176),toFront(b,.176),.038,n,0xc9d1cb)
      for(const v of [a,b])frame.beam(toFront(v,.019),toFront(v,.181),.026,along,0x9facb1)
    })
  }
}

export function podium(shell,frame,points,n,k,sill,paint){
  const low=Math.min(...points.map(p=>p.y))
  if(low>28.41||k!==0&&k!==1)return false
  const middle=points[0].clone().add(points[1]).add(points[2]).divideScalar(3)
  const centre=u(middle),d=depth(middle)
  if(k===1&&n.x<-.88){
    const west=points.every(p=>p.x> -60.03&&p.x< -58.11&&p.z> -119.34&&p.z< -108.22&&p.y<=16.29)
    const north=points.every(p=>p.x> -29.06&&p.x< -27.12&&p.z> -153.84&&p.z< -140.32&&p.y<=16.59)
    if(west||north){
      lobby(shell,frame,points,n,north)
      return true
    }
  }
  const inner=k===1&&n.x>.74&&n.z>.62&&d< -2.84&&d> -7.24&&centre> -13.5&&centre<4.28
  const east=k===0&&n.x>.798&&n.z>.335&&d> -1.61&&d<2.61&&centre> -20.46&&centre<20.31
  let base=points
  if(k===0){
    const [upper,lower]=split(points,p=>p.y-sill(p.x,p.z))
    polygon(shell,upper,paint)
    if(lower.length<3)return true
    base=lower
  }
  const pair=east||inner?cut(shell,frame,base,inner):[base]
  const wallU=p=>n.z<-.72?.932*p.x-.363*p.z:n.x<-.77?.16*p.x+.987*p.z:n.x>.49&&n.z>.25?u(p):.981*p.x-.193*p.z
  const concrete=p=>shell.vertex(p,0xaea9a1,wallU(p)/1.55,p.y/1.09,wall)
  const clad=p=>shell.vertex(p,0xffffff,(wallU(p)-.561*p.y)/1.614,(p.y-20.075)/1.064,2)
  for(const face of pair){
    if(east||inner)polygon(shell,face,clad)
    else if(k===1)polygon(shell,face,concrete)
    else{
      const [upper,base]=split(face,p=>p.y-20.936)
      polygon(shell,upper,clad)
      polygon(shell,base,concrete)
    }
  }
  return true
}
