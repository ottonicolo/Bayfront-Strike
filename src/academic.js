import {District} from './fabric.js'
import {elevation,screens,colonnade,ribbon} from './wings.js'

const names={
  A:'鍾 士 元 樓     CHUNG SZE YUEN BUILDING',
  BC:'BC WING',
  C:'香港中華廠商聯合會樓     CMA BUILDING',
  D:'呂 志 和 樓     LUI CHE WOO BUILDING',
  E:'陳 瑞 槐 樓     CHAN SUI WAI BUILDING',
  F:'唐 炳 源 樓     TANG PING YUAN BUILDING',
  H:'何 鴻 燊 樓     STANLEY HO BUILDING',
  J:'陳 大 河 樓     CHAN TAI HO BUILDING',
  Q:'蒙 民 偉 樓     MONG MAN WAI BUILDING',
  T:'周 亦 卿 樓     CHOW YEI CHING BUILDING',
  U:'葉 傑 全 樓     YIP KIT CHUEN BUILDING'
}

function wing(district,span,foot,levels,name,options={}){
  const bay=district.axis(...span)
  const h=options.base??16
  const g=options.ground??11.30
  elevation(bay,levels,{title:names[name]||'',...options})
  if(foot){
    if(!options.open)screens(district.axis(...foot),g,h,options.shop)
    if(options.piers!==false)colonnade(bay,g,h,options.piers)
  }
}

function east(s){
  wing(s,[-26.86,104.31,-27.0,65.18],[-30.19,107.3,-30.35,65.62],5,'J',{top:36.91,piers:{inset:1.64},shop:{closed:true}})
  wing(s,[12.07,104.21,-26.95,104.33],[11.61,107.42,-29.66,107.52],5,'E',{open:true,top:36.73,parapet:2.47,piers:{inset:1.88,radius:.414}})
}

function portal(b,base,code,options={}){
  const {depth=.118,step=3.91,ceiling=16}=options
  const n=Math.max(1,Math.round(b.length/step)),w=b.length/n
  const mid=(Math.floor(n*.45)+.5)*w
  const span=(w-.22)*.5,x=mid+span*.5
  const top=Math.min(ceiling-.66,base+3.68)+.24
  const y=(ceiling+top)/2
  const width=code.length===1?.64:1.07
  b.box('frame',mid,y,depth+.133,width,.563,.064,0x4f4039,'FRLTD')
  b.box('frame',mid,y,depth+.17,width-.032,.531,.023,0x802e39,'FRLTD')
  b.title(code,mid,y,depth+.186,width-.131,.481,'#fff3e0')
  for(const a of [-1,1]){
    b.box('frame',mid+span*.5*a,base+1.244,depth+.145,.061,2.369,.082,0x827971,'FRLTD')
    b.box('frame',mid+span*.5*a,base+1.244,depth+.188,.027,2.363,.014,0xbcb7aa,'FRL')
    b.box('frame',mid+span*.25*a,base+2.348,depth+.174,.293,.081,.098,0xb0ab9e,'FRLTD')
  }
  b.box('frame',x,base+1.128,depth+.209,.104,.248,.05,0x252628,'FRLTD')
  b.box('lamps',x,base+1.201,depth+.236,.064,.011,.01,0xb0dcbc,'F')
  b.box('frame',mid,base+.031,depth+.172,span+.088,.049,.239,0x88877f,'FTD')
}

function coreB(s){
  const b=s.axis(-80.166,192.366,-79.18,192.199)
  const h=5.244
  b.box('stone/solid',0,h-.765,.574,3.62,1.53,2.176,0xbdae99)
  b.box('frame/solid',0,h+1.312,-.139,3.341,2.66,.476,0x372f2b)
  for(const side of [-1,1]){
    for(const z of [.491,1.571]){
      b.post('frame',side*1.715,h+.453,z,.029,.945,0xaca89e,10)
      b.post('frame',side*1.715,h+.019,z,.069,.045,0x67665d,10)
    }
    for(const y of [.54,.925])b.box('frame',side*1.715,h+y,.946,.054,.046,1.369,0xb3aea6)
    const at=side*1.578
    b.box('frame',at,h+1.228,.153,.188,2.458,.257,0xb1afa7,'FRLTD')
    b.box('frame',at,h+1.227,.289,.078,2.458,.034,0x76695c,'FRLTD')
    for(const [x,w] of [[.464,.896],[1.214,.546]]){
      b.glass(x*side,h+1.241,.138,w,2.331,side===1?0xc0ced4:0xacbac0,side<0?.06:.52,side<0?.51:.96)
      b.box('frame',x*side,h+.132,.188,w,.236,.093,0x7f817e,'FTD')
      b.box('frame',x*side,h+1.141,.149,w-.062,.047,.014,0xd2ccbb,'F')
    }
    b.box('frame',side*.917,h+1.222,.203,.069,2.444,.139,0x907e6f,'FRL')
    b.box('frame',side*.022,h+1.221,.174,.043,2.442,.076,0x4e4540,'FRL')
  }
  b.box('frame',0,h+2.439,.184,3.368,.178,.309,0x9d968c)
  b.box('frame',0,h+2.532,.398,3.543,.079,.881,0x615a52)
  b.box('frame',0,h+2.403,.363,.302,.107,.116,0x25242a)
  b.box('lamps',0,h+2.484,.637,1.635,.027,.098,0xfff7e1,'FRLDB')
  b.box('frame',-1.578,h+1.122,.326,.124,.197,.053,0x464847,'FRLTD')
  b.box('lamps',-1.578,h+1.17,.354,.084,.016,.009,0xb7e8d0,'F')
}

function southTerrace(s){
  const outer=s.axis(-71.265,189.472,-58.578,176.673)
  ribbon(outer,.218,outer.length-.159,14.017,{opening:2.642,module:1.047})
  outer.box('stone',outer.length/2,12.528,.119,outer.length,.181,.419,0xd9c4a8)
  for(const at of [1.26,6.413,11.593,16.784]){
    outer.box('brick',at,14.079,.175,.263,3.794,.447,0xfff7e6,'FRLTD')
    outer.box('stone',at,12.661,.231,.352,.105,.449,0xc7b79d,'FRLTD')
  }
  const inner=s.axis(-58.5,176.62,-41.18,176.7)
  colonnade(inner,4.47,16,{count:3,inset:1.875,offset:3.88,radius:.401})
  const side=s.axis(-53.38,171.91,-39.84,172.05)
  screens(side,11.27,16,{doors:false})
  side.box('stone',side.length/2,11.197,.095,side.length,.203,.44,0xb09f8b,'FRLTD')
}

function court(s){
  wing(s,[-26.78,122.68,8.75,122.6],[-28.24,120.17,11.6,120.09],5,'',{open:true,top:36.72,parapet:2.42,piers:{inset:1.44}})
  wing(s,[-26.71,158.23,-26.83,122.68],[-28.31,160.34,-28.34,120.20],5,'',{top:36.71,piers:false,shop:{closed:true}})
  wing(s,[8.76,122.61,8.86,158.22],[11.62,120.11,11.71,161.55],5,'',{top:36.73,parapet:2.39})
  wing(s,[8.82,158.19,-26.75,158.25],[11.7,161.60,-28.25,161.70],5,'',{top:36.67,base:16.19,parapet:2.45})
  wing(s,[-30.05,176.6,12.16,176.52],[-31.34,171.56,13.58,171.52],5,'C',{base:16.16,ground:11.36,open:true,top:36.7,parapet:2.47,piers:{inset:2.57,radius:.44}})
  const terrace=s.axis(-31.29,171.623,4.827,171.547)
  screens(terrace,11.36,16.16)
  screens(s.axis(4.85,171.547,13.58,171.526),11.729,16.16,{doors:false})
  portal(terrace,11.36,'CD',{ceiling:16.16})
  portal(s.axis(-28.31,160.34,-28.34,120.2),11.3,'CF')
  portal(s.axis(11.62,120.11,11.71,161.55),11.3,'DE')
  portal(s.axis(11.7,161.60,-28.25,161.70),11.3,'CD',{ceiling:16.19})
  wing(s,[27.21,161.43,27.09,119.23],[24.12,161.42,23.92,120.2],5,'D',{top:36.72,parapet:2.44,ground:8.7,piers:{inset:1.51}})
}

function west(s){
  wing(s,[-80.85,68.74,-42.07,68.69],[-82.75,65.48,-42.6,65.37],6,'',{top:40.14})
  wing(s,[-45.39,68.71,-45.31,104.3],[-42.02,65.58,-42.01,107.2],5,'',{top:36.87})
  wing(s,[-45.26,104.3,-80.82,104.4],[-42.5,107.46,-83.6,108.3],6,'',{top:40.2,open:true})
  screens(s.axis(-42.5,107.46,-55.1,107.718),11.30,16)
  screens(s.axis(-59.92,107.816,-83.6,108.3),11.30,16)
  wing(s,[-80.81,104.37,-80.87,68.73],[-84.12,97.12,-84.075,65.72],6,'',{top:40.14})
  screens(s.axis(-83.58,107.47,-83.66,102.48),11.30,16,{doors:false})
  screens(s.axis(-83.66,102.48,-84.12,97.12),11.30,16,{doors:false})
  wing(s,[-42,50.39,-84.2,50.48],[-42.5,53.8,-83.54,53.57],6,'H',{top:40.42,shop:{closed:true},piers:{inset:1.6}})
  wing(s,[-99.29,65.36,-99.2,107.77],[-95.96,65.76,-95.8,107.14],6,'',{top:40.2,shop:{closed:true}})
}

function entry(s){
  wing(s,[-84.07,122.61,-45.17,122.60],[-83.8,119.52,-42.47,119.38],6,'F',{top:40.14,piers:{inset:1.9,radius:.411},open:true})
  screens(s.axis(-83.8,119.52,-59.92,119.439),11.3,16)
  screens(s.axis(-55.1,119.423,-42.47,119.38),11.3,16)
  wing(s,[-45.17,122.54,-45.1,158.29],[-42.54,123.32,-42.51,160.49],5,'',{top:36.72,piers:{inset:1.67,radius:.394}})
  wing(s,[-45.13,158.29,-66.25,158.34],[-42.67,162.52,-65.3,162.84],5,'',{top:36.65,piers:{inset:2.04,radius:.405}})
  wing(s,[-66.26,158.34,-84.3,176.43],[-65.3,162.83,-81.58,178.39],5,'',{top:36.71,open:true,piers:{inset:2.43,count:4}})
  const hall=s.axis(-65.3,162.83,-77.94,174.911)
  const entrance=s.axis(-77.94,174.911,-80.592,177.443)
  screens(hall,11.22,16,{doors:false})
  screens(entrance,11.22,16)
  portal(entrance,11.22,'B')
  entrance.box('stone',4.367,11.359,.105,1.383,.286,.271,0xc2b8a6,'FRLTD')
  entrance.box('frame',4.363,13.318,.084,.514,.723,.103,0x62564e)
  for(let j=0;j<10;j++)entrance.box('frame',4.363,13.06+j*.058,.159,.48,.026,.068,0x9f9588,'FTD')
  wing(s,[-71.28,189.39,-58.5,176.63],null,5,'',{top:36.72})
  wing(s,[-58.5,176.62,-41.18,176.7],null,5,'',{top:36.67})
  southTerrace(s)
  coreB(s)
  portal(s.axis(-42.67,162.52,-65.3,162.84),11.3,'BC')
  wing(s,[-80.71,143.77,-80.83,122.62],[-82.99,143.37,-83.78,122.61],5,'',{top:36.09,piers:{inset:1.18,count:3}})
  wing(s,[-98.80,161.94,-80.71,143.77],[-98.8,157.18,-82.97,143.46],5,'A',{top:36.06,piers:{inset:1.91,count:4}})
  wing(s,[-99.25,118.36,-99.15,136.20],null,6,'',{top:40.54})
  wing(s,[-99.15,136.20,-105.04,142.18],null,6,'',{top:40.54})
  for(const span of [[-73.54,187.14,-71.28,189.39],[-84.3,176.43,-82.04,178.67],[-117.77,160.66,-116.71,159.68],[-116.71,159.68,-114.8,159.70]]){
    const end=s.axis(...span)
    for(let j=0;j<5;j++)ribbon(end,.04,end.length-.04,18.34+j*3.81,{opening:1.14,index:j})
  }
  const north=s.axis(-105.06,142.16,-164.85,142.37)
  const south=s.axis(-164.77,160.75,-117.77,160.66)
  const terraces=[[-159.02,144.27,-158.98,158.14],[-149.97,144.26,-149.90,157.98],[-140.94,144.26,-140.92,150.32],[-132.08,144.23,-132.06,157.51],[-122.91,144.23,-122.96,157.27]]
  for(let i=0;i<6;i++){
    const y=18.34+i*3.81,settings={opening:1.14,index:i,depth:.086}
    ribbon(north,.05,54.11-i*8.97,y,settings)
    if(i===terraces.length)break
    ribbon(south,5.81+i*8.97,south.length-.05,y,settings)
    const face=s.axis(...terraces[i])
    ribbon(face,.09,face.length-.09,y,settings)
  }
  ribbon(s.axis(-140.91,154.57,-140.90,157.75),.1,3.07,25.96,{index:2})
  screens(s.axis(-104.28,144.25,-167.66,144.20),11.30,15.78)
  screens(s.axis(-166.77,158.45,-114.84,157.2),11.30,15.78)
}

function north(s){
  const o={base:17.18,ground:12.16,top:40.44,first:19.44,pitch:3.8,opening:1.18}
  wing(s,[93.08,-12.65,92.98,-54.98],[88.15,-11.15,87.8,-56.38],6,'Q',{...o,base:16.91,piers:{inset:2.87,count:6}})
  wing(s,[74.55,-51.58,74.72,-15.92],null,6,'',{...o})
  wing(s,[92.92,-66.88,92.84,-109.08],[86.634,-66.33,86.617,-109.53],6,'T',{...o,piers:{inset:3.05,count:6}})
  wing(s,[74.41,-105.58,74.52,-77.59],null,6,'',{...o})
  wing(s,[74.52,-77.58,86.54,-77.6],null,6,'',{...o})
  wing(s,[92.83,-120.75,92.72,-163.10],[89.42,-120.87,89.35,-162.6],6,'U',{...o})
  wing(s,[74.31,-163.09,74.45,-124.11],[75.544,-159.505,75.92,-119.45],6,'U',{...o,piers:false})
  const turn=s.axis(74.23,-163.135,74.23,-159.52)
  turn.box('brick/solid',1.806,14.67,-.67,3.618,5.021,1.34,0xf8e5de,'FRLT')
  turn.box('stone',1.806,12.284,-.658,3.666,.221,1.385,0x958d7c,'FRLT')
  turn.box('frame',1.806,12.4,-.656,3.676,.033,1.396,0x544d45,'FRLT')
  const jamb=s.axis(77.467,-163.084,75.548,-163.092)
  jamb.box('brick',.96,14.67,.001,1.924,5.02,.083,0xf8e5de,'FLR')
  jamb.box('stone',.96,12.284,.032,1.934,.221,.097,0x958d7c,'FLRT')
  turn.box('frame',1.054,13.766,.045,.786,.923,.103,0x473f38)
  turn.box('frame',1.054,13.766,.098,.74,.878,.02,0x892b34,'FLRTD')
  turn.title('U',1.054,13.766,.114,.501,.488)
  wing(s,[35.41,-105.54,74.45,-105.58],null,6,'',{...o})
  wing(s,[74.46,-124.1,35.4,-123.99],[75.91,-119.42,34.12,-118.91],6,'',{...o,piers:{inset:2.44}})
}

export function academic(scene,solid,maps){
  const probes=[]
  const build=(label,center,extent,make)=>{
    const district=new District(label,maps,center,extent)
    make(district)
    probes.push(district.finish(scene,solid))
  }
  build('University Square · EF and FJ',[-5,17,76],[32,29,44],east)
  build('Courtyard · CD and DE',[-8,17,139],[26,24,26],court)
  build('Courtyard · GH and HJ',[-64,17,86],[28,28,28],west)
  build('Core A · Tang Ping Yuen Square',[-64,17,140],[30,28,29],entry)
  build('North · Q to U',[53,20,-85],[49,28,94],north)
  return probes
}
