import {SuitPart,cloth,fold,panel,weave,patch,strap,shade,rubber,pip,carbon,nickel,steel,amber,white,silk,pale,tone,thread} from './suit-geometry.js'
import {jersey} from './suit-field.js'

const signs=[-1,1],sole=tone(0x202329,0,.06,.9),toecap=tone(0x343b3e,0,.063,.656)
const piping=tone(0xd6cadf,15,.022,.511),inset=tone(0xd5c9e0,16,.031,.636)
function cuff(q,c,y,w,d,h,z=0,x=0){
  q.loft(c,[[y-h*.5,w,d,z,x,.83],[y+h*.5,w,d,z,x]],q.high?18:q.far?6:8,.79)
}
function beltClip(q,x,y,z,small){
  q.block(carbon,x,y,z,small?31:51,31,14)
  q.block(steel,x,y,z+Math.sign(z)*8,small?25:41,13,6)
  if(q.high)q.block(nickel,x,y,z+Math.sign(z)*12,small?16:31,6,3)
}
export function makePelvis(quality){
  const q=new SuitPart(quality)
  q.drape(inset,[[-82,174,142,17],[-41,309,212,13],[11,375,252,11],[87,392,239],[123,363,211],[162,333,198]],.49,.814)
  cuff(q,rubber,95,385,262,57)
  if(q.detail){
    cuff(q,strap,97,403,266,39)
    q.block(fold,0,-5,-109,38,128,12,4)
    q.block(strap,0,31,-118,4,67,8)
    q.block(weave,0,96,139,116,45,19)
    q.block(patch,0,99,150,77,12,9)
    for(const s of signs){
      q.pouch(fold,s*82,-2,108,129,97,51)
      q.block(weave,s*82,24,132,111,21,12)
      q.block(shade,s*81,8,138,17,21,7)
      q.stitch(thread,[[82*s-51,25,139],[82*s+51,25,139]])
      q.block(shade,113*s,97,-113,26,72,16,0,16*s)
      q.block(shade,108*s,97,115,28,72,17,0,-s*16)
      q.pouch(fold,177*s,42,11,63,127,112)
      q.block(weave,205*s,63,11,15,42,99)
      q.block(pip,214*s,60,11,9,9,78)
      if(q.high){
        q.block(nickel,185*s,85,-58,38,33,14)
        for(let j=0;j<4;j++)q.block(rubber,s*(j*12+47),99,-131,7,30,6,0,s*6)
      }
    }
  }
  q.pouch(carbon,0,94,-135,117,62,25)
  if(q.high){
    q.pouch(steel,0,94,-147,99,49,7)
    q.pouch(rubber,0,94,-151,79,41,9)
    q.block(patch,0,95,-165,23,5,3)
    for(const s of signs){
      q.block(pip,43*s,94,-151,8,29,6)
      q.pipe(weave,[[98*s,82,-119],[112*s,75,-123],[125*s,82,-114]],2.1,5)
      q.block(steel,113*s,114,-123,15,8,5,0,16*s)
      q.stitch(thread,[[147*s,110,-102],[165*s,110,-88],[184*s,110,-65]])
      q.stitch(thread,[[146*s,83,-102],[165*s,83,-88],[184*s,83,-65]])
      q.pipe(inset,[[s*53,63,-121],[s*70,36,-113],[s*120,15,-104],[s*153,-6,-77]],3.8,5)
      q.stitch(thread,[[51*s,3,135],[62*s,-13,135],[91*s,-13,135],[113*s,-7,135]])
    }
  }
  beltClip(q,0,95,-151)
  return q.finish()
}

export function makeUpper(quality,k=0){
  const q=new SuitPart(quality)
  const rows=[[-369,83,97],[-336,136,146],[-304,147,150],[-276,141,148],[-254,149,148],[-237,157,158],[-195,159,163],
    [-152,161,167],[-119,165,170],[-89,169,173],[-49,174,177],[-18,178,182],[5,180,182],[24,176,179],
    [41,163,167],[56,147,151],[67,129,130],[76,107,106],[83,86,85],[88,62,61],[91,38,37],[92.3,19,18],[92.7,2,2]]
  const cuts=q.high?rows:rows.filter((_,i)=>(q.far?[0,3,10,16,19]:[0,1,3,4,5,9,11,13,15,17,19,22]).includes(i))
  const sections=q.high?23:q.size,seams=[[],[]]
  q.loft(k===7?strap:k===6?pale:k?cloth:jersey,cuts,sections,.961,(p,t,i,u,v)=>{
    const deep=Math.min(1,Math.max(0,(24-p.y)/131))
    const pleat=Math.sin(.081*p.y+2.5*Math.cos(3*t))+.43*Math.sin(.113*p.y-3*t)
    const ripple=(k===7?.63:2.27)*deep*pleat
    p.x+=ripple*u;p.z-=ripple*v
    p.y+=.74*ripple
    p.shade=1+.035*ripple
    const strip=Math.round(t*sections/(2*Math.PI))
    if(q.high&&!k&&p.y>-101&&(strip===3||strip===sections-3)){
      seams[+(u>0)].push([p.x+u,p.y,p.z-v])
    }
  })
  cuff(q,k?strap:piping,-123,177,187,73)
  cuff(q,patch,-119,182,192,23)
  if(q.detail){
    cuff(q,k===6?amber:k?fold:inset,-198,169,166,k===6?54:22)
    for(const s of signs){
      q.pouch(carbon,s*87,-121,2,15,70,72)
      q.block(patch,s*94,-121,2,5,54,63)
      q.block(weave,s*97,-121,2,4,45,49)
      q.block(pip,s*100,-121,1,5,11,34)
    }
    if(q.high){
      if(!k){
        for(const path of seams){
          q.pipe(inset,path,2.8,6)
          q.stitch(thread,path.slice(0,-3).map(([x,y,z])=>[x,y,z-3.3]),1.16,6.5)
        }
      }
      q.arc(shade,-156,177,188,0,0,2)
      q.arc(weave,-86,179,188,0,0,3)
      q.arc(pip,-193,169,168,0,0,1.9)
      if(k)for(const s of signs)q.pipe(weave,[[9,92,0],[8,88,29*s],[6,76,52*s],[4,55,76*s],[1,21,89*s],[1,-18,91*s],[1,-53,89*s],[1,-89,87*s]],1.7)
      q.loft(weave,[[-357,96,74,25],[-327,126,79,42],[-293,134,82,47],[-249,119,63,43]],13,.7)
      q.pouch(fold,0,-301,79,93,67,18,.161)
      q.stitch(thread,[[-37,-287,89],[37,-287,89]])
    }
    if(k===3){
      for(let i=0;i<3;i++){
        const y=-81+i*40,w=191+24*Math.sin(i*1.1)
        q.loft(i===2?panel:weave,[[y,w,193],[y+18,w,193],[y+51,w-28,165]],q.size,.648,(p,t,l,u,v)=>{p.y-=15*Math.abs(u)})
        for(const s of signs)q.block(nickel,s*65,y+8,-89,8,8,7)
      }
    }else if(k===4){
      for(let i=0;i<3;i++)cuff(q,i===2?weave:fold,-73+i*33,177,187,11)
    }else if(k===6){
      cuff(q,amber,-57,197,195,42)
      cuff(q,white,-62,199,197,11)
    }else if(k===7){
      q.pipe(pip,[[0,83,0],[37,58,44],[27,16,86],[15,-88,91]],3.4)
    }else if(k===5||k===2){
      q.pouch(fold,0,-22,66,121,108,55)
      q.block(weave,0,8,93,107,44,12)
      q.block(nickel,0,1,99,9,8,8)
      q.stitch(thread,[[-47,22,100],[47,22,100]])
    }
  }
  if(!k)for(let i=3;i<q.tex.length;i+=4)q.tex[i]=3
  return q.finish()
}

export function makeForearm(quality){
  const q=new SuitPart(quality)
  const rows=[[-317,93,92],[-288,108,109],[-240,112,106],[-209,117,122],[-164,115,123],[-143,137,135],[-121,132,132],[-90,146,143],[-54,148,153],[-16,144,146],[26,136,132],[53,87,84]]
  q.drape(jersey,q.high?rows:rows.filter((_,i)=>q.far?[0,4,7,11].includes(i):[0,2,5,6,7,9,11].includes(i)),.566,.911)
  cuff(q,piping,-124,149,143,49)
  cuff(q,rubber,-269,120,122,63)
  if(q.detail){
    cuff(q,strap,-264,128,126,34)
    cuff(q,pip,-139,151,149,8)
    for(const s of signs){
      q.pouch(weave,s*59,-208,7,23,121,67)
      q.block(carbon,s*71,-201,5,9,91,44)
      q.block(patch,s*77,-185,5,5,11,36)
      if(q.high){
        for(let j=0;j<4;j++)q.block(j===0?pip:steel,s*79,-208-j*7,5,4,3,25)
        q.pipe(shade,[[s*54,-163,-33],[s*52,-219,-31],[s*47,-251,-29]],3.3)
      }
    }
    if(q.high){
      q.loft(inset,[[-92,98,69,37],[-75,139,84,36],[-12,139,82,41],[39,120,79,31]],12,.68)
      q.loft(weave,[[-78,62,22,73],[-64,115,32,72],[-7,121,31,73],[16,95,27,68]],10,.69)
      for(let j=0;j<4;j++)q.block(j===1?pip:strap,0,-54+j*12,88,61+(j%2)*15,4,5)
      for(const s of signs){
        q.pipe(inset,[[s*46,-153,-51],[s*47,-173,-46],[s*43,-203,-48],[s*43,-238,-41]],3,5)
        q.block(steel,s*28,-265,-55,8,23,9,0,s*-25)
      }
      q.arc(steel,-247,135,131,0,0,2.62)
      q.arc(rubber,-282,125,129,0,0,3.5)
      q.arc(silk,-98,153,146,0,0,1.9)
    }
  }
  for(let i=3;i<q.tex.length;i+=4)q.tex[i]=3
  return q.finish()
}

export function makeThigh(quality,k){
  const q=new SuitPart(quality)
  const slim=k===1||k===7,swell=k===3||k===4
  const rows=[[-446,115,119],[-408,139,138],[-377,132,140],[-347,161,166],[-331,149,159],[-310,168,168],[-295,158,168],[-258,166,188],[-179,185,207],[-99,206,219],[-22,201,212],[14,187,190],[38,141,162]]
  const cuts=q.high?rows:rows.filter((_,i)=>q.far?[0,5,9,12].includes(i):[0,1,3,4,6,8,10,12].includes(i))
  for(const row of cuts){
    if(slim||swell){row[1]*=slim?.946:1.055;row[2]*=slim?.94:1.045}
  }
  q.drape(k===7?fold:k?cloth:inset,cuts,slim?.413:k?1.12:.653,.856)
  if(!q.far){
    const width=k===0?143:k===3?157:121
    if([0,2,3,6].includes(k)){
      const y=k===2?-143:-179
      q.pouch(k===3?panel:k===6?pale:k?fold:piping,0,y,-95,width,k===3?206:144,k===2?67:53)
      q.block(k===6?white:weave,0,y+38,-119,width-5,42,21)
      q.block(strap,0,y-2,-122,29,102,12)
      beltClip(q,0,y+11,-132,true)
      q.stitch(thread,[[-width*.393,y+53,-131],[width*.393,y+53,-131]])
      if(!k){
        for(const s of signs){
          q.pipe(weave,[[s*65,-168,-116],[s*65,-225,-119],[s*57,-240,-122],[s*43,-245,-122],[0,-245,-122]],2.9,6)
          q.stitch(thread,[[s*57,-167,-122],[s*57,-225,-122],[s*48,-237,-122],[0,-237,-122]],1.33)
          q.stitch(thread,[[s*27,-155,-131],[s*55,-131,-131]])
          q.stitch(thread,[[s*27,-132,-131],[s*55,-155,-131]])
          q.pipe(inset,[[s*69,-285,-37],[s*59,-320,-59],[s*61,-345,-62],[s*42,-378,-61]],3.73)
        }
        q.block(steel,0,-222,-129,26,11,6)
        q.block(rubber,0,-221,-133,18,5,4)
      }
      if(k===3){
        q.block(carbon,0,-242,-122,105,55,16)
        for(let j=0;j<3;j++)q.block(j===1?pip:steel,0,-222-j*16,-132,81,7,6)
      }else if(k===6){
        cuff(q,amber,-300,184,193,56)
        cuff(q,white,-299,186,196,31)
        cuff(q,pip,-296,187,197,9)
      }else if(k===2){
        q.pouch(weave,0,-214,94,119,101,41)
        q.block(patch,0,-186,118,79,17,6)
      }
    }else if(slim){
      const fill=k===7?weave:silk
      for(const s of signs){
        q.pipe(fill,[[s*97,-23,-36],[s*83,-180,-39],[s*77,-270,-29],[s*61,-374,-33]],9)
        q.pipe(pip,[[s*100,-23,-40],[s*87,-180,-45],[s*80,-270,-39],[s*64,-374,-39]],3.7)
      }
      if(k===7)cuff(q,fold,-215,185,194,66)
      else cuff(q,rubber,-121,201,208,42)
    }else if(k===4){
      q.strap(weave,[[-62,-39,-78],[0,-155,-109],[76,-271,-55]],55)
      cuff(q,warm,-271,184,201,57)
      q.pipe(steel,[[-28,-224,-99],[-38,-239,-106],[-36,-278,-111],[-16,-309,-108],[24,-307,-109],[45,-276,-103],[25,-225,-91],[-28,-224,-99]],6)
    }else if(k===5){
      q.pouch(weave,0,-184,-97,155,217,48)
      q.block(silk,0,-163,-121,119,142,7)
      for(let i=0;i<6;i++)q.block(i===4?pip:shade,0,-113-21*i,-127,78+(i%2)*23,7,8)
    }
    if(!slim){
      cuff(q,k===6?amber:weave,-103,swell?231:217,swell?241:231,32)
      cuff(q,k===4?panel:strap,-262,swell?193:184,swell?215:207,29)
    }
    if(q.high){
      q.pipe(shade,[[0,-31,112],[0,-98,116],[0,-177,105],[0,-259,102],[0,-337,79],[0,-386,67]],2)
      if(!slim){
        q.arc(weave,-276,swell?191:183,swell?214:207,0,0,2.76,-.5,.5,.79)
        q.arc(pip,-254,swell?194:185,swell?216:208,0,0,2.84,-.5,.5,.79)
      }
      for(const s of signs){
        q.block(shade,s*93,-100,26,23,48,23,0,26*s)
        q.block(nickel,s*99,-101,25,12,23,10)
        q.pipe(k===3?panel:fold,[[s*78,-295,27],[s*84,-315,-3],[s*72,-353,-28]],5.3)
      }
    }
  }
  return q.finish()
}
const warm=tone(0x9b8059,2)
function flexibleShin(q,k){
  const dive=k===7,jog=k===1
  if(jog||dive){
    for(const s of signs){
      const seam=[[68*s,16,-28],[67*s,-55,-32],[75*s,-142,-19],[66*s,-221,-26],[61*s,-296,-26],[55*s,-355,-19]]
      q.pipe(jog?fold:weave,seam,jog?9:6)
      if(dive)q.pipe(pip,seam.map(([x,y,z])=>[x+s*4,y,z-3]),2.7)
    }
    if(dive){
      q.loft(weave,[[-94,76,38,-45],[-67,91,49,-53],[-12,117,77,-51],[27,113,61,-45],[43,76,44,-38]],q.tiny,.826)
      if(q.high)for(let j=0;j<6;j++){
        const n=-9*j
        q.pipe(fold,[[-41,n,-77-.116*n],[0,n+4,-89-.26*n],[41,n,-77-.116*n]],1.67)
      }
      q.arc(pip,-327,125,134,0,0,1.73)
    }else{
      cuff(q,weave,-323,139,132,49)
      if(q.high)for(let j=0;j<6;j++)q.arc(fold,-303-j*8,137,133,0,0,1.8)
      cuff(q,pip,-302,141,133,4)
    }
  }else{
    q.loft(weave,[[-109,97,53,-47],[-71,149,61,-47],[-11,151,69,-53],[41,127,53,-49]],q.tiny,.738)
    for(let j=0;j<7;j++){
      const y=21-j*18,w=119+13*Math.sin(.79*j)
      q.loft(j===6?strap:fold,[[y-9,w-9,41,-65],[y,w,51,-67],[y+7,w-12,43,-65]],q.high?10:6,.55)
    }
    cuff(q,strap,-327,143,139,39)
    q.block(pip,0,-327,71,56,9,6)
    if(q.high)for(const s of signs){
      q.pipe(weave,[[s*47,-131,-51],[s*33,-233,-59],[s*21,-304,-64]],4)
      q.stitch(thread,[[s*41,-141,-58],[s*28,-226,-62],[s*16,-310,-68]])
    }
  }
}
function utilityShin(q,k){
  if(k===2){
    cuff(q,weave,-159,169,177,27,9)
    cuff(q,strap,-284,148,139,24)
    q.pouch(fold,0,-208,78,104,143,39)
    q.block(weave,0,-172,98,107,39,13)
    q.block(pip,0,-178,106,67,6,4)
    if(q.high){
      q.pipe(carbon,[[49,-163,-42],[34,-291,-65]],19,9)
      q.pipe(steel,[[48,-159,-43],[47,-172,-43]],21,8)
      q.strap(weave,[[-49,-159,-52],[43,-206,-74],[57,-262,-29]],23)
      q.stitch(thread,[[-41,-165,104],[41,-165,104]])
    }
  }else if(k===3){
    for(let j=0;j<3;j++){
      const y=-144-55*j,w=147-j*13,z=-69+j*3
      q.loft(j===1?panel:carbon,[[y-42,w-24,49,z],[y,w,64,z],[y+21,w-14,58,z]],q.tiny,.51,(p,t,i,u)=>{p.y+=10*u*u})
      if(q.high){
        q.block(j===1?pip:steel,0,y,z-32,87-11*j,7,6)
        for(const s of signs)q.block(nickel,s*(w*.5-13),y,z-24,9,7,7)
      }
    }
    cuff(q,rubber,-162,173,184,44,8)
    cuff(q,strap,-271,155,152,41)
    q.block(weave,0,-161,101,61,53,9)
    q.block(patch,0,-161,107,42,11,5)
  }else if(k===4){
    q.drape(warm,[[-372,137,147],[-341,156,156],[-269,148,143],[-223,146,153,5],[-168,174,179,11],[-153,161,163,11]],.843,.747)
    cuff(q,strap,-178,181,183,27,11)
    cuff(q,fold,-313,159,161,21)
    q.block(steel,0,-177,102,47,31,13)
    q.block(pip,0,-177,111,27,13,7)
    if(q.high){
      for(let j=0;j<4;j++)for(const s of signs)q.pipe(weave,[[s*37,-197-j*28,-71],[-s*36,-225-j*28,-74]],2.61)
      q.arc(shade,-329,161,159,0,0,2.5)
    }
  }else{
    q.drape(cloth,[[-373,149,158],[-343,168,164],[-321,161,157],[-258,163,157],[-174,173,179,11],[-133,164,177,11]],.862,.778)
    cuff(q,amber,-279,174,168,81)
    cuff(q,white,-279,176,171,47)
    cuff(q,pip,-279,178,173,12)
    if(q.high){
      q.arc(strap,-239,171,168,0,0,3.4)
      q.arc(weave,-321,171,168,0,0,3.4)
      q.arc(fold,-351,171,168,0,0,3.8)
    }
  }
}
export function makeShin(quality,k=0){
  const q=new SuitPart(quality)
  const rows=[[-437,101,93],[-404,122,111],[-354,128,122],[-338,119,128],[-314,141,129],[-296,126,125],[-265,139,127],[-218,148,143,5],[-147,158,171,12],[-91,152,156,5],[-60,139,138],[0,151,147],[49,119,111]]
  const layer=rows.filter((_,i)=>q.far?[0,7,10,12].includes(i):[0,2,5,8,10,11,12].includes(i))
  if(k===7||k===1)for(const row of rows){row[1]*=.91;row[2]*=.914}
  q.drape(k===6?cloth:k?fold:inset,q.high?rows:layer,k===7?.116:k===1?.531:k?1.14:.617,.877)
  if(k===1||k===5||k===7){
    flexibleShin(q,k)
    return q.finish()
  }
  q.loft(q.far?rubber:carbon,[[-103,93,47,-61],[-73,141,61,-61],[-21,151,101,-54],[26,143,87,-51],[51,122,62,-44]],q.tiny,.672)
  if(q.detail){
    q.loft(panel,[[-84,74,39,-77],[-63,113,47,-79],[-19,121,53,-93],[18,106,48,-79],[36,87,33,-69]],q.tiny,.53)
    q.block(weave,0,-28,-116,86,28,9)
    q.block(pip,0,-21,-122,56,6,6)
    if(k!==0){
      utilityShin(q,k)
      return q.finish()
    }
    cuff(q,shade,-125,164,175,42,9)
    cuff(q,fold,-295,146,132,37)
    if(q.high){
      cuff(q,patch,-133,171,179,9,9)
      q.loft(weave,[[-286,81,59,-51],[-261,112,83,-36],[-178,139,97,-33],[-146,139,87,-29],[-139,113,61,-33]],13,.72)
      q.loft(piping,[[-272,43,23,-75],[-252,74,32,-71],[-182,97,39,-70],[-157,86,34,-66]],10,.55)
      cuff(q,strap,-267,151,147,24)
      cuff(q,shade,-314,145,144,27)
      for(const s of signs){
        q.pipe(nickel,[[s*41,7,-102],[s*41,7,-110]],4.6,7)
        q.pipe(rubber,[[s*36,-49,-111],[s*36,-49,-117]],4.7,7)
        q.pipe(strap,[[s*38,-164,-81],[s*33,-195,-89],[s*24,-240,-88],[s*19,-256,-85]],3.1,5)
        q.pipe(nickel,[[s*41,-6,-112],[s*50,-19,-114],[s*48,-32,-111]],2.6,5)
        for(let j=0;j<3;j++)q.block(weave,16*s,-185-j*18,-89,33,5,7,0,s*6,s*19)
      }
      q.block(carbon,0,-267,-85,69,29,14)
      q.block(steel,0,-267,-94,43,17,4)
      q.block(pip,0,-267,-97,31,6,4)
    }
  }
  return q.finish()
}

function fastenBoot(q){
  const lace=tone(0x687681,0,.073,.59),wax=tone(0x4e5a63,0,.072,.52)
  const rows=[[38,-83,34],[23,-96,35],[9,-113,37],[-2,-129,39],[-11,-145,41],[-19,-159,42]]
  q.loft(wax,[[-32,58,35,-158],[-22,89,41,-146],[-3,85,36,-117],[11,79,31,-98],[30,76,33,-74],[51,69,26,-67],[55,56,22,-66]],10,.744)
  q.loft(carbon,[[-58,86,42,70],[-36,118,57,65],[6,104,39,62],[27,68,28,62],[41,64,23,62]],12,.716)
  q.loft(weave,[[-14,56,12,81],[5,47,11,78],[24,32,11,74]],8,.514)
  q.block(steel,0,57,-75,52,31,11)
  q.block(carbon,0,57,-82,41,23,5)
  q.block(patch,0,57,-86,26,6,4)
  for(const s of signs){
    const facing=rows.map(([h,z,w])=>[s*w,h,z+5])
    q.pipe(rubber,facing,11,7)
    q.pipe(steel,facing.map(([x,h,z])=>[x+s*8,h,z-5]),2,5)
    for(let i=0;i<rows.length;i++){
      const [h,z,w]=rows[i]
      q.pipe(nickel,[[s*w,h-1,z+1],[s*w,h+3,z-6]],6.7,7)
      if(!i)continue
      const [v,u,b]=rows[i-1]
      const path=[0,.24,.5,.76,1].map(t=>{
        const rise=(1-(t*2-1)**2)*(s>0?1:.68)
        return [s*(w-t*(b+w)),h+3+t*(v-h)+rise*6,z-6+t*(u-z)-rise*13]
      })
      q.pipe(lace,path,2.99,5)
    }
    q.pipe(wax,[[s*40,43,-63],[s*56,6,-54],[s*61,-23,-45],[s*68,-51,-32],[s*69,-65,-21]],7)
    q.pipe(steel,[[s*53,23,-22],[s*60,-4,-24],[s*65,-24,-16],[s*68,-43,-6]],2.6)
    q.pipe(weave,[[s*49,37,39],[s*57,5,38],[s*63,-25,31],[s*69,-59,9]],11)
    q.pipe(pip,[[s*64,3,37],[s*70,-25,29],[s*76,-52,13]],2.1)
    for(let i=0;i<6;i++)q.block(rubber,s*59,-97,-149+40*i,28,16,26,0,s*7)
  }
  q.arc(steel,-72,145,294,-57,0,3.2,-.5,.5,.591)
  q.arc(wax,-47,138,130,-132,0,2.35,-.23,.23,.742)
  q.arc(weave,39,149,151,-3,0,4.1)
  q.arc(shade,69,149,154,-3,0,2.52)
}

export function makeBoot(quality){
  const q=new SuitPart(quality)
  const rows=[[-105,118,263,-53],[-96,142,292,-54],[-79,144,297,-54],[-65,137,292,-52]]
  q.loft(sole,q.far?[rows[0],rows[3]]:rows,q.high?24:q.far?6:10,.584)
  q.loft(carbon,[[-68,137,291,-54],[-48,133,280,-52],[-29,129,254,-44],[-3,122,196,-29],[34,121,146,-8],[72,127,129]],q.size,.752)
  if(q.detail){
    q.loft(toecap,[[-76,139,136,-131],[-62,143,137,-132],[-44,137,129,-131],[-27,103,98,-129],[-22,69,39,-114]],q.tiny,.742)
    cuff(q,strap,61,148,151,42)
    q.loft(rubber,[[9,127,141],[21,137,144],[64,143,148],[91,141,142],[107,121,123]],q.high?16:8,.87)
    q.block(patch,0,-27,85,71,17,9)
    if(q.high)fastenBoot(q)
    else for(let i=0;i<3;i++)q.block(steel,0,30-18*i,-91-i*23,78,9,15,39)
  }
  return q.finish()
}

export function makeGlove(side,gesture=''){
  const q=new SuitPart(1)
  const peace=gesture==='peace',fist=gesture==='flex'
  q.loft(carbon,[[-106,46,82,8],[-87,64,94,4],[-34,62,105],[14,69,79,4],[33,73,74]],12,.643)
  q.pouch(weave,side*27,-60,3,17,62,71)
  q.pouch(carbon,side*35,-57,3,11,47,58)
  for(const s of signs){
    q.pipe(steel,[[side*35,-79,31*s],[side*37,-65,36*s],[side*36,-38,29*s],[side*33,-24,19*s]],1.96,5)
  }
  for(let j=0;j<3;j++)q.block(j===0?pip:steel,42*side,-44-j*11,3,5,5,25+8*j)
  q.pipe(weave,[[side*22,-27,-31],[side*28,-42,-46],[side*28,-66,-44],[side*19,-91,-42]],3.62,6)
  for(let i=0;i<4;i++){
    const z=-30+22*i,y=-149-18*Math.sin(Math.PI*i/3)
    if(peace&&i<2){
      const bend=i===0?-1:1
      q.pipe(carbon,[[0,-86,z,14],[-side*4,-119,z+13*bend,12],[-side*4,-161,z+30*bend,11],[0,-179,z+37*bend,10],[0,-187,z+39*bend,4]],12,9)
      q.pipe(steel,[[0,-143,z+23*bend],[0,-150,z+26*bend]],11.7,8)
    }else{
      const tip=peace||fist?-81:y
      q.pipe(carbon,[[0,-86,z,16],[-side*7,-116,z,13],[-side*26,peace||fist?-111:y+14,z,11],[-side*31,tip,z,9]],12,9)
    }
    q.oval(steel,side*27,-87,z,15,24,19,7)
    q.pipe(shade,[[side*21,-94,z,7],[side*10,-106,z,6.71],[side*6,-114,z,5.2]],6,6)
    if(!peace&&!fist){
      const k=y+25
      q.pipe(weave,[[-side*8,-116,z],[-side*16,k,z],[-side*24,y+12,z]],12.1,7)
      q.pipe(rubber,[[-side*19,k-5,z],[-side*22,k-9,z]],12.37,7)
      q.pipe(steel,[[-side*2,-123,z],[-side*12,k-6,z]],2.35,5)
    }
    if(!peace||i>1)q.pipe(rubber,[[-side*3,-112,z],[-side*5,-116,z]],13.4,8)
  }
  if(fist)q.pipe(shade,[[-side*12,-27,-35,24],[-side*24,-47,-55,18],[-side*42,-73,-29,16],[-side*44,-85,-4,12]],15,10)
  else q.pipe(shade,[[-side*12,-27,-35,24],[-side*24,-47,-59,18],[-side*33,-89,-56,16],[-side*35,-109,-48,12]],15,10)
  cuff(q,strap,3,101,103,46)
  q.block(steel,side*46,-5,1,13,34,43)
  q.block(pip,side*53,-4,1,9,13,39)
  return q.finish()
}
