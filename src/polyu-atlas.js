import {languageIndex} from './language.js'
import {cores} from './polyu-outlines.js'

export const bearing=.27053
const layer=(minimum,items)=>items.map(([x,z,kind,...names])=>({x,z,kind,names,minimum}))
export const landmarks=[
  ...layer(0,[
    [-6,74,'square','University Square','大学广场','大學廣場'],
    [43,61,'library','Pao Yue-Kong Library','包玉刚图书馆','包玉剛圖書館'],
    [1,4,'tower','Li Ka Shing Tower','李嘉诚楼','李嘉誠樓'],
    [-68,-113,'design','Innovation Tower','赛马会创新楼','賽馬會創新樓'],
    [-118,171,'gate','Main Entrance','主校门','主校門'],
    [55,-142,'square','Ho Iu Kwong Square','何耀光广场','何耀光廣場'],
    [-63,86,'garden','Bamboo Court','秀竹苑','秀竹苑'],
    [-64,139,'square','Tang Ping Yuan Square','唐炳源广场','唐炳源廣場'],
    [55,-81,'stage','Lam Tai Fai Amphitheatre','林大辉广场','林大輝廣場'],
    [3,-96,'tower','Communal Building','文康大楼','文康大樓'],
    [-108,14,'sport','Shaw Sports Complex','邵逸夫体育馆','邵逸夫體育館'],
    [-116,-52,'pool','Swimming Pool','游泳池','游泳池']
  ]),
  ...layer(1.18,[
    [12,-181,'tower','Block X','X 座','X 座'],
    [56,-178,'tower','Industrial Centre','工业中心','工業中心'],
    [38,-6,'garden','Lawn','草坪','草坪'],
    [-63,-31,'tower','Shaw Amenities','邵逸夫楼','邵逸夫樓'],
    [-23,-34,'square','Suen Chi Sun Square','孙志新纪念广场','孫志新紀念廣場'],
    [83,19,'tower','Anita Chan Lai Ling Building','陈丽玲楼','陳麗玲樓']
  ]),
  ...layer(2.08,[
    [56,-100,'stage','Jockey Club Auditorium','赛马会综艺馆','賽馬會綜藝館'],
    [28,-39,'tower','Shirley Chan Building','陈鲍雪莹楼','陳鮑雪瑩樓'],
    [-60,18,'stage','Fong Shu Chuen Hall','方树泉堂','方樹泉堂'],
    [-137,140,'tower','Chung Sze Yuen Building','钟士元楼','鍾士元樓'],
    [-114,89,'tower','GH Podium Annexe','GH 平台附属楼','GH 平台附屬樓'],
    [29,97,'library','University Gallery','大学展览馆','大學展覽館']
  ]),
  ...layer(4.1,[
    [-23.5,43,'clock','Clock','广场时钟','廣場時鐘'],
    [-8,113,'tower','Chan Sui Wai Building','陈瑞槐楼','陳瑞槐樓'],
    [-7,167,'tower','CMA Building','厂商会楼','廠商會樓'],
    [18,140,'tower','Lui Che Woo Building','吕志和楼','呂志和樓'],
    [-36,86,'tower','Chan Tai Ho Building','陈大河楼','陳大河樓'],
    [-37,139,'tower','Tang Ping Yuan Building','唐炳源楼','唐炳源樓'],
    [-63,59,'tower','Stanley Ho Building','何鸿燊楼','何鴻燊樓'],
    [84,-33,'tower','Mong Man Wai Building','蒙民伟楼','蒙民偉樓'],
    [84,-87,'tower','Chow Yei Ching Building','周亦卿楼','周亦卿樓'],
    [84,-140,'tower','Yip Kit Chuen Building','叶杰全楼','葉傑全樓'],
    [55,-115,'tower','Ng Wing Hong Building','伍永康楼','伍永康樓'],
    [55,-60,'tower','Choi Kai Yau Building','蔡继有楼','蔡繼有樓']
  ]),
  ...layer(6.4,[
    [-14.7,55.2,'garden','Banyan','榕树','榕樹'],
    [20,56,'library','Library Entrance','图书馆入口','圖書館入口'],
    [1,22,'gate','Tower Hall','李嘉诚楼大堂','李嘉誠樓大堂'],
    [-64,-65,'square','Tower Steps','创新楼台阶','創新樓台階'],
    [-1,-32,'square','Chan Sui Kau Square','陈瑞球广场','陳瑞球廣場']
  ])
]

const entrance={...landmarks.find(q=>q.kind==='design'),x:-61,z:-83}
const designArea=[entrance,...landmarks.filter(q=>q.kind!=='design')]
export const mapLabels=arena=>arena.id==='switchyard'?designArea:landmarks
const localities=[...landmarks,entrance]

const captions={
  walkway:['Walkable','可通行','可通行'],
  roof:['Buildings','楼宇','樓宇'],
  access:['Entrance','入口','入口'],
  deck:['Rooftop','屋顶','屋頂'],
  exit:['Exit','出口','出口'],
  ping:['Team marker','队友标记','隊友標記'],
  stairs:['Stairs','楼梯','樓梯']
}
export const legendText=key=>captions[key][languageIndex()]
export const localName=entry=>entry.names[languageIndex()]
export const atlasFrame=arena=>arena.campusCenter??[0,0]

export function locationName(arena,p){
  const [cx,cz]=atlasFrame(arena)
  const x=p.x+cx,z=p.z+cz
  for(const [letter,u,v] of cores){
    if((x-u)**2+(z-v)**2<8.6**2)return ['Core '+letter,letter+' 座',letter+' 座'][languageIndex()]
  }
  let pick,best=Infinity
  for(const entry of localities){
    const d=(entry.x-x)**2+(entry.z-z)**2
    if(d<best){pick=entry;best=d}
  }
  return localName(pick)
}
