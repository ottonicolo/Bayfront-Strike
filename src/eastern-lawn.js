import * as T from 'three'
import {location3} from './fabric.js'

const floor=4.952
const bone=0xc6bdb0,aluminium=0x828982,dark=0x3f4544
const {PI,sin,cos}=Math

function bed(d,key,y,loop,color,scale){
  const points=loop.map(([x,z])=>new T.Vector2(x,z))
  const b=d.layer(key),start=b.p.length/3
  const tone=new T.Color(color)
  for(const [x,z] of loop){
    const p=location3(x,y,z)
    b.p.push(p.x,p.y,p.z)
    b.n.push(0,1,0)
    b.uv.push(x/scale,z/scale)
    b.colors.push(tone.r,tone.g,tone.b)
  }
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(points,[]))b.i.push(start+i,start+k,start+j)
}

function lawn(d,maps){
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:maps.stone,roughness:.86})
  mat.customProgramCacheKey=()=> 'lower-lawn-stone'
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 cell=vMapUv*vec2(2.,2.5);
      float band=mod(floor(cell.y),9.);
      cell.x+=mod(floor(cell.y),2.)*.5;
      vec2 limit=max(fwidth(cell)*.57,vec2(.0001));
      vec2 seam=1.-smoothstep(.005-limit,.005+limit,.5-abs(fract(cell)-.5));
      float line=max(seam.x,seam.y)*(1.-smoothstep(.29,.7,max(limit.x,limit.y)));
      diffuseColor.rgb*=1.14-.68*line-.117*step(7.95,band);
    `)
  }
  d.palette.limestone=mat
  d.palette.turf=new T.MeshStandardMaterial({vertexColors:true,map:maps.lawn,roughness:1})
  d.palette.turf.customProgramCacheKey=()=> 'terrace-grass'
  d.palette.turf.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 broad=texture2D(map,vMapUv*.143).rgb;
      vec3 tight=texture2D(map,mat2(.79,-.61,.61,.79)*vMapUv*1.7).rgb;
      diffuseColor.rgb*=vec3(.58,.61,.49)+tight*.69+broad*.92;
    `)
  }
  bed(d,'limestone/solid',floor,[
    [17.839,-28.03],[20.77,-28.03],[20.77,-19.879],[37.32,-19.879],[37.32,-27.921],[74.8,-28.44],
    [74.8,-18.68],[57.89,-18.68],[57.88,-4.82],[59.8,-4.82],[59.8,-1.14],[56.35,-1.08],[56.35,3.56],
    [49.94,3.461],[43.17,10.21],[43.19,16.66],[38.37,16.67],[38.37,16.4],[21.74,16.49],
    [21.768,1.47],[21.05,-2.93],[19.61,-7.65],[18.75,-9.39],[15.96,-12.58],[15.96,-12.896],[17.839,-12.896]
  ],0xe3d2ba,1.083)
  const fields=[
    [[25.03,-16.29],[37.77,-16.29],[41.48,-22.54],[48.14,-22.54],[48.94,-2.18],[39.98,6.754],[39.98,11.59],[25.03,11.59]],
    [[49.434,-22.54],[55.02,-22.54],[55.02,-2.18],[50.18,-2.18]]
  ]
  for(const loop of fields){
    bed(d,'turf',4.974,loop,0xf3daa3,2.071)
    for(let i=0;i<loop.length;i++){
      const a=d.axis(...loop[i],...loop[(i+1)%loop.length])
      a.box('stone',a.length/2,4.947,-.061,a.length+.041,.064,.127,0xa19889,'TFRB')
    }
  }
  const b=d.axis(0,0,1,0)
  for(const [x,z] of [[24.61,-7.005],[24.61,5.75],[50.6,-5.814],[47.97,-14.532],[40.58,9.49],[36.08,12.006]]){
    b.box('frame',x,4.958,z,.454,.029,.388,dark,'T')
    for(let i=-4;i<5;i++)b.box('frame',x+i*.048,4.981,z,.028,.024,.377,aluminium,'TLR')
  }
}

function shade(b,x,y,z,r){
  b.post('frame/solid',x,y+1.341,z,.032,2.671,dark,10)
  b.post('frame',x,y+.088,z,.273,.14,0x4d5351,12,.203)
  b.post('frame',x,y+.96,z,.056,.128,0xa7a69f,10)
  b.post('frame',x,y+2.747,z,.047,.105,aluminium,10)
  const top=b.zone.layer('frame')
  for(let j=0;j<8;j++){
    const a=j*PI/4
    const p=(rad,h,s)=>b.at(x+sin(a)*rad+cos(a)*s,y+h,z+cos(a)*rad-sin(a)*s)
    const c=(u,v)=>b.at(x+sin(a+PI/4)*u,y+v,z+cos(a+PI/4)*u)
    top.face(p(r,2.147,0),c(r,2.147),c(.043,2.718),p(.043,2.718,0),j%2?0x185d4c:0x205c54)
    top.face(c(r,2.14),p(r,2.14,0),p(.043,2.708,0),c(.043,2.708),0x244b48)
    top.face(p(r,2.052,0),c(r,2.052),c(r,2.148),p(r,2.148,0),0x244e49)
    top.face(c(r,2.052),p(r,2.052,0),p(r,2.148,0),c(r,2.148),0x254741)
    top.face(p(.042,2.719,-.014),p(.042,2.719,.014),p(r,2.154,.014),p(r,2.154,-.014),0x43726c)
    top.face(p(.04,2.667,-.016),p(.04,2.667,.016),p(r,2.106,.016),p(r,2.106,-.016),aluminium)
    top.face(p(.04,2.667,.016),p(.04,2.712,.016),p(r,2.149,.016),p(r,2.106,.016),dark)
    top.face(p(r,2.106,-.016),p(r,2.149,-.016),p(.04,2.712,-.016),p(.04,2.667,-.016),dark)
  }
  b.post('stone/solid',x,y+.752,z,.482,.076,0xe5ddc4,16)
  for(const u of [-.784,.784]){
    b.post('frame/solid',x,y+.226,z+u,.064,.431,dark,8)
    b.post('stone',x,y+.438,z+u,.223,.061,bone,12)
  }
}

function terrace(d,doors){
  const west=d.axis(18.066,15.537,18.001,.364)
  doors(west,8.49,11.458,14,.107)
  west.box('frame',west.length/2,11.856,.078,west.length,.326,.29,0x786659,'FLRTD')
  const wall=d.axis(21.824,16.275,21.918,2.22)
  wall.box('stone',7,6.275,.079,14.137,2.697,.186,0xe8decc,'FRLT')
  wall.box('frame',7,7.647,.106,14.137,.088,.173,aluminium)
  for(let i=1;i<13;i++)wall.box('frame',i*1.09,6.304,.178,.014,2.592,.018,0x8e8c7f,'F')
  const ridge=[[21.58,16.33],[21.664,2.2],[21.55,.08],[21.03,-2.715],[19.955,-6.489],[18.71,-9.323],[16.03,-12.24]]
  for(let i=1;i<ridge.length;i++){
    const b=d.axis(...ridge[i-1],...ridge[i])
    b.box('stone',b.length/2,9.514,0,b.length+.09,.073,.536,bone)
  }
  const b=d.axis(0,0,1,0)
  for(const [x,z] of [[20.09,2.398],[20.09,5.261],[20.09,10.676],[18.61,-4.359]])shade(b,x,8.493,z,1.25)
  const end=d.axis(38.115,16.272,22.285,16.374)
  doors(end,floor,8.102,14,.116)
  doors(end,8.594,11.29,14,.132)
  const center=end.length/2
  end.box('stone',center,8.45,1.18,end.length+.427,.237,2.43,bone)
  end.box('frame',center,8.478,2.41,end.length+.469,.338,.143,dark)
  end.box('frame',center,8.623,2.505,end.length+.483,.057,.078,aluminium)
  for(let i=0;i<6;i++){
    const x=.121+i*(end.length-.242)/5
    end.post('pier/solid',x,6.626,2.09,.155,3.423,0xc2bfad,12)
    end.post('frame',x,5.112,2.09,.169,.325,0x635750,12)
    if(i<5){
      end.box('frame',x+1.559,8.278,1.197,.992,.122,.218,dark)
      end.box('lamps',x+1.559,8.203,1.197,.948,.03,.174,0xffedcc,'DFLRB')
    }
  }
  end.box('frame',center,8.253,2.554,4.714,.764,.208,0x274f4c)
  if(typeof document!=='undefined')end.title('Lawn Cafe',center,8.253,2.663,3.422,.433,'#f9e9ce')
}

function ivy(d,maps){
  d.palette.shrubs??=new T.MeshLambertMaterial({map:maps.banyan,vertexColors:true,side:T.DoubleSide,alphaTest:.43})
  const bed=d.layer('shrubs')
  let seed=241
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function bank(x,z,u,v,y){
    const b=d.axis(x,z,u,v)
    b.box('brick',b.length/2,y-.33,.211,b.length,.667,.511,0xeee6dc)
    b.box('stone',b.length/2,y+.036,.216,b.length+.083,.111,.54,0xc7bdac)
    b.box('turf',b.length/2,y+.084,.22,b.length-.09,.057,.391,0xa09667,'T')
    for(let a=.16;a<b.length;a+=.146){
      const limit=.121+random()*.212+.155*sin(1.859*a)
      for(let k=.13;k>=-limit;k-=.259){
        const h=.239+random()*.257
        const t=.54+random()*1.992
        const p=(i,j)=>b.at(a+i*h*sin(t),y+k+j*h*.77,.494+i*h*.572*cos(t)-j*.147)
        bed.face(p(-1,-1),p(1,-1),p(1,1),p(-1,1),[0xaabe7f,0x9bb789,0xbad382,0xdace8b][Math.floor(random()*4)],[0,0,1,0,1,1,0,1])
      }
    }
  }
  bank(42.66,16.544,38.841,16.565,5.476)
  bank(56.24,-.743,56.249,3.048,5.461)
  bank(21.914,1.945,21.711,-.454,5.449)
}

function benches(d,maps){
  d.palette.wood=new T.MeshStandardMaterial({map:maps.wood,vertexColors:true,roughness:.74})
  for(const span of [[27.764,2.593,27.764,.343],[27.819,-6.939,27.819,-9.189],[31.496,-12.943,33.746,-12.943],[51.73,-7.373,51.73,-5.123],[51.73,-14.336,51.73,-12.086]]){
    const b=d.axis(...span)
    for(const i of [.233,2.017]){
      b.box('stone/solid',i,5.162,0,.153,.46,.437,0xc4bda8)
      b.box('frame',i,5.344,0,.204,.092,.566,dark)
    }
    for(let j=-2;j<=2;j++)b.box('wood',1.125,5.417,j*.112,2.25,.058,.103,0xf1ceb1)
  }
}

function frontage(d,doors){
  const east=d.axis(57.776,-18.539,57.749,-4.982)
  doors(east,floor,8.133,12,.122)
  ribbon(east,8.62,12.714,12)
  const north=d.axis(21.106,-19.781,37.033,-19.778)
  doors(north,floor,8.157,14)
  ribbon(north,8.911,11.917,14)
  const inner=d.axis(37.445,-20.237,37.427,-27.371)
  ribbon(inner,5.747,8.161,6)
  const back=d.axis(37.931,-27.772,73.856,-28.257)
  doors(back,4.929,8.147,32,.154)
  ribbon(back,9.164,11.674,32)
  for(const bay of [east,north,back]){
    const w=bay.length
    bay.box('stone',w/2,8.419,.57,w+.181,.217,1.296,bone)
    bay.box('frame',w/2,8.477,1.227,w+.191,.215,.086,aluminium,'FRLTD')
    const count=Math.floor(w/4)
    for(let i=0;i<count;i++)bay.box('lamps',(i+.5)*w/count,8.299,.881,.744,.028,.119,0xf7f2db,'DFRLB')
  }
  const p=d.axis(66.028,4.096,66.191,11.35)
  doors(p,8.806,11.874,8,.148)
  ribbon(d.axis(66.196,11.57,66.353,18.717),9.629,11.916,7)
  p.box('stone',7.315,12.163,.531,14.842,.162,1.257,0xdad0bd)
  p.box('frame',7.315,12.188,1.17,14.876,.182,.092,aluminium)
  doors(d.axis(74.659,-27.832,74.677,-19.113),floor,7.838,8,.114)
  ribbon(d.axis(74.214,-18.744,58.194,-18.771),5.737,7.891,14)
  ribbon(d.axis(20.584,-27.755,20.571,-20.327),5.671,7.773,7)
  for(const [x,z] of [[60.649,-23.359],[64.756,-23.359]]){
    const b=d.axis(x-.047,z+4.625,x-.043,z-4.625)
    b.box('frame',4.625,8.041,.039,9.25,.179,.147,aluminium)
    for(const u of [.25,4.639,9]){
      b.post('frame/solid',u,6.516,.053,.104,3.184,dark,12)
      b.post('frame',u,5.102,.053,.139,.309,aluminium,12)
    }
  }
}

function ribbon(b,low,high,n){
  const w=b.length,step=w/n,h=high-low,y=low+h/2
  b.box('frame',w/2,y,.069,w,h,.164,dark,'FRL')
  for(let i=0;i<n;i++){
    const x=(i+.5)*step
    b.glass(x,y,.184,step-.033,h-.074,i%3?0x83a5a5:0x8baaaa,i/5,(i+1)/5)
    b.box('frame',x-step/2,y,.217,.066,h,.135,aluminium,'FRL')
  }
  b.box('frame',w,y,.217,.066,h,.135,aluminium,'FRL')
  for(const v of [low+.023,high-.753,high-.023])b.box('frame',w/2,v,.228,w+.075,.073,.131,aluminium,'FTD')
}

export function easternLawn(d,maps,doors){
  lawn(d,maps)
  terrace(d,doors)
  frontage(d,doors)
  ivy(d,maps)
  benches(d,maps)
}
