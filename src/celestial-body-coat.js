import {swatch,tint,spline,tau,ease,mix,sat,peach,leather,black,metal,gild,lightGold,chain} from './celestial-body-mesh.js'

const torso='chest'
const ivory=swatch(0xfffbf9,2,1,.04)
const blouse=swatch(0xffffff,6,1,.07)
const navy=swatch(0x333043,3,.14,.08)
const edge=swatch(0x806567)
const vest=swatch(0x39303a,3,.16,.08)
const jacket=swatch(0xe3dafa,2,1,.052)
const tape=swatch(0xf7ebff,4,.27,.07)
const rib=swatch(0x31234d,3,.21,.05)
const blueTab=swatch(0x352f40,3,.2,.08)
const cream=swatch(0xffe2bd,2,.4,.11)
const scarf=swatch(0xffeafa,5,1,.045)
const split=(u,v,p)=>['hips',torso,ease(955,1170,p[1])]

function pin(mesh,m,link,p,r=7){
  const [x,y,z]=p
  const s=z<0?-1:1
  mesh.oval(0x523930,link,x,y,z,r*1.12,r*1.12,r*.49,10,5)
  mesh.oval(m,link,x,y,z+s*2,r,r,r*.52,10,6)
  mesh.oval(lightGold,link,x-r*.2,y+r*.3,z+s*r*.76,r*.29,r*.21,r*.13,6,4)
}
function clasp({tube},link,x,y,z,w,h,r=2.3,m=gild){
  tube(m,link,[[x-w,y+h,z],[x+w,y+h,z],[x+w,y-h,z],[x-w,y-h,z],[x-w,y+h,z]],r,{m:4,n:6})
  tube(m,link,[[x-w,y,z-.8],[x+2,y,z-2.2]],r*.76,{m:1,n:5})
}
function hem({grid},sw,link,point,from,to,width,amount,m=20){
  return grid(sw,link,2,m,(u,v)=>{
    const a=mix(from[0],to[0],v)+(u-.5)*width
    const b=mix(from[1],to[1],v)
    const p=point(a,b)
    return [p[0]*(1+amount),p[1],p[2]*(1+amount)]
  })
}

function silhouette(mesh,style,rows,options={}){
  return mesh.loft(style,split,rows,40,{
    detail:3,
    shape:([x,y,z],a,v,row)=>{
      const c=Math.max(0,Math.cos(a))
      const chest=ease(1389,1290,y)*ease(1167,1242,y)
      const curve=(Math.pow(c,.72)-c)*row[2]
      const pleat=1.1*Math.sin(a*15+.8*v)*Math.sin(v*tau)
      const rise=chest*c*(4.2*Math.exp(-((Math.abs(x)-59)**2)/1250)-5*Math.exp(-x*x/520))
      return [x+pleat*Math.sin(a),y,z-curve-rise-pleat*c]
    },...options
  })
}

function foundation(mesh,id){
  const {loft}=mesh
  loft(peach,(u,v,p)=>[torso,'head',ease(1456,1520,p[1])],[
    [1550,44,49,11],[1487,45,50,6],[1441,48,54,0],[1398,68,60,3]
  ],20,{detail:2,shade:(u,v)=>.72+.24*v})
  if(id==='Gemini'){
    loft(peach,split,[[1201,114,83,0],[1136,106,77,-3],[1094,103,78,-4],[1042,116,88,-2],[986,146,106,5],[951,152,107,6]],26,{detail:3,shade:(u,v)=>.89+.11*Math.sin(Math.PI*v)})
    mesh.tube(0xca8067,split,[[0,1059,-88,.3],[0,1054,-89,1.9],[1,1050,-89,.25]],1,{m:4,n:5})
  }
  return silhouette(mesh,id==='Gemini'?black:vest,[
    [1430,53,59,2],[1403,122,75,1],[1383,164,80,1],[1343,155,98,-9],
    [1297,153,119,-20],[1257,151,123,-21],[1217,139,109,-14],
    [1170,120,87,-7],[1132,111,80,-5],[1109,108,80,-4],
    ...id==='Gemini'?[]:[[1058,116,89,1],[1011,142,109,2],[964,161,121,3]]
  ],{cap:true})
}

function uniform(mesh){
  const {loft,tube,patch,seam,grid}=mesh
  const shell=silhouette(mesh,ivory,[
    [1435,71,76,0],[1406,134,88,-1],[1384,173,94,-2],[1340,167,110,-11],
    [1296,163,130,-21],[1254,161,135,-21],[1210,147,119,-15],
    [1166,130,99,-7],[1129,124,92,-4],[1114,121,90,-3],[1094,118,88,-1],[1082,117,86,1]
  ])
  for(const s of [-1,1]){
    const u=.5+s*.099
    const piping=hem(mesh,navy,split,shell,[u,.029],[u+s*.023,1],.016,.016)
    seam(black,split,piping,[1,0],[1,1],1.1)
    seam(edge,split,shell,[.5+s*.179,.075],[.5+s*.153,.98],1.05,22)
    seam(cream,split,shell,[.5+s*.175,.094],[.5+s*.15,.98],1.2,22)
    const strap=patch(leather,torso,[
      [[s*88,1432,1],[s*94,1414,-56]],
      [[s*138,1413,9],[s*148,1404,-53]],
      [[s*177,1399,18],[s*180,1391,-42]]
    ],{m:6})
    seam(cream,torso,strap,[.12,0],[.12,1],2.1)
    pin(mesh,gild,torso,[s*115,1422,-35],7)
    const tab=grid(cream,torso,17,3,(u,v)=>{
      const p=shell(.5+s*(.014+.163*u),.232+.047*v+.008*u)
      return [p[0]*1.038,p[1],p[2]*1.042]
    })
    seam(navy,torso,tab,[0,1],[1,1],1.98,17)
    seam(edge,torso,tab,[0,0],[1,0],.86,17)
    const keeper=grid(blueTab,torso,3,2,(u,v)=>{
      const p=tab(.53+u*.089,v)
      return [p[0]*1.026,p[1],p[2]*1.027]
    })
    pin(mesh,gild,torso,keeper(.5,.5),4.4)
    seam(edge,torso,shell,[.5+s*.043,.32],[.5+s*.052,.945],.95,21)
  }
  hem(mesh,navy,split,shell,[.5,0],[.5,.32],.015,.036)
  const yoke=grid(tint(ivory,.95),torso,32,4,(u,v)=>{
    const p=shell(1+(u-.5)*.38,.20+.042*v+.038*Math.sin(u*Math.PI))
    return [p[0]*1.026,p[1],p[2]*1.026]
  })
  seam(navy,torso,yoke,[0,1],[1,1],2.1,30)
  seam(cream,torso,yoke,[0,.16],[1,.16],1.46,30)
  for(const u of [.236,.764])pin(mesh,gild,torso,yoke(u,.53),4.8)
  const belt=loft(leather,split,[[1133,126,95,-4],[1128,136,101,-4],[1084,137,103,-3],[1080,130,100,-3]],36)
  seam(0xb9957a,split,belt,[0,.45],[1,.45],1.3,36)
  for(const s of [-1,1]){
    clasp(mesh,split,s*39,1107,-106,16,21,3.4)
    pin(mesh,gild,split,belt(.5+s*.128,.5),6)
    const p=belt(.5+s*.207,.5)
    tube(navy,split,[[p[0],1137,p[2]],[p[0]+s*3,1078,p[2]]],8,{n:6,m:2,flat:1.3})
  }
  pin(mesh,gild,split,[0,1109,-108],8)
  loft(navy,torso,[[1478,62,71],[1441,67,79],[1424,73,79],[1413,82,79],[1397,92,77]],26,{cap:true})
  loft(leather,torso,[[1475,71,76],[1459,75,79],[1444,74,80],[1421,73,82]],29,{span:[.24,tau-.24]})
  const collar=loft(ivory,torso,[[1484,98,103,4],[1476,99,105,4],[1454,90,96,4],[1422,75,83,4],[1406,87,89,3]],30,{
    span:[.28,tau-.28],detail:2,shape:(p,a,v)=>[p[0],p[1]-11*Math.cos(a)*(1-v),p[2]]
  })
  seam(navy,torso,collar,[0,0],[1,0],3.6,32)
  for(const u of [0,1]){
    seam(navy,torso,collar,[u,0],[u,1],3.4,8)
    pin(mesh,gild,torso,collar(mix(.034,.966,u),.31),7)
  }
  const plate=grid(leather,torso,12,6,(u,v)=>{
    const p=shell(.455+.09*u,.214+v*.086)
    return [p[0],p[1],p[2]-11]
  })
  for(const u of [.16,.84]){
    seam(gild,torso,plate,[u,.143],[u,.864],2.68,6)
    seam(gild,torso,plate,[.16,u],[.84,u],2.68,9)
  }
  const loop=hem(mesh,navy,torso,shell,[.5,.208],[.5,.358],.021,.113,11)
  pin(mesh,gild,torso,loop(.5,.51),4.59)
  pin(mesh,gild,torso,loop(.5,.87),3.6)
  tube(gild,torso,[[0,1463,-80,2],[4,1455,-83,3],[9,1439,-87,2]],1,{n:5,m:4})
  for(const s of [-1,1]){
    const panel=loft(ivory,split,[[1099,127,95,-3],[1014,170,126,4],[974,190,138,4],[918,210,157,15],[889,221,168,22]],30,{
      span:[0,1],detail:2,shape:(p,a,v,row,u)=>{
        const b=s*(mix(.019+.37*v,Math.PI-.035,u))
        const back=Math.max(0,-Math.cos(b)),wave=7*Math.sin(8*b+v)*v*v
        return [(row[1]+wave)*Math.sin(b),p[1]+back*v*51-15*Math.sin(4*b)*v*v,(row[3]??0)-(row[2]+wave)*Math.cos(b)]
      }
    })
    seam(navy,split,panel,[0,0],[0,1],2.8,12)
    seam(navy,split,panel,[0,1],[1,1],2.2,26)
    seam(edge,split,panel,[0,.88],[1,.88],1.12,26)
    seam(navy,split,panel,[.254,0],[.208,1],5.1,10)
    pin(mesh,gild,'hips',panel(.075,.87),5.8)
    const pocket=grid(tint(ivory,.91),split,14,4,(u,v)=>{
      const [x,y,z]=panel(.269+.22*u,.32+.15*v+.033*u)
      const rise=1.024+.02*v
      return [x*rise,y-3*v*Math.sin(Math.PI*u),z*rise]
    })
    for(const u of [0,1])seam(edge,split,pocket,[u,0],[u,1],1.57,6)
    seam(edge,split,pocket,[0,1],[1,1],2.6,15)
    seam(cream,split,pocket,[0,.87],[1,.87],1.43,15)
    const [x,y,z]=pocket(.31,.46)
    mesh.oval(gild,split,x+s*2,y,z,4.3,7,7,10,6)
    mesh.oval(lightGold,split,x+s*6,y+2,z-3,1.7,2,2,6,4)
  }
}

function formal(mesh,under){
  const {tube,patch,loft,seam,grid}=mesh
  const shirt=grid(blouse,torso,20,16,(u,v)=>{
    const a=(u-.5)*(.276*(1-v**1.76)+.004)
    const p=under(.5+a,.015+v*.546)
    return [p[0],p[1],p[2]-3.3]
  })
  seam(0xccaaaa,torso,shirt,[.5,.03],[.5,.97],1.1,15)
  for(let k=0;k<4;k++)pin(mesh,gild,torso,shirt(.5,.28+.165*k),3.9)
  for(const u of [0,1])seam(black,torso,shirt,[u,0],[u,1],2.4,14)
  for(const v of [.595,.685,.77,.85,.931])pin(mesh,gild,split,under(.5,v),7.7)
  for(const s of [-1,1]){
    const waist=patch(vest,split,[
      [[s*1,1011,-112],[s*108,1009,-90]],
      [[s*1,968,-120],[s*123,965,-92]],
      [[s*47,915,-122],[s*110,937,-95]]
    ],{m:7})
    seam(gild,split,waist,[0,.55],[0,1],2.3,7)
    seam(gild,split,waist,[0,1],[1,1],2.2,7)
  }
  const shell=silhouette(mesh,ivory,[
    [1438,70,76,3],[1414,126,86,1],[1397,171,94,-2],[1353,167,104,-9],
    [1301,164,130,-17],[1256,161,136,-20],[1218,148,117,-12],
    [1163,134,104,-6],[1110,125,96,0],[1063,131,99,1],[1009,152,111,4],[954,180,130,9]
  ],{span:[.82,tau-.82]})
  for(const s of [-1,1]){
    const edgeU=s>0?0:1
    const lapel=grid(tint(ivory,1.08),split,9,22,(u,v)=>{
      const outer=.85+.353*Math.sin((v+.187)*2.647)-.037*v
      const inner=.36+.46*v
      const angle=mix(outer,inner,u)
      const bend=(1-v)**1.38*(.036+.11*u)
      const height=.166+.517*v+.046*u*(1-v)
      const p=shell(edgeU+s*(angle-.82)/(tau-1.64),height)
      return [p[0]*(1+bend),p[1],p[2]*(1+bend)]
    })
    seam(gild,split,lapel,[1,0],[1,1],2.72,22)
    seam(edge,split,lapel,[0,0],[0,1],1.82,22)
    seam(lightGold,split,lapel,[0,0],[1,0],1.91,11)
    const collar=grid(tint(ivory,1.16),torso,8,8,(u,v)=>{
      const p=shell(edgeU+s*(.31+.49*v+.37*u-.82)/(tau-1.64),.046+.088*u+.112*v)
      return [p[0]*1.075,p[1]+7,p[2]*1.145]
    })
    seam(gild,torso,collar,[1,0],[1,1],2.25,9)
    seam(gild,torso,collar,[0,1],[1,1],1.85,9)
    pin(mesh,gild,torso,lapel(.253,.175),6)
    seam(gild,split,shell,[edgeU,.681],[edgeU,1],2.6,14)
    seam(edge,split,shell,[.5+s*.257,.16],[.5+s*.311,1],1.2,23)
    const tab=patch(cream,split,[
      [[s*112,1033,-81],[s*113,1012,-83]],
      [[s*143,1018,-52],[s*147,991,-52]],
      [[s*155,1000,-24],[s*153,974,-24]]
    ],{m:6})
    seam(gild,split,tab,[1,0],[1,1],2.2,6)
    for(const v of [.64,.73,.825,.914])pin(mesh,gild,split,shell(edgeU+s*.026,v),5.9)
  }
  seam(gild,split,shell,[0,.998],[1,.998],1.87,47)
  const strap=patch(ivory,split,[[[-68,1124,90],[-70,1088,97]],[[0,1124,107],[0,1088,109]],[[68,1124,90],[70,1088,97]]],{m:7})
  for(const u of [0,1])seam(gild,split,strap,[u,0],[u,1],1.75,7)
  for(const s of [-1,1])pin(mesh,gild,split,[s*48,1105,102],6)
  loft(blouse,torso,[[1476,54,59],[1450,55,61],[1415,62,70]],24)
  for(const s of [-1,1]){
    const tab=patch(blouse,torso,[
      [[s*2,1467,-61],[s*51,1473,-45]],[[s*14,1432,-75],[s*62,1430,-52]],[[s*48,1392,-91],[s*59,1406,-76]]
    ],{m:5})
    seam(0xbb9899,torso,tab,[0,0],[0,1],1.3,6)
    pin(mesh,gild,torso,[s*38,1433,-70],5.6)
    tube(gild,torso,[[0,1422,-82,6],[s*8,1400,-99,6],[s*14,1382,-110,2]],1,{n:5,flat:.35})
  }
  for(let i=0;i<8;i++){
    const a=tau*i/8,c=Math.cos(a),s=Math.sin(a),size=i%2?19:25
    tube(gild,torso,[[c*6,1427+s*6,-85,5],[c*14,1427+s*14,-86,4.4],[c*size,1427+s*size,-85,.16]],1,{n:5,m:3})
  }
  pin(mesh,gild,torso,[0,1427,-90],12)
  mesh.oval(0xffa228,torso,0,1427,-97,8.25,8.4,3,11,6)
  mesh.oval(lightGold,torso,3,1430,-100,2.2,2,1,7,4)
  for(let k=0;k<2;k++){
    const chain=Array.from({length:23},(_,i)=>{
      const t=i/22
      return [-18-74*t,1058-24*t-(33+k*20)*Math.sin(Math.PI*t),-103-17*Math.sin(Math.PI*t)+19*t]
    })
    tube(k?gild:lightGold,split,chain,1.4,{n:5,m:22})
    for(let i=1;i<22;i+=2)mesh.oval(gild,split,...chain[i],2.6,2.4,2,5,3)
  }
}

function train(mesh){
  const {bone,grid,seam}=mesh
  const liner=swatch(0xffeaca,5,1,.068)
  for(const s of [-1,1]){
    const keys=[bone('coat'+s,'hips',149*s,967,43),bone('skirt'+s,'coat'+s,232*s,691,152),bone('tip'+s,'skirt'+s,295*s,458,291)]
    const link=(u,v)=>v<.149?['hips',keys[0],ease(0,.149,v)]:chain(keys,sat((v-.149)*1.36))
    const cloth=(inside,flap)=>(u,v)=>{
      const a=flap?mix(.82+v*.178,2.11+v*.15,u):mix(1.747+.47*v,Math.PI-.009-v*.066,u)
      const lift=flap?54+128*Math.sin(Math.PI*u)**.95:83*Math.sin(Math.PI*u)+17
      const f=Math.sin(4.9*a-6*v)*v*v
      const pleat=15*Math.sin(12*a+2*v)*v+38*f
      const w=180+53*v+185*v**1.43+pleat*ease(0,.21,v)-inside*4-(flap?0:16)*ease(0,.3,v)
      const d=130+53*v+162*v**1.58+pleat*ease(0,.21,v)-inside*4
      const drop=flap?771:731
      return [s*w*Math.sin(a),956-v*drop+v**3*lift+24*f,9-d*Math.cos(a)+294*v**1.64+(flap?0:67*v*v)]
    }
    for(const flap of [false,true]){
      const outer=grid(ivory,link,18,20,cloth(0,flap),{shade:(u,v)=>.95-.08*Math.cos(u*9)*v})
      grid(tint(liner,.85),link,18,20,cloth(1,flap),{shade:(u,v)=>.49+.47*v})
      const stitch=(u,t)=>link(0,t)
      for(const u of [0,1])seam(gild,stitch,outer,[u,0],[u,1],2.6,22)
      seam(gild,keys[2],outer,[0,1],[1,1],2.4,18)
    }
  }
}

function street(mesh){
  const {seam,loft,tube,grid}=mesh
  loft(black,torso,[[1157,122,88,-7],[1148,120,88,-8],[1114,113,85,-6],[1104,111,82,-5]],26,{cap:true})
  const shell=silhouette(mesh,jacket,[
    [1433,77,83,3],[1408,129,98,2],[1382,167,107,-6],[1332,171,123,-11],
    [1285,170,137,-20],[1238,168,135,-20],[1193,158,115,-12],[1158,163,118,-7],
    [1128,160,114,-6],[1110,144,100,-4],[1081,141,98,-3]
  ],{span:[.52,tau-.52]})
  for(const s of [-1,1]){
    const u=s===1?0:1
    hem(mesh,tape,torso,shell,[u+s*.029,.033],[u+s*.029,.86],.019,.02)
    seam(black,torso,shell,[u,.014],[u,1],5.1,32)
    seam(metal,torso,shell,[u,.014],[u,1],2.4,32)
    for(let k=1;k<41;k++){
      const [x,y,z]=shell(u,k/41)
      tube(metal,torso,[[x-3,y,z-3],[x+3,y,z-3]],1.9,{n:4,m:1})
    }
    const [x,y,z]=shell(u,.98)
    clasp(mesh,torso,x,y,z-5,6,12,2.2,metal)
    const pocket=hem(mesh,purpleTrim,torso,shell,[u+s*.072,.43],[u+s*.158,.72],.025,.03)
    seam(metal,torso,pocket,[.5,0],[.5,1],2.5,14)
    const pull=pocket(.5,.09)
    tube(metal,torso,[pull,[pull[0],pull[1]-17,pull[2]-3]],4,{m:1,n:6,flat:.37})
  }
  const hemline=loft(rib,torso,[[1125,150,112,-6],[1115,148,111,-6],[1084,145,105,-6],[1077,140,100,-6]],44,{span:[.51,tau-.51],detail:2})
  for(let i=0;i<68;i++)seam(0x443358,torso,hemline,[i/68,.1],[i/68,.91],1.12,4,4)
  const badge=grid(purpleTrim,torso,8,3,(u,v)=>{
    const p=shell(.068+.09*u,.23+.063*v)
    return [p[0]*1.01,p[1],p[2]*1.03]
  })
  seam(tape,torso,badge,[0,.25],[1,.25],1.9,10)
  for(let i=0;i<3;i++){
    const p=shell(.49,.24)
    tube(i===0?tape:purpleTrim,torso,[[p[0]+20-i*11,p[1]+11,p[2]+5],[p[0]+30-i*11,p[1]-10,p[2]+5]],3,{m:1,n:5})
  }
  for(let i=0;i<3;i++){
    const path=Array.from({length:29},(_,k)=>{
      const a=tau*k/28+Math.PI
      return [Math.sin(a)*(111-10*i),1390+27*i-33*Math.cos(a+.49*i)+10*Math.sin(2*a+i),-Math.cos(a)*(104-8*i),30-2*i]
    })
    tube(tint(scarf,.79+.117*i),torso,path,1,{axis:[0,1,0],flat:.66,m:42,n:11})
  }
  mesh.oval(scarf,torso,0,1433,106,45,43,32,13,8)
  for(const s of [-1,1]){
    tube(tint(scarf,.85),torso,[[s*31,1399,98,8],[s*32,1418,127,6],[s*24,1445,133,9],[s*6,1466,121,7],[s*3,1476,106,1]],1,{n:6,m:12})
  }
  const names=[mesh.bone('wrap0',torso,18,1420,95),mesh.bone('wrap1','wrap0',122,1320,291),mesh.bone('wrap2','wrap1',341,1229,432)]
  const link=(u,v)=>chain(names,sat(v*1.28))
  const path=[[14,1427,80,30],[82,1367,226,47],[181,1310,323,54],[324,1288,417,62],[442,1203,463,57],[564,1167,511,54],[647,1092,537,49]]
  const flap=grid(scarf,link,9,28,(u,v)=>{
    const [x,y,z,w]=spline(path,v)
    const t=(u*2-1)*w,b=7.87*v
    return [x+t*.39,y+t*Math.cos(b)-21*v**6*Math.sin(Math.PI*u),z+t*Math.sin(b)+9*Math.sin(u*tau)]
  })
  for(const u of [0,1])seam(tape,link,flap,[u,0],[u,1],1.9,26)
}
const purpleTrim=swatch(0x955aca,2,.24,.14)

export function makeCoat(mesh,id){
  const under=foundation(mesh,id)
  if(id==='GPT')uniform(mesh)
  if(id==='Claude'){
    formal(mesh,under)
    train(mesh)
  }
  if(id==='Gemini')street(mesh)
}
