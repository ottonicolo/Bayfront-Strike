import {unzlibSync} from 'three/addons/libs/fflate.module.js'
import {pitch,elevations} from './relief.js'

const field=unzlibSync(typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(elevations):Uint8Array.from(atob(elevations),c=>c.charCodeAt(0)))
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const smooth=(a,b,v)=>{
  const t=clamp((v-a)/(b-a))
  return t*t*(3-2*t)
}
export const lerp=(a,b,x)=>a+(b-a)*x
const square=x=>x*x
export function radius(mark,x,y){
  const dx=x-mark[0],dy=y-mark[1]
  return square(dx/mark[2])+square((dy-dx*mark[4])/mark[3])
}
function sample(id,x,y){
  const u=clamp(x*pitch*.001-.5,0,pitch-1.001),v=clamp(y*pitch*.001-.5,0,pitch-1.001)
  const a=Math.floor(u),b=Math.floor(v),k=id*pitch*pitch+b*pitch+a
  return lerp(lerp(field[k],field[k+1],u-a),lerp(field[k+pitch],field[k+pitch+1],u-a),v-b)
}
function relief(id,x,y,step){
  const depth=sample(id,x,y)
  const avg=(sample(id,x-step,y)+sample(id,x+step,y)+sample(id,x,y-step)+sample(id,x,y+step))*.25
  return clamp((depth-avg)*.42,-8,8)*smooth(52,114,depth)
}
function mound(d){
  return Math.exp(-1.34*d)
}
export function spline(points,t,index){
  const k=Math.min(points.length-2,Math.max(0,Math.floor(t))),f=t-k
  const a=points[Math.max(0,k-1)][index],b=points[k][index],c=points[k+1][index],d=points[Math.min(k+2,points.length-1)][index]
  return b+.5*f*((c-a)+f*((2*a-5*b+4*c-d)+f*(3*(b-c)+d-a)))
}
export function widthAt(form,v){
  const nodes=form.cheek,last=nodes.length-1
  let i=0
  while(i<last-1&&v>nodes[i+1][0])i++
  const [lo,x]=nodes[i],[hi,y]=nodes[i+1],before=nodes[Math.max(0,i-1)],next=nodes[Math.min(last,i+2)]
  const t=clamp((v-lo)/(hi-lo))
  const a=(y-before[1])/(hi-before[0]),b=(next[1]-x)/(next[0]-lo)
  return x+(y-x)*t*t*(3-2*t)+(hi-lo)*t*(1-t)*((1-t)*a-t*b)
}

export function faceSurface(id,form,u,v,front,t,detailed){
  const [fore,back,bias]=form.dome
  const swell=Math.sqrt(Math.max(0,4*t*(1-t)))
  const s=Math.abs(u-form.center[0]),cheek=1+.044*Math.cos(3.4*t-2)
  const shift=(bias+18*Math.cos(t*3.84))-(form.mane?0:104)*smooth(.7,1,t)
  const nz=Math.abs(front)
  let dist=shift-(front>=0?fore*cheek:back)*front*swell
  let eye=0,nose=0,mouth=0,glass=0,fur=1
  const [nx,ny,nw,nh,lift]=form.nose
  if(front>0){
    const [mx,my,mw,mh,amount]=form.muzzle
    const bridge=square((u-nx)/nw)+square((v-ny)/nh)
    const snout=square((u-mx)/mw)+square((v-my)/mh)
    const junction=clamp(front*2.4)*smooth(0,.16,t)*smooth(1,.923,t)
    const jowls=square((Math.abs(u-mx)-mw*.43)/(mw*.64))+square((v-my)/(mh*.77))
    const distance=Math.sqrt(bridge)
    nose=1-smooth(.81,1.17,distance)
    let sculpt=amount*(.73*mound(snout*.61)+.22*mound(jowls))+lift*(.25*mound(bridge*.48)+.81*Math.sqrt(Math.max(0,1-bridge)))
    for(const mark of form.eyes){
      const d=radius(mark,u,v)
      eye=Math.max(eye,1-smooth(.74,1.33,d))
      sculpt+=39*mound(d*.91)-13*mound(d*.4)+12*mound(square((u-mark[0])/mark[2])+square((v-mark[1]+mark[3]*1.03)/(mark[3]*.4)))
    }
    if(form.mouth){
      const [x,y,w,h,d]=form.mouth
      const k=square((u-x)/w)+square((v-y)/h)
      mouth=1-smooth(.65,1.2,k)
      sculpt-=d*mound(k)
      sculpt+=.28*d*mound(square((u-x)/(w*.76))+square((v-y-h*.51)/(h*.49)))
    }
    if(form.glasses)for(const lens of form.glasses){
      const d=radius(lens,u,v)
      glass=Math.max(glass,1-smooth(.67,1.12,d))
      sculpt+=82*(1-smooth(.22,1.3,d))
    }
    if(form.mane)sculpt+=22*mound(square((u-500)/215)+square((v-596)/228))
    const jaw=[88,141,126,94,79,62,86,31,71,166,97,65][id]
    const smile=[.85,.824,.815,.816,.834,.82,.812,.814,.801,.699,.84,.797][id]
    const wide=form.mouth?.[2]??mw*.68
    const jawHeight=(form.cheek.at(-1)[0]-form.cheek[0][0])*.225
    const jawT=square((t-smile)/.225)
    sculpt+=jaw*mound(square((u-mx)/(wide*1.56))+jawT)
    sculpt+=19*mound(square((v-my-mh*.37)/jawHeight)+square((u-mx)/(mw*.86)))
    sculpt+=21*mound(square((v-my+mh*.21)/(mh*1.33))+square((u-mx)/(mw*1.63)))
    sculpt-=lift*.218*mound(bridge)
    const bridgeHeight=form.wool?41:form.mane?43:51
    sculpt+=bridgeHeight*mound(square((u-mx)/278)+square((v-ny+161)/174))
    sculpt+=28*mound(square((u-mx)/185)+square((v-my-48)/126))
    sculpt-=34*mound(square((u-mx)/91)+square((v-my+6)/93))
    const furry=Math.max(eye,nose,mouth,glass)
    fur=(1-furry)*junction+1-junction
    if(detailed)sculpt+=relief(id,u,v,43)*(1-.53*eye)
    dist-=sculpt*junction
  }
  if(form.mane){
    const wave=Math.atan2(v-528,u-500)+.21*Math.cos(t*6)
    dist-=front*(8+13*Math.cos(16*wave+2.6*t))*smooth(.45,.79,Math.hypot(s/480,(v-500)/498))
  }else if(form.wool){
    const curls=14*Math.cos(v*.052+1.42*Math.sin(u*.046))*Math.cos(u*.037+Math.sin(v*.054))
    dist-=front*curls*(front>0?smooth(.61,1.08,Math.hypot(s/293,(v-557)/308)):1)
  }else if(front<0){
    dist-=front*4*Math.cos(u*.052+1.7*Math.sin(v*.015))*(v<ny?.95:.7)
  }
  const center=smooth(.13,.53,front)
  if(form.wool)fur*=1-center*(1-smooth(.72,1,Math.hypot(s/278,(v-571)/252)))
  return {z:dist,eye:eye*center,fur,polish:Math.max(nose*.68,eye,mouth*.2,glass)*center}
}
