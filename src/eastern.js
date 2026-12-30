import * as T from 'three'
import {District,location3} from './fabric.js'
import {ribbon} from './wings.js'
import {easternLawn} from './eastern-lawn.js'

const {PI,cos,sin,round}=Math
const bronze=0x403731,silver=0xbbbbb1,gun=0x525957,pale=0xeae1cd
const light=[0x859d9d,0xa1b3b0,0x9a9d95,0x9babaa,0x92a6ac]
const at=(p,y)=>location3(p[0],y,p[1])

export function eastern(scene,campus,maps){
  const ids=new Set()
  campus.traverse(o=>{
    if(o.isMesh)ids.add((o.material.name||o.material.userData.detail||'').slice(0,11))
  })
  const hasR=ids.has('B3659818376'),hasS=ids.has('B3662718393'),hasP=ids.has('B3663518314')
  if(!hasR&&!hasS&&!hasP)return ()=>{}
  const d=new District('Eastern wings',maps,[53,19,-18],[69,52,108])
  const bay=(...q)=>d.axis(...q)
  function sign(s,text,y,width,h=.93,off=.24,x=s.length/2){
    if(typeof document!=='undefined')s.title(text,x,y,off,width,h,'#ece5d5')
  }
  function band(s,h,height=1.78,depth=.126,shade=true){
    ribbon(s,0,s.length,h,{opening:height,depth,module:1.021,index:round(h*5),style:'silver'})
    if(!shade)return
    const y=h+height*.5+.15,count=round(s.length/1.032),pitch=s.length/count
    const mid=s.length/2
    s.box('frame',mid,y,depth+.411,s.length,.118,1.02,gun,'FTDRL')
    s.box('frame',mid,y+.087,depth+.94,s.length,.169,.092,0xacafa9,'FTD')
    s.box('frame',mid,y+.234,depth+.51,s.length,.044,.076,silver,'FTD')
    for(let i=0;i<=count;i++){
      s.box('frame',i*pitch,y+.157,depth+.414,.049,.084,1.01,silver,'FTLR')
    }
  }
  function doors(s,base,ceiling,n=round(s.length/1.11),depth=.091){
    const w=s.length/n,half=s.length/2
    const height=ceiling-base
    s.box('frame/solid',half,base+height/2,depth-.042,s.length,height,.084,bronze,'FRL')
    for(let i=0;i<n;i++){
      const x=(i+.5)*w
      const handle=Math.abs(i-Math.floor(n/2)+.5)<.53
      s.glass(x,base+height/2,depth+.025,w-.048,height-.051,light[i%5],i/4,(i+1)/4,.08,.96,true)
      s.box('frame/solid',i*w,base+height/2,depth+.067,.064,height,.107,gun,'FLR')
      s.box('frame/solid',x,base+1.206,depth+.055,w-.085,.035,.016,pale,'F')
      if(handle){
        const pos=i<Math.floor(n/2)?x+w/2-.118:x-w/2+.118
        s.box('frame/solid',x,base+.128,depth+.058,w-.039,.249,.057,0x858681,'FTD')
        s.post('frame/solid',pos,base+1.097,depth+.193,.021,.826,0xd1cfbb,10)
        for(const y of [.733,1.464])s.box('frame/solid',pos,base+y,depth+.11,.041,.035,.19,silver)
        d.stats.doors++
      }
    }
    s.box('frame/solid',s.length,base+height/2,depth+.067,.064,height,.107,gun,'FLR')
    for(const y of [base+.045,base+2.374,ceiling-.054])s.box('frame/solid',half,y,depth+.087,s.length,.095,.122,gun,'FTD')
    s.box('stone',half,ceiling+.114,depth+.076,s.length,.219,.405,0xbfb8a7,'FTDLR')
  }
  function channel(s,x,low,high,w=.582,depth=.121){
    const h=high-low,y=low+h/2
    s.box('frame',x,y,depth-.03,w,h,.105,0x231d1b,'FLR')
    const n=round(h/3.62)
    for(let k=0;k<n;k++){
      const mid=low+(k+.5)*h/n
      s.glass(x,mid,depth+.041,w-.099,h/n-.434,light[(k+round(x))%5],0,.5)
      s.box('frame',x,mid+h/n*.5-.07,depth+.067,w-.013,.382,.075,0x89857e,'FTD')
    }
    for(const a of [-1,1])s.box('brick',x+a*(w/2+.048),y,depth+.052,.106,h,.294,0xe9dad2,'FRL')
  }
  function level(s,y,distance=.37,color=gun){
    s.box('frame',s.length/2,y,.043,s.length,.165,distance,color,'FTDRL')
    s.box('frame',s.length/2,y+.093,distance/2+.04,s.length,.047,.041,silver,'FTD')
  }
  function crown(center,h,r){
    const face=d.layer('frame')
    const point=(j,t,y)=>location3(center[0]+t*sin(j*PI/24),y,center[1]+t*cos(j*PI/24))
    for(let i=0;i<48;i++){
      face.face(point(i,r,h),point(i+1,r,h),point(i+1,r,h+.132),point(i,r,h+.132),silver)
      face.face(point(i,r,h+.132),point(i+1,r,h+.132),point(i+1,r-.118,h+.135),point(i,r-.118,h+.135),0x979e99)
      face.face(point(i,r-.118,h+.132),point(i+1,r-.118,h+.132),point(i+1,.021,h+.44),point(i,.021,h+.44),i%6?0x799897:0x849e9e)
    }
    for(let i=0;i<12;i++){
      const j=i*4
      face.face(point(j-.067,r-.117,h+.142),point(j+.067,r-.117,h+.142),point(j+.528,.14,h+.454),point(j-.528,.14,h+.454),silver)
    }
  }
  if(hasR){
    const a=bay(19.39,-52.57,19.51,-22.65)
    const b=bay(39.995,-18.75,39.874,-50.46)
    const c=bay(29.85,-18.683,39.95,-18.727)
    const levels=[26.29,30.12,33.93,37.74,41.55,45.37,49.17]
    for(const s of [a,b,c]){
      for(const h of levels)band(s,h,1.91)
      level(s,24.02,.31)
      level(s,50.69,.41,0x91877b)
    }
    band(a,23.818,1.278,.136,false)
    const west=bay(20.49,-52.52,20.61,-23.17)
    const east=bay(38.948,-19.86,38.836,-51.42)
    band(west,54.572,2.55,.119,false)
    band(bay(31.013,-24.31,30.995,-37.95),54.49,2.51,.127,false)
    sign(west,'陳 鮑 雪 瑩 樓   SHIRLEY CHAN BUILDING',51.245,19.76,1.08,.314)
    sign(east,'陳 鮑 雪 瑩 樓   SHIRLEY CHAN BUILDING',51.217,19.63,1.05,.322)
    doors(bay(20.49,-52.52,20.598,-26.54),13.623,17.564,23)
    const entrance=bay(25.364,-52.801,21.031,-52.755)
    doors(entrance,13.318,16.866,4)
    entrance.box('frame',2.166,17.389,.095,4.359,.75,.204,0x484946,'FRLD')
    for(let i=0;i<8;i++)entrance.box('frame',2.166,17.081+i*.089,.22,4.345,.031,.089,0x9fa299,'FTD')
    for(const x of [0,4.333])entrance.box('stone',x,15.536,.132,.163,4.433,.34,0xc0b7a7,'FRL')
    entrance.box('stone',2.166,13.286,.281,4.33,.09,.572,0xbfb8a7,'FRLT')
    const reveal=bay(25.651,-55.751,25.687,-53.278)
    reveal.box('frame',1.26,15.051,.044,.905,1.106,.126,0x59534e)
    reveal.box('frame',1.26,15.051,.117,.855,1.06,.042,0x852733)
    sign(reveal,'R',15.051,.59,.576,.143,1.26)
    for(const off of [1.54,4.422,7.296]){
      entrance.box('frame',2.74,17.711,off,1.051,.109,.197,0x65635f)
      entrance.box('lamps',2.74,17.644,off,.975,.026,.133,0xfff6d7,'DFLRB')
    }
    doors(bay(37.443,-20.09,37.383,-44.85),13.631,17.522,23)
    doors(bay(29.79,-19.77,37.388,-19.79),13.623,17.55,6)
    for(const s of [west,bay(37.44,-19.97,37.4,-45.04)])level(s,17.797,.753,0x998f85)
    for(const z of [-24.14,-32.38,-40.64,-48.81])west.post('pier/solid',z+52.52,18.316,.362,.37,9.42,0xc5bfb4,16)
    crown([25.731,-29.29],56.592,2.774)
    const deck=d.layer('stone')
    deck.face(at([32.76,-24.21],51.96),at([37.35,-23.29],51.96),at([36.85,-38.79],51.96),at([32.68,-36.23],51.96),0x94a4a6)
  }
  if(hasS){
    const back=bay(72.67,-71.086,37.63,-70.943)
    for(const h of [24.215,28.24,32.26,36.29])band(back,h,1.82)
    const front=bay(40.16,-50.501,72.24,-50.584)
    for(const h of [25.951,29.226,32.37,35.47,38.37]){
      const z=Math.max(-50.475,-42.264-h*.2215)
      const s=bay(40.175,z,72.283,z-.189)
      band(s,h,1.425,.285)
    }
    level(front,39.42,.61)
    level(back,39.318,.51)
    sign(bay(40.17,-51.203,72.324,-51.266),'蔡 繼 有 樓   CHOI KAI YAU BUILDING',40.435,17.08,1.017,.372)
    sign(bay(72.63,-70.024,37.64,-69.879),'蔡 繼 有 樓   CHOI KAI YAU BUILDING',39.987,17.25,1.106,.353)
    const lower=bay(39.17,-45.469,65.22,-45.575)
    const rear=bay(72.41,-67.512,39.05,-67.399)
    doors(lower,14.275,17.376,24,.189)
    doors(bay(65.28,-45.606,74.45,-45.92),14.262,17.34,8,.282)
    doors(rear,12.142,16.58,30)
    for(const u of [2.08,10.77,19.69,28.66])rear.post('pier/solid',u,15.968,.439,.371,7.68,0xb0aaa3,16)
    const balconies=bay(39.9,-46.185,74.23,-46.464)
    band(balconies,19.54,2.15,.078,false)
    level(balconies,18.18,.874)
    const trellis=bay(40.274,-47.544,72.042,-47.702)
    trellis.box('brick',trellis.length/2,21.318,.57,trellis.length,.71,1.37,0xeeddd5)
    trellis.box('stone',trellis.length/2,21.693,.58,trellis.length+.071,.093,1.46,0xbdb4a1)
    trellis.box('frame',trellis.length/2,21.791,.511,trellis.length-.111,.107,1.209,0x464839)
    const leaves=new T.MeshLambertMaterial({map:maps.banyan||null,vertexColors:true,side:T.DoubleSide,alphaTest:.43})
    d.palette.shrubs=leaves
    const bush=d.layer('shrubs')
    let seed=35
    const next=()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
    for(let i=0;i<356;i++){
      const x=.56+next()*(trellis.length-1.12)
      const y=21.67+next()*.21
      const depth=.11+next()*.96
      const a=next()*PI
      const h=.46+next()*.591
      const point=(k,u)=>trellis.at(x+k*.556*cos(a),y+u*h,depth+k*.43*sin(a))
      bush.face(point(-1,0),point(1,0),point(1,1),point(-1,1),i%4?0xacc794:0xbec692,[0,0,1,0,1,1,0,1])
    }
    for(let i=0;i<10;i++){
      const x=.236+i*(trellis.length-.47)/9
      trellis.box('frame',x,20.646,.494,.063,.186,1.47,0x746f64,'FTDLR')
    }
    const penthouse=bay(37.53,-54.151,74.61,-54.118)
    const reverse=bay(74.39,-67.49,38.77,-67.342)
    for(const s of [penthouse,reverse]){
      s.box('frame',s.length/2,43.421,.063,s.length,3.949,.173,0x434746,'FRLTD')
      const n=round(s.length/1.55)
      for(let i=0;i<n;i++)s.box('frame',i*s.length/n,43.4,.189,.036,3.84,.087,0x697072,'FRL')
      level(s,45.46,.542)
    }
    for(const [x,z] of [[58.13,-63.44],[62.66,-63.44],[67.19,-63.44],[71.72,-63.44],[58.13,-59.26],[62.66,-59.26],[67.19,-59.26]]){
      const hvac=bay(x-1.491,z+1.408,x+1.491,z+1.408)
      hvac.box('frame',1.491,43.922,-1.384,2.982,.597,2.77,0x858583)
      hvac.box('frame',1.491,44.26,-1.384,2.722,.107,2.571,0x332e2d)
      for(let i=0;i<9;i++)hvac.box('frame',1.49,44.321,-.174-i*.301,2.704,.039,.046,0x7d736f,'FTD')
    }
  }
  if(hasP){
    easternLawn(d,maps,doors)
    const west=bay(72.447,2.34,72.421,30.089)
    const east=bay(93.354,30.159,93.359,2.313)
    for(const s of [west,east]){
      for(let i=0;i<8;i++)channel(s,(i+1)*s.length/9,15.875,28.624,.593)
      level(s,15.836,.371,0x6c5547)
      level(s,28.78,.283,0x8b7764)
      sign(s,'陳 麗 玲 樓   ANITA CHAN LAI LING BUILDING',26.119,20.707,1.092,.397)
    }
    const end=bay(82.926,40.526,93.284,30.178)
    for(let i=1;i<=4;i++)channel(end,end.length*i/5,15.919,28.576,.479,.119)
    const corner=bay(93.312,2.258,88.313,-2.646)
    if(typeof document!=='undefined')Array.from('陳麗玲樓').forEach((t,i)=>corner.title(t,3.42,26.381-i*1.086,.117,1.066,1.136,'#e4dccb'))
    doors(bay(75.633,2.815,75.164,32.706),12.18,15.568,26)
    doors(bay(88.792,27.65,88.205,3.023),10.712,15.367,22)
    const foyer=bay(75.223,32.92,82.836,40.493)
    doors(foyer,10.739,13.087,10,.059)
    band(foyer,14.406,1.91,.083,false)
    const visor=bay(70.47,32.32,80.35,43.01)
    level(visor,13.204,.158)
    const cornice=bay(70.56,32.42,83.82,46.77)
    level(cornice,16.335,.246)
    const endLip=bay(83.82,46.77,90.05,40.42)
    level(endLip,16.335,.246)
    const gable=bay(69.41,33.496,79.515,43.529)
    level(gable,28.828,.191,0xa05e51)
    const rafter=0xb07767
    const layer=d.layer('frame')
    const eave=(q,r)=>gable.at(q,28.919+2.346*(r>2.55?2-r/2.61:r/2.61),-r)
    for(const [a,b] of [[0,2.61],[2.61,5.22]]){
      const n=12
      for(let i=0;i<n;i++){
        const f=gable.length*i/n,t=gable.length*(i+1)/n
        layer.face(eave(f,a),eave(t,a),eave(t,b),eave(f,b),0x3b4449)
        const up=new T.Vector3(0,.042,0)
        layer.face(eave(f,a).add(up),eave(f+.056,a).add(up),eave(f+.056,b).add(up),eave(f,b).add(up),rafter)
      }
    }
    for(const r of [0,2.61,5.22])gable.box('frame',gable.length/2,r===2.61?31.263:28.925,-r,gable.length+.1,.115,.144,rafter)
    const roof=bay(81.195,27.895,82.716,29.416)
    roof.box('frame',1.073,28.927,-1.062,2.162,.246,2.132,0x8f9994)
    roof.box('stone',1.073,29.064,-1.065,1.958,.048,1.929,0xe9e6d9)
  }
  const probe=d.finish(scene,campus)
  return map=>{if(map)probe.activate(map)}
}
