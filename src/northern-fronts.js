import {greenWall} from './greenwall.js'
import {District} from './fabric.js'

const graphite=0x343839,alloy=0x959389,bronze=0x544942,champagne=0xbcb6ad
const tint=[0x8aadb5,0xa6bbbd,0x9db5b6,0x839b9d,0xb9c6c4,0x9fa8a7]
const arc=[
  [108.351,-161.015],[108.462,-168.417],[108.294,-171.651],[108.051,-173.481],
  [107.505,-175.836],[106.677,-178.191],[105.933,-179.841],[105.18,-181.239],
  [104.487,-182.40],[103.506,-183.867],[102.165,-185.538],[100.905,-186.846],
  [99.441,-188.16],[97.506,-189.576],[95.613,-190.806],[94.47,-191.406],
  [92.727,-192.21],[90.771,-192.852],[88.608,-193.41],[86.442,-193.782],
  [84.153,-193.977],[83.001,-194.187],[78.39,-194.352]
]

function frontage(b,panes,section,height,base,band,doors=[],profile=0){
  const w=b.length,x=w*.5
  const z=profile?.103:.076,y=base+band,top=height-.24
  const step=w/panes,pitch=(height-base)/2
  b.box('plaster/solid',x,base+pitch,z-.073,w+.021,height-base,.115,profile?0xede6da:0xe2ded7,'FRL')
  let start=0
  for(let i=0;i<=doors.length;i+=2){
    const end=doors[i]??panes,len=(end-start)*step,u=(start+end)*step/2
    if(len>.01){
      b.box('stone',u,base+band*.5,z-.024,len+.012,band,.097,0x98958b,'FRLT')
      b.box('frame',u,y,z+.071,len+.022,.105,.179,champagne,'FTDRL')
    }
    if(end<panes)b.box('frame',step*(end+1),base+.015,z+.064,step*2,.03,.189,alloy)
    start=end+2
  }
  b.box('frame',x,top,z+.048,w+.022,.143,.171,alloy,'FDRL')
  const transom=base+(profile?3.053:2.651)
  for(let k=0;k<panes;k++){
    const u=step*(k+.5),bay=section+Math.floor(k/3),module=(k%3)/3+bay
    const left=doors.indexOf(k),door=left>=0
    const glassBase=door?base+.018:y
    const color=tint[(k+section)%tint.length]
    b.glass(u,(top+glassBase)*.5,z+.024,step-.041,top-glassBase,color,module,module+1/3,.026,.979,true)
    b.box('frame',u,transom,z+.063,step-.023,.071,.084,graphite,'FTD')
    if(!door&&profile){
      b.box('frame',u,base+1.534,z+.066,step-.024,.055,.079,bronze,'FTD')
      b.box('frame',u,base+1.561,z+.097,step-.029,.013,.061,alloy,'FT')
    }
    if(door){
      const grip=u+(left%2===0?1:-1)*(step/2-.141)
      b.box('frame',u,base+.121,z+.087,step-.042,.184,.093,alloy,'FTD')
      b.box('frame',u,base+1.284,z+.034,step-.036,.028,.012,0xb6c6bd,'F')
      b.box('frame',u,transom-.103,z+.096,step-.017,.131,.117,0x524f49,'FTD')
      b.box('frame',u,transom-.118,z+.158,.231,.083,.023,champagne)
      for(const v of [.953,1.421])b.box('frame/solid',grip,base+v,z+.092,.038,.043,.136,alloy)
      b.post('frame/solid',grip,base+1.184,z+.158,.023,.612,champagne,9)
    }
    const m=step*k
    b.box('frame/solid',m,(height+y)*.5,z+.044,.064,height-y,.122,graphite,'FRL')
    if(k%3===0){
      b.box('frame/solid',m,(top+y)*.5,z+.121,.057,top-y,.04,alloy,'FRL')
      if(!profile&&panes>8){
        b.box('frame/solid',m,base+pitch,z+.124,.208,height-base,.217,0x555959,'FRL')
        b.box('frame/solid',m,base+pitch,z+.238,.103,height-base,.02,alloy,'FRL')
      }
    }
  }
  b.box('frame/solid',w,(height+y)*.5,z+.05,.061,height-y,.132,graphite,'FRL')
}

function hoIuKwong(d){
  const h=16.813,base=12.17
  frontage(d.axis(34.411,-200.988,34.474,-166.896),28,22,h,base,.187,[7,8,21,22])
  for(const [i,c] of [[52.733,-202.764,36.174,-202.734],[76.531,-202.866,60.056,-202.815],
    [34.48,-166.887,50.95,-166.944],[62.092,-166.963,77.736,-167.007]].entries()){
    const b=d.axis(...c)
    frontage(b,14,45+i*8,i<2?h:15.638,base,.165,i<2?[6,7]:[3,4,10,11])
    if(i<2){
      for(let k=0;k<4;k++){
        const x=(k+.5)*b.length/4
        b.box('frame',x,15.573,.381,1.157,.092,.183,graphite)
        b.box('lamps',x,15.524,.393,1.046,.016,.116,0xfffae4,'FRLD')
      }
    }
  }
  const corridor=d.axis(0,0,1,0)
  for(const [x,z] of [[30.343,-196.32],[30.435,-193.55]]){
    const h=16.989
    corridor.post('frame',x,(base+h)*.5,z,.283,h-base,0xbfc3c0,24,.236)
    for(const y of [12.46,13.625,14.77,15.9,16.844]){
      const r=.289-.01*(y-base)
      corridor.post('frame',x,y,z,r,.023,0x5a5b5b,23)
    }
    corridor.post('frame',x,base+.117,z,.295,.235,0x6e7270,24)
    corridor.post('frame',x,h-.058,z,.263,.114,0xaeaca4,24,.292)
  }
  for(const [x,z] of [[47.342,-164.957],[65.708,-165.058]]){
    corridor.box('frame',x,13.921,z,.627,3.499,.598,0xaaa9a6)
    corridor.box('frame',x,12.255,z,.638,.179,.622,graphite)
    for(let k=0;k<3;k++)corridor.box('frame',x,12.401+1.123*k,z,.632,.015,.604,0x54575a)
  }
}

function realink(d){
  const base=12.15,top=17.151
  frontage(d.axis(89.426,-161.018,108.349,-161.014),16,81,top,base,.215,[1,2])
  for(let i=1;i<arc.length;i++){
    const b=d.axis(...arc[i-1],...arc[i]),w=b.length
    const clear=i<14||i>=20
    if(clear){
      frontage(b,Math.max(1,Math.round(w/1.265)),i+92,top,base,1.175,[],1)
      if(i===1){
        b.box('brick/solid',1.71,14.648,.158,3.416,4.988,.311,0xf7ede7,'FRL')
        b.box('frame',3.422,14.648,.256,.066,4.986,.216,bronze,'FRL')
      }
    }else{
      b.box('plaster/solid',w/2,14.648,.047,w+.052,4.991,.168,0xd0cbc1,'FRL')
      b.box('frame',.014,14.645,.133,.023,4.99,.01,0x746e66,'F')
      for(const y of [13.336,16.609])b.box('frame',w/2,y,.134,w+.013,.019,.009,0x736f6a,'F')
    }
    b.box('stone',w/2,12.246,.125,w+.053,.198,.11,0x93867c,'FRLT')
    if([2,6,10,14,20].includes(i)){
      b.box('pier/solid',.015,14.641,.059,.716,4.996,.673,0xede8d9,'FRL')
      b.box('plaster',.015,14.641,.371,.14,4.97,.088,0xa39990,'FRL')
      b.box('frame',.015,12.232,.059,.735,.165,.737,0x77746d)
    }
    if(i>1&&i<21&&i%3===1){
      b.box('frame',w/2,17.098,1.04,1.246,.092,.22,0x7c817d)
      b.box('lamps',w/2,17.048,1.042,1.185,.019,.149,0xffefd3,'FRLD')
    }
  }
}

export function northernFronts(scene,campus,maps,mobile=false){
  const d=new District('W and Realink · podium galleries',maps,[50,14,-206],[73,15,58])
  if(campus.getObjectByName('B366681852101063A0'))hoIuKwong(d)
  if(campus.getObjectByName('B366941850201063A0')){
    realink(d)
    greenWall(d,scene,maps,mobile)
  }
  return d.finish(scene,campus)
}
