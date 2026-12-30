import {polishedStone} from './polished.js'
import * as T from 'three'
import {District} from './fabric.js'
import {clearPane} from './foyer.js'
import {openBay} from './arcades.js'
import {crest} from './gate.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const floor=12.305,top=18.23,mid=15.4
const dark=0x292c2c,steel=0xc5c3ba,bronze=0x7e7062,pearl=0xfff8ee

function brushedSteel(maps,probe){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.29})
  const env={value:null},active={value:0},activate=probe.activate
  probe.activate=texture=>{
    activate(texture)
    env.value=texture
    active.value=1
  }
  material.name='Satin lift doors'
  material.customProgramCacheKey=()=>'tower-brushed-steel'
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{polishedCourt:env,polishedAmount:active,rolledSteel:{value:maps.steel}})
    s.vertexShader='varying vec2 rolling;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      rolling=uv*vec2(.72,2.67);
    `)
    s.fragmentShader='uniform sampler2D rolledSteel;uniform samplerCube polishedCourt;uniform float polishedAmount;varying vec2 rolling;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float brushing=texture2D(rolledSteel,rolling).r;
      vec3 glint=reflect(-normalize(vViewPosition),normal);
      vec3 direction=(vec4(glint,0.)*viewMatrix).xyz;
      vec3 light=textureLod(polishedCourt,direction,4.6).rgb;
      float angular=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight*=.87+.28*brushing;
      outgoingLight+=polishedAmount*mix(light,vec3(dot(light,vec3(.24,.64,.12))),.68)
        *(.19+.22*angular)*(.83+.47*brushing);
      #include <opaque_fragment>
    `)
  }
  return material
}

function entrance(b){
  const datum=floor+2.87
  function pane(x,a,y,h,z=.115){
    const layer=b.zone.layer('clear/solid')
    layer.face(b.at(x,y,z),b.at(x+a,y,z),b.at(x+a,y+h,z),b.at(x,y+h,z),0xf1fcff,[0,0,a,0,a,h,0,h])
  }
  function surround(x,width){
    b.box('frame/solid',x,15.27,.123,width,6.023,.154,0x445157)
    b.box('frame',x,15.27,.204,width*.45,6.013,.014,0x7e8989,'FRL')
  }
  const ends=[1.964,4.504,8.116,13.594,17.206,22.684,26.296,28.126]
  for(const x of ends)surround(x,.09)
  for(const x of [13.594,17.206])for(const y of [17.03,17.82])b.box('frame',x,y,.217,.127,.086,.129,dark)
  for(let i=0;i<7;i++){
    const x=ends[i],len=ends[i+1]-x,center=x+len/2
    const door=i%2===1
    const steps=door?2:Math.max(2,Math.round(len/1.39))
    pane(x,len,datum,top-datum)
    b.box('frame/solid',center,datum,.148,len-.063,.116,.147,dark)
    b.box('frame',center,16.86,.132,len-.086,.089,.132,0x435051)
    b.box('frame',center,18.232,.134,len-.064,.129,.162,0x475559)
    for(let j=1;j<steps;j++){
      const y=door?datum:floor
      b.box('frame',x+len*j/steps,(top+y)*.5,.115,.063,top-y,.136,0x465459)
    }
    if(!door){
      pane(x,len,floor,datum-floor)
      b.box('frame',center,floor+.068,.117,len-.069,.139,.189,dark)
      for(const y of [1.114,1.166])b.box('frame',center,floor+y,.124,len-.104,.018,.008,0x9ea9a5,'FB')
      continue
    }
    b.box('frame',center,15.331,.54,4.435,.237,1.45,0xc3bcb0)
    b.box('glow',center,15.203,.815,3.92,.036,.064,0xfff4d4)
    for(const side of [-1,1])b.box('frame',center+1.802*side,15.133,.346,.082,.249,.476,steel)
    b.box('frame',center,15.072,.322,.315,.119,.139,0x2e3232)
    const open=i===3
    for(const side of [-1,1]){
      const u=center+.9*side
      b.box('frame/solid',u,floor+1.44,.189,.077,2.882,.17,steel)
      pane(center+side*1.353-.437,.874,floor,2.858)
      const pos=center+side*(open?1.314:.446)
      pane(pos-.439,.878,floor+.018,2.792,.305)
      b.box('frame',pos,floor+.119,.295,.881,.218,.091,0x858581)
      b.box('frame',pos,floor+2.765,.292,.881,.133,.095,steel)
      for(const edge of [-1,1])b.box('frame',pos+edge*.424,floor+1.44,.303,.032,2.663,.068,0x9e9e98)
      for(const y of [1.114,1.166])b.box('frame',pos,floor+y,.32,.815,.017,.01,0xdce3d9,'FB')
      const handle=pos-.295*side
      for(const y of [.779,1.623])b.box('frame',handle,floor+y,.361,.041,.038,.137,0xdeddd2)
      b.post('frame',handle,floor+1.201,.432,.021,.969,0xd8d6ca,10)
    }
    b.box('frame',center,floor+.009,.267,3.46,.018,.28,0xa19f95)
    b.box('mat',center,floor+.008,-.742,3.463,.015,1.346,0x626462)
    for(let j=0;j<30;j++)b.box('frame',center,floor+.016,-.121-j*.043,3.414,.003,.013,0x403e3e,'T')
  }
}

function shell(b){
  const center=15.045
  b.box('finish/solid',center,floor-.09,-3.02,26.34,.18,6.78,0xe9dfce)
  for(let j=0;j<22;j++)b.box('frame',center+1.198*(j-10.5),floor+.001,-3.17,.005,.002,6.42,0x998f80,'T')
  for(let j=0;j<6;j++)b.box('frame',center,floor+.002,-.595-1.11*j,26.09,.003,.005,0x978e81,'T')
  b.box('plaster/solid',center,top+.123,-3.076,26.37,.246,6.59,pearl)
  b.box('plaster/solid',center,15.266,-6.342,26.342,6.074,.246,0xe3d9c9)
  for(const x of [1.946,28.144]){
    b.box('stone/solid',x,15.266,-3.124,.238,6.045,6.506,0xc2b6a2)
    b.box('frame',x,floor+.072,-3.106,.266,.144,6.354,bronze)
    for(let j=0;j<6;j++)b.box('frame',x,15.24,-.732-j*.953,.242,5.86,.012,0x807362,'LR')
  }
  b.box('frame',center,floor+.083,-6.208,26.1,.167,.082,bronze)
  for(let j=0;j<24;j++)b.box('frame',2.42+1.082*j,top,-3.134,.009,.013,6.34,0xb3ada5,'D')
  for(let j=0;j<6;j++)b.box('frame',center,top-.002,-.58-1.064*j,26.019,.014,.008,0xb3ada5,'D')
  for(const z of [-1.12,-3.39,-5.52]){
    for(let j=0;j<12;j++){
      const x=3.5+2.164*j
      b.post('frame',x,18.214,z,.149,.041,0x776c5f,12)
      b.post('lamps',x,18.19,z,.124,.012,0xfff2da,12)
    }
  }
  for(const x of [10.854,19.943]){
    b.post('pier/solid',x,15.267,-2.756,.376,5.962,0xddd8cb,24)
    b.post('frame',x,12.41,-2.756,.391,.222,bronze,24)
    b.post('frame',x,18.123,-2.756,.393,.214,steel,24)
    for(let j=0;j<4;j++)b.post('frame',x,13.56+j*1.155,-2.756,.378,.017,0x988c7d,24)
  }
}

function medallion(b){
  const path=crest()
  const parts=[]
  for(let i=0;i<4;i++){
    const g=new T.ShapeGeometry(path.parameters.shapes,7).rotateZ(Math.PI*i/2)
    const p=g.attributes.position,n=g.attributes.normal,normal=b.at(0,0,1).sub(b.at(0,0,0)).normalize()
    for(let k=0;k<p.count;k++){
      const point=b.at(mid+.204*p.getX(k),14.389+.204*p.getY(k),-5.857)
      p.setXYZ(k,...point.toArray())
      n.setXYZ(k,...normal.toArray())
    }
    parts.push(g)
  }
  const logo=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({color:0xdac59c,metalness:.22,roughness:.4}))
  logo.material.userData.towerHall=true
  logo.name='Tower hall · bronze medallion'
  b.zone.buildings.add(logo)
  path.dispose()
  for(const g of parts)g.dispose()
}

function lifts(b){
  b.box('stone/solid',mid,15.194,-6.142,4.61,5.871,.317,0xf7f1eb)
  for(const side of [-1,1]){
    const x=mid+1.374*side
    b.box('frame',x,13.64,-5.953,1.413,2.704,.073,0x383634)
    for(const half of [-1,1]){
      const u=x+half*.326
      b.box('sheet',u,13.501,-5.91,.645,2.392,.097,0xcdcdd2)
      for(let i=0;i<7;i++)for(let j=0;j<14;j++){
        b.box('frame',u-.207+i*.069,13.49+j*.078,-5.858,.019,.019,.008,0x83868b,'F')
      }
      b.box('frame',x+.693*half,13.629,-5.969,.078,2.643,.255,0xaca9a4)
    }
    b.box('sheet',x,14.847,-5.91,1.329,.30,.09,0xc2c1c2)
    b.box('frame',x,14.81,-5.852,1.14,.117,.031,0x18191b)
    for(const [u,y,w,h] of [[-.022,0,.012,.082],[.002,.037,.047,.01],[.002,0,.047,.01],[.024,.018,.01,.038]]){
      b.box('glow',x+u,14.81+y,-5.831,w,h,.009,0xff6265,'F')
    }
    const marker=x+.617*side
    b.box('frame',marker,14.727,-5.813,.107,.114,.023,0x463e39)
    b.title(side<0?'2':'3',marker,14.727,-5.796,.079,.102,'#fff7ed')
    b.box('frame',x,15.024,-5.929,1.453,.081,.185,steel)
    b.box('frame',x,floor+.008,-5.854,1.456,.017,.324,0x9f9b94)
    b.box('stone/solid',mid+side*2.368,15.232,-5.954,.46,6.071,.613,0x9b907d)
    b.box('frame',mid+side*2.368,12.392,-5.938,.48,.179,.636,bronze)
    b.box('frame',mid+side*2.258,13.448,-5.632,.147,.436,.047,0x655b50)
    for(const y of [13.36,13.511])b.box('frame',mid+side*2.258,y,-5.602,.082,.071,.023,steel)
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){
      b.box('frame',x+.072*(i-2),floor+.004,-5.25+j*.086,.033,.008,.035,0xbfaf94,'T')
    }
  }
  b.box('polish/solid',mid,13.685,-5.945,1.331,2.786,.156,0x272424)
  medallion(b)
  b.title('LI KA SHING TOWER',mid,14.132,-5.858,.977,.086,'#efe2b8')
  b.box('frame',mid,13.98,-5.858,.424,.011,.014,0xaa8f62,'F')
  for(const y of [15.064,16.017,17.255])b.box('frame',mid,y,-5.959,4.219,.064,.118,0xc8c5be)
  for(const x of [mid-1.057,mid,mid+1.057]){
    for(const y of [15.54,17.731])b.box('frame',x,y,-5.985,.011,.874,.016,0x9b9388,'F')
  }
  b.box('polish',mid,16.652,-5.979,4.237,1.184,.067,0xfff9f4)
  b.title('李 嘉 誠 樓',mid,16.901,-5.93,2.25,.357,'#5a554d')
  b.title('LI KA SHING TOWER',mid,16.405,-5.93,3.581,.354,'#5a554d')
  b.post('frame/solid',mid,12.632,-5.453,.213,.658,0x3d3734,20)
  b.post('frame',mid,12.968,-5.453,.223,.057,steel,20)
  b.post('frame',mid,13,-5.453,.172,.028,dark,20)
}

function service(b){
  for(const [x,len] of [[7.405,10.677],[22.943,10.095]]){
    const step=len/8
    for(let j=0;j<8;j++){
      const u=x-step*3.5+step*j
      b.box('stone',u,15.406,-6.194,step-.013,5.926,.081,j%2?0xc2b19e:0xbcae9d,'FRL')
      b.box('frame',u,15.692,-6.129,step-.008,.014,.064,bronze)
    }
    b.box('frame',x,17.731,-5.964,len-.056,.48,.409,0x685b4f)
    for(let j=0;j<6;j++)b.box('frame',x,17.575+j*.059,-5.741,len-.094,.023,.072,0x9f9282,'FTD')
    b.box('glow',x,17.48,-5.817,len-.12,.026,.05,0xffedca,'FDB')
  }
  b.box('mat/solid',6.755,12.772,-4.083,4.35,.958,.824,0x644731)
  b.box('stone/solid',6.755,13.278,-4.083,4.56,.099,.977,pearl)
  b.box('frame',6.755,12.39,-3.659,4.347,.149,.038,bronze)
  for(let j=0;j<48;j++)b.box('frame',4.632+j*.09,12.833,-3.651,.03,.741,.052,0x946948,'FRL')
  for(const x of [5.63,7.86]){
    b.box('frame',x,13.453,-4.225,.092,.286,.082,dark)
    b.box('frame',x,13.676,-4.218,.56,.344,.049,dark)
    b.box('frame',x,13.674,-4.188,.524,.299,.042,0x484643)
    b.box('frame',x,13.337,-4.225,.296,.03,.148,dark)
  }
  for(const x of [4.18,9.65,20.79,25.341]){
    b.box('frame',x,14.483,-6.09,.157,.857,.112,bronze)
    b.box('glow',x,14.483,-6.016,.097,.73,.055,0xffe5b8,'FRLTD')
  }
  const x=22.252
  b.box('mat/solid',x,12.554,-5.465,4.33,.443,.592,0x564138)
  b.box('polish',x,12.719,-5.455,4.42,.11,.648,0x64564a)
  for(const post of [x-2,x,x+2]){
    for(const z of [-5.743,-5.187])b.box('frame',post,12.893,z,.052,.269,.056,steel)
    b.box('frame',post,13.013,-5.465,.061,.041,.614,steel)
  }
}

export function towerHall(scene,campus,maps,probe){
  openBay(campus,'B365581834201063A0',-11.974,14.067,15.32,15.74,12.298,18.235)
  const d=new District('Li Ka Shing Tower · podium hall',maps,[1.42,14,13],[13,5,4])
  d.palette.finish=polishedStone(maps,'tower')
  d.palette.clear=clearPane(maps,probe)
  d.palette.clear.name='Tower hall · laminated glass'
  d.palette.sheet=brushedSteel(maps,probe)
  d.palette.glow=new T.MeshBasicMaterial({vertexColors:true})
  d.palette.glow.name='lamps'
  d.palette.mat=new T.MeshStandardMaterial({vertexColors:true,map:maps.concrete,roughness:.89})
  d.palette.polish=new T.MeshStandardMaterial({vertexColors:true,roughness:.235,metalness:.12})
  for(const material of Object.values(d.palette))material.userData.towerHall=true
  const b=d.axis(-13.995,15.71,16.40,15.608)
  shell(b)
  entrance(b)
  lifts(b)
  service(b)
  d.finish(scene,campus)
  for(const mesh of d.buildings.children){
    if(mesh.material.name==='Enamel lettering'){
      mesh.material=mesh.material.clone()
      mesh.material.userData.towerHall=true
    }
    if(mesh.material===d.palette.clear)mesh.castShadow=false
  }
  for(const mesh of d.hard.children)if(mesh.material===d.palette.clear)mesh.castShadow=false
}
