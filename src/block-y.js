import {lettering,signGroup} from './lettering.js'
import * as T from 'three'
import {environment} from './maps.js'

const walls=[
  [79.72,-194.829,100.374,-202.278,36.39],
  [104.086,-202.532,123.768,-197.192,36.29],
  [126.884,-195.001,140.918,-178.05,36.23],
  [78.088,-195.651,79.72,-194.829,36.39],
  [100.374,-202.278,100.9,-203.48,36.39],
  [103.46,-203.65,104.086,-202.532,36.29],
  [123.768,-197.192,125.179,-198.216,36.29],
  [140.918,-178.05,142.366,-178.227,36.23],
  [61.334,-204.228,64.267,-196.083,30.11],
  [64.267,-196.083,66.478,-190.089,46.39],
  [66.478,-190.089,69.86,-191.33,46.39],
  [64.267,-196.083,66.265,-190.36,30.13,31.73],
  [66.265,-190.36,69.81,-191.61,30.13,37.06],
  [66.23,-195.36,65.41,-193.54,31.73,37.06],
  [65.41,-193.54,66.54,-190.49,31.73,37.06],
  [69.81,-191.61,74.68,-193.336,30.13],
  [64.267,-196.083,66.24,-195.36,30.11,37.06],
  [64.267,-196.083,68.839,-194.456,37.06,46.39],
  [68.839,-194.456,69.81,-191.61,37.06,46.39],
  [64.818,-205.431,61.334,-204.228,30.11],
  [65.689,-207.347,64.818,-205.431,30.11],
  [68.655,-208.421,65.689,-207.347,30.11],
  [69.442,-210.285,68.521,-208.338,30.1],
  [72.246,-211.335,69.442,-210.285,30.1],
  [73.199,-213.238,72.246,-211.335,30.1],
  [149.913,-167.771,154.721,-171.521,46.40],
  [149.913,-167.771,154.721,-171.521,29.86,31.72],
  [149.913,-167.771,152.6,-170.07,31.72,37.06],
  [152.6,-170.07,152.58,-171.66,31.72,37.06],
  [148,-170.41,149.736,-171.871,37.06,46.40],
  [154.721,-171.521,161.354,-176.923,29.86],
  [144.90,-174.1,148,-170.41,29.88,31.72],
  [144.87,-173.77,147.94,-170.17,31.72,37.06],
  [144.90,-174.1,148,-170.41,37.06],
  [148,-170.41,149.91,-168.18,46.4],
  [147.94,-170.17,149.913,-167.771,29.86,37.06],
  [152.58,-171.66,154.721,-171.521,31.72,37.06],
  [149.736,-171.871,154.721,-171.521,37.06,46.40],
  [161.354,-176.923,158.954,-179.748,29.86],
  [158.954,-179.748,159.118,-181.851,29.86],
  [159.118,-181.851,157.177,-184.253,29.86],
  [157.192,-184.155,157.453,-186.259,29.86],
  [157.453,-186.259,155.501,-188.587,29.86],
  [155.501,-188.587,155.722,-190.657,29.86],
  [155.722,-190.657,153.784,-192.984,29.86],
  [153.784,-192.984,154.063,-195.114,29.86],
  [154.098,-195.124,139.801,-212.352,29.86],
  [139.801,-212.352,136.796,-213.123,29.86],
  [136.796,-213.123,135.158,-215.051,29.86],
  [135.158,-215.051,133.645,-215.514,29.86],
  [133.645,-215.514,132.891,-216.372,29.86],
  [132.891,-216.372,128.793,-217.545,29.86],
  [123.10,-219.50,120.18,-223.18,29.86],
  [120.18,-223.18,115.60,-221.50,29.86],
  [115.60,-221.50,110.832,-222.762,29.86],
  [110.05,-222.48,105.893,-223.662,29.86],
  [97.905,-223.701,76.896,-216.193,29.86],
  [76.896,-216.193,75.942,-214.123,29.86],
  [75.942,-214.123,73.199,-213.238,29.86]
]
const tiers=[33.31,37.78,41.32,44.98,49.49,53.98,58.49,62.96,67.51]
const frame=0x263b45,trim=0x829097,clay=0xe1dfdf,soffit=0xc3c6c2,steel=0x838f94
const {hypot,round,sin,cos,PI,max,min}=Math
const v=(x,y,z)=>new T.Vector3(x,y,z)
const materialIndex={brick:0,metal:1,glass:2,stone:3}

function batch(material){
  const vertices=[],colors=[],indices=[],uv=[],color=new T.Color()
  function quad(a,b,c,d,tint,u=0,h=0,w=a.distanceTo(b),height=a.distanceTo(d)){
    const k=vertices.length/3
    color.setHex(tint)
    for(const point of [a,b,c,d]){
      vertices.push(point.x,point.y,point.z)
      colors.push(color.r,color.g,color.b)
    }
    uv.push(u,h,u+w,h,u+w,h+height,u,h+height)
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  function attach(root){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material)
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  }
  return {quad,attach}
}

function facadeMaterial(maps){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const cube={value:null},available={value:0}
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{skyMap:{value:maps.sky},localCube:cube,hasCube:available})
    s.vertexShader='varying vec3 facadeAt;varying vec2 sheet;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n facadeAt=position;sheet=uv;')
    s.fragmentShader=environment+`
      varying vec3 facadeAt;
      varying vec2 sheet;
      uniform samplerCube localCube;
      uniform float hasCube;
      float roll(float h,float width){
        float f=max(.0001,fwidth(h));
        return (1.-smoothstep(width-f*.52,width+f*.52,abs(fract(h+.5)-.5)))*min(1.,2.*width/f);
      }
    `+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 N=inverseTransformDirection(normal,viewMatrix);
      vec3 V=normalize(cameraPosition-facadeAt);
      vec3 tangent=normalize(vec3(N.z,0.,-N.x));
      float rnd=fract(31.19*fract(floor(sheet.x)*.77+floor(facadeAt.y/4.5)*.186+N.x));
      vec3 R=reflect(-V,normalize(N+tangent*(rnd-.5)*.024));
      vec3 street=mix(vec3(.082,.129,.162),cloudLight(R),smoothstep(-.25,.23,R.y));
      if(hasCube>.5)street=mix(street,brushedReflection(localCube,R),.87*(1.-smoothstep(-.05,.46,R.y)));
      float rim=pow(1.-abs(dot(V,N)),3.);
      float reveal=sheet.x+.22*dot(tangent,V)/(.35+abs(dot(N,V)));
      float shade=1.-.25*smoothstep(.78,.99,sheet.y)-.24*roll(reveal,.027);
      float blinds=roll(sheet.y*18.,.13)*step(.77,rnd)*smoothstep(.38,.43,sheet.y);
      vec3 reflection=street*vec3(.11,.225,.363)*(.57+.46*rnd+rim);
      vec3 glass=(reflection+.32*outgoingLight+vec3(.004,.016,.026)+vec3(.055,.066,.07)*blinds)*shade;
      if(vColor.g>vColor.b)glass=mix(glass*vec3(.46,.72,.48),vec3(.012,.062,.067),.34);
      outgoingLight=glass*mix(.53,1.,smoothstep(13.,32.,facadeAt.y));
      #include <opaque_fragment>
    `)
  }
  return {material,probe:t=>{cube.value=t;available.value=t?1:0}}
}

function mechanicalRoof(batches,section,campus){
  const surface=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x82898a,shininess:33})
  surface.customProgramCacheKey=()=> 'y-plant'
  surface.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 panelXY;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n panelXY=uv;')
    s.fragmentShader=`
      varying vec2 panelXY;
      float seam(float p,float halfWidth){
        float f=max(fwidth(p),.0001);
        float line=abs(fract(p+.5)-.5);
        return (1.-smoothstep(halfWidth-.6*f,halfWidth+.6*f,line))*(1.-smoothstep(.25,.8,f));
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 xy=panelXY;
      if(vColor.b>vColor.r*1.5){
        float line=max(seam(xy.x*6.,.026),seam(xy.y*12.,.026));
        float lead=seam(xy.x*13.,.019);
        diffuseColor.rgb*=.76+.13*lead;
        diffuseColor.rgb+=vec3(.096)*line;
      }else{
        float dark=seam(xy.y*9.6,.21);
        float bright=seam(xy.y*9.6+.235,.095);
        diffuseColor.rgb*=.64-.407*dark+.31*bright;
      }
    `)
  }
  const roof=batches.length
  batches.push(batch(surface))
  const {metal}=materialIndex
  const q=batches[metal].quad
  for(const [x,z,u,w,h,rows,y] of [
    [87.74,-213.48,101.05,-218.23,5.78,2,81.55],
    [111.42,-220.42,125.43,-216.67,2.52,1,81.55],
    [111.96,-216.35,126.43,-212.52,4.47,2,81.55],
    [76.33,-201.43,89.76,-206.39,1.94,1,81.744]
  ]){
    const s=section(x,z,u,w),n=round(s.len/1.53),step=s.len/n
    for(let j=0;j<rows;j++){
      const z0=j*h/rows,z1=z0+h/rows-.09
      const pt=(t,d,e=0)=>s.pt(t,y+.157-.045*(d-z0)+e,d)
      for(let i=0;i<n;i++){
        const from=i*step,to=from+step-.029
        const a=pt(from,z0),b=pt(to,z0),c=pt(to,z1),d=pt(from,z1)
        for(const [i,j,k,l] of [[a,b,pt(to,z0,-.069),pt(from,z0,-.069)],[d,c,pt(to,z1,-.069),pt(from,z1,-.069)],
          [b,c,pt(to,z1,-.069),pt(to,z0,-.069)],[a,d,pt(from,z1,-.069),pt(from,z0,-.069)]])q(i,j,k,l,0x747f83)
        q(a,b,c,d,0xc4c6c6)
        batches[roof].quad(pt(from+.027,z0+.027,.009),pt(to-.027,z0+.027,.009),pt(to-.027,z1-.027,.009),pt(from+.027,z1-.027,.009),0x526680,0,0,1,1)
        const sub=from+.21
        q(pt(sub,z0+.25,-.045),pt(to-.21,z0+.25,-.045),s.pt(to-.21,y-.008,z0+.25),s.pt(sub,y-.008,z0+.25),steel)
      }
    }
  }
  for(const [x,z,u,w,lower,upper] of [
    [109.67,-222.39,68.77,-207.74,71.42,75.48],
    [128.13,-218.11,110.83,-222.72,71.42,75.48],
    [156.81,-183.88,128.86,-217.47,71.42,75.48],
    [79.3,-197.04,96.77,-203.27,71.41,75.48],
    [96.77,-203.27,107.71,-204.34,71.41,75.48],
    [107.71,-204.34,121.25,-200.72,71.41,75.48],
    [121.25,-200.72,130.66,-194.47,71.41,75.48],
    [130.66,-194.47,143.22,-178.88,71.41,75.48],
    [109.41,-222.24,73.22,-208.85,76.66,80.69],
    [128.13,-218.1,110.83,-222.72,76.66,80.69],
    [154.77,-186.07,132.26,-213.14,76.66,80.69],
    [79.29,-197.25,96.58,-203.35,76.66,80.69],
    [96.58,-203.35,107.75,-204.55,76.66,80.69],
    [107.75,-204.55,121.46,-200.94,76.66,80.69],
    [121.46,-200.94,130.75,-194.52,76.66,80.69],
    [130.75,-194.52,144.68,-177.78,76.66,80.69]
  ]){
    const s=section(x,z,u,w)
    const n=Math.max(2,round(s.len/2.15))
    s.panel(0,s.len,lower,upper,.118,0xa9afb1,roof,-.078)
    for(let i=0;i<=n;i++)s.panel(i*s.len/n-.035,.069,lower,upper,.167,0x7b7b7d,metal,.091)
    for(const y of [lower,upper-.162])s.panel(0,s.len,y,y+.162,.159,steel,metal,.102)
  }
  const guard=batch(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  function tube(a,b,r,c,n=8){
    const axis=b.clone().sub(a).normalize()
    const u=axis.clone().cross(Math.abs(axis.y)>.86?v(1,0,0):v(0,1,0)).normalize(),w=u.clone().cross(axis)
    const p=(o,k)=>o.clone().addScaledVector(u,r*cos(2*PI*k/n)).addScaledVector(w,r*sin(2*PI*k/n))
    for(let i=0;i<n;i++)q(p(a,i),p(b,i),p(b,i+1),p(a,i+1),c)
  }
  const service=section(109.2,-208.1,120.86,-204.87)
  const t=service.pt
  for(const d of [-.4,.33]){
    const color=d<0?0x38728a:0x487b96
    tube(t(-.56,76.21,d),t(11.86,76.21,d),.264,color,12)
    for(const u of [-.51,1.32,4.387,6.82,9.45,11.76])tube(t(u,76.21,d),t(u+.083,76.21,d),.321,0x89a4ab,12)
    for(const u of [-.51,11.765]){
      tube(t(u,75.292,d),t(u,76.24,d),.254,color,12)
      tube(t(u,75.71,d),t(u,75.818,d),.312,0x55616a,12)
    }
    for(let j=0;j<5;j++){
      const p=1.64+2.297*j
      tube(t(p,75.305,d),t(p,75.954,d),.078,steel)
      tube(t(p,75.348,d),t(p,75.426,d),.142,frame)
    }
  }
  for(const [x,z,u,w] of [[134.079,-204.779,148.849,-186.939],[135.642,-206.075,150.412,-188.235]]){
    const a=section(x,z,u,w),n=Math.ceil(a.len/1.74)
    for(let i=0;i<=n;i++){
      const s=i*a.len/n
      tube(a.pt(s,81.62,0),a.pt(s,82.86,0),.034,steel,6)
    }
    for(const h of [82.34,82.856])tube(a.pt(0,h,0),a.pt(a.len,h,0),.041,0xa3acaa,8)
  }
  for(const [x,z,y,r] of [[132.065,-202.331,81.639,1.55],[135.358,-198.343,81.595,1.55],[139.019,-193.917,81.6,1.56],
                          [142.884,-189.328,81.624,1.56],[146.224,-185.187,80.587,1.24]]){
    const small=r<1.4
    const rx=small?1.476:1.926,rz=small?2.084:3.044
    const point=(i,j)=>[x+.64*i-.768375*j,z+.768375*i+.64*j]
    const corners=[point(-rx,-rz),point(-rx,rz),point(rx,rz),point(rx,-rz)]
    for(let i=0;i<4;i++){
      const wall=section(...corners[i],...corners[(i+1)%4])
      const n=round(wall.len/1.22),low=small?77.68:77.55
      wall.panel(0,wall.len,low,y+.022,.02,0x87969d,roof,-.218)
      for(let j=0;j<=n;j++)wall.panel(j*(wall.len-.063)/n,.064,low,y+.024,.105,0xabb1b2,metal,.012)
      for(const h of [low,y-.189])wall.panel(0,wall.len,h,h+.196,.126,0xc0bcac,metal,-.037)
    }
    const p=(theta,radius,h)=>v(x+cos(theta)*r*radius,y+h,z+sin(theta)*r*radius)
    const n=36
    for(let i=0;i<n;i++){
      const a=i*2*PI/n,b=(i+1)*2*PI/n
      const band=(l,h,o,t,color)=>q(p(a,l,h),p(b,l,h),p(b,o,t),p(a,o,t),color)
      band(1.062,.121,1.062,-.349,0xc4c0b3)
      band(1.065,.12,.923,.12,0xdfdace)
      band(.924,.121,.924,-.703,0x696e71)
      band(.925,-.698,0,-.698,0x18252b)
      band(.158,.051,.143,-.41,steel)
      guard.quad(p(a,.159,.05),p(b,.159,.05),p(b,0,.05),p(a,0,.05),0xbec2bc)
      for(const u of [.227,.417,.61,.802]){
        guard.quad(p(a,u,.153),p(b,u,.153),p(b,u+.014,.153),p(a,u+.014,.153),0x677077)
      }
      if(i%6===0){
        q(p(a,.105,-.206),p(a+.81,.867,-.179),p(a+1.24,.883,-.321),p(a+.91,.141,-.291),0x7c878a)
        q(p(a-.069,.128,.145),p(a-.013,.956,.145),p(a+.013,.956,.145),p(a+.069,.128,.145),0xbebeb6)
      }
    }
  }
  guard.attach(campus)
  return roof
}

export function blockY(scene,campus,maps){
  let present=false
  campus.traverse(o=>{
    if(o.isMesh&&/^B366771855901063A0_/.test(o.material.name||o.material.userData.detail||''))present=true
  })
  if(!present)return ()=>{}
  const root=new T.Group(),windows=facadeMaterial(maps)
  root.name='Lee Shau Kee Building'
  windows.material.name='Lee Shau Kee · glass'
  const lambert=map=>new T.MeshLambertMaterial({map:map||null,vertexColors:true,side:T.DoubleSide})
  const batches=[batch(lambert(maps.brick)),batch(lambert()),batch(windows.material),batch(lambert(maps.concrete))]
  const {brick,metal,glass,stone}=materialIndex

  function section(x,z,x1,z1){
    const len=hypot(x1-x,z1-z),dx=(x1-x)/len,dz=(z1-z)/len
    const pt=(u,h,d)=>v(x+u*dx-d*dz,h,z+u*dz+d*dx)
    function panel(u,w,low,high,d,tint,kind=metal,back=null){
      if(high<=low||w<=0)return
      const a=pt(u,low,d),b=pt(u+w,low,d),c=pt(u+w,high,d),e=pt(u,high,d)
      const q=batches[kind].quad
      const span=kind===glass?max(1,round(w/1.34)):w/1.29
      q(a,b,c,e,tint,0,0,span,kind===glass?1:(high-low)/1.29)
      if(back==null)return
      const f=pt(u,low,back),g=pt(u+w,low,back),h=pt(u+w,high,back),i=pt(u,high,back)
      if(high-low>.115||w<.1){
        q(f,a,e,i,tint);q(b,g,h,c,tint)
      }
      if(w<.1)return
      const cap=batches[metal].quad
      cap(a,f,g,b,kind===brick?0x858688:tint)
      cap(e,c,h,i,kind===brick?soffit:tint)
    }
    function pane(low,high,d=.12,u=0,w=len,tint=0x395d74,pitch=1.34){
      panel(u,w,low,high,d,tint,glass)
      const count=max(1,round(w/pitch))
      for(let i=0;i<=count;i++){
        const s=u+w*i/count
        panel(s-.019,.038,low,high,d+.037,frame,metal,d-.006)
      }
      panel(u,w,low,low+.049,d+.044,trim,metal,d)
      panel(u,w,high-.048,high,d+.044,frame,metal,d)
    }
    function elevation(low,high=70.33,levels=tiers,relief=.14){
      let cursor=low
      for(const h of levels){
        if(h<low||h>=high||h-low<.28)continue
        const half=(h>36&&h<43?.91:1.16)
        const bottom=max(cursor,h-half),top=min(high,h+half)
        if(bottom>cursor)panel(0,len,cursor,bottom,relief+.105,clay,brick,0)
        pane(bottom,top,relief)
        panel(0,len,h-.28,h-.204,relief+.07,frame,metal,relief)
        panel(0,len,bottom+.11,bottom+.225,relief+.16,soffit,metal,relief)
        panel(0,len,top-.132,top-.028,relief+.125,steel,metal,relief)
        if(bottom-cursor>1.03)panel(0,len,cursor+.19,cursor+.223,relief+.11,0x6b5045)
        cursor=top
      }
      if(cursor<high)panel(0,len,cursor,high,relief+.106,clay,brick,0)
      panel(0,len,high-.22,high,relief+.33,0xd0bfb5,metal,-.03)
      panel(0,len,low,low+.134,relief+.18,0x80868a,metal,-.05)
    }
    function name(center,h,depth,text,w,height){
      const at=(i,j,k)=>pt(center+i,h+j,k+(typeof depth==='function'?depth(i+center):depth))
      lettering(root,text,w,height,at,0xf2e4c9)
    }
    return {pt,len,panel,pane,elevation,name}
  }

  for(const [a,b,c,d,low,high] of walls)section(a,b,c,d).elevation(low,high)
  for(const coords of [[61.334,-204.228,66.478,-190.089],[149.913,-167.771,161.354,-176.923]]){
    const s=section(...coords)
    const bend=coords[0]<100?8.659:6.097
    const angle=(coords[0]<100?[.0034,-.0044]:[.0124,-.0087])
    const depth=u=>.261+(u<bend?u*angle[0]:(u-s.len)*angle[1])
    s.name(s.len/2,51.68,depth,'LEE SHAU KEE BUILDING',s.len-.86,1.19)
    s.name(s.len-3.46,56.22,depth,'李 兆 基 樓',5.83,1.32)
  }
  for(const coords of [[74.628,-194.305,78.604,-195.73],[142.34,-178.26,144.955,-175.107],
                        [103.305,-223.712,100.89,-222.85],[128.12,-218.14,124.24,-219.2]]){
    const s=section(...coords)
    for(let i=0;i<14;i++){
      const h=12.18+i*4.08
      s.pane(h,h+4.08,.15,0,s.len,0x276a62,2.05)
      s.panel(0,s.len,h+1.96,h+2.09,.21,0x57898b,metal,.15)
      s.panel(0,s.len,h+.11,h+.26,.19,0x285453)
    }
    for(const u of [0,s.len-.106])s.panel(u,.106,12.18,69.34,.24,0x586b70,metal,-.04)
  }
  for(const coords of [[79.13,-195.5,95.8,-201.5,22.71],[126.314,-193.20,130.26,-192.18,22.30],
                       [130.26,-192.18,141.78,-178.37,22.30]]){
    const s=section(...coords)
    s.elevation(coords[4],32.42,[25.07,28.76])
    for(let i=0;i<11;i++)s.panel(0,1.23,24.03+i*.19,24.18+i*.19,.34,0x858987,metal,.12)
  }
  for(const [a,b,c,d] of [[78.84,-198.62,96.1,-204.77],[129.73,-194.93,143.45,-179.08]]){
    const s=section(a,b,c,d)
    s.pane(12.18,16.1,.097,0,s.len,0x415d64)
    s.panel(0,s.len,16.1,22.69,.13,0xe7dcd1,brick,-.03)
    const middle=s.len*.48
    for(const offset of [-1.21,0,1.21])s.panel(middle+offset-.03,.06,12.18,14.86,.19,steel,metal,.11)
    s.panel(middle-1.25,2.5,14.78,14.93,.22,0xa6b2b1,metal,.11)
    for(const offset of [-.092,.092])s.panel(middle+offset-.02,.04,12.94,13.88,.251,0xc6cbd0,metal,.191)
    for(const h of [13.08,13.14])s.panel(0,s.len,h,h+.029,.148,0xc5cbce)
    if(a>100){
      s.name(s.len*.67,19.15,.138,'李 兆 基 樓',4.22,.73)
      s.name(s.len*.67,18.25,.138,'LEE SHAU KEE BUILDING',8.72,.68)
    }
  }
  for(const [x,z,r,top] of [[81.3,-213.5,1.12,17.32],[89.79,-216.62,1.12,17.32],[98.38,-219.38,1.116,17.32],
                           [68.30,-196.15,.856,30.09],[65.26,-204.54,.861,30.08],
                           [156.23,-181.52,.965,29.83],[151.28,-173.60,.97,29.83]]){
    for(let i=0;i<32;i++){
      const angle=i*PI/16,next=angle+PI/16
      const pt=(a,h,d=0)=>v(x+(r+d)*cos(a),h,z+(r+d)*sin(a))
      const wrap=(a,b,d,k,color)=>batches[k].quad(pt(angle,a,d),pt(next,a,d),pt(next,b,d),pt(angle,b,d),color,
        i*PI/32,0,PI/32,(b-a)/1.9)
      wrap(12.16,top,0,stone,0xf4f6f5)
      for(let h=12.23;h<top;h+=1.88)wrap(h,h+.021,.009,metal,0x7a7f7a)
      wrap(12.16,12.36,.021,metal,steel)
      wrap(top-.17,top,.027,metal,steel)
    }
  }
  for(const coords of [[68.53,-208.35,72.85,-195.85],[157.2,-184.14,146.39,-175.04]]){
    const s=section(...coords)
    s.panel(0,s.len,12.18,22.27,.115,clay,brick,-.048)
    s.panel(0,s.len,12.18,12.47,.16,0x767674,stone,.08)
    if(coords[0]>100)s.elevation(22.27,30.15,[24.94,28.77],.156)
    for(const h of [14.6,17.73])s.pane(h,h+1.63,.158,1.24,s.len-2.48,0x293f52)
  }
  for(const c of [[68.57,-208.48,67.17,-204.85],[67.17,-204.85,72.78,-195.94],[147.89,-176.14,150.82,-172.67],[152.2,-173.83,158.59,-179.23]]){
    section(...c).elevation(22.89,30.06,[24.85,28.50])
  }
  for(const c of [[72.85,-195.85,73.39,-195.0],[73.39,-195,74.63,-194.31],[144.955,-175.107,146.39,-175.04]]){
    const s=section(...c)
    s.panel(0,s.len,12.18,29.82,.12,clay,brick,-.06)
    s.panel(0,s.len,12.18,12.52,.19,steel,stone,-.04)
  }
  for(const c of [[78.808,-198.61,96.068,-204.77],[105.505,-203.438,122.942,-198.6],[128.46,-194.98,142.32,-178.24]]){
    const s=section(...c)
    s.pane(32.41,36.28,.086,0,s.len,0x203f49)
    s.panel(0,s.len,34.1,34.22,.23,frame,metal,.076)
    s.panel(0,s.len,35.96,36.3,.24,trim,metal,.076)
  }
  for(const c of [[87.1,-195.0,94.5,-197.6],[94.5,-197.6,99.6,-199.5],[99.6,-199.5,103.6,-198.4],
    [103.6,-198.4,108.7,-197.0],[108.7,-197.0,113.3,-197.1],[113.3,-197.1,117.7,-200.1]]){
    const s=section(...c)
    s.panel(0,s.len,18.264,18.532,.074,0xbcc3b9,metal,-.046)
    s.panel(0,s.len,18.339,18.375,.079,0x535f5e)
    s.panel(0,s.len,18.258,18.277,.018,soffit,metal,-.34)
  }
  for(const c of [[96.62,-203.19,105.68,-204.06],[105.52,-203.41,122.94,-198.57]]){
    const s=section(...c)
    s.panel(0,s.len,12.18,32.407,.093,0xe4dbd8,brick,.0)
    s.pane(12.19,16.12,.121,0,s.len,0x293b4b)
    for(const h of [20.83,25.26,29.34])s.pane(h,h+1.32,.152,1.03,s.len-2.06,0x344852)
  }
  const screen=mechanicalRoof(batches,section,campus)
  for(const c of [[105.893,-223.662,104.84,-223.29],[104.84,-223.29,103.305,-223.712],[128.795,-217.55,128.12,-218.14]]){
    const s=section(...c)
    s.panel(0,s.len,12.17,70.013,.127,0x9f9e95,screen,-.044)
    for(const y of tiers)s.panel(0,s.len,y-1.41,y-1.22,.175,0x7f817e,metal,.119)
  }
  section(100.89,-222.85,99.24,-222.29).pane(12.19,17.28,.114,0,1.745,0x276a62)
  for(const c of [[101.59,-215.57,78.9,-207.69],[99.24,-222.29,101.59,-215.57],
                   [78.9,-207.69,76.58,-214.52],[76.58,-214.52,73.198,-213.23]]){
    const s=section(...c)
    s.panel(0,s.len,12.17,17.31,.068,0xd7bda9,brick,-.04)
    s.pane(13.09,16.71,.136,.205,s.len-.41,0x2c475a)
    s.panel(.187,s.len-.374,15.82,15.91,.187,steel,metal,.112)
    s.panel(0,s.len,12.68,13.09,.171,0x838589,stone,.015)
  }
  for(const c of [[100.89,-222.85,97.905,-223.701],[97.905,-223.701,76.896,-216.193],
                   [76.896,-216.193,75.942,-214.123],[75.942,-214.123,73.199,-213.238]]){
    section(...c).elevation(17.322,29.861,[19.51,23.85,28.18])
  }
  for(const c of [[132.89,-216.37,128.795,-217.55],[123.10,-219.5,120.18,-223.18],
                   [120.18,-223.18,115.6,-221.50],[115.6,-221.50,110.832,-222.762],
                   [110.832,-222.762,110.05,-222.48],[110.05,-222.48,105.893,-223.662],
                   [154.09,-195.12,139.8,-212.35],[139.8,-212.35,136.79,-213.12],
                   [136.79,-213.12,135.15,-215.04],[135.15,-215.04,133.645,-215.514],
                   [133.645,-215.514,132.89,-216.37]]){
    const s=section(...c)
    s.panel(0,s.len,12.17,29.81,.113,0xd1bfb7,brick,-.056)
    s.panel(0,s.len,12.17,12.57,.152,0x999999,stone,-.01)
    if(s.len<1.6)continue
    const vent=c[0]===120.18||c[0]===132.89
    const edge=s.len>12?1.12:.136
    for(const y of [14,18.62,22.96,27.32]){
      const w=vent?s.len*.68:0
      if(vent){
        const u=s.len-edge-w
        s.panel(u,w,y,y+1.71,.152,frame)
        for(let i=0;i<14;i++)s.panel(u,w,y+.121*i,y+.121*i+.071,.237,0x888e8f,metal,.146)
      }
      s.pane(y,y+1.71,.166,edge,s.len-2*edge-w,0x2a3f4c)
    }
  }
  for(const b of batches)b.attach(root)
  signGroup(root)
  scene.add(root)
  return windows.probe
}
