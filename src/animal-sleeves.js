import {Tailor,cloth,contrast,trim,hide,glove,metal,stripe,rib,seam,fur,thread,badge,sides,paw,tint,dark} from './animal-tailor.js'

function chevron(q,s,x,y){
  const p=q.p.length
  q.pad(trim,x,y,0,107,61,23,17,0)
  for(const k of sides)q.pad(tint(trim,.624),x+21*k,y-7,-11,49,13,8,5,0,0,k*21)
  q.turn(p,x,y,0,0,-90*s,0)
}
function crest(q,id,s){
  const y=-48,x=113*s
  if(id===0)chevron(q,s,x,y)
  else if(id===1||id===5||id===7||id===8||id===10){
    q.pad(id===1?trim:id===8?badge:contrast,x,y,0,135,99,21,23,0,-s*90)
    if(q.high)q.pad(id===1?trim:badge,s*124,y,0,99,19,8,6,0,-s*90)
  }else if(id===2||id===6||id===9){
    const c=id===9?trim:id===2?badge:contrast
    q.pad(c,x,y+14,0,166,127,44,32,0,-s*90)
    q.pad(id===9||id===2?hide:metal,s*133,y+16,0,113,62,20,16,0,-s*90)
    q.pad(id===9?trim:stripe,s*143,y+14,0,57,19,14,8,0,-s*90)
  }else{
    q.pad(hide,x,y,0,114,103,27,22,0,-s*90)
    for(let i=0;i<2;i++)q.pad(i?trim:stripe,s*127,y+5-20*i,0,71-17*i,13,9,6,0,-s*90)
  }
}
export function makeSleeve(quality,id){
  const q=new Tailor(quality)
  const color=id===4||id===7||id===8||id===10?contrast:cloth
  const rolled=[2,4,7,10].includes(id)
  q.puff(color,q.far?[[-360,131,140],[-240,205,218],[-46,243,252],[74,179,179],[96,72,64]]:
    [[-369,74,78],[-349,153,148],[-305,193,203],[-267,210,214],[-243,216,224],[-227,211,223],
      [-208,224,235],[-145,227,243],[-87,238,251],[-22,242,249],[7,238,237],[44,209,219],[81,153,149],[101,91,94],[108,28,29]],1.16,.927,q.steps(19,10))
  const band=id===0||id===2||id===3||id===6?stripe:id===7||id===8||id===10?badge:trim
  q.band(band,-161,239,255,id===0?42:31)
  if(q.detail){
    if(id===10){
      q.belt(cloth,[[0,-204,-119],[0,-145,-123],[0,-87,-125],[0,-12,-126],[0,54,-105],[0,82,-66]],116,19)
      for(const s of sides)q.pipe(trim,[[s*54,-199,-111],[s*55,-124,-121],[s*52,-13,-124],[s*43,51,-104]],6.4,q.steps(7,4))
    }
    if(rolled){
      q.band(tint(color,.791),-238,237,247,61)
      q.band(color,-226,243,252,28)
    }
    for(const s of sides)crest(q,id,s)
    if(q.high){
      q.arc(tint(color,.596),-134,233,248,0,0,3)
      q.collarStitch(tint(thread,.786),-152,243,258,0,48,.857,2.08)
      q.collarStitch(tint(band,.731),-171,241,258,0,48,.857,2.08)
      for(const s of sides){
        const path=q.panelLine(s*1.67,7,13,.88)
        q.cord(tint(color,.564),path,2.27,5)
        q.stitch(tint(color,1.11),q.panelLine(s*1.494,7,13,1.47),1.99,9.1)
      }
      q.pipe(tint(color,.522),[[0,72,77],[0,45,112],[0,-25,126],[0,-137,124]],2.82)
      q.stitch(tint(color,.601),[[0,-193,118],[0,-247,116],[0,-312,104]],2,9.4)
    }
  }
  return q.finish()
}

export function makeElbow(quality,id){
  const q=new Tailor(quality),bare=id===2||id===4||id===5
  const color=bare?fur:id===1||id===6?contrast:cloth
  const rolled=bare||id===6
  const w=bare?185:id===3?218:230
  q.puff(color,q.far?
    [[-258,118,123],[-151,w-13,w-12],[-17,181,191],[56,134,129]]:
    rolled?[[-258,96,96],[-247,134,134],[-229,148,150],[-209,w-21,w-17],[-188,w,w],[-153,w,w+4],
      [-129,w-8,w-7],[-86,w-3,w+1],[-46,w-12,w-11],[-16,159,163]]:
    [[-258,96,96],[-247,134,134],[-229,148,150],[-209,w-21,w-17],[-188,w,w],[-153,w,w+4],
      [-129,w-8,w-7],[-91,w-3,w+1],[-56,w-4,w],[-22,216,221],[21,193,196],[61,147,143],[83,73,68]],bare?.29:1.47,.913,q.steps(17,9))
  const fabric=id===1?contrast:rib
  q.loft(fabric,q.far?[[-313,91,95],[-281,163,169],[-209,189,193]]:
    [[-315,79,81],[-304,124,125],[-294,152,155],[-282,176,179],[-274,181,183],
      [-264,181,184],[-225,188,194],[-212,193,197],[-203,191,193],[-194,171,179]],q.steps(23,13,6),.966)
  if(q.detail){
    if(rolled){
      const cap=id===2||id===6?cloth:contrast
      q.puff(cap,[[-81,187,184],[-64,220,222],[-36,233,229],[0,221,226],[47,196,206],[78,149,148],[98,78,68],[102,34,35]],.93,.929,q.steps(17,9))
      q.band(tint(cap,.823),-68,236,237,39)
      q.band(cap,-63,244,244,22)
    }
    if(id===4){
      q.band(tint(seam,.93),-109,200,198,28)
      q.band(tint(seam,.87),-164,195,194,27)
    }else if(id===3){
      for(const s of sides){
        q.pad(hide,s*104,-102,0,127,156,25,21,0,-s*90)
        q.pad(stripe,s*117,-98,0,66,23,11,7,0,-s*90)
      }
      q.band(trim,-194,219,221,27)
    }
    if(!bare&&q.high){
      q.arc(tint(color,.587),-188,w,w,0,0,3.76)
      q.collarStitch(tint(thread,.648),-262,185,191,0,42,.962)
      q.collarStitch(tint(thread,.711),-216,196,199,0,42,.969)
    }
    if(bare)q.band(hide,-212,193,196,34)
    if(q.high){
      q.collarStitch(tint(fabric,.662),-242,191,195,0,35,.949,24)
      if(bare)q.collarStitch(tint(thread,.79),-214,197,201,0,42)
      if(!bare)for(const s of sides){
        const path=q.panelLine(s*1.826,3,rolled?7:10,.96)
        q.cord(tint(color,.582),path,2.51,5)
        q.stitch(tint(color,1.04),q.panelLine(s*1.671,3,rolled?7:10,1.61),1.94,9.27)
      }
    }
  }
  return q.finish()
}

function finger(q,c,s,i,peace,fist){
  const z=-51+34*i
  if(peace&&i<2){
    const side=i===0?-1:1,y=i===0?-214:-221
    const profile=[[y,6,6,42],[y+4,31,29,41],[y+15,41,41,38],[y+43,42,42,28],[-123,44,43,11],[-89,52,53,4],[-63,38,38,0]]
    q.loft(c,profile.map(([h,w,d,t])=>[h,w,d,z+side*t,s*5]),12,1)
    return
  }
  if(fist||peace){
    const y=[-111,-117,-113,-108][i],shift=1.32*(i-1.5)
    q.loft(c,[[y-39,16,17,z+shift,-s*25],[y-36,51,31,z+shift,-s*19],[y-28,88,39,z+shift,-s*16],
      [y-15,107,41,z+shift,-s*10],[y,116,41,z,-s*6],[y+8,113,38,z,-s*2,.736],
      [y+14,111,41,z,-s*2],[y+32,107,43,z,-s*5],[y+45,78,31,z,-s*9]],12,.814)
    return
  }
  const y=[-165,-173,-167,-151][i]
  const curl=[22,27,35,41][i],lean=(i-1.3)*4
  q.loft(c,[[y,12,12,z+lean,-s*curl],[y+4,27,24,z+lean,-s*(curl-1)],[y+13,39,35,z+lean,-s*(curl-6)],
    [y+22,42,36,z+lean,-s*(curl-16)],[y+29,42,35,z+lean*.71,-s*(curl-22),.794],
    [y+37,47,39,z+lean*.56,s*(23-curl*.67)],[-103,55,42,z,s*7],[-85,69,43,z,s*4],[-64,51,38,z]],12,.896)
}
export function makePaw(side,style){
  const q=new Tailor(1),s=side,peace=style==='peace',fist=style==='fist',bare=style==='bare'
  const c=bare?paw:glove
  const palm=fist||peace?[
    [-138,71,94,0,-s*13],[-126,101,134,0,-s*7],[-109,123,154],[-83,136,161],
    [-52,139,165],[-29,133,156],[-3,123,136],[21,116,118],[40,87,87],[58,48,47]
  ]:[
    [-125,45,96,0,-s*3],[-113,69,131],[-96,82,148],[-76,102,157],[-54,112,158],
    [-31,122,146],[-9,123,143],[10,118,129],[31,108,117],[51,82,91],[64,44,45]
  ]
  q.loft(c,palm,18,.898)
  for(let i=0;i<4;i++)finger(q,c,s,i,peace,fist)
  if(fist||peace){
    q.pipe(c,[[-s*24,-22,-39,36],[-s*45,-42,-57,35],[-s*59,-62,-51,32],[-s*65,-78,-29,29],
      [-s*69,-87,-4,26],[-s*66,-89,9,21],[-s*64,-89,17,11],[-s*61,-89,21,3]],29,12)
  }else{
    q.pipe(c,[[-s*17,-24,-33,38],[-s*33,-43,-64,35],[-s*49,-63,-71,29],[-s*54,-81,-67,26],
      [-s*55,-94,-59,23],[-s*53,-101,-52,16],[-s*52,-105,-45,5]],29,12)
  }
  if(bare){
    q.oval(tint(contrast,.795),-s*54,-67,2,14,61,76,10)
    for(let i=0;i<4;i++)q.oval(tint(contrast,.749),-s*(25+i*4),-133+3*i,-51+34*i,13,26,24,7)
  }else{
    const x=fist||peace?61:51
    q.pad(dark,s*x,-62,-1,112,74,21,22,-5,-s*90)
    q.pad(trim,s*(x+12),-62,0,87,51,15,17,-5,-s*90)
    q.pad(tint(trim,.691),s*(x+18),-66,0,53,8,4,4,-5,-s*90)
    const start=q.p.length
    for(const side of sides){
      q.stitch(tint(thread,.634),[[-37,-62+side*30,-11],[37,-62+side*30,-11]],1.466,7.3)
      q.oval(metal,side*33,-61,-19,7.66,7.66,3.42,6)
    }
    q.turn(start,0,-62,0,-5,-s*90,0)
    for(let i=start;i<q.p.length;i+=3)q.p[i]+=s*x*.001
  }
  return q.finish()
}
