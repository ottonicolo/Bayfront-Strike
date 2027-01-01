const campus={
  L:[.39,.94,1.86,1.86,3.82],M:[.44,1.02,1.72,1.72,2.90],V:[.21,1.38,1.64,1.76],
  VA:[.59,1.68,1.68,1.68,3.14],VS:[1.18,2.32,1.98],AG:[.49,1.4,1.64,1.64,4.78],
  BC:[1.01,1.82,1.77],CD:[1.12,1.84,1.89],CF:[1.08,1.52,1.93],
  DE:[.47,1.75,1.67,1.67,4.71],EF:[1.08,1.85,1.81],FG:[1.14,1.93,1.88],
  FJ:[.98,3.87,1.86,1.86,4.69],GH:[.62,2.26,1.69,1.69,4.58],HJ:[.56,2.69,1.46,1.76,4.89],
  P:[.59,1.59,1.72,1.72,3.61],PQ:[.89,1.89,1.74],QR:[1.04,2.08,1.79],
  QT:[.93,1.78,1.83],ST:[1.06,2.04,1.84],TU:[.84,1.75,1.76,1.76,5.01],
  R:[.87,1.69,1.74],S:[.47,1.49,1.77,1.77,4.69],N:[.94,3.62,1.82],
  U:[.29,2.92,1.74,1.46,4.66],W:[1.11,1.75,1.97,1.97,4.66],WH:[.91,1.79,1.86],
  X:[.97,2.61,1.71,1.71,0,.85],JCA:[1.05,2.64,1.96,1.96,0,.12],
  UG:[.92,1.93,1.88],GHX:[.66,2.26,1.84,1.84,4.58],
  CCST:[.32,1.31,1.28,1.93,5.38],FSH:[1.17,1.86,1.96],
  MN:[.79,1.77,1.81,1.81,0,.17],
  A:[.31,1.45,1.74,1.43],B:[.51,3.05,1.66,1.66,4.78],C:[.43,2.86,1.68,1.52,4.71],
  D:[.43,1.83,1.62,1.62,4.71],E:[.77,3.17,1.75,1.46,0,-.37],
  F:[.42,2.51,1.73,1.46,4.69],G:[.46,3.31,1.73,1.73,4.58],
  H:[.53,1.24,1.87,1.87,4.58],J:[.61,.98,1.72],
  Q:[.36,3.26,1.45,1.6],T:[.26,3.03,1.28,1.43,5.02]
}
const variants={
  canopy:{UG:[.97,3.88,1.91],FJ:[1.13,1.98,1.94],EF:[.61,1.95,1.86,1.86,4.69],
    E:[.46,1.54,1.75,1.43,0,-.33],F:[.32,1.06,1.34,1.72,4.69],J:[.78,1.6,1.82,1.82,0,-.11]},
  highrise:{M:[.45,1.51,1.73,1.73,3.03],R:[.52,1.68,1.77,1.46],MN:[.83,2.79,1.84,1.84,0,.17]},
  switchyard:{V:[.74,1.93,1.46,1.91],VA:[.82,3.24,1.88]}
}
const finishes={
  academic:[0x49474a,0xaa4b39,0xd6c9b7],
  library:[0x34383a,0xd1a05c,0xf6e3bd],
  office:[0x374650,0x91bac5,0xcfdddf],
  design:[0xeeeae3,0x7c959f,0xf5f6f1],
  sport:[0x345a60,0x72b6a6,0xd5ede8],
  lab:[0x3e4a55,0xc99854,0xcedae1],
  gallery:[0xd1ceca,0xa0283e,0xf5eddb],
  hall:[0x453b3a,0xb28451,0xf0dfc4],
  cafe:[0x573f35,0xc78449,0xf0dcbb]
}
const black=0x1a2226,silver=0xc7cdca,ivory=0xfff0cb,chrome=0xe2dfd4

export function vestibule(arena,h,rails,trim,panes,lit){
  const [front,rear,left,right=left,ceiling=0,rake=0]=variants[arena.id]?.[h.code]??campus[h.code]
  const [frame,inlay,lining]=finishes[h.type]
  const span=left+right,offset=(right-left)*.5,depth=rear+front,center=(rear-front)*.5
  const flush=front<.36,open=front>.72,lip=flush?.072:.123
  const canopy=2.5+lip*.5
  trim.box(offset,canopy,center,span,lip,depth,frame,0,rake)
  rails.box(offset,canopy+lip*.5,-front+.023,span+.012,.022,.085,silver)
  trim.label(offset,canopy-.012,-front-.003,span-.035,lip*.3,inlay,false)
  trim.box(offset,2.49,-front*.58,span-.12,.026,front*.61,lining)
  const jambDepth=rear<1.12?rear-.025:rear<1.59?.59:.37
  const indoor=ceiling>0
  for(const sign of [-1,1]){
    const radius=sign>0?right:left
    const outer=Math.max(1.256,Math.min(radius-.093,open?1.55:1.44))
    const width=outer-1.1,x=sign*(outer+1.1)*.5
    const pull=sign*1.196,edge=sign*(outer-.023)
    rails.box(x,1.25,jambDepth*.5,width,2.505,jambDepth,frame)
    trim.box(x,1.093,-.012,width-.013,1.958,.04,black)
    panes.label(x,1.134,-.035,width-.059,1.77,chrome,false)
    for(const y of [1.01,1.069])trim.label(x,y,-.039,width-.059,y===1.01?.031:.012,chrome,false)
    rails.box(edge,1.229,-.022,.035,2.454,.095,silver)
    lit.label(sign*1.12,1.16,-.043,.013,1.677,0x85ecd6,false)
    const base=h.code==='FSH'&&sign>0?.479:.183
    rails.box(x,(base-.277)*.5,jambDepth*.5-.026,width+.008,base+.277,jambDepth+.058,0x50565a)
    panes.box(sign*(outer+.002),1.135,jambDepth*.5,.008,1.77,jambDepth-.075,chrome)
    rails.box(edge,1.22,jambDepth-.02,.054,2.44,.046,silver)
    trim.label(x,base-.015,-.059,width-.01,.014,silver,false)
    for(const y of [.803,1.402])rails.box(pull,y,-.076,.034,.037,.093,0x919795)
    trim.box(pull,1.103,-.13,.031,.754,.03,chrome)
    for(const y of [.803,1.402]){
      trim.label(pull,y,-.047,.067,.083,black,false)
      trim.label(pull,y,-.051,.049,.066,silver,false)
    }
    trim.label(pull,1.098,-.147,.012,.454,lining,false)
    const u=sign*(radius-.056),run=depth+rake*(u-offset)
    rails.box(u,2.456,run*.5-front,.085,.097,run,frame)
    if(indoor&&(h.code!=='W'||sign<0)){
      const hang=h.code==='W'?1.41:h.code==='FJ'?.58:.35
      const hook=h.code==='W'?-1.51:h.code==='HJ'?.4+.66*sign:.86*sign
      rails.box(hook,(2.5+ceiling)*.5,hang,.039,ceiling-2.48,.039,silver)
      trim.box(hook,2.516+lip,hang,.106,.047,.106,frame)
      trim.box(hook,ceiling-.013,hang,.12,.055,.12,frame)
    }
    if(open){
      const gap=front-.13
      rails.box(sign*(outer-.053),2.36,-gap*.5,.051,.054,Math.hypot(.29,gap),silver,Math.atan2(.29,gap))
    }
    const length=rear+rake*(x-offset)-jambDepth
    if(length>.24){
      const mid=jambDepth+length*.5
      trim.box(edge,2.385,mid,.04,.245,length,frame)
      rails.box(edge,2.256,mid,.054,.031,length,silver)
    }
    const lamp=sign*.719
    const w=flush?.34:open?.68:.47
    trim.box(lamp,2.473,-front*.58,w+.044,.013,.094,black)
    lit.box(lamp,2.465,-front*.58,w,.011,.072,ivory)
  }
  if(open)for(let i=1;i<5;i++)trim.box(offset,2.486,-front*(.113+i*.068),span-.17,.048,.026,frame)
  rails.box(0,2.298,jambDepth*.5,2.542,.394,jambDepth,frame)
  trim.box(0,2.464,-.027,.32,.084,.072,black)
  trim.label(0,2.458,-.065,.244,.035,frame,false)
  lit.label(.101,2.458,-.068,.018,.009,0x8ffdda,false)
  trim.box(0,-.125,-.14,2.207,.293,.3,0x555f62)
  rails.label(0,.023,-.153,2.18,.178,silver)
  for(let i=0;i<3;i++)trim.label(0,.025,-.1-i*.052,2.17,.019,black)
}
