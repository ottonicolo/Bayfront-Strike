import * as T from 'three'
import {ink,gunmetal,slate,sand,bone,trim,ember,honey,mint,jade,nameCode,squareCode,freightSign} from './campus-kit.js'

const tints=[0xebf6ff,0xe0eff9,0xe8fcff,0xf3eee6,0xcde9f0]
const accents=[jade,ember,0x2784a4,0xdd672c,0xc5904a,0x286675,0x9a533b]
function glazing(f,u,y,w,h,out,glass,tinted){
  f.panel(u,y,out,w,h,'glass',tints[tinted%5],w/Math.max(1,Math.round(w/(glass?3.5:3.15))),h)
  f.beam(u,y-.075,out+.114,w+.055,.097,.161,'metal',glass?gunmetal:slate)
  f.panel(u,y+h-.11,out+.018,w,.11,'metal',ink)
  if(h>2.87)f.panel(u,y+h-.56,out+.019,w,.063,'metal',slate)
}

function hall(parts,b,main){
  const {x,z,w,d,h,skin,kind,district:id}=b
  const wet=skin==='glass',brick=skin==='brick',light=skin==='stone',silver=skin==='metal'
  const stone=brick?'brick':light?'pale':silver?'metal':'paint'
  const color=wet?gunmetal:brick?[0xffe0ce,0xfff3ed,0xf9e0cc,0xecd6ca][id%4]:light?0xf9f7ef:0x91a3ac
  const floors=Math.max(2,Math.round(h/3.65)),level=(h-.48)/floors
  const accent=accents[(id+Math.floor(h))%accents.length]
  const roof=wet?slate:light?bone:gunmetal
  const key=kind==='library'&&w>40
  parts.box(x,0,z,w,h,d,stone,color)
  parts.plate(x,h+.019,z,w-.12,d-.12,'roof',trim)
  parts.box(x,h+.02,z,w*.41,.94,d*.34,'shell',bone)
  parts.box(x,h+.96,z,w*.41+.21,.122,d*.34+.22,'metal',slate)
  const count=Math.ceil(Math.max(w,d)/11)
  for(let i=0;i<count;i++){
    const v=(i-(count-1)*.5)*2.3
    parts.box(x+(w>=d?v:0),h+1.08,z+(w>=d?0:v),1.73,.67,1.61,'metal',trim)
    parts.plate(x+(w>=d?v:0),h+1.76,z+(w>=d?0:v),1.45,1.37,'paint',slate)
  }
  if(kind==='lab'||kind==='station'){
    parts.box(x,h,z,.17,4.2,.17,'metal',slate)
    parts.box(x,h+4.2,z,.24,.22,.24,'glow',ember)
  }
  for(let side=0;side<4;side++){
    const f=parts.facade(b,side)
    const {span,panel,beam,sign}=f
    const broad=span>=Math.max(w,d)*.95
    const offset=wet?.39:brick?1.12:.77
    const cols=span-2*offset
    const sections=Math.max(2,Math.round(cols/(light?4.4:5.62)))
    const wide=cols/sections
    const glassWall=wet||key
    beam(0,.025,.066,span,.48,.077,'shell',0x929ea2)
    panel(0,.502,.069,span,.092,'metal',gunmetal)
    for(let floor=0;floor<floors;floor++){
      const first=floor===0,dy=floor*level
      const foot=first?.62:glassWall?.29:light?.63:.94
      const height=level-foot-(first?.74:glassWall?.24:.44)
      glazing(f,0,dy+foot,cols,height,.044,glassWall,id+floor+side)
      if(wet||silver)beam(0,dy+level-.224,.186,span+.08,.246,.22,'metal',wet?slate:trim)
      if(!wet&&broad&&floor===1&&id%3===1)beam(0,dy+level-.18,.49,span+.44,.22,.5,'pale',bone)
    }
    for(let i=0;i<=sections;i++){
      const u=(i-sections*.5)*wide
      if(!i||i===sections){
        beam(u,.033,.135,.237,h-.04,.143,'metal',wet?trim:gunmetal)
      }else if(light||silver||wet||kind==='residence'){
        const shade=light&&id%2?sand:wet?trim:silver?gunmetal:bone
        beam(u,level,.23,wet?.074:light?.295:.146,h-level,.25,light?'pale':'metal',shade)
        if(silver||key)beam(u-.21,level,.223,.065,h-level-.057,.24,'metal',bone)
      }else{
        beam(u,level,.127,.091,h-level,.146,'metal',slate)
      }
      if(!firstEnd(i,sections)&&Math.abs(u)>1.94)beam(u,.61,.093,.108,level-.68,.097,'metal',slate)
    }
    const ld=Math.min(3.12,cols*.39),lintel=Math.min(level-.23,2.97)
    panel(0,.03,.104,ld+.35,lintel,'metal',ink)
    for(const s of [-1,1]){
      const center=s*(ld*.25+.014)
      panel(center,.141,.111,ld*.5-.044,lintel-.28,'glass',0xcfe3ec,ld*.5,lintel)
      beam(s*.16,.79,.187,.041,.835,.078,'metal',trim)
      beam(s*(ld*.5+.054),.018,.141,.099,lintel,.16,'metal',slate)
    }
    beam(0,lintel-.06,.212,ld+.67,.138,.24,'metal',slate)
    panel(0,lintel-.048,.219,ld*.7,.04,'glow',0xffe7c2)
    panel(0,.18,.123,ld,.088,'metal',slate)
    const sideSign=ld*.5+.73
    beam(sideSign,.84,.133,.8,1.17,.14,'metal',ink)
    panel(sideSign,1.77,.14,.8,.24,'paint',accent)
    sign(sideSign,1.32,.15,.55,.28,squareCode(b))
    for(let i=0;i<4;i++)panel(sideSign-.053,1.24-i*.082,.149,i%2?.34:.44,.021,'paint',trim)
    if(broad&&main){
      const length=Math.min(span*.6,10.85)
      const space=length*.71
      const y=level+.05
      beam(0,y-.232,.33,length,.936,.345,'metal',ink)
      panel(-length*.465,y-.219,.341,length*.067,.9,'paint',accent)
      sign(.13,y-.047,.357,Math.min(space,5.69),.553,nameCode(b),sand)
      if(span>18){
        const u=span*.5-.884
        beam(u,level+.22,.32,1.45,4.68,.335,'metal',gunmetal)
        panel(u,level+.25,.334,1.335,4.56,'paint',accent)
        sign(u,level+3.33,.362,1.12,.758,squareCode(b))
        for(let n=0;n<4;n++)panel(u,level+.57+n*.23,.353,1.343,.08,'glow',n===3?mint:bone)
      }
    }else if(broad){
      const u=span*.5-1.5
      beam(0,level-.42,.72,ld+1.09,.181,.75,'metal',gunmetal)
      panel(0,level-.31,.739,ld+.86,.038,'glow',0xffe8b3)
      beam(u,level+.03,.265,1.52,1.08,.266,'metal',slate)
      sign(u,level+.23,.276,1.22,.71,squareCode(b))
      for(let k=0;k<3;k++)panel(u,level+1.14+.104*k,.265,1.52,.059,'metal',k===2?trim:accent)
    }else if(brick||light){
      const u=span*.5-.372
      beam(u,.02,.103,.19,h-.016,.128,'metal',slate)
      for(let i=0;i<5;i++)panel(u,.44+.109*i,.111,.191,.052,'paint',bone)
    }
    beam(0,h-.405,.29,span+.38,.415,.39,'metal',roof)
    panel(0,h-.136,.302,span+.4,.056,'paint',trim)
    if(h>26&&broad&&!key){
      const u=-span*.5+2.49
      beam(u,h-2.1,.319,3.04,1.51,.368,'paint',ink)
      sign(u,h-1.97,.335,2.31,1.18,squareCode(b))
    }
  }
}

function firstEnd(i,n){
  return i===0||i===n
}

function portico(parts,c){
  const {x,z,w,d,h}=c
  const along=w>=d
  const tint=c.kind==='arts'?0xf4e3cf:c.kind==='station'?0x6e8996:bone
  parts.box(x,h,z,w,.38,d,'metal',tint)
  const n=Math.ceil(Math.max(w,d)/1.84)
  const breadth=Math.min(w,d)
  for(let i=0;i<n;i++){
    const delta=((i+.5)/n-.5)*Math.max(w,d)
    const sx=x+(along?delta:0),sz=z+(along?0:delta)
    const length=breadth-.66
    parts.plate(sx,h-.017,sz,along?.11:length,along?length:.11,'metal',slate,2,true)
    if(i%2)parts.plate(sx,h-.028,sz,along?.129:length*.56,along?length*.56:.129,'glow',0xffebc6,2,true)
    if(i%3===0)parts.plate(sx,h+.394,sz,along?1.522:length,along?length:1.522,'paint',0x647f8e)
  }
  for(let j=0;j<4;j++){
    const f=parts.facade(c,j)
    f.panel(0,h+.03,.022,f.span,.088,'metal',ink)
    f.panel(0,h+.11,.022,f.span,.058,'glow',j%2?mint:0xf2dfb4)
    if(f.span>=12&&c.kind==='station'){
      const w=Math.min(f.span*.44,6.38)
      f.beam(0,h-.716,.073,w,.764,.15,'metal',ink)
      f.sign(.26,h-.59,.088,w*.7,.51,nameCode(c))
      f.panel(-w*.42,h-.614,.09,.384,.52,'paint',jade)
    }
  }
}

function servicePanel({panel,beam,sign},b,u,wide,side,index){
  const h=b.h,span=wide-.41
  const seed=Math.abs(Math.round(b.x*3+b.z*7))+side+index
  const accent=accents[(b.district+side+8)%accents.length]
  const tone=seed%3?gunmetal:slate
  const left=u-span*.5
  panel(u,h-.407,.032,span,.187,'metal',tone)
  panel(u,h-.301,.045,span-.093,.042,'metal',bone)
  panel(left+.235,h-.362,.045,.347,.053,'glow',mint)
  if(index===0){
    const id=left+.394
    panel(id,h-.927,.035,.77,.436,'paint',ink)
    panel(id-.36,h-.927,.04,.055,.436,'paint',accent)
    sign(id+.023,h-.874,.043,.514,.309,squareCode(b))
  }
  const center=Math.min(h*.46,h-1.55)
  if(seed%3===0){
    panel(u,center-.59,.035,span,1.172,'metal',ink)
    panel(u,center-.542,.042,span-.116,1.049,'glass',0xb4d2dd,span,1.05)
    panel(u+span*.18,center-.542,.052,.047,1.049,'metal',gunmetal)
    beam(u,center-.63,.124,span+.036,.079,.112,'metal',tone)
    panel(u,.252,.038,span,.141,'metal',accent)
  }else if(seed%3===1){
    const size=span*.65,id=left+span*.64
    panel(id,center-.36,.034,size,.707,'metal',slate)
    panel(id,center-.32,.038,size-.092,.621,'paint',ink)
    for(let row=0;row<6;row++)panel(id,center-.283+row*.098,.05,size-.118,.057,'metal',0x7f929b)
    panel(left+.105,.231,.042,.211,h-1.26,'metal',accent)
    panel(left+.105,center,.048,.118,.242,'metal',tone)
  }else{
    const id=left+span*.708
    panel(id,.284,.035,span*.564,h-1.302,'metal',tone)
    panel(id,.309,.046,span*.564-.062,h-1.355,'metal',0x91a6ad)
    panel(id,.312,.049,.021,h-1.361,'metal',slate)
    for(const s of [-1,1])panel(id+s*.062,center-.27,.062,.055,.35,'metal',ink)
    panel(left+.17,center-.285,.041,.261,.503,'metal',gunmetal)
    panel(left+.17,center+.104,.051,.161,.042,'glow',mint)
    panel(left+.17,center-.118,.052,.151,.132,'metal',honey)
  }
}

function lowCover(parts,b){
  const {x,z,w,h,d,style}=b
  if(style==='column'){
    parts.box(x,0,z,w,h,d,'shell',0xe9e9de)
    parts.box(x,.028,z,w+.047,.346,d+.047,'metal',slate)
    parts.box(x,h-.224,z,w+.11,.221,d+.11,'metal',trim)
    for(let j=0;j<4;j++){
      const {panel,sign}=parts.facade(b,j)
      panel(0,1.27,.008,w,.4,'paint',gunmetal)
      panel(0,1.64,.017,w,.069,'paint',jade)
      sign(0,1.331,.019,.48,.23,squareCode(b))
    }
  }else if(style==='planter'||style==='wall'){
    const pot=style==='planter',pond=pot&&h<.88
    parts.box(x,0,z,w,h-.062,d,'shell',pot?0xebdfc9:trim)
    if(!pot)parts.box(x,h-.062,z,w+.077,.062,d+.077,'metal',slate)
    else{
      parts.plate(x,h-.04,z,w-.27,d-.27,pond?'water':'earth',pond?0x48ceef:bone)
      const long=Math.max(w,d),short=Math.min(w,d)
      for(const s of [-1,1]){
        parts.box(x,h-.062,z+s*(d*.5-.08),w+.038,.071,.186,'pale',bone)
        parts.box(x+s*(w*.5-.08),h-.062,z,.186,.071,d-.19,'pale',bone)
        if(!pond&&long>5.6&&short>1.35){
          const delta=s*(short/2+.025)
          parts.box(x+(w<d?delta:0),h*.45,z+(w>=d?delta:0),w>=d?w*.74:.067,.148,w>=d?.067:d*.74,'wood',sand)
        }
      }
    }
    for(let j=0;j<4;j++){
      const {span,panel,beam,sign}=parts.facade(b,j)
      panel(0,.02,.02,span,.113,'paint',slate)
      for(let k=1,n=Math.ceil(span/1.855);k<n;k++)panel((k/n-.5)*span,.136,.013,.018,h-.223,'paint',0x71858b)
      if(!pot&&span>3){
        panel(0,h-.263,.021,span,.097,'metal',slate)
        panel(-span*.5+.377,.125,.024,.519,h-.236,'paint',jade)
        if(span>6){
          const u=1.63-span*.5
          beam(u,h*.41,.057,1.24,.487,.072,'metal',ink)
          sign(u,h*.41+.059,.071,.87,.37,squareCode(b),sand)
          for(let k=0;k<4;k++)panel(u+.95+.156*k,h*.41,.025,.076,.487,'metal',k===3?jade:gunmetal)
          const n=Math.floor((span-3.65)/1.81)
          for(let k=0;k<n;k++){
            const x=3.88-span*.5+k*1.81
            beam(x,h-.35,.058,1.25,.172,.068,'metal',slate)
            panel(x,h-.301,.064,1.08,.036,'glow',0xffe6b2)
          }
        }
      }
    }
  }else{
    const low=h<1.5,cargo=style==='cargo',street=b.kind==='street'
    const tone=low?honey:cargo?0xb54e2d:street?0x3a827a:slate
    const panelTone=cargo?0xe06c3c:low?0xd9ae61:street?0x84acab:trim
    parts.box(x,0,z,w,h,d,'metal',gunmetal)
    parts.plate(x,h+.013,z,w-.3,d-.3,'metal',tintCover(low,cargo))
    for(let j=0;j<4;j++){
      const face=parts.facade(b,j)
      const {span,panel,beam,sign}=face
      const n=Math.max(1,Math.round(span/(cargo?4.81:3.337)))
      const width=(span-.16)/n
      for(let i=0;i<n;i++){
        const u=(i+.5-n*.5)*width,wide=width-.13
        panel(u,.102,.014,wide,h-.209,'metal',tone)
        panel(u,.177,.022,wide-.13,h-.36,'metal',panelTone)
        for(const s of [-1,1])beam(u+s*(wide*.5-.074),.172,.057,.104,h-.34,.064,'metal',gunmetal)
        if(cargo){
          const slices=Math.ceil((wide-.28)/.31)
          for(let l=0;l<slices;l++)panel(u+(l+.5-slices/2)*(wide-.33)/slices,.244,.034,.086,h-.49,'metal',0xb54325)
          panel(u,h-.872,.041,Math.min(2.07,wide-.4),.5,'paint',bone)
          sign(u,h-.82,.055,Math.min(1.88,wide-.5),.411,freightSign,ink)
        }else if(low){
          const slot=Math.min(wide-.44,1.93)
          const center=h*.54,vh=.341
          panel(u,center-vh*.5,.033,slot,vh,'paint',ink)
          for(let l=0;l<4;l++)panel(u+(.5*l-.75)*slot*.46,center-.044,.047,slot*.134,.088,'metal',honey)
          for(let l=-2;l<3;l++)panel(u+l*.179,.237,.042,.115,.083,'metal',slate)
        }else servicePanel(face,b,u,wide,j,i)
        for(const s of [-1,1])for(const a of [.226,h-.265]){
          panel(u+s*(wide*.5-.078),a,.059,.048,.049,'metal',bone)
        }
      }
    }
  }
}
function tintCover(low,cargo){
  return low?slate:cargo?0xa34530:0x708992
}

function gallery(parts,b){
  const {x,z,h}=b
  const point=(u,v,dy=0)=>{
    const r=u/28.5,a=Math.abs(v)
    const sweep=1-r*r
    return new T.Vector3(x+u,h+2.31+sweep*4.72+a*(1.46+sweep*1.08)+a*a*2.01+v*(.96*r-.29)+dy,z+v*(10.56+sweep*2.8))
  }
  for(const s of [-1,1]){
    function face(a,b,c,d,key,rgb){
      if(s===1)parts.quad(a,b,c,d,key,rgb)
      else parts.quad(b,a,d,c,key,rgb)
    }
    function post(u,width,tone){
      const t=s*6.52/(13.36-2.8*(u/28.5)**2)
      const top=point(u,t)
      parts.box(top.x,h-.035,top.z,width,top.y-h+.047,width,'metal',tone)
    }
    for(let i=0;i<60;i++){
      const u=(i-30)*.95,w=(i-29)*.95
      const p=(v,d=0)=>point(u,v*s,d),q=(v,d=0)=>point(w,v*s,d)
      for(let j=0;j<6;j++){
        const a=j/6,c=(j+1)/6
        face(p(a,.48),p(c,.48),q(c,.48),q(a,.48),'metal',0xf5f0e6)
        face(p(a),q(a),q(c),p(c),'wood',i%2?0xf6dfbd:0xffeccc)
        if(i===0)face(p(a),p(c),p(c,.48),p(a,.48),'metal',bone)
        if(i===59)face(q(c),q(a),q(a,.48),q(c,.48),'metal',bone)
        const depth=i%5===0?.23:.074
        const r=v=>point(u+.084,v*s,-depth)
        face(p(a,-depth),r(a),r(c),p(c,-depth),'metal',i%5===0?bone:gunmetal)
        face(p(a),p(a,-depth),p(c,-depth),p(c),'metal',0xb79f82)
        face(r(a),point(u+.084,a*s),point(u+.084,c*s),r(c),'metal',0xb79f82)
      }
      face(p(1),q(1),q(1,.48),p(1,.48),'metal',sand)
      face(p(1.002,.075),q(1.002,.075),q(1.002,.158),p(1.002,.158),'metal',0xb69c6f)
    }
    for(let i=0;i<=24;i++){
      const u=2*(i-12)
      post(u,i%4===0?.42:.169,i%4===0?bone:gunmetal)
      if(i===24)break
      const a=point(u,6.52*s/(13.36-2.8*(u/28.5)**2)),c=point(u+2,6.52*s/(13.36-2.8*((u+2)/28.5)**2))
      face(new T.Vector3(x+u,h,z+s*6.52),new T.Vector3(x+u+2,h,z+s*6.52),c,a,'glass',0x90acb9)
    }
    for(const y of [1.34,3.18])parts.box(x,h+y,z+s*6.593,48,.184,.13,'metal',gunmetal)
    for(const u of [-24,24]){
      const side=Math.sign(u)
      for(let i=s<0?1:0;i<=3;i++){
        const v=s*i*2.12
        const t=v/(13.36-2.8*(u/28.5)**2)
        const top=point(u,t)
        parts.box(top.x,h,top.z,.18,top.y-h+.018,.18,'metal',gunmetal)
      }
      if(s<0)continue
      const depth=13.36-2.8*(u/28.5)**2
      for(let i=0;i<6;i++){
        const v=(i-3)*2.17,w=v+2.17
        const a=side>0?w:v,c=side>0?v:w
        parts.quad(new T.Vector3(x+u,h,z+a),new T.Vector3(x+u,h,z+c),point(u,c/depth),point(u,a/depth),'glass',0x8aa4b0)
      }
    }
  }
}
export function campusBuildings(parts,group,layout){
  const primary=new Map()
  for(const b of layout.blocks){
    if(b.style!=='building')continue
    const old=primary.get(b.district)
    if(!old||old.w*old.d*old.h<b.w*b.d*b.h)primary.set(b.district,b)
  }
  for(const b of layout.blocks){
    if(b.style==='tree')continue
    if(b.style!=='building'){lowCover(parts,b);continue}
    hall(parts,b,b===primary.get(b.district))
    if(b.kind==='library'&&b.w>40)gallery(parts,b)
  }
  for(const c of layout.canopies)portico(parts,c)
  parts.flush(group,'Campus')
}
