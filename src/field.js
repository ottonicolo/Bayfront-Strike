import * as T from 'three'
import {Batch} from './fabric.js'
import {maps} from './maps.js'

const deep=0x243342,graphite=0x45505b,silver=0x9aa8a8,white=0xe5e0d4,metal=0x73818a
const coal=0x1a252f,teal=0x23afa7,orange=0xeb6538,amber=0xfcb65b
const tones=[0x63ffda,0xff7040]
const v=(x,y,z)=>new T.Vector3(x,y,z)
const facing=new T.Vector3(0,1,0)
const rotate=(x,z,angle,y=0)=>v(x,y,z).applyAxisAngle(facing,angle)
let stencil,shade
function decals(){
  if(stencil)return stencil
  const c=document.createElement('canvas')
  c.width=2048;c.height=1024
  const ctx=c.getContext('2d')
  ctx.textAlign='center';ctx.textBaseline='middle'
  const words=['BAYFRONT','STRIKE','TIDAL','EMBER','01','02','03','04','05','06','07','08','09','10','11','12','A','B','HOLD','▼','···','////','COBALT','UPLINK','CARGO','17-A','SHIFT','VESSEL','SKY','RAMP','GRID','LINE']
  for(let j=0;j<words.length;j++){
    const short=words[j].length<=2
    const x=j%4*512,y=Math.floor(j/4)*128
    ctx.fillStyle='white'
    if(j===22){
      for(let k=0;k<3;k++){
        const a=x+62+k*124
        ctx.beginPath()
        ctx.moveTo(a,y+13);ctx.lineTo(a+82,y+13);ctx.lineTo(a+131,y+64)
        ctx.lineTo(a+82,y+115);ctx.lineTo(a,y+115);ctx.lineTo(a+49,y+64)
        ctx.closePath();ctx.fill()
      }
    }else if(j===20){
      for(let k=0;k<25;k++)ctx.fillRect(x+16+k*19,y+22,5+(k*23%11),k%9?81:91)
    }else if(j===19||j===21){
      for(let k=0;k<5;k++){
        ctx.beginPath()
        ctx.moveTo(x+60+k*72,y+111);ctx.lineTo(x+127+k*72,y+14)
        ctx.lineTo(x+174+k*72,y+14);ctx.lineTo(x+107+k*72,y+111)
        ctx.fill()
      }
    }else{
      ctx.save()
      ctx.translate(x+256,y+65)
      if(short)ctx.scale(2,1)
      ctx.font='italic 900 113px Arial, sans-serif'
      ctx.fillText(words[j],0,1,short?222:473)
      ctx.restore()
    }
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  stencil=map
  return stencil
}
function soft(){
  if(shade)return shade
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d')
  for(let j=0;j<32;j++){
    ctx.fillStyle='rgba(20,25,34,.027)'
    const r=32-j
    ctx.beginPath()
    ctx.roundRect(j,j,128-2*j,128-2*j,Math.max(1,r*.8));ctx.fill()
  }
  shade=new T.CanvasTexture(c)
  return shade
}
const paints=new Map()
const seamUnits=640
class Panels{
  constructor(){
    this.count=0
    this.limit=32768
    this.positions=new Float32Array(this.limit*3)
    this.normals=new Int8Array(this.limit*3)
    this.colors=new Uint8Array(this.limit*3)
    this.coords=new Float32Array(this.limit*2)
    this.rim=new Uint16Array(this.limit*4)
    this.u=new T.Vector3()
    this.v=new T.Vector3()
    this.caps=[]
  }
  grow(){
    this.limit*=2
    for(const key of ['positions','normals','colors','coords','rim']){
      const old=this[key],next=new old.constructor(old.length*2)
      next.set(old)
      this[key]=next
    }
  }
  face(p,q,r,s,color,uv){
    if(this.count===this.limit)this.grow()
    const i=this.count
    this.count+=4
    p.toArray(this.positions,i*3)
    q.toArray(this.positions,i*3+3)
    r.toArray(this.positions,i*3+6)
    s.toArray(this.positions,i*3+9)
    const u=this.u.subVectors(q,p),v=this.v.subVectors(s,p)
    const w=u.length(),h=v.length()
    const normal=u.cross(v).normalize()
    const x=Math.round(normal.x*127),y=Math.round(normal.y*127),z=Math.round(normal.z*127)
    let col=paints.get(color)
    if(!col){
      col=new T.Color(color).toArray().map(t=>Math.round(255*t))
      paints.set(color,col)
    }
    for(let j=i*3;j<i*3+12;j+=3){
      this.normals[j]=x;this.normals[j+1]=y;this.normals[j+2]=z
      this.colors[j]=col[0];this.colors[j+1]=col[1];this.colors[j+2]=col[2]
    }
    const j=i*2,t=this.coords
    if(uv)t.set(uv,j)
    else{
      const a=(p.x+p.z)*.034,b=p.y/.9
      t[j]=t[j+6]=a;t[j+2]=t[j+4]=a+w/.9
      t[j+1]=t[j+3]=b;t[j+5]=t[j+7]=b+h/.9
    }
    const k=i*4,e=this.rim
    e[k+2]=e[k+6]=e[k+9]=e[k+13]=Math.round(h*seamUnits)
    e[k+3]=e[k+4]=e[k+8]=e[k+15]=Math.round(w*seamUnits)
  }
  flush(group,mat,name){
    const n=this.count,g=new T.BufferGeometry()
    for(const [i,w,h,cut] of this.caps){
      let k=i*4
      const u=[cut,w-cut,w,w,w-cut,cut,0,0]
      const t=[0,0,cut,h-cut,h,h,h-cut,cut]
      for(const j of [0,1,4,5,1,2,3,4,7,0,5,6]){
        const a=u[j],b=t[j]
        this.rim[k++]=Math.round(a*seamUnits)
        this.rim[k++]=Math.round(b*seamUnits)
        this.rim[k++]=Math.round((h-b)*seamUnits)
        this.rim[k++]=Math.round((w-a)*seamUnits)
      }
    }
    const idx=new Uint32Array(n*1.5)
    for(let j=0,i=0;i<n;i+=4){
      idx[j++]=i;idx[j++]=i+1;idx[j++]=i+2
      idx[j++]=i;idx[j++]=i+2;idx[j++]=i+3
    }
    g.setAttribute('position',new T.BufferAttribute(this.positions.slice(0,n*3),3))
    g.setAttribute('normal',new T.BufferAttribute(this.normals.slice(0,n*3),3,true))
    g.setAttribute('color',new T.BufferAttribute(this.colors.slice(0,n*3),3,true))
    g.setAttribute('uv',new T.BufferAttribute(this.coords.slice(0,n*2),2))
    g.setAttribute('rim',new T.BufferAttribute(this.rim.slice(0,n*4),4))
    g.setIndex(new T.BufferAttribute(idx,1))
    g.computeBoundingSphere()
    const mesh=new T.Mesh(g,mat)
    mesh.name=name
    group.add(mesh)
    return mesh
  }
}
function coating(map,deck=false){
  const m=new T.MeshStandardMaterial({vertexColors:true,map,roughness:deck?.81:.49,metalness:deck?.06:.263,side:T.DoubleSide})
  m.customProgramCacheKey=()=>deck?'deck-coat':'panel-coat'
  m.onBeforeCompile=s=>{
    if(deck){
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        vec2 uv=vMapUv;
        vec3 coarse=texture2D(map,uv*.197).rgb;
        vec3 fine=texture2D(map,uv*1.35).rgb;
        float sand=dot(coarse,vec3(.41,.38,.21));
        float grit=mix(sand,fine.r,.42);
        diffuseColor.rgb*=clamp(.584+1.23*grit,.59,1.51);
        diffuseColor.rgb*=mix(vec3(.881,.935,1.),vec3(1.,.98,.9),smoothstep(.218,.594,sand));`)
        .replace('#include <normal_fragment_begin>',`
        roughnessFactor=clamp(.696+.352*grit,.64,.97);
        #include <normal_fragment_begin>
        normal=normalize(normal+vec3((fine.rg-.31)*.104,0.));`)
      return
    }
    s.uniforms.fieldGrain={value:maps.aggregate}
    s.vertexShader='attribute vec4 rim; varying vec4 seam; varying vec3 panelLocal;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nseam=rim*'+(1/seamUnits)+'; panelLocal=position;')
    s.fragmentShader='uniform sampler2D fieldGrain; varying vec4 seam; varying vec3 panelLocal;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        float gap=min(min(seam.x,seam.w),min(seam.y,seam.z));
        float closeUp=1.-smoothstep(6.,21.,vViewPosition.z);
        float pixel=max(.00039,fwidth(gap));
        vec2 slope=vec2(dFdx(gap),dFdy(gap))/pixel;
        vec2 local=panelLocal.xy+panelLocal.zy*vec2(.87,.49);
        vec2 grainUV=local*.44+vMapUv*.33;
        vec3 grain=texture2D(fieldGrain,grainUV*.6).rgb;
        float brush=texture2D(map,vMapUv*vec2(.83,1.56)).g;
        vec2 etched=vec2(grainUV.x+.13*grainUV.y,grainUV.y-.39*grainUV.x);
        float nick=texture2D(fieldGrain,etched*vec2(.017,.785)).r;
        float scoring=smoothstep(.42,.59,nick)*smoothstep(.29,.52,grain.g);
        float enamel=1.-smoothstep(.0018,.006+pixel,gap);
        float abrasion=1.-smoothstep(.0008,.012+pixel,gap);
        float oxide=clamp(1.24*grain.r+grain.g*.44,.21,.91);
        float wear=clamp(enamel*.43+abrasion*oxide*.53+scoring*.51,0.,.83)*mix(.21,1.,closeUp);
        float recess=1.-smoothstep(.004,.055,gap);
        float value=clamp(.568+brush*.89+grain.r*.421,.64,1.31);
        float dirt=1.-smoothstep(.03,.69,panelLocal.y);
        float contact=1.-.33*recess-.36*dirt;
        diffuseColor.rgb*=value*contact;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.347,.383,.397)*(.65+oxide*.38),.56*wear);`)
      .replace('#include <normal_fragment_begin>',`
        roughnessFactor=clamp(.553-.34*wear+.21*(grain.r-.32)-.36*(brush-.345)+.16*dirt,.24,.85);
        metalnessFactor=clamp(.229+.51*wear,.12,.73);
        #include <normal_fragment_begin>
        vec2 micro=vec2(grain.g-.315,brush-.34)*vec2(.133,.219);
        vec2 edge=slope*enamel*.46*(.43+.57*closeUp);
        normal=normalize(normal+vec3(micro*closeUp-edge,.0));`)
      .replace('#include <opaque_fragment>',`
        vec3 eyeDir=normalize(vViewPosition);
        vec3 reflected=reflect(-eyeDir,normal);
        float light=smoothstep(.38,.91,reflected.y);
        float facing=pow(1.-clamp(dot(normal,eyeDir),.0,1.),3.);
        vec3 tint=mix(vec3(.066,.11,.16),vec3(.187,.159,.119),smoothstep(-.39,.94,reflected.x));
        outgoingLight+=tint*(.18*light+.29*facing+.42*wear+.049*closeUp)*contact;
        #include <opaque_fragment>`)
  }
  return m
}
function fieldBuild(layout,group){
  const bare=new Panels(),glow=new Batch(),ink=new Batch(),dust=new Batch(),deck=new Batch()
  const pools={bare,glow,ink,dust,deck}
  function axis(x,z,angle=0,base=0,grade=0){
    const c=Math.cos(angle),s=Math.sin(angle)
    const at=(a,y,b)=>v(x+a*c+b*s,base+y+grade*a,z-a*s+b*c)
    function box(a,h,b,w,d,l,color,key='bare',sides='FTBRLD'){
      const mat=pools[key]
      const left=a-w/2,right=a+w/2,high=h+d/2,low=h-d/2,front=b+l/2,back=b-l/2
      const A=at(left,low,front),B=at(right,low,front),C=at(right,high,front),D=at(left,high,front)
      const E=at(right,low,back),F=at(left,low,back),G=at(left,high,back),H=at(right,high,back)
      if(sides.includes('F'))mat.face(A,B,C,D,color)
      if(sides.includes('B'))mat.face(E,F,G,H,color)
      if(sides.includes('T'))mat.face(D,C,H,G,color)
      if(sides.includes('R'))mat.face(B,E,H,C,color)
      if(sides.includes('L'))mat.face(F,A,D,G,color)
      if(sides.includes('D'))mat.face(F,E,B,A,color)
    }
    function label(a,y,b,w,h,index,color=white){
      const u=(index%4+.012)/4,t=1-(Math.floor(index/4)+.052)/8,r=u+.244,k=t-.112
      ink.face(at(a-w/2,y-h/2,b),at(a+w/2,y-h/2,b),at(a+w/2,y+h/2,b),at(a-w/2,y+h/2,b),color,[u,k,r,k,r,t,u,t])
    }
    function shadow(w,l,y){
      const u=w/2+.27,b=l/2+.31
      dust.face(at(-u,y,b),at(u,y,b),at(u,y,-b),at(-u,y,-b),0xffffff,[0,0,1,0,1,1,0,1])
    }
    function plate(a,y,b,w,h,cut,d,color,lip=metal){
      const c=Math.min(cut,w*.31,h*.43),s=Math.min(d*.52,.012,c*.57)
      const ring=(x,v,r,z)=>[
        at(a-x+r,y-v,z),at(a+x-r,y-v,z),at(a+x,y-v+r,z),at(a+x,y+v-r,z),
        at(a+x-r,y+v,z),at(a-x+r,y+v,z),at(a-x,y+v-r,z),at(a-x,y-v+r,z)
      ]
      const front=ring(w/2,h/2,c,b),back=ring(w/2+s,h/2+s,c+s*.7,b-d)
      for(let j=0;j<8;j++){
        const k=(j+1)%8
        bare.face(back[j],back[k],front[k],front[j],j===0?deep:lip)
      }
      const u=[c,w-c,w,w,w-c,c,0,0],t=[0,0,c,h-c,h,h,h-c,c]
      const u0=(x+z+a)*.5,v0=y*.63
      bare.caps.push([bare.count,w,h,c])
      for(const row of [[0,1,4,5],[1,2,3,4],[7,0,5,6]]){
        const uv=[]
        for(const j of row)uv.push(u0+u[j]/.9,v0+t[j]/.9)
        bare.face(front[row[0]],front[row[1]],front[row[2]],front[row[3]],color,uv)
      }
    }
    function pin(a,y,b,r=.028){
      const circle=(rad,z)=>Array.from({length:6},(_,i)=>at(a+Math.cos(i*Math.PI/3)*rad,y+Math.sin(i*Math.PI/3)*rad,z))
      const base=circle(r,b),cap=circle(r*.79,b+.006),head=circle(r*.39,b+.0067)
      for(let i=0;i<6;i++){
        const j=(i+1)%6
        bare.face(base[i],base[j],cap[j],cap[i],i<3?silver:graphite)
        bare.face(cap[i],cap[j],head[j],head[i],metal)
      }
      bare.face(head[0],head[1],head[2],head[3],coal)
      bare.face(head[3],head[4],head[5],head[0],coal)
    }
    function bands(a,y,b,w,h,n,color,forward=1){
      const d=w/(n+.31)
      for(let i=0;i<n;i++){
        const q=a-w*.5+d*(i+.17)+d*(forward<0?.36:0)
        const leap=d*.36*forward
        bare.face(at(q,y-h*.5,b),at(q+d*.56,y-h*.5,b),at(q+d*.56+leap,y+h*.5,b),at(q+leap,y+h*.5,b),color)
      }
    }
    return {at,box,label,shadow,plate,pin,bands}
  }
  const {width:W,depth:D,id}=layout
  const {box,at}=axis(0,0)
  const yard=id==='switchyard',roof=id==='highrise',lawn=id==='canopy'
  if(!lawn){
    box(0,-.46,0,2*W+.23,.92,2*D+.23,0x7d8381,'deck')
    for(let x=-W;x<W;x+=2.51)box(x,.003,0,.021,.004,2*D,0x49545c,'bare','T')
    for(let z=-D;z<D;z+=3.02)box(0,.004,z,2*W,.005,.021,0x49545c,'bare','T')
    for(let j=-1;j<2;j++){
      const x=yard?j*12.7:j*13.44
      box(x,.01,0,3.08,.012,2*D,0x4c5962,'deck','T')
      for(const s of [-1,1]){
        box(x+s*1.44,.02,0,.089,.012,D*2,0xead4a6,'bare','T')
        box(x+s*.947,.02,0,.112,.014,D*2,0x89918e,'bare','T')
        for(let u=-D+.45;u<D-.24;u+=1.824)box(x+s*1.21,.022,u,.116,.022,1.265,0xa19986,'bare','T')
      }
    }
    for(const i of [-1,0,1])for(const s of [-1,1]){
      const lane=axis((yard?12.7:13.44)*i,s*(D-4.44),s===1?0:Math.PI)
      for(const sign of [-1,1]){
        for(const q of [-.28,.19]){
          const a=lane.at(sign*.91,.039,q+.316),b=lane.at(sign*.91,.039,q+.453)
          const c=lane.at(sign*.33,.039,q+.137),d=lane.at(sign*.33,.039,q)
          bare.face(a,b,c,d,0xd6c7a4)
        }
        for(let j=0;j<4;j++){
          const u=-(D-.64)*j*.248-1.91
          lane.box(sign*1.67,.013,u,.211,.026,1.16,deep,'bare','T')
          for(let k=0;k<10;k++)lane.box(sign*1.67,.026,u-.49+k*.11,.179,.012,.048,metal,'bare','T')
        }
      }
    }
    if(yard){
      for(const z of [-28,-11.6,11.6,28]){
        for(const s of [-1,1]){
          box(s*(W+.41),5.34,z,.62,10.69,.89,graphite)
          box(s*(W+.41),2.41,z,.712,4.82,1.03,amber)
        }
        for(const y of [9.64,10.86])box(0,y,z,2*W+2,.37,.91,0xbe643b)
        for(let x=-W;x<W;x+=2.54){
          box(x,10.27,z,.131,.92,.42,0xe89b51)
          box(x,9.443,z,1.397,.063,.171,0xffeccb,'glow')
          if(x+2.54<W){
            const delta=Math.floor(x/2.54)%2===0?1:-1
            const l=10.26-.51*delta,t=10.26+.51*delta
            for(const sign of [-1,1]){
              const y=z+sign*.197
              bare.face(at(x,l,y),at(x+2.54,t,y),at(x+2.54,t+.119,y),at(x,l+.119,y),0xc97c40)
            }
          }
        }
        const run=2*W-5.2,posts=Math.ceil(run/4.69)
        for(let i=0;i<=posts;i++){
          const x=run*(i/posts-.5)
          box(x,11.593,z,.059,1.11,.057,silver)
        }
        box(0,12.065,z,run+2.2,.074,.055,silver)
        box(2.34,8.91,z,4.51,.985,.15,deep)
        const crane=Math.abs(z)>20?24:0
        axis(0,z).label(2.34,8.91,.081,3.946,.723,crane)
        axis(0,z,Math.PI).label(-2.34,8.91,.081,3.946,.723,crane)
      }
      for(const s of [-1,1]){
        box(s*(W+.42),10.51,0,.674,.83,D*2+2,deep)
        for(let x=2;x<W;x+=2.2)box(s*x,9.92,0,.041,.043,D*2+7,graphite)
      }
    }
  }
  const paintY=lawn?.031:.042
  for(const side of [-1,1]){
    const s=side===1?0:1
    box(0,paintY,side*(D-5.23),W*2-.8,.008,.075,tones[s],'glow','T')
    for(const x of [-1,1])box(x*(W-1.09),paintY,side*(D-3.08),.142,.012,4.32,tones[s],'glow','T')
  }
  for(const b of layout.ridges){
    const right=b.x>0?1:-1
    const {x0,x1,z0,z1,ramp,h}=b
    const steps=[[z0,.01],[z0+ramp,h],[z1-ramp,h],[z1,.01]]
    for(let j=1;j<steps.length;j++){
      const [z,y]=steps[j-1],[t,f]=steps[j]
      deck.face(at(x0,y,z),at(x0,f,t),at(x1,f,t),at(x1,y,z),0x979da1)
      for(const x of [x0,x1]){
        bare.face(at(x,0,z),at(x,0,t),at(x,f,t),at(x,y,z),graphite)
        const k=x===x0?.13:-.13
        glow.face(at(x+k,y+.013,z),at(x+k,f+.013,t),at(x+k*1.9,f+.013,t),at(x+k*1.9,y+.013,z),0xffc665)
      }
      const n=Math.floor((t-z)/.45)
      for(let i=1;i<n;i++){
        const u=i/n
        box(b.x,y+(f-y)*u+.017,z+(t-z)*u,b.w-.64,.019,.054,graphite,'bare','T')
      }
    }
    const abutment=axis(b.x-right*b.w/2,0,-right*Math.PI/2)
    for(let j=-4;j<=4;j++){
      const z=j*2.9
      abutment.plate(z,h*.522,.021,2.658,h-.414,.138,.036,graphite,metal)
      abutment.box(z,h-.373,.036,2.03,.032,.04,0xffc665,'glow','F')
      abutment.box(z+1.404,h*.5,.021,.085,h-.053,.103,metal)
      if(j%3===0)abutment.label(z,h*.56,.027,1.54,.424,29,silver)
      else abutment.bands(z,h*.52,.027,1.183,.442,5,deep,j<0?-1:1)
    }
  }
  function border(x,z,a,width,side,base=0,grade=0){
    const {box,label,bands,plate}=axis(x,z,a,base,grade)
    const paint=side===-1?orange:side===1?teal:silver
    const slots=Math.ceil(width/3.81)
    const step=width/slots
    box(0,.556,0,width,1.12,.236,deep)
    box(0,1.214,0,width,.213,.161,metal)
    box(0,1.3545,0,width,.071,.176,paint,'glow')
    box(0,.206,.137,width,.132,.069,graphite)
    for(let i=0;i<slots;i++){
      const u=-width/2+(i+.5)*step
      plate(u,.682,.158,step-.3,.744,.079,.042,paint,metal)
      box(u+step/2,.639,0,.139,1.348,.318,coal)
      box(u+step/2,1.346,0,.214,.114,.358,white)
      box(u+step/2,.775,.163,.066,.563,.035,graphite,'bare','FT')
      box(u+step/2,.951,.181,.053,.147,.017,side?white:amber,'glow','F')
      if(i%3===1)label(u,.677,.163,step*.75,.542,side===1?2:side===-1?3:0,side?0xffffff:deep)
      else bands(u,.684,.164,step*.39,.291,5,graphite,i<slots/2?-1:1)
    }
    if(side){
      const e=side===1?0:1
      for(const n of [-1,1]){
        box(n*4.47,2.074,-.093,.248,4.155,.384,deep)
        box(n*4.47,2.65,.121,.051,2.273,.052,tones[e],'glow')
      }
      box(0,4.069,-.106,9.55,1.55,.479,coal)
      box(0,4.941,-.106,9.66,.203,.565,paint)
      label(0,4.05,.148,5.1,1.1,e+2,tones[e])
      for(const n of [-1,1])label(n*3.68,4.075,.149,1.413,.569,21,tones[e])
    }
  }
  border(0,-D,0,2*W,-1)
  border(0,D,Math.PI,2*W,1)
  for(const side of [-1,1]){
    const x=W*side
    const spans=[-D,D]
    for(const b of layout.ridges)if(x>=b.x0&&x<=b.x1)spans.push(b.z0,b.z0+b.ramp,b.z1-b.ramp,b.z1)
    spans.sort((a,b)=>a-b)
    for(let i=1;i<spans.length;i++){
      const from=spans[i-1],to=spans[i],length=to-from
      const low=layout.elevation(x,from),high=layout.elevation(x,to)
      border(x,(from+to)/2,-side*Math.PI/2,length,0,(low+high)/2,side*(high-low)/length)
    }
  }
  function panel(block,index){
    const {x,z,h,w,d,style,y0}=block
    if(style==='tree'||style==='bench')return
    const base=axis(x,z,0,y0)
    const cargo=style==='cargo',low=style==='low',fin=style==='fin',spire=style==='tower'
    const shell=spire||fin
    const ivory=0xd9d9ca,voidColor=0x111d23
    const color=cargo?(x>0?0xad462e:0x39697f):low?0xc18946:shell?0x465261:
      roof?[0x899ca1,0xb8bcb5,0x6e8295][index%3]:[0x628685,0xb4b6aa,0x7a8998][index%3]
    const trim=spire?0xffb350:low?0xffce6e:z>0?0x51e8cc:0xff8657
    const accent=shell?ivory:low?graphite:color
    base.shadow(w+.8,d+.8,lawn?.016:.038)
    base.box(0,h/2,0,w-.104,h-.075,d-.104,deep)
    base.box(0,h-.039,0,w-.113,.08,d-.113,graphite,'bare','T')
    for(let f=0;f<4;f++){
      const side=axis(x,z,f*Math.PI/2,y0)
      const a=(f%2?d:w),b=(f%2?w:d)/2
      const {box,label,plate,pin,bands}=side
      const n=Math.max(1,Math.round(a/2.32)),gap=(a-.338)/n
      box(0,.135,b-.068,a-.034,.269,.134,coal)
      box(0,.246,b-.033,a-.18,.051,.07,metal,'bare','FT')
      box(0,h-.108,b-.048,a-.029,.206,.113,graphite)
      box(0,h-.184,b-.017,a-.22,.032,.05,metal,'bare','FD')
      box(0,h-.037,b-.032,a-.191,.054,.083,silver,'bare','FT')
      for(const sign of [-1,1]){
        const u=sign*(a/2-.091)
        box(u,h/2,b-.079,.164,h,.151,deep)
        box(u-sign*.044,h/2,b-.002,.027,h-.289,.015,graphite,'bare','F')
        for(const y of [.109,h-.108]){
          plate(u,y,b+.014,.147,.158,.032,.023,metal,silver)
          box(u,y,b+.017,.081,.048,.011,voidColor,'bare','F')
        }
        if(!low){
          box(u,.416,b+.004,.103,.381,.012,graphite,'bare','F')
          box(u,.464,b+.013,.075,.165,.014,amber,'bare','F')
          for(const y of [.314,h-.265])pin(u,y,b+.013,.027)
        }
      }
      if(cargo){
        const door=a<Math.max(w,d)-.11
        const ribs=Math.max(4,Math.round((a-.35)/.289))
        const pitch=(a-.35)/ribs
        box(0,h*.5,b-.048,a-.341,h-.392,.026,color,'bare','F')
        for(let j=0;j<ribs;j++){
          const u=(j+.5-ribs/2)*pitch
          plate(u,h*.5,b-.004,pitch*.54,h-.635,.038,.032,color,color)
        }
        if(door){
          const cover=(a-.391)/2
          for(const s of [-1,1]){
            const u=s*cover/2
            plate(u,h*.5,b+.01,cover-.034,h-.533,.066,.019,color,metal)
            for(const t of [-1,1]){
              const p=u+t*cover*.334
              box(p,h/2,b+.023,.085,h-.534,.033,deep)
              box(p,h/2,b+.041,.042,h-.594,.032,silver)
              for(const y of [.414,h*.54,h-.436])box(p,y,b+.057,.125,.083,.046,graphite)
              box(p+t*.095,h*.4,b+.057,.259,.047,.051,silver)
            }
            if(s<0){
              label(u,h*.729,b+.021,cover*.53,.233,25)
              label(u,h*.625,b+.022,cover*.46,.119,20)
            }else{
              box(u,h*.729,b+.018,cover*.481,.385,.011,deep)
              bands(u,h*.742,b+.027,cover*.42,.225,4,amber)
            }
          }
        }else{
          const sign=a*.614
          plate(-a*.057,h*.566,b+.043,sign,.862,.106,.056,deep,graphite)
          label(-a*.057,h*.566,b+.047,Math.min(3.28,sign*.9),.662,24)
          for(const s of [-1,1])pin(-a*.057+s*(sign/2-.094),h*.566,b+.048)
          plate(a*.337,h*.566,b+.019,a*.119,.862,.047,.031,ivory)
          label(a*.337,h*.622,b+.024,a*.111,.24,25,deep)
          label(a*.337,h*.536,b+.024,a*.108,.135,20,deep)
          bands(a*.337,h*.469,b+.024,a*.098,.103,5,orange)
        }
        for(const sign of [-1,1]){
          const at=sign*(a/2-.427)
          box(at,h-.378,b+.017,.437,.155,.02,coal,'bare','F')
          bands(at,h-.378,b+.029,.412,.124,3,amber,sign)
        }
        continue
      }

      for(let j=0;j<n;j++){
        const mid=(j+.5-n*.5)*gap
        const span=gap-.073,num=(index+j)%12+4
        const bandY=h-.341
        box(mid,.151,b+.009,span-.12,.112,.031,graphite,'bare','FT')
        box(mid,.155,b+.028,span*.59,.044,.013,voidColor,'bare','F')
        if(low){
          plate(mid,h*.517,b-.007,span,h-.479,.073,.051,color)
          const lift=h*.558
          plate(mid,lift,b+.02,span*.676,.253,.051,.032,graphite)
          box(mid,lift,b+.037,span*.492,.114,.051,voidColor,'bare','F')
          box(mid,lift+.044,b+.047,span*.452,.039,.036,metal,'bare','FD')
          for(const s of [-1,1])pin(mid+s*span*.299,lift,b+.024,.024)
          box(mid,h-.244,b+.009,span-.117,.044,.028,trim,'glow','FT')
          bands(mid,.352,b+.004,span*.4,.067,4,deep)
          continue
        }
        plate(mid,h*.5,b-.021,span,h-.532,.111,.037,color,graphite)
        box(mid,bandY,b+.009,span*.641,.084,.031,coal,'bare','FT')
        box(mid,bandY,b+.028,span*.55,.031,.013,trim,'glow','FT')
        for(const s of [-1,1]){
          const u=mid+s*(span*.5-.099)
          box(u,bandY,b-.008,.117,.104,.046,deep,'bare','FT')
          box(u,bandY,b+.018,.043,.077,.017,trim,'glow','F')
          pin(u,.424,b-.016,.031)
          pin(u,h-.569,b-.016,.031)
        }
        if(shell){
          const high=h-.968,c=h*.504
          const strip=span*.52
          for(const side of [-1,1]){
            const u=mid+side*span*.389
            plate(u,c,b+.005,span*.169,high,.096,.032,accent,silver)
            box(u,c-.08,b+.009,span*.054,high*.37,.017,metal,'bare','F')
            box(u,c-.11,b+.02,span*.019,high*.27,.008,coal,'bare','F')
            for(const sign of [-1,1])pin(u,c+sign*(high*.5-.19),b+.009,.023)
          }
          plate(mid,c,b+.01,strip,high,.125,.034,voidColor,metal)
          const core=strip*.243
          plate(mid,c+.044,b+.026,core+.044,high*.797,.062,.029,graphite)
          box(mid,c+.045,b+.048,core*.636,high*.732,.022,trim,'glow','F')
          for(const s of [-1,1])box(mid+s*core*.38,c+.045,b+.049,.014,high*.745,.025,metal,'bare','F')
          for(let k=0;k<6;k++){
            const y=c-high*.32+k*.087
            box(mid,y,b+.066,strip*.85,.039,.061,graphite,'bare','FTD')
            box(mid,y+.014,b+.096,strip*.836,.011,.012,silver,'bare','F')
          }
          box(mid,c+high*.353,b+.061,strip*.757,.131,.051,coal)
          bands(mid,c+high*.353,b+.092,strip*.609,.063,5,metal)
          label(mid,.357,b-.009,span*.37,.156,25)
        }else{
          const q=mid-span*.068,level=h*.558,lw=span*.708
          plate(q,level,b+.012,lw,h*.344,.111,.038,deep,metal)
          const numberSize=Math.min(lw*.82,h*.46)
          if(n>1&&j===1&&index%3===2){
            label(q,level+.018,b+.018,lw*.79,h*.193,22,trim)
          }else label(q,level+.011,b+.018,numberSize,h*.244,num)
          for(const sign of [-1,1]){
            box(q+sign*(lw/2-.12),level+h*.12,b+.018,.092,.034,.018,trim,'glow','F')
            pin(q+sign*(lw/2-.105),level-h*.106,b+.017,.026)
          }
          const edge=mid+span*.379
          plate(edge,level,b+.018,span*.124,h*.346,.044,.04,ivory)
          for(let i=0;i<5;i++)box(edge,level+h*.083-i*.061,b+.023,span*.076,.028,.016,graphite,'bare','F')
          box(edge,level-h*.082,b+.027,span*.073,.064,.023,teal,'bare','F')
          const foot=.539
          for(const sign of [-1,1]){
            const u=mid+sign*span*.281
            plate(u,foot,b+.016,.174,.299,.045,.032,graphite)
            box(u,foot+.033,b+.032,.097,.152,.048,metal)
            box(u,foot-.025,b+.057,.083,.056,.019,coal,'bare','F')
          }
          bands(mid,foot-.018,b-.009,span*.31,.088,5,graphite)
          box(mid,foot+.101,b-.013,span*.293,.082,.02,graphite,'bare','F')
          label(mid,foot+.101,b+.001,span*.255,.061,20,ivory)
        }
      }
    }
    for(const s of [-1,1]){
      base.box(s*(w/2-.222),h+.006,0,.078,.032,d-.349,metal,'bare','TRL')
      base.box(0,h+.004,s*(d/2-.204),w-.549,.023,.073,deep,'bare','TFB')
    }
    const beams=Math.min(8,Math.floor((d-.3)/.3))
    for(let i=0;i<beams;i++){
      const p=(i+.5-beams/2)*(d-.58)/beams
      base.box(0,h+.005,p,w-.667,.019,.036,metal,'bare','T')
    }
  }
  layout.blocks.forEach(panel)
  const tint=coating(maps.steel)
  const painted=bare.flush(group,tint,'Arena · structure')
  painted.receiveShadow=painted.castShadow=true
  const plating=deck.flush(group,coating(maps.aggregate,true),'Arena · deck')
  if(plating)plating.receiveShadow=plating.castShadow=true
  glow.flush(group,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}),'Arena · strip lights')
  const print=ink.flush(group,new T.MeshBasicMaterial({map:decals(),vertexColors:true,alphaTest:.19,alphaToCoverage:true,side:T.DoubleSide,toneMapped:false}),'Arena · stencils')
  print.renderOrder=3
  const detail=dust.flush(group,new T.MeshBasicMaterial({map:soft(),opacity:.73,transparent:true,depthWrite:false}),'Arena · contact')
  detail.renderOrder=2
}
function pad(letter,x,z){
  const material=new T.ShaderMaterial({
    uniforms:{
      atlas:{value:decals()},letter:{value:letter==='A'?0:1},
      linked:{value:0},clock:{value:0}
    },
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 plane;
      void main(){
        plane=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 plane;
      uniform float linked;
      uniform float clock;
      uniform float letter;
      uniform sampler2D atlas;
      float stroke(float d,float w,float px){
        return (1.-smoothstep(w,w+px,abs(d)))*min(1.,w*2./px);
      }
      void main(){
        float r=length(plane),a=atan(plane.y,plane.x+.000001);
        float px=max(.003,fwidth(r));
        float plate=stroke(r-2.49,.147,px)+stroke(r-.77,.065,px);
        float line=stroke(r-2.567,.027,px)+stroke(r-2.335,.013,px);
        float tick=smoothstep(.94,.987,cos(a*64.));
        float sector=smoothstep(.71,.78,cos(a*8.));
        float marker=stroke(r-2.442,.061,px)*max(sector,tick);
        float wheel=smoothstep(-.4,-.36,cos(4.*a-clock));
        float track=stroke(r-2.16,.054,px)*wheel;
        float inner=stroke(r-.761,.029,px);
        float scale=.926;
        vec2 p=plane*vec2(.5/scale,1./scale)+.5;
        float inBox=1.-step(.499,max(abs(p.x-.5),abs(p.y-.5)));
        vec2 uv=(clamp(p,.01,.99)+vec2(letter,3.))*vec2(.25,.125);
        float glyph=texture2D(atlas,uv).a*inBox;
        float light=clamp(line+marker+track+inner+glyph,0.,1.);
        float halo=.19*exp(-abs(r-2.39)*4.)+.13*exp(-abs(r-.76)*3.);
        float alpha=clamp(.86*plate+.89*light+halo,0.,.986);
        vec3 color=mix(vec3(1.,.686,.256),vec3(1.,.176,.041),linked);
        vec3 ink=mix(vec3(.019,.031,.047),color,clamp(light+halo*.56,0.,1.));
        if(alpha<.016)discard;
        gl_FragColor=vec4(ink,alpha);
        #include <colorspace_fragment>
      }`
  })
  const rig=new T.Mesh(new T.PlaneGeometry(5.96,5.96),material)
  rig.name='Uplink '+letter
  rig.rotation.x=-Math.PI/2
  rig.position.set(x,.06,z)
  rig.renderOrder=3
  return {rig,update(linked,now){
    material.uniforms.linked.value=linked?1:0
    material.uniforms.clock.value=now*(linked?3.62:.96)
  }}
}
export function field(layout){
  const group=new T.Group()
  const [x,y,z,angle,local]=layout.origin
  const scale=layout.scale??1
  group.position.copy(local?rotate(x,z,angle,y):v(x,y,z))
  group.rotation.y=angle
  group.scale.setScalar(scale)
  fieldBuild(layout,group)
  const pads=layout.goals.map(([x,z],i)=>pad('AB'[i],x,z))
  for(const p of pads)group.add(p.rig)
  return {group,angle,scale,update(game){
    for(let i=0;i<2;i++){
      const active=game.linked===i
      pads[i].rig.visible=game.mode==='relay'&&(game.linked<0||active)
      if(pads[i].rig.visible)pads[i].update(active,game.time)
    }
  }}
}
