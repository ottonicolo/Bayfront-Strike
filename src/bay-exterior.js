import * as T from 'three'
import {emblemPath} from './gate.js'

const ivory=0xcca074,concrete=0xb8afa4,metal=0x969799,iron=0x343236,dark=0x282930
const panes=[0x627680,0x46575c,0x546a77,0x617173,0x3c4e56,0x536365]
function edge(site,r,[x,z],[u,v]){
  const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
  return site.row((s,y,t)=>r.at(x+dx*s-dz*t,y,z+dz*s+dx*t).toArray(),length)
}
function strip(r,key,a,b,y,h,z,d,color,mask='F'){
  r.box(key,(a+b)*.5,y,z,b-a,h,d,color,mask)
  if(key==='curtain'||key==='ochre'&&mask.length>1){
    const colors=r.zone.layer(key).colors
    const base=colors.length-12*mask.length
    for(let i=base;i<colors.length;i++){
      if(key==='curtain')colors[i]*=i-base<6?.55:.98
      else if(i>=base+12)colors[i]*=.49
    }
  }
}
function polygon(r,key,path,y,tint){
  const points=path.map(([u,v])=>new T.Vector2(u,v))
  const layer=r.zone.layer(key),start=layer.p.length/3,c=new T.Color(tint)
  for(const [u,v] of path){
    layer.p.push(...r.at(u,y,v).toArray())
    layer.n.push(0,1,0)
    layer.colors.push(c.r,c.g,c.b)
    layer.uv.push(u,v)
  }
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(points,[]))layer.i.push(start+a,start+c,start+b)
}
function medallion(r,x,y){
  const shape=emblemPath(new T.Shape()).getPoints(6)
  const faces=T.ShapeUtils.triangulateShape(shape,[])
  const layer=r.zone.layer('fixture')
  for(let i=0;i<4;i++){
    const p=shape.map(a=>a.clone().rotateAround(new T.Vector2(),i*Math.PI/2).multiplyScalar(5.48))
    for(const [distance,tint] of [[.28,0xe9ddd3],[.355,0x9f1739]]){
      const normal=r.at(0,0,1).sub(r.at(0,0,0))
      const start=layer.p.length/3,c=new T.Color(tint),scale=distance<.3?1.115:1
      for(const v of p){
        layer.p.push(...r.at(x+v.x*scale,y+v.y*scale,distance).toArray())
        layer.n.push(...normal.toArray())
        layer.colors.push(c.r,c.g,c.b)
        layer.uv.push(v.x,v.y)
      }
      for(const [a,b,c] of faces)layer.i.push(start+a,start+b,start+c)
    }
  }
}
function masonry(r,a,b,low,high,rows=4){
  const n=11,step=(b-a)/n,h=(high-low)/rows,w=.426*step
  for(let i=0;i<=n;i++){
    const x=a+i*step,l=i?x-(step-w)*.5:a,u=i<n?x+(step-w)*.5:b
    strip(r,'ochre',l,u,(low+high)/2,high-low,-.128,.32,ivory,'FLR')
    if(i===n)break
    strip(r,'fixture',x-.014,x+.014,(low+high)/2,high-low,.049,.016,0x80614b)
    const left=u,right=u+w
    for(let k=0;k<rows;k++){
      const s=low+k*h,y=s+.192*h,top=s+.812*h
      strip(r,'ochre',left,right,(s+y)/2,y-s,-.128,.32,ivory,'FT')
      strip(r,'ochre',left,right,(s+h+top)/2,s+h-top,-.128,.32,ivory,'FD')
      strip(r,'curtain',left,right,(y+top)*.5,top-y,-.221,.016,[0x524c4b,0x37343a,0x4d4a46,0x323336,0x635d58,0x2a3437][(i*7+k*3+rows)%6])
      for(const t of [.19,.76])strip(r,'fixture',left,right,y+(top-y)*t,.063,-.154,.083,iron,'FD')
      strip(r,'steel',left-.018,right+.018,y+.012,.052,-.072,.28,iron,'FT')
    }
  }
  for(const y of [low,high])strip(r,'steel',a,b,y,.136,-.058,.504,metal,'FTD')
}
function glass(r,a,b,low,high,z=0,spandrel=false){
  const n=Math.max(1,Math.round((b-a)/1.456)),w=(b-a)/n,h=high-low
  for(let j=0;j<n;j++){
    const u=a+j*w
    const tint=spandrel&&j%2?0x77878a:panes[(j*5+Math.floor(h))%6]
    strip(r,spandrel&&j%2?'fixture':'curtain',u,u+w,low+h*.5,h,z-.079,.026,tint)
    if(!(spandrel&&j%2))for(let y=low+1.21;y<high-.32;y+=1.28){
      strip(r,'steel',u,u+w,y,.047,z-.019,.054,spandrel?0x838e8e:iron)
    }
  }
  for(let j=0;j<=n;j++)r.box('steel',a+j*w,low+h*.5,z,.082,h,.165,metal,'FLR')
  for(const y of [low,high])strip(r,'steel',a,b,y,.143,z,.292,metal,'FTD')
}
function bamboo(r,a,b,y,z,height=2.28){
  const n=Math.ceil((b-a)/.425)
  strip(r,'structure',a,b,y+.332,.664,z,.76,0x89867a,'FLRB')
  strip(r,'fixture',a,b,y+.661,.024,z,.74,0x50443c,'T')
  const foliage=r.zone.layer('fixture')
  const colors=[0x778445,0x4c692e,0x7e9945,0x5b7c40,0x3e5734]
  for(let i=0;i<n;i++){
    const x=a+(i+.5)*(b-a)/n,d=z+Math.cos(i*2.6)*.171,h=height*(.84+.15*Math.sin(i*5.27+.9))
    r.box('fixture',x,y+.66+h*.45,d,.035,h*.9,.036,0x717336,'FL')
    for(let k=0;k<15;k++){
      const angle=k*2.377+i*1.833,dx=Math.cos(angle),dz=Math.sin(angle)
      const v=y+.67+h*(.51+.036*k),span=.386+.147*Math.cos(i+k)
      const p=(s,t,q)=>r.at(x+s*dx-t*dz,v+q,d+s*dz+t*dx)
      foliage.face(p(0,0,-.116),p(span*.56,-.059,.083),p(span,0,.097*Math.cos(k*.52)),p(span*.48,.053,.155),colors[(i+k)%5])
    }
  }
}
function recess(r,a,b,low,high,depth,trees=true){
  const w=b-a,h=high-low
  glass(r,a,b,low,high,-depth)
  for(const x of [a,b]){
    if(x<.2||x>35.5)continue
    r.box('curtain',x,low+h/2,-depth/2,.114,h,depth,0x394754,'LR')
    for(let y=low+1.21;y<high-.32;y+=1.28)r.box('steel',x,y,-depth/2,.173,.058,depth,iron,'LR')
  }
  if(low>20.35)strip(r,'structure',a,b,low-.135,.27,-depth/2,depth+.045,concrete,'FT')
  if(low>20.35)for(const x of [a+.32,b-.32]){
    r.box('fixture',x,low+.011,-.42,.866,.021,.84,0x777064,'T')
  }
  strip(r,'structure',a,b,high-.244,.488,-depth/2,depth+.045,0x5a5550,'FD')
  for(let j=1;j<6;j++)r.box('steel',a+w*j/6,low+.667,-.164,.024,1.205,.051,0x83898b,'FLR')
  strip(r,'glazing',a,b,low+.647,1.24,-.163,.04,0x669199)
  strip(r,'steel',a,b,low+1.274,.058,-.163,.064,metal,'FT')
  for(const x of [a+.32,b-.32]){
    r.box('structure',x,low+h/2,-.38,.64,h,.72,concrete,'FLRB')
    for(let y=low+3.83;y<high-.17;y+=3.83)r.box('fixture',x,y,-.011,.626,.024,.026,0x8b8881,'F')
  }
  for(let z=.49;z<depth;z+=.315)strip(r,'fixture',a,b,high-.516,.057,-z,.093,iron,'FD')
  if(trees)bamboo(r,a+w*.137,b-w*.132,low,-.85,h>10?3.08:2.13)
}
function screen(r,a,b,low,high){
  strip(r,'fixture',a,b,(low+high)/2,high-low,-.214,.26,0x646c72,'FLRB')
  for(let x=a+.14;x<b;x+=.311)r.box('steel',x,(low+high)/2,.001,.065,high-low,.18,0x868c90,'FLR')
  for(const y of [low,high])strip(r,'steel',a,b,y,.134,0,.271,0x555a5d,'FTD')
}
function ventilator(r,low,high){
  strip(r,'fixture',17.1,18.6,(low+high)/2,high-low,-.07,.1,dark)
  for(let y=low+.134;y<high;y+=.218)strip(r,'steel',17.11,18.59,y,.072,-.029,.125,0x4b4546)
}
function towerWalls(site,tower){
  const plan=[[35.7,35.7],[35.7,0],[0,0],[0,35.7]]
  const faces=plan.map((a,i)=>edge(site,tower,a,plan[(i+1)%4]))
  const bays=[[30.5,47.6,65.5,81.3],[41.2,56.9,72.1,90.6],[47.6,65.5,81.3,99.8]]
  const turns=[0,1,2,1]
  for(const [i,r] of faces.entries()){
    for(const j of [0,1]){
      const corner=(i+j)%4,band=turns[corner]
      const [sill,terrace,lintel,crown]=bays[band]
      const a=j?18.6:0,b=j?35.7:17.1
      const m=j?26.9:8.8
      const [l,u,v,w]=j?[m,b,a,m]:[a,m,m,b]
      const lower=band===1?30.5:band===2?31.5:20.35
      if(band===2)glass(r,a,b,20.35,lower,-.32)
      if(band===1){
        if(corner===1)recess(r,l,u,20.35,lower,i===0?2.66:2.24,false)
        else glass(r,l,u,20.35,lower,-.32)
        glass(r,v,w,20.35,lower,-.37)
      }
      if(band===2){
        recess(r,l,u,lower,sill,i===1?4.6:1.8)
        glass(r,v,w,lower,sill,-.18,true)
      }else glass(r,a,b,lower,sill,-.094,true)
      masonry(r,a,b,sill,terrace)
      const mid=terrace+(lintel-terrace)*.47
      if(band===1){
        recess(r,l,u,terrace,mid,i===1?2.25:2.73)
        glass(r,l,u,mid,lintel,-.072,true)
        recess(r,v,w,terrace,lintel,2.29,false)
      }else{
        recess(r,l,u,terrace,lintel,band===2&&i===1?3.92:2.36)
        recess(r,v,w,terrace,mid,2.25,false)
        glass(r,v,w,mid,lintel,-.072,true)
      }
      masonry(r,a,b,lintel,crown)
      if(crown<99.8){
        if(band===0)glass(r,a,b,crown,90.6,-.114,true)
        screen(r,a,b,90.6,99.8)
      }
    }
    const [left,right]=[turns[i],turns[(i+1)%4]].sort((a,b)=>a-b)
    const [a,b,,d]=bays[left],[,f,,h]=bays[right]
    for(const [low,high] of [[20.35,a],[b,f],[d,h]])glass(r,17.1,18.6,low,high,-.09,true)
    for(const [low,high] of [[a,b],[f,d]])ventilator(r,low,high)
    if(h<99.8)screen(r,17.1,18.6,h,99.8)

    medallion(r,i===3?31.86:3.85,95.01)
  }
  tower.box('structure',17.85,55.47,17.85,25.34,70.24,25.34,0x383b39,'FLRB')
  tower.box('structure',17.85,90.41,17.85,35.68,.38,35.68,0x9f9b91)
  tower.box('structure',17.85,20.484,17.85,35.66,.268,35.66,0x686762)
  for(let x=1.1;x<35;x+=1.8)tower.box('fixture',x,90.613,17.85,.025,.012,35.1,0x746d62,'T')
  for(let z=1.1;z<35;z+=1.8)tower.box('fixture',17.85,90.611,z,35.1,.012,.025,0x746d62,'T')
  tower.box('structure',17.41,95.101,24.59,13.02,9.002,20.57,0xbdbdb6)
  tower.box('steel',17.41,99.7,24.59,13.38,.2,20.83,0xa7acab)
  for(const x of [10.813,24.011]){
    tower.box('fixture',x,95.1,24.59,.08,7.92,19.37,0x767473,'LR')
    for(let z=15.15;z<34.39;z+=.47)tower.box('steel',x,95.1,z,.16,8,.084,metal,'FLRB')
  }
  for(let i=0;i<12;i++)tower.box('steel',11.25+1.118*i,99.82,24.59,.096,.082,20.78,metal,'TLR')
  for(const x of [5.36,29.92])for(let i=0;i<4;i++){
    const z=5.2+i*7.55
    tower.box('fixture',x,91.96,z,4.85,2.72,5.127,0x908f86)
    tower.post('fixture',x,93.42,z,1.92,.26,0x51565a,12)
    for(let k=-3;k<=3;k++)tower.box('steel',x+.48*k,93.572,z,.076,.072,3.9,metal,'T')
  }
}
export function bayExterior(site,wing,tower){
  site.group('Upper levels')
  towerWalls(site,tower)
  wingRoof(site,wing)
}

function wingOpenings(r,modules,low=20.35){
  const w=r.length/modules.length
  for(const [i,kind] of modules.entries()){
    const a=i*w,b=a+w,m=(a+b)/2
    for(const [y,h,n] of [[low,26.8-low,kind&1],[26.8,4.7,kind&2]]){
      const extent=(w-.225)*.425
      const l=m-extent*.5,u=m+extent*.5
      const start=y+(h-2.845)*.5,end=start+2.845
      if(!n){
        strip(r,'ochre',a,b,y+h/2,h,-.143,.286,ivory)
        continue
      }
      strip(r,'ochre',a,l,y+h*.5,h,-.143,.286,ivory,'FR')
      strip(r,'ochre',u,b,y+h*.5,h,-.143,.286,ivory,'FL')
      strip(r,'ochre',l,u,(start+y)*.5,start-y,-.143,.286,ivory,'FT')
      strip(r,'ochre',l,u,(end+y+h)*.5,y+h-end,-.143,.286,ivory,'FD')
      strip(r,'curtain',l,u,(start+end)*.5,2.845,-.21,.075,0x363132)
      for(const t of [l,u])r.box('steel',t,(start+end)*.5,-.088,.064,2.87,.241,0x473e36,'FLR')
      for(const s of [start,start+1.778,end])strip(r,'steel',l-.05,u+.05,s,.065,-.015,.32,0x584b41,'FTD')
    }
    strip(r,'fixture',a,a+.051,(low+31.5)*.5,31.5-low,.006,.024,0x524331)
  }
  strip(r,'ochre',0,r.length,32.05,1.1,-.132,.264,ivory,'FB')
  for(const y of [low+.04,26.8,31.5,32.6])strip(r,'steel',0,r.length,y,.078,.026,.208,0x70675a,'FTD')
}
function wingRoof(site,wing){
  const outline=[[0,-.1],[44.3,-.1],[44.3,.93],[50.26,.93],[55.542,14.18],[88.55,1.12],[86.07,20.68],[0,20.68]]
  polygon(wing,'structure',outline,31.5,0xaba798)
  polygon(wing,'structure',outline,20.35,0x6a675e)
  const front=edge(site,wing,outline[1],outline[0]),rear=edge(site,wing,outline[7],outline[6])
  wingOpenings(front,[1,2,3,0,2,3,0,3,0,2,3,0,3,0,2,3,2,0])
  wingOpenings(rear,[0,0,3,2,0,3,0,2,3,0,3,0,2,3,0,3,0,3,2,0,3,0,2,3,0,3,2,0,3,0,3,0,2,3])
  const end=edge(site,wing,outline[6],outline[5])
  wingOpenings(end,[0,3,0,3,0,3,2,0])
  for(let k=1;k<=2;k++){
    const r=edge(site,wing,outline[k+1],outline[k])
    strip(r,'ochre',0,r.length,26.475,12.25,-.121,.242,ivory,'FLR')
  }
  const panel=edge(site,wing,outline[0],outline[7])
  for(const x of [.55,panel.length-.55])panel.box('ochre',x,23.92,-.217,1.1,17.36,.434,ivory,'FLR')
  strip(panel,'ochre',1.1,panel.length-1.1,32,1.2,-.217,.434,ivory,'FD')
  glass(panel,1.1,panel.length-1.1,15.24,31.4,-.34)
  strip(panel,'steel',1.1,panel.length-1.1,15.26,.168,-.09,.654,iron,'FTD')
  strip(panel,'steel',1.1,panel.length-1.1,20.35,.138,-.098,.665,iron,'FTD')
  strip(panel,'ochre',0,panel.length,14.956,.501,-.17,.392,ivory,'FD')
  strip(panel,'steel',0,panel.length,32.619,.079,-.067,.44,iron,'FTD')
  wing.box('structure',6.45,34.04,10.4,9.924,5.08,19.09,0x8a8986)
  wing.box('steel',6.45,36.746,10.4,10.25,.324,19.49,0x828887)
  const sides=[[1.4,.8],[1.4,20],[11.5,20],[11.5,.8]]
  sides.forEach((a,i)=>{
    const r=edge(site,wing,a,sides[(i+1)%4])
    strip(r,'fixture',0,r.length,34.11,5.22,.036,.103,0x787876,'F')
    for(let y=31.7;y<36.6;y+=.168)strip(r,'steel',0,r.length,y,.054,.13,.154,0xa6a6a0,'FD')
    for(let u=.1;u<r.length;u+=1.375)r.box('steel',u,34.239,.139,.08,4.87,.177,metal,'FLR')
  })
  for(const r of [front,rear]){
    const a=r===front?1.91:12.39,b=r===front?32.05:84.55
    bamboo(r,a,b,31.88,-.75,.96)
    for(const y of [32.42,32.78])strip(r,'steel',a,b,y,.051,-.26,.056,iron,'FT')
    for(let x=a;x<b;x+=2.01)r.box('steel',x,32.52,-.26,.044,.58,.054,metal,'FLR')
  }
  for(const [a,b] of [[11.5,43.34],[44.01,49.56]]){
    const n=Math.round((b-a)/1.238)
    for(let i=0;i<n;i++){
      const x=a+(b-a)*(i+.5)/n
      wing.box('fixture',x,31.516,7.623,(b-a)/n-.024,.032,11.59,[0xb4ac98,0xaba292,0xafa694][i%3],'T')
    }
    for(let z=1.83;z<13.32;z+=1.227)wing.box('fixture',(a+b)/2,31.54,z,b-a,.012,.032,0x766950,'T')
  }
  for(let x=14.9;x<86;x+=1.88)wing.box('fixture',x,31.512,17.33,.03,.012,6.22,0x7c7970,'T')
  for(const z of [13.5,15.06,16.62,18.18,19.74])wing.box('fixture',48.6,31.511,z,72,.012,.027,0x7c7970,'T')
  for(const x of [15.81,23.53,41.94,66.98,78.8]){
    wing.box('fixture',x,31.525,17,3.096,.025,3.06,0x655f56,'T')
    for(const sign of [-1,1]){
      for(let j=0;j<4;j++)wing.box('fixture',x,32.006,17+sign*(1.543+j*.132),2.89,.084,.109,0x816040,'FDBT')
      for(const side of [-1,1])wing.box('steel',x+side*1.16,31.761,17+sign*1.72,.071,.502,.37,iron)
    }
    wing.box('structure',x,31.91,17,2.88,.82,2.825,0x897d6d)
    wing.box('fixture',x,32.347,17,2.72,.06,2.74,0x4a483b,'T')
    for(let k=0;k<3;k++){
      const y=32.251+k*1.1
      if(!k)wing.post('fixture',x,y+1.4,17,.132,2.8,0x64594b,7,.068)
      for(let j=0;j<5;j++){
        const angle=j*2.4+k,dx=Math.cos(angle),dz=Math.sin(angle)
        const rad=1.05-k*.179
        const c=wing.zone.layer('fixture')
        const ox=x+dx*rad*.69,oz=17+dz*rad*.69,oy=y+2.12+.3*Math.sin(j*3.21)
        for(let n=0;n<15;n++){
          const t=n*2.4,cs=Math.cos(t),sn=Math.sin(t),h=(n-7)*.135
          const span=rad*Math.sqrt(1-h*h)
          const p=(u,v,b)=>wing.at(ox+cs*u-sn*v,oy+h+b,oz+sn*u+cs*v)
          c.face(p(.024,0,-.14),p(span*.68,-.43,.03),p(span+.12,0,.19),p(span*.75,.44,.23),[0x455829,0x567039,0x738e48,0x486835,0x698349][(n+k)%5])
        }
      }
    }
  }
}
