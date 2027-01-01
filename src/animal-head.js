import * as T from 'three'
import {species} from './species.js'
import {layGuardCoat} from './animal-coat.js'
import {forms} from './animal-forms.js'
import {packed} from './animal-mesh.js'
import {spline,lerp,smooth,clamp,faceSurface,widthAt} from './portrait-form.js'

export const animalNames=Object.freeze(species.map(n=>n.replace('-',' ')))
const shellViews=[
  [577,843,80,406],[567,918,81,521],[498,894,237,756],
  [561,806,62,469],[593,861,47,529],[535,842,49,421],
  [572,842,46,431],[634,809,463,626],[522,739,414,786],
  [484,621,212,378],[561,818,45,333],[569,814,197,714]
]
const pi=Math.PI,turn=pi*2
const mirror=(x,right)=>right?1000-x:x
const unit=v=>(10+1.004*clamp(v,0,1000))/1024
const surfaceUV=(data,size)=>packed(data,size,Uint16Array,65535)
export function portraitPoint(id,u,v){
  const f=forms[id],[cx,cy,mm]=f.center
  const first=f.cheek[0][0],last=f.cheek.at(-1)[0],s=(u-cx)/widthAt(f,v)
  const {z}=faceSurface(id,f,u,v,Math.sqrt(Math.max(0,1-s*s)),(v-first)/(last-first),true)
  return new T.Vector3((cx-u)*mm*.001,(cy-v)*mm*.001,z*mm*.001)
}
export function makeAnimal(quality,id){
  const form=forms[id]
  const [cx,cy,mm]=form.center,scale=mm*.001
  const top=form.cheek[0][0],bottom=form.cheek.at(-1)[0]
  const [sx,sy,ey,k]=form.side,[bx,by,dy,l]=form.rear
  const col=id%3,row=Math.floor(id/3)
  const far=quality<0,close=quality>0
  const p=[],uv=[],angle=[],blend=[],coat=[],tri=[]
  const tier=(a,b,c)=>close?a:far?c:b
  function vertex(u,v,z,front,eye,fur,polish,bend,part){
    const t=(v-top)/(bottom-top)
    let sideU=sx+z*k,sideV=lerp(sy,ey,t)
    const backU=bx+(cx-u)*l,backV=lerp(by,dy,t)
    let rear=1-smooth(-.43,.24,front)
    let side=0
    p.push((cx-u)*scale,(cy-v)*scale,z*scale)
    let rx=part===1?500+(500-u)*.97:backU
    let ry=part===1||part===2||part===3?v:backV
    let fx=u,fy=v
    if(part===0){
      const temple=smooth([463,577,735,564,612,470,518,650,763,325,414,726][id],top,v)
      const edge=1-smooth(.12,.64,Math.abs(front))
      const margin=1-smooth(.03,.46,front)
      const earMask=temple*margin
      const base=[674,593,563,562,742,533,671,702,541,698,595,641][id]
      sideU=base+z*[.51,.62,.46,.61,.43,.94,.53,.41,.42,.47,.63,.39][id]
      side=edge*smooth(.03,.19,t)*smooth(1,.916,t)
      const hide=id===7||id===11||id===2||id===8
      if(hide||id===1||id===3||id===6)side*=1-temple
      if(id===0)side*=.76
      if(id===8){
        side=0
        const weight=1-smooth(.18,.551,front)
        rx=lerp(rx,bx,weight*.48)
        rear=lerp(rear,1,weight)
      }
      if(id===7){
        rear=lerp(rear,1,margin)
        rx=lerp(rx,bx,.54*margin)
        side=.67*edge*smooth(584,733,v)
      }
      if(id===9){
        side*=.47
        rear=Math.max(rear,smooth(.52,.22,front))
      }
      if(id===1||id===3||id===4||id===6||id===10)rear=Math.max(rear,smooth(.41,.079,front)*(.56+.44*temple))
      if(id===3||id===10)side*=.69
      if(id===4&&v<646)side*=.08
      fx=lerp(u,cx,temple*margin*.32+.043*margin)
      rx=lerp(rx,bx,temple*margin*.36+.041*margin)
      if(id===1||id===2||id===3||id===7||id===8||id===11){
        rear=Math.max(rear,earMask)
        rx=lerp(rx,bx,.19*earMask)
      }
      if(id===1||id===3||id===4||id===6||id===7||id===9||id===11){
        const arc=(Math.PI-Math.acos(clamp(front,-1,1)))/Math.PI
        const flow=id===4||id===6||id===9
        const extent=(id===1?393:id===4?464:id===9?452:428)*Math.sqrt(4*clamp(t)*(1-clamp(t)))
        const sign=Math.sign(cx-u)
        const crown=1-smooth(top+110,top+370,v)
        const cap=1-crown*(id===3?.14:id===9?.53:id===4?.69:id===6?.62:id===7?.62:.393)
        const length=extent*clamp(arc*1.57)*cap
        const alt=bx+sign*length
        rx=lerp(rx,alt,id===3?.78:1)
        if(flow){
          rear=smooth(id===9?.64:.51,-.018,front)
          side*=id===4?.08:id===9?.26:.54
        }
        if(id===9){
          const edge=smooth(88,268,Math.abs(rx-bx))
          const crown=smooth(463,291,v)
          ry+=edge*crown*152
          side*=1-crown
        }
        if(id===7||id===6||id===4){
          const low=id===7?454:id===4?565:460
          const topWeight=smooth(low,low-178,v)
          const safe=smooth(.81,.28,front)*topWeight
          fx=lerp(fx,cx,(id===4?.415:.22)*safe)
          rear=Math.max(rear,safe)
          side*=1-topWeight
        }
        if(id===4){
          const temple=smooth(708,476,v)
          const inset=smooth(303,512,v)
          fx=lerp(fx,u,inset*temple)
          rear=Math.max(rear,temple*smooth(.64,.276,front))
          ry+=smooth(272,422,v)*smooth(630,451,v)*smooth(.42,-.026,front)*51
        }
        if(id===7){
          const temple=smooth(584,348,v)
          ry+=smooth(42,225,Math.abs(rx-bx))*temple*213
          fx=lerp(fx,u,.996*smooth(281,398,v))
          rear=Math.max(rear,temple*smooth(.744,.197,front))
        }
        if(id===1){
          const safe=smooth(477,263,v)
          fx=lerp(fx,cx,.133*safe)
          side*=1-safe
          rear=Math.max(rear,safe*smooth(.56,.24,front))
        }
      }
    }else if(part===1||part===3){
      const f=1-Math.abs(front)
      const inward=clamp(f*.29)
      const ax=part===3?146:[193,156,132,158,131,176,211,127,117,225,172,163][id]
      fx=lerp(u,mirror(ax,u>500),inward)
      rx=lerp(rx,mirror(ax,u<500),inward)
      if(part===1){
        const start=[418,488,295,424,472,428,378,377,411,408,380,673][id]
        const end=[48,66,702,37,51,41,44,628,646,183,26,158][id]
        const tip=clamp((v-start)/(end-start),.059,.94)
        const [u0,u1,v0,v1]=shellViews[id]
        sideU=lerp(u0,u1,.5-.49*front)
        sideV=lerp(v0,v1,end>start?tip:1-tip)
        side=smooth(.81,.08,Math.abs(front))*.87
        fy=lerp(v,lerp(start,end,tip),.81)
        ry=fy
        if(id===0||id===3||id===10){
          fx=lerp(fx,mirror(ax,u>500),.085)
          rx=lerp(rx,mirror(ax,u<500),.087)
          fy=lerp(fy,(start+end)/2,.087)
          ry=fy
        }
      }
    }else if(part===2){
      fx=lerp(u,cx,.14)
      fy=lerp(v,Math.max(v,158),.70)
      rx=lerp(rx,bx,.18)
      ry=lerp(v,Math.max(v,167),.82)
      rear=smooth(-138,46,z)
      if(id===4||id===6||id===7){
        const outer=smooth(-228,-34,z)
        const middle=id===7?.38:.46
        fx=lerp(fx,cx,outer*.37)
        rx=lerp(rx,bx,outer*middle)
        ry=Math.max(182,ry)
        fy=lerp(fy,Math.min(id===7?291:329,fy),outer)
      }
    }
    uv.push((col+unit(fx))/3,1-(row+unit(fy))/4)
    angle.push((2*col+unit(sideU))/6,1-(row+unit(sideV))/4,(2*col+1+unit(rx))/6,1-(row+unit(ry))/4)
    blend.push(rear,side,eye,polish)
    coat.push(fur,bend,0,part/8)
  }
  function wrap(segments,rings,emit){
    const first=p.length/3
    for(let j=0;j<=rings;j++){
      const base=first+j*segments
      for(let i=0;i<segments;i++){
        const angle=turn*i/segments
        emit(j/rings,angle)
        if(!j)continue
        const a=base+i,b=base+(i+1)%segments
        tri.push(a-segments,a,b,b,b-segments,a-segments)
      }
    }
    const end=first+rings*segments
    for(let i=1;i<segments-1;i++)tri.push(first,first+i,first+i+1,end,end+i+1,end+i)
  }
  wrap(tier(78,34,18),tier(53,23,13),(row,theta)=>{
    const t=.69*row+.31*(.5-.5*Math.cos(row*pi)),v=lerp(top,bottom,t)
    const a=theta-.36*Math.sin(theta),c=Math.cos(a),s=Math.sin(a)
    const r=widthAt(form,v)
    let u=cx+s*r
    const {z,eye,fur,polish}=faceSurface(id,form,u,v,c,t,close)
    let fold=0,roll=0
    if(form.sides&&id!==2&&id!==11){
      const centre=.99-Math.abs(c)*.67
      const weight=smooth(.49,.97,centre)
      for(const points of form.sides){
        const start=points[0],end=points.at(-1)
        const k=(v-end[1])/(start[3]*1.06)
        const envelope=Math.max(0,1-Math.abs(k))
        const bump=envelope*envelope*(1.86-.86*envelope)
        fold+=bump*weight*clamp(501-end[0]-r,-4,67)
        roll+=bump*weight*(end[1]-start[1])*.15
      }
    }
    vertex(u+Math.sign(s)*fold,v+roll,z,c,eye,fur,polish,0,0)
  })
  function sweep(points,part,right=false){
    const ear=part===1,horn=part===3
    const start=points[0],end=points.at(-1)
    const dx=end[0]-start[0],dy=end[1]-start[1],span=dx*dx+dy*dy
    const round=ear&&(id===0||id===10),window=ear?.59:.015
    const rows=ear&&id===2?tier(24,12,4):ear||horn?tier(18,9,4):tier(10,5,3)
    const seg=ear||horn?tier(26,12,7):tier(12,6,4)
    wrap(seg,rows,(v,angle)=>{
      const t=v*(points.length-1),basis=i=>spline(points,t,i)
      const delta=i=>spline(points,clamp(t+window,0,points.length-1),i)-spline(points,clamp(t-window,0,points.length-1),i)
      const cap=round?smooth(.58,.79,v):0
      const tx=delta(0)*(right?-1:1)*(1-cap),ty=delta(1)
      const len=Math.hypot(tx,ty)||1
      const x=mirror(lerp(basis(0),end[0],cap),right),z=basis(2)
      const r=Math.max(.5,basis(3)),d=Math.max(.5,basis(4))
      let y=basis(1)
      if(round&&v>=.8){
        const prev=points.at(-2)
        y=lerp(end[1],prev[1],(r*r-end[3]*end[3])/(prev[3]*prev[3]-end[3]*end[3]))
      }
      const c=Math.cos(angle),s=Math.sin(angle)
      const hole=ear&&c>0?(form.hollow??0)*Math.sin(v*pi)*Math.pow(c,5):0
      const u=x+ty/len*r*s,b=y-tx/len*r*s
      const deep=z-c*d+hole
      const front=part===2?clamp(.65-deep*.0037,-1,1):c
      const growth=ear?clamp(((mirror(u,right)-start[0])*dx+(b-start[1])*dy)/span):horn?0:.21*v*v
      vertex(u,b,deep,front,0,horn?0:1,horn?.31:0,growth,part)
    })
  }
  for(const right of [false,true]){
    sweep(form.ears,1,right)
    if(form.horns)sweep(form.horns,3,right)
  }
  for(const lock of form.locks)sweep(lock,2)
  if(form.wool&&!far){
    const curls=[[502,153,-97,123,127],[407,214,-201,106,99],[548,247,-219,106,113],[504,295,-256,78,74]]
    for(const s of [-1,1]){
      for(const [x,y,z,r,d] of [[192,228,-119,96,97],[242,321,-133,96,99],[283,421,-65,82,92],[258,591,-122,81,83],[223,660,-94,89,104],[191,162,102,89,109],[157,238,216,97,126],[248,370,196,86,114],[263,543,198,84,111],[198,687,171,87,107]])curls.push([cx+s*x,y,z,r,d])
    }
    curls.push([502,224,235,114,107],[480,422,335,101,78],[529,579,285,105,113])
    for(const [x,y,z,r,d] of curls)wrap(tier(11,6),tier(9,4),(t,a)=>{
      const curve=Math.sin(.023+t*(pi-.046)),c=Math.cos(a)
      const face=z<-196&&Math.abs(x-cx)<150
      const follow=Math.sign(x-cx)
      const theta=a+(face?0:Math.atan2(cx-x,-z))
      const h=y-r*.88*Math.cos(pi*t)
      const u=x+r*Math.sin(theta)*curve,depth=z-d*curve*Math.cos(theta)
      vertex(u,h,depth,face?1:-1,0,1,0,0,4)
      if(!face){
        const a=angle.length
        angle[a-2]=(2*col+1+unit(506+128*Math.sin(theta+.91*follow)*curve))/6
        angle[a-1]=1-(row+unit(507-152*Math.cos(pi*t)))/4
      }
    })
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(tri)
  g.computeVertexNormals()
  const normals=g.attributes.normal
  if(close){
    const normal=Array.from(normals.array)
    groom(id,p,normal,uv,angle,blend,coat,tri)
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    const compact=new Int16Array(normal.length)
    for(let i=0;i<normal.length;i++)compact[i]=Math.round(normal[i]*32767)
    g.setAttribute('normal',new T.BufferAttribute(compact,3,true))
    g.setIndex(tri)
  }
  g.setAttribute('uv',surfaceUV(uv,2))
  g.setAttribute('views',surfaceUV(angle,4))
  g.setAttribute('layers',packed(blend,4))
  g.setAttribute('groom',packed(coat,4))
  g.computeBoundingSphere()
  return g
}
function groom(id,p,n,uv,views,blend,coat,tri){
  let state=2356378+193*id
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)>>>8)/16777216
  const limit=tri.length/3
  const face=new T.Vector3(),root=new T.Vector3(),side=new T.Vector3(),flow=new T.Vector3()
  const tip=new T.Vector3(),base=new T.Vector3(),normal=new T.Vector3()
  const {ears}=forms[id],ear=ears.at(-1)
  const volume=[.91,1.11,1.08,.92,1.12,.94,1.09,.78,1.12,1.16,.96,1.13][id]
  const quota=1510+Math.round(225*volume)
  let strands=0
  for(let i=0;i<4800&&strands<quota;i++){
    const j=3*Math.floor(rand()*limit)
    const a=tri[j],b=tri[j+1],c=tri[j+2],t=Math.sqrt(rand()),r=1-t,q=rand()*t
    function at(arr,k,h){return arr[k*a+h]*(1-r-q)+arr[k*b+h]*r+arr[k*c+h]*q}
    if(at(coat,4,0)<.96||at(blend,4,3)>.031)continue
    const part=Math.round(8*at(coat,4,3))
    root.set(at(p,3,0),at(p,3,1),at(p,3,2))
    face.set(at(n,3,0),at(n,3,1),at(n,3,2)).normalize()
    const outer=Math.abs(root.x),sign=Math.sign(root.x)
    const cheek=part===0&&outer>.102&&root.y<.04&&root.y>-.138&&root.z<.08
    if(!face.lengthSq()||part===0&&root.z<-.055&&outer<.128)continue
    if(!cheek&&rand()>(part===1?.65:part===2?.24:.33)+.21*(1-Math.abs(face.z)))continue
    if(part===1)flow.set(sign*(ears[0][0]-ear[0]),ears[0][1]-ear[1],54)
    else if(part===2)flow.set(sign*.53,1,.43)
    else{
      const outward=id===9?root.y*5-.16:root.y*3.1-.42
      flow.set(root.x*4.6,outward,.33-root.z*.3)
    }
    flow.normalize().addScaledVector(face,-flow.dot(face)).normalize()
    if(!flow.lengthSq())continue
    side.crossVectors(face,flow).normalize()
    const length=Math.min(.00886,volume*(.00421+rand()*.00315)*(cheek?1.31:1))
    const width=.000466+rand()*.00049
    const bundle=cheek?3:rand()<.74?2:1
    const fan=(rand()-.5)*.27
    for(let blade=0;blade<bundle&&strands<quota;blade++,strands++){
      const s=blade===0?0:blade===1?-1:1
      const h=length*(s?.58+.34*rand():1)
      const spread=s*.00116
      const thick=width*(s?.63:1)
      base.copy(root).addScaledVector(side,spread).addScaledVector(face,-.00064)
      tip.copy(root).addScaledVector(flow,h).addScaledVector(side,spread+h*(fan+.094*s))
      tip.addScaledVector(face,h*(.466+.211*rand()))
      normal.copy(face).addScaledVector(flow,.21).addScaledVector(side,.083*s).normalize()
      const index=p.length/3
      for(let k=0;k<3;k++){
        if(k===2)p.push(tip.x,tip.y,tip.z)
        else{
          const u=k?-thick:thick
          p.push(base.x+u*side.x,base.y+u*side.y,base.z+u*side.z)
        }
        const axis=k===2?normal:face
        n.push(axis.x,axis.y,axis.z)
        uv.push(at(uv,2,0),at(uv,2,1))
        for(let h=0;h<4;h++){
          blend.push(at(blend,4,h))
          views.push(at(views,4,h))
        }
        coat.push(1,at(coat,4,1),k===2?1:.08,at(coat,4,3))
      }
      tri.push(index,index+1,index+2)
      if(Math.abs(face.z)<.49||part===1)tri.push(index+2,index+1,index)
    }
  }
  layGuardCoat(id,p,n,uv,views,blend,coat,tri,limit,rand,portraitPoint)
}
