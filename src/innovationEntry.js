import * as T from 'three'

const up=new T.Vector3(0,1,0)
const steel=0x9ca6ae

function canopy(metal,light,p){
  const nodes=[[1.371,2.908,0],[6.008,2.986,0],[6.008,2.735,2.298],[1.426,2.809,2.379],[1.981,2.698,8.845],[6.676,2.697,8.061]]
  const planes=[[0,1,2],[0,2,3],[2,3,4],[2,4,5]].map(indices=>{
    const [a,b,c]=indices.map(i=>nodes[i])
    const dx=b[0]-a[0],dz=b[2]-a[2],du=c[0]-a[0],dv=c[2]-a[2]
    const det=dx*dv-dz*du
    return (u,d)=>{
      const s=((u-a[0])*dv-(d-a[2])*du)/det,t=(dx*(d-a[2])-dz*(u-a[0]))/det
      if(s<-.0001||t<-.0001||s+t>1.0001)return
      return a[1]+(b[1]-a[1])*s+(c[1]-a[1])*t
    }
  })
  const underside=(u,d)=>{
    for(const at of planes){
      const h=at(u,d)
      if(h)return h
    }
    throw new RangeError('Soffit sample outside the JCIT entrance canopy')
  }
  const sections=[]
  function strip(u,d,a){
    const edge=(w,offset)=>{
      const x=u+w*Math.cos(a),z=d+w*Math.sin(a)
      return p(x,underside(x,z)-offset,z)
    }
    sections.push([edge(-.115,.002),edge(-.106,.019),edge(-.086,.019),edge(-.079,.014),
      edge(.079,.014),edge(.086,.019),edge(.106,.019),edge(.115,.002)])
  }
  const step=Math.PI/24,r=.49
  const runs=[.046,.456,.868,1.273,1.62,1.94,2.187,2.318,2.443,2.691,3.046,3.46,3.86,4.26,4.66,5.06]
  for(const d of runs)strip(2.497,d,Math.PI)
  for(let j=0;j<=12;j++)strip(2.497+r*(1-Math.cos(step*j)),5.446+r*Math.sin(step*j),Math.PI-step*j)
  for(let i=1;i<=4;i++)strip(2.497+r+1.445*i/4,5.446+r,Math.PI/2)
  for(let j=1;j<=12;j++)strip(3.942+r*(1+Math.sin(step*j)),5.446+r*Math.cos(step*j),Math.PI/2-step*j)
  for(const d of runs.reverse())strip(4.922,d,0)
  const trim=[0x656e73,0xb7c0c4,0x525b5d,0xffe9d4,0x525b5d,0xb7c0c4,0x656e73]
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i]
    for(let k=0;k<7;k++)(k===3?light:metal).quad(a[k],b[k],b[k+1],a[k+1],trim[k])
  }
  for(const [u,d] of [[1.811,1.47],[5.615,1.52],[2.069,4.73],[5.596,4.75]]){
    const h=underside(u,d)
    for(let i=0;i<10;i++){
      const point=(j,r,drop)=>p(u+r*Math.cos(j*Math.PI/5),h-drop,d+r*Math.sin(j*Math.PI/5))
      metal.quad(point(i,.063,-.01),point(i+1,.063,-.01),point(i+1,.059,.014),point(i,.059,.014),steel)
      metal.triangle(point(i,.059,.014),point(i+1,.059,.014),p(u,h-.015,d),0x343b40)
    }
  }
}

function forecourtRails(metal,shell,p){
  function veneer(tri,map,color){
    const start=shell.p.length/3
    for(const v of tri)shell.vertex(p(...v),color,...map(...v),11)
    shell.indices.push(start,start+1,start+2)
  }
  function concrete(a,b,c,d,map,color=0xc1bfb9){
    const first=shell.p.length/3
    for(const v of [a,d,c,b])shell.vertex(p(...v),color,...map(...v),11)
    shell.indices.push(first,first+1,first+2,first,first+2,first+3)
  }
  const profile=[[7.172,1.028,7.571,1.048],[6.762,8.486,7.161,8.51],
    [6.688,9.571,7.084,9.639],[6.564,10.024,6.941,10.157],[6.388,10.429,6.733,10.641],
    [6.190,10.666,6.456,10.973],[5.888,10.852,6.069,11.210],[2.623,12.199,2.748,12.577]]
  const inside=[[7.071,.279],[6.692,8.486],[6.638,9.564],[6.510,10.019],[6.343,10.395],[6.142,10.623],[5.858,10.794],[2.617,12.147]]
  const dark=0x46525c
  const rows=profile.map(([u,d,x,z],k)=>{
    const [b,v]=inside[k],pad=k<2?.035:.084,dx=(u-x)*pad,dz=(d-z)*pad
    return [[b+dx,-.014,v+dz],[u+dx,.996,d+dz],[x,.996,z],
      p((u+x)/2,1.117,(d+z)/2),p((u+x)/2,1.193,(d+z)/2)]
  })
  const map=(u,h,d)=>[(d-.77*u)/1.142,h/.962+.016]
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i]
    concrete(a[0],a[1],b[1],b[0],map,0xb1b0ab)
    concrete(a[1],a[2],b[2],b[1],(u,h,d)=>[u/1.166,d/1.166])
    for(const k of [3,4])metal.beam(a[k],b[k],k===4?.041:.028,up,k===4?dark:steel)
    const n=Math.ceil(a[3].distanceTo(b[3])/1.36)
    if(i>2&&i<6)continue
    for(let j=i===1?0:1;j<=n;j++){
      const tip=a[4].clone().lerp(b[4],j/n)
      const bottom=tip.clone().addScaledVector(up,-.205)
      metal.beam(bottom,tip,.033,new T.Vector3(1,0,0),dark,.043)
      metal.beam(bottom,bottom.clone().addScaledVector(up,.024),.079,new T.Vector3(1,0,0),steel,.107)
    }
  }
  const [bottom,top,edgeTop,r1,r2]=rows.at(-1)
  const end=[-1.425,.996,13.852],outside=[-1.268,.996,14.237]
  const foot=[-.411,-1.415,12.351],mid=[.042,.052,12.817],tip=[-.249,-1.371,12.288]
  const apex=[1.662,-.126,12.186],low=[-1.212,-.942,12.867],last=[-1.812,-1.483,12.857]
  concrete(top,edgeTop,outside,end,(u,h,d)=>[u/1.166,d/1.166])
  for(const tri of [[foot,top,tip],[tip,top,apex],[tip,apex,bottom],[bottom,apex,top],[top,foot,mid],[end,top,mid],
    [mid,foot,low],[mid,low,end],[end,low,last],[low,foot,last],
    [[-1.821,-1.543,12.825],foot,[-.429,-1.543,12.315]],[last,foot,[-1.821,-1.543,12.825]]]){
    veneer(tri,map,0xb1b0ab)
  }
  for(const [i,r] of [r1,r2].entries()){
    const v=p(-1.345,i?1.193:1.117,14.041)
    metal.beam(r,v,i?.041:.028,up,i?dark:steel)
    if(i)for(let j=1;j<=4;j++){
      const h=r.clone().lerp(v,j/4)
      metal.beam(h.clone().addScaledVector(up,-.205),h,.033,new T.Vector3(1,0,0),dark,.043)
    }
  }
  const a=[-3.011,1.165,2.661],b=[.543,1.165,3.802],c=[1.057,-.016,5.853],d=[-1.992,-1.552,7.043]
  const leftMap=(u,h,v)=>[(u*.953+v*.307)/1.09,1+(1.162-h)*1.11]
  const o=[-1.393,.441,4.264],n=[.201,.023,5.438]
  for(const tri of [[a,b,o],[b,n,o],[b,c,n],[o,n,d],[n,c,d],[a,o,d]]){
    veneer(tri.reverse(),leftMap,0xb4b6b8)
  }
  veneer([[-1.675,-1.562,7.272],c,d],leftMap,0xb4b6b8)
  const inner=(u,h,d)=>[d/1.13,h/1.145]
  const lowEdge=[.884,.014,4.899],near=[.528,1.17,3.228],rear=[-2.679,1.17,2.196]
  const left=[-2.327,.014,3.866],crown=[-2.999,1.17,2.654]
  for(const tri of [[lowEdge,near,b],[b,c,lowEdge],[left,rear,near],[near,lowEdge,left],[b,near,crown],[crown,near,rear]]){
    veneer(tri,(u,h,v)=>[(u*.953+v*.307)/1.09,(h-.32*v)/1.32],0xbdbbb9)
  }
  concrete([-2.671,1.163,2.227],[-2.319,.015,3.884],[-4.942,-.01,-8.393],[-4.979,1.163,-8.336],inner)
  concrete([-4.406,1.164,-3.728],[-4.3,-.253,-3.077],[-3.056,-1.339,2.693],[-3.011,1.165,2.66],inner)
  const edge=[-2.057,-1.644,7.015]
  const base=[-3.056,-1.339,2.693],corner=[-3.011,1.165,2.66]
  for(const [i,j,k] of [[edge,corner,base],[corner,edge,d]]){
    veneer([i,j,k],inner,0xc6c5c0)
  }
}

export function innovationEntry(frames,light,shell,p){
  canopy(frames,light,p)
  forecourtRails(frames,shell,p)
}
