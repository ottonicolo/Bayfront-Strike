import {polishedStone} from './polished.js'
import {understorey} from './botany.js'
import {polish} from './maps.js'
import * as T from 'three'
import {District} from './fabric.js'
import {plantFerns} from './planting.js'
import {openBay} from './arcades.js'

const carbon=0x332e2d,steel=0xd0cebf,ivory=0xfffbf1
const center=4.175,floor=11.352
export function clearPane(maps,view){
  const glass=new T.MeshBasicMaterial({color:0x7db8bf,vertexColors:true,transparent:true,opacity:.239,depthWrite:false,side:T.DoubleSide})
  glass.name='Library · clear laminated glass'
  glass.forceSinglePass=true
  const reflections={value:null},amount={value:0}
  const old=view.activate
  view.activate=texture=>{old(texture);reflections.value=texture;amount.value=1}
  glass.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{envCourt:reflections,coating:{value:maps.glass},amount})
    s.vertexShader='varying vec3 entrance; varying vec3 upright; varying vec2 film;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      entrance=(modelMatrix*vec4(position,1.)).xyz;
      upright=mat3(modelMatrix)*normal;
      film=uv;
    `)
    s.fragmentShader=polish+`
      varying vec3 entrance;
      varying vec3 upright;
      varying vec2 film;
      uniform samplerCube envCourt;
      uniform sampler2D coating;
      uniform float amount;
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 eye=normalize(cameraPosition-entrance);
      vec3 n=normalize(upright);
      float angle=abs(dot(n,eye));
      float fresnel=pow(1.-angle,3.28);
      float dots=texture2D(coating,film*1.02).r-.251;
      vec3 outRay=reflect(-eye,n);
      vec3 env=brushedReflection(envCourt,outRay);
      float outside=smoothstep(-.19,.35,dot(n,eye));
      vec3 col=mix(vec3(.093,.178,.183),env*vec3(.69,.86,.9),amount*(.69+.29*outside));
      diffuseColor.rgb=col+.023+dots*.286;
      diffuseColor.a=clamp(.133+outside*.152+fresnel*.584+dots*.716,.07,.91);
    `)
  }
  return glass
}
function surround(d,b){
  const by=13.224
  b.box('finish/solid',center,floor-.094,-7.716,8.53,.188,15.967,0xbeb2a7)
  b.box('frame/solid',center,floor-.023,.245,8.32,.061,.19,0x978b7a)
  for(let i=0;i<4;i++)b.box('frame',center,floor+.012,.182+i*.035,8.32,.012,.011,0x6e665f,'FTB')
  b.box('mat',center,floor+.007,-.733,3.678,.014,1.365,0x686b6b)
  for(let i=0;i<55;i++)b.box('fixture',center,floor+.018,-.108-.023*i,3.644,.008,.007,0x494c4a,'T')
  for(const x of [-.025,8.375]){
    b.box('brick/solid',x,by,-7.526,.151,4.201,15.358,0xf8e9db)
    b.box('fixture',x,11.418,-7.52,.19,.142,15.32,0x5a5753)
    b.box('plaster',x,13.674,-10.156,.21,3.19,10.23,0xe8e1d3)
    b.box('fixture',x,14.81,-7.51,.38,.095,15.058,0xb1ac9e)
  }
  b.box('plaster/solid',center,by,-15.22,8.68,4.8,.35,0xf5eddd)
  b.box('plaster/solid',center,15.143,-7.554,8.49,.226,15.41,ivory)
  for(let i=0;i<24;i++){
    const z=-.32-i*.637
    b.box('fixture',center,15.019,z,8.225,.023,.024,0xbebab1,'FDB')
    for(let j=0;j<13;j++){
      const x=.382+.63*j
      if(i%3===0&&j%4===2){
        b.box('fixture',x,15.017,z+.314,.599,.069,.591,0xeeeae1,'FRLDB')
        b.box('lamps',x,14.976,z+.314,.512,.019,.501,0xfff8e5,'D')
      }
      if(i%6===1&&(j===1||j===11)){
        b.box('fixture',x,15.013,z+.314,.54,.05,.541,0x6e695e,'D')
        for(let k=0;k<9;k++)b.box('fixture',x,14.987,z+.074+k*.059,.53,.024,.028,0xdecfc3,'FDB')
      }
    }
  }
  for(let j=0;j<14;j++)b.box('fixture',.067+j*.63,15.026,-7.47,.024,.023,15.09,0xaaa99c,'DLR')
  b.box('fixture',center,13.951,.152,8.297,.089,.216,carbon)
  b.box('fixture',center,14.997,.157,8.27,.135,.218,carbon)
  for(let j=0;j<9;j++){
    const x=.074+1.025*j
    b.box('fixture',x,14.457,.149,.062,.945,.104,carbon)
    if(j<8)b.box('clear/solid',x+.5125,14.457,.148,.988,.966,.005,0xe7f6ff,'F')
    if(j===4)continue
    b.box('frame/solid',x,12.656,.141,.059,2.599,.109,0x493d36)
    if(j>=8||j===3)continue
    if(j!==4){
      const mid=x+.5125
      b.box('clear/solid',mid,12.653,.148,.998,2.541,.008,0xedefef,'F')
      b.box('fixture',mid,11.419,.139,1.015,.126,.077,0x908f88)
      b.box('fixture',mid,13.849,.151,1.021,.104,.078,0x756f69)
      for(const h of [12.367,12.441])b.box('fixture',mid,h,.159,.959,.021,.008,0xc3cfcd,'F')
      if(j===0||j===7)continue
      const swing=j===1||j===5?1:-1
      const pull=mid+swing*.4005,pivot=mid-swing*.391
      b.box('fixture',mid,11.48,.181,.994,.012,.016,steel,'FT')
      b.box('fixture',pivot,11.513,.171,.166,.074,.044,steel,'FLRT')
      b.box('fixture',pivot,13.768,.171,.166,.074,.044,steel,'FLRD')
      b.box('fixture',pivot+swing*.103,13.847,.204,.369,.082,.072,0xadafab,'FLRD')
      for(const u of [.041,.258])b.post('fixture',pull,12.496,u,.018,.857,steel,10)
      for(const y of [12.16,12.838]){
        b.box('fixture',pull,y,.148,.026,.038,.252,0xe1dfd3)
        b.box('fixture',pull,y,.166,.059,.059,.028,0x96938f,'FLRTD')
      }
    }
  }
  b.box('fixture/solid',center,13.806,.198,2.15,.221,.31,0x655f55)
  b.box('fixture',center,13.789,.372,.305,.073,.087,0x1e262d)
  b.box('lamps',center+.049,13.794,.417,.025,.011,.013,0x74f4bc)
}
function service(b){
  const front=-4.36
  for(let i=0;i<6;i++){
    const x=1.612+i*1.077
    b.box('fixture/solid',x,11.803,front,.238,.89,1.073,0xa79986)
    b.box('fixture',x,11.771,front+.563,.119,.198,.013,0xe9d974)
    b.box('fixture',x,11.776,front+.575,.018,.122,.012,carbon)
    for(let j=0;j<5;j++)b.box('fixture',x,11.82-.009*j,front+.574,.017+.014*j,.011,.018,carbon,'F')
    b.box('fixture',x,11.805,front,.229,.827,1.11,0xa7a99f)
    for(const k of [-1,1]){
      b.post('fixture',x+.096*k,11.814,front+.531,.027,.826,0xd7dace,12)
      b.box('fixture',x,11.398,front+.496*k,.272,.096,.163,carbon)
    }
    b.box('fixture',x,12.257,front,.247,.062,1.087,steel)
    b.box('fixture',x,12.295,front+.329,.191,.026,.217,0x2d3436)
    b.box('fixture',x,12.313,front+.322,.137,.006,.109,0x485554)
    for(const u of [-1,1]){
      b.box('lamps',x+.082*u,12.315,front+.322,.009,.006,.111,0xa6e6d2)
      b.box('fixture',x+.033*u,12.319,front+.327,.006,.008,.048,0xd3d6d2)
      b.box('fixture',x,12.319,front+.327+u*.025,.072,.009,.005,0xd3d6d2)
    }
    b.box('fixture',x,12.047,front+.562,.146,.183,.015,0x303b3d)
    b.box('lamps',x,12.049,front+.574,.082,.011,.009,0xd1d6c7)
    if(i<5){
      b.box('clear/solid',x+.533,11.958,front,.885,.682,.021,0xfaffff,'F')
      for(let k=0;k<3;k++)b.box('fixture',x+.539,12.138+.05*k,front+.017,.794,.015,.014,0xf2e8d6,'F')
    }
  }
  for(const x of [.758,7.745]){
    b.box('oak/solid',x,11.827,-4.09,1.37,.951,2.14,0xedbc91)
    b.box('stone',x,12.342,-4.09,1.406,.112,2.203,0xf8eee4)
    b.box('lamps',x,12.243,-3.011,1.191,.035,.044,0xf1c69d)
    b.box('fixture',x,12.408,-3.516,.395,.023,.29,0x464441)
    b.box('fixture',x,12.767,-3.518,.062,.725,.053,0x8a887d)
    b.box('fixture',x,12.887,-3.481,.432,.57,.056,0x474949)
    b.box('fixture',x,12.887,-3.447,.385,.523,.021,0xf0f1df)
    b.box('fixture',x,13.072,-3.425,.379,.142,.02,0x91324b)
    for(let k=0;k<4;k++)b.box('fixture',x,12.899-.056*k,-3.429,.337-.056*(k%2),.009,.018,0x414142)
    b.box('fixture',x,12.743,-3.427,.309,.038,.026,0xad9c88)
    b.title(x<2?'LIBRARY':'P/F',x,13.071,-3.406,.316,.073,'#fbf9e6')
  }
  for(const [x,y] of [[1.362,13.867],[5.602,13.867]]){
    b.box('fixture',x,y,-8.205,2.418,.359,.265,0x34373b)
    for(const s of [-1,1])b.post('fixture',x+.833*s,14.524,-8.205,.013,1.026,carbon,8)
  }
  b.title('ENQUIRY',1.36,13.864,-8.054,1.416,.201,'#fffbf2')
  b.title('CIRCULATION',5.6,13.864,-8.054,1.851,.206,'#fffbf2')
  b.box('fixture/solid',center,11.826,-9.455,7.967,.953,1.227,0xd4c7b3)
  b.box('oak',center,11.873,-8.832,7.882,.649,.072,0xffe1b9)
  b.box('lamps',center,12.233,-8.827,7.834,.041,.081,0xffe0b5)
  b.box('stone',center,12.334,-9.451,8.012,.112,1.485,ivory)
  for(const x of [1.06,3.22,5.37,7.056]){
    b.box('fixture',x,12.461,-9.111,.153,.19,.127,0x393734)
    b.box('fixture',x,12.668,-9.108,.539,.355,.049,0x282a29)
    b.box('fixture',x,12.683,-9.066,.073,.149,.045,0x393735)
    b.box('fixture',x,12.399,-9.125,.228,.035,.19,0x514942)
  }
  const palette=[0x815d48,0x627171,0xe9e5ce,0x4a4944,0xa4776d,0x384652,0xe9be84,0x897b5b,0xb9bd93,0x7a363f]
  for(let j=0;j<5;j++){
    const x=1.035+j*1.55
    b.box('oak/solid',x,12.583,-14.522,1.531,2.411,.82,0xe7c2a4)
    for(let k=0;k<6;k++){
      const h=11.579+k*.376
      b.box('fixture',x,h-.013,-14.034,1.524,.041,.237,0xb59b80,'FTD')
      for(let i=0;i<21;i++){
        const height=.189+.104*Math.abs(Math.sin(i*2.7+j*26+k*.67))
        b.box('fixture',x-.665+i*.067,h+height/2,-14.057,.059,height,.222,palette[(i*13+j*67+k*9+i*i)%palette.length],'FTLR')
      }
    }
  }
  for(const x of [1.19,7.28]){
    b.post('plaster/solid',x,13.165,-6.16,.269,3.76,0xf3f2e9,32)
    b.post('fixture',x,11.469,-6.16,.289,.233,0xbdb7a5,32)
  }
}
function halo(d,b){
  const band=d.layer('lamps')
  const structure=d.layer('fixture')
  for(let i=0;i<84;i++){
    const p=(at,r,h)=>b.at(center+Math.cos(at*Math.PI/42)*r,h,-6.256+Math.sin(at*Math.PI/42)*r)
    const a=p(i,2.092,14.343),q=p(i+1,2.092,14.343)
    const t=p(i,1.954,14.343),v=p(i+1,1.954,14.343)
    band.face(t,a,q,v,0xffefd6)
    structure.face(q,a,p(i,2.092,14.46),p(i+1,2.092,14.46),0xc9c6bc)
    structure.face(t,v,p(i+1,1.954,14.46),p(i,1.954,14.46),0xaea9a1)
    if(i%14===0)b.post('fixture',center+2.027*Math.cos(Math.PI*i/42),14.706,-6.256+2.027*Math.sin(Math.PI*i/42),.011,.639,0x74665a,8)
  }
}
export function foyer(scene,campus,maps){
  openBay(campus,'B36556',19.813,35.254,51.93,60.205,11.108,12.343)
  openBay(campus,'B36582',19.78,35.454,51.951,60.192,11.265,15.111)
  const d=new District('Library · podium foyer',maps,[1,15,57],[25,12,28])
  const b=d.axis(19.958,51.89,19.958,60.24)
  d.palette.fixture=d.palette.frame
  d.palette.mulch=understorey(maps)
  d.palette.oak=new T.MeshStandardMaterial({map:maps.wood,vertexColors:true,roughness:.68})
  d.palette.mat=new T.MeshLambertMaterial({map:maps.concrete,vertexColors:true})
  d.palette.finish=polishedStone(maps,'library')
  d.palette.clear=clearPane(maps,d.probe)
  surround(d,b)
  service(b)
  halo(d,b)
  const rosette=plantFerns(d,maps)
  for(const x of [.525,7.852]){
    b.box('stone/solid',x,11.659,-1.761,.78,.627,1.487,0xefede2)
    b.box('mulch',x,11.987,-1.761,.707,.058,1.412,0xfffaf8)
    for(let i=0;i<4;i++)rosette(b,x,12.031,-1.252-.37*i,1.11,18)
  }
  for(const m of new Set(Object.values(d.palette))){
    if(!m.isMeshStandardMaterial&&!m.isMeshLambertMaterial)continue
    m.userData.foyer=true
  }
  const view=d.finish(scene,campus)
  view.resolution=768
  return view
}
