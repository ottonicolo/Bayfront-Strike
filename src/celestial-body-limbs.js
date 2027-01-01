import {swatch,tint,mix,tau,ease,peach,black,leather,metal,gild,lightGold} from './celestial-body-mesh.js'

const shared=swatch(0xfef5f4,2,1,.031)
const violet=swatch(0xe5dafa,2,1,.052)
const tape=swatch(0xf8edff,4,.24,.081)
const blue=swatch(0x292437,3,.23,.098)
const purple=swatch(0x8752bd,2,.19,.084)
const mid=swatch(0x5a447a,2,.42,.06)
const pale=swatch(0xfff4fb,4,.59,.13)
const soles=swatch(0x201e26,3,.19,.055)
const stitch=swatch(0x976b5e,4,.21,.12)
const orange=swatch(0xffad4f,0,0,.81,.08)
const shoeGold=swatch(0xf8c57e,0,0,.54,.07)

export function anchors({bone}){
  bone('hips',null,0,936,0)
  bone('chest','hips',0,1018,0)
  bone('head','chest',0,1485,0)
  for(const s of [-1,1]){
    const x=151*s
    bone('arm'+s,'chest',x,1378,0)
    bone('fore'+s,'arm'+s,x,1104,0)
    bone('hand'+s,'fore'+s,x,842,0)
    bone('fingers'+s,'hand'+s,x,765,-5)
    bone('tips'+s,'fingers'+s,x,728,-13)
    bone('index'+s,'hand'+s,x-s*24,770,-6)
    bone('thigh'+s,'hips',82*s,936,0)
    bone('calf'+s,'thigh'+s,82*s,517,0)
    bone('foot'+s,'calf'+s,82*s,99,0)
  }
}

function fastener(mesh,link,x,y,z,w,h,material=gild){
  mesh.tube(material,link,[[x-w,y+h,z],[x+w,y+h,z],[x+w,y-h,z],[x-w,y-h,z],[x-w,y+h,z]],2.5,{m:4,n:5})
  mesh.tube(material,link,[[x-w,y+1,z-2],[x+3,y,z-2.3]],1.88,{m:1,n:5})
}

function gloves(mesh,id,s){
  const {loft,tube,oval}=mesh
  const x=s*151,link='hand'+s,glove=id==='Gemini'
  const fingers=(u,v,p)=>p[1]>746?[link,'fingers'+s,ease(781,754,p[1])]:['fingers'+s,'tips'+s,ease(739,716,p[1])]
  const palm=glove?leather:peach
  loft(palm,link,[[857,23,20],[832,24,18],[812,32,17,-1],[787,35,16,-4],[769,33,13,-5],[763,29,10,-6]],13,{detail:2,x,cap:true,power:.85,shade:(u,v)=>.85+.15*v})
  if(glove){
    loft(black,link,[[860,25,24],[855,29,26],[834,29,26],[830,25,23]],14,{x,cap:true})
    oval(mid,link,x,797,12,23,14,5,10,5)
    oval(0x6a556a,link,x,799,16,17,9,2,9,4)
  }
  for(let i=0;i<4;i++){
    const d=(i-1.5)*16,z=i===0?-7:i===1?-5:-4,len=[64,73,69,54][i],r=7.8-.32*i
    const h=766-len+3*i
    const path=[[x+s*d,781,z,r],[x+s*d,765,z,r+.5],[x+s*d*1.14,754,z-2,r],[x+s*d*1.19,h+25,z-7-i*2,r-.66],
      [x+s*d*1.16,h+10,z-14-i*3,r-1],[x+s*d*1.12,h+3,z-20-i*3,r-1.5],[x+s*d*1.09,h,z-23-i*3,.4]]
    const point=glove&&i===0&&s===1,index=point?'index'+s:fingers
    tube(peach,index,path,1,{n:8,m:12,flat:1.11,shade:(u,v)=>.81+.18*v})
    if(glove)tube(black,index,path.slice(0,3).map(([x,y,z,r])=>[x,y,z,r+1.39]),1,{n:7,m:3,cap:true})
    oval(0xffbbaf,point?'index'+s:'tips'+s,x+s*d*1.14,h+7,z-11-i*3,3.7,5.6,2.9,6,4)
  }
  const path=[[x-s*13,813,-9,12],[x-s*28,801,-12,12],[x-s*35,783,-20,10],[x-s*46,770,-26,9],[x-s*50,759,-33,7],[x-s*51,754,-35,.5]]
  tube(peach,link,path,1,{n:8,m:10})
  if(glove)tube(leather,link,path.slice(0,3).map(([x,y,z,r])=>[x,y,z,r+1.6]),1,{n:7,m:4,cap:true})
}

function sleeves(mesh,id,s){
  const {seam,loft,tube,oval,grid}=mesh
  const x=151*s,gem=id==='Gemini',gpt=id==='GPT'
  const upper='arm'+s,lower='fore'+s
  const links=(u,v,p)=>[upper,lower,ease(1170,1049,p[1])]
  const shape=([x,y,z],a,v)=>{
    const w=ease(1318,1168,y)*ease(876,979,y)
    const f=w*(gem?4.2:2.9)*Math.sin(a*3+y*.048)
    return [x+Math.sin(a)*f,y+w*(gem?8:6)*Math.cos(a*2+y*.013),z-Math.cos(a)*f]
  }
  const main=gem?violet:shared
  const base=[[1415,6,5],[1406,33,40],[1381,54,60],[1345,57,62],[1307,54,60]]
  const rows=gem?[
    ...base,[1241,58,60],[1208,64,66],[1171,68,70],[1157,60,62],[1136,67,74],[1117,61,63],[1088,63,69],
    [1062,70,67],[1036,63,66],[1021,52,55],[1014,43,46]
  ]:[...base,[1244,49,55],[1186,45,49],[1146,44,51],[1121,49,51],[1101,43,52],[1077,49,49],
    [1058,46,48],[1031,46,51],[990,43,46],[942,39,44],[890,41,43],[857,39,40]]
  const sleeve=loft(main,links,rows,18,{detail:2,x,shape,cap:true,shade:(u,v)=>.89+.12*Math.cos(13*v)})
  const outer=s===1?.75:.25
  if(gem){
    for(const d of [-1,1]){
      const line=grid(tape,links,3,26,(u,v)=>{
        const p=sleeve(outer+.056*d+.066*(u-.5),.015+v*.961)
        return [x+(p[0]-x)*1.036,p[1]+1,p[2]*1.037]
      })
      seam(0xf0d4ff,links,line,[0,0],[0,1],.77,24,4)
    }
    const cuff=loft(blue,lower,[[1038,43,45],[1030,53,53],[999,50,50],[986,45,47]],24,{x,cap:true})
    for(let k=0;k<21;k++)seam(0x574476,lower,cuff,[k/21,.26],[k/21,.98],1.04,4,4)
    loft(peach,lower,[[1019,41,42],[984,39,41],[952,34,36],[894,26,28],[846,23,22],[833,23,22]],16,{detail:2,x})
  }else{
    const seamColor=gpt?blue:gild
    seam(0xb89c96,links,sleeve,[outer+.156,0],[outer+.158,1],1.27,27)
    if(gpt){
      const band=loft(blue,upper,[[1320,56,62],[1315,64,69],[1276,60,65],[1271,56,62]],20,{x,cap:true})
      for(const v of [.35,.67])seam(0x594757,upper,band,[0,v],[1,v],1.1,22)
      for(let i=0;i<4;i++){
        const a=i*tau*.25
        oval(gild,upper,x+s*61,1296+5*Math.sin(a),-9+5*Math.cos(a),3.5,3.9,4,6,4)
      }
    }else{
      const flap=loft(shared,upper,[[1416,22,25],[1403,44,49],[1384,57,64],[1347,61,69],[1304,64,72],[1275,71,79]],18,{
        x,detail:2,shape:(p,a,v)=>[p[0],p[1]-36*v*v*Math.cos(a),p[2]]
      })
      seam(gild,upper,flap,[0,1],[1,1],3.5,24)
      seam(0xb18b7b,upper,flap,[0,.949],[1,.949],1.3,24)
    }
    const cuff=loft(shared,lower,[[934,39,42],[922,47,50],[870,51,54],[854,53,55],[849,48,49]],20,{x,cap:true})
    seam(0xab8d80,lower,cuff,[0,.934],[1,.934],1.66,22)
    const strap=loft(gpt?leather:cream,lower,[[921,47,50],[918,51,54],[895,52,56],[891,49,54]],20,{x,cap:true})
    for(const t of [.29,.68])seam(seamColor,lower,strap,[0,t],[1,t],2,20)
    if(gpt)fastener(mesh,lower,x,905,-56,15,10)
    else oval(orange,lower,x+s*34,906,-44,6,7,5,8,4)
    loft(gpt?blue:blouse,lower,[[872,31,32],[864,35,35],[839,34,34],[833,30,31]],16,{x,cap:true})
  }
  gloves(mesh,id,s)
}
const cream=swatch(0xffecdc,2,.43,.066)
const blouse=swatch(0xffeef2,6,.69,.044)

function hips(mesh,id){
  const {loft,seam,oval}=mesh
  const gem=id==='Gemini',link='hips'
  loft(black,link,[[1006,133,94,1],[971,143,97,2],[931,140,91,4],[892,112,69,6],[869,79,49,5],[841,22,17,4]],24,{detail:2})
  if(id==='Claude')return
  const strap=loft(leather,link,[[1020,135,98,1],[1014,145,104,2],[987,159,115,3],[979,157,112,3]],32)
  seam(black,link,strap,[0,.77],[1,.77],2.3,28)
  fastener(mesh,link,0,998,-112,25,16,gem?metal:gild)
  for(const s of [-1,1]){
    const u=s===1?.65:.35
    seam(blue,link,strap,[u,0],[u,1],9,6)
    if(gem){
      const p=strap(u,.38)
      const tab=mesh.tube(purple,link,[[p[0]*1.03,p[1],p[2]],[p[0]*1.186,939,p[2]-8],[p[0]*1.211,871,p[2]-12]],13,{axis:[.6,0,s*.8],flat:.28,n:7,m:5,cap:true})
      oval(metal,link,...tab(.74,.94),4,5,4,6,4)
    }
  }
}

function trousers(mesh,id,s,trouser){
  const gem=id==='Gemini',gpt=id==='GPT'
  const {loft,seam,grid,oval,tube}=mesh
  const x=s*82,thigh='thigh'+s,calf='calf'+s
  const links=(u,v,p)=>p[1]>800?['hips',thigh,ease(939,814,p[1])]:[thigh,calf,ease(591,459,p[1])]
  const loose=gpt?5:0
  const thighRows=[[1016,66,95,2],[984,73,105,5],[941,84,113,6],[899,86,110,6],[867,86,107,5],[826,85,102,1],[759,80,94,-3],
    [688,72+loose,82+loose,-6],[625,62+loose,69+loose,-6],[573,54+loose,58+loose,-5],[543,51+loose,56+loose,-5],
    [514,52+loose,58+loose,-6],[488,49+loose,53+loose,-4]]
  const rows=gpt?[...thighRows,[455,55,61,6],[396,63,69,16],[338,64,66,19],[287,61,65,14],[269,68,66,14],[246,62,61,12],[226,46,48,7],[201,44,48,4]]:
    gem?[...thighRows,[439,51,56,9],[387,54,59,15],[338,49,52,14],[267,39,43,9],[208,34,36,4],[194,33,35,4]]:[...thighRows,[431,54,58,8],[397,51,58,13]]
  const fabric=loft(trouser,links,rows,28,{
    x,detail:2,cap:true,
    shape:(p,a,v)=>{
      const f=(gem?1:4.1)*Math.sin(2*a+p[1]*.069)*(1-ease(25,127,Math.abs(p[1]-517))+.5*ease(411,226,p[1]))
      const w=ease(772,929,p[1])
      const hipRadius=80+mix(60,87,ease(1015,944,p[1]))
      const sx=Math.max(-.012,Math.sin(a)*s)
      return [mix(p[0],s*hipRadius*sx,w)+f*Math.sin(a),p[1],p[2]-f*Math.cos(a)]
    },
    shade:(u,v)=>.84+.13*Math.cos(6*u)+.06*Math.sin(11*v)
  })
  const outer=s===1?.75:.25
  seam(gem?0x4e4157:black,links,fabric,[outer,.043],[outer,1],1.56,31)
  if(s===1)seam(black,links,fabric,[.503,.044],[.486,.144],1.65,8)
  const pocket=grid(tint(trouser,.84),links,6,6,(u,v)=>{
    const p=fabric(outer+s*(.044+.137*u),.064+.058*v+.016*v*Math.sin(Math.PI*u))
    return [p[0]*1.033,p[1],p[2]*1.043]
  })
  seam(leather,links,pocket,[0,0],[1,0],1.82,9)
  seam(black,links,pocket,[0,1],[1,1],1.21,9)
  if(gem){
    grid(purple,thigh,4,12,(u,v)=>{
      const p=fabric(outer+s*((u-.5)*.188*(1-.993*v)-.107*v),.264+.242*v)
      return [x+(p[0]-x)*1.032,p[1],p[2]*1.032]
    })
    grid(tape,thigh,8,2,(u,v)=>{
      const p=fabric(outer+s*((u-.5)*.384),.255+.089*u+v*.025)
      return [x+(p[0]-x)*1.054,p[1],p[2]*1.054]
    })
    loft(blue,calf,[[225,34,37,5],[220,39,41,4],[197,37,40,4],[190,34,36,4]],15,{x,cap:true})
    loft(peach,calf,[[210,29,32,5],[154,26,29,0],[109,28,32,0]],14,{x})
  }
  if(gpt){
    loft(blue,calf,[[235,45,49,9],[229,48,53,8],[201,44,48,6],[194,39,46,5]],16,{x,cap:true})
    if(s>0){
      const tab=grid(blue,thigh,8,11,(u,v)=>{
        const p=fabric(.559+u*.175,.192+v*.167)
        return [x+(p[0]-x)*1.044,p[1],p[2]*1.05]
      })
      for(const a of [0,1]){
        seam(0x423a51,thigh,tab,[a,0],[a,1],2.4,10)
        seam(0x423a51,thigh,tab,[0,a],[1,a],2.4,10)
      }
      for(let i=0;i<2;i++){
        const path=Array.from({length:17},(_,j)=>{
          const t=j/16,p=tab(.085+.797*t,.081+i*.73*(1-t)+.163*Math.sin(Math.PI*t))
          return [p[0]+4,p[1],p[2]-4]
        })
        tube(shoeGold,thigh,path,1.78,{n:4,m:16})
        for(let k=0;k<17;k+=2)oval(gild,thigh,...path[k],2.8,2.7,3.1,5,3)
      }
    }
  }
}

function boots(mesh,id,s){
  const {loft,oval,tube,seam,patch}=mesh
  const x=s*82,foot='foot'+s,leg='calf'+s
  const gem=id==='Gemini',formal=id==='Claude'
  const hide=swatch(gem?0xfff7ff:formal?0xc5bbc0:0xe0d9e9,4,1,gem?.11:.191)
  if(!gem){
    const rows=formal?[[461,55,65,6],[436,58,66,10],[377,55,62,12],[283,42,49,10],[222,36,44,5],[191,38,47,6],[173,33,40,1],[155,39,45,2],[131,38,48,-1],[94,40,52,-5]]:
      [[232,43,49,4],[216,50,54,4],[169,47,54,3],[147,44,51,2],[126,49,56,0],[98,47,57,-2]]
    const sleeve=loft(hide,leg,rows,16,{x,detail:2,cap:true})
    seam(formal?stitch:blue,leg,sleeve,[.75,0],[.75,1],2.09,16)
    seam(formal?stitch:blue,leg,sleeve,[.25,0],[.25,1],2.09,16)
    const cuff=loft(formal?hide:leather,leg,formal?[[470,55,68,8],[465,64,72,8],[423,62,71,9],[418,57,63,8]]:
      [[229,48,53,4],[224,54,57,4],[197,53,57,4],[192,47,55,3]],18,{x,cap:true})
    for(const v of [.32,.74])seam(formal?stitch:leather,leg,cuff,[0,v],[1,v],2.1,22)
    if(formal){
      const a=x+s*38
      tube(gild,leg,[[a-15,456,-47],[a-15,438,-51],[a,419,-54],[a+15,438,-51],[a+15,456,-47]],3.4,{n:5,m:4})
      oval(lightGold,leg,a,443,-55,4,8,4,7,4)
    }else fastener(mesh,leg,x,209,-53,14,10)
  }else{
    loft(mid,leg,[[178,43,48,0],[145,52,57,0],[109,49,54,1],[91,41,52,-5]],16,{x,cap:true})
    loft(pale,leg,[[184,42,49,1],[179,55,56,1],[156,55,59,2],[144,51,57,0]],18,{x,cap:true})
  }
  if(formal){
    const heel=loft(hide,foot,[[100,37,40,12],[75,33,35,18],[54,25,30,22],[9,25,25,21],[4,25,26,21]],15,{x,cap:true,power:.7})
    seam(soles,foot,heel,[0,.88],[1,.88],3.55,19)
    loft(soles,foot,[[26,44,65,-116],[18,49,72,-113],[4,47,70,-113],[1,44,65,-113]],16,{x,cap:true,power:.79})
  }else{
    const bottom=loft(gem?pale:soles,foot,[[44,53,123,-59],[36,62,131,-60],[13,62,130,-59],[5,59,127,-58],[1,57,123,-57]],20,{x,cap:true,power:.64})
    seam(gem?purple:0x372c35,foot,bottom,[0,.58],[1,.58],4.1,26)
    for(let i=0;i<6;i++){
      const p=bottom(.062+i*.075,.7)
      const q=bottom(.938-i*.075,.7)
      tube(gem?mid:0x12111a,foot,[[p[0],7,p[2]],[q[0],7,q[2]]],6.6,{n:6,m:1,cap:true})
    }
  }
  const footRows=formal?[[149,34,39,1],[113,40,48,-2],[95,43,60,-8],[76,43,78,-27],[56,45,91,-64],[42,47,94,-83],[24,49,91,-92],[16,48,72,-110]]:
    [[141,41,47,-2],[115,49,62,-8],[91,50,78,-21],[73,52,108,-48],[57,55,122,-60],[37,56,125,-61]]
  const shoe=loft(hide,foot,footRows,20,{x,power:formal?.89:.76,detail:2,cap:true})
  seam(formal?gild:gem?mid:leather,foot,shoe,[0,.919],[1,.919],2.48,25)
  if(!formal){
    const tab=patch(gem?purple:leather,foot,[
      [[x-29,164,-53],[x+29,164,-53]],[[x-34,115,-78],[x+34,115,-78]],[[x-37,83,-128],[x+37,83,-128]]
    ],{m:7})
    for(let k=0;k<=4;k++){
      const a=tab(.06,k*.18),b=tab(.94,k*.18+.073)
      for(const p of [a,b])oval(gem?tape:gild,foot,...p,5.6,5.6,5.6,6,4)
      const z=(a[2]+b[2])*.5-9
      tube(gem?tape:0x1a1622,foot,[a,[x,(a[1]+b[1])*.5,z],b],gem?4.25:3.55,{m:3,n:5})
    }
    if(gem)for(const k of [-1,1]){
      const panel=patch(purple,foot,[
        [[x+k*48,119,18],[x+k*47,129,-8]],
        [[x+k*53,93,-13],[x+k*51,105,-35]],
        [[x+k*57,66,-70],[x+k*56,78,-99]]
      ],{m:5})
      seam(tape,foot,panel,[.54,0],[.54,1],2.8,7)
    }
  }
}

export function makeLimbs(mesh,id){
  const trousersColor=swatch(id==='Gemini'?0xe2d4df:id==='GPT'?0xfbf9ff:0xe6e1dd,3,1,.05)
  hips(mesh,id)
  for(const s of [-1,1]){
    trousers(mesh,id,s,trousersColor)
    boots(mesh,id,s)
    sleeves(mesh,id,s)
  }
}
