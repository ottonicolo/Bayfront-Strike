import {fieldBody} from './suit-field.js'
import {SuitPart,cloth,fold,panel,weave,patch,strap,shade,rubber,pip,skin,carbon,nickel,steel,reflector,amber,white,clay,pale,pine,tone,thread,zipper} from './suit-geometry.js'

const signs=[-1,1],safety=tone(0xe57731,4),warm=tone(0xcabca1,4),hose=tone(0x272a2d,2)
function armor(q){
  const w=367,h=309,z=-127
  q.pouch(carbon,0,49,z,w,h,86)
  q.pouch(panel,0,61,z-26,w-26,h-25,55)
  for(const s of signs){
    q.strap(weave,[[146*s,-15,z-31],[144*s,133,z-35],[138*s,194,-84],[128*s,202,81]],52)
    if(q.detail){
      q.block(rubber,143*s,121,z-42,44,59,21,0,7*s)
      q.block(steel,143*s,126,z-56,33,15,7,0,7*s)
      q.block(pip,143*s,110,z-56,31,5,7)
    }
  }
  if(!q.far){
    if(q.high){
      for(const s of signs){
        q.stitch(thread,[[s*133,-19,z-52],[s*133,93,z-52]],1.13,4.8)
        q.stitch(thread,[[s*23,-63,z-58],[s*124,-63,z-58]],1.25,5.41)
        q.strap(weave,[[s*107,112,z-63],[s*113,169,-129],[s*129,201,-88],[s*128,237,-21]],45)
        q.block(carbon,s*112,163,-150,54,42,17,26)
        q.block(nickel,s*112,169,-158,41,13,6,26)
        q.block(steel,s*112,153,-150,34,4,4,26)
      }
      q.stitch(thread,[[-76,141,z-61],[76,141,z-61]])
      q.stitch(thread,[[-76,91,z-61],[76,91,z-61]])
    }
    q.block(carbon,0,116,z-56,168,64,7)
    q.block(patch,0,127,z-61,144,19,4)
    q.block(pip,0,105,z-61,96,8,5)
    if(q.high)for(let j=0;j<4;j++){
      const y=74-32*j
      q.block(weave,0,y,z-58,256,18,8)
      for(let i=-3;i<=3;i++)q.block(shade,i*35,y,z-63,5,18,2)
    }
    for(let i=0;i<4;i++){
      const u=253-i*19,v=55-i*45
      q.loft(i%2?weave:panel,[[v-26,u-19,31,z-74],[v-19,u,57,z-83],[v+9,u+18,62,z-85],[v+21,u-28,46,z-69]],q.tiny,.443,(p,t,j,x)=>{p.y-=10*Math.abs(x)})
      q.block(i===1?pip:nickel,0,v+3,z-117,u*.62,4,5)
      if(q.high)for(const s of signs)q.block(steel,s*(u*.5-17),v-11,z-109,8,8,6)
    }
    for(const s of signs){
      q.pouch(weave,s*144,-32,z-61,43,169,58)
      q.block(pip,s*145,-39,z-92,11,103,5)
    }
  }
}

function lifeline(q){
  for(const s of signs){
    const path=[[s*89,-129,-108,57],[s*97,-82,-117,72],[s*102,112,-135,83],[s*118,177,-85,75],[s*115,219,-11,69],[s*106,186,75,59],[s*96,110,116,44]]
    q.pipe(safety,path,61,q.tiny)
    q.block(pale,s*106,117,-213,85,102,12,17,0,s*5)
    q.block(white,s*106,85,-219,88,22,6,17,0,s*5)
    if(q.detail){
      q.pouch(safety,s*146,-62,-153,86,127,98)
      q.block(pale,s*146,-74,-204,75,48,5)
      q.block(strap,s*149,-29,-207,66,19,7)
      q.strap(weave,[[s*73,97,-202],[s*64,-64,-206],[s*61,-122,-182]],21)
      q.pipe(strap,[[s*71,177,-121],[s*71,115,-201],[s*58,89,-204],[s*41,33,-202],[s*43,-75,-198],[s*46,-125,-160]],4)
      q.stitch(thread,[[s*75,-69,-213],[s*73,89,-209]])
      q.stitch(thread,[[s*140,-91,-207],[s*172,-91,-207]])
      if(q.high){
        q.pipe(safety,[[s*140,-97,-134],[s*168,-33,-153],[s*172,48,-159],[s*160,116,-187],[s*147,161,-160]],5)
        q.stitch(thread,[[s*77,150,-211],[s*139,150,-206]])
        q.block(weave,s*103,123,-220,58,12,4,17,0,s*5)
        q.block(steel,s*146,-27,-212,36,18,9)
        q.block(pip,s*146,-27,-218,22,5,3)
      }
    }
  }
  for(const y of [-89,39]){
    const z=y>0?-229:-221
    q.block(weave,0,y,z,279,24,11)
    q.pouch(carbon,0,y,z-9,73,45,19)
    q.block(steel,0,y,z-19,39,31,8)
    q.block(pip,0,y,z-26,25,6,7)
    for(const s of signs)q.block(inkPanel,s*97,y,z-9,24,35,13)
  }
}
function patrol(q,k){
  const medic=k===6,color=medic?pale:fold
  q.loft(color,[[91,423,298,1],[131,444,304,0],[168,412,284,-1],[206,297,236,2]],q.size,.636,(p,t,i,u,v)=>{
    p.y+=48*Math.abs(u)*Number(i===0)
  })
  for(const s of signs){
    const z=-137
    q.pouch(medic?s===1?weave:pale:cloth,s*102,23,z,139,127,51)
    q.block(weave,s*102,68,z-26,127,25,13)
    q.block(medic?amber:weave,s*99,121,-150,152,37,32,0,10*s)
    q.block(medic?white:patch,s*99,121,-167,121,11,9,0,10*s)
    q.stitch(thread,[[s*102-52,75,-171],[s*102+52,75,-171]])
    if(q.high){
      q.block(weave,s*102,-101,-112,22,103,19,16,0,-s*26)
      q.block(zipper,s*102,-101,-123,6,87,7,16,0,-s*26)
      q.block(steel,s*85,-65,-137,9,16,8,12,0,-s*26)
      q.stitch(thread,[[s*45,35,-163],[s*45,-26,-163],[s*158,-26,-163],[s*158,35,-163]],1.38,6.8)
      q.pipe(weave,[[s*37,40,-160],[s*37,-18,-160],[s*47,-34,-161],[s*152,-34,-161],[s*166,-25,-160],[s*166,46,-160]],3.6)
      q.pipe(nickel,[[s*151,65,-166],[s*151,65,-173]],4.73,7)
      q.pipe(strap,[[s*85,-64,-138],[s*95,-65,-141],[s*107,-87,-133],[s*112,-92,-131]],3.6)
    }
    if(medic){
      q.block(s===1?white:carbon,s*102,7,z-30,61,18,7)
      q.block(s===1?white:carbon,s*102,7,z-31,18,63,8)
    }else if(q.detail){
      q.block(carbon,s*70,48,z-34,10,26,6)
      for(let i=0;i<3;i++)q.block(s===1?shade:patch,s*102,30-i*15,z-27,98,6,4)
    }
    q.strap(weave,[[s*176,-86,-94],[s*173,118,-117],[s*151,181,-92],[s*136,225,62]],23)
    q.block(pip,s*103,42,z-32,88,7,6)
  }
  q.block(weave,0,20,-156,22,337,13)
  q.block(zipper,0,21,-164,5,325,6)
  q.block(pip,0,158,-169,12,36,8)
}
function expedition(q){
  for(let j=0;j<6;j++){
    const w=394+48*Math.sin(j*.51)
    const y=-138+j*56
    q.loft(j%2?cloth:fold,[[y,w-28,302],[y+14,w,332],[y+44,w,332],[y+59,w-26,301]],q.size,.76,(p,t,i,u,v)=>{p.y+=t<Math.PI?u*8:-u*8})
  }
  q.loft(weave,[[158,343,280],[206,353,312,24],[244,273,261,24]],q.size,.78)
  q.arc(patch,231,311,282,27,0,6.3)
  q.block(strap,0,25,-171,39,317,23)
  q.block(pip,0,17,-185,8,269,5)
  for(const s of signs){
    q.strap(fold,[[s*131,-124,-131],[s*146,115,-143],[s*135,213,-86],[s*127,211,91]],32)
    q.block(weave,s*77,-45,-160,34,134,12,0,11*s,-s*23)
    q.block(zipper,s*77,-45,-169,7,118,6,0,11*s,-s*23)
    q.block(steel,s*66,-7,-171,11,28,5,0,11*s,-s*23)
    q.stitch(thread,[[s*139,-114,-151],[s*145,91,-148]])
  }
}

function flight(q,dive){
  for(const s of signs){
    if(dive){
      const side=[[s*149,-154,-53],[s*161,-63,-84],[s*177,48,-98],[s*156,124,-111],[s*87,183,-111],[s*63,215,-118]]
      if(q.high){
        q.pipe(weave,[[s*37,148,-139],[s*79,113,-131],[s*93,78,-136],[s*101,11,-134],[s*117,-12,-118],[s*146,-31,-97]],4.61)
        q.pipe(weave,[[s*89,-32,-122],[s*67,-114,-111],[s*56,-172,-116]],3.4)
        q.stitch(thread,[[s*144,-15,-101],[s*114,-2,-122],[s*103,13,-135]],1.47)
        q.block(steel,s*28,87,-165,4,12,4)
        q.block(pip,s*149,-81,-98,12,39,9,0,s*17,-s*7)
      }
      q.pipe(inkPanel,side,9)
      q.pipe(pip,side.map(([x,y,z])=>[x,y,z-7]),3.1)
      q.pipe(fold,[[s*177,88,81],[s*159,128,98],[s*124,186,98],[s*71,219,109]],5.4)
    }else{
      q.pouch(fold,s*97,-72,-103,124,153,56)
      q.block(weave,s*97,-34,-139,117,36,19,0,0,-s*29)
      q.block(nickel,s*97,-35,-151,9,9,4)
      q.block(weave,s*96,94,-138,121,52,23)
      q.block(strap,s*96,97,-149,110,22,8)
      q.block(pip,s*96,98,-154,74,6,6)
      q.stitch(thread,[[s*96-47,76,-152],[s*96+47,76,-152]])
      q.stitch(thread,[[s*98-45,-133,-132],[s*98+45,-133,-132]])
      if(q.high)q.strap(weave,[[s*171,-130,-63],[s*182,-19,-72],[s*177,111,-82]],18)
    }
  }
  if(dive){
    q.loft(rubber,[[199,247,211],[264,219,193],[288,175,170]],q.size)
    q.arc(pip,249,234,237,-2,0,4)
    q.block(weave,0,86,-158,75,23,14)
    q.block(patch,0,89,-165,52,6,7)
  }else{
    const seam=[[0,-160,-125],[0,-67,-136],[0,35,-156],[0,128,-146],[0,187,-124],[0,217,-122]]
    q.strap(weave,seam,33)
    q.pipe(zipper,seam.map(([x,y,z])=>[x,y,z-6]),3.51,7)
    q.loft(weave,[[-202,381,227],[-173,398,241],[-147,381,247]],q.size,.74)
    if(q.high)for(let i=0;i<4;i++)q.arc(strap,-184+i*9,398,246,0,0,2.1)
  }
}

export function makeBody(quality,k=0){
  const q=new SuitPart(quality)
  if(k===0)return fieldBody(q)
  q.loft(skin,[[147,186,146,3],[238,142,128,-12],[334,132,132,-6],[385,124,115,8]],q.tiny,.917)
  const fit=k===7,fill=k===4
  const rows=[[-213,368,229,4,0,.68],[-186,362,235,-2,0,.766],[-128,346,229,6],[-102,347,241,2],[-36,378,265,-2],[51,415,288,-5],[126,426,272,5],[173,441,228,2],[208,428,196,0],[232,319,176,7],[252,162,142,7]]
  for(const row of rows)row[1]*=fit?.94:fill?1.03:1
  q.drape(fit?weave:k===6?pale:cloth,q.far?rows.filter((r,i)=>[0,3,5,7,9].includes(i)):rows,fit?.26:.967,.785)
  q.loft(k===1?amber:weave,[[174,273,234,2],[224,283,243,1],[263,266,211,-4],[306,230,201,-4],[313,181,171,-2]],q.size,.824,(p,t,i,u,v)=>{
    p.y-=(i>1?24:9)*v+9*u
    p.z+=Math.sin(t*3+i*2.278)*3
  })
  if(q.detail){
    q.loft(strap,[[285,259,219,-4],[307,248,211,-4],[314,237,208,-4]],q.size,.845,(p,t,i,u,v)=>{
      p.y-=31*v+11*u+4*Math.sin(4*t)
    })
    q.block(shade,15,232,-119,25,64,13,-11,7,14)
    q.block(nickel,8,250,-131,17,28,8,-12,7,14)
    q.block(pip,9,251,-137,7,13,6,-12,7,14)
    if(q.high){
      q.pipe(weave,[[-102,247,-73],[-55,225,-108],[16,208,-119],[65,228,-99],[109,251,-64]],5.1)
      q.pipe(strap,[[-117,244,58],[-85,247,96],[-44,256,111],[0,258,116],[44,256,111],[85,245,96],[117,244,54]],4.1)
      q.pipe(thread,[[-103,313,53],[-55,324,97],[0,329,107],[50,324,100],[110,303,57]],1.83)
      q.pouch(weave,0,241,119,105,49,11)
      q.block(patch,0,245,126,47,9,5)
      q.stitch(thread,[[-41,224,126],[41,224,126]])
      for(const s of signs){
        q.strap(weave,[[s*178,-111,63],[s*173,50,92],[s*151,138,103]],32)
        q.block(steel,s*164,6,97,41,26,23)
      }
    }
    for(const s of signs){
      q.strap(weave,[[s*153,158,-115],[s*144,212,-99],[s*136,238,-13],[s*136,216,83],[s*137,169,108]],53)
      q.block(carbon,147*s,198,-100,54,41,32,-22,8*s)
      q.block(patch,149*s,214,-105,43,19,31,-32,8*s)
    }
  }
  if(k===3)armor(q)
  if(k===1)lifeline(q)
  if(k===2||k===6)patrol(q,k)
  if(k===4)expedition(q)
  if(k===5||k===7)flight(q,k===7)
  if(q.detail)for(const s of signs){
    q.strap(shade,[[s*138,-111,84],[s*122,41,136],[s*121,154,123],[s*126,213,26],[s*121,212,-63],[s*123,132,-143]],43)
    q.block(steel,s*141,220,-81,55,14,33,21,8*s)
    q.block(patch,s*128,147,126,66,43,12,0,15*s)
    if(q.high){
      q.pipe(thread,[[s*157,151,-121],[s*150,194,-107],[s*143,222,-82],[s*144,238,-34],[s*144,234,11]],2.47,5)
      q.pipe(nickel,[[s*165,194,-111],[s*165,194,-121]],5,8)
      q.pipe(strap,[[s*181,32,-88],[s*167,-45,-79],[s*152,-114,-81],[s*126,-186,-94]],4.8)
      q.pipe(steel,[[s*193,-28,-42],[s*207,96,-31],[s*198,133,-29]],2.3)
      q.block(carbon,s*155,102,-111,48,42,24,12,0,-s*8)
      q.block(steel,s*160,106,-126,33,17,7)
      q.block(patch,s*159,106,-131,8,12,5)
      for(let j=0;j<7;j++)q.block(steel,s*193,-37+j*14,21,11,8,7)
    }
  }
  return q.finish()
}

function pockets(q,side,z,y,width,height,color){
  const x=side*(width*.5+4)
  q.pouch(color,x,y,z,width,height,49)
  q.block(weave,x,y+height*.274,z+23,width-4,height*.281,12)
  q.block(strap,x,y-6,z+25,22,height-36,11)
  q.block(carbon,x,y+height*.102,z+34,29,23,12)
  if(q.high){
    q.block(nickel,x,y+height*.102,z+42,21,5,2)
    q.stitch(thread,[[x-width*.419,y+height*.38,z+30],[x+width*.419,y+height*.38,z+30]])
    q.stitch(thread,[[x-width*.411,y-height*.408,z+27],[x+width*.41,y-height*.408,z+27]])
    const w=width*.5-6,h=height*.5-7
    q.pipe(steel,[[x,y-height*.25,z+30],[x,y-height*.25,z+37]],5.9,8)
    for(const s of signs){
      q.stitch(thread,[[x+s*(w-6),y-1,z+26],[x+s*(w-6),y-h+7,z+26]],1.43,6.8)
      q.block(nickel,x+s*(w-11),y+height*.254,z+30,9,6,5)
    }
    q.pipe(shade,[[x-w,y+h,z+24],[x-w,y-h,z+22],[x+w,y-h,z+22],[x+w,y+h,z+24]],2.1,5)
  }
}
function lights(q,w,y,z,bright=false){
  q.block(inkPanel,0,y,z,w,54,13)
  q.block(bright?reflector:patch,0,y+9,z+8,w-14,15,6)
  q.block(pip,0,y-11,z+8,w*.52,8,6)
  if(q.high){
    for(const s of signs){
      q.block(nickel,s*(w*.5-12),y-9,z+9,6,6,7)
      q.block(steel,s*(w*.5-28),y-9,z+9,11,5,7)
    }
  }
}
const inkPanel=tone(0x202932,0,.218,.543)
const brushed=tone(0xb8b8ad,0,.671,.381),cylinder=tone(0xb8c7cc,0,.383,.413)
const nautical=tone(0x228e91,2),sunset=tone(0xd98337),medical=tone(0xb24435)
function lacing(q,x,w,y,h,z,color){
  for(let i=0;i<4;i++)for(const s of signs){
    const a=y+h*(.5-i*.25),b=a-h*.25
    q.pipe(color,[[x+s*w,a,z],[x,b+h*.125,z+3+s*2], [x-s*w,b,z]],3.41,6)
    if(q.high){
      q.pipe(nickel,[[x+s*w,a,z-9],[x+s*w,a,z+1]],5.8,9)
      q.block(weave,x+s*w,a,z-8,27,18,8)
    }
  }
}
function harness(q,w,y,z){
  q.block(strap,0,y,z,w,30,12)
  q.pouch(carbon,0,y,z+8,54,42,19)
  q.block(nickel,0,y,z+18,34,27,6)
  q.block(weave,0,y,z+23,21,14,5)
  if(q.high)for(const s of signs){
    q.block(shade,w*.428*s,y,z+7,24,41,9)
    q.stitch(thread,[[s*33,y+10,z+7],[s*w*.37,y+10,z+7]])
    q.stitch(thread,[[s*33,y-10,z+7],[s*w*.37,y-10,z+7]])
  }
}
function bagFrame(q,k){
  if(q.far)return
  const w=k===7?174:k===0?227:257
  q.pouch(weave,0,16,137,w+10,338,81)
  for(const s of signs){
    const a=w*.45*s
    q.pipe(strap,[[a,-142,128],[a,-53,161],[a,113,165],[a,164,136],[s*117,211,84],[s*128,218,8]],17,q.tiny)
    if(q.high){
      q.pipe(thread,[[a,139,149],[a,171,143],[s*118,215,86],[s*128,224,8]],2.7)
      q.block(carbon,a,144,162,56,53,32)
      q.block(nickel,a,147,177,36,18,7)
      q.pipe(weave,[[s*138,-76,69],[s*161,-103,92],[a,-91,152]],17)
    }
  }
}

function daypack(q,tall,medic){
  const w=tall?283:medic?269:246,h=tall?399:medic?352:371
  const fabric=medic?medical:tall?pine:cloth
  const rows=[[-h*.494,w*.817,112,198,0,.71],[-h*.424,w*.983,157,194],[-95,w,159,195],[51,w*.986,167,190],[h*.327,w*.936,148,189],[h*.429,w*.886,146,181],[h*.47,w*.762,121,177]]
  q.drape(fabric,rows,.557,.413)
  q.pouch(medic?medical:tall?fold:weave,0,h*.395,216,w*.96,tall?96:83,129,.23)
  q.arc(strap,h*.33,w*.987,139,218,0,4.7,.13,.87,.44)
  for(const s of signs){
    const x=s*(w*.5-37)
    q.block(weave,x,41,269,23,h*.627,15)
    q.pouch(carbon,x,h*.28,282,42,48,24)
    q.block(nickel,x,h*.295,294,29,11,7)
    if(!tall)pockets(q,s,277,medic?-106:-99,w*.425,medic?107:142,medic?medical:fold)
    if(q.high){
      const edge=w*.5*s
      q.pipe(tall?clay:strap,[[s*77,h*.374,276],[x,h*.302,272],[edge*.888,63,267],[edge*.931,-61,274],[edge*.875,-h*.39,259],[x,-h*.431,247]],4.1)
      q.stitch(thread,[[x-7,92,279],[x-7,0,279],[x-7,-36,279]])
      q.stitch(thread,[[x+6,92,279],[x+6,0,279],[x+6,-36,279]])
      q.pipe(steel,[[x,h*.261,293],[x,h*.261-16,300],[x+9*s,h*.261-36,303],[x,h*.261-42,303],[x-9*s,h*.261-36,303],[x,h*.261-16,300]],3.12,6)
      q.stitch(thread,[[s*49,h*.36,282],[s*68,h*.395,282],[s*95,h*.4,282]],1.21)
      q.pipe(zipper,[[edge*.782,h*.393,172],[edge*.928,108,189],[edge*1.03,44,194],[edge*1.036,-132,193]],3.41)
      q.pouch(tall?pine:weave,edge*1.036,-72,195,60,166,99,.149)
      q.pouch(weave,edge*1.036,-22,194,70,48,104)
      q.block(steel,edge*1.045,-14,247,29,17,8)
      for(let j=0;j<4;j++)q.block(strap,s*(w*.5),75-j*37,184,22,13,126)
      q.stitch(thread,[[edge*.854,132,272],[edge*.708,147,282],[s*52,162,282]])
    }
  }
  q.pipe(weave,[[-58,h*.48,193],[-44,h*.555,197],[44,h*.555,197],[58,h*.48,193]],9)
  if(tall){
    q.pipe(warm,[[-176,-173,231],[176,-173,231]],53,q.size)
    for(const s of signs){
      q.pipe(strap,[[s*97,-173,231],[s*127,-173,231]],56,q.size)
      q.block(steel,s*113,-179,288,33,26,8)
      if(q.high)for(let i=1;i<=4;i++)q.pipe(i%2?strap:warm,[[s*(176+i),-173,231],[s*(177+i),-173,231]],51-i*8,14)
    }
    q.pouch(weave,0,4,269,151,227,27)
    lacing(q,0,68,9,192,285,shade)
    q.arc(clay,147,259,134,215,0,2.6,.22,.78,.32)
  }else if(medic){
    q.pouch(medical,0,32,264,189,143,34)
    q.block(white,0,36,283,31,92,10)
    q.block(white,0,36,284,86,31,10)
    if(q.high){
      q.pipe(zipper,[[-84,-23,273],[-86,72,277],[-67,96,277],[70,96,277],[83,76,275],[83,-23,277]],3.1)
      q.stitch(thread,[[-74,-23,281],[74,-23,281]])
    }
  }else{
    q.pouch(fold,0,28,266,w*.657,139,43,.18)
    for(let i=0;i<4;i++){
      const y=-13+28*i
      q.block(weave,0,y,288,143,18,11)
      if(q.high){
        for(let k=-2;k<=2;k++)q.block(strap,k*29,y,294,5,18,4)
        q.stitch(thread,[[-64,y+6,295],[64,y+6,295]])
        q.stitch(thread,[[-64,y-6,295],[64,y-6,295]])
      }
    }
    harness(q,w*.941,37,299)
  }
  lights(q,w*.461,h*.413,281)
}

function air(q){
  q.pouch(carbon,0,9,155,289,356,99)
  for(const s of signs){
    const x=s*66
    q.loft(cylinder,[[-168,62,61,226,x],[-161,92,94,226,x],[-148,110,110,226,x],[-130,121,121,226,x],[111,121,121,226,x],[132,116,116,226,x],[149,94,93,226,x],[161,54,54,226,x],[167,37,37,226,x]],q.size,1)
    q.pipe(steel,[[x,157,226],[x,194,226]],18,q.tiny)
    q.pipe(brushed,[[x-22,187,226],[x+22,187,226]],13,q.tiny)
    q.pipe(rubber,[[x+s*22,187,226],[x+s*30,187,226]],14,q.tiny)
    q.pipe(hose,[[x,179,218],[x,226,191],[s*148,202,134],[s*162,173,16],[s*160,149,-92]],9,9)
    for(const y of [-96,64]){
      q.pipe(weave,[[x,y-16,226],[x,y+17,226]],63,q.size)
      if(q.high)q.pipe(steel,[[x,y-11,226],[x,y-7,226]],64,q.size)
    }
    if(q.high)for(const y of [-140,-120,124,135])q.pipe(titanium,[[x,y,226],[x,y+3,226]],y===-120?61:59,q.size)
    q.pipe(weave,[[s*109,-134,210],[s*142,-124,190],[s*138,119,189],[s*97,143,173]],9)
  }
  for(const y of [-96,64])harness(q,181,y,288)
  q.pipe(brushed,[[-74,186,229],[74,186,229]],10,8)
  q.pipe(steel,[[0,179,229],[0,179,249]],29,q.tiny)
  q.pipe(white,[[0,179,248],[0,179,252]],22,q.tiny)
  q.block(rubber,0,183,253,3,23,5,0,0,28)
  lights(q,121,114,284)
}

function hydro(q){
  q.loft(weave,[[-182,133,81,175],[-157,202,133,181],[-72,183,151,188],[34,201,167,188],[111,223,166,191],[158,198,137,181],[181,151,94,173]],q.size,.712)
  q.pouch(nautical,0,28,239,147,262,82,.237)
  q.pipe(nautical,[[-57,122,236],[-88,191,183],[-163,188,162],[-177,76,198],[-143,-21,215]],9,9)
  q.pipe(steel,[[-144,-13,213],[-134,-44,219]],12,8)
  for(const s of signs){
    q.pipe(nautical,[[s*64,-156,206],[s*82,-114,243],[s*87,61,244],[s*96,125,243]],15,8)
    q.pipe(pip,[[s*91,62,257],[s*86,-37,258],[s*81,-116,256]],3.5)
    q.block(carbon,s*65,62,278,23,37,17)
  }
  lacing(q,0,57,-28,139,282,inkPanel)
  lights(q,138,116,281)
}
export function makePack(quality,k){
  const q=new SuitPart(quality)
  if(q.far){
    q.pouch(k===6?pale:weave,0,22,178,266,351,124)
    lights(q,194,104,241)
    return q.finish()
  }
  bagFrame(q,k)
  const high=q.high
  if(k===0||k===4||k===6)daypack(q,k===4,k===6)
  else if(k===2)air(q)
  else if(k===7)hydro(q)
  else if(k===1){
    q.pouch(pine,0,18,176,262,344,129)
    q.pouch(carbon,0,53,238,221,236,60)
    q.pouch(pine,0,46,273,194,153,16)
    q.pipe(carbon,[[82,164,189,10],[88,309,169,6],[95,446,163,3.3]],7,7)
    q.block(patch,95,431,163,10,32,10)
    q.pipe(weave,[[-118,126,188],[-153,60,223],[-153,-86,255],[-88,-111,257]],12)
    for(let i=-5;i<=5;i++)q.block(i===4?pip:weave,i*15,68,282,6,73,11)
    if(high)for(let i=0;i<8;i++)q.pipe(carbon,[[-150,i*14-63,249],[-150,i*14-55,249]],17,8)
    for(const s of signs){
      q.pipe(steel,[[s*62,119,255],[s*62,120,289]],22,q.tiny)
      pockets(q,s,239,-112,106,113,fold)
      q.pipe(nickel,[[s*68,123,289],[s*68,123,294]],5,7)
    }
    harness(q,247,-8,282)
    lights(q,176,166,247)
  }else if(k===3){
    q.loft(carbon,[[-184,182,124,195],[-159,238,141,196],[-37,283,146,181],[86,334,136,196],[164,315,126,200],[187,177,106,181]],q.size,.512)
    q.loft(panel,[[-155,114,81,239],[-113,174,88,240],[47,211,87,237],[128,273,83,226],[164,166,61,214]],q.size,.443)
    for(const s of signs){
      q.pipe(steel,[[s*85,-126,264,14],[s*91,31,272,20],[s*139,117,253,22]],13,6)
      q.pipe(pip,[[s*88,-114,279],[s*96,23,291],[s*133,114,274]],5.3,6)
      q.block(weave,s*138,9,201,41,168,94,0,0,-s*9)
      if(high)for(let n=0;n<5;n++)q.block(steel,s*(131+n*3),-57+n*31,249,26,13,9,0,0,-s*9)
    }
    q.pipe(inkPanel,[[0,4,264],[0,4,288]],81,6)
    q.pipe(nickel,[[0,4,287],[0,4,293]],67,6)
    q.pipe(weave,[[0,4,292],[0,4,298]],63,6)
    q.pipe(pip,[[0,4,298],[0,4,301]],31,6)
    lights(q,158,126,271,true)
  }else{
    q.pouch(weave,0,12,172,311,349,115)
    q.drape(sunset,[[-156,227,101,196],[-127,271,129,209],[-66,296,141,201],[64,304,145,205],[143,271,132,195],[167,221,108,196]],.91,.476)
    for(const s of signs){
      const path=[[s*103,-156,253],[s*62,-118,281],[s*29,-66,282],[s*29,51,285],[s*127,165,247]]
      q.strap(weave,path,46)
      q.pipe(pip,path.map(([x,y,z])=>[x,y,z+6]),2.8,5)
      q.pouch(carbon,s*87,115,273,53,41,21)
      q.block(nickel,s*87,116,287,38,13,8)
      q.strap(medical,[[s*21,0,295],[s*19,-67,283],[s*27,-120,290]],23)
      q.pipe(fold,[[s*131,-137,247],[s*154,-13,213],[s*140,135,227],[s*90,197,163],[s*60,203,146]],9,7)
    }
    harness(q,90,14,292)
    lights(q,123,77,281)
  }
  return q.finish()
}
const titanium=tone(0x6b7b80,0,.563,.418)
