const sectors=[
  ['residence','garden','arts','academy','lab'],
  ['market','academy','library','garden','residence'],
  ['station','arts','plaza','lab','sport'],
  ['sport','garden','academy','market','arts'],
  ['lab','residence','station','garden','academy']
]
const spin=[1,3,2,0,2,2,1,0,2,3,1,1,0,3,2,1,1,2,1,0,0,2,3,0,3]
const flip=[1,-1,1,1,1,1,-1,1,1,-1,1,-1,1,1,1,-1,1,1,-1,1,-1,1,-1,1,-1]

export function campusPlan(){
  const blocks=[],trees=[],canopies=[],districts=[],surfaces=[]
  const roads=[-126,-42,42,126]
  function solid(shape,h,style,skin){
    const {x,z,w,d}=shape
    const box={...shape,h,style,skin,y0:0,y1:h,x0:x-w*.5,x1:x+w*.5,z0:z-d*.5,z1:z+d*.5}
    blocks.push(box)
    if(style==='tree')trees.push(box)
    return box
  }
  for(let j=0;j<5;j++)for(let i=0;i<5;i++){
    const id=j*5+i,cx=(i-2)*84,cz=(j-2)*84
    const kind=sectors[j][i],turn=spin[id]
    districts.push({id,kind,x:cx,z:cz,w:74,d:74,turn})
    function shape(a,b,w,d){
      const u=a*flip[id],v=b
      const x=cx+[u,-v,-u,v][turn],z=cz+[v,u,-v,-u][turn]
      return {x,z,w:turn%2?d:w,d:turn%2?w:d,kind,district:id}
    }
    const body=(x,z,w,d,h,style,skin)=>solid(shape(x,z,w,d),h,style,skin)
    const building=(x,z,w,d,h,skin='brick')=>body(x,z,w,d,h,'building',skin)
    const wall=(x,z,w,d,h=1.94)=>body(x,z,w,d,h,'wall')
    const planter=(x,z,w,d,h=1.1)=>body(x,z,w,d,h,'planter')
    const unit=(x,z,w,d,style='pod',h=2.87)=>body(x,z,w,d,h,style)
    const tree=(x,z,h=7.68)=>body(x,z,.87,.87,h,'tree')
    const ground=(x,z,w,d,kind)=>surfaces.push({...shape(x,z,w,d),kind})
    function portico(x,z,w,d,h=4.6){
      canopies.push({...shape(x,z,w,d),h})
      const rows=Math.max(1,Math.round(Math.max(w,d)/10))
      for(const s of [-1,1])for(let m=0;m<=rows;m++){
        const u=(m/rows-.5)*(Math.max(w,d)-3)
        const v=s*(Math.min(w,d)/2-1.44)
        body(x+(w>=d?u:v),z+(w>=d?v:u),1.14,1.14,h,'column')
      }
    }
    if(kind==='library'){
      building(0,-23,52,18,28,'stone')
      building(-29,6,10,33,17,'brick')
      building(28,9,12,24,14,'glass')
      portico(-1,-7,44,12,5.8)
      ground(0,16,42,32,'paving')
      planter(-14,7,8,3)
      planter(13,14,3,16)
      wall(-6,18,13,1.28,2.34)
      wall(2,7,1.16,7,1.29)
      unit(-20,29,8,5,'pod')
      for(const x of [-30,-9,9,30])tree(x,31)
      for(const x of [-32,32])for(const z of [-29,-18])tree(x,z,9.7)
    }else if(kind==='plaza'){
      ground(0,0,72,72,'paving')
      ground(2,0,42,41,'lawn')
      building(-30,-16,10,34,19,'glass')
      building(17,-28,30,11,31,'brick')
      building(29,20,11,25,12,'stone')
      portico(-26,17,12,24,5)
      for(const s of [-1,1]){
        planter(10*s,-11*s,12,2.4)
        wall(16*s,-4*s,1.6,6,2.36)
        planter(-12*s,-27*s,15,3,1.3)
        tree(13*s,14*s,10.8)
        tree(5*s,17*s,8.2)
        tree(28*s,-3.5*s,8.96)
        wall(-4*s,-5.5*s,5,1.52,1.18)
      }
      unit(0,0,5.2,5.2,'pod',3.6)
      unit(-4,27,9,5)
      unit(-14,-18.5,6,3,'low',1.18)
      for(const z of [17,30])tree(-18,z)
    }else if(kind==='station'){
      building(-24,-18,18,28,23,'glass')
      building(-24,24,18,17,11,'stone')
      building(27,-3,12,42,9,'metal')
      portico(6,-7,18,48,6.3)
      ground(7,-3,29,64,'paving')
      wall(6,-11,2,15,2.82)
      unit(6,5,4,6,'pod',2.58)
      unit(-23,5,9,3,'cargo',3.1)
      unit(-9,-20,5,3,'low',1.2)
      unit(-8,22,4,8,'cargo',3.32)
      planter(19,25,15,2.75)
      planter(-10,1,2.8,9)
      wall(24,-30,12,1,2.02)
      for(const x of [-10,3,16,30])tree(x,32)
    }else if(kind==='sport'){
      ground(-6,-1,40,62,'track')
      ground(-6,-1,31,51,'court')
      building(26,-13,15,38,12,'metal')
      building(26,22,16,20,17,'brick')
      portico(-31,0,8,36,4.16)
      for(const s of [-1,1]){
        wall(-6+10*s,-9*s,6.5,1.4,1.14)
        unit(-6+3*s,16*s,7.4,2.7,'low',1.26)
        wall(-7*s,30*s,13,1.2,2.04)
        unit(-32,26*s,6,5)
        planter(18*s-6,5*s,2.4,8)
        tree(-20+9*s,33*s)
      }
      unit(22,9,7,2.4,'low',1.18)
      tree(32,8.5)
    }else if(kind==='garden'){
      ground(-12,-12,43,42,'lawn')
      ground(14,23,34,23,'lawn')
      building(-25,23,18,17,8,'stone')
      building(24,-24,18,15,12,'glass')
      portico(23,-2,14,17,4.8)
      planter(-10,-9,15,10,.64)
      ground(-10,-9,14.25,9.25,'water')
      planter(-26,-16,3.2,18)
      wall(-3,9,16,1,2.22)
      wall(17,20,1.2,13,2.16)
      unit(7,-24,7,4.5)
      unit(-8,25,4,7,'low',1.18)
      for(const [x,z] of [[-28,3],[-23,-29],[-15,-25],[-1,-30],[6,-13],[10,-5],[-17,6],[-7,1],[7,26],[24,15],[29,26],[11,31],[31,-12]]){
        tree(x,z,7+(Math.abs(x*17-z*13)%43)*.12)
      }
    }else if(kind==='residence'){
      const height=31+3*(id%4)
      building(-21,-21,23,21,height,'brick')
      building(22,21,21,25,height+6,'brick')
      building(22,-21,21,20,height-9,'stone')
      building(-25,18,15,23,height-15,'glass')
      ground(-3,20,22,25,'lawn')
      portico(0,1,24,10,4.28)
      wall(-2,-22,1.1,17,2.27)
      unit(-23,0,8,5)
      planter(24,-2,13,3)
      planter(-2,21,11,3)
      for(const x of [-10,6])for(const z of [12,29])tree(x,z)
      tree(5,-21,10.6)
      tree(-33,3)
      tree(33,1)
    }else if(kind==='arts'){
      building(-19,-19,28,27,15+(id%3)*3,'stone')
      building(22,20,20,21,25,'glass')
      building(19,-26,27,12,12,'brick')
      portico(-21,16,20,24,6.6)
      ground(-19,17,28,35,'paving')
      unit(-21,16,6,6,'pod',3.57)
      unit(18,-7,5,9,'low',1.27)
      planter(-1,-11,3,14)
      wall(-1,9,11,1.34,2.32)
      wall(3,24,1.1,12,2.41)
      wall(29,-2,10,1.24,2.37)
      for(const x of [4,11,24])tree(x,3)
      for(const z of [14,24])tree(-6,z)
      tree(31,-14,8.1)
    }else if(kind==='lab'){
      building(-24,6,18,52,18+(id%4)*3,'metal')
      building(2,-26,29,12,30,'glass')
      building(26,-14,12,31,16,'stone')
      building(23,26,20,13,9,'brick')
      ground(4,3,32,39,'paving')
      portico(2,25,13,13,4.7)
      unit(-4,-6,6,14,'cargo',3.46)
      unit(11,3,5,9,'pod',2.75)
      unit(27,10,11,4,'cargo',3.46)
      wall(-6,11,12,1.5,1.23)
      planter(12,-14,8,3)
      tree(-29,-28)
      tree(-20,-30)
      tree(8,14)
      tree(-10,24)
    }else if(kind==='academy'){
      building(-4,-25,56,14,19+(id%4)*4,'brick')
      building(-26,7,14,40,14,'brick')
      building(27,4,11,33,17,'glass')
      ground(1,5,35,33,'lawn')
      portico(.7,-11,34,9,4.81)
      wall(5,13,1.29,12,2.1)
      planter(12,0,9,3.76)
      planter(-7,8,11,3)
      unit(-7,26,18,5,'pod',3.22)
      unit(22,29,8,4,'low',1.15)
      for(const [x,z] of [[-30,32],[-14,17],[-11,-1],[1,1],[14,17],[31,-24],[31,31]])tree(x,z,9)
    }else{
      building(-26,-10,13,42,14,'brick')
      building(27,19,12,24,19,'stone')
      ground(-1,1,38,64,'paving')
      portico(-1,-10,26,31,5.8)
      for(const s of [-1,1]){
        unit(-1+6*s,-15,5,4)
        unit(-1+6*s,-5,5,4,'low',1.26)
        unit(26,-20+s*7,8,4,'cargo',3.4)
        planter(-2+7*s,23,3.5,11)
      }
      wall(25,-1,15,1.2,2.14)
      wall(-25,20,13,1.2,1.13)
      unit(-21,29,11,5)
      tree(-16,12)
      tree(12,13)
      tree(13,28)
      tree(16,-26)
    }
  }
  for(const r of roads)for(let i=0;i<5;i++){
    const k=(i-2)*84
    for(const side of [-1,1]){
      const off=(r>0?17:20)*side
      const along=k+off
      const across=r+side*(i%2?1.5:-1.5)
      const h=side===(i%2?1:-1)?1.21:2.61
      const style=h>2?'pod':'planter'
      solid({x:across,z:along,w:2.6,d:8,kind:'street',district:-1},h,style)
      solid({x:along,z:across,w:8,d:2.6,kind:'street',district:-1},h,style)
    }
  }
  return {id:'campus',width:216,depth:216,origin:[0,0,0,0,false],blocks,trees,ridges:[],goals:[],spawns:[],roads,districts,canopies,surfaces}
}
