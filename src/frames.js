import * as T from 'three'

const pi=Math.PI,rad=pi/180
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h))
const ease=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
const coat=(rgb,metal=.23,rough=.4,team=0,light=0)=>[...new T.Color(rgb).toArray(),team,light,metal,rough]
const rubber=coat(0x101820,.08,.82),joint=coat(0x212b36,.38,.48),graphite=coat(0x384751,.31,.39)
const titanium=coat(0x839199,.49,.31),alloy=coat(0xbac5c9,.48,.33),ceramic=coat(0xedece2,.13,.35)
const paint=coat(0xf3f4f5,.17,.36,1,.13),trim=coat(0x9ba7ac,.24,.36,1,.06)
const lens=coat(0xfbffff,.08,.2,1,1.23),led=coat(0xcaffff,.06,.25,.62,2.12)
const glass=coat(0x101c29,.26,.22),brass=coat(0xe7ab6c,.44,.31),white=coat(0xf4f7ef,.1,.32,0,.18)

function part(build){
  const p=[],n=[],rgb=[],surface=[],edge=[],travel=[],ids=[],solids=[]
  const scratch=new T.Vector3(),normal=new T.Vector3(),ab=new T.Vector3()
  function face(color,points,tint=1){
    const first=p.length/3
    normal.subVectors(points[1],points[0]).cross(scratch.subVectors(points[2],points[0])).normalize()
    if(normal.lengthSq()<.5)throw Error('Invalid frame surface')
    for(let i=0;i<points.length;i++){
      const v=points[i]
      p.push(v.x*.001,v.y*.001,v.z*.001)
      travel.push(0,0,0)
      n.push(normal.x,normal.y,normal.z)
      if(points.length===4){
        for(let k=0;k<4;k++){
          const a=points[k],b=points[(k+1)%4]
          ab.subVectors(b,a).normalize()
          edge.push(scratch.subVectors(v,a).cross(ab).length())
        }
      }else edge.push(100,100,100,100)
      rgb.push(color[0]*tint,color[1]*tint,color[2]*tint)
      surface.push(color[3],color[4],color[5],color[6])
      if(i>1)ids.push(first,first+i-1,first+i)
    }
  }
  function join(c,rings){
    const bounds=new T.Box3()
    for(const row of rings)for(const pt of row)bounds.expandByPoint(pt)
    const {x,y,z}=bounds.getSize(scratch)
    const radius=.32*Math.sqrt(x*y+x*z+y*z)
    const center=bounds.getCenter(new T.Vector3())
    const from=p.length
    face(c,rings[0],.78)
    for(let j=1;j<rings.length;j++){
      const a=rings[j-1],b=rings[j],count=a.length
      for(let i=0;i<count;i++){
        const k=(i+1)%count
        face(c,[a[i],b[i],b[k],a[k]],j===1&&rings.length>2?.85:1)
      }
    }
    face(c,rings.at(-1).reverse())
    if(radius>11)solids.push({center,radius,from,to:p.length})
  }
  function loft(c,x,z,layers,corner=.205){
    join(c,layers.map(([y,w,d,dz=0,dx=0])=>{
      const u=w/2,v=d/2,k=corner*Math.min(w,d)
      return [[k-u,-v],[u-k,-v],[u,k-v],[u,v-k],[u-k,v],[k-u,v],[-u,v-k],[-u,k-v]].map(
        ([a,b])=>new T.Vector3(x+a+dx,y,z+b+dz))
    }))
  }
  function shell(c,x,y,z,w,h,d,b=6){
    loft(c,x,z,[[y-h/2,w-2*b,d-2*b],[y-h/2+b,w,d],[y+h/2-b,w,d],[y+h/2,w-2*b,d-2*b]])
  }
  function box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const rot=new T.Euler(rx*rad,ry*rad,rz*rad,'YXZ'),center=new T.Vector3(x,y,z)
    join(c,[-1,1].map(s=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(
      ([u,v])=>new T.Vector3(u*w/2,s*h/2,v*d/2).applyEuler(rot).add(center))))
  }
  function pin(c,x,y,z,r,h,axis='x',count=10){
    const center=new T.Vector3(x,y,z)
    join(c,[-1,1].map(s=>Array.from({length:count},(_,i)=>{
      const a=(i+.5)*2*pi/count,u=r*Math.cos(a),v=r*Math.sin(a),t=s*h/2
      return (axis==='x'?new T.Vector3(t,-u,v):axis==='y'?new T.Vector3(u,t,v):new T.Vector3(u,-v,t)).add(center)
    })))
  }
  function slide(y,z,draw){
    const from=travel.length
    draw()
    for(let i=from;i<travel.length;i+=3){
      travel[i]=y
      travel[i+1]=z
      travel[i+2]=1
    }
  }
  build({box,loft,shell,pin,slide})
  for(let i=0;i<p.length;i+=3){
    let ambient=0
    for(const {center,radius,from,to} of solids){
      if(i>=from&&i<to)continue
      const dx=center.x-p[i]*1000,dy=center.y-p[i+1]*1000,dz=center.z-p[i+2]*1000
      const facing=dx*n[i]+dy*n[i+1]+dz*n[i+2]
      if(facing<=0)continue
      const d2=dx*dx+dy*dy+dz*dz
      if(d2>16*radius*radius)continue
      ambient+=facing/Math.sqrt(d2)*Math.min(.85,radius*radius/d2)
    }
    const strength=.43+.57/(1+ambient*1.24)
    for(let j=i;j<i+3;j++)rgb[j]*=strength
  }
  const geo=new T.BufferGeometry()
  for(const [key,values,size] of [['position',p,3],['normal',n,3],['color',rgb,3],['coating',surface,4],['margins',edge,4],['travel',travel,3]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(values,size))
  }
  geo.setIndex(ids)
  geo.computeBoundingSphere()
  return geo
}

function helmet({box,loft,shell,pin}){
  loft(joint,0,6,[[-168,195,205,-33],[-115,280,268,-7],[-41,321,313],[92,322,319],[163,259,262]])
  loft(graphite,0,29,[[-118,229,221],[-93,299,275],[85,328,297],[132,290,258]])
  loft(ceramic,0,2,[[63,353,369,-10],[115,365,357,-5],[189,265,292,14],[209,201,225,19],[213,179,195,25]],.245)
  loft(paint,0,0,[[89,80,385,-13],[124,84,370,-7],[198,69,282,14],[218,62,211,21]],.11)
  loft(rubber,0,-20,[[-62,303,309],[8,355,329,-4],[82,357,342,-6],[97,317,340,-4]],.248)
  loft(glass,0,-71,[[-71,166,217,-3],[-37,290,246,-1],[47,329,261],[70,317,259]],.31)
  loft(trim,0,-111,[[-47,197,170],[1,298,190],[58,299,184]],.31)
  loft(lens,0,-135,[[-25,187,143],[-7,249,152],[36,298,144],[45,291,138]],.305)
  box(led,0,12,-211,136,6,3)
  loft(graphite,0,-115,[[-165,124,120,18],[-137,159,137,4],[-83,162,139],[-65,94,126,-3]])
  for(let j=0;j<3;j++)box(rubber,0,-98-14*j,-185+j*1.3,92-7*j,7,5)
  for(const s of [-1,1]){
    loft(ceramic,s*116,-81,[[-134,39,134,2,-s*28],[-106,60,149,-3,-s*14],[-37,64,137,1,s*15],[-23,49,113,5,s*16]])
    box(titanium,119*s,-80,-162,14,57,9,0,0,-23*s)
    pin(rubber,166*s,2,22,86,32)
    pin(titanium,184*s,2,22,72,16)
    pin(joint,195*s,2,22,54,11)
    pin(paint,201*s,2,22,37,5)
    pin(graphite,205*s,2,22,17,6,'x',6)
    box(paint,79*s,102,154,37,26,16,0,s*12)
    box(joint,83*s,147,-153,50,11,16,34,0,0)
    box(titanium,87*s,17,165,19,77,9)
  }
  shell(rubber,0,15,169,130,77,30,5)
  for(const s of [-1,1]){
    box(titanium,s*145,108,59,28,19,47,0,s*9)
    for(let i=0;i<3;i++)box(rubber,s*152,54-i*22,99,24,10,58,0,s*27)
    box(graphite,91*s,144,-149,31,9,15,34,0,0)
  }
  box(lens,0,24,185,91,14,3)
  for(let i=-1;i<=1;i++)box(graphite,32*i,-5,186,24,12,6)
}

function chest({box,loft,shell,pin}){
  pin(rubber,0,207,0,80,117,'y',12)
  for(const y of [202,229])pin(titanium,0,y,0,85,10,'y',12)
  pin(graphite,0,195,0,117,39,'y',12)
  pin(titanium,0,210,0,115,10,'y',12)
  loft(joint,0,3,[[-199,240,177],[-85,288,212],[36,433,267],[147,420,246],[191,267,202]])
  for(let j=0;j<3;j++){
    const a=279+26*j,b=184+16*j
    shell(j?graphite:joint,0,-157+44*j,-7,a,38,b,6)
    box(titanium,0,-147+44*j,-b/2-9,58,5,7)
  }
  loft(graphite,0,0,[[-89,308,258,-9],[44,456,312,-8],[144,434,291],[186,303,250]])
  loft(ceramic,0,-88,[[-56,264,134,-10],[56,435,180,-6],[128,420,147,2],[165,276,112,8]])
  loft(paint,0,-136,[[-42,157,100,5],[11,283,136],[93,344,125],[118,302,101,6]],.29)
  loft(rubber,0,-191,[[17,48,30,-2],[82,104,32,3],[91,93,31,3]])
  box(led,0,64,-206,56,8,4)
  for(const s of [-1,1]){
    box(ceramic,155*s,144,-73,72,67,163,0,0,-s*13)
    box(graphite,167*s,168,-72,31,30,148,0,0,-s*13)
    box(titanium,154*s,79,-177,28,12,11,0,s*25)
    box(trim,178*s,11,-145,31,71,33,0,s*29,-s*13)
    box(joint,203*s,31,-45,21,110,86,0,0,-s*17)
    shell(joint,s*140,53,128,86,235,101,11)
    pin(titanium,140*s,65,156,31,175,'y')
    for(const y of [-13,89,135])pin(rubber,140*s,y,156,36,18,'y')
    box(lens,140*s,36,188,11,63,5)
  }
  shell(graphite,0,58,162,210,271,104,13)
  shell(paint,0,91,207,168,189,44,8)
  box(rubber,0,91,231,118,128,9)
  for(let j=0;j<5;j++)box(j===0?lens:titanium,0,138-j*23,237,94,7,8)
  box(titanium,0,-38,214,90,14,8)
}

function pelvis({box,shell,pin,loft}){
  pin(joint,0,107,0,111,128,'y',12)
  for(let j=0;j<2;j++)pin(titanium,0,124+j*27,0,118,10,'y',12)
  loft(graphite,0,0,[[-77,220,164],[-15,343,203],[86,342,212],[112,280,196]])
  shell(rubber,0,57,0,383,61,235,6)
  shell(titanium,0,49,-108,126,72,42,7)
  box(joint,0,49,-131,82,43,5)
  box(paint,0,49,-135,54,15,4)
  for(const s of [-1,1]){
    shell(graphite,s*189,35,-8,79,144,152,9)
    box(trim,s*225,71,-8,12,33,102)
    shell(joint,s*111,37,106,86,98,60)
    box(titanium,s*111,56,136,51,14,8)
    loft(ceramic,s*90,-70,[[-31,42,56,0,-s*16],[4,79,91],[31,72,92]])
  }
}

function upperArm({box,loft,shell,pin}){
  pin(rubber,0,0,0,76,141)
  pin(joint,0,-160,0,66,219,'y')
  loft(paint,0,-2,[[-109,174,182],[-60,218,223],[39,225,207],[53,210,198]],.255)
  loft(ceramic,0,-2,[[39,226,209],[61,206,198],[92,173,172],[107,147,143]],.26)
  for(const s of [-1,1]){
    box(joint,s*111,-4,-4,8,57,102)
    for(let i=0;i<3;i++)box(i===0?led:ceramic,s*116,-4,-32+i*26,3,32,12,18)
    box(graphite,65*s,-185,0,16,127,65)
    pin(titanium,s*73,-177,0,11,4,'x',6)
  }
  shell(graphite,0,-158,0,138,105,158,8)
  loft(ceramic,0,-49,[[-230,75,50],[-206,98,85],[-126,123,94],[-116,107,83]])
  pin(titanium,0,-241,0,59,35,'y')
  pin(joint,0,-286,0,54,72,'y')
}

function forearm({box,loft,shell,pin}){
  pin(rubber,0,0,0,65,136)
  for(const s of [-1,1]){
    pin(titanium,s*71,0,0,48,13)
    pin(graphite,s*79,0,0,34,6)
    pin(alloy,s*83,0,0,14,4,'x',6)
  }
  pin(joint,0,-157,0,54,246,'y')
  loft(graphite,0,0,[[-261,100,121],[-192,140,148],[-72,157,168],[-39,128,142]])
  loft(ceramic,0,-18,[[-239,108,89],[-135,154,151],[-70,163,151],[-52,148,136]])
  shell(paint,0,-122,-84,95,119,35,8)
  for(const s of [-1,1]){
    box(rubber,s*73,-126,4,15,88,51)
    box(titanium,s*81,-115,4,6,47,17)
  }
  pin(trim,0,-242,0,69,24,'y')
  pin(rubber,0,-278,0,53,37,'y')
  pin(alloy,0,-272,0,57,9,'y')
}

function thigh({box,loft,shell,pin}){
  pin(joint,0,-24,0,73,159)
  pin(titanium,0,-182,0,61,306,'y')
  shell(graphite,0,-185,7,153,240,153,10)
  loft(ceramic,0,-17,[[-322,112,109],[-268,147,158],[-97,177,183],[-71,167,157]])
  loft(graphite,0,-74,[[-268,70,62],[-160,111,87],[-105,114,80]])
  for(let i=0;i<3;i++)box(i===0?paint:rubber,0,-137-i*23,-116+i*1.6,69-i*6,10,6)
  for(const s of [-1,1]){
    box(titanium,s*72,-202,45,14,157,24)
    box(joint,s*83,-143,-7,13,48,95)
    pin(alloy,s*91,-143,-13,10,4,'x',6)
  }
  box(rubber,0,-183,84,90,162,11)
  for(let j=0;j<5;j++)box(j===4?trim:graphite,0,-124-j*25,92,69,12,9)
  pin(joint,0,-344,0,55,89,'y')
  pin(rubber,0,-325,0,68,33,'y')
}

function shank({box,loft,shell,pin}){
  pin(joint,0,0,0,77,143)
  for(const s of [-1,1]){
    pin(titanium,s*76,0,0,50,15)
    pin(rubber,s*87,0,0,37,7)
    pin(alloy,s*92,0,0,17,6,'x',6)
    pin(alloy,s*43,-249,32,16,195,'y',8)
  }
  pin(joint,0,-212,0,51,315,'y')
  loft(graphite,0,0,[[-321,113,131],[-123,153,172],[-63,129,153]])
  loft(ceramic,0,-29,[[-313,94,91],[-147,146,149],[-91,147,143]])
  loft(paint,0,-65,[[-266,37,49],[-127,95,92],[-98,84,83]])
  loft(rubber,0,-62,[[-100,100,99],[-4,152,136],[53,118,121]])
  loft(titanium,0,-96,[[-67,87,68],[4,140,85],[50,102,67]])
  box(paint,0,13,-138,72,12,5)
  shell(joint,0,-342,0,117,66,123,8)
  pin(alloy,0,-378,0,48,51,'y')
  for(const s of [-1,1]){
    pin(titanium,s*46,-198,71,13,179,'y',8)
    pin(joint,s*46,-188,71,18,82,'y',8)
    pin(trim,s*46,-154,71,19,11,'y',8)
  }
  shell(graphite,0,-167,77,68,140,42)
  box(paint,0,-128,98,51,19,7)
  for(let j=0;j<3;j++)box(rubber,0,-165-j*19,98,39,9,7)
}

function boot({box,loft,shell,pin}){
  pin(graphite,0,-2,0,50,128)
  loft(rubber,0,-44,[[-105,158,276],[-88,172,289],[-59,174,286],[-51,160,274]],.236)
  loft(joint,0,-37,[[-61,164,271],[-24,160,261,4],[27,141,162,25],[53,146,135,36]])
  loft(titanium,0,-112,[[-64,161,148],[-38,163,146],[-9,128,111,22]])
  shell(graphite,0,-8,-56,146,42,72,5)
  box(paint,0,-35,95,97,14,11)
  for(let i=0;i<4;i++)box(rubber,0,-87,-123+56*i,177,15,27)
}

const weapons={
  rifle:{muzzle:.86,grip:.251,support:.487},
  smg:{muzzle:.688,grip:.226,support:.445},
  marksman:{muzzle:1.06,grip:.27,support:.495},
  pistol:{muzzle:.572,grip:.352,support:.393}
}
function weapon(type,{box,shell,pin,slide}){
  const spec=weapons[type],length=spec.muzzle*1000,g=spec.grip*1000,f=spec.support*1000
  const pistol=type==='pistol',long=type==='marksman',compact=type==='smg'
  const front=pistol?length-51:compact?length-112:long?length-270:length-171
  const back=pistol?g-43:g-71
  const core=pistol?front:g+139
  const w=pistol?64:89
  if(!pistol){
    shell(rubber,0,-20,11,87,172,54,7)
    box(graphite,0,-20,-back/2,60,71,back)
    box(titanium,0,11,-back/2,71,28,back)
    box(trim,0,32,-72,76,21,139)
    box(joint,0,-68,-75,41,27,151,14)
    for(let i=0;i<4;i++)box(rubber,0,-19,-33-i*26,63,26,12)
  }
  shell(graphite,0,-9,-(back+core)/2,w,pistol?91:139,core-back,8)
  shell(joint,0,23,-(back+core)/2,w+8,pistol?60:69,core-back+9,8)
  shell(alloy,0,18,-(back+core)/2,w+12,39,core-back-4,5)
  for(const s of [-1,1]){
    box(glass,s*(w*.5+7),16,-g-43,4,19,83)
    box(lens,s*(w*.5+10),16,-g-18,3,7,23)
    pin(titanium,s*(w*.5+2),-25,-g-76,10,8,'x',8)
    pin(rubber,s*(w*.5+7),-25,-g-76,5,3,'x',6)
  }
  box(rubber,0,-115,-g+9,51,152,63,10)
  box(joint,0,-96,-g-50,24,12,72)
  box(joint,0,-72,-g-85,26,59,13)
  if(pistol){
    slide(0,0,()=>{
      box(graphite,0,-167,-g+13,46,78,56)
      box(paint,0,-203,-g+13,52,12,59)
    })
  }else{
    slide(0,0,()=>{
      box(rubber,0,-134,-g-118,54,161,80,-6)
      box(graphite,0,-129,-g-118,63,116,89,-6)
      box(trim,0,-209,-g-126,66,21,93,-6)
      for(let i=0;i<3;i++)box(joint,0,-122,-g-94-i*24,66,74,12,-6)
    })
    shell(joint,0,-4,-(core+front)/2,79,106,front-core+11,7)
    shell(graphite,0,10,-(core+front)/2,86,69,front-core-15,7)
    for(let i=0;i<(compact?5:long?12:9);i++)box(rubber,0,13,-front+27+i*26,89,24,15,17)
    box(trim,0,-34,-front+44,84,15,78)
    box(rubber,0,-63,-f,55,31,137)
    pin(titanium,0,0,-(front+length)*.5,19,length-front,'z')
    pin(joint,0,0,-front-28,33,54,'z')
    pin(paint,0,0,-front-48,34,12,'z')
    if(long)pin(graphite,0,0,-length+121,29,91,'z')
  }
  pin(joint,0,0,-length+35,pistol?29:35,68,'z',12)
  pin(titanium,0,0,-length+4,pistol?31:37,11,'z',12)
  pin(rubber,0,0,-length-2,24,4,'z',12)
  pin(brass,0,0,-length-5,15,3,'z',12)
  pin(joint,0,0,-length-7,10,3,'z',10)
  if(!pistol)for(let i=0;i<3;i++)box(rubber,0,0,-length+21+13*i,69,19,7)
  const sightZ=-g-47
  box(rubber,0,59,sightZ,54,17,113)
  if(long){
    pin(rubber,0,104,sightZ,36,254,'z',12)
    for(const s of [-1,1]){
      pin(titanium,0,104,sightZ+111*s,45,31,'z',12)
      pin(glass,0,104,sightZ+129*s,40,8,'z',12)
      pin(trim,0,104,sightZ+134*s,27,4,'z',12)
      box(graphite,0,85,sightZ+53*s,77,60,18)
    }
    pin(joint,0,141,sightZ,22,27,'y')
    pin(titanium,0,104,sightZ,17,94)
  }else{
    const top=pistol?104:124
    for(const s of [-1,1])box(joint,s*29,(top+62)/2,sightZ,11,top-62,47)
    box(graphite,0,top,sightZ,67,12,47)
    box(lens,0,top-14,sightZ-20,9,10,5)
    box(paint,0,71,sightZ+16,36,8,13)
  }
  if(!pistol){
    const rail=(front+core)/2
    box(joint,0,54,-rail,52,17,front-core-6)
    for(let i=0;i<6;i++)box(graphite,0,66,-rail-65+i*20,58,8,12)
    box(titanium,0,75,-front+29,22,52,12)
  }
  shell(joint,38,-120,-g+5,76,110,100,11)
  box(titanium,78,-118,-g+5,9,65,53)
  for(let i=0;i<3;i++)box(graphite,7,-154+i*24,-g-34,63,21,42,0,14)
  box(rubber,31,-73,-g-34,28,25,83,6)
  slide(-.069,spec.support-spec.grip-(pistol?-.013:.118),()=>{
    shell(graphite,-44,pistol?-124:-69,-f,77,pistol?109:86,103,11)
    box(titanium,-81,pistol?-124:-69,-f,9,53,60)
    for(let i=0;i<4;i++)box(joint,2,pistol?-152:-91,-f-34+i*23,75,37,20)
    box(paint,-55,pistol?-115:-58,-f+50,32,33,12)
  })
}

function armor(){
  const material=new T.MeshStandardMaterial({vertexColors:true})
  const tint=color=>'vec3('+new T.Color(color).toArray().map(n=>n.toFixed(7)).join(',')+')'
  material.onBeforeCompile=shader=>{
    const common='varying vec4 finish, panel; varying vec2 effect; varying vec3 localMm, squad;\n'
    shader.vertexShader=common+'attribute vec4 coating, margins, pulse; attribute vec3 travel;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float grab=smoothstep(.04,.26,pulse.w)*(1.-smoothstep(.79,.98,pulse.w));
      float slide=smoothstep(.28,.45,pulse.w)*(1.-smoothstep(.52,.75,pulse.w));
      transformed.yz+=travel.xy*grab+vec2(-.136,.014)*travel.z*slide;`)
      .replace('#include <color_vertex>',`
      #include <color_vertex>
      squad=mix(${tint(0x4fead0)},${tint(0xff7542)},pulse.x);
      vColor.rgb*=mix(vec3(1.),squad,coating.x);
      finish=coating;
      panel=margins;
      localMm=position*1000.;
      effect=pulse.yz;`)
    shader.fragmentShader=common+shader.fragmentShader.replace('#include <tonemapping_fragment>',`
      #include <tonemapping_fragment>
      float value=max(max(gl_FragColor.r,gl_FragColor.g),gl_FragColor.b);
      vec3 pigment=vColor.rgb/max(.001,max(vColor.r,max(vColor.g,vColor.b)));
      float chroma=finish.x*mix(.68,.48,step(.5,finish.y))*(1.-.16*effect.x);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,pigment*value,chroma);`)
      .replace('#include <color_fragment>', `
      #include <color_fragment>
      if(effect.y>0.){
        float pattern=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(pattern<effect.y)discard;
      }
      float gap=min(min(panel.x,panel.y),min(panel.z,panel.w));
      float pixel=max(.06,length(fwidth(localMm))*.58);
      vec3 dots=fract(floor(localMm*1.12)*vec3(.1069,.1137,.0933));
      dots+=dot(dots,dots.yzx+46.43);
      float grain=(fract((dots.x+dots.y)*dots.z)-.5)*(1.-smoothstep(.36,1.81,pixel));
      float edge=(1.-smoothstep(.0,.82+pixel,gap))*min(1.,1.1/pixel);
      float wear=(.02+finish.z*.12)*edge;
      diffuseColor.rgb=diffuseColor.rgb*(1.+grain*.112)+wear;
      totalEmissiveRadiance+=diffuseColor.rgb*(finish.y+effect.x*.18);`)
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=finish.z;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(finish.w+grain*.09-.075*edge,.11,.93);')
      .replace('#include <emissivemap_fragment>',`
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        totalEmissiveRadiance+=(.027+.056*finish.z)*rim*vec3(.75,.89,1.);
        vec3 signal=mix(squad,vec3(1.,.95,.89),.145);
        totalEmissiveRadiance+=signal*effect.x*(.042+.209*edge+.51*rim);`)
  }
  return material
}

function glow(){
  const geo=new T.BufferGeometry()
  const p=[],uv=[],indices=[]
  for(let i=0;i<3;i++){
    const first=i*4
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      const u=b-.5,v=-a
      if(i===0)p.push(a-.5,u,1)
      else if(i===1)p.push(u*.44,0,v)
      else p.push(0,u*.44,v)
      uv.push(a,b)
    }
    indices.push(first,first+1,first+2,first,first+2,first+3)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,forceSinglePass:true,
    vertexShader:`
      attribute vec4 pulse;
      varying vec3 uvw;
      varying float power;
      void main(){
        power=pulse.x;
        bool halo=position.z>.5;
        uvw=vec3(uv,halo?1.:0.);
        vec4 p=halo?modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.):modelViewMatrix*instanceMatrix*vec4(position,1.);
        if(halo)p.xy+=position.xy*length(instanceMatrix[0].xyz)*1.23;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 uvw;
      varying float power;
      void main(){
        vec2 q=abs(uvw.xy*2.-1.);
        float l=length(q);
        float a=uvw.z>.5?max(0.,1.-l):max(0.,1.-length(vec2(uvw.x,q.y)));
        float streak=uvw.z>.5?exp(-min(q.x,q.y)*55.)*a:exp(-q.y*14.)*a;
        float heat=power*(pow(a,3.)*1.72+streak*.69);
        gl_FragColor=vec4(mix(vec3(1.,.38,.072),vec3(1.,.96,.75),clamp(heat,0.,1.)),heat);
        #include <colorspace_fragment>
      }`
  })
  return [geo,material]
}

function contact(){
  return [new T.PlaneGeometry(1,1).rotateX(-pi/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      attribute vec4 pulse;
      varying vec2 delta;
      varying float strength;
      void main(){
        strength=pulse.x;
        delta=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 delta;
      varying float strength;
      void main(){
        float a=max(0.,1.-dot(delta,delta));
        gl_FragColor=vec4(.007,.012,.021,a*a*strength);
        #include <colorspace_fragment>
      }`
  })]
}

export function createFrames(count){
  const group=new T.Group(),material=armor()
  group.name='Bayfront Strike / Frames'
  const batches=[]
  function batch(name,geometry,mat=material,multiple=1){
    const capacity=Math.max(1,count*multiple)
    const pulse=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    geometry.setAttribute('pulse',pulse.setUsage(T.DynamicDrawUsage))
    const mesh=new T.InstancedMesh(geometry,mat,capacity)
    mesh.name=name
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.receiveShadow=mat===material
    mesh.count=0
    mesh.visible=false
    batches.push(mesh)
    group.add(mesh)
    return mesh
  }
  const head=batch('Helmet',part(helmet))
  const torso=batch('Chest',part(chest))
  const hips=batch('Pelvis',part(pelvis))
  const upper=batch('Upper arms',part(upperArm),material,2)
  const lower=batch('Forearms',part(forearm),material,2)
  const thighs=batch('Thighs',part(thigh),material,2)
  const shins=batch('Shins',part(shank),material,2)
  const boots=batch('Boots',part(boot),material,2)
  const guns={}
  for(const name of Object.keys(weapons))guns[name]=batch(name,part(b=>weapon(name,b)))
  const flare=batch('Muzzle flash',...glow())
  const shade=batch('Contact',...contact(),3)
  flare.renderOrder=4
  shade.renderOrder=-1

  const root=new T.Matrix4(),world=new T.Matrix4(),local=new T.Matrix4(),gun=new T.Matrix4()
  const waist=new T.Matrix4(),spine=new T.Matrix4(),angle=new T.Euler(0,0,0,'YXZ')
  const start=new T.Vector3(),end=new T.Vector3(),center=new T.Vector3(),scale=new T.Vector3()
  const axis=new T.Vector3(),pole=new T.Vector3(),middle=new T.Vector3()
  const x=new T.Vector3(),y=new T.Vector3(),z=new T.Vector3()
  const gait=Float64Array.from({length:count},(_,i)=>(i*.382)%1)
  const motion=new Float32Array(count),heading=new Float32Array(count)
  const tips=Array.from({length:count},()=>new T.Vector3())
  const active=new Uint8Array(count)
  function muzzle(index,out=new T.Vector3()){
    return active[index]?out.copy(tips[index]):null
  }
  let team,flash,dissolve,reload

  function put(mesh,m,signal=team){
    const i=mesh.count++
    mesh.setMatrixAt(i,world.multiplyMatrices(root,m))
    mesh.geometry.attributes.pulse.setXYZW(i,signal,flash,dissolve,reload)
  }
  function place(m,point,pitch,yaw,roll){
    angle.set(pitch,yaw,roll)
    return m.makeRotationFromEuler(angle).setPosition(point)
  }
  function segment(mesh,a,b,length,ca,sa){
    y.subVectors(a,b)
    const extent=y.length()
    y.multiplyScalar(1/extent)
    z.set(ca,0,-sa).cross(y)
    if(z.lengthSq()<.001)z.set(0,0,1).cross(y)
    z.normalize()
    x.crossVectors(y,z)
    y.multiplyScalar(extent/length)
    put(mesh,local.makeBasis(x,y,z).setPosition(a))
  }
  function jointPair(first,last,a,b,l1,l2,px,py,pz,ca=1,sa=0){
    axis.subVectors(b,a)
    const dist=axis.length()
    axis.multiplyScalar(1/dist)
    const along=(dist*dist+l1*l1-l2*l2)/(2*dist)
    const height=Math.sqrt(Math.max(0,l1*l1-along*along))
    pole.set(px,py,pz)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    middle.copy(a).addScaledVector(axis,along).addScaledVector(pole,height)
    segment(first,a,middle,l1,ca,sa)
    segment(last,middle,b,l2,ca,sa)
  }
  function shadow(u,v,w,d,strength){
    local.makeScale(w,1,d).setPosition(u,.013,v)
    put(shade,local,strength*(1-dissolve))
  }
  function update(actors,time=0,dt=0){
    active.fill(0)
    for(const mesh of batches)mesh.count=0
    for(let i=0;i<count;i++){
      const actor=actors[i]
      if(!actor)continue
      const death=actor.alive?0:actor.death??10
      if(death>1.23){
        motion[i]=heading[i]=0
        continue
      }
      team=actor.team
      reload=clamp(actor.reload??0)
      const hit=1-ease(.015,.186,actor.hit??10),fire=actor.fire??10
      const recoil=(1-ease(.008,.15,fire))*(actor.alive?1:0)
      flash=hit*.96
      dissolve=ease(.83,1.23,death)
      const dip=ease(.02,.47,death),fall=ease(.13,.67,death),rest=ease(.33,.69,death)
      const standing=1-fall
      const speed=clamp(actor.speed??0,0,9),yaw=actor.yaw,pitch=clamp(actor.pitch??0,-1,1)
      const running=ease(2.5,6.3,speed)
      const frequency=1.03+.218*speed
      const step=clamp(dt,0,.1)
      motion[i]+=(ease(.03,1.3,speed)-motion[i])*(1-Math.exp(-18*step))
      const walk=motion[i]*(1-dip)
      const vx=actor.moveX??0,vz=actor.moveZ??0,len=Math.hypot(vx,vz)
      const forward=len>.01?(Math.sin(yaw)*vx+Math.cos(yaw)*vz)/len:-1
      const lateral=len>.01?(Math.cos(yaw)*vx-Math.sin(yaw)*vz)/len:0
      const dir=Math.atan2(-lateral,-forward)
      const turn=Math.abs(dir)>pi*.5+.18*Math.sign(heading[i]*dir)?dir-Math.sign(dir)*pi:dir
      heading[i]+=(clamp(turn,-1.19,1.19)*walk-heading[i])*(1-Math.exp(-14*step))
      const facing=heading[i]*standing,ca=Math.cos(facing),sa=Math.sin(facing)
      gait[i]=(gait[i]+frequency*step*walk)%1
      const wave=Math.cos(2*pi*gait[i]),bounce=Math.sin(4*pi*gait[i])
      const breath=Math.sin(time*2.9+i*2.153)*(1-walk)*standing
      const side=(i%2?1:-1)
      const sway=wave*walk*.03+side*.066*fall
      const crouch=clamp(actor.crouch??0)
      const crouching=crouch*(1-dip)
      const h=.852+breath*.004-(.031+.048*running+.017*bounce)*walk-.014*hit*standing-.399*dip-.199*rest-crouch*(.598-.399*dip-.199*rest)
      const roll=(.03*wave*walk-.105*lateral*walk+.062*hit*side)*standing
      const high=ease(.08,.92,pitch)*standing
      const twist=(-.235+.113*wave*walk+.051*recoil-.089*hit*side-.135*high)*standing
      const lean=(-.057-.076*walk+pitch*.096+.121*hit-.205*(dip-rest))*standing+1.582*fall
      root.makeRotationY(yaw).setPosition(actor.position)
      center.set(sway,h,.07*fall+.087*crouching)
      place(waist,center,fall*.72,facing+.097*wave*walk,.015*wave*walk)
      put(hips,waist)
      place(spine,center,lean,twist,roll)
      center.set(0,.343+.026*walk,0).applyMatrix4(spine)
      put(torso,place(local,center,lean,twist,roll))
      center.set(0,.762+.04*walk,-.008+.061*walk+(.012*pitch+.051*Math.max(0,-pitch))*standing).applyMatrix4(spine)
      put(head,place(local,center,clamp(pitch*.81-.013+hit*.19,-.52,.58)*standing+fall*1.51,
        .019*breath-.045*walk*wave+side*.22*fall,roll*.42))
      if(actor.grounded!==false)shadow(sway,.19*fall,1.09+.23*fall,.89+1.21*fall,.35)

      const type=actor.weapon??'rifle',spec=weapons[type]??weapons.rifle
      const pistol=type==='pistol'
      const draw=1-ease(0,1,actor.draw??1)
      const service=ease(0,.29,reload)*(1-ease(.75,1,reload))
      const grab=ease(.04,.26,reload)*(1-ease(.79,.98,reload))
      const slide=ease(.28,.45,reload)*(1-ease(.52,.75,reload))
      const ads=clamp(actor.ads??0)*standing*(1-high)*(1-draw)*(1-service)
      const aim=(pitch*(1-.78*service)+.073*recoil+.009*breath-.049*walk*(1-ads)-.61*draw-.125*service)*standing+.17*fall
      center.set((pistol?.072:.155)+.063*high+.12*fall-.006*ads,.474+.003*breath-.032*high+.069*ads+.026*walk,
        -.118+.019*recoil-.066*fall-.026*high-.044*ads-(pistol?.054*high:0)).applyMatrix4(spine)
      const gunTilt=Math.max(aim,-Math.asin(clamp((center.y-.063)/(spec.muzzle+.01))))
      place(gun,center,gunTilt,-.017*wave*walk+.49*fall+.127*service,roll-.123*walk-.362*fall-.58*service)
      put(guns[type]??guns.rifle,gun)
      if(actor.alive){
        center.set(0,0,-spec.muzzle-.01).applyMatrix4(gun)
        tips[i].copy(center).applyMatrix4(root)
        active[i]=1
      }
      if(actor.alive&&fire<.082){
        const strength=1-ease(.012,.082,fire)
        const size=(pistol?.22:type==='marksman'?.44:.316)*(.56+.44*strength)
        put(flare,local.copy(gun).setPosition(center).scale(scale.setScalar(size)),strength)
      }
      for(let s=-1;s<=1;s+=2){
        start.set(s*.249,.471+.026*high+.026*walk,s===1?0:-.027-.042*high-.047*ads).applyMatrix4(spine)
        if(s===1)end.set(.068,-.119,-spec.grip+.023)
        else end.set(-.074,(pistol?-.12:-.073)-.069*grab-.136*slide,
          -spec.support+.017+(spec.support-spec.grip-(pistol?-.013:.118))*grab+.014*slide)
        end.applyMatrix4(gun)
        jointPair(upper,lower,start,end,.314,.301,s*.88,-1+1.15*fall,.39)

        const phase=(gait[i]+(s===1?.5:0))%1
        const stance=.563-.195*running
        const pass=clamp((phase-stance)/(1-stance))
        const lift=Math.sin(pass*pi)*walk
        const stride=Math.min(.43,.5*speed*stance/frequency)*walk*(1-.64*crouching)
        const drift=stride*(phase<stance?1-2*phase/stance:2*ease(0,1,pass)-1)
        const toe=(-.405+.681*pass)*lift+.118*fall
        const across=drift*(lateral*ca-forward*sa)
        const along=drift*(lateral*sa+forward*ca)+s*.092*(1-walk*.88)-.524*fall-(s<0?.288:.011)*crouching
        const spread=.154+.038*Math.abs(lateral)*walk+.059*fall+.031*crouching
        const offset=s*Math.max(.126,spread+s*across)
        const u=offset*ca+along*sa,v=along*ca-offset*sa
        const footHeight=.105+lift*(.121+.095*running)+.011*fall
        start.set(s*.116,0,0).applyMatrix4(waist)
        end.set(u,footHeight,v)
        const out=s*(.21+.28*fall)
        jointPair(thighs,shins,start,end,.416,.41,out*ca-standing*sa,1.18*fall,-out*sa-standing*ca,ca,sa)
        put(boots,place(local,end,toe,facing-s*.139,0))
        if(actor.grounded!==false)shadow(u,v-.045,.447,.583,.49-.36*lift)
      }
    }
    for(const mesh of batches){
      mesh.visible=mesh.count>0
      if(mesh.visible){
        mesh.instanceMatrix.needsUpdate=true
        mesh.geometry.attributes.pulse.needsUpdate=true
      }
    }
  }
  function warm(fn){
    const shown=group.visible
    const pending=batches.filter(m=>m.count===0)
    group.visible=true
    for(const m of pending){
      m.count=1
      m.visible=true
      m.setMatrixAt(0,local.makeTranslation(0,-100000,0))
      m.instanceMatrix.needsUpdate=true
    }
    try{return fn()}finally{
      for(const m of pending){
        m.count=0
        m.visible=false
      }
      group.visible=shown
    }
  }
  return {group,update,warm,muzzle}
}
