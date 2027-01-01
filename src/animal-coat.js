import {Vector3} from 'three'
import {forms} from './animal-forms.js'

const combs=[
  [74,.014,.51,.07],[143,.023,.72,.21],[98,.016,.6,.13],[126,.018,.76,.22],
  [163,.027,.78,.25],[92,.014,.53,.09],[159,.024,.72,.18],[84,.014,.49,.11],
  [135,.016,.63,.26],[187,.033,.77,.27],[126,.019,.66,.21],[148,.024,.68,.22]
]

const whiskers=[
  null,null,[.46,.08,.27],[.96,.145,.20],[.45,.146,.15],[.41,.052,.18],
  [.37,.097,.14],null,null,[.82,.15,.22],[.94,.13,.21],null
]

export function layGuardCoat(id,p,n,uv,angles,blends,coat,tri,limit,rand,site){
  const [quota,span,fan,parting]=combs[id]
  const {ears,center,nose}=forms[id]
  const root=new Vector3(),face=new Vector3(),flow=new Vector3(),across=new Vector3()
  const tip=new Vector3(),shade=new Vector3()
  const pin=ears[0],end=ears.at(-1)
  const left=(id%3+.0101)/3,bottom=(3-Math.floor(id/3)+.0101)/4
  const map=(i,u,v,bend,t)=>{
    uv.push(Math.min(left+.3265,Math.max(left,uv[2*i]+u)),Math.min(bottom+.2449,Math.max(bottom,uv[2*i+1]+v)))
    for(let j=0;j<4;j++){
      angles.push(angles[4*i+j])
      blends.push(blends[4*i+j])
    }
    coat.push(1,bend,t,coat[4*i+3])
  }
  let emitted=0
  for(let k=0;k<quota*10&&emitted<quota;k++){
    const a=tri[3*Math.floor(rand()*limit)]
    if(coat[a*4]<.982||blends[a*4+3]>.011)continue
    const part=Math.round(8*coat[a*4+3])
    root.fromArray(p,a*3)
    face.fromArray(n,a*3)
    if(face.lengthSq()<.99)continue
    const s=Math.sign(root.x),h=Math.abs(root.x),back=root.z>0
    const ear=part===1
    if(ear&&(coat[a*4+1]<.21||coat[a*4+1]>.95))continue
    if(part===0){
      if(root.y<-.155||root.y>.149||h<.115&&!back||root.z<-.114||Math.abs(face.z)>.875)continue
      if(h<.13&&rand()<.7)continue
      const ridge=id===9||id===4||id===6
      flow.set(s*(.53+fan),root.y*4.83-(ridge?.62:.85),.816-.67*root.y)
    }else if(ear){
      flow.set(s*(pin[0]-end[0]),pin[1]-end[1],19)
      if(id===11||id===2)flow.lerp(tip.set(s*39,-213,-20),.64)
      if(coat[a*4+1]>.88)flow.y-=98
    }else if(part===2){
      flow.set(s*.56,.9,.41)
    }else if(part===4){
      flow.set(face.y,-face.x,.27)
    }else continue
    flow.addScaledVector(face,-flow.dot(face)).normalize()
    if(flow.lengthSq()<.99)continue
    across.crossVectors(face,flow).normalize()
    const length=span*(.69+.47*rand())*(part===0?.957:ear?.663:.44)
    const radius=length*(.09+.088*rand())
    const twist=parting*(2*rand()-1)
    const lean=(part===4?.137:part===0?.262:.189)+.157*rand()
    const first=p.length/3
    const bend=coat[a*4+1]
    for(let j=0;j<3;j++){
      const t=j*.392,breadth=radius*[.78,1,.41][j]
      for(let h=-1;h<=1;h++){
        const height=length*(-.119+t*(lean+.278-.28*t)-Math.abs(h)*.073+.053)
        tip.copy(root).addScaledVector(flow,length*t)
          .addScaledVector(across,h*breadth+twist*t*t*length)
          .addScaledVector(face,height)
        shade.copy(face).addScaledVector(across,h*.205).addScaledVector(flow,.16*(t-.55)).normalize()
        p.push(tip.x,tip.y,tip.z)
        n.push(shade.x,shade.y,shade.z)
        map(a,(root.x-tip.x)*.472,(tip.y-root.y)*.46,bend,.10+t*.49)
      }
      if(j)for(let h=0;h<2;h++){
        const idx=first+3*j+h
        tri.push(idx-3,idx,idx+1,idx-3,idx+1,idx-2)
      }
    }
    tip.copy(root).addScaledVector(flow,length).addScaledVector(face,lean*length)
      .addScaledVector(across,length*twist)
    p.push(tip.x,tip.y,tip.z)
    n.push(face.x,face.y,face.z)
    map(a,(root.x-tip.x)*.472,(tip.y-root.y)*.46,bend,.79)
    tri.push(first+6,first+9,first+7,first+7,first+9,first+8)
    emitted++
  }
  const style=whiskers[id]
  if(!style)return
  const [coverage,spread,depth]=style,mm=center[2]
  const [mx,,mw,mh]=forms[id].muzzle
  const count=coverage>.5?3:2
  for(const s of [-1,1])for(let j=0;j<count;j++){
    const x=mx+s*mw*(.63+.104*j)
    const y=nose[1]+(id===3?.019:id===9?-.031:.102)*mh+j*mh*.162
    root.copy(site(id,x,y))
    const length=mm*coverage*(.517-j*.036)
    const index=p.length/3
    const sections=7
    for(let i=0;i<=sections;i++){
      const t=i/sections
      const w=.00087*(1-.932*t)
      tip.copy(root)
      tip.x-=s*t*length
      tip.y+=length*((spread-j*.104)*t-.099*t*t+.072*Math.sin(Math.PI*t))
      tip.z+=length*t*(depth+.69*t)+.002
      for(const sign of [-1,1]){
        p.push(tip.x,tip.y+sign*w,tip.z)
        n.push(-s*.6,0,-.8)
        uv.push((id%3+(10+1.004*x)/1024)/3,1-(Math.floor(id/3)+(10+1.004*y)/1024)/4)
        angles.push((2*(id%3)+.5)/6,1-(Math.floor(id/3)+.5)/4,(2*(id%3)+1.5)/6,1-(Math.floor(id/3)+.5)/4)
        blends.push(0,0,0,0)
        coat.push(1,t,t*.42,.625)
      }
      if(!i)continue
      const a=index+2*i
      tri.push(a-2,a,a+1,a-2,a+1,a-1,a-1,a+1,a-2,a+1,a,a-2)
    }
  }
}
