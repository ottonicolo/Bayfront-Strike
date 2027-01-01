import * as T from 'three'
import {SuitPart,tau,tone} from './suit-geometry.js'

export const sides=[-1,1]
export const smooth=(a,b,x)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}
export const mix=(a,b,t)=>t<=0?a:t>=1?b:[
  a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,...a.slice(3)
]
export const fur=hex=>tone(hex,14,.008,.835,0,.044)
export const earFur=hex=>tone(hex,16,.008,.83,0,.046)
export function packed(data,size,Type=Uint8Array,scale=255){
  const values=new Type(data.length)
  for(let i=0;i<data.length;i++)values[i]=Math.round(Math.max(0,Math.min(1,data[i]))*scale)
  return new T.BufferAttribute(values,size,true)
}
export function compactMargins(data,round=false){
  const values=new Uint8Array(data.length)
  for(let i=0;i<data.length;i++)values[i]=Math.min(255,round?Math.round(data[i]):data[i])
  return new T.BufferAttribute(values,4)
}

export class AnimalMesh extends SuitPart{
  count(close,medium,distant){
    return this.high?close:this.far?distant:medium
  }
  rings(color,rows,n,warp){
    const start=this.p.length/3
    for(let j=0;j<rows.length;j++){
      const [y,rx,rz,cx,cz,shade=1]=rows[j],row=start+j*n
      for(let i=0;i<n;i++){
        const a=tau*i/n,u=Math.sin(a),f=Math.cos(a)
        const p=new T.Vector3(cx+rx*u,y,cz-rz*f)
        const c=warp?.(p,u,f,j,a)??color
        this.vertex(p,c,shade*(p.shade??1))
        if(j){
          const left=row+i,right=row+(i+1)%n
          this.ids.push(left-n,left,right,left-n,right,right-n)
        }
      }
    }
    const end=start+(rows.length-1)*n
    for(let i=1;i<n-1;i++){
      this.ids.push(start,start+i,start+i+1,end,end+i+1,end+i)
    }
  }
  sphere(color,x,y,z,rx,ry,rz,n=this.count(14,9,6),m=this.count(8,5,3),warp){
    const rows=[]
    for(let i=0;i<m;i++){
      const t=Math.PI*((i+.21)/(m-.58)-.5),r=Math.cos(t)
      rows.push([y+ry*Math.sin(t),rx*r,rz*r,x,z,.91+.09*Math.sin(t)])
    }
    this.rings(color,rows,n,warp)
  }
  finish(){
    this.pending.length=0
    const g=super.finish()
    g.setAttribute('color',packed(g.attributes.color.array,3,Uint16Array,65535))
    g.setAttribute('coating',packed(g.attributes.coating.array,4))
    const {textile,margins,travel}=g.attributes
    const tags=new Uint8Array(textile.array.length)
    for(let i=0;i<textile.count;i++){
      tags[4*i+1]=Math.round(128+(textile.getZ(i)===15?this.eyeY:0))
      tags[4*i+2]=textile.getZ(i)
      tags[4*i+3]=1
    }
    g.setAttribute('textile',new T.BufferAttribute(tags,4))
    g.setAttribute('margins',compactMargins(margins.array,true))
    g.setAttribute('travel',new T.BufferAttribute(new Uint8Array(travel.array.length),3))
    return g
  }
}
