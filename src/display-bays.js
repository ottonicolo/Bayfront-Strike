const ink=0x202c35,ivory=0xfffcf1,white=0xf3f2e8,steel=0x445359,alloy=0xa5b1b2
const books=[0x794040,0xd9bd8a,0x384864,0x385f57,0x7c5438,0xefe2c9,0x6e7786,0x9c765c,0x8a394b]

export const deskLabels={
  service:['Service Counter','服务台','服務台'],
  self:['Self Check','自助借还','自助借還']
}

export function bayType(building,bands,i){
  if(bands<2||building.plan.right>8||i===bands-1)return
  const n=bands-i-2
  if(building.code==='L')return ['service','self',null,'books',null,null,'model',null,'books'][n]
  if(n%3)return
  if(building.type==='sport'||building.code==='FSH')return n===3?'model':'trophies'
  if(building.code==='V')return 'fashion'
  if((building.code==='GHX'||building.code==='S')&&n===3)return 'cafe'
  if(building.type==='lab')return 'lab'
  if(!n&&['M','AG','G','S','JCA'].includes(building.code))return 'service'
  return n&&building.type==='academic'?'books':'model'
}

function volumes(box,width,y,z,seed){
  const count=Math.floor(width/.062)
  const size=width/count
  for(let i=0;i<count;i++){
    if((i+seed)%29<2)continue
    const x=width*-.5+(i+.5)*size
    const h=.212+.011*((i*7+seed*3)%8)
    const tint=books[(i*7+seed+(i>>2))%books.length]
    const front=z+.005*((seed+i*3)%5)
    box(x,y+h*.5,front-.103,size*.91,h,.206,tint)
    box(x,y+.048,front+.002,size*.764,.016,.003,white)
  }
}

function service(box,w,accent,linen){
  box(0,1.48,-1.656,w,1.18,.059,0xad967d,'wood')
  box(0,1.356,-1.493,w,.041,.354,0x8e745d,'wood')
  box(0,1.744,-1.493,w,.041,.354,0x8e745d,'wood')
  volumes(box,w*.305,1.38,-1.374,1)
  for(const side of [-1,1])box(side*w*.317,1.53,-1.385,w*.323,.301,.002,white,'spines0')
  for(const side of [-1,1]){
    const x=side*w*.238
    box(x,1.92,-1.591,w*.411,.321,.08,linen)
    box(x,1.82,-1.535,.153,.015,.029,steel)
    box(x,.997,-.744,.592,1,.415,ink,'shadow')
    box(x+side*.38,.997,-.406,.438,1,.46,ink,'shadow')
    box(x,1.117,-.79,.068,.207,.068,steel)
    box(x,1.24,-.786,.536,.33,.04,ink,'enamel',side*-.212,-.121)
    box(x,1.248,-.76,.25,.107,.036,steel,'enamel',side*-.212,-.121)
    box(x,1.093,-.735,.044,.231,.038,ink)
    box(x,1.006,-.717,.264,.023,.171,steel)
    for(let j=0;j<4;j++)box(x+side*.38,1.01+j*.042,-.379,.216,.039,.295,j%2?white:accent,'enamel',.07*j)
  }
  box(0,.997,-.321,.718,1,.298,ink,'shadow')
  box(0,1.091,-.312,.365,.185,.115,ink)
  box(0,1.098,-.245,.312,.122,.025,0x456469)
  box(0,1.131,-.228,.237,.022,.006,0xbdfbed,'light')
}

function station(box,w,accent){
  for(const side of [-1,1]){
    const x=w*side*.222
    box(x,.997,-.446,.894,1,.81,ink,'shadow')
    box(x,1.293,-.48,.54,.596,.263,0xd0d0c7,'enamel',0,-.138)
    box(x,1.38,-.324,.467,.344,.041,ink,'enamel',0,-.138)
    box(x,1.39,-.298,.421,.293,.023,white,'light',0,-.138)
    box(x,1.497,-.266,.402,.054,.009,accent,'enamel',0,-.138)
    for(const dir of [-1,1]){
      box(x+dir*.098,1.367,-.282,.165,.151,.008,dir>0?accent:0x266871,'enamel',0,-.138)
      box(x+dir*.098,1.386,-.265,.086,.068,.011,ivory,'enamel',0,-.138)
    }
    box(x,1.143,-.358,.402,.046,.041,ink)
    box(x,1.129,-.331,.34,.008,.017,0x88f6de,'light')
    box(x,1.01,-.291,.639,.035,.41,steel)
    box(x,1.037,-.217,.43,.016,.256,0x222a28)
  }
  box(0,1.705,-1.586,w,.074,.355,accent)
  box(0,1.523,-1.582,w,.274,.311,0xcbbd99,'wood')
  for(const side of [-1,1])box(side*w*.24,1.553,-1.421,w*.37,.051,.027,ink)
}

function trophies({box,rod},w){
  for(let i=-1;i<=1;i++){
    const x=i*w*.261,y=i?1.066:1.18,metal=i===1?0xb58155:i?0xc3c8d2:0xdcb765
    box(x,.997,-.553,.982,1,.711,ink,'shadow')
    box(x,(.993+y)*.5,-.558,.476,y-.993,.373,0x543634,'wood')
    box(x,y+.071,-.558,.257,.142,.201,ink)
    box(x,y+.075,-.451,.164,.076,.013,metal)
    box(x,y+.165,-.558,.216,.055,.216,metal,'post')
    box(x,y+.255,-.558,.071,.156,.071,metal,'post')
    for(let j=0;j<5;j++)box(x,y+.32+j*.051,-.558,.153+j*.052,.055,.153+j*.052,metal,'post')
    box(x,y+.554,-.558,.369,.018,.369,metal,'post')
    for(const side of [-1,1]){
      rod(x+side*.133,y+.49,-.558,x+side*.277,y+.528,-.558,.024,metal)
      rod(x+side*.277,y+.528,-.558,x+side*.259,y+.432,-.558,.024,metal)
      rod(x+side*.259,y+.432,-.558,x+side*.095,y+.323,-.558,.024,metal)
    }
  }
}

function exhibit(box,w,style){
  box(0,.997,-.525,w*.993,1,.959,ink,'shadow')
  const z=-.515
  box(0,1.049,z,w*.822,.11,.712,0x8c7255,'wood')
  box(0,1.116,z,w*.808,.025,.689,0xe8e0c9)
  const height=style%4+5
  for(let j=0;j<height;j++){
    const x=w*(.088+j*.0094),y=1.156+j*.068,yaw=style%2?j*.075:0
    box(x,y,z,w*.271,.06,.286,0x47616d,'enamel',yaw)
    box(x,y+.031,z,w*.308,.016,.342,style%2?ivory:0xb76f60,'enamel',yaw)
  }
  for(let i=0;i<6;i++){
    const y=.17+.151*Math.abs(Math.cos(style+i*.386))
    const x=w*(-.335+i*.05)
    box(x,1.128+y*.5,z,w*.043,y,.285,0x995346,'enamel',0)
    box(x,1.128+y,z,w*.044,.016,.315,0xdfb58e)
  }
  for(const side of [-1,1]){
    box(side*w*.256,1.204,-.272,.241,.133,.034,ink,'enamel',0,-.42)
    box(side*w*.256,1.211,-.249,.188,.059,.013,ivory,'enamel',0,-.42)
  }
}

function objects(box,kind,w,style,dressForm){
  const theme=kind==='fashion'?1:kind==='cafe'?2:kind==='lab'?0:3
  const poster=Math.min(w*.603,1.54)
  box(0,1.535,-.943,poster+.068,poster*.526+.061,.051,steel)
  box(0,1.535,-.915,poster,poster*.526,.002,theme,'panels')
  if(kind==='cafe'){
    for(let j=-1;j<=1;j++){
      const x=j*w*.287
      box(x,.997,-.448,.681,1,.594,ink,'shadow')
      box(x,1.015,-.448,.368,.038,.368,white,'post')
      box(x,1.08,-.448,.244,.101,.244,0xcfbe9b,'post')
      box(x,1.143,-.448,.276,.056,.276,j===1?0x993d35:ivory,'post')
      box(x,1.173,-.448,.244,.015,.244,j===-1?0xe1ad50:0x794c28,'post')
      for(const s of [-1,1])box(x+.123+s*.016,1.197,-.448,.012,.014,.434,0x905735,'enamel',0,-.139)
    }
  }else if(kind==='fashion'){
    for(const side of [-1,1]){
      const x=side*w*.342
      box(x,.997,-.51,.556,1,.531,ink,'shadow')
      box(x,1.084,-.51,.365,.176,.36,0xbfa783,'wood')
      dressForm((a,b,c,...args)=>box(a,b,c-.51,...args),style+side,x,1.172)
    }
  }else exhibit(box,w,style)
}

export function displayBay(art,sign,kind,u,v,pitch,h,style,accent,lining,lang,dressForm){
  const {at,box}=art
  const yaw=-Math.PI*.5,w=pitch-.542,bottom=.994,top=Math.min(2.403,h-.611)
  const header=deskLabels[kind]?.[lang]
  const depth=header?1.747:kind==='books'?.549:1.018
  const y=(bottom+top)*.5
  at(u,v,yaw)
  box(0,.475,-.055,pitch,.95,.11,ivory,'plaster')
  box(0,(h+top)*.5,-.055,pitch,h-top,.11,ivory,'plaster')
  box(0,y,-depth,w+.071,top-bottom+.022,.062,0xb7ae9b,'wood')
  for(const side of [-1,1]){
    box(side*(w+pitch)*.25,y,-.055,(pitch-w)*.5,top-.95,.11,ivory,'plaster')
    box(side*(w+.052)*.5,y,-depth*.5,.053,top-bottom+.004,depth,lining,'wood')
    box(side*(w+.03)*.5,y,.026,.095,top-bottom+.086,.107,steel)
    box(side*(w-.045)*.5,y,.034,.021,top-bottom-.02,.055,alloy)
  }
  box(0,.967,-.5*depth+.07,w+.181,.054,depth+.151,0xe0d8c8)
  box(0,top-.016,-.5*depth+.04,w+.16,.048,depth+.082,steel)
  box(0,top-.048,-.357,w*.91,.017,.11,0xffecbe,'light')
  box(0,top-.196,-.042,w+.017,.324,.068,header?accent:ink)
  box(0,top-.361,-.036,w,.011,.088,0xceaa6c)
  if(header){
    sign(header,u-.007,top-.19,v-.074,w*.741,.208,yaw)
    box(-w*.393,top-.196,.004,.012,.186,.011,ivory)
    sign(kind==='self'?'02':'01',u-.015,top-.191,v-w*.444,.181,.108,yaw)
  }else{
    for(const side of [-1,1])box(side*w*.311,top-.196,.002,w*.233,.011,.02,0xffecc7,'light')
    box(0,top-.196,.002,w*.241,.01,.02,0xffecc7,'light')
  }
  box(0,y-.184,.001,w,top-bottom-.368,.012,0x9cbfc4,'glass')
  for(const side of [-1,1])box(side*w*.34,y,.012,.025,top-bottom,.048,alloy)
  if(kind==='service')service(box,w,accent,lining)
  else if(kind==='self')station(box,w,accent)
  else if(kind==='trophies')trophies(art,w)
  else if(kind==='books'){
    for(let j=0;j<3;j++){
      const shelf=.994+j*.348
      if(j)box(0,shelf-.017,-.285,w,.034,.361,0xb89064,'wood')
      volumes(box,w-.12,shelf,-.151,style+j)
    }
  }else objects(box,kind,w,style,dressForm)
  at()
}
