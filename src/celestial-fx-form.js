import * as T from 'three'

const {PI,sin,cos,pow,abs}=Math
const tau=2*PI
const v=(...a)=>new T.Vector3(...a)
const mix=(a,b,t)=>a+(b-a)*t
const size=.001
const swatches=new Map()
function tint(hex){
  if(!swatches.has(hex))swatches.set(hex,new T.Color(hex))
  return swatches.get(hex)
}

function sculpture(){
  const xyz=[],rgb=[],uv=[],face=[],bend=[],arc=[],index=[],joins=[]
  function vertex(x,y,z,c,role=0,u=0,w=0,shade=1,dx=0,dy=0,dz=0,mx=0,my=0,mz=0){
    const a=tint(c)
    xyz.push(x*size,y*size,z*size)
    rgb.push(a.r*shade,a.g*shade,a.b*shade)
    uv.push(u,w)
    face.push(role)
    bend.push(dx*size,dy*size,dz*size)
    arc.push(mx*size,my*size,mz*size)
  }
  function panel(n,m,sample,loop=false){
    for(let j=0;j<=m;j++){
      const start=xyz.length/3
      for(let i=0;i<=n;i++){
        const k=start+i
        sample(i/n,j/m,j,i)
        if(i&&j)index.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
      if(loop)joins.push(start,start+n)
    }
  }
  function triangle(a,b,c,color,role,shade=1){
    const k=xyz.length/3
    vertex(...a,color,role,0,0,shade)
    vertex(...b,color,role,1,0,shade)
    vertex(...c,color,role,0,1,shade)
    index.push(k,k+1,k+2)
  }
  function finish(){
    const g=new T.BufferGeometry()
    for(const [key,data,n] of [['position',xyz,3],['pigment',rgb,3],['uv',uv,2],['finish',face,1],['bend',bend,3],['arc',arc,3]]){
      g.setAttribute(key,new T.Float32BufferAttribute(data,n))
    }
    g.setIndex(index)
    const base=g.attributes.position,a=v(),b=v()
    function surface(flex){
      if(flex){
        const p=base.clone()
        for(let i=0;i<xyz.length;i++)p.array[i]+=bend[i]*flex+arc[i]*4*flex*(1-flex)
        g.setAttribute('position',p)
      }
      g.computeVertexNormals()
      const normals=g.attributes.normal
      for(let i=0;i<joins.length;i+=2){
        const j=joins[i],k=joins[i+1]
        a.fromBufferAttribute(normals,j).add(b.fromBufferAttribute(normals,k)).normalize()
        normals.setXYZ(j,a.x,a.y,a.z)
        normals.setXYZ(k,a.x,a.y,a.z)
      }
      if(flex){
        g.deleteAttribute('normal')
        g.setAttribute('position',base)
      }
      return normals
    }
    const moving=bend.some(x=>x!==0)
    const mid=moving&&surface(.5),end=moving&&surface(1),rest=surface(0)
    g.setAttribute('midNormal',mid||rest)
    g.setAttribute('endNormal',end||rest)
    return g
  }
  return {vertex,panel,triangle,finish}
}

export function celestialFinish(textures,kind){
  return new T.ShaderMaterial({
    name:'Celestial enamel',
    side:T.DoubleSide,toneMapped:false,
    uniforms:{
      cloth:{value:textures['celestial-fx-atelier']},folio:{value:textures['celestial-fx-folio']},
      stamp:{value:0},charge:{value:1},act:{value:0},flex:{value:0},turn:{value:0},ambient:{value:v(1,1,1)},
      halo:{value:tint([0x75e7ff,0xe091ff,0xffbe53][kind])}
    },
    vertexShader:`
      attribute vec3 pigment,bend,arc,midNormal,endNormal;
      attribute float finish;
      uniform float flex,turn;
      varying vec3 shade,norm,ray,local;
      varying vec2 st;
      varying float role;
      void main(){
        float midWeight=4.*flex*(1.-flex);
        local=position+bend*flex+arc*midWeight;
        if(finish>16.5){
          float roll=sin(uv.x*3.14159)*turn;
          local.y+=.021*roll+.012*uv.x*uv.y*turn;
          local.x-=.005*turn*uv.x;
          local.z+=roll*(uv.y-.5)*.013;
        }
        vec4 eye=modelViewMatrix*vec4(local,1.);
        ray=-eye.xyz;
        vec3 direction=mix(normal,endNormal,flex)+(midNormal-.5*(normal+endNormal))*midWeight;
        norm=normalMatrix*direction;
        shade=pigment;
        role=finish;
        st=uv;
        gl_Position=projectionMatrix*eye;
      }
    `,
    fragmentShader:`
      uniform sampler2D cloth,folio;
      uniform float act,stamp,charge;
      uniform vec3 halo,ambient;
      varying vec3 shade,norm,ray,local;
      varying vec2 st;
      varying float role;
      vec3 getTile(vec2 p,float tile){
        vec2 corner=vec2(mod(tile,3.),2.-floor(tile/3.));
        return texture2D(cloth,(corner+.013+p*.974)/3.).rgb;
      }
      void main(){
        vec3 V=normalize(ray);
        vec3 N=normalize(norm+vec3(.0000001));
        if(dot(V,N)<0.)N=-N;
        float rim=1.-clamp(dot(N,V),0.,1.);
        vec3 L=normalize(vec3(-.45,.83,.34));
        float sun=dot(N,L);
        float highlight=max(0.,dot(N,normalize(V+L)));
        vec3 R=reflect(-V,N);
        float key=smoothstep(-.18,-.06,sun)*.23+smoothstep(-.37,.9,sun)*.35;
        float lit=.51+key;
        vec3 raw=shade;
        vec3 shine=vec3(0.);
        float outline=.62;
        if(role>.5&&role<1.5){
          vec2 palmCoord=vec2(.5+local.x*13.5,-local.z*12.3-.035);
          float area=smoothstep(.04,.14,palmCoord.y)*(1.-smoothstep(.73,1.,palmCoord.y))*smoothstep(.007,.014,local.y);
          vec3 palmArt=getTile(clamp(palmCoord,.01,.99),6.);
          raw*=mix(vec3(1.),palmArt*vec3(1.,1.46,1.71),.81*area);
          raw*=mix(vec3(1.08,.63,.58),vec3(1.,1.,1.),smoothstep(-.24,.48,sun));
          lit=.61+.64*key;
          shine+=vec3(.077,.039,.029)*pow(highlight,32.)+vec3(.048,.018,.01)*rim;
          outline=.47;
        }else if(role>1.5&&role<2.5){
          float band=.56+.42*sin(7.*R.y+3.1*R.z);
          vec3 amber=getTile(.5+.43*R.xy,2.);
          raw=mix(raw,amber,.34);
          lit=.39+.48*key+band*.53;
          shine=vec3(1.,.83,.48)*(.54*smoothstep(.87,.97,band)+.28*rim)+vec3(.97,.82,.63)*pow(highlight,22.);
        }else if(role>2.5&&role<5.5){
          float tile=floor(role+.5);
          vec3 tex=getTile(st,tile);
          raw*=mix(vec3(1.),tex*(tile<3.5?1.31:tile<4.5?7.5:11.5),tile<3.5?.41:.47);
          shine+=vec3(.055,.042,.057)*(pow(highlight,25.)+.26*rim);
          lit=.41+.83*key;
        }else if(role>5.5&&role<8.5){
          float tile=floor(role-5.5);
          vec2 p=vec2(.53,.5)+local.xy*5.2+R.xy*.125+.046*vec2(sin(stamp*1.1),cos(stamp*.75));
          vec3 tex=getTile(clamp(p,.01,.99),tile);
          float edge=min(min(st.x,st.y),1.-st.x-st.y);
          float line=1.-smoothstep(.004,.014+fwidth(edge)*1.12,edge);
          float stripe=sin(dot(R,vec3(2.1,4.2,1.3))+stamp*.83);
          float vein=smoothstep(.79,.978,stripe);
          vec3 gem=mix(tex*raw,halo,.18+.22*rim)*(.54+key*.63+vein*.26);
          shine=vec3(.91,.97,1.)*line*(.39+.39*charge)+halo*(.13*rim+.24*act+.14*vein);
          raw=gem;
          lit=.53+.6*charge+.38*act;
          outline=1.;
        }else if((role>8.5&&role<11.5)||role>16.5){
          float tile=role>16.5?1.:floor(role-8.5);
          vec3 paper=texture2D(folio,vec2((tile+.005+st.x*.99)/3.,.005+st.y*.99)).rgb;
          float gilt=smoothstep(.23,.75,paper.r-paper.b);
          raw*=paper;
          shine+=vec3(1.,.49,.103)*gilt*(.14*act+.095*charge+.175*pow(highlight,12.));
          lit=.74+key*.53;
          outline=.77;
        }else if(role>11.5&&role<12.5){
          float strata=sin(st.y*242.+2.*cos(10.*st.x));
          raw*=.86+.18*strata*(1.-smoothstep(.004,.06,fwidth(st.y)));
          shine+=vec3(1.,.58,.17)*(.1*rim+.04*charge);
        }else if(role>15.5){
          raw=getTile(st,8.);
          shine+=vec3(.096,.047,.176)*(.51+act);
        }else if(role>14.5){
          vec2 palmCoord=vec2(.5+local.x*13.4,-local.z*12.9-.01);
          vec3 patchColor=getTile(clamp(palmCoord,.01,.99),7.);
          raw=mix(shade,patchColor,1.-smoothstep(.8,1.,palmCoord.y));
          lit=.66+.75*key;
          shine+=vec3(.041,.032,.061)*(pow(highlight,31.)+.31*rim);
        }else if(role>13.5){
          vec2 p=abs(local.xy)/vec2(.045,.054);
          float d=pow(pow(p.x,.556)+pow(p.y,.556),1.8);
          vec2 coord=.5+local.xy*8.5+R.xy*.059;
          vec3 nebula=getTile(clamp(coord,.01,.99),1.);
          vec3 jewel=mix(nebula*1.34,vec3(.211,.04,.98),.32);
          float outer=smoothstep(.72,.9,d);
          float inner=1.-smoothstep(.26,.28+.85*fwidth(d),d);
          float filament=1.-smoothstep(.019,.057+fwidth(d),abs(d-.64));
          raw=mix(jewel,vec3(.091,.39,1.),outer);
          float split=sin(7.1*R.y+5.7*R.x+stamp);
          raw*=.74+.27*smoothstep(.25,.31,split);
          shine=vec3(.82,.84,1.)*(inner+.89*filament+.83*smoothstep(.927,1.,d));
          shine+=vec3(.34,.14,.68)*(.27+.48*act);
          lit=.74+.37*charge;
          outline=1.;
        }else if(role>12.5){
          shine+=vec3(.34,.18,.14)*pow(highlight,22.);
        }
        vec3 color=raw*mix(vec3(.98,.847,.902),vec3(1.,.985,.97),key*1.64)*lit;
        float edgeLight=pow(rim,3.)*(.13+.39*smoothstep(-.18,.24,dot(N,vec3(-.31,.72,-.54))));
        vec3 accent=mix(vec3(1.,.69,.42),halo,.23+.67*act);
        float emissive=(role>5.5&&role<8.5||role>13.5&&role<14.5)?1.:role>8.5&&role<12.5||role>16.5?.51*charge:0.;
        color*=mix(ambient,vec3(1.),emissive);
        color+=shine+edgeLight*accent+halo*(.017*charge+.123*act)*max(.01,N.y*.76+.36);
        color*=mix(1.,outline,smoothstep(.59,.94,rim));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }
    `
  })
}

const skin=0xffbea1,peach=0xffb79b,ivory=0xf5e6e2,ink=0x342339,leather=0x382e45,gold=0xe69a3a
function signed(x,p){
  return Math.sign(x)*pow(abs(x),p)
}

function sleeve(b,kind){
  const dark=kind===1
  function cuff(rows,color,role,from=0,to=1,segments=56,soft=0){
    b.panel(segments,rows.length-1,(u,w,j)=>{
      const [z,rx,ry,shade=1]=rows[j]
      const a=tau*mix(from,to,u)
      const shift=soft*(.82*sin(4*a+z*.097)+.67*sin(7*a-z*.033))
      const sweep=Math.max(0,z)*.001
      b.vertex((rx+shift)*cos(a)+sweep*38,(ry+shift)*sin(a)-sweep*260,z+soft*.94*cos(3*a+z*.051),color,role,u,w,shade)
    },to-from===1)
  }
  const edge=dark?121:kind===0?43:30
  const cloth=dark?0x6235ae:ivory,role=dark?4:3
  cuff([
    [edge-3,37,34,.45],[edge,49,43,.87],[edge+5,51,45],[edge+13,51,46],
    [edge+24,49,45,.95],[edge+53,46,42],[edge+85,46,41,.87],[edge+91,43,40,.7],
    [edge+101,50,45],[edge+148,54,47],[edge+162,51,45,.89],[edge+177,58,52],
    [edge+270,62,59],[edge+350,64,58]
  ],cloth,role,0,1,64,1.04)
  cuff([[edge-1,47,42,.51],[edge+1,51,46],[edge+3,51.45,46],[edge+5,50,45,.9]],dark?ink:0xe5c8c2,role)
  for(let i=0;i<56;i++){
    const s=i/56
    cuff([[edge+7,51.8,46.75,.76],[edge+7.7,52.24,47.23],[edge+8.5,51.83,46.73,.86]],dark?0xb6a2df:0xffecdd,3,s,s+.011,3)
    if(!(i%2)){
      const start=dark?93:kind===0?18:17
      const stop=dark?117:kind===0?41:28
      cuff([[start,dark?36:31,dark?32:25,.64],[start+2,dark?37.6:32.8,dark?33:27],[stop,dark?39.6:34.5,dark?36.9:31.4,.85]],dark?0x47316b:kind===0?0x43394a:0xfbf0e2,kind===2?3:4,s,s+.013,3)
    }
  }
  if(dark){
    cuff([[86,29,26,.5],[91,36,32],[102,38,33],[117,39,36,.92],[131,38,35,.68]],0x332352,4)
    for(const side of [.075,.154])cuff([[134,51,46],[161,50,45],[202,48,43],[223,49,45],[239,52,47],[382,63,59]],0xf7eaff,3,side,side+.04,5)
    cuff([[8,26,22,.7],[11,32,26],[15,32,27],[45,33,27],[50,31,25,.8],[51,26,22,.48]],leather,5)
    cuff([[18,32,27],[21,34,29],[37,34,29],[40,32,27]],0x504058,5)
    cuff([[16.5,35,30.5],[38.5,35,30.5]],0xffffff,16,.163,.276,12)
  }else{
    if(kind===0){
      cuff([[10,25,20,.41],[12,31,26,.85],[15,32,27],[40,34,31],[51,33,30,.63]],0x332f43,4)
      cuff([[13,31,26],[14,33,28],[17,33,28],[19,32,27]],ink,5)
    }
    const offset=edge+(kind===0?26:22)
    const trim=(z,r,h,c,mat)=>cuff([[z,49,45,.65],[z+1,r,h],[z+3.6,r,h],[z+4,48,44,.84]],c,mat)
    cuff([[offset,48,43],[offset+3,51,46],[offset+17,51,46],[offset+21,48,43,.62]],kind===0?0xdac1b6:0xf9e4d5,3)
    trim(offset-1,52,47,kind===0?0x754f50:gold,kind===0?5:2)
    trim(offset+18,51,46,kind===0?0x754f50:gold,kind===0?5:2)
    if(kind===0){
      cuff([[offset-1,52,47],[offset+1,54,49],[offset+19,54,49],[offset+22,51,46]],ink,5,.168,.301,13)
      for(const d of [offset-3,offset+20])cuff([[d,55,50],[d+3,55,50]],gold,2,.168,.301,12)
      for(const a of [.166,.294])cuff([[offset-1,55,50],[offset+22,55,50]],gold,2,a,a+.011,3)
      cuff([[offset+8,55,50],[offset+12,55,50]],gold,2,.241,.294,8)
    }else{
      cuff([[offset+2,53,48],[offset+6,54,49],[offset+12,54,49],[offset+17,53,48]],gold,2,.224,.261,7)
    }
  }
}

function palm(b,kind){
  const glove=kind===1
  const rows=[
    [166,35,32,.76],[120,31,26],[67,26,20],[29,24,17],[11,24,16],[3,24,16,.88],
    [-2,24.7,16],[-14,27,16.8],[-22,30,17.6],[-37,34,18],[-52,37,16.1],
    [-65,37,14.8],[-77,36.4,12.5],[-84,33,9],[-89,23,5.5],[-92,13,1.4],[-92.4,.15,.15]
  ]
  function shape(start,end,extra,c,role){
    b.panel(52,end-start,(s,t,i)=>{
      const [z,r,d,l=1]=rows[start+i],a=tau*s
      const palm=Math.max(0,Math.min(1,-z*.028))
      const x=(r+extra)*signed(cos(a),1-.24*palm)
      const pad=palm*(.48-.59*cos(x*.111))*sin(a)
      const y=(d+extra)*signed(sin(a),1-.24*palm)+pad*2.08-Math.max(0,z)*.26
      b.vertex(x+Math.max(0,z)*.038,y,z+Math.min(0,x)*(-.178)*palm,c,role,s,t,l*(1-.062*palm*cos(x*.112)))
    },true)
  }
  shape(0,glove?6:16,0,skin,1)
  if(glove){
    shape(4,16,1.35,leather,15)
    shape(4,6,2.03,ink,5)
    shape(10,11,2.03,0x332642,5)
  }
}

function finger(b,kind,index,assist){
  const thumb=index===4,glove=kind===1
  const [x,z,r,length,spread,lift,curve]=[
    [26,-71,9.35,85,21,21,11],[8.8,-74,9.4,91,4,19,15],[-8.8,-72,8.88,84,-9,13,22],[-25,-64,7.87,69,-24,10,22],
    [15,-22,13.4,73,42,26,9]
  ][index]
  const a=v(),across=v(1,0,0),flat=v(),side=v()
  function hinge(t,k){
    const x=t-k,w=.052
    return x<=-w?0:x>=w?x:(x+w)**2/(4*w)
  }
  const pointer=glove&&!assist
  const bent=!thumb&&(pointer&&index!==0||assist&&kind===2&&index>1||assist&&kind===0&&index>1)
  const pointed=!thumb&&(pointer&&index===0||assist&&kind!==1&&index<2)
  function path(t,open,out){
    if(bent||pointed){
      const f=hinge(t,.43),s=hinge(t,.71)
      const curl=pointer?1-.92*open:kind===2?.86:.53
      let y=0,zReach=0
      const angles=bent?[.17+.24*curl,.3+1.39*curl,.42+2.57*curl]:pointer?[.56,.71,.85]:[.23,.28,.34]
      const sections=[(t-f)*length,(f-s)*length,s*length]
      for(let j=0;j<3;j++){
        y+=sections[j]*sin(angles[j])
        zReach+=sections[j]*cos(angles[j])
      }
      return out.set(x+spread*(pointer?.32+.77*open:.78)*t,y,z-zReach)
    }
    if(thumb&&pointer){
      return out.set(x+49*t-26*t*t*(1-open),31*t+11*t*t,z-42*t+15*t*t*(1-open))
    }
    const stretch=1+.056*open
    const u=thumb?.75*t+.25*sin(t*1.58):t
    const rise=lift*t+curve*(1-open*.88)*(1-cos(t*1.65))
    return out.set(x+spread*u*(1+.26*open),rise-1.9*sin(PI*t),z-length*t*stretch*(thumb?.705:.986)+curve*(1-open)*t*t*t*.56)
  }
  function sample(t,open,h,d,radius){
    const p=path(t,open,v())
    const dir=path(t+.002,open,v()).sub(path(t-.002,open,a)).normalize()
    flat.crossVectors(across,dir).normalize()
    side.crossVectors(dir,flat).normalize()
    p.addScaledVector(flat,radius*d)
    return p.addScaledVector(side,radius*h)
  }
  const rings=[
    [0,.95,.8],[.125,1.05,.93],[.18,1.01,.98],[.24,.983,1],[.31,.966,1],
    [.386,.952,1],[.422,.918,.92],[.442,.914,.92],[.465,.94,.977],[.52,.91,1],
    [.636,.885,1],[.69,.86,.96],[.717,.837,.92],[.752,.85,1],[.85,.814,1],[.918,.793,1],
    [.962,.643,.99],[.991,.339,.98],[1,.03,.97]
  ]
  const seam=thumb?6:5
  function shell(first,last,extra,c,role,start=0,end=1,n=20){
    b.panel(n,last-first,(s,w,j)=>{
      const [t,rad,light]=rings[j+first],angle=tau*mix(start,end,s)
      const rr=extra+r*rad*(thumb?1-.27*t:1)
      const h=cos(angle),d=sin(angle)*.95
      const p=sample(t,0,h,d,rr),q=sample(t,1,h,d,rr).sub(p)
      const m=sample(t,.5,h,d,rr).sub(p).addScaledVector(q,-.5)
      b.vertex(p.x,p.y,p.z,c,role,s,w,light,q.x,q.y,q.z,m.x,m.y,m.z)
    },end-start===1)
  }
  shell(glove?seam-1:0,rings.length-1,0,thumb?peach:skin,1)
  if(glove){
    shell(0,seam,1.18,leather,5)
    shell(seam-1,seam,1.56,0x211d32,5)
  }
  for(const j of thumb?[11]:[6,11]){
    shell(j,j+1,.093,0xecab9e,1,.135,.364,9)
    shell(j+1,j+2,.064,0xffdac3,1,.177,.344,8)
  }
  if(kind===2&&index===2){
    shell(2,4,.51,0xba7433,2)
    shell(2,3,.72,gold,2)
  }
  b.panel(14,12,(s,w)=>{
    const t=.742+.217*w
    const cap=Math.sqrt(Math.max(0,1-(2*w-1)**4))
    const angle=tau*(.75+.124*cap*(2*s-1))
    const j=Math.min(16,Math.max(12,rings.findIndex(a=>a[0]>t)-1))
    const f=(t-rings[j][0])/(rings[j+1][0]-rings[j][0])
    const radius=r*mix(rings[j][1],rings[j+1][1],f)*(thumb?1-.27*t:1)+.22+.19*cap
    const point=open=>sample(t,open,cos(angle),.95*sin(angle),radius)
    const p=point(0),q=point(1).sub(p),m=point(.5).sub(p).addScaledVector(q,-.5)
    const polish=w>.87?0xffeee4:w<.185?0xffdacf:thumb?0xfbbcaf:0xffcfc2
    b.vertex(p.x,p.y,p.z,polish,13,s,w,.87+.15*cap,q.x,q.y,q.z,m.x,m.y,m.z)
  })
}

export function armSculpture(kind,assist=false){
  const b=sculpture()
  sleeve(b,kind)
  palm(b,kind)
  for(let i=0;i<5;i++)finger(b,kind,i,assist)
  return b.finish()
}

function prism(){
  const b=sculpture(),shape=new T.IcosahedronGeometry(42),q=shape.attributes.position
  for(let i=0;i<q.count;i+=3){
    const corner=j=>[q.getX(i+j),q.getY(i+j)*1.137,q.getZ(i+j)]
    b.triangle(corner(0),corner(1),corner(2),0x9bddff,6,.81+.31*sin(i*17.3))
  }
  shape.dispose()
  return b.finish()
}

function star(){
  const b=sculpture()
  const outline=[]
  for(let i=0;i<24;i++){
    const a=tau*i/24
    outline.push([45*signed(cos(a),3.6),54*signed(sin(a),3.6)])
  }
  for(let i=0;i<outline.length;i++){
    const a=outline[i],c=outline[(i+1)%outline.length]
    for(const side of [-1,1]){
      const cp=(p,r,z)=>[p[0]*r,p[1]*r,z*side]
      const center=[0,0,11*side]
      b.triangle(cp(a,1,0),cp(c,1,0),center,0xffdaff,14,1.54+1.1*sin(i*.72))
    }
  }
  return b.finish()
}

function codex(leaf){
  const b=sculpture()
  const paper=0xfff8e9,edge=0xe9b779,hide=0x602d28
  const slant=.235
  function at(side,x,z,y,color,role,u,w,light=1){
    const p=x*cos(slant)-y*sin(slant)
    b.vertex(side*p,x*sin(slant)+y,z,color,role,u,w,light)
  }
  function page(side,free){
    b.panel(24,8,(u,w)=>{
      const s=side===1?u:1-u
      const relief=7.3*sin(PI*pow(s,.73))+.74*s*cos(w*PI)
      const y=10.6+relief+(free?1.2:0)
      at(side,s*112+3.16,81-162*w,y,paper,free?17:side===1?10:9,u,w,.8+.2*Math.min(1,s*7.1))
    })
  }
  if(leaf){
    page(1,true)
    return b.finish()
  }
  for(const side of [-1,1]){
    page(side,false)
    for(const back of [-1,1]){
      b.panel(2,2,(u,w)=>{
        const s=side===back?u:1-u
        at(side,119*s,85-170*w,back===1?-8.5:-13.4,back===1?hide:0xffffff,back===1?5:11,u,w)
      })
      b.panel(18,4,(u,w,j)=>{
        const z=back*85
        const y=[-13.45,-12.7,-10.9,-9.2,-8.46][j]
        const trim=(j===1||j===2)&&u>.86
        at(side,u*119,z,y,trim?gold:hide,trim?2:5,u,w,j===0?.77:1)
      })
      b.panel(28,5,(u,w)=>{
        const y=mix(-8.4,10.5,w)+w*(7.3*sin(PI*pow(u,.73))+.74*u*back)
        at(side,u*112+3.16,81*back,y,edge,12,u,w,.9+.12*u)
      })
    }
    b.panel(20,2,(u,w)=>{
      at(side,119,85-170*u,mix(-13.5,-8.42,w),hide,5,u,w)
    })
    b.panel(24,6,(u,w)=>{
      at(side,115.1+.47*sin(w*PI),81-162*u,mix(-8.46,10.57+.74*cos(u*PI),w),edge,12,u,w)
    })
    for(const z of [-75,75]){
      b.panel(5,4,(u,w)=>{
        at(side,119.2,z+10.1-20.2*u,mix(-13.6,-8.3,w),gold,2,u,w)
      })
      b.panel(6,4,(u,w)=>{
        at(side,97+22*u,Math.sign(z)*85.21,mix(-13.6,-8.34,w),gold,2,u,w)
      })
    }
    for(let i=0;i<3;i++)for(const direction of [-1,1]){
      b.panel(16,1,(u,w)=>{
        const x=u*(111.6-i*1.2)
        const wave=(6.4+i*.28)*sin(PI*pow(u,.73))
        const y=8.66-i*2.2+wave+.65*direction*u+w*.53
        at(side,3.1+x,81.24*direction,y,0xffdfb6,12,u,w)
      })
    }
  }
  b.panel(32,2,(u,w)=>{
    const a=tau*u
    b.vertex(cos(a)*8,-2+sin(a)*12,85-170*w,hide,5,u,w)
  },true)
  for(const z of [-77,-65,65,77]){
    b.panel(32,2,(u,w)=>{
      const a=tau*u
      b.vertex(cos(a)*8.5,-2+sin(a)*12.6,z+2-4*w,gold,2,u,w)
    },true)
  }
  b.panel(7,18,(u,w)=>{
    const s=w*w
    b.vertex(12+11*u+4*s,6-57*s,62+50*w-14*s+sin(PI*w)*5,0xa02b23,4,u,w)
  })
  b.triangle([16,-51,98],[27,-51,98],[21,-63,99],gold,2)
  return b.finish()
}

export function celestialObjects(){
  return [prism(),star(),codex(false),codex(true)]
}
