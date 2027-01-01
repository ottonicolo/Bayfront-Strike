const titles={
  L:[1,'library','Pao Yue-Kong Library','包玉刚图书馆','包玉剛圖書館'],
  M:[2,'office','Li Ka Shing Tower','李嘉诚楼','李嘉誠樓'],
  V:[3,'design','Jockey Club Innovation Tower','赛马会创新楼','賽馬會創新樓'],
  VA:[4,'sport','Shaw Amenities Building','邵逸夫楼','邵逸夫樓'],
  VS:[5,'sport','Shaw Sports Complex','邵逸夫体育馆','邵逸夫體育館'],
  AG:[6,'office','Chung Sze Yuen Building','钟士元楼','鍾士元樓'],
  BC:[7,'academic','Seal of Love Foundation Building','正爱慈善基金楼','正愛慈善基金樓'],
  CD:[8,'academic','CMA Building','香港中华厂商联合会楼','香港中華廠商聯合會樓'],
  CF:[9,'academic','Tang Ping Yuan Building','唐炳源楼','唐炳源樓'],
  DE:[10,'academic','Lui Che Woo Building','吕志和楼','呂志和樓'],
  EF:[11,'academic','Chan Sui Wai Building','陈瑞槐楼','陳瑞槐樓'],
  FG:[12,'academic','Kinmay W. Tang Building','唐温金美楼','唐溫金美樓'],
  FJ:[13,'academic','Chan Tai Ho Building','陈大河楼','陳大河樓'],
  GH:[14,'academic','Wing GH','GH 翼','GH 翼'],
  HJ:[15,'academic','Stanley Ho Building','何鸿燊楼','何鴻燊樓'],
  P:[16,'academic','Anita Chan Lai Ling Building','陈丽玲楼','陳麗玲樓'],
  PQ:[17,'lab','Mong Man Wai Building','蒙民伟楼','蒙民偉樓'],
  QR:[18,'academic','Choi Kai Yau Building','蔡继有楼','蔡繼有樓'],
  QT:[19,'lab','Chow Yei Ching Building','周亦卿楼','周亦卿樓'],
  ST:[20,'academic','Ng Wing Hong Building','伍永康楼','伍永康樓'],
  TU:[21,'lab','Yip Kit Chuen Building','叶杰全楼','葉傑全樓'],
  R:[22,'academic','Shirley Chan Building','陈鲍雪莹楼','陳鮑雪瑩樓'],
  S:[23,'hall','Communal Building','文康大楼','文康大樓'],
  N:[24,'academic','Block N','N 座','N 座'],
  U:[25,'academic','Realink Building','汇信楼','滙信樓'],
  W:[26,'lab','Industrial Centre','工业中心','工業中心'],
  WH:[27,'academic','Ho Iu Kwong Building','何耀光楼','何耀光樓'],
  X:[28,'lab','Block X','X 座','X 座'],
  JCA:[29,'hall','Jockey Club Auditorium','赛马会综艺馆','賽馬會綜藝館'],
  UG:[30,'gallery','University Gallery','大学展览馆','大學展覽館'],
  GHX:[31,'cafe','GH Podium Annexe','GH 平台附属楼','GH 平台附屬樓'],
  CCST:[32,'hall','Chiang Chen Studio Theatre','蒋震剧院','蔣震劇院'],
  FSH:[33,'hall','Fong Shu Chuen Hall','方树泉堂','方樹泉堂'],
  MN:[34,'lab','Block MN','MN 座','MN 座'],
  A:[35,'gallery','Core A','A 座','A 座'],
  B:[36,'academic','Core B','B 座','B 座'],
  C:[37,'academic','Core C','C 座','C 座'],
  D:[38,'lab','Core D','D 座','D 座'],
  E:[39,'academic','Core E','E 座','E 座'],
  F:[40,'academic','Core F','F 座','F 座'],
  G:[41,'office','Core G','G 座','G 座'],
  H:[42,'academic','Core H','H 座','H 座'],
  J:[43,'academic','Core J','J 座','J 座'],
  Q:[44,'lab','Core Q','Q 座','Q 座'],
  T:[45,'lab','Core T','T 座','T 座']
}
const areas={
  campus:[
    ['L',40,71,40,17,34.41,1.03,6,18.75,56.75,'W'],
    ['M',1,7.5,17.5,9.5,87.91,1.03,18,0.75,20.75,'S'],
    ['V',-73,-127.5,11.5,11.5,75.91,4.28,15,-65.25,-120.25,'E'],
    ['VA',-58,-25.5,31.5,31.5,21.16,0.78,2,-42.75,-30.25,'E'],
    ['VS',-108.5,14.5,37.5,35.5,16.66,0.28,2,-104.25,-9.25,'N'],
    ['AG',-90.5,138.5,12.5,10.5,41.91,4.28,7,-81.75,137.75,'E'],
    ['BC',-55.5,165,21.5,12.5,38.16,2.03,7,-59.25,155.75,'N'],
    ['CD',-8.5,167.5,39.5,16.5,36.41,0.28,7,-11.25,149.75,'N'],
    ['CF',-35,142,12.5,23.5,41.91,3.78,8,-53.25,143.75,'W'],
    ['DE',18,134,16.5,27.5,36.66,0.53,6,9.75,137.75,'W'],
    ['EF',-10,113.5,37,15.5,36.41,0.28,6,-5.25,101.75,'N'],
    ['FG',-56.5,112,21.5,11.5,45.16,4.28,8,-62.25,125.75,'S'],
    ['FJ',-36.5,86.5,16.5,35.5,36.41,0.28,6,-26.25,80.75,'E'],
    ['GH',-90,86,11.5,19.5,44.41,0.28,8,-81.75,92.75,'E'],
    ['HJ',-64,64.5,20,6,41.41,1.78,7,-56.25,50.75,'E'],
    ['P',83,15.5,18.5,21.5,27.91,0.28,4,73.75,17.75,'W'],
    ['PQ',85,-29,15.5,16.5,44.16,3.78,8,72.75,-24.25,'W'],
    ['QR',47,-61,16.5,12.5,45.66,0.28,8,51.75,-72.25,'N'],
    ['QT',83.5,-87,15.5,29.5,44.41,4.03,8,72.75,-84.25,'W'],
    ['ST',52.5,-115,18.5,13.5,46.16,4.28,8,51.75,-126.25,'N'],
    ['TU',84.5,-142.5,9.5,33.5,44.66,4.28,8,73.75,-144.25,'W'],
    ['R',25.5,-36,9.5,31.5,57.16,1.03,11,18.75,-42.25,'W'],
    ['S',1,-102.5,33.5,18.5,29.41,0.28,4,0.75,-76.75,'S'],
    ['N',53,-38,21,9,15.41,3.28,2,51.75,-24.25,'S'],
    ['U',87,-192,15.5,11.5,30.66,0.28,5,75.75,-165.25,'W'],
    ['W',56.5,-173.5,17.5,16.5,42.66,1.28,7,57.75,-159.25,'S'],
    ['WH',43,-191.5,12.5,14.5,38.91,0.28,6,54.75,-181.75,'S'],
    ['X',-4.5,-177,14.5,17.5,19.66,1.03,1,9.75,-174.25,'E'],
    ['JCA',57,-99.5,31.5,10.5,18.41,3.53,2,54.75,-87.25,'S'],
    ['UG',27.5,99.25,15.5,9.5,34.41,1.03,6,15.75,95.75,'W'],
    ['GHX',-109.5,85.5,14.5,39.5,18.9,2.27,2,-81.75,74.75,'E'],
    ['CCST',-127.5,151,8.5,16.5,33.41,1.28,5,-125.25,158.75,'E'],
    ['FSH',-61.5,19,11.5,31.5,12.48,1.6,1,-71.25,17.75,'S'],
    ['MN',2.5,-4.5,12.5,7.5,83.66,1.03,17,3.75,-15.25,'N'],
    ['A',-109,159,7.5,7.5,43.41,3.28,7,-116.25,158.75,'W'],
    ['B',-81.25,184.25,6,6,43.91,3.78,7,-80.25,173.75,'N'],
    ['C',-36,167.5,7.5,7.5,44.16,0.78,7,-26.25,158.75,'N'],
    ['D',18,167.5,7.5,7.5,44.16,0.78,7,9.75,158.75,'W'],
    ['E',18,113.5,7.5,7.5,44.16,0.78,7,15.75,104.75,'N'],
    ['F',-36,113.5,7.5,7.5,44.16,0.78,7,-26.25,104.75,'N'],
    ['G',-90,113.5,8.5,8.5,47.91,2.78,7,-80.25,104.75,'E'],
    ['H',-90,59.5,7.5,7.5,47.16,0.78,7,-81.75,66.75,'S'],
    ['J',-36,59.5,7.5,7.5,44.16,0.78,7,-29.25,59.75,'E'],
    ['Q',83.5,-61,7.5,7.5,48.91,2.78,7,63.75,-69.25,'W'],
    ['T',83.5,-115,7.5,7.5,49.16,1.78,7,72.75,-123.25,'W']
  ],
  canopy:[
    ['L',23.5,71,7,17,34.41,1.03,6,18.75,56.25,'W'],
    ['UG',23.5,99.25,7.5,9.5,34.41,1.03,6,13.75,93.75,'W'],
    ['FJ',-33.5,86.5,11,35.5,36.41,0.28,6,-23.75,81.25,'E'],
    ['EF',-10,113.5,37,15.5,36.41,0.28,6,-6.25,103.75,'N'],
    ['E',17.5,113,7.5,7.5,44.16,.78,7,16.25,106.25,'N'],
    ['F',-35.25,113,6.5,6.5,44.16,.78,7,-28.75,106.25,'N'],
    ['J',-35.25,59.5,7.5,7.5,44.16,.78,7,-28.75,58.75,'E']
  ],
  switchyard:[
    ['V',-82.5,-87,12.5,7.5,48.66,4.53,9,-76.25,-73.75,'E'],
    ['VA',-58,-33.5,31.5,16,21.16,0.78,2,-41.25,-36.25,'E']
  ],
  highrise:[
    ['M',1,7.5,17.5,9.5,87.91,1.03,18,-1.25,21.25,'S'],
    ['R',25.5,-28,9.5,14,57.16,1.03,11,18.75,-26.25,'W'],
    ['MN',2.5,-4.5,12.5,7.5,83.66,1.03,17,3.75,-16.25,'N']
  ]
}

const cache=new WeakMap()
const world=new WeakMap()
export const arenaFor=h=>world.get(h)
const empty=Object.freeze([])
const facing={N:0,E:-Math.PI/2,S:Math.PI,W:Math.PI/2}
const bound=(a,w)=>Math.max(-w,Math.min(a,w))
function entrancePlan(h){
  const {door}=h
  const c=-Math.round(Math.cos(door.yaw)),s=-Math.round(Math.sin(door.yaw))
  const w=(c?h.width:h.depth)/2,d=(c?h.depth:h.width)/2
  const a=(door.x-h.x)*c-(door.z-h.z)*s,b=(door.x-h.x)*s+(door.z-h.z)*c
  const u=bound(a+1.1,w-2.48),v=.9-d
  const x=h.x+c*u+s*v,z=h.z-s*u+c*v
  const hatch=Object.freeze({x,y:h.y,z,yaw:door.yaw})
  const entry=a-u-6.7,end=b-v+6.6
  return Object.freeze({
    x:x+6.7*c-6.6*s,z:z-6.7*s-6.6*c,c,s,yaw:Math.atan2(s,c),
    hatch,entry,end,left:Math.min(-7.8,entry)-1.42,right:Math.max(-7.8,entry)+1.42
  })
}
export function indoorPoint(h,u,v){
  const {x,z,c,s}=h.plan
  return {x:x+c*u+s*v,z:z-s*u+c*v}
}
export function indoorLocal(h,x,z){
  const {x:ox,z:oz,c,s}=h.plan
  return {u:c*(x-ox)-s*(z-oz),v:s*(x-ox)+c*(z-oz)}
}
export function nearHatch(h,x,z,pad=0){
  const {hatch,c,s}=h.plan
  const u=c*(x-hatch.x)-s*(z-hatch.z),v=s*(x-hatch.x)+c*(z-hatch.z)
  return Math.abs(u)<1.35+pad&&v<pad&&v>-.9-pad
}
export function deckLanding(h,x,z){
  x=h.x+bound(x-h.x,h.width*.5-1.05)
  z=h.z+bound(z-h.z,h.depth*.5-1.05)
  const {hatch,c,s}=h.plan
  if(nearHatch(h,x,z,1.15)){
    if(c)z=hatch.z+c*1.15
    else x=hatch.x+s*1.15
  }
  return {x,z,roof:h.id}
}
function district(arena){
  if(!arena?.campusCenter||typeof arena.elevation!=='function'||!Object.hasOwn(areas,arena.id))return
  let index=cache.get(arena)
  if(index)return index
  const [cx,cz]=arena.campusCenter,byId=[]
  const entries=areas[arena.id].map(([code,x,z,width,depth,y,skirt,floors,gx,gz,direction])=>{
    const [id,type,...names]=titles[code]
    const base=arena.elevation(gx-cx,gz-cz)
    const door=Object.freeze({x:gx-cx,z:gz-cz,y:base,yaw:facing[direction]})
    const h={id,code,type,names:Object.freeze(names),x:x-cx,z:z-cz,width,depth,y,skirt,base,door,floors}
    h.plan=entrancePlan(h)
    world.set(h,arena)
    byId[id]=Object.freeze(h)
    return h
  })
  index={entries:Object.freeze(entries),byId}
  cache.set(arena,index)
  return index
}
export function buildings(arena){
  return district(arena)?.entries??empty
}
export function building(arena,id){
  if(Number.isInteger(id)&&id>0&&id<255)return district(arena)?.byId[id]
}
export function roofAt(arena,x,z,pad=0){
  for(const h of buildings(arena)){
    if(Math.abs(x-h.x)<=h.width*.5-pad&&Math.abs(z-h.z)<=h.depth*.5-pad)return h
  }
}
