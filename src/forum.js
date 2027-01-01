import {understorey} from './botany.js'
import {screens} from './wings.js'
import * as T from 'three'
import {District,location3} from './fabric.js'
import {openBay} from './arcades.js'
import {sweep,pane} from './atrium.js'
import {clearPane} from './foyer.js'
import {plantFerns} from './planting.js'

const edge=[[-69.53,75.42],[-72.72,78.61],[-70.19,81.21],[-73.82,84.95],[-63.1,95.72],[-71.86,104.43],[-62.95,104.39],[-53.63,95.57],[-62.97,86.31],[-53.9,77.17],[-59.96,71.4],[-57.81,69.131],[-75.667,69.155]]
const wings=[
  [[-62.97,86.31],[-58.14,91.03],[-53.72,86.46],[-58.04,82.06]],
  [[-63.1,95.72],[-67.75,91.12],[-72.39,95.74],[-67.81,100.34]],
  [[-53.63,95.57],[-53.83,104.37],[-62.95,104.39]]
]
const ivory=0xf8f9f0,silver=0xc0c7c7,iron=0x35383a,steel=0x9aacae,coal=0x29282a,red=0xae2e30
const cap=20.572,light=0xfff5e3,floor=11.422
function tube(d,start,end,radius,color,n=12,tip=radius,mat='frame'){
  const span=end.clone().sub(start),h=span.length()
  const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),span.normalize())
  const step=(i,r)=>new T.Vector3(Math.sin(i*2*Math.PI/n)*r,0,Math.cos(i*2*Math.PI/n)*r).applyQuaternion(rot)
  let p=step(0,radius).add(start),q=step(0,tip).add(end)
  const b=d.layer(mat)
  for(let i=1;i<=n;i++){
    const a=step(i,radius).add(start),z=step(i,tip).add(end)
    b.face(p,a,z,q,color,[(i-1)/n,0,i/n,0,i/n,h,(i-1)/n,h])
    p=a;q=z
  }
}
function boundary(d,points,h,bold){
  for(let i=0;i<points.length;i++){
    const s=d.axis(...points[i],...points[(i+1)%points.length]),w=s.length
    s.box('frame',w/2,h-.127,0,w+.053,.23,.102,bold?0x9eaeae:steel)
    s.box('frame',w/2,h-.261,0,w+.094,.049,.179,silver)
    s.box('frame',w/2,h+.019,0,w+.098,.087,.173,ivory)
    if(!bold)continue
    s.box('frame',w/2,h-.141,0,w,.014,.123,0x707775,'FB')
    const count=Math.ceil(w/.935)
    for(let j=0;j<count;j++){
      const x=w*(j+.5)/count
      s.box('frame',x,h+.067,0,.047,.019,.138,0x8f999a,'FRLTB')
      s.box('frame',x,h-.118,0,.057,.265,.127,0xb4babe,'FRLB')
    }
  }
}
function truss(d,core,campus,maps){
  const panel=pane(maps)
  const shape=new T.Shape(edge.map(([x,z])=>new T.Vector2(x,-z)))
  const geom=new T.ShapeGeometry(shape)
  geom.rotateX(-Math.PI/2)
  geom.rotateY(-.27053)
  const cover=new T.Mesh(geom,panel.mat)
  cover.position.y=cap
  cover.name='FGHJ · laminated skylight'
  campus.add(cover)
  boundary(d,edge,cap,true)
  for(const [x,z,X,Z] of [[-75.667,69.11,-57.81,69.088],[-63.22,103.976,-71.357,103.982]]){
    const b=d.axis(x,z,X,Z)
    b.box('frame',b.length/2,20.271,-.076,b.length+.453,.591,.246,steel)
    b.box('frame',b.length/2,19.954,0,b.length+.481,.075,.283,ivory)
    for(let i=.171;i<b.length;i+=1.362)b.box('frame',i,20.131,0,.077,.273,.381,ivory)
  }
  for(const section of wings)boundary(d,section,20.132,false)
  const draw=(angle,gap,offset,fn)=>sweep(d,angle,gap,offset,fn,edge)
  draw(-Math.PI/4,1.322,3.08,(b,w,i)=>{
    const major=i%5===0
    const h=major?.444:.219
    b.box('frame',w/2,cap-.055-h/2,0,w,h,major?.112:.061,silver)
    b.box('frame',w/2,cap-.031,0,w,.118,major?.195:.123,ivory)
    b.box('frame',w/2,cap-.052-h,0,w,.038,major?.186:.095,0xb1b9bc)
    if(!major)return
    for(let k=2.9;k<w-1.1;k+=4.6){
      b.box('frame',k,cap-.58,0,1.263,.111,.232,0x718385)
      b.box('lamps',k,cap-.639,0,1.172,.036,.143,light)
    }
  })
  draw(Math.PI/4,3.288,105.76,(b,w,i)=>{
    b.box('frame',w/2,cap-.079,.012,w,.167,.071,0xb4c7c6)
    b.box('frame',w/2,cap+.009,.012,w,.049,.102,0xb2babb)
    if(i%2)return
    b.box('frame',w/2,20.177,0,w,.35,.096,silver)
    b.box('frame',w/2,19.996,0,w,.057,.167,ivory)
    for(let x=.94;x<w-.32;x+=2.651){
      const end=Math.min(w,x+1.316)
      tube(d,b.at(x,20.394,.078),b.at(end,20.025,.078),.033,0xd3dddb,6)
    }
  })
  for(const [a,h] of [[0,19.929],[Math.PI/2,19.822]]){
    draw(a,4.657,a===0?95.67:62.99,(b,w,i)=>{
      if(w<.794)return
      tube(d,b.at(0,h,0),b.at(w,h,0),.073,0xe8efe9,10)
      for(const k of [0,w])b.post('frame',k,(h+20.36)*.5,0,.059,20.36-h,silver,8)
      for(let k=4.657;k<w-.098;k+=4.657){
        b.post('frame',k,(h+20.331)/2,0,.042,20.331-h,silver,8)
        b.post('frame',k,h,0,.117,.13,0x949c9a,10)
      }
    })
  }
  const supports=[
    [-71.736,95.61,11.972,[[-67.75,91.12],[-63.1,95.72],[-67.81,100.34]]],
    [-57.036,85.29,11.417,[[-58.04,82.06],[-62.97,86.31],[-58.14,91.03]]],
    [-55.19,103.19,11.417,[[-53.63,95.57],[-62.95,104.39]]],
    [-71.96,70.005,11.417,[[-75.667,69.155],[-69.53,75.42],[-63.6,69.14]]],
    [-59.751,73.616,11.417,[[-57.81,69.131],[-53.9,77.17],[-64.06,78.3]]]
  ]
  for(const [x,z,y,forks] of supports){
    const top=17.026
    core.post('pier/solid',x,(top+y)/2,z,.259,top-y,ivory,36,.211)
    core.post('frame/solid',x,y+.115,z,.323,.234,0x909c9d,32)
    core.post('frame',x,y+.032,z,.381,.082,0x7e8786,32)
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5
      core.post('frame',x+.352*Math.cos(a),y+.092,z+.352*Math.sin(a),.023,.052,0xb6b6b1,6)
    }
    core.post('frame',x,top-.224,z,.235,.138,steel,28)
    core.post('frame',x,17.209,z,.238,.427,0xf1f2e9,28,.391)
    for(const [a,b] of forks){
      const t=location3(a,19.926,b)
      tube(d,location3(x,17.243,z),t,.166,0xf7f6ed,18,.136)
      core.post('frame',a,20.128,b,.143,.658,0xbdc2bc,18)
      core.post('frame',a,19.951,b,.226,.156,silver,18)
      core.post('frame',a,20.382,b,.23,.054,0x87928e,18)
    }
  }
  const old=d.probe.activate
  d.probe.activate=texture=>{old(texture);panel.set(texture)}
}

function servery(d,b){
  const handle=(x,y,z,w)=>{
    const at=(l,k)=>b.at(x+l,y,z+k)
    for(const sign of [-1,1])tube(d,at(sign*w,0),at(sign*w,.064),.012,iron,7)
    tube(d,at(-w-.009,.064),at(w+.009,.064),.016,silver,9)
  }
  const row1=-4.86,row2=-2.563
  for(const z of [row1,row2]){
    b.box('frame/solid',4.7,11.995,z,8.766,.709,1.073,0x99948a)
    b.box('frame',4.7,12.373,z,8.841,.075,1.129,0xd6d4cf)
    for(let j=0;j<11;j++){
      const x=.723+.796*j
      b.box('frame',x,11.992,z+.55,.769,.684,.047,silver)
      b.box('enamel',x,11.545,z+.41,.056,.155,.057,coal)
      b.box('enamel',x,11.545,z-.41,.056,.155,.057,coal)
      handle(x,12.217,z+.568,.151)
    }
  }
  for(const x of [2.67,5.96]){
    b.box('frame',x,13.984,row1,3.154,.479,1.332,0x818883)
    b.box('frame',x,13.718,row1,3.203,.068,1.379,0xc5c8be)
    b.box('lamps',x,13.682,row1+.451,2.889,.011,.075,0xffdead,'FDB')
    b.box('frame',x,14.392,row1,.884,.358,.62,silver)
    for(let j=0;j<13;j++)b.box('frame',x,13.692,row1-.51+j*.061,2.97,.046,.017,iron,'FDB')
  }
  for(const x of [2.3,3.483,5.346,6.529]){
    b.box('frame',x,12.571,row1,1.151,.312,.959,steel)
    b.box('enamel',x,12.732,row1+.049,1.088,.027,.818,coal)
    b.box('frame',x,12.864,row1-.435,1.137,.336,.083,silver)
    for(let j=-1;j<2;j++){
      const u=x+.321*j
      tube(d,b.at(u,12.58,row1+.475),b.at(u,12.58,row1+.54),.053,iron,10)
      b.box('frame',u,12.58,row1+.543,.021,.084,.014,silver,'FTB')
      b.box('lamps',u+.096,12.635,row1+.482,.019,.019,.014,j===0?0xea9a56:0xd35532)
    }
  }
  for(const x of [2.31,3.63,5.77]){
    b.post('frame',x,12.834,row1,.154,.184,silver,16,.165)
    b.post('frame',x,12.932,row1,.172,.023,steel,16,.141)
    b.post('enamel',x,12.962,row1,.036,.051,iron,9)
    handle(x,12.838,row1+.098,.132)
  }
  for(const x of [1.12,8.335]){
    b.box('frame/solid',x,12.853,row2,.804,.87,.873,silver)
    b.box('enamel',x,12.832,row2+.435,.719,.579,.049,coal)
    b.box('enamel',x,12.807,row2+.467,.602,.372,.015,0x414c51)
    handle(x,13.045,row2+.465,.275)
    for(let j=0;j<5;j++)b.box('frame',x,12.499+j*.021,row2+.448,.579,.012,.023,iron,'FT')
    for(let j=0;j<3;j++)b.box('lamps',x+.13*(j-1),13.212,row2+.445,.085,.042,.018,j===0?0xd4332a:0xb1cfd0)
  }
  for(const x of [2.739,5.41]){
    b.box('frame',x,12.557,row2,1.89,.301,.828,steel)
    b.box('enamel',x,12.715,row2,1.849,.017,.776,coal)
    for(let i=-1;i<=1;i++){
      const u=x+.58*i
      b.box('frame',u,12.729,row2,.555,.039,.733,silver)
      b.box('frame',u,12.749,row2,.501,.021,.68,0xa0a5a0)
      b.box('enamel',u,12.762,row2,.139,.016,.044,iron)
      handle(u,12.615,row2+.414,.11)
    }
    for(const j of [-1,1])b.post('frame',x+j*.9,13.356,row2-.342,.021,1.298,silver,9)
    b.box('frame',x,13.529,row2-.186,1.898,.075,.44,steel)
    b.box('lamps',x,13.488,row2-.081,1.782,.016,.044,0xffebc1)
  }
  for(const [x,z] of [[4.069,row2+.079],[6.851,row2-.058],[7.216,row2-.23],[.65,row1]]){
    const n=6+Math.floor(x*11)%6
    for(let j=0;j<n;j++)b.post('enamel',x,12.421+.023*j,z,.083,.023,ivory,14,.128)
    b.post('enamel',x,12.41+.023*n,z,.125,.012,0xd0c8b4,14)
  }
  for(const x of [3.38,6.45]){
    b.box('frame',x,12.597,-.45,.183,.139,.161,steel)
    for(let j=0;j<14;j++){
      const u=x+.061*Math.sin(j*2.42),v=-.45+.049*Math.sin(j*6.908),h=12.71+.055*Math.cos(j*2.18)
      tube(d,b.at(u,12.655,v),b.at(x+1.38*(u-x),h,v+(v+.45)*.17),.0046,j%2?0xffdcc5:ivory,6)
    }
  }
}

function* diner(d,maps){
  const b=d.axis(-75.42,83.13,-68.71,76.55)
  const left=d.axis(-79.36,79.13,-75.42,83.13)
  const right=d.axis(-68.71,76.55,-72.64,72.54)
  const rear=d.axis(-72.64,72.54,-79.36,79.13)
  const mid=b.length/2
  const clear=d.palette.clear=clearPane(maps,d.probe)
  clear.name='H Café · clear glass'
  d.palette.print=new T.MeshLambertMaterial({map:maps.diner,vertexColors:true,emissiveMap:maps.diner,emissive:0x94908a})
  d.palette.print.name='H Café · printed menu'
  d.palette.oak=new T.MeshStandardMaterial({map:maps.wood,vertexColors:true,roughness:.58})
  d.palette.enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.436,metalness:.067})
  d.palette.enamel.name='H Café · enamel'
  const art=(s,x,y,z,i,w)=>{
    s.box('frame/solid',x,y,z-.017,w+.034,w+.034,.051,ivory)
    s.box('enamel/solid',x,y,z+.009,w+.012,w+.012,.014,iron)
    const u=i%2*.5+.004,v=i>=2?.004:.504,r=w*.5
    d.layer('print/solid').face(s.at(x-r,y-r,z+.02),s.at(x+r,y-r,z+.02),s.at(x+r,y+r,z+.02),s.at(x-r,y+r,z+.02),
      0xffffff,[u,v,u+.492,v,u+.492,v+.492,u,v+.492])
  }
  b.box('stone/solid',mid,floor+.008,-2.8,9.51,.062,5.69,0x726f69)
  for(let i=0;i<32;i++)for(let j=0;j<19;j++){
    b.box('enamel',(i+.5)*.2925,floor+.044,-.293*(j+.5),.291,.011,.291,(i+j)%2===0?0xf2ebd9:0x39363b,'T')
  }
  b.box('plaster/solid',mid,14.714,-2.802,9.526,.311,5.731,0xd6d7cd)
  b.box('enamel',mid,14.869,-2.802,9.455,.032,5.694,0x69c6c2)
  for(let i=0;i<=9;i++)b.box('frame',mid,14.897,-.235-i*.572,9.46,.032,.049,0x9cbebe)
  for(const x of [3.21,7.19]){
    b.post('frame',x,14.948,-4.735,.267,.176,silver)
    b.post('frame',x,15.154,-4.735,.178,.365,silver)
    tube(d,b.at(x,15.324,-4.735),b.at(x,15.324,-3.34),.161,silver,18)
    b.post('frame',x,15.132,-3.34,.158,.437,ivory,18)
    b.post('frame',x,14.943,-3.34,.228,.145,silver,18)
  }
  for(const [side,n] of [[b,8],[rear,8],[left,5],[right,5]]){
    const w=side.length,W=w/n
    side.box('frame',w/2,14.86,0,w+.134,.19,.188,silver)
    side.box('frame',w/2,14.637,0,w+.101,.23,.121,iron)
    side.box('enamel',w/2,14.177,-.046,w+.044,.672,.147,0x76232c)
    side.box('frame',w/2,13.81,.011,w+.094,.108,.174,silver)
    side.box('lamps',w/2,14.472,.053,w,.027,.03,0xffb7b8)
    side.box('lamps',w/2,13.913,.048,w,.025,.027,0xffc998)
    side.box('enamel/solid',w/2,11.587,-.022,w,.316,.137,iron)
    side.box('frame',w/2,11.503,.051,w,.106,.033,silver)
    side.box('frame',w/2,12.331,.026,w,.079,.124,silver)
    for(let i=0;i<=n;i++){
      const x=i*W
      const short=side===b&&i>1&&i<7&&i!==4
      side.box('frame/solid',x,short?11.964:12.702,.009,.079,short?.79:2.268,.075,0x696d6a)
      side.box('frame',x,short?11.959:12.721,.051,.023,short?.671:2.125,.031,silver)
      if(i===n)break
      const at=x+W/2,open=side===b&&i>0&&i<7
      if(!open)side.box('clear/solid',at,13.063,0,W-.048,1.424,.021,0xeffff8,'F')
      else side.box('clear',at,13.665,0,W-.048,.216,.021,0xeeeef7,'F')
      side.box('enamel/solid',at,11.986,-.023,W-.04,.639,.127,side===rear?0xbebbb2:red)
      if(side===b&&i%2===0)art(side,at,11.987,.056,i/2,.525)
      if((side===left||side===right)&&(i===1||i===3))art(side,at,13.017,.054,i===1?(side===left?3:0):(side===left?1:2),.746)
      if(open)side.box('frame',at,13.55,.002,W-.028,.044,.057,iron)
      for(let k=0;k<3;k++)side.box('frame',at,11.638+k*.029,.057,W-.058,.014,.037,silver,'FTD')
    }
    side.title(side===b||side===rear?'American Diner':'H Café',w/2,14.186,.079,side===b||side===rear?5.22:1.694,.511,'#fff4df')
    yield
  }
  for(let i=0;i<5;i++){
    const h=14.117+i*.072
    for(const x of [1.517,7.897])b.box('lamps',x,h,.057,1.849-Math.abs(i-2)*.195,.019,.022,0xf3e8d8)
  }
  b.box('enamel/solid',mid,11.951,-.597,7.51,1.037,1.141,0x64645e)
  b.box('frame/solid',mid,12.462,-.397,7.764,.097,1.346,silver)
  b.box('stone',mid,12.517,-.404,7.727,.023,1.336,ivory)
  b.box('enamel',mid,12.442,.28,7.696,.041,.025,0xae2935)
  servery(d,b)
  for(let j=0;j<4;j++){
    const x=1.48+j*2.147
    b.box('frame',x,13.373,-1.374,2.096,.695,.09,coal)
    b.box('lamps',x,13.379,-1.316,2.043,.648,.04,0xf7e4b9)
    b.box('enamel',x+.339,13.379,-1.293,1.334,.599,.021,0x753338)
    art(b,x-.665,13.379,-1.267,j,.58)
    b.box('lamps',x+.345,13.345,-1.267,1.102,.007,.006,0xffd3a6,'F')
    b.title(['BURGERS','SANDWICHES','SHAKES','COFFEE'][j],x+.348,13.46,-1.27,1.149,.208,'#fff4db')
    b.title(['BEEF  /  CHICKEN','CLUB  /  TOAST','STRAWBERRY','LATTE  /  MOCHA'][j],x+.348,13.236,-1.27,1.079,.095,'#ffce9a')
    yield
    for(let k=-1;k<=1;k+=2)b.post('frame',x+.726*k,14.123,-1.38,.021,.899,iron,8)
    b.box('lamps',x,14.458,-1.241,1.995,.041,.046,0xef91ee)
    b.box('frame',x,14.513,-1.225,2.066,.061,.139,iron)
    b.box('lamps',x,14.495,-4.118,1.664,.047,.202,light)
  }
  for(const pos of [1.945,5.074]){
    b.box('enamel',pos,12.584,-.392,.353,.117,.33,0x373735)
    b.box('frame',pos,12.715,-.471,.083,.299,.078,0x575c5b)
    b.box('enamel',pos,12.838,-.464,.49,.32,.069,coal)
    b.box('lamps',pos,12.838,-.42,.404,.249,.018,0x455659)
    b.box('lamps',pos,12.834,-.405,.272,.016,.015,0xa5d2c1)
    for(let i=0;i<4;i++){
      const x=pos+.569+i*.129
      const c=[red,0xf0bb45,0xf4c17b,0xebefe1][i]
      b.post('enamel',x,12.614,-.182,.045,.176,c,12)
      b.post('enamel',x,12.723,-.182,.046,.042,c,12,.014)
      b.post('enamel',x,12.757,-.182,.014,.041,ivory,10,.008)
    }
  }
  for(const x of [3.81,3.95,6.92,7.16,7.31,7.49]){
    const n=Math.round(8+4*Math.sin(x*23))
    const y=12.528
    b.post('enamel',x,y+.063,-.51,.039,.126,ivory,16,.054)
    for(let k=0;k<n;k++)b.post('enamel',x,y+.126+k*.015,-.51,.056,.011,k%3===2?0xe8ded2:ivory,16)
    b.post('enamel',x,y+.121+n*.015,-.51,.049,.002,0x908977,16)
  }
  b.box('enamel',8.28,12.952,-.384,.873,.842,.562,0x8c3439)
  b.box('frame',8.277,12.92,-.084,.819,.687,.069,steel)
  for(let i=0;i<11;i++)b.box('frame',8.276,12.714+.034*i,-.042,.739,.019,.025,iron,'FTD')
  for(const dx of [-.235,.24]){
    b.post('clear',8.275+dx,13.561,-.388,.134,.356,0xe4e4d3,16)
    b.post('enamel',8.275+dx,13.47,-.388,.128,.191,0x64402a,16)
    b.post('frame',8.275+dx,13.758,-.388,.147,.048,coal,16)
  }
}
function* seating(d,maps,core){
  const rosette=d.rosette
  const at=(x,z,a)=>{
    const u=Math.cos(a),v=Math.sin(a)
    return d.axis(x,z,x+u,z+v)
  }
  function chair(b,offset){
    const k=Math.sign(offset)
    const steel=0x494740
    const R=(x,y,z)=>b.at(x,floor+y,offset+z*k)
    const tone=0xe7b986
    for(const t of [-1,1]){
      for(const j of [-1,1]){
        const l=R(.185*t,.016,.199*j),h=R(.164*t,.432,.129*j)
        tube(d,l,h,.0175,steel,8)
        b.post('frame',.185*t,floor+.021,offset+.199*j*k,.023,.039,0x302e29,8)
      }
      tube(d,R(.181*t,.343,.105),R(.181*t,.884,.271),.019,steel,8)
      b.box('frame',.181*t,floor+.408,offset,.035,.042,.388,steel)
      tube(d,R(.187*t,.157,-.167),R(.187*t,.157,.167),.011,steel,8)
    }
    b.box('oak/solid',0,floor+.431,offset,.426,.026,.39,0xb78964)
    for(let i=0;i<6;i++){
      const tone=i%3===0?0xedbc96:i%3===1?0xe6b88b:0xfbd0a4
      b.box('oak',0,floor+.449,offset+k*(i-2.5)*.065,.44,.024,.061,tone)
    }
    for(let j=0;j<4;j++){
      const y=.632+j*.072,z=.178+.021*j
      b.box('oak/solid',0,floor+y,offset+z*k,.438,.068,.033,tone)
      for(const x of [-.176,.176])b.box('frame',x,floor+y,offset+k*(z-.016),.013,.013,.008,0x696358)
    }
  }
  for(const [x,z,angle,slide] of [
    [-70.48,84.516,-.758,.04],[-67.562,81.387,-.746,.127],[-65.66,79.14,-.872,.032],
    [-61.899,77.47,-.639,.019],[-64.137,81.727,-.865,-.033],[-61.207,79.953,-.843,.036],
    [-59.306,82.77,-.694,.086],[-63.858,91.168,.757,.058],[-66.4,88.844,.739,.114],
    [-61.3,93.587,.854,.059],[-60.847,97.344,.731,.049],[-63.17,99.478,.795,.131]
  ]){
    const b=at(x,z,angle)
    b.post('frame/solid',0,floor+.359,0,.048,.696,iron,12)
    b.post('frame',0,floor+.662,0,.084,.102,0x5f625d,10,.184)
    b.box('frame',0,floor+.047,0,.639,.038,.038,iron)
    b.box('frame',0,floor+.048,0,.039,.036,.647,iron)
    for(const k of [-1,1]){
      b.post('frame',.286*k,floor+.02,0,.031,.037,iron,8)
      b.post('frame',0,floor+.02,.292*k,.031,.037,iron,8)
      chair(b,k*(.639+(k===1?slide:-.016)))
    }
    b.box('frame/solid',0,floor+.704,0,.781,.053,.748,0x535552)
    for(let i=0;i<8;i++){
      const z=(i-3.5)*.095
      b.box('oak',0,floor+.744,z,.795,.035,.09,i%3===1?0xd9a873:0xf0c496)
      for(const x of [-.34,.34])b.post('frame',x,floor+.763,z,.006,.003,silver,6)
    }
    yield
  }
  for(const [x,z,w] of [[-57.036,85.29,2.478],[-59.647,73,2.816],[-56.41,101.621,2.352],[-71.968,70.018,2.502]]){
    const b=at(x,z,-Math.PI/4)
    b.box('stone/solid',0,floor+.25,0,w+.082,.534,1.961,0xb3aaa2)
    b.box('stone',0,floor+.523,0,w+.146,.078,2.01,0xe4ded4)
    b.box('mulch',0,floor+.555,0,w,.059,1.789,0xfbf9ee)
    for(let i=-1;i<=1;i++){
      for(const k of [-1,1])rosette(b,.751*i,floor+.58,k*.571,1.424-.184*i,16)
      if(i)rosette(b,1.056*i,floor+.58,0,1.11,16)
    }
    yield
  }
  for(const [x,z,r] of [[-73.914,86.825,1.507],[-73.991,88.38,1.424],[-72.302,87.562,1.373],[-73.97,101.901,1.896],[-74.032,97.954,1.454],[-70.534,95.612,1.326]]){
    rosette(core,x,11.984,z,r,23)
  }
}

function* lightwell(d,core,maps){
  const low=5.004
  const edge=v=>-55.86+.053*(v-68.03)
  const body=d.layer('stone/solid'),under=d.layer('pier/solid')
  const n=21
  for(let i=0;i<n;i++){
    const v=67.87+i*1.9,V=v+1.9
    for(let j=0;j<7;j++){
      const p=(k,z,y)=>core.at(T.MathUtils.lerp(edge(z)-.073,-41.947,k/7),y,z)
      const h=low+(i%2)*.0001
      body.face(p(j,v,h),p(j,V,h),p(j+1,V,h),p(j+1,v,h),i%3===0?0xddd7cf:0xdad6d0,[0,0,0,2.11,2.11,2.11,2.11,0])
      under.face(p(j+1,v,h-.157),p(j+1,V,h-.157),p(j,V,h-.157),p(j,v,h-.157),0xacab9c)
    }
  }
  const front=d.axis(-42.13,68.13,-42.13,107.361)
  screens(front,low,10.981,{size:4.291,stone:false,doors:false})
  front.box('frame',19.61,10.274,.348,39.33,.742,.164,iron)
  for(let i=0;i<9;i++){
    front.box('frame',19.61,9.957+i*.08,.437,39.33,.046,.086,0x908b7c,'FTD')
  }
  const side=d.axis(edge(107.623),107.623,edge(68.034),68.034)
  for(const b of [front,side]){
    const w=b.length
    b.box('stone',w/2,5.124,.038,w,.272,.201,0xb9a99e,'FT')
    b.box('frame',w/2,10.936,.108,w,.175,.217,0x7c7a71)
    b.box('plaster',w/2,11.085,.061,w,.179,.26,0xdbd2be,'FDT')
    b.box('frame',w/2,5.011,.531,w,.041,.197,0x746c5f,'T')
    for(let j=0;j<12;j++)b.box('frame',w/2,5.034,.439+j*.0165,w,.008,.006,0x382f26,'T')
    const gap=w/6
    for(let j=0;j<6;j++){
      const x=gap*(j+.49)
      if(b===side){
        b.box('brick/solid',x,8.04,.058,.577,6.2,.403,0xfff7ea)
        b.box('stone',x,5.176,.113,.637,.36,.36,0xbfb1a1)
        for(const u of [-1,1]){
          const pos=x+u*1.591
          b.box('frame',pos,8.839,.063,2.18,.978,.168,0x473c36)
          for(let k=0;k<12;k++)b.box('frame',pos,8.405+.079*k,.167,2.147,.038,.071,0xb5b2a2,'FTD')
          b.box('stone',pos,8.349,.171,2.31,.085,.174,0xafa495)
        }
        b.post('frame',x+.334,8.092,.137,.059,6.18,0x79675e,10)
        for(let k=0;k<5;k++)b.post('frame',x+.334,5.236+k*1.365,.137,.071,.039,0x554d47,12)
      }
      b.box('frame',x,7.401,.295,.21,.59,.154,0x525550)
      b.box('lamps',x,7.407,.391,.162,.478,.049,0xfff0cc)
      for(let i=0;i<4;i++)b.box('frame',x,7.235+.113*i,.419,.181,.012,.014,0x5c574d)
    }
  }
  const rosette=d.rosette
  yield
  for(const [x,z,length] of [[-53.99,74,5.631],[-53.534,83.436,6.216],[-53.238,94.346,8.44],[-52.456,102.922,4.91]]){
    const b=d.axis(x+.0265*length,z+.5*length,x-.0265*length,z-.5*length)
    b.box('brick/solid',length*.5,5.229,.331,length,.465,1.428,0xfff4e9)
    b.box('stone',length*.5,5.494,.327,length+.086,.093,1.523,0xe7d7bf)
    b.box('mulch',length*.5,5.54,.327,length-.199,.036,1.251,0xfaf6ec)
    for(let j=.477;j<length-.212;j+=.633)rosette(b,j,5.554,.463+.296*Math.sin(j*4.08),1.601+.29*Math.cos(j*1.13),15)
    yield
  }
  for(const [x,z,X,Z] of [[-55.78,68.117,-42.08,67.969],[-42.331,107.326,-53.76,107.566]]){
    const wall=d.axis(x,z,X,Z)
    screens(wall,5.007,10.947,{size:3.81,closed:true,doors:false})
    wall.box('stone',wall.length/2,10.971,.068,wall.length,.268,.36,0xb3b0a3)
  }
}

export function forum(scene,campus,maps){
  const batches=forumBatches(scene,campus,maps)
  let step=batches.next()
  while(!step.done)step=batches.next()
  return step.value
}

export function* forumBatches(scene,campus,maps){
  openBay(campus,'B36556',-77,-53.46,68.231,104.674,19.51,20.84)
  yield
  openBay(campus,'B36556',-79.506,-68.53,72.34,83.273,11.423,15.034)
  yield
  for(const [lo,hi] of [[-84.177,-75.423],[-71.123,-54.801]]){
    openBay(campus,'B36556',lo,hi,87.425,87.921,11.4187,11.994)
    yield
  }
  const d=new District('FGHJ Courtyard',maps,[-65,14,84],[18,10,23])
  d.rosette=plantFerns(d,maps)
  d.palette.mulch=understorey(maps)
  const core=d.axis(0,0,1,0)
  core.box('stone/solid',-62.96,11.388,87.66,16.128,.056,.527,0xd1cdbe)
  core.box('stone/solid',-78.121,11.388,87.714,5.367,.056,.482,0xd1cdbe)
  yield* lightwell(d,core,maps)
  truss(d,core,campus,maps)
  yield
  yield* diner(d,maps)
  yield* seating(d,maps,core)
  yield
  for(const m of Object.values(d.palette))m.userData.counter=true
  const probe=d.finish(scene,campus)
  const sign=d.buildings.getObjectByName('Letters · '+d.name)
  sign.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,emissive:0xcaa481})
  sign.material.name='H Café · illuminated lettering'
  sign.material.userData.counter=true
  probe.resolution=832
  return probe
}
