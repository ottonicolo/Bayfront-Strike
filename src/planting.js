import * as T from 'three'
const tau=Math.PI*2
export function plantFerns(d,maps){
  const ferns=d.layer('ferns')
  const foliage=new T.MeshLambertMaterial({map:maps.fern,vertexColors:true,side:T.DoubleSide,alphaTest:.41,alphaToCoverage:true})
  foliage.name='Bird’s nest fern'
  foliage.onBeforeCompile=program=>{
    program.fragmentShader=program.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 soar=mat3(viewMatrix)*vec3(.0,1.,.0);
      normal=normalize(normal*.72+soar*.68);
    `)
  }
  d.palette.ferns=foliage
  let seed=135831
  const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
  return (b,x,y,z,scale=1,n=17)=>{
    for(let j=0;j<n;j++){
      const angle=2.399963*j+rnd()*.52
      const c=Math.cos(angle),s=Math.sin(angle)
      const inner=j/n
      const length=(.57+rnd()*.31)*scale
      const width=(.27+.084*rnd())*length
      const r=length*(1-inner*.717)*(.71+rnd()*.33)
      const droop=length*(.799-.694*inner)*(.819+.18*rnd())
      const wobble=rnd()*tau
      const tint=new T.Color(.334+.167*rnd(),.559+rnd()*.31,.392+.24*rnd())
      const point=(u,v)=>{
        const ridge=Math.abs(u-.5)*2
        const across=(u-.5)*width+.021*Math.sin(5.3*v+wobble)
        const lean=(.061+Math.pow(v,1.28))*r
        const lift=length*v-droop*v*v+.021*ridge*Math.sin(7.84*v+wobble)
        return b.at(x+lean*c-across*s,y+lift,z+lean*s+across*c)
      }
      for(let i=0;i<6;i++){
        const l=i/6,t=(i+1)/6
        const col=tint.clone().multiplyScalar(.39+.61*t)
        for(let a=0;a<2;a++){
          const u0=.226+.274*a,u1=u0+.274
          ferns.face(point(u0,l),point(u1,l),point(u1,t),point(u0,t),col,[u0,l,u1,l,u1,t,u0,t])
        }
      }
    }
  }
}
