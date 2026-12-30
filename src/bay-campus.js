import {bayExterior} from './bay-exterior.js'
import * as T from 'three'
import {bayBuilder} from './bay-materials.js'
import {ug,first,wingPoint,towerPoint,hallPoint,roomPoint,rooms,doors,baySteps,studioPoint,studios,suitePoint,suites} from './bay-plan.js'
import {classroom} from './classroom.js'

const ivory=0xe4e1d6,steel=0xaaaead,dark=0x323a3f,vermilion=0x963128,cyan=0x408076,white=0xfff8ea
const solid=(r,k,l,b,y,z,w,h,c)=>r.box(k,(l+b)/2,y,z,b-l,h,w,c)
function lintel(r,z,left,right,base,height,depth,color,gaps,key='wall'){
  let p=left
  for(const [u,w,h] of gaps){
    if(u-w/2>p)solid(r,key,p,u-w/2,base+height/2,z,depth,height,color)
    if(h<height)r.box(key,u,base+(height+h)/2,z,w,height-h,depth,color)
    p=u+w/2
  }
  if(right>p)solid(r,key,p,right,base+height/2,z,depth,height,color)
}
function portal(r,x,y,z,w,h,depth=.22){
  for(const d of [-1,1]){
    r.box('case',x+d*(w/2-.034),y+h*.5,z,.068,h,depth+.064,0x657073)
    r.box('steel',x+d*(w/2-.013),y+h*.5,z,.024,h,depth+.045,0xbac3c2)
  }
  r.box('case',x,y+h-.033,z,w,.066,depth+.064,0x606568)
  r.box('steel',x,y+.004,z,w-.1,.008,depth+.014,steel)
}
function hinged(r,x,w,side){
  const u=x+side*(w/2+.512),z=-.305
  r.box('case',u,1.155,z,1.061,2.29,.068,0x8d8c83)
  r.box('fixture',u+side*.241,1.54,z-.063,.275,.692,.018,0x39454a)
  r.box('steel',u+side*.241,1.54,z-.043,.346,.774,.014,0x969d9c)
  r.box('steel',u+side*.366,1.034,z-.098,.076,.071,.126,steel)
  r.box('steel',u+side*.303,1.034,z-.154,.174,.039,.032,0xe3e0cf)
  r.box('steel',u,.139,z-.039,1.034,.213,.017,0xa0a3a1)
  r.box('fixture',u-side*.27,2.179,z-.092,.273,.077,.118,0x474b4c)
}
function sideStrip(r,key,x,y,z,z2,height,color){
  r.box(key,x,y,(z+z2)/2,.125,height,z2-z,color)
}
function roomEnvelopes(site){
  for(const [i,{id,windows}] of rooms.entries()){
    site.group(id)
    const r=site.row((x,y,z)=>roomPoint(i,x,y,z),10.8)
    const w=10.8,h=4.22,d=8.65
    r.box('carpet',5.4,-.074,4.325,w,.148,d,0xada79e)
    r.box('wall',5.4,h+.11,4.325,w,.22,d+.08,0x53585a)
    for(const x of [-.088,w+.088])r.box('wall',x,h/2,4.325,.176,h,d+.03,ivory)
    lintel(r,-.11,-.18,w+.18,0,h,.22,0x9c9c94,doors.map(x=>[x,1.22,2.38]))
    for(const x of doors){
      portal(r,x,0,-.11,1.22,2.38)
      hinged(r,x,1.22,x<4?-1:1)
    }
    for(const x of [doors[0],doors[1]]){
      const sign=x+(x<4?1:-1)*1.07
      r.box('steel',sign,1.58,-.247,.752,.432,.047,steel)
      site.panel(r,sign,1.58,-.275,.715,.4,id,'課室   Classroom',-1,'#453c36')
      r.box('fixture',sign,1.092,-.26,.136,.244,.09,dark)
      r.box('glow',sign,1.166,-.31,.083,.011,.012,0x6cfbbe)
    }
    r.box('structure',w/2,3.25,-.124,w,.74,.236,ivory)
    site.panel(r,5.4,3.25,-.246,3.4,.58,'HHB '+id,'課室   Classroom',-1,'#994131')
    let u=0
    const mid=d+.17
    for(const x of windows){
      solid(r,'wall',u,x-.54,h/2,mid,.34,h,ivory)
      r.box('wall',x,.385,mid,1.08,.77,.34,ivory)
      r.box('wall',x,(h+3.57)/2,mid,1.08,h-3.57,.34,ivory)
      r.box('glazing',x,2.17,d+.18,1.08,2.8,.023,0x53939f,'F')
      for(const side of [-1,1])r.box('steel',x+side*.533,2.17,d+.304,.079,2.83,.15,0x393b3e)
      for(const y of [.775,2.51,3.57])r.box('steel',x,y,d+.306,1.11,.069,.142,0x464849)
      r.box('fixture',x,.759,d+.198,1.21,.066,.62,0x999995)
      u=x+.54
    }
    solid(r,'wall',u,w,h/2,mid,.34,h,ivory)
    classroom(r,w,h,d,id)
  }
  for(const [i,{id,width:w}] of studios.entries()){
    site.group(id)
    const r=site.row((u,h,v)=>studioPoint(i,u,h,v),w)
    const h=4.22,d=8.62
    r.box('carpet',w/2,-.076,d/2,w,.152,d,0x8b8581)
    r.box('wall',w/2,h+.11,d/2,w,.22,d,0x343638)
    if(i===1)r.box('wall',-.092,h*.5,d*.5,.184,h,d,0xb77b52)
    r.box('wall',w+.092,h*.5,d*.5,.184,h,d,0x996745)
    lintel(r,-.11,-.18,w+.18,0,h,.22,ivory,[[1.42,1.2,2.38],[w-1.42,1.2,2.38]])
    for(const x of [1.42,w-1.42]){
      portal(r,x,0,-.11,1.2,2.38)
      hinged(r,x,1.2,x<3?-1:1)
      site.panel(r,x,2.84,-.23,1.91,.51,id,'課室   Classroom',-1,'#95402e')
    }
    classroom(r,w,h,d,id)
  }
  for(const [i,{id,width:w}] of suites.entries()){
    site.group(id)
    const r=site.row((u,h,v)=>suitePoint(i,u,h,v),w)
    const h=4.22,d=8.62
    r.box('carpet',w/2,-.076,d/2,w,.152,d,0x89857e)
    r.box('wall',w/2,h+.11,d/2,w,.22,d,0x383935)
    for(const x of [-.092,w+.092])r.box('wall',x,h*.5,d*.5,.184,h,d,x>0?0x997450:0xb6a487)
    lintel(r,-.11,-.18,w+.18,0,h,.22,ivory,[[1.02,1.206,2.38],[w-1.02,1.206,2.38]])
    for(const x of [1.02,w-1.02]){
      portal(r,x,0,-.11,1.206,2.38)
      hinged(r,x,1.206,x<3?1:-1)
      site.panel(r,x,2.84,-.23,1.91,.51,'HHB '+id,'課室   Classroom',-1,'#953b27')
    }
    classroom(r,w,h,d,id)
  }
  site.group('UG06')
  const r=site.row(hallPoint,16.3)
  for(const [a,b,y,h] of [[0,2.5,-.96,-.96],[2.5,12.5,-.96,0],[12.5,14.2,0,0]]){
    site.zone.layer('carpet').face(r.at(0,y,a),r.at(0,h,b),r.at(16.3,h,b),r.at(16.3,y,a),0x989481)
  }
  for(const x of [-.12,16.42])r.box('wall',x,1.69,7.1,.24,5.3,14.2,0xd4cdbf)
  r.box('wall',8.15,1.69,-.13,16.3,5.3,.26,0x7c523b)
  r.box('wall',8.15,4.4,7.1,16.3,.12,14.2,dark)
  lintel(r,14.315,-.24,16.54,0,4.55,.23,0x948f82,[[4.16,1.8,2.48],[12.14,1.8,2.48]])
  for(const x of [4.16,12.14]){
    portal(r,x,0,14.315,1.8,2.48)
    r.box('fixture',x,2.909,14.459,2.099,.484,.058,dark)
    site.panel(r,x,2.91,14.5,2.06,.45,'UG06','演講廳   Lecture Theatre',1,'#94382d')
    for(const d of [-1,1]){
      r.box('case',x+d*.75,1.181,13.785,.086,2.355,.79,0x5b5651)
      r.box('steel',x+d*.673,1.054,13.543,.071,.067,.216,0xede0bf)
    }
  }
  classroom(r,16.3,4.34,14.2,'UG06')
}
function rail(site,r,x,y,z,u,h,t,k,w,color){
  const a=r.at(x,y,z),b=r.at(u,h,t),d=b.clone().sub(a)
  const across=new T.Vector3(-d.z,0,d.x).normalize().multiplyScalar(w*.5)
  const upward=across.clone().cross(d).normalize().multiplyScalar(k*.5)
  const corners=p=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([m,n])=>p.clone().addScaledVector(across,m).addScaledVector(upward,n))
  const from=corners(a),to=corners(b),m=site.zone.layer('case')
  for(let i=0;i<4;i++)m.face(from[i],from[(i+1)%4],to[(i+1)%4],to[i],color)
  m.face(...from,color);m.face(...to,color)
}
function banister(site,r,a,h,b,y,z,glass=false){
  rail(site,r,a,h+.988,z,b,y+.988,z,.069,.075,glass?dark:steel)
  const n=Math.max(1,Math.ceil((b-a)/1.44))
  for(let i=0;i<n;i++){
    const u=a+(b-a)*i/n,v=a+(b-a)*(i+1)/n
    const t=h+(y-h)*i/n,q=h+(y-h)*(i+1)/n
    r.box('case',u,t+.466,z,.055,1.037,.056,steel)
    if(glass){
      site.zone.layer('baluster').face(r.at(u+.026,t+.095,z),r.at(v-.026,q+.095,z),r.at(v-.026,q+.939,z),r.at(u+.026,t+.939,z),0x659da1)
    }
  }
  if(!glass)for(const h0 of [.318,.584])rail(site,r,a,h+h0,z,b,y+h0,z,.042,.049,steel)
  r.box('case',b,y+.46,z,.054,1.024,.072,steel)
}
function runSteps(r,a,b,low,high,z,width,count,esc=false,out=false){
  const d=(b-a)/count,rise=(high-low)/count
  for(let i=0;i<count;i++){
    const u=a+i*d,top=low+(i+1)*rise
    r.box(esc?'case':'granite',u+d*.5,top-.143,z,d+.001,.286,width,esc?0x5d6060:out?0xb89152:0x363b41,'TLRFD')
    r.box('fixture',u+.026,top+.002,z,.055,.006,width-.022,esc||i===0||i===count-1?0xf0c657:0xb0aea8,'T')
    if(out){
      r.box('fixture',u+.026,top+.007,z,.047,.006,width-.038,0x583b22,'T')
      for(const sign of [-1,1])r.box('fixture',u-.004,top-.086,z+1.45*sign,.012,.049,.311,0x342c26,'L')
    }
    if(esc)for(let j=0;j<16;j++)r.box('steel',u+d*.55,top+.002,z+width*((j+.5)/16-.5),d*.81,.008,.017,0x878888,'T')
  }
}
function streetApproach(site,r){
  site.group('Hung Lok Road entrance')
  const z=-3.85
  r.box('granite',5.951,3.968,z,1.15,.25,4.774,0x9f9587)
  for(let i=1;i<baySteps.length;i++){
    const [a,h]=baySteps[i-1],[b,y]=baySteps[i]
    if(h===y)r.box('granite',(a+b)/2,h-.14,z,b-a,.28,4.86,0xbcac94)
    else runSteps(r,a,b,h,y,z,4.86,i===3?12:11,false,true)
    for(const offset of [-2.37,2.37])banister(site,r,a,h,b,y,z+offset)
    for(const offset of [-.767,.767]){
      const v=z+offset
      rail(site,r,a,h+.958,v,b,y+.958,v,.052,.058,0xbac1c2)
      for(let j=0;j<Math.ceil((b-a)/1.32);j++){
        const f=j/Math.ceil((b-a)/1.32)
        r.post('case',a+f*(b-a),h+f*(y-h)+.454,v,.026,.997,0xbabdbc,8)
      }
    }
    rail(site,r,a,h-.31,z,b,y-.31,z,.37,4.87,0x686560)
  }
  r.box('tile',24.514,ug-.153,-5.116,9.131,.306,6.02,0xaaa18f)
  r.box('parapet',24.68,7.02,-3.437,8.8,5.6,2.04,0x807a6e)
  for(const u of [20.2,24.4,28.96])r.post('case',u,7,-6.68,.25,5.81,0x99948a,16)
  for(const [a,b] of [[23.48,29.03]])banister(site,r,a,ug,b,ug,-8.036,true)
  sideStrip(r,'case',29.033,ug+.555,-8.125,-2.12,1.11,0x848d8a)
  r.box('structure',24.2,14.36,-5.16,10.32,.28,6.7,0x514f4d)
  for(let i=0;i<49;i++)r.box('fixture',19.25+i*.206,14.182,-5.19,.104,.133,6.5,0xa8957c,'LDR')
  for(const u of [20.21,28.69]){
    r.post('case',u,12.19,-6.62,.186,4.21,0x9ba5a6,12)
    r.box('glow',u+(u<21?1:-1),14.069,-5.068,.136,.063,4.83,white)
  }
  const wall=rotated(site,wingPoint,.281,0)
  wall.box('structure',9.9,9.35,0,21.4,10.73,.42,0x4f4c49)
  site.panel(wall,10.2,8.24,.229,8.76,1.3,'海濱競技場','Bayfront Arena',1,'transparent')
  r.box('structure',10.116,9.664,-1.262,20.346,11.14,.37,0x464341)
  for(let j=0;j<12;j++)r.box('fixture',10.092,4.735+j*.889,-1.456,20.298,.016,.021,0x2f2c2b,'B')
  for(let j=0;j<15;j++)r.box('fixture',.54+j*1.378,9.664,-1.457,.017,11.076,.018,0x363231,'B')
  for(const u of [5.48,8.25,12.38,16.53,19.27]){
    r.box('fixture',u,13.695,-1.722,.113,.119,.657,0x494442)
    r.box('glow',u,13.616,-1.911,.147,.073,.29,white)
  }
  site.panel(r,11.65,11.822,-1.506,10.97,1.58,'海濱競技場','Bayfront Arena',-1,'transparent','#f2ecda')
  site.panel(r,11.652,10.518,-1.503,7.2,.846,'海濱中心   Bayfront Centre','',-1,'transparent','#f2ecda')
  site.panel(r,4.129,6.903,-1.51,3.76,.715,'紅樂道八號','8   HUNG LOK ROAD',-1,'transparent')
  r.box('structure',11.074,14.684,-2.076,19.037,.879,2.396,0x898578)
  for(let j=0;j<49;j++){
    const x=1.94+j*.369
    r.post('foliage',x,15.155,-2.487,.258,.276,[0x7c9136,0x5d7e39,0x8aab56,0x55753e][j%4],6,.114)
    r.post('foliage',x+.128,15.167,-2.897,.256,.32,[0x568033,0x87a442,0x4b702b][j%3],6,.093)
  }
  for(const u of [2.611,5.078,7.545,10.012,12.479,14.946,17.413]){
    r.box('fixture',u,14.173,-2.322,.783,.134,1.355,0x665d51,'RLD')
    r.box('glow',u,14.106,-2.313,.444,.02,1.152,0xffecc1,'D')
  }
}

function deck(r,l,t,a,b,y,mat='floor',c=0xc4bdae){
  r.box(mat,(l+t)/2,y-.16,(a+b)/2,t-l,.32,b-a,c)
}
function screenWall(r,x1,x2,z,base,top,step=1.66){
  const n=Math.max(1,Math.round((x2-x1)/step))
  r.box('glazing',(x1+x2)/2,(base+top)/2,z,x2-x1,top-base,.05,0x77a3ac,'F')
  for(let i=0;i<=n;i++){
    const x=x1+(x2-x1)*i/n
    r.box('case',x,(base+top)*.5,z,.065,top-base,.17,0x384445)
  }
  for(const y of [base+.071,base+1.02,top-.51])r.box('fixture',(x1+x2)/2,y,z,x2-x1,.07,.16,0x566264)
}
function bar(r,l,b,y,z){
  solid(r,'fixture',l,b,y,z,.182,.082,0x3b3e41)
  solid(r,'glow',l+.04,b-.04,y-.045,z,.13,.024,white)
}
function ceiling(r,a,b,m,n,y){
  deck(r,a,b,m,n,y+.32,'wall',0x555959)
  const layer=r.zone.layer('fixture')
  const runs=Math.ceil((n-m)/2.86),d=(n-m)/runs
  for(let u=a+.212,i=0;u<b;u+=.395,i++){
    for(let j=0;j<runs;j++){
      const v=m+j*d,h=v+d-.022
      if(i%6===3){
        r.box('fixture',u,y-.13,(v+h)/2,.236,.176,d-.06,0x73746d,'LDR')
        r.box('glow',u,y-.23,(v+h)/2,.188,.034,d-.174,0xffeac2,'D')
      }else{
        for(let k=0;k<4;k++){
          const at=(t,z)=>r.at(u+.19*Math.sin(t*Math.PI/4),y-.237+.163*Math.cos(t*Math.PI/4),z)
          layer.face(at(k,v),at(k,h),at(k+1,h),at(k+1,v),[0xd3d4cb,0xb8bbb5,0x989e97,0x787e78][k])
        }
      }
    }
  }
}
function way(site,r,u,y,v,w,line,sub,reverse=1,h=.468,back){
  r.box('case',u,y,v,w,h,.118,0x202c2f)
  for(const side of [-1,1])r.box('fixture',u+side*w*.32,y+.597,v,.025,.793,.025,0x8e9492)
  site.panel(r,u,y,v+reverse*.063,w-.027,h-.021,line,sub,reverse)
  if(back)site.panel(r,u,y,v-reverse*.063,w-.027,h-.021,back[0],back[1],-reverse)
}
function rotated(site,p,u,v,dir=1){
  return site.row((x,y,z)=>p(u-dir*z,y,v+dir*x),16)
}
function stairwell(site,tower){
  site.group('Atrium steps')
  const r=rotated(site,towerPoint,0,0)
  const low=ug,high=first,level=(ug+first)/2
  const a=12.13,b=17.15,c=18.54,d=23.56,z=-33.813
  for(const [l,t,h,y] of [[a,b,low,level],[b,c,level,level],[c,d,level,high]]){
    if(h===y)deck(r,l,t,z-.975,z+.975,h,'granite',0x905032)
    else{
      runSteps(r,l,t,h,y,z,1.95,15)
      for(let j=0;j<15;j++){
        const u=l+(j+.5)*(t-l)/15,f=h+(j+1)*(y-h)/15
        r.box('wood',u+.034,f+.008,z,.266,.014,1.921,0x9a5131,'T')
        r.box('steel',u-.129,f+.009,z,.065,.016,1.924,0xcecfc8,'LT')
      }
    }
    for(const q of [z-.958,z+.958]){
      banister(site,r,l,h,t,y,q,true)
      rail(site,r,l,h+.778,q+(q<z?.081:-.081),t,y+.778,q+(q<z?.081:-.081),.04,.036,0xbdc0bc)
    }
    rail(site,r,l,h-.348,z,t,y-.348,z,.431,1.96,0x818581)
  }
  const center=-31.583,x0=12.645,x1=23.032
  runSteps(r,x0,x1,low,high,center,1.41,27,true)
  rail(site,r,x0,low-.453,center,x1,high-.453,center,.642,1.736,0x707a7d)
  for(const k of [-1,1]){
    const t=center+k*.758
    rail(site,r,x0,low+.952,t,x1,high+.952,t,.073,.101,0x252b2b)
    rail(site,r,x0,low+.841,t,x1,high+.841,t,.148,.069,0xc4c8c5)
    rail(site,r,x0,low+.127,t,x1,high+.127,t,.246,.181,0x9fa6a5)
    site.zone.layer('frost').face(r.at(x0,low+.21,t),r.at(x1,high+.21,t),r.at(x1,high+.814,t),r.at(x0,low+.814,t),0x75a69c)
    for(const [x,y,dir] of [[x0,low,-1],[x1,high,1]]){
      r.box('case',x+dir*.301,y+.163,t,.771,.304,.186,0x969d99)
      r.box('frost',x+dir*.223,y+.527,t,.469,.46,.055,0x7ca69b)
      rail(site,r,x,y+.946,t,x+dir*.448,y+.946,t,.079,.11,dark)
      for(let j=0;j<9;j++){
        const at=v=>[x+dir*(.441+.338*Math.sin(v)),y+.613+.333*Math.cos(v),t]
        rail(site,r,...at(Math.PI*j/9),...at(Math.PI*(j+1)/9),.082,.108,dark)
      }
      r.box('glow',x+dir*.689,y+.218,t,.038,.064,.084,dir<0?0x5de588:0xef6c56)
    }
  }
  for(const [x,h] of [[12.045,low],[23.572,high]]){
    r.box('case',x,h-.111,center,1.226,.221,1.74,0xa9b0ac)
    for(let i=0;i<17;i++)r.box('fixture',x+i*.067-.54,h+.005,center,.026,.01,1.421,0x707476,'T')
  }
  for(const v of [-35.29,-30.38]){
    banister(site,r,a,high,d,high,v,true)
    r.box('fixture',(a+d)/2,high-.22,v,d-a,.421,.144,0x757d79)
  }
  banister(site,tower,30.38,high,35.29,high,a,true)
  ceiling(tower,30.4,35.51,.47,11.914,ug+4.691)
  ceiling(tower,30.4,35.51,23.823,35.451,ug+4.697)
  ceiling(tower,30.4,35.51,.459,35.451,first+4.643)
  for(const v of [-35.31,-30.39]){
    r.box('fixture',18,20.008,v,16.42,.633,.351,0xbec3bd)
    bar(r,10.6,25.08,19.671,v)
  }
  for(const x of [10.38,25.42])r.box('fixture',x,19.984,-32.87,.385,.75,5.275,0xb5bbb7)
  way(site,tower,32.729,ug+3.38,11.07,4.727,'1/F   ↑    105 – 110','課室    Classrooms',-1,.525,['出口    ←','Exit   ·   UG'])
  way(site,tower,32.636,first+3.156,24.766,4.924,'105 – 110    →','課室    Classrooms',-1,.522,['UG    ↑    Exit','紅磡站   Hung Hom Station'])
  for(const x of [31.27,32.962]){
    tower.post('case',x,first+.374,30.016,.233,.751,0xa2aba8,14)
    tower.post('fixture',x,first+.759,30.016,.245,.052,dark,14)
  }
}
function display(site,r){
  site.group('Exhibition')
  r.box('wall',23.37,ug+2.27,5.545,12.54,4.54,.25,0x95734c)
  for(let j=0;j<61;j++)r.box('wood',17.34+j*.2,ug+2.27,5.378,.185,4.48,.092,j%2===1?0xb07e51:0xa27045,'RLD')
  const at=(u,h)=>r.at(u,ug+h,5.245)
  const left=21.17,right=25.43,bottom=.68,top=3.52
  r.box('case',23.3,ug+2.1,5.31,4.395,2.99,.12,0x463e3a)
  site.zone.layer('poster').face(at(right,bottom),at(left,bottom),at(left,top),at(right,top),0xf5f3eb,[0,0,1,0,1,1,0,1])
  for(const u of [19.06,27.42]){
    r.box('fixture',u,ug+2.03,5.273,2.65,1.54,.112,0xeae4d7)
    site.panel(r,u,ug+2.18,5.209,2.52,.693,u<22?'紅磡灣':'港灣 · 黃昏',u<22?'HUNG HOM BAY':'HARBOUR AT DUSK',-1,'#eae4d7','#703529')
    for(let j=0;j<7;j++)r.box('fixture',u+.134,ug+1.78-j*.052,5.209,1.39+.25*Math.cos(37*j),.017,.011,0xb0a696)
    r.box('case',u,ug+.417,4.39,2.84,.15,.756,0x9c653d)
    for(const side of [-1,1])r.box('case',u+side*1.2,ug+.194,4.39,.241,.388,.721,dark)
    for(let j=0;j<8;j++)r.box('wood',u,ug+.503,4.08+.088*j,2.78,.055,.082,0xc48a56)
  }
  r.box('fixture',23.27,ug+3.87,5.16,12.27,.191,.455,dark)
  r.box('glow',23.27,ug+3.768,5.1,12.18,.03,.142,0xffefc0)
  for(let i=0;i<13;i++){
    const x=16.54-i*1.21
    for(let j=0;j<4;j++){
      const colors=[0xd76d27,0xb53822,0xb99036,0xe1ac45,0x993027,0xab7832]
      r.box('wall',x,ug+.569+1.144*j,5.48,1.191,1.129,.141,colors[(i*7+j*5+Math.round(Math.cos(i*2.2)))%6])
    }
  }
  r.box('wall',8.75,ug+2.28,5.614,16.67,4.62,.12,0x51453a)
}
function mainDoor(site,r){
  site.group('UG entrance')
  const z=-2.16
  screenWall(r,20,21.43,z,ug,14.393)
  screenWall(r,24.98,49.208,z,ug,first-.24)
  portal(r,23.205,ug,z,3.55,2.88)
  for(const side of [-1,1]){
    const x=23.205+2.548*side
    r.box('glazing',x,ug+1.405,z-.212,1.62,2.76,.046,0x8aa2a2)
    for(const v of [-1,1])r.box('case',x+v*.8,ug+1.407,z-.212,.062,2.814,.069,dark)
    r.box('case',x,ug+.96,z-.213,1.62,.093,.078,dark)
    r.box('steel',x-side*.623,ug+1.133,z-.286,.062,.812,.091,0xbebfbb)
    for(let j=0;j<11;j++)r.box('fixture',x-.692+j*.135,ug+1.465,z-.252,.059,.059,.021,0xc64b3b)
  }
  r.box('case',23.21,ug+3.544,z,4.928,1.343,.237,0x26333a)
  site.panel(r,23.21,ug+3.209,z-.127,4.82,.61,'海濱中心','Bayfront Centre',-1,'#772d28')
  site.panel(r,23.21,ug+3.48,z+.127,4.82,1.066,'出口    Exit','紅磡站   Hung Hom Station')
  r.box('carpet',23.19,ug-.022,-1.054,3.31,.059,1.77,0x5e6364)
  for(let i=0;i<16;i++)r.box('fixture',23.19,ug+.012,-1.834+i*.103,3.27,.009,.01,dark,'T')
  way(site,r,23.1,ug+3.34,.897,5.42,'←   UG06    ·    1/F   106   107','演講廳   Lecture Theatre      課室   Classrooms',-1,.588,['出口    ↑','Exit   ·   Hung Hom Station'])
  const entry=rotated(site,wingPoint,30.67,2.12)
  way(site,entry,0,ug+3.158,0,4.31,'UG06   ↗      1/F   ↑','Lecture Theatre     Classrooms',1,.53,['出口   ↗','Exit    ·    Hung Hom Station'])
  for(let u of [20.52,29.17,36.16,46.976]){
    r.post('structure',u,ug+2.222,u>33?4.542:-1.451,.38,4.59,0xaeaba3,16)
    r.post('steel',u,ug+.113,u>33?4.542:-1.451,.402,.229,0x727478,16)
  }
}

function foyerFloor(r,x,t,z,b,y){
  deck(r,x,t,z,b,y-.015,y<14?'bayUG':'bayFirst',0x494339)
}
function posters(site,r,u,y,v,w=3.4,face=1){
  r.box('case',u,y+1.582,v,w,1.433,.112,0x93978b)
  r.box('fixture',u,y+1.578,v+face*.06,w-.107,1.328,.02,0x775133)
  for(let j=0;j<7;j++){
    const x=u+(j-3)*(w-.342)/7
    const h=y+1.679+.049*Math.cos(3.22*j),color=[0xc7d4ce,0xf2e2c3,0xeaeae6,0xd0d5df][j%4]
    r.box('fixture',x,h,v+.078*face,w*.113,.787,.014,color)
    r.box('fixture',x,h+.149,v+.087*face,w*.102,.294,.006,[0x3e615d,0xb7482c,0xcf852a,0x24556e][j%4])
    for(let k=0;k<5;k++)r.box('fixture',x,h-.068-k*.043,v+.094*face,w*.079-.092*(k===4),.014,.004,0x69685b)
    r.box('fixture',x,h+.36,v+.093*face,.04,.043,.012,0xd04235)
  }
  r.box('steel',u,y+.895,v+.088*face,w,.043,.116,0xadb1a7)
  r.box('fixture',u,y+2.311,v+.079*face,w+.084,.092,.157,dark)
  r.box('glow',u,y+2.266,v+.132*face,w-.102,.019,.041,0xffebbd)
}
function lobbyDoors(site,r,x,y,z,number,desc){
  r.box('case',x,y+1.394,z,2.348,2.788,.127,0x535954)
  for(const d of [-1,1]){
    r.box('wood',x+d*.546,y+1.33,z-.079,1.062,2.65,.089,0x884c2b)
    r.box('fixture',x+d*.624,y+1.677,z-.135,.318,.792,.045,0x334147)
    r.box('steel',x+d*.141,y+1.157,z-.176,.039,.572,.071,0xdddac8)
    r.box('steel',x+d*.546,y+.144,z-.128,1.032,.237,.017,0xa3a49d)
  }
  site.panel(r,x,y+3.164,z-.036,2.91,.586,number,desc,-1,'#953925')
}
function kiosk(r,u,y,v){
  r.box('case',u,y+.814,v,.88,1.627,.837,0x4d4b46)
  r.box('fixture',u,y+1.342,v-.476,.684,.437,.151,0x1e2a2d)
  r.box('ink',u,y+1.342,v-.565,.612,.393,.031,0x307b8e,'B')
  for(let i=0;i<4;i++)r.box('fixture',u+.072,y+1.418-i*.051,v-.584,.349,.015,.007,0xc8e4e2,'B')
  r.box('steel',u,y+.916,v-.513,.76,.093,.26,steel)
  r.box('fixture',u,y+.543,v-.421,.55,.169,.079,0x212429)
}
function podium(site,r){
  site.group('Lower block')
  r.box('structure',43.207,3.641,10.224,86.21,.64,20.45,0x525455)
  r.box('structure',43.207,6.357,10.224,86.21,4.74,20.45,0x44454a)
  for(const v of [.08,20.334])for(let j=0;j<16;j++){
    const u=1.345+j*5.31
    r.box('structure',u,6.574,v,.494,6.41,.51,0x81827c)
    for(let i=0;i<9;i++)r.box('fixture',u+2.61,4.5+i*.44,v+.258*Math.sign(v-9),4.73,.216,.22,0x656665,'FRBT')
  }
  foyerFloor(r,.12,29.79,-1.152,20.665,ug)
  foyerFloor(r,29.79,46.62,-2.186,5.492,ug)
  foyerFloor(r,46.62,86.17,.1,20.65,ug)
  foyerFloor(r,19.93,29.79,-2.166,-1.152,ug)
  foyerFloor(r,46.62,51.82,-2.174,.1,ug)
  r.box('wall',9.92,12.357,-1.08,19.94,4.567,.286,0xe6dbbe)
  sideStrip(r,'wall',1.52,12.41,-1.07,5.72,4.712,0xccc4b9)
  r.box('wall',19.935,12.354,-1.591,.255,4.527,1.31,0x9d9c90)
  r.box('structure',.799,14.58,10.19,.501,11.3,20.78,0x7f7772)
  r.box('wall',49.55,12.508,5.54,6.127,4.956,.28,0xce562a)
  r.box('wall',43.076,12.538,20.547,86.132,5.312,.24,0x835438)
  r.box('wall',26.593,17.677,20.542,53.152,4.871,.279,0xa46738)
  r.box('wall',8.5,10.742,11.543,16.764,2.014,12.22,0x8d795d)
  for(const u of [8.69,9.814,49.79])kiosk(r,u,ug,4.711)
  const counter=rotated(site,wingPoint,15.62,2.53)
  counter.box('case',0,ug+.474,0,4.274,.946,.721,0xa84826)
  counter.box('case',0,ug+.963,0,4.441,.089,.893,0xd6d0bf)
  for(const x of [-.73,.727]){
    counter.box('fixture',x,ug+1.248,0,.087,.485,.11,dark)
    counter.box('case',x,ug+1.398,0,.679,.426,.075,dark)
    counter.box('fixture',x,ug+1.417,-.079,.371,.168,.083,0x424747)
  }
  way(site,counter,.03,ug+2.91,0,3.74,'資訊科技服務台','IT Service Counter',-1,.547,['資訊科技服務台','IT Service Counter'])
  foyerFloor(r,0,86.17,-.066,20.606,first)
  for(const y of [ug,first]){
    ceiling(r,1.45,48.91,y===ug?-1.22:.023,5.332,y+4.31)
    if(y===ug)ceiling(r,48.91,52.788,-.06,5.332,y+4.305)
    for(const u of [4.69,13.35,20.534,30.67,39.33,47.99])pier(site,r,u,y,.481)
  }
  deck(r,19.6,49.378,-2.231,-.066,first,'structure',0x9a9486)
  r.box('wall',21.79,17.77,5.343,43.592,5.104,.308,0xc85d2c)
  r.box('wall',26.582,17.77,11.862,53.164,5.108,.263,0x864e30)
  sideStrip(r,'wall',43.51,17.77,5.16,11.876,5.11,0xae693d)
  sideStrip(r,'wall',53.009,17.77,5.35,11.876,5.11,0xcf7c46)
  screenWall(r,.187,50.011,-.073,first,20.42)
  sideStrip(r,'wall',1.384,17.74,-.109,5.351,5.099,ivory)
  for(let j=0;j<23;j++){
    r.box('wood',22.468,first+.125+j*.193,5.157,41.8,.185,.108,j%3===0?0xb94920:0xc86028,'BLR')
  }
  for(const x of [8.24,17.24,26.24,35.24,41.58])lobbyDoors(site,r,x,first,5.011,'102    ·    MPH','多用途禮堂    Multi-purpose Hall')
  for(const x of [12.72,21.78,30.77])posters(site,r,x,first,5.018,3.65,-1)
  for(const x of [44.4,45.541,46.682])kiosk(r,x,first,11.125)
  const junction=rotated(site,wingPoint,46.67,2.36)
  way(site,junction,0,ug+3.17,0,4.52,'1/F   ↖      UG12   UG13   ↑','課室    Classrooms',1,.504,['UG06    ↖     出口   ↑','Lecture Theatre    ·    Exit'])
  const upstairs=rotated(site,wingPoint,50.81,8.639)
  way(site,upstairs,0,first+3.032,0,4.38,'105    106    107    ↑','課室    Classrooms',1,.518,['102   ↑      出口   →','MPH     ·     Exit via UG'])
  sideStrip(r,'wall',86.127,12.465,-.45,20.589,4.941,0x827468)
  sideStrip(r,'wall',86.127,17.663,2.078,11.689,4.919,0xb6ac95)
  r.box('wall',68.332,12.437,19.36,35.39,4.672,.271,0x97765d)
  ceiling(r,43.697,85.992,6.95,11.555,first+4.644)
  deck(r,.11,86.132,0,20.68,20.319,'wall',0x696a65)
  for(const z of [0,20.73]){
    for(let j=0;j<(z===0?5:11);j++)r.box('fixture',4.03+j*8.12,15.114,z,8.089,.47,.116,0x826648,'FB')
  }
}
function pier(site,r,x,y,v){
  r.box('structure',x,y+2.342,v,.827,4.683,.827,0xbdb9af)
  r.box('steel',x,y+.135,v,.883,.272,.874,0x969390)
  for(const d of [-1,1])for(let j=0;j<4;j++){
    r.post('fixture',x+d*.214,y+2.957+j*.187,v-.416,.025,.03,0x565754,6)
  }
}
function planter(site,r,x,y,v,size=1){
  r.post('case',x,y+.243*size,v,.173*size,.485*size,0x342b26,12,.235*size)
  r.post('fixture',x,y+.502*size,v,.244*size,.057*size,0x4b3930,16)
  const g=site.zone.layer('foliage')
  for(let j=0;j<24;j++){
    const a=j*2.399,d=Math.sin(a),b=Math.cos(a),h=(.276+.074*(j%5))*size
    const point=(r0,w,t)=>r.at(x+(d*r0-b*w)*size,y+.51*size+t*h,v+(b*r0+d*w)*size)
    const l=.254+.064*(j%3)
    const color=[0x729440,0x4c732e,0x355c29,0x8ca04c,0x6b7e39][j%5]
    g.face(point(.017,0,0),point(.151,.078,.735),point(l,0,.53),point(.145,-.046,.671),color)
    g.face(point(.013,0,0),point(.096,.042,.69),point(.173,0,1),point(.075,-.041,.65),color)
  }
}
function lifts(site,r,y,v,face,n){
  const lobby=v-1.552
  r.box('wall',17.84,y+2.291,v,11.498,4.63,3.06,0xb1461c)
  for(let j=0;j<24;j++){
    const color=j===3?0xffb52e:j===4?0xd37215:j===5?0xffce72:j===6?0xf1a827:j%3===0?0xae5319:0x98400f
    r.box('lacquer',17.842,y+.091+j*.184,lobby,11.504,.181,.065,color)
  }
  for(let i=0;i<n;i++){
    const x=17.84+(i-(n-1)/2)*(n===4?2.856:3.363)
    r.box('case',x,y+1.381,lobby+face*.104,2.178,2.762,.193,0x363d41)
    for(const side of [-1,1]){
      r.box('steel',x+side*.461,y+1.191,lobby+face*.204,.91,2.351,.073,0x858b8c)
      r.box('steel',x+side*1.01,y+1.253,lobby+face*.214,.129,2.491,.108,0x878a88)
      r.box('fixture',x+side*.939,y+.012,lobby+face*.241,.086,.023,.096,0x515354)
    }
    r.box('case',x+1.174,y+1.242,lobby+face*.089,.185,.567,.133,0x575c58)
    for(const h of [1.158,1.315])r.box('glow',x+1.174,y+h,lobby+face*.16,.104,.111,.022,0xffce64)
    site.panel(r,x,y+2.557,lobby+face*.205,1.789,.319,(y===ug?'UG':'1')+'   ▲     '+(n===4?i+1:5+i),'',face,'#151714','#ff7951')
    site.panel(r,x,y+2.968,lobby+face*.043,1.777,.226,i<2?'UG   1–4   8–10':'UG   1–4   11–17','',face,'#503226','#e7d7c0')
    if(n===4&&i<n-1)planter(site,r,x+1.438,y,lobby-.461,.89)
    for(const d of [-1,1])r.box('fixture',x+d*.763,y+.023,lobby-.275,.019,.045,.148,dark)
  }
  if(n===4){
    for(let j=0;j<21;j++)r.box('lacquer',17.842,y+.11+j*.211,v+1.551,11.485,.207,.053,j===4||j===5?0xe6c155:0xc79330)
    site.panel(r,17.842,y+1.963,v+1.594,3.853,.586,y===ug?'UG    海濱中心':'1/F    海濱中心','Bayfront Centre',1,'#c79330','#482923')
    r.box('case',19.261,y+1.978,lobby-.141,.801,.618,.234,0x232830)
    site.panel(r,19.261,y+1.974,lobby-.264,.749,.564,'Bayfront','HHB',-1,'#ad1934')
  }
  for(const dir of [-1,1]){
    const end=rotated(site,towerPoint,17.84+dir*5.787,v,-dir)
    for(let j=0;j<19;j++)end.box('lacquer',0,y+.123+j*.243,.025,3.061,.239,.074,[3,4,6].includes(j)?0xf9bc37:j===5?0xffc666:0xb4571f,'FLR')
    site.panel(end,0,y+2.392,.066,1.509,1.075,y===ug?'UG':'1','',1,'#b4571f','#fff8f0')
  }
}
function study(site,r,y,x,z,count=3){
  for(let j=0;j<count;j++){
    const u=x+j*2.41
    r.post('case',u,y+.058,z,.338,.097,0x6f6e64,14)
    r.post('case',u,y+.502,z,.055,.979,0x716f67,10)
    r.post('desk',u,y+1.012,z,.524,.058,0xd1b889,20)
    for(const d of [-1,1]){
      r.post('chair',u+d*.785,y+.709,z,.228,.065,0xc57a38,14)
      for(const s of [-1,1])for(const t of [-1,1])r.box('steel',u+d*.785+.131*t,y+.35,z+s*.127,.036,.71,.036,dark)
      r.box('chair',u+d*.993,y+.87,z,.063,.347,.408,0x906040)
    }
  }
}
function towerBase(site,r){
  site.group('Learning commons')
  r.box('structure',17.866,5.938,17.691,35.69,7.646,35.5,0x535253)
  foyerFloor(r,0,35.67,0,35.68,ug-.014)
  foyerFloor(r,0,30.391,0,35.68,first-.014)
  foyerFloor(r,30.391,35.67,0,12.138,first-.014)
  foyerFloor(r,30.391,35.67,23.555,35.68,first-.014)
  for(const y of [ug,first]){
    const high=y===first
    const trim=high?0xb15d2d:0xb85029
    const outer=rotated(site,towerPoint,35.61,0)
    screenWall(outer,.04,35.646,0,y,y+5.11,1.765)
    screenWall(r,27.125,35.64,.03,y,y+5.11,1.843)
    screenWall(r,23.59,35.64,35.64,y,y+5.1)
    r.box('wall',11.87,y+2.422,35.559,23.86,4.902,.335,trim)
    sideStrip(r,'wall',0,y+2.342,32.81,35.611,4.74,ivory)
    if(!high)sideStrip(r,'wall',.317,y+2.392,30.433,35.676,4.83,trim)
    const t=high?15.206:17.532
    solid(r,'wall',t,27.151,y+2.442,.041,.291,4.918,0xae521f)
    for(const [u,z] of [[9.14,8.938],[26.15,.416],[26.15,8.951],[26.15,17.516],[26.15,26.081],[26.15,35.05],[35.298,8.891],[35.298,26.021]])pier(site,r,u,y,z)
    lifts(site,r,y,13.351,-1,4)
    lifts(site,r,y,19.691,-1,3)
    r.box('wall',17.842,y+2.301,28.423,11.518,4.703,14.374,0xc05c2b)
    const core=rotated(site,towerPoint,23.642,0)
    for(const z of [24.514,31.629])lobbyDoors(site,core,z,y,-.103,'↑    樓梯','Stairs')
    posters(site,core,28.251,y,-.049,3.71,-1)
    const back=rotated(site,towerPoint,11.982,0)
    posters(site,back,25.438,y,.068,4.289,1)
    for(const j of [0,1,2]){
      const z=2.461+j*1.876
      outer.box('case',z,y+.486,.68,1.761,.196,.654,0x955735)
      for(const k of [-1,1])outer.box('case',z+k*.68,y+.219,.684,.107,.443,.621,dark)
    }
    ceiling(r,9.514,30.275,.306,11.644,y+4.348)
    ceiling(r,23.729,30.275,11.644,35.492,y+4.348)
    ceiling(r,12.072,23.611,15.046,18.081,y+4.112)
    ceiling(r,.186,11.974,.263,13.031,y+4.635)
    ceiling(r,9.409,12.027,13.031,35.406,y+4.32)
    if(high){
      for(const [m,n] of [[20.85,22.72],[34.56,35.48]])ceiling(r,.206,9.601,m,n,y+4.316)
      way(site,r,10.79,y+3.179,11.418,2.364,'109    110    ↑','課室    Classrooms',-1,.422,['出口    ↗','Exit   ·   UG'])
      for(const u of [3.4,4.722])kiosk(r,u,y,12.693)
      way(site,r,4.125,y+3.179,10.876,3.496,'列印服務','Printing',-1,.492,['105    106    107','課室    Classrooms'])
    }else{
      sideStrip(r,'wall',-3.874,y+2.319,2.718,32.271,4.719,0xc36433)
      r.box('wall',2.19,y+2.277,30.721,12.14,4.598,.19,0xc87938)
      for(const z of [14.82,19.781,27.43])study(site,r,y,-2.186,z,1)
      const frame=rotated(site,towerPoint,-3.761,0,-1)
      posters(site,frame,-17.628,y,.021,4.317)
      posters(site,frame,-25.633,y,.021,4.317)
      ceiling(r,-3.772,.403,12.981,30.601,y+4.31)
      ceiling(r,.125,9.371,30.731,35.45,y+4.33)
      for(const x of [4.816,6.039,7.262])kiosk(r,x,y,34.118)
      study(site,r,y,3.159,11.682,2)
    }
    planter(site,r,27.269,y,2.581,1.34)
    planter(site,r,22.598,y,.871,1.19)
    planter(site,r,26.254,y,29.48,1.5)
    planter(site,r,9.33,y,11.226,1.1)
    const arrow=rotated(site,towerPoint,19.665,6.612)
    way(site,arrow,.09,y+3.152,0,4.731,high?'UG   ↑    出口':'1/F   ↑    105 – 110','樓梯   ·   Stairs',1,.527,[high?'105   106   107   ↑':'出口   →     UG12   UG13   ↑',high?'課室   Classrooms':'Exit   ·   Classrooms'])
    way(site,r,14.84,y+3.03,3.397,4.214,high?'←  UG     105 – 110  →':'←  1/F     UG12   UG13  →','課室    Classrooms',-1,.527,['出口   ↑',high?'102    ·    MPH':'UG06   ·   Hung Hom Station'])
    way(site,r,28.69,y+3.117,11.32,3.767,high?'1/F    ↑':'↑    升降機','Lifts',-1,.47,[high?'←   105 – 110':'←   出口','Exit    ·    Classrooms'])
    const entry=rotated(site,towerPoint,30.056,8.67)
    way(site,entry,0,y+3.068,0,3.78,'樓梯    ↗',high?'Stairs    ·    UG':'1/F    ·    Classrooms',1,.495,[high?'105    106    107   ↑':'出口   ↑',high?'Classrooms':'Exit'])
    if(high){
      const right=rotated(site,towerPoint,30.401,26.752)
      way(site,right,0,y+3.104,0,3.586,'UG    ↖','出口    Exit',1,.536,['105   106   107    →','課室    Classrooms'])
      const turn=rotated(site,towerPoint,9.312,6.04)
      way(site,turn,0,y+3.148,0,3.952,'UG    ↑','樓梯    Stairs',1,.521,['105   106   107   ↑','課室    Classrooms'])
    }else{
      way(site,r,10.784,y+3.158,11.449,2.353,'UG12    UG13    ↑','課室    Classrooms',-1,.433,['出口    ↗','Exit'])
    }
  }
  deck(r,0,35.7,0,35.7,20.451,'wall',0x7e7767)
}
export function bayCampus(scene,campus,maps={}){
  const site=bayBuilder(scene,campus,maps)
  const wing=site.row(wingPoint,88.5),tower=site.row(towerPoint,35.7)
  podium(site,wing)
  towerBase(site,tower)
  streetApproach(site,wing)
  stairwell(site,tower)
  mainDoor(site,wing)
  display(site,wing)
  roomEnvelopes(site)
  bayExterior(site,wing,tower)
  site.finish()
}
