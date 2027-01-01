import * as T from 'three'
import {crest} from './gate.js'
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
import {District} from './fabric.js'
import {ribbon,screens,colonnade} from './wings.js'
import {towerHall} from './towerhall.js'
import {openBay} from './arcades.js'

const azure=[0x85c1e4,0x7cb8d6,0x83b5ce,0x81aecc,0x84bad7]
const alloy=0x98a3a5
function curtain(b,y0,y1,depth=.135,cols=Math.max(1,Math.round(b.length/1.42)),rows=2,metal=alloy){
  const w=b.length/cols,h=(y1-y0)/rows,z=depth
  b.box('frame/solid',b.length*.5,(y0+y1)/2,depth-.036,b.length,y1-y0,.072,0x26363a,'FRLTD')
  for(let i=0;i<=cols;i++){
    const x=i*w
    b.box('frame',x,(y0+y1)*.5,z+.059,i%4?.048:.083,y1-y0,.132,metal,'FRL')
    if(i===cols)break
    for(let j=0;j<rows;j++){
      const y=y0+(j+.5)*h
      b.glass(x+w*.5,y,z+.021,w-.015,h-.021,azure[(i*3+j)%5],i/3,(i+1)/3,.051,.961)
    }
  }
  for(let j=0;j<=rows;j++)b.box('frame',b.length*.5,y0+j*h,z+.071,b.length+.07,.061,.16,metal,'FTD')
}

function clerestory(b){
  curtain(b,27.48,33.15,.17,Math.round(b.length/1.4),3,0xb6c1c4)
  const w=b.length
  for(const y of [28.71,31.10,33.12])b.box('frame',w/2,y,.22,w,.093,.44,0xd4dddd)
  b.box('frame',w/2,33.23,.52,w+.03,.134,1.39,0xd4dfde)
  for(let j=0;j<Math.round(w/.38);j++)b.box('frame',.19+j*.38,33.33,.59,.053,.078,1.41,0xd8e1e3,'FRLT')
}

function piers(b,n,base=15.79,end=28.76){
  const w=b.length/n
  const offset=.628
  for(let i=0;i<n;i++){
    const x=w*(i+.5),bay=w-.601
    const shade=[0xfffcf7,0xf5eddf,0xfdf7e9,0xf5f0eb][i%4]
    b.box('brick/solid',x,(base+end)/2,.289,bay,end-base,.78,shade,'FRLTD')
    b.box('frame',x,base+.025,.31,bay,.05,.796,0x5d4f43,'LFRD')
    b.box('frame',x,end-.044,.355,bay+.018,.093,.752,0xbeafa2,'FLRT')
    if(i===n-1)continue
    for(let j=0;j<4;j++){
      const left=x+w/2,y=base+1.62+j*3.24
      b.glass(left,y,.162,w-bay+.011,3.239,0x637783,.32,.58,.09,.88)
      b.box('plaster',left,y+1.416,.243,.595,.407,.205,0xf9f5e7,'FTD')
      b.box('frame',left,y,.23,.584,.057,.129,0x544a44,'FTD')
      b.box('frame',left,y-1.535,.217,.591,.073,.152,0x4b4340,'FTD')
    }
    b.box('frame',x+bay/2,(base+end)/2,offset-.136,.041,end-base,.201,0x6d4e3a,'LRF')
  }
}
function emblem(d,b,x,y,z,span){
  const origin=b.at(x,y,z)
  const base=new T.Matrix4().makeBasis(
    b.at(x+span,y,z).sub(origin),new T.Vector3(0,span,0),b.at(x,y,z+span*.67).sub(origin)
  ).setPosition(origin)
  const parts=[]
  for(let i=0;i<4;i++){
    const g=crest()
    g.deleteAttribute('uv')
    parts.push(g.rotateZ(i*Math.PI/2).applyMatrix4(base))
  }
  const geo=mergeVertices(mergeGeometries(parts),.00008)
  const m=new T.MeshStandardMaterial({color:0xa00b38,roughness:.327,metalness:.157})
  const sign=new T.Mesh(geo,m)
  sign.name='University emblem'
  sign.castShadow=sign.receiveShadow=true
  d.buildings.add(sign)
}
function librarySoffit(b){
  const metal=0xd2d0c9,joint=0x93908a,channel=0x6e6c68
  b.box('frame',4.35,15.956,3.932,8.722,.048,.067,metal,'FRLTD')
  b.box('frame',4.35,15.924,3.944,8.663,.013,.008,joint,'F')
  b.box('frame',4.35,15.15,3.921,8.716,.038,.058,metal,'FRLD')
  for(const x of [1.165,2.439,3.713,4.987,6.261,7.535]){
    if(Math.abs(x-4.35)>1.75)b.box('frame',x,15.547,3.945,.012,.749,.008,joint,'F')
    b.box('frame',x,15.139,2.084,.012,.012,3.68,joint,'D')
  }
  for(const z of [.405,1.229,2.351,3.141,3.856])b.box('frame',4.35,15.14,z,8.171,.015,.013,joint,'D')
  for(const s of [-1,1]){
    b.box('frame',4.35,15.128,1.79+s*.143,7.718,.034,.043,channel,'FDB')
    b.box('frame',4.35+s*3.835,15.128,1.79,.046,.034,.243,metal,'LDR')
    b.box('frame',4.35+s*3.999,15.116,2.023,.043,.054,3.702,metal,'RDL')
  }
  for(const x of [2.175,4.35,6.525])b.box('frame',x,27.69,3.427,.021,2.142,.012,0xacaeac,'F')
}

function library(scene,solid,maps){
  const d=new District('Pao Yue-kong Library',maps,[1,18.5,62],[34,28,50])
  const axis=(...p)=>d.axis(...p)
  const west=axis(18.05,32.88,17.82,107.33)
  openBay(solid,'B36582',16.7,21.31,51.77,60.32,11.16,28.73)
  piers(axis(18.056,32.93,17.99,51.90),6)
  piers(axis(17.978,60.14,17.824,107.38),15)
  piers(axis(69.38,32.78,18.04,32.84),16)
  piers(axis(29.41,113.38,69.91,73.05),18)
  piers(axis(69.99,73.02,70.05,61.64),4)
  piers(axis(69.94,53.61,80.33,43.27),5)
  const north=axis(69.42,32.76,18.01,32.84)
  const back=axis(29.48,113.37,69.95,73.02)
  screens(north,10.71,15.84,{depth:.035,size:4.23,doors:false,closed:true,stone:true,recessed:[7]})
  screens(back,8.83,15.85,{depth:.31,size:4.33,doors:false,closed:true,stone:true})
  colonnade(back,8.84,15.78,{radius:.233,inset:-.423,offset:1.03})
  for(const b of [
    axis(21.71,36.51,21.57,81.4),axis(21.59,91.4,21.74,108.71),axis(22.31,81.37,22.18,86.14),
    axis(22.18,86.14,24.96,87.02),axis(24.96,87.02,24.97,90.32),axis(24.97,90.32,21.63,91.46),
    axis(66.26,36.39,21.7,36.5),axis(66.18,71.35,66.26,36.41),
    axis(27.77,109.74,66.18,71.3),axis(22.88,109.75,27.82,109.72)
  ])clerestory(b)
  const portico=axis(18.02,32.97,17.985,51.91)
  screens(portico,11.3,15.82,{stone:true,arcade:true,doors:false})
  for(let j=0;j<3;j++){
    const x=2.38+6.31*j
    portico.post('pier/solid',x,13.546,.527,.25,4.51,0xfffefa,24)
    portico.post('frame',x,11.41,.527,.277,.2,0x74716e,24)
  }
  const recess=axis(66.21,61.35,66.24,50.42)
  recess.box('plaster',5.46,24.94,.128,10.94,2.14,.31,0xe6e6de)
  curtain(recess,26.01,27.55,.128,8,1,0x9b9e9e)
  const lower=axis(17.978,60.16,17.81,107.36)
  screens(axis(17.966,60.18,17.91,74.47),11.29,15.81,{stone:true,arcade:true})
  lower.box('plaster/solid',29.35,13.546,.081,30.26,4.53,.391,0xfffefd)
  lower.box('stone/solid',29.38,11.616,.278,30.26,.66,.195,0xadaea7)
  for(let i=0;i<11;i++)lower.box('frame',15.16+i*2.74,13.642,.283,.023,4.3,.012,0xbdb3ab,'F')
  lower.box('frame',28.39,15.792,.345,33.3,.096,.69,0x776e62,'FD')
  const lobby=axis(21.11,51.7,21.09,60.4)
  lobby.box('brick/solid',4.35,22.23,-.018,8.84,12.99,.258,0xa98b92)
  lobby.box('plaster',4.35,27.691,1.52,8.74,2.16,3.806,0xf7f7ef)
  lobby.box('frame',4.35,26.56,1.71,8.64,.129,3.519,0x697073)
  lobby.box('frame',4.35,15.55,1.86,8.69,.82,4.16,0xe8e6de)
  lobby.box('lamps',4.35,15.139,1.79,7.62,.036,.234,0xfff6df)
  librarySoffit(lobby)
  lobby.title('大 學 圖 書 館',4.35,15.695,3.974,3.46,.382,'#211f23')
  lobby.title('UNIVERSITY LIBRARY',4.35,15.366,3.975,3.03,.299,'#29222c')
  emblem(d,lobby,4.35,17.435,.143,2.066)
  for(const j of [.104,8.59]){
    lobby.box('brick/solid',j,19.913,1.66,.352,17.861,3.503,0xf4e6df)
    lobby.post('plaster/solid',j,13.49,3.114,.253,4.471,0xffffff,24)
  }
  west.box('frame',37.211,28.801,.364,74.37,.103,.856,0xd6d7cf)
  west.box('frame',37.211,15.84,.146,74.37,.066,.481,0x817961)
  const roof=axis(24.12,37.94,24.02,62.04)
  roof.box('plaster/solid',12.05,36.59,.158,24.26,5.37,.347,0xd7dad6)
  roof.box('frame',12.05,39.286,.157,24.33,.072,.42,0xabb0af)
  for(let j=0;j<4;j++){
    const x=.73+j*3.99
    roof.box('frame',x,36.57,-.074,.128,5.37,.158,0x827f76)
    if(j)for(const y of [34.21,36.64,39.07])roof.box('frame',x,y,-1.925,.128,.117,3.75,0xb2aea0)
  }
  emblem(d,roof,4.7,37.069,.338,1.79)
  roof.title('香港理工大學',12.65,37.52,.339,10.8,1.48,'#572b32')
  roof.title('THE HONG KONG POLYTECHNIC UNIVERSITY',13.17,36.12,.339,14.45,.927,'#443538')
  for(const c of [axis(27.77,43.64,27.77,51.54),axis(36.43,61.68,36.43,53.78)]){
    c.box('frame/solid',3.95,36.424,.053,7.91,4.18,.128,0x343e43)
    for(let j=0;j<16;j++)c.box('frame',3.96,34.47+.26*j,.205,7.85,.143,.23,0x64615b,'FTD')
  }
  const plant=axis(52.254,52.91,52.254,42.6)
  curtain(plant,35.67,38.12,.111,8,1,0x747e80)
  const access=axis(52.25,42.61,27.74,42.62)
  for(const x of [2.19,21.73]){
    access.box('frame/solid',x,35.136,.117,1.602,2.472,.28,0x53534e)
    for(const k of [-1,1]){
      access.box('frame',x+k*.378,35.13,.258,.743,2.352,.066,0x888c88)
      access.box('frame',x+k*.112,35.07,.334,.022,.349,.065,0xb5b6b0)
    }
  }
  return d.finish(scene,solid)
}

function stripOffice(b,first,levels,top,options={}){
  const {depth=.135,height=1.65,step=3.812,divider=false,title=false,base=first-2.05}=options
  const w=b.length
  for(let i=0;i<levels;i++){
    const y=first+step*i
    const lower=y+height/2
    const upper=i===levels-1?top:y+step-height/2
    ribbon(b,.006,w-.006,y,{depth,index:i,opening:height,module:1.162,style:'silver'})
    if(upper>lower){
      b.box('brick',w/2,(lower+upper)/2,depth*.62,w,upper-lower+.022,depth+.153,i%3===0?0xfbe8db:0xfcefe6,'FRLTD')
    }
    b.box('frame',w/2,lower+.057,depth+.108,w+.026,.146,.453,0xe3dfd6)
    b.box('frame',w/2,y-height/2-.046,depth+.066,w+.013,.127,.384,0x9d9990)
    if(!i)b.box('brick',w/2,(base+y-height/2)/2,depth*.61,w,y-height/2-base,depth+.168,0xfff8f4,'FRLTD')
  }
  b.box('frame',w/2,top+.045,depth,w+.12,.115,.415,0xd6d4d0)
  if(divider){
    b.box('frame',w/2,(top+base)/2,depth+.075,.807,top-base,.471,0x8b908f)
    b.box('frame',w/2,(top+base)/2,depth+.344,.686,top-base,.078,0xcac8bd)
    for(let i=0;i<levels;i++)b.box('frame',w/2,first+step*i-.933,depth+.298,1.088,.172,.502,0x8f8277)
  }
  if(title){
    b.box('brick',w/2,top+.171,depth+.17,w-.293,1.383,.493,0xfbf3ee)
    b.title('李  嘉  誠  樓        LI KA SHING TOWER',w/2,top+.225,depth+.449,28.34,1.09)
  }
}

function tower(scene,solid,maps){
  const d=new District('Li Ka Shing Tower',maps,[-3,20,44],[30,51,31])
  const axis=(...p)=>d.axis(...p)
  stripOffice(axis(-15.244,27.57,18.22,27.43),20.857,11,61.44,{height:1.86,divider:true,title:true,base:18.63})
  stripOffice(axis(18.249,27.424,18.19,15.46),20.857,11,61.44,{height:1.71,base:18.63})
  stripOffice(axis(-15.301,15.56,-15.24,27.55),20.857,11,61.44,{height:1.71,base:18.63})
  stripOffice(axis(19.76,-12.47,-17.24,-12.32),35.946,11,76.59,{divider:true,title:true,base:33.77})
  stripOffice(axis(-17.259,-12.3,-17.09,15.666),35.946,11,76.59,{height:1.51,base:33.77})
  stripOffice(axis(19.84,15.50,19.736,-12.43),35.946,11,76.59,{height:1.51,base:33.77})
  stripOffice(axis(-13.604,-1.22,-14.008,15.68),19.018,4,33.72,{base:16.96,depth:.17})
  curtain(axis(-14.01,15.682,-12.006,15.676),12.26,18.591,.173,2,3,0x445157)
  curtain(axis(14.129,15.598,16.448,15.59),12.26,18.591,.173,2,3,0x445157)
  towerHall(scene,solid,maps,d.probe)
  curtain(axis(-13.635,-1.224,-14.018,15.681),12.18,17.012,.225,12,2,0x374958)
  curtain(axis(10.175,-1.341,-13.588,-1.204),28.04,33.784,.225,18,2,0x3b4e52)
  const entry=axis(-13.995,15.71,16.40,15.608)
  for(let j=0;j<3;j++){
    const x=6.31+9.09*j
    entry.post('pier/solid',x,15.433,10.012,1.043,6.43,0xf8f9fa,40)
    entry.post('frame',x,12.461,10.012,1.088,.337,0x787769,32)
    entry.post('frame',x,18.498,10.012,1.075,.231,0xa59682,36)
    for(let k=0;k<5;k++)entry.post('frame',x,13.116+k*1.094,10.012,1.046,.014,0x817361,40)
  }
  entry.box('frame',15.04,18.429,.086,26.25,.366,.327,0x484d4e)
  entry.box('frame',15.39,17.425,.302,12.21,1.086,.181,0x40494a)
  entry.box('frame',15.39,17.954,.394,12.199,.014,.029,0xd3c8b1)
  entry.box('frame',15.39,16.894,.394,12.199,.019,.03,0x93867c)
  entry.title('李 嘉 誠 樓     LI KA SHING TOWER',15.39,17.425,.399,11.473,.76)
  const terrace=axis(-13.995,15.71,16.391,15.541)
  curtain(terrace,61.92,67.83,.242,24,2,0x636e70)
  for(const u of [-7.78,10.285])entry.post('pier',u+14,64.788,9.833,.378,6.323,0xf4f0e5,24)
  const terraceRail=axis(-15.05,27.31,18.029,27.157)
  for(let i=0;i<=27;i++)terraceRail.box('frame',terraceRail.length*i/27,62.745,.17,.042,1.084,.064,0x8a8178,'FRL')
  for(const y of [62.74,63.287])terraceRail.box('frame',16.55,y,.183,33.14,.049,.069,0xb6afa7)
  function curve(x,z,r,low,high,n,fn){
    const pt=i=>[x+Math.sin(low+(high-low)*i/n)*r,z+Math.cos(low+(high-low)*i/n)*r]
    for(let i=0;i<n;i++)fn(axis(...pt(i),...pt(i+1)),i)
  }
  curve(1.294,15.053,15.172,-Math.PI/2,Math.PI/2,48,(b,i)=>{
    const w=b.length
    for(const [y,h] of [[68.58,1.46],[74.04,1.606],[79.68,1.49],[85.26,1.37],[87.322,.75]]){
      b.box('brick',w/2,y,.115,w+.072,h,.259,0xb79f9b,'FTD')
    }
    for(const [y,h] of [[71.262,4.021],[76.893,4.13],[82.499,4.154],[86.414,1.076]]){
      b.glass(w/2,y,.204,w+.029,h,azure[Math.floor(i/2)%5],i/3,(i+1)/3,.016,.984)
      b.box('frame',0,y,.215,.044,h+.04,.083,0x627684,'FRL')
      for(const s of (h>2?[-.5,0,.5]:[-.5,.5]))b.box('frame',w/2,y+s*h,.224,w+.064,.136,.315,0x9ea5a7,'FTD')
    }
    b.box('frame',w/2,87.66,.13,w+.041,.078,.339,0xc5c8c3,'FTD')
  })
  curve(1.294,15.053,15.151,Math.PI/2,1.5*Math.PI,48,(b,i)=>{
    curtain(b,76.62,86.91,.18,1,5,0x71777a)
    b.box('brick',b.length/2,87.31,.124,b.length+.088,.75,.296,0xa99892,'FTD')
  })
  const sweep=(points,fn)=>{
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i]
      const n=Math.max(1,Math.round(Math.hypot(u-x,v-z)/1.1))
      const point=j=>[x+(u-x)*j/n,z+(v-z)*j/n]
      for(let j=0;j<n;j++)fn(axis(...point(j),...point(j+1)))
    }
  }
  sweep([[16.41,15.55],[16.42,14.69],[16.3,13.14],[16.03,11.61],[15.65,10.27],[15.09,8.81],[14.37,7.43],[13.52,6.13],[12.54,4.91],[11.44,3.81],[9.84,2.57]],b=>{
    curtain(b,12.19,18.13,.14,1,3,0x4f626c)
    for(let i=0;i<4;i++){
      const y=19.03+i*3.72
      b.glass(b.length/2,y,.23,b.length+.043,1.923,0x79a7b8,0,.35,.17,.88)
      b.box('brick',b.length/2,y+1.85,.16,b.length+.056,1.842,.26,0xfff2e9,'FTD')
      b.box('frame',b.length/2,y+.963,.26,b.length+.054,.153,.39,0xb4b4b2,'FTD')
      b.box('frame',0,y,.251,.052,2.097,.105,0x657278,'FRL')
    }
  })
  curtain(axis(9.84,2.57,9.84,-.04),12.19,33.71,.162,2,6,0x465c63)
  curtain(axis(10.2,-.04,10.2,-1.34),8.49,33.71,.162,1,7,0x465c63)
  curtain(axis(10.2,-1.34,17.55,-1.37),8.49,28.128,.13,6,6,0x435b65)
  const drum=[[17.55,-1.34],[15.6,-4.49],[12.96,-7.93],[11.06,-9.82],[8.39,-11.97],[6.81,-12.7],[4.25,-13.33],[2.85,-13.54],[1.4,-13.60],[-.66,-13.5],[-2.69,-13.01],[-4.63,-12.42],[-7.24,-10.96],[-9.19,-9.47],[-10.13,-8.42],[-10.94,-7.43],[-11.8,-5.91],[-12.95,-3.56],[-13.59,-1.15]]
  sweep(drum,b=>{
    curtain(b,8.49,28.128,.153,1,6,0x435b65)
    b.box('frame',b.length/2,28.14,.13,b.length+.03,.12,.58,0x969a97,'FTD')
  })
  return d.finish(scene,solid)
}
export function landmarks(scene,solid,maps){
  return [tower(scene,solid,maps),library(scene,solid,maps)]
}
