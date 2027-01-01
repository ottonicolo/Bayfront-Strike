import * as T from 'three'
import {maps} from './maps.js'
import {dyeColors,fxColors} from './suit-colors.js'

const {sin,cos,PI}=Math
const vec=(...xyz)=>new T.Vector3(...xyz)
const dyes=dyeColors.map(value=>new T.Color(value))
const accents=fxColors.map(value=>new T.Color(value))
const bands=[0x41505b,0xf5ab38,0x899698,0x252e35,0xdee1d6,0x978964,0xe79333,0x17262f].map(value=>new T.Color(value))

export function handFinish(){
  const tones=Array.from({length:8},()=>new T.Color())
  const cloth={value:null},grip=new T.Vector4(),release=vec()
  const uniforms={handTones:{value:tones},handCloth:cloth,handGrip:{value:grip},handRelease:{value:release},
    handThread:{value:tones[5]}}
  let last=-1
  function update(suit,time,kick,reach,pistol){
    const body=suit?.body&7,dye=suit?.dye&15,fx=suit?.fx&7
    const key=body|dye<<3|fx<<7
    if(key!==last){
      last=key
      const base=dyes[dye]
      tones[1].copy(base)
      tones[2].copy(base).multiplyScalar(.413).addScalar(.03)
      tones[3].copy(base).multiplyScalar(.668).addScalar(.028)
      tones[4].copy(base).multiplyScalar(.158).addScalar(.017)
      tones[5].copy(bands[body])
      tones[6].copy(base).multiplyScalar(.17).addScalar(.54)
      tones[7].copy(accents[fx])
      if(body===6)tones[3].copy(tones[6])
      if(body===7)tones[3].copy(tones[4])
    }
    if(fx===6){
      const t=time*2.5
      tones[7].setRGB(Math.max(.025,.38+.56*cos(t+.7)),Math.max(.025,.38+.56*cos(t+2.8)),Math.max(.025,.38+.56*cos(t+4.8)))
    }
    cloth.value=maps.fabric||null
    grip.set(cloth.value?1:0,kick,fx?.125+.055*sin(time*(2.34+fx*.703)):0,body)
    const spread=4*reach*(1-reach)
    if(pistol)release.set(-.19*spread,-.52*spread,-.94*spread)
    else release.set(.85*spread,-.7*spread,.07*spread)
  }
  return {uniforms,update}
}

export const handVertex=`
  uniform vec3 handTones[8],handRelease;
  uniform vec4 handGrip;
  void gripPose(inout vec3 p,inout vec3 pigment){
    int panel=int(finish.w-1.5);
    pigment*=handTones[panel];
    if(wear.z>0.)p+=handRelease*wear.z;
    else p.z-=wear.z*handGrip.y;
  }
`

export const handFragment=`
  uniform sampler2D handCloth;
  uniform vec4 handGrip;
  uniform vec3 handThread;
  float embroideredMark(vec2 p,float style){
    vec2 q=abs(p);
    if(style<.5)return max(abs(abs(p.y+q.x*.46-1.)-3.1)-1.43,q.x-10.);
    if(style<1.5)return max(abs(length(p)-7.)-2.76,min(q.x,q.y)-abs(q.x-q.y)*3.);
    if(style<2.5)return min(abs(dot(q,vec2(.84,1.))-9.)-1.9,length(p)-2.55);
    if(style<3.5)return abs(max(max(q.x-7.,p.y-8.),-p.y+q.x*.65-10.)+1.)-1.6;
    if(style<4.5)return max(abs(p.y+abs(p.x+2.)*1.08-6.)-2.1,abs(p.x+2.)-9.);
    if(style<5.5)return min(length(p)-3.6,max(max(abs(p.y-q.x*.47+3.)-1.9,5.-q.x),q.x-12.));
    if(style<6.5)return max(abs(p.y-7.*sin(p.x*.57)*(1.-smoothstep(1.5,6.8,q.x)))-1.74,q.x-11.);
    return max(abs(abs(p.y-sin(p.x*.35)*2.4)-3.3)-1.6,q.x-10.);
  }
  void gloveSurface(inout vec3 pigment,inout vec3 n,inout float rough,inout vec3 glow,vec3 viewer){
    vec2 mm=edges.xy;
    float texel=max(.04,length(fwidth(mm)));
    float fine=1.-smoothstep(.77,2.25,texel);
    vec2 twill=sin(vec2(mm.x+mm.y,mm.x-mm.y)*3.09);
    float fabric=handGrip.x>.5?texture2D(handCloth,mm/345.).r-.445:0.;
    float yarn=clamp(fabric,-.28,.33)*inlay.z;
    float grain=(grainAt(floor(pointMm*2.2))-.5)*fine;
    float height=.08*grain+.71*yarn+fine*dot(twill,vec2(.064,.052))*inlay.z;
    float style=edges.w;
    if(style>.5&&style<1.5){
      vec2 grid=abs(fract(mm/8.4)-.5)*8.4;
      float line=1.-smoothstep(.25,.56+texel*.56,min(grid.x,grid.y));
      height+=line*fine*(abs(handGrip.w-7.)<.5?0.:.104);
    }else if(style>1.5&&style<2.5){
      height+=.21*cos(mm.x*2.54)*fine;
    }else if(style>4.5){
      vec2 d=abs(mm)-vec2(15.,13.);
      float boundary=min(max(d.x,d.y),0.)+length(max(d,vec2(0.)))-3.;
      float seam=1.-smoothstep(.32,.52+.38*texel,abs(boundary));
      float pitch=.5+.5*cos((mm.x+mm.y)*1.83);
      float badge=1.-smoothstep(-.1,.16+.72*texel,embroideredMark(mm,handGrip.w));
      float thread=(1.-smoothstep(.32,.59+.38*texel,abs(boundary+1.84)))*smoothstep(-.43,.21,pitch*2.-1.);
      float bevel=1.-smoothstep(.15,.91+texel,abs(boundary-.78));
      float ribs=sin(dot(mm,vec2(2.63,.58)))*fine;
      pigment*=1.-.39*bevel;
      pigment=mix(pigment,handThread*.82+vec3(.137),clamp(badge*(.81+.107*ribs)+seam*(.38+.32*pitch)+thread*.36,0.,1.));
      height+=.19*ribs*badge+thread*.22+.15*seam;
    }else if(style>2.5){
      float stitch=smoothstep(-.53,.13,cos((style<3.5?mm.x:mm.y)*1.46));
      height+=mix(-.53,.58,stitch)*fine;
    }
    float rim=pow(1.-clamp(dot(n,viewer),0.,1.),3.);
    pigment*=max(.32,1.+height);
    n=normalize(n+vec3(twill*.044*fine*inlay.z,0.)+vec3(.17,-.12,.05)*yarn);
    rough=clamp(rough+.13*grain+.19*yarn,.33,.97);
    glow+=vec3(.015,.019,.022)*rim;
    if(inlay.w>8.5)glow+=pigment*handGrip.z;
  }
`

const finish=(role,color,rough=.78,fabric=1,style=0)=>[...new T.Color(color).toArray(),rough,.018,fabric,role+2,style]
const sleeve=finish(1,0xffffff,.83,1,1),fold=finish(3,0xc4cad1,.86,.93,1)
const tape=finish(2,0xe4e7e9,.86,.96,2),strap=finish(4,0xdde1e2,.88,.97,2)
const band=finish(5,0xf5f7f9,.66,.85),trim=finish(6,0xd2d6ce,.59,.49)
const accent=finish(7,0xe1e6e8,.59,.49),thread=finish(6,0x909591,.86,.81,3)
const liner=finish(0,0x171d21,.72,.24),suede=finish(0,0x2d3439,.81,.6)
const palm=finish(0,0x22292d,.65,.37),reinforced=finish(2,0x939da4,.73,.8)
const patch=finish(4,0xc7d1d8,.86,1,5)
const stitch=finish(0,0x7a8082,.77,.42,4),rib=finish(0,0x232b30,.8,.64,2)
const facing=vec(0,.59,1).normalize(),up=vec(0,1,0),front=vec(0,0,1)

function basis(center,tangent,normal){
  const v=tangent.clone().cross(normal).normalize(),u=v.clone().cross(tangent).normalize()
  return {center,u,v}
}
function grid(b,n,m,sample,cap=false){
  const first=b.xyz.length/3
  for(let j=0;j<m;j++){
    for(let i=0;i<=n;i++){
      const k=b.xyz.length/3
      sample(i/n,j)
      if(i&&j)b.indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
  }
  if(cap){
    const last=first+(m-1)*(n+1)
    for(let i=1;i<n-1;i++)b.indices.push(first,first+i+1,first+i,last,last+i,last+i+1)
  }
}
function point(b,f,x,y,mat,shade,u,v,flex=0){
  const p=f.center,a=f.u,c=f.v
  b.xyz.push(p.x+x*a.x+y*c.x,p.y+x*a.y+y*c.y,p.z+x*a.z+y*c.z)
  b.rgb.push(mat[0]*shade,mat[1]*shade,mat[2]*shade)
  b.finish.push(mat[3],mat[4],mat[5],mat[6])
  b.wear.push(u,v,flex,mat[7])
}
function forearm(b,a,m,w){
  const path=new T.CatmullRomCurve3([vec(...a),vec(...m),vec(...w)])
  const support=a[0]<0,len=path.getLength(),cache=new Map()
  function section(t){
    if(!cache.has(t)){
      const at=Math.min(1,t),center=path.getPointAt(at),tangent=path.getTangentAt(at)
      if(t>1)center.addScaledVector(tangent,(t-1)*len)
      cache.set(t,basis(center,tangent,facing))
    }
    return cache.get(t)
  }
  const rows=[
    [0,60,.84],[.13,65,1],[.23,63,.93],[.31,64,1],[.351,58,.77],[.376,61,.96],
    [.443,62,1],[.476,57,.79],[.5,59,.93],[.528,56,.91],[.542,52,.76],[.576,56,.96],
    [.616,54,.92],[.638,48,.7],[.673,53,.95],[.69,50,.94],[.726,51,.98],[.745,46,.74],
    [.757,48,.93],[.778,47,.96],[.793,42,.7],[.8,39,.57]
  ]
  function drape(s,j,raise,mat,u,v){
    const [t,r,value]=rows[j],theta=(s-.5)*2*PI
    const gather=Math.min(1,t*5,(.808-t)*7)
    const bulge=gather*(2.9*sin(theta*3+t*18)+1.9*sin(theta*7-t*20)+1.61*sin(theta*4+t*4))
    const radius=r+bulge+raise,twist=theta+.19*sin(7*t)
    const dt=gather*(.025*cos(2*theta+4.6*t)+.018*sin(theta*3-10*t))
    const shift=Math.max(0,Math.min(1,t+dt))
    point(b,section(shift),radius*cos(twist),radius*sin(twist)*1.042,mat,value*(1+bulge*.021),u??theta*55,v??t*len)
  }
  grid(b,support?36:20,rows.length,(s,j)=>drape(s,j,0,sleeve))
  for(const edge of [-.135,.123]){
    grid(b,3,rows.length,(s,j)=>drape(.5+edge+s*.027,j,s===0||s===1?.38:1.75,fold))
    grid(b,1,rows.length,(s,j)=>drape(.5+edge+.011+s*.0037,j,2.02,stitch))
  }
  if(support){
    grid(b,12,4,(s,j)=>{
      const width=j===0||j===3?38:42
      const edge=Math.min(1,s*12,(1-s)*12)
      drape(.524+(s-.5)*width/342,j+11,1.2+edge*(j===2?5.9:1.44),patch,
        (s-.5)*width,(rows[j+11][0]-.6245)*397)
    })
  }
  function cuff(material,profile,from=-PI,to=PI,n=support?32:20){
    grid(b,n,profile.length,(s,j)=>{
      const [t,r,shade=1]=profile[j],theta=from+(to-from)*s
      point(b,section(t),r*cos(theta),r*sin(theta)*1.035,material,shade,theta*44,t*len)
    },material===liner)
  }
  cuff(fold,[[.784,40,.65],[.795,46],[.805,46],[.82,44],[.852,44],[.864,42],[.871,36,.54]])
  cuff(tape,[[.791,42,.56],[.795,47,.95],[.8,47.6],[.811,47.1],[.847,45.9],[.855,45],[.86,41,.58]])
  cuff(band,[[.801,47.8],[.812,47.5]])
  cuff(thread,[[.839,46.35],[.842,46.24]])
  cuff(liner,[[.849,40],[.867,41,.67],[.896,40],[.926,37],[.957,36],[.985,32],[1.016,29],[1.049,22],[1.073,12,.75]])
  cuff(rib,[[.862,37],[.87,42,.88],[.883,42],[.943,39],[.949,35]])
  cuff(strap,[[.876,41,.7],[.882,43],[.9,42.4],[.93,41],[.936,38,.68]])
  cuff(suede,[[.875,42],[.88,44],[.91,43.7],[.932,43.2],[.935,41]],-.84,.63,12)
  cuff(accent,[[.889,44.5],[.898,44.35]],-.54,.36,10)
  cuff(thread,[[.919,44.05],[.922,43.95]],-.69,.48,10)
  cuff(trim,[[.889,44.6],[.898,44.5]],.42,.49,3)
  if(support){
    for(const x of [-.96,.675]){
      cuff(tape,[[.863,40,.74],[.875,45],[.931,44],[.944,38,.83]],x,x+.155,5)
      cuff(thread,[[.881,45.21],[.885,45.14]],x+.024,x+.132,3)
      cuff(thread,[[.922,44.6],[.926,44.5]],x+.024,x+.132,3)
    }
    for(const x of [-.68,-.54,-.40]){
      cuff(trim,[[.816,47.33],[.834,46.77]],x,x+.076,3)
    }
  }
}

function shell(b,axis,rows,mat,segments=18){
  const basisRows=rows.map(([x,y,z])=>({center:vec(x,y,z),u:axis===front?vec(1,0,0):vec(0,0,1),v:axis===front?up:vec(1,0,0)}))
  grid(b,segments,rows.length,(s,j)=>{
    const [x,y,z,r,d,shade=1]=rows[j],angle=(s-.5)*PI*2
    point(b,basisRows[j],r*cos(angle),d*sin(angle),mat,shade,angle*24,axis===front?z:y)
  },true)
  if(mat===suede){
    const panel=(s,j,material,h)=>{
      const [,,z,r,d]=rows[j],angle=PI+(s-.5)*1.6
      point(b,basisRows[j],(r+h)*cos(angle),(d+h)*sin(angle),material,j===1?.73:1,angle*24,z)
    }
    grid(b,9,rows.length-2,(s,j)=>panel(s,j+1,rib,Math.min(1.8,s*9,(1-s)*9)+.36))
    for(const edge of [.115,.82])grid(b,1,rows.length-3,(s,j)=>panel(edge+s*.018,j+1,stitch,2.53))
  }
}

function digit(b,control,radius,axis,flex=0,thumb=false){
  const curve=new T.CatmullRomCurve3(control.map(p=>vec(...p)))
  const len=curve.getLength(),rings=[]
  const count=control.length-1
  const ring=(t,r,shade)=>{
    const f=basis(curve.getPoint(t),curve.getTangent(t),axis)
    const radiusAt=radius*r*(1-.155*t)*(thumb?1+.23*Math.max(0,1-3*t):1)
    rings.push({f,radiusAt,shade,t})
  }
  for(let i=0;i<count;i++){
    ring(i/count,i===0?.81:1.02,i===0?.68:.91)
    ring((i+.19)/count,1,1)
    ring((i+.54)/count,.984,.99)
    ring((i+.81)/count,.961,.85)
    ring((i+.91)/count,i===count-1?.91:.907,i===count-1?.95:.62)
  }
  ring(1,.811,1)
  const ep=curve.getPoint(1),dir=curve.getTangent(1)
  for(const [d,r] of [[.27,.67],[.49,.41],[.57,.02]]){
    const f=basis(ep.clone().addScaledVector(dir,d*radius),dir,axis)
    rings.push({f,radiusAt:radius*r,shade:.91,t:1+d*radius/len})
  }
  function surface(s,j,raise,mat){
    const {f,radiusAt,shade,t}=rings[j],r=radiusAt+raise
    const angle=(s-.5)*2*PI
    const bend=flex*Math.min(1,t*t*1.45)
    point(b,f,r*cos(angle),r*sin(angle)*1.023,mat,shade,angle*radius,t*len,bend)
  }
  grid(b,thumb?16:flex>0?12:10,rings.length,(s,j)=>surface(s,j,0,palm),true)
  grid(b,thumb?8:5,rings.length-3,(s,j)=>{
    const edge=Math.min(s,1-s)*8
    const bump=(j===rings.length-4||!j?.07:Math.min(.88,edge*.93))
    surface(.53+s*.44,j,bump,thumb?reinforced:suede)
  })
  if(thumb){
    for(const side of [.607,.866])grid(b,1,rings.length-6,(s,j)=>surface(side+s*.012,j+2,1.23,stitch))
  }
}

export function triggerHand(b,pistol){
  forearm(b,[236,-211,207],[83,-129,127],[30,-85,65])
  shell(b,up,[[27,-109,38,14,16,.65],[29,-99,37,35,25],[30,-81,35,44,26],
    [29,-60,31,47,26],[27,-43,33,41,24],[30,-31,37,32,18],[30,-27,35,12,10,.76]],palm)
  for(let i=0;i<3;i++){
    const y=-59-17*i,z=-13+i*5+(pistol?0:4)
    digit(b,[[30,y,z+22],[20,y-3,z-5],[-5,y-3,z-9],[-21,y,z+3],[-19,y,z+18]],10.1-.54*i,up)
  }
  digit(b,[[35,-41,24],[36,-31,-12],[25,-33,-44],[5,-37,-49],[-5,-39,-40]],10.2,up,-3.6)
  digit(b,[[27,-53,64],[-3,-46,41],[-22,-48,25],[-25,-45,-4]],12.9,up,0,true)
}

export function supportHand(b,compact,pistol){
  if(pistol){
    forearm(b,[-279,-208,275],[-139,-93,113],[-49,-36,53])
    shell(b,front,[[-39,-22,-10,9,14],[-42,-23,2,17,26],[-46,-18,21,25,30],
      [-49,-17,43,27,32],[-51,-27,57,26,28],[-54,-32,69,18,23],[-56,-39,74,9,13]],suede)
    for(let i=0;i<3;i++){
      const y=-13-i*16
      digit(b,[[-51,y,15],[-42,y,-11],[-18,y-1,-18],[10,y-1,-20],[27,y,-5]],9.6-.43*i,up,7.5)
    }
    digit(b,[[-49,-43,24],[-42,-57,7],[-17,-59,-3],[6,-57,-4],[20,-55,4]],8.26,up,6.7)
    digit(b,[[-45,-22,46],[-57,0,40],[-52,18,29],[-36,25,3],[-30,24,-24]],13.2,vec(-1,0,0),6,true)
    return
  }
  forearm(b,[-412,-211,313],[-162,-96,146],[-63,-44,58])
  shell(b,front,[[-37,-32,-36,7,14,.65],[-41,-33,-28,13,22],[-44,-30,-17,18,25],
    [-44,-29,4,21,29],[-46,-27,24,23,31],[-52,-36,46,28,29],[-64,-42,63,30,31],
    [-70,-48,78,23,23],[-76,-54,85,13,11,.73]],suede)
  shell(b,front,[[-16,-50,-34,18,8],[-13,-51,-26,31,13],[-11,-52,6,37,15],
    [-15,-52,27,32,13],[-21,-51,36,16,7]],palm)
  for(let i=0;i<4;i++){
    const z=-31+19*i,r=10.6-.47*Math.abs(1-i),k=compact?3:0
    digit(b,[[-45,-30,z+4],[-18,-51,z],[18,-51+k,z-3],[37,-32+k,z-4],[36,-11+k,z-7]],r,front,10)
  }
  digit(b,[[-54,-35,49],[-58,-6,24],[-47,5,-4],[-43,8,-36],[-34,6,-55]],13.8,vec(-1,0,0),5,true)
}
