import * as T from 'three'

const seal=0x112736,alloy=0x73848c,grip=0x294658,ceramic=0xe2e4dd
const enamel=0x147f7a,mint=0x55f4d9,brass=0xd3ac6b

function housing(){
  const points=[],indices=[],colors=[],color=new T.Color()
  function polygon(row,tone,factor=1){
    const n=points.length/3
    color.set(tone).multiplyScalar(factor)
    for(const p of row){
      points.push(...p)
      colors.push(color.r,color.g,color.b)
    }
    for(let j=2;j<row.length;j++)indices.push(n,n+j-1,n+j)
  }
  function shell(x,z,w,d,r,profile){
    let last
    for(const [y,inset,tone] of profile){
      const a=w*.5-inset,b=d*.5-inset
      const k=Math.min(r,a*.72,b*.72)
      const row=(r?[[-a+k,-b],[-a,-b+k],[-a,b-k],[-a+k,b],[a-k,b],[a,b-k],[a,-b+k],[a-k,-b]]:[[-a,-b],[-a,b],[a,b],[a,-b]]).map(([u,v])=>[x+u,y,z+v])
      if(!last)polygon(row.slice().reverse(),tone,.62)
      else for(let i=0;i<row.length;i++){
        const j=(i+1)%row.length
        polygon([last[i],last[j],row[j],row[i]],tone,y<.08?.71:1)
      }
      last=row
    }
    polygon(last,profile.at(-1)[2])
  }
  function part(x,y,z,w,h,d,tone,r=0){
    shell(x,z,w,d,r,[[y-h*.5,0,tone],[y+h*.5,0,tone]])
  }
  shell(0,0,.763,.507,.033,[[.016,.022,seal],[.049,0,seal],[.08,0,grip],[.092,.007,alloy],[.284,.007,enamel],[.303,.001,enamel],[.313,.001,seal],[.326,.003,mint],[.337,0,grip]])
  shell(0,0,.766,.508,.037,[[.336,.003,seal],[.351,0,alloy],[.426,0,ceramic],[.448,.018,ceramic]])
  part(0,.448,0,.361,.01,.308,grip,.029)
  part(0,.455,0,.339,.01,.284,ceramic,.025)
  part(0,.462,0,.21,.013,.069,enamel)
  part(0,.461,0,.069,.013,.21,enamel)
  for(const s of [-1,1]){
    const x=s*.285
    shell(x,0,.081,.54,.014,[[0,.013,seal],[.02,0,grip],[.445,0,grip],[.47,.012,seal]])
    part(x,.47,0,.03,.006,.462,alloy)
    part(0,.18,s*.257,.263,.145,.021,ceramic,.009)
    part(0,.18,s*.27,.148,.048,.009,enamel)
    part(0,.18,s*.269,.048,.117,.009,enamel)
    part(s*.386,.212,0,.02,.134,.214,grip)
    part(s*.405,.246,0,.029,.033,.185,alloy)
    for(const k of [-1,1]){
      part(x,.304,k*.274,.097,.135,.023,seal)
      part(x,.312,k*.289,.071,.103,.014,alloy)
      part(x,.342,k*.298,.048,.025,.008,grip)
      part(x,.288,k*.298,.053,.011,.008,brass)
      part(s*.405,.215,k*.084,.034,.073,.02,seal)
      part(s*.226,.444,k*.213,.025,.029,.038,alloy)
      part(s*.186,.136,k*.251,.026,.097,.019,grip)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function coating(){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.54,metalness:.16})
  material.customProgramCacheKey=()=>'case-enamel'
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 packMM;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      packMM=position*1000.;`)
    shader.fragmentShader='varying vec3 packMM;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec3 q=abs(packMM);
      float aa=max(.15,length(fwidth(q)));
      float visible=1.-smoothstep(3.,12.,aa);
      float strap=1.-smoothstep(0.,54.,abs(q.x-285.));
      float groove=1.-smoothstep(0.,28.,abs(q.y-331.));
      float slats=clamp((q.x-132.)*.035,0.,1.)*(1.-smoothstep(212.,246.,q.x));
      float rib=smoothstep(0.,.65,cos(.29*q.x))*slats;
      float crown=smoothstep(421.,447.,q.y);
      float rim=1.-smoothstep(.5,1.2+aa,abs(q.z-202.));
      float metal=step(267.,q.z)+step(463.,q.y);
      diffuseColor.rgb*=.75+.25*smoothstep(24.,286.,q.y);
      diffuseColor.rgb*=1.-.31*strap-.16*groove-visible*(.21*rim+.22*rib)*crown;
      float braid=smoothstep(.1,.7,cos(dot(packMM,vec3(.73,.62,-.86))));
      diffuseColor.rgb*=1.+visible*(braid-.5)*(.026+.184*strap);
      roughnessFactor=clamp(.61-.23*metal+.21*strap,.21,.92);
      if(q.y>313.&&q.y<326.&&q.z<264.&&q.x<385.)totalEmissiveRadiance+=.387*vColor.rgb;
    `)
  }
  return material
}

export function medicalCase(capacity){
  return new T.InstancedMesh(housing(),coating(),capacity)
}
