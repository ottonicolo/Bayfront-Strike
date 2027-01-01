import {chain,ease,mix,sat,spline,swatch,tau,tint,gild,lightGold} from './celestial-body-mesh.js'

const frost=swatch(0xffffff,6,1,.27,.13)
const shine=swatch(0xc7ecff,0,0,.21,.61)
const azure=swatch(0x518bff,0,0,.15,.91)
const purple=swatch(0x453070,0,0,.08)
const dusk=swatch(0x281a45,0,0,.09)
const white=swatch(0xffece9,0,0,.07)
const head='head'

function ribbonBones(mesh,prefix,parent,path,count){
  const links=[]
  for(let i=0;i<count;i++){
    const [x,y,z]=spline(path,i/count)
    links.push(mesh.bone(prefix+i,links.at(-1)??parent,x,y,z))
  }
  return (u,v)=>chain(links,sat(v*count/(count-1)))
}

function ice({tube}){
  for(const s of [-1,1]){
    const path=[[s*63,1683,18,25],[s*76,1723,40,22],[s*92,1755,81,17],[s*109,1781,132,11],[s*123,1818,163,.2]]
    const pt=tube(frost,head,path,1,{n:9,m:15,twist:.93,shade:(u,v)=>.72+.43*v+.15*Math.cos(19*u)})
    for(let i=0;i<3;i++){
      const edge=Array.from({length:14},(_,k)=>pt(k/13,(i*4+3+Math.round(Math.sin(k*tau/13)))/15))
      tube(shine,head,edge,.75,{m:13,n:4})
    }
    for(let k=0;k<3;k++){
      const path=Array.from({length:15},(_,j)=>[...pt((k+.32)/3,j/15),j>13?.1:.92])
      tube(shine,head,path,1,{n:4,m:14})
    }
  }
}

function star({tube,oval,grid},link,x,y,z,s,r,points,metal,light){
  const at=(a,d,off=0)=>[x+Math.cos(a)*d*.85+s*off*.47,y+Math.sin(a)*d,z+s*Math.cos(a)*d*.49-.91*off]
  grid(metal,link,points*2,1,(u,v,i)=>at(tau*u,(i%2?.35:1)*r*(1-.99*v),8*v),{
    shade:(u,v)=>.63+.37*Math.cos(u*tau*points)
  })
  const edge=Array.from({length:points*2+1},(_,i)=>at(tau*i/(points*2),r*(i%2?.35:1),1.1))
  tube(light,link,edge,1.13,{m:points*2,n:4})
  if(points===8){
    const [a,b,c]=at(0,0,9)
    oval(gild,link,a,b,c,12,13,7)
    oval(0xed8b23,link,a+s*1.4,b,c-4,8,10,6)
    oval(lightGold,link,a-1,b+5,c-10,3,2,1,7,4)
  }else{
    grid(light,link,8,1,(u,v,i)=>at(tau*u,(i%2?.218:.78)*r*(1-.99*v),4+6*v))
  }
}

function ears(mesh){
  const {tube,loft,patch}=mesh
  for(const s of [-1,1]){
    const name=mesh.bone('ear'+s,head,s*75,1674,0)
    loft(purple,name,[[1778,1,2,-2,s*110],[1758,13,13,-2,s*105],[1721,30,21,1,s*94],[1686,41,28,2,s*81],[1651,29,22,5,s*75]],15,{detail:2,cap:true})
    const path=[[s*110,1776,-4,1],[s*117,1745,-12,5],[s*119,1703,-18,8],[s*107,1664,-12,8],[s*89,1653,-16,2]]
    tube(dusk,name,path,1,{n:7})
    const inside=[
      [[s*108,1764,-16],[s*110,1764,-16]],
      [[s*88,1737,-25],[s*114,1739,-23]],
      [[s*63,1699,-29],[s*113,1698,-29]],
      [[s*73,1680,-27],[s*103,1671,-28]]
    ]
    patch(swatch(0xff8493),name,inside,{m:6,n:5,shade:(u,v)=>.65+.45*Math.sin(u*Math.PI)+.16*v})
    tube(purple,name,[[s*111,1778,-5,1],[s*82,1744,-19,5],[s*59,1716,-22,6],[s*42,1693,-26,7]],1,{n:6})
    tube(0x8060af,name,[[s*109,1776,-7,.2],[s*81,1746,-24,1.8],[s*55,1712,-28,.1]],1,{n:4})
    for(let i=0;i<8;i++){
      const a=i*.238,x=72+26*Math.sin(a),y=1685+14*Math.cos(a)
      tube(i%2?white:0xffd5dc,name,[[s*72,1683,-33,9],[s*x,y,-36-i*.85,8],[s*(x+17*Math.sin(a)),y+23*Math.cos(a),-38-i*.95,.2]],1,{n:6,flat:.41,axis:[0,1,0]})
    }
  }
  star(mesh,head,82,1644,-101,1,24,4,azure,shine)
}

function braid(mesh,{lock,fine}){
  const path=[[0,1583,90],[-13,1524,167],[-74,1461,228],[-169,1395,271],[-271,1346,319],[-368,1289,358],[-417,1237,378]]
  const fit=ribbonBones(mesh,'mane',head,path,6)
  const plaitPoint=(v,k,delta=0)=>{
    const [x,y,z]=spline(path,v),p=spline(path,v-.004),q=spline(path,v+.004)
    const a=v*1.987*tau+k*tau/3
    const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],l=Math.hypot(dx,dy),all=Math.hypot(l,dz)
    const f=(1-v*.538)*(1-.75*ease(.86,1,v))
    const span=(39+delta)*f*Math.sin(a),depth=(27+delta)*f*Math.sin(2*a)
    return [x+(-dy*span+dx*depth*dz/all)/l,y+(dx*span+dy*depth*dz/all)/l,z-depth*l/all]
  }
  lock(path.map((q,i)=>[...q,44-4.5*i]),[1,0,0],.61,{link:fit,n:10,flat:.82})
  for(let k=0;k<3;k++){
    const plait=Array.from({length:48},(_,i)=>{
      const v=i/47
      return [...plaitPoint(v,k),37-18*v]
    })
    lock(plait,[1,-.8,0],.93+.06*k,{link:fit,m:80,n:11,flat:.89})
    const strand=Array.from({length:47},(_,i)=>{
      const v=i/46,p=plaitPoint(v,k,10)
      return [p[0]+16*(1-v),p[1]-20*(1-v),p[2]-16*(1-v),3.4-3*v]
    })
    lock(strand,[1,-.8,0],1.16,{link:fit,n:6,m:55})
  }
  for(let i=0;i<4;i++){
    const part=Array.from({length:11},(_,j)=>{
      const v=.051+i*.184+j*.029,t=j/10
      const [x,y,z]=spline(path,v),q=Math.sin(Math.PI*t),f=i===1?-1:1
      return [x+q*f*(63-8*i),y-q*f*(106-12*i),z-17*q,j===0||j===10?.04:3.14-.34*i]
    })
    const bind=(u,v)=>fit(u,.051+i*.184+.29*v)
    lock(part,[1,-.61,0],1.09,{n:6,m:22,link:bind})
  }
  for(const s of [-1,1]){
    lock([[s*28,1710,29,13],[s*69,1679,88,32],[s*79,1610,114,32],[s*38,1554,151,30],[-s*25,1502,183,17],[-s*55,1474,197,.1]],[1,0,-s*.55],.953,{link:(u,v)=>fit(u,Math.max(0,v-.64)*.55),n:10})
    lock([[s*70,1651,14,2],[s*112,1626,52,11],[s*125,1581,107,12],[s*83,1531,157,9],[s*17,1499,177,.1]],[1,0,-s*.55],1.09,{link:(u,v)=>fit(u,.14*v),n:7})
  }
  const link='mane5'
  mesh.tube(gild,link,[[-405,1255,371,35],[-424,1232,382,32]],1,{n:16,m:2,cap:true})
  mesh.tube(lightGold,link,[[-408,1252,373,36],[-411,1249,375,36]],1,{n:16,m:1})
  const tuft=[[-422,1234,382,23],[-456,1192,399,40],[-473,1127,413,33],[-442,1068,431,19],[-383,1047,423,8],[-353,1060,413,.1]]
  lock(tuft,[1,0,0],1.09,{link,flat:.79})
  lock([[-422,1236,382,15],[-437,1164,363,26],[-413,1124,374,16],[-371,1112,385,6],[-349,1121,403,.3]],[1,0,0],1.1,{link})
  lock([[-422,1230,382,16],[-481,1204,423,22],[-510,1166,435,13],[-505,1128,441,7],[-528,1108,428,.25]],[1,0,0],1.19,{link})
  fine([[-422,1239,385,3],[-462,1229,389,4],[-501,1243,398,3],[-503,1266,404,2],[-489,1272,404,.2]],1,link,0xc75d2d)
  star(mesh,head,-93,1665,-79,-1,34,8,gild,lightGold)
}

function ponytail(mesh,{lock}){
  const path=[[0,1659,86],[37,1731,172],[135,1760,266],[233,1693,318],[251,1569,362],[236,1470,408],[316,1411,449],[436,1360,476],[478,1267,495],[438,1225,512]]
  const fit=ribbonBones(mesh,'mane',head,path,7)
  mesh.oval(dusk,head,2,1662,107,46,44,42,16,10)
  mesh.tube(purple,head,[[0,1661,94,49],[18,1688,126,51]],1,{n:15,m:3,cap:true})
  mesh.tube(0xa36bed,head,[[11,1682,120,53],[15,1686,125,53]],1,{n:15,m:1})
  for(const s of [-1,1]){
    lock([[s*35,1512,67,3],[s*41,1540,104,13],[s*40,1588,132,19],[s*21,1632,143,19],[s*9,1670,120,1]],[1,0,s*.63],1.01,{n:8})
    lock([[s*72,1610,-25,2],[s*107,1619,18,8],[s*96,1621,92,10],[s*68,1647,136,11],[s*19,1652,136,3]],[1,0,s*.36],1.22,{n:7})
    lock([[s*98,1560,12,.1],[s*104,1563,55,4],[s*86,1596,103,6],[s*62,1629,142,4],[s*19,1658,138,.3]],[1,0,s*.43],1.26,{n:6})
  }
  const curls=[
    [[0,1653,89,18],[44,1732,165,41],[140,1763,237,47],[235,1707,272,56],[259,1598,301,62],[271,1510,347,51],[328,1473,366,48],[405,1452,422,36],[457,1482,444,17],[456,1517,450,.1]],
    [[-4,1660,95,14],[23,1734,171,40],[99,1751,244,44],[186,1680,276,51],[194,1584,304,52],[154,1487,352,44],[174,1395,376,38],[224,1372,406,28],[272,1372,425,9],[294,1401,433,.1]],
    [[2,1653,85,19],[18,1713,184,41],[87,1744,277,52],[167,1668,339,63],[180,1554,389,55],[224,1456,445,59],[316,1420,489,60],[369,1381,557,43],[377,1324,584,23],[333,1287,608,.1]],
    [[3,1654,91,21],[39,1738,177,47],[137,1752,264,51],[236,1687,343,60],[265,1597,394,65],[235,1489,435,57],[268,1398,481,51],[369,1334,492,40],[417,1273,511,28],[391,1220,556,.1]],
    [[7,1662,99,15],[56,1737,175,35],[178,1744,253,43],[288,1658,313,46],[306,1572,355,58],[278,1467,404,52],[325,1412,422,44],[434,1377,457,35],[512,1394,489,19],[540,1439,511,.1]],
    [[2,1663,95,19],[71,1739,153,46],[175,1758,232,53],[242,1673,271,61],[215,1559,299,54],[236,1454,342,59],[319,1395,384,55],[428,1369,406,49],[489,1291,431,32],[461,1243,451,.1]],
    [[2,1652,84,15],[40,1707,189,33],[121,1741,299,44],[197,1683,369,47],[199,1583,419,50],[248,1490,466,43],[339,1429,484,35],[451,1394,518,29],[504,1344,548,14],[501,1301,572,.1]]
  ]
  for(let i=0;i<curls.length;i++){
    const curl=curls[i],base=swatch(0xdad7ff,1,1,.08)
    lock(curl,[1,-.56,0],.74+i*.056,{base,link:fit,flat:.66,twist:.59,m:45,n:10})
    if(i%2)continue
    const loose=curl.map(([x,y,z,r],j)=>{
      const t=j/9,k=Math.cos(t*5+i)
      return [x+(i>2?1:-1)*r*k,y+r*Math.sin(t*5+i)*.71,z+(i%3===0?-1:1)*r*.71,r*.27]
    })
    lock(loose,[1,-.5,.2],1.17,{link:fit,m:37,n:7,flat:.63,twist:.33})
  }
  const fineLocks=[
    [[0,1662,111,1],[82,1753,213,4],[184,1772,283,5],[274,1719,352,5],[336,1655,368,4],[359,1599,383,3],[350,1518,390,.1]],
    [[19,1690,101,2],[113,1772,221,5],[194,1748,301,7],[266,1672,333,8],[289,1560,379,7],[338,1508,415,5],[411,1519,441,.2]],
    [[17,1654,101,.5],[69,1728,177,4],[140,1751,229,5],[191,1702,254,7],[192,1574,306,8],[144,1458,362,7],[132,1395,396,5],[174,1355,395,.24]]
  ]
  for(const strand of fineLocks)lock(strand,[1,0,.5],1.19,{link:(u,v)=>fit(u,v*.718),n:6,m:33})
}

function tail(mesh,id){
  const ice=id==='GPT'
  const path=ice?[[0,961,97,66],[55,938,223,65],[210,885,328,59],[348,805,362,46],[418,681,359,34],[393,565,333,23],[308,488,302,12],[216,478,271,1]]:
    [[0,981,96,33],[52,925,203,36],[153,820,294,37],[290,746,354,39],[414,775,373,42],[475,891,376,43],[452,990,356,43],[377,1023,333,42],[319,991,319,31],[303,967,317,1]]
  const fit=ribbonBones(mesh,'tail','hips',path,7)
  const style=ice?swatch(0xc8d9ff,5,1,.28,.02):swatch(0xb9a7e5,6,1,.078)
  const skin=mesh.tube(style,fit,path,1,{axis:[0,1,0],n:16,m:48,shade:(u,v)=>.72+.28*v})
  if(ice){
    for(let j=0;j<14;j++)for(let i=0;i<6;i++){
      const v=.011+j*.066,u=(i+.5*(j%2))/6,h=.174-.076*v,w=.125
      mesh.grid(swatch(0xffffff,5,1,.26), (x,y)=>fit(x,v+y*h),5,4,(x,y)=>{
        const t=sat(v+y*h),q=skin(u+w*(2*x-1)*(1-.99*y*y),t),p=spline(path,t)
        const raised=(1-v*.53)*(4+12*y+6*Math.sin(Math.PI*x))
        return q.map((b,k)=>b+(b-p[k])*raised/Math.max(8,p[3]))
      },{uvMap:(x,y)=>[.5+.35*(x-.5)*(1-y*y),.302+.16*y],shade:(x,y)=>.77+.58*y})
    }
    for(let i=0;i<10;i++){
      const v=i*.083,t=v+.12,w=1-v
      const a=spline(path,v),b=spline(path,t)
      const first=skin(.02,v),second=skin(.02,t)
      const tip=second.map((q,k)=>q+(q-b[k])*.55+(b[k]-a[k])*.12)
      mesh.tube(frost,(u,s)=>fit(u,v+s*.12),[[...first,18*w],[...tip,.1]],1,{n:5,m:2,flat:.48})
    }
  }else{
    for(let j=0;j<20;j++)for(let i=0;i<6;i++){
      const u=(i+j*.31)/6,v=.02+j*.047
      const first=skin(u,v),second=skin(u+.02,v+.07),c=spline(path,v+.07)
      const tip=second.map((q,k)=>q+(q-c[k])*.14)
      mesh.tube(tint(style,.88+.22*Math.sin(i+j)),(x,y)=>fit(x,v+.07*y),[[...first,7],[...tip,.1]],1,{n:4,m:2,flat:.64})
    }
  }
}

export function makePlumes(mesh,id,hair){
  if(id==='GPT')ice(mesh)
  if(id==='Gemini'){
    ears(mesh)
    ponytail(mesh,hair)
  }
  if(id==='Claude')braid(mesh,hair)
  else tail(mesh,id)
}
