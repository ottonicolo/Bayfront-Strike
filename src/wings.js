const bronze=0x423932,dark=0x241f1e,bronzeLip=0x806d57,silver=0xaeaaa1
const glassTints=[0xb0c0c6,0x9daeb6,0x99afba,0xb5b7b1,0x95aab2,0xc2c4bd,0x9aabb3,0x879ca3]
const clay=[0xfff6e7,0xfcf6ec,0xf6ede4,0xfff3ed,0xfef7f3]
function finish(i){
  return glassTints[Math.abs(i)%glassTints.length]
}
export function ribbon(bay,x0,x1,y,options={}){
  const {depth=.12,opening=1.12,module=1.032,index=0,style='bronze',rails=false}=options
  const height=opening-.12,length=x1-x0,x=(x0+x1)/2
  const row=Math.max(1,Math.round(length/module))
  const w=length/row
  const pale=style==='silver'
  const base=depth,frame=pale?0x969fa3:bronze
  const jamb=.055
  bay.box('frame',x,y,base-.05,length,opening,.105,dark,'FRLTD')
  bay.box('frame',x,y-opening/2+.017,base+.054,length+.021,.083,.222,pale?0xc2c7c7:bronzeLip,'FTD')
  bay.box('frame',x,y+opening/2-.017,base+.059,length+.018,.095,.232,frame,'FTD')
  bay.box('frame',x,y-opening/2-.041,base+.166,length,.039,.037,frame,'FD')
  for(let j=0;j<=row;j++){
    const at=x0+j*w
    const wide=j%4===0
    bay.box('frame',at,y,base+.064,wide?.074:jamb,height+.026,wide?.13:.098,frame,'FRL')
    if(j===row)continue
    const u=j/4,v=(j+1)/4
    const tint=finish(Math.floor(j/3)*3+index*5+Math.floor(j/11))
    bay.glass(at+w/2,y,base+.024,w-.042,height+.025,tint,u,v,.31,.75)
    if(j%5===2){
      bay.box('frame',at+w/2,y+height*.135,base+.065,w-.048,.037,.063,frame,'FTD')
      bay.box('frame',at+.112,y-.037,base+.11,.117,.024,.04,silver,'FT')
    }
  }
  if(rails){
    for(const h of [-.28,0,.28])bay.box('frame',x,y+h,base+.28,length,.041,.083,bronze,'FTD')
    for(let j=0;j<=row;j+=2)bay.box('frame',x0+j*w,y,base+.23,.04,opening,.20,frame,'FRL')
  }
  bay.zone.stats.rows++
}
export function elevation(bay,levels=5,options={}){
  const {first=18.34,pitch=3.81,base=16,opening=1.14,depth=.12,style='bronze',title='',offset=0,intervals,rails=false,parapet=0}=options
  const w=bay.length,half=w/2
  const top=options.top??first+(levels-1)*pitch+3.11
  for(let j=0;j<levels;j++){
    const y=first+j*pitch
    const [x0,x1]=intervals?intervals(j,y):[0,w]
    if(x1-x0<1)continue
    const shell=depth+.17
    const last=j===levels-1
    const bottom=y+opening/2
    const limit=last?top:y+pitch-opening/2
    const width=x1-x0
    const mid=(x0+x1)*.5
    ribbon(bay,x0+.05,x1-.05,y,{depth,opening,index:j+offset,style,rails})
    if(limit>bottom){
      bay.box('brick',mid,(limit+bottom)*.5,shell/2-.036,width,limit-bottom+.012,shell+.07,clay[(j+offset)%5],'FRLTD')
      bay.box('frame',mid,bottom-.008,shell-.015,width,.035,.053,0x6f4935,'FD')
    }
    if(!j){
      const bottom=y-opening/2
      bay.box('brick',mid,(bottom+base)*.5,shell/2-.036,width,bottom-base,shell+.07,0xfdf4e9,'FRLTD')
      bay.box('frame',mid,base+.053,shell/2,width,.105,shell+.062,0x9b8d7d,'FRLTD')
    }
  }
  if(!intervals){
    bay.box('frame',half,top+.037,depth*.47,w+.04,.093,depth+.5,0xb5aa98)
    if(parapet>0)bay.box('plaster',half,top+parapet*.5,depth*.44,w-.07,parapet,.204,0xdddada)
  }
  if(title)bay.title(title,half,top-1.207,depth+.216,Math.min(w*.79,title.length*.487),1.04)
}
export function screens(bay,base=11.31,ceiling=16,options={}){
  const {depth=.118,doors=true,arcade=false,size=3.91,stone=false,closed=false}=options
  const count=Math.max(1,Math.round(bay.length/size)),step=bay.length/count
  const height=ceiling-base
  const frame=stone?0x676d6e:0x483b30
  const glassHeight=Math.min(height-.66,3.68)
  const near=base+(arcade?.1:.24),top=near+glassHeight
  bay.box('frame/solid',bay.length/2,(ceiling+base)*.5,depth-(options.recessed?.length?.102:.052),bay.length,height,.1,dark,'FRL')
  for(let j=0;j<count;j++){
    const shallow=options.recessed?.includes(j)
    const inset=shallow?.007:depth+.025
    const bead=shallow?.006:.07,profile=shallow?.023:.115
    const at=j*step
    const entry=doors&&(j===Math.floor(count*.45)||(count>9&&j===count-2))
    const panel=closed&&j%4===1
    const x=at+step/2
    if(panel){
      bay.box('brick/solid',x,(base+ceiling)/2,depth,step,height,.33,0xffeeea)
      continue
    }
    const sill=entry?base+.021:near
    const h=top-sill
    const n=entry?4:3
    const unit=(step-.22)/n
    const left=at+.11
    const windowTop=Math.min(top-.58,base+2.42)
    for(let k=0;k<n;k++){
      const u=left+unit*(.5+k)
      const swing=entry&&(k===1||k===2)
      const b=inset+(swing?.063:0)
      bay.glass(u,(top+sill)/2,b,unit-.032,h-.055,finish(j*7+Math.floor(k/3)),k/n,(k+1)/n,.038,.971,true)
      bay.box('frame/solid',left+k*unit,(top+sill)/2,inset+bead,k?.06:.092,h,profile,frame,'FRL')
      if(swing){
        const grip=u+(k===1?1:-1)*(unit/2-.13)
        bay.box('frame',u,(sill+windowTop)/2,b+.022,unit-.015,windowTop-sill,.042,0x423f3a,'RL')
        bay.box('frame',u,sill+.128,b+.039,unit-.025,.248,.061,0x737472,'FTD')
        for(const y of [.74,1.46])bay.box('frame/solid',grip,base+y,b+.077,.025,.024,.119,silver)
        bay.post('frame/solid',grip,base+1.1,b+.134,.014,.815,0xe6e7dc,10)
        bay.box('frame',u,windowTop-.076,b+.03,unit-.014,.123,.071,0x64625b,'FRLTD')
        for(const alt of [.74,1.46]){
          bay.box('frame',grip,base+alt,b+.032,.089,.106,.037,dark,'FRLTD')
          bay.box('frame',grip,base+alt,b+.055,.068,.072,.014,silver,'FRLTD')
        }
        bay.box('frame',u,windowTop-.089,b+.093,.447,.077,.067,dark,'FRLTD')
        bay.box('frame',u,windowTop-.089,b+.13,.319,.052,.014,silver,'FRLTD')
        bay.zone.stats.doors++
      }
      bay.box('frame',u,base+1.224,b+(shallow?.003:.012),unit-.078,.03,.01,0xb7b3a4,'F')
    }
    bay.box('frame/solid',at+step-.11,(top+sill)/2,inset+bead+.001,.092,h,profile,frame,'FRL')
    bay.box('frame',x,windowTop,inset+bead+.002,step-.21,.084,shallow?.023:.142,frame,'FTD')
    bay.box('frame',x,top-.024,inset+bead+.002,step-.21,.077,shallow?.023:.14,frame,'FTD')
    bay.box('frame',x,sill+.017,inset+bead+.001,step-.21,.06,shallow?.023:.152,frame,'FTD')
    if(!entry){
      bay.box('stone/solid',x,(base+sill)*.5,depth,step-.15,sill-base,depth+.24,0xc2b6a5,'FTD')
      bay.box('frame',x,sill+.014,depth+.17,step-.13,.041,.203,0x9c9284,'FTD')
      bay.box('frame',x,sill-.023,depth+.264,step-.137,.034,.023,0x574a41,'FD')
      for(const s of [-1,1])bay.box('frame',x+s*step*.319,sill+.013,depth+.273,.091,.012,.009,dark,'F')
    }
    bay.box(arcade?'plaster':'brick',x,(top+ceiling)/2,depth,step,ceiling-top,.22,0xf9f0e7,'FTD')
    if(j===0)bay.box('brick/solid',at+.033,base+height/2,depth-.023,.259,height,.46,0xfcece5)
    bay.box(arcade?'pier/solid':'brick/solid',at+step-.034,base+height/2,depth-.013,.26,height,.46,0xfbeee5)
  }
}
export function colonnade(bay,base=11.31,ceiling=16,options={}){
  const {inset=1.85,radius=.36,offset=1.65,skip=[],count=Math.max(2,Math.round(bay.length/8)+1)}=options
  const height=ceiling-base
  const width=bay.length-offset*2
  for(let j=0;j<count;j++){
    if(skip.includes(j))continue
    const x=offset+width*j/(count-1)
    bay.post('pier/solid',x,base+height*.5,-inset,radius,height+.015,0xd8e1e2,24)
    bay.post('frame',x,base+.09,-inset,radius+.011,.18,0x626059,24)
    bay.post('frame',x,base+.178,-inset,radius+.023,.025,0xb3b0a6,24)
    bay.post('frame',x,ceiling-.061,-inset,radius+.043,.122,0x868079,24,radius+.134)
    bay.post('frame',x,base+.21,-inset,radius+.014,.018,0x3c3936,24)
    bay.post('frame',x,ceiling-.155,-inset,radius+.017,.019,0x766e69,24)
    bay.zone.stats.columns++
  }
  const spacing=width/(count-1)
  const lamps=Math.min(Math.round(spacing/3.47),Math.floor(spacing/(radius*2+1.68)))
  for(let j=0;j<lamps*(count-1);j++){
    const x=offset+spacing*((j+.5)/lamps)
    bay.box('frame',x,ceiling-.057,-inset,1.29,.112,.168,0x9a9a93)
    bay.box('lamps',x,ceiling-.12,-inset,1.22,.029,.118,0xfff4d9,'FRLDB')
  }
}
