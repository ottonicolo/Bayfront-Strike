const cache=new WeakMap()
const empty=Object.freeze([])
const themes={
  academic:['classroom','seminar','lecture','classroom','meeting','lecture','commons'],
  library:['commons','stacks','reading','stacks','studio','reading','commons'],
  design:['workshop','studio','gallery','lecture','studio','workshop','studio','meeting'],
  sport:['court','fitness','court','seminar'],
  hall:['auditorium','gallery','seminar','meeting'],
  lab:['laboratory','workshop','seminar','laboratory','office'],
  cafe:['cafe','commons','cafe','meeting'],
  gallery:['gallery','studio','gallery','meeting'],
  office:['office','meeting','office','seminar','office']
}
const labels={
  classroom:['Classroom','课室','課室'],
  lecture:['Lecture theatre','阶梯教室','階梯教室'],
  seminar:['Seminar room','研讨室','研討室'],
  reading:['Study room','自习室','自修室'],
  stacks:['Book stacks','藏书区','藏書區'],
  commons:['Learning commons','共享学习区','共享學習區'],
  studio:['Design studio','设计工作室','設計工作室'],
  workshop:['Model workshop','模型工坊','模型工場'],
  fitness:['Fitness room','健身室','健身室'],
  court:['Sports hall','体育馆','體育館'],
  auditorium:['Auditorium','礼堂','禮堂'],
  laboratory:['Computer lab','电脑室','電腦室'],
  cafe:['Café','咖啡厅','咖啡室'],
  gallery:['Exhibition gallery','展览厅','展覽廳'],
  office:['Office','办公室','辦公室'],
  meeting:['Meeting rooms','会议室','會議室'],
  roof:['Roof terrace','天台','天台']
}
export const storeyHeight=house=>(house.y-house.base)/house.floors
export function legacyRoomType(house,i){
  if(i>=house.floors)return 'roof'
  if(house.type==='library'&&i===house.floors-1)return 'commons'
  if(house.code==='M'&&i===2)return 'laboratory'
  const list=Object.hasOwn(themes,house.type)?themes[house.type]:themes.academic
  return list[Math.max(0,i)%list.length]
}

const departments={
  MN:['workshop','studio','laboratory','seminar','meeting','office','workshop','laboratory','office','seminar','office','meeting','office','lecture','office','meeting','meeting'],
  A:['gallery','commons','reading','seminar','lecture','studio','meeting'],
  B:['commons','seminar','classroom','classroom','reading','office','meeting'],
  C:['lecture','classroom','seminar','office','classroom','meeting','reading'],
  D:['commons','workshop','laboratory','laboratory','classroom','office','meeting'],
  E:['lecture','seminar','classroom','commons','seminar','office','meeting'],
  F:['gallery','lecture','classroom','laboratory','seminar','reading','meeting'],
  G:['commons','office','reading','office','classroom','meeting','seminar'],
  H:['classroom','seminar','reading','lecture','meeting','office','office'],
  J:['seminar','commons','classroom','laboratory','reading','lecture','office'],
  Q:['studio','classroom','laboratory','seminar','workshop','reading','meeting'],
  T:['workshop','studio','laboratory','office','seminar','commons','meeting']
}
const teaching={
  BC:{2:'classroom',3:'seminar',4:'classroom'},CD:{3:'classroom'},CF:{3:'classroom'},
  DE:{4:'classroom'},EF:{3:'classroom'},FJ:{3:'lecture'},HJ:{3:'lecture'},N:{1:'seminar'},
  TU:{1:'lecture',2:'lecture'},U:{2:'classroom'},W:{2:'classroom'},ST:{6:'studio'},
  QT:{6:'workshop',7:'workshop'},GH:{2:'commons'},VA:{0:'commons'}
}
const special={
  'M.4':['laboratory','Student Computer Centre','学生电脑中心','學生電腦中心'],
  'M.16':['meeting','Senate Room','教务会议室','教務會議室'],
  'BC.3':['seminar','Collaborative classroom','互动课室','互動課室'],
  'V.13':['workshop','Fashion design studio','时装设计室','時裝設計室'],
  'W.0':['workshop','Work Bench','创作工坊','創作工坊'],
  'S.3':['cafe','Student canteen','学生饭堂','學生飯堂'],
  'MN.0':['workshop','Textile workshop','纺织工坊','紡織工坊'],
  'N.0':['lecture','Lecture theatre','阶梯教室','階梯教室'],
  'X.0':['court','Sports Centre','体育中心','體育中心'],
  'FSH.0':['court','Sports hall','体育馆','體育館']
}
const rooms=new WeakMap()
function room(house,i){
  let floors=rooms.get(house)
  if(!floors){floors=[];rooms.set(house,floors)}
  if(floors[i])return floors[i]
  const detail=special[house.code+'.'+i]
  const kind=detail?.[0]??teaching[house.code]?.[i]??departments[house.code]?.[i]??legacyRoomType(house,i)
  return floors[i]={kind,title:detail?.slice(1)??labels[kind]}
}
export function roomType(house,i){
  if(i>=house.floors||i<0||house.legacy||!house.id)return legacyRoomType(house,i)
  return room(house,i).kind
}
export function roomName(house,i,lang=0){
  const row=i>=house.floors||i<0||house.legacy||!house.id?labels[legacyRoomType(house,i)]:room(house,i).title
  return row[lang]??row[0]
}

export function furnishings(house,i){
  if(!Number.isInteger(i)||i<0||i>=house.floors)return empty
  let levels=cache.get(house)
  if(!levels){levels=[];cache.set(house,levels)}
  if(levels[i])return levels[i]
  const type=roomType(house,i),height=storeyHeight(house),list=[]
  let seed=i*37
  for(const ch of house.code||'')seed=(seed*31+ch.charCodeAt(0))>>>0
  const reflect=(seed&1)===1
  function add(kind,x,z,w,d,h,turn=0,style=0){
    const yaw=(reflect?-turn:turn)*Math.PI/2
    list.push(Object.freeze({kind,x:reflect?4.4-x:x,z,w,d,h,yaw,style,shade:(seed+list.length*7)%11}))
  }
  const chair=(x,z,turn=0,style=0)=>add('chair',x,z,.52,.52,.83,turn,style)
  const plant=(x,z)=>add('planter',x,z,.63,.63,1.42)
  const book=(x,z,w,d)=>add('bookcase',x,z,w,d,2.04,w<d?1:0)
  const wall=(kind,x,z,w,d)=>add(kind,x,z,w,d,height,w<d?1:0)
  if(!['court','cafe','gallery','commons','studio'].includes(type)){
    wall('partition',-4.72,2.48,1.76,.16)
    wall(type==='auditorium'?'partition':'glass',1.21,2.48,5.46,.16)
    wall('partition',8.02,2.48,3.96,.16)
  }
  if(['lecture','auditorium','classroom'].includes(type)){
    const theatre=type==='auditorium'
    add('lectern',-2.56,-7.37,1.42,.67,1.19)
    plant(8.95,-7.73)
    for(let row=0;row<4;row++){
      const v=-5.76+row*1.96
      if(type==='classroom'){
        for(const x of [-3.42,.28,3.98,7.68]){
          add('desk',x,v,2.08,.66,.76)
          chair(x-.49,v+.69)
          chair(x+.49,v+.69)
        }
      }else{
        for(const [x,n] of [[-2.86,4],[2.2,5],[7.26,4]]){
          if(!theatre)add('desk',x,v,.84*n,.45,.77,0,1)
          for(let j=0;j<n;j++)chair(x+(j-(n-1)/2)*.84,v+(theatre?.21:.665),0,theatre?2:1)
        }
      }
    }
  }else if(type==='reading'||type==='laboratory'||type==='office'){
    const carrel=type==='reading',office=type==='office'
    for(const x of [-3.15,2.05,7.25]){
      add(office?'cabinet':'bookcase',x,-8.43,3.14,.52,office?1.26:1.92)
      for(const v of [-6.44,-3.42,-.4]){
        add(carrel?'carrel':'computer',x,v,3.2,.85,carrel?1.25:1.24,0,office?1:0)
        chair(x-.78,v+.82,0,carrel?3:0)
        chair(x+.78,v+.82,0,carrel?3:0)
      }
    }
  }else if(type==='stacks'){
    for(const x of [-4.24,-1.89,.46,2.81,5.16]){
      book(x,-6.42,.72,3.24)
      book(x,-1.24,.72,3.54)
    }
    for(const v of [-6.85,-3.39,.07])add('sofa',8.44,v,.9,2.16,.91,-1)
    plant(8.53,-5.15)
    plant(8.53,-1.69)
  }else if(type==='studio'||type==='workshop'){
    for(const x of [-3.26,.28,3.82,7.36]){
      add('cabinet',x,-8.43,2.98,.63,1.97,0,1)
    }
    for(const x of [-3,2.05,7.1])for(const v of [-5.5,-.82]){
      add('worktable',x,v,3.12,1.54,type==='studio'?1.05:1.33,0,type==='studio'?0:1)
      chair(x-.75,v+1.2)
      chair(x+.75,v-1.2,2)
    }
  }else if(type==='meeting'){
    wall('glass',2.2,-4.52,.16,8.96)
    for(const x of [-1.68,6.08]){
      add('table',x,-3.82,2.12,5.04,.76,1,1)
      for(const s of [-1,1])for(let j=-2;j<=2;j++)chair(x+1.53*s,-3.82+j*1.03,s)
      add('cabinet',x,-8.38,3.5,.63,.97)
      plant(x+2.73,-8.13)
    }
  }else if(type==='fitness'){
    for(const x of [-3.74,-1.56,.62,2.8,4.98,7.16]){
      add('locker',x,-8.45,1.95,.64,1.98)
      add('treadmill',x,-5.39,.97,2.2,1.35)
      add('bench',x,-.83,.62,1.75,.53,1)
    }
  }else if(type==='court'){
    for(const x of [-3.57,7.97]){
      add('bench',x,-8.34,3.09,.66,.53)
      add('bench',x,1.91,3.09,.66,.53,2)
    }
    for(const x of [-4.98,9.38])add('locker',x,-3.2,.62,3.53,1.94,x<0?1:-1)
  }else if(type==='gallery'){
    for(const [x,z,j] of [[-3.8,-6.66,0],[2.4,-6.34,1],[7.04,-4.93,2],[-1.87,-2.97,2],[4.14,-.57,1],[8.13,1.34,0]]){
      add('plinth',x,z,1.19,1.19,1.93,0,j)
    }
    wall('display',.32,-4.81,.23,4.93)
    wall('display',6.28,-.64,.23,3.18)
    add('bench',-2.94,1.16,3.15,.7,.51)
  }else{
    const cafe=type==='cafe',commons=type==='commons'
    if(cafe){
      add('counter',1.48,-6.02,9.9,.95,1.29)
      add('cabinet',1.48,-8.36,9.9,.72,1.87,0,2)
      plant(8.55,-7.64)
    }
    if(commons){
      add('sofa',-1.28,-8.22,3.77,.89,.96)
      add('sofa',5.16,-8.22,3.77,.89,.96)
      plant(1.94,-8.27)
    }
    for(const x of [-2.98,2.06,7.1])for(const v of cafe?[-3.28,.87]:commons?[-5.53,-.53]:[-5.89,-1.04]){
      const round=cafe||commons
      add('table',x,v,round?1.5:2.35,1.36,.77,0,round?2:0)
      for(const s of [-1,1]){
        if(round)chair(x+s*1.19,v,s,3)
        else chair(x+s*.57,v-1.1,2)
        chair(x+(round?0:s*.57),v+(round?s*1.11:1.1),round&&s<0?2:0,round?3:0)
      }
    }
  }
  add('bench',-3.2,8.17,2.93,.68,.54,2)
  plant(-.94,8.18)
  add('bench',1.42,8.17,2.8,.68,.54,2)
  add('cabinet',8.17,8.39,2.87,.69,1.04,2,3)
  plant(5.64,8.07)
  return levels[i]=Object.freeze(list)
}
