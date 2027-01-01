import {Vector3} from 'three'
import {Tailor,cloth,contrast,trim,hide,silk,metal,rib,stripe,badge,thread,shadow,silver,dark,sides,tint} from './animal-tailor.js'

const shape=[
  [28,384,303,0,0,.71],[44,432,336,0,0,.783],[80,451,358,-4,0,.865],
  [92,468,364,-5,0,.947],[107,493,383,-7],[141,485,373,-9,0,.901],
  [192,474,375,-11],[282,481,369,-9],[349,502,364,-5],
  [411,524,348,1],[455,514,328,5],[487,470,302,8],[518,384,271,9],[534,279,207,9,0,.738]
]
function shell(q,id){
  if(q.far){
    q.loft(cloth,[shape[0],shape[4],shape[7],shape[9],shape[12],shape[13]],8,.844)
    q.band(hide,71,456,373,58)
    return
  }
  if(id===11||id===16){
    for(let i=0;i<4;i++){
      const y=69+108*i,w=486+5*i,d=374-i*6
      q.puff(i===3?contrast:cloth,[[y,w-67,d-48],[y+7,w-18,d-13,-4],[y+32,w+9,d+6,-4],
        [y+75,w+8,d+7,-5],[y+102,w-16,d-9,-4],[y+113,w-58,d-41]],.77,.846)
    }
    q.loft(cloth,shape.slice(10),q.steps(20,10))
  }else q.puff(cloth,q.high?shape:shape.filter((v,i)=>[0,4,7,9,11,13].includes(i)),.812,.854,q.steps(28,13))
  q.band(rib,64,457,368,53,-5)
  if(q.high){
    q.arc(shadow,90,462,369,-4,0,3,-.5,.5,.86)
    q.collarStitch(tint(rib,.699),62,460,371,-5,76,.852,36)
    q.collarStitch(tint(thread,.559),79,461,373,-5,94,.852,2.21)
    for(const s of sides){
      if(id!==11&&id!==16){
        q.cord(tint(cloth,.601),q.panelLine(14+s*1.64,3,12,.9),2.713,5)
        q.stitch(tint(thread,.524),q.panelLine(14+s*1.493,3,12,1.77),1.87,10.6)
        q.cord(tint(cloth,.699),q.panelLine(s*1.592,3,11,.84),2.54,5)
      }
    }
  }
}
function zipper(q,zipping=trim,line=silver){
  const path=[[0,65,-190],[0,114,-201],[0,209,-203],[0,302,-197],[0,378,-189],[0,436,-176],[0,470,-161]]
  q.belt(dark,path,37,12)
  q.belt(line,path.map(([x,y,z])=>[x,y,z-7]),16,8)
  if(!q.detail)return
  const y=384,z=-207
  q.pad(zipping,1,y-19,z,33,69,15,7,-9,0,-7)
  q.pad(metal,0,y+14,z+8,24,22,16,7,-9)
  if(q.high){
    q.pad(tint(hide,.762),1,y-32,z-7,13,18,6,4,-9,0,-7)
    q.pipe(metal,[[0,y+22,z+7],[0,y+19,z-10],[0,y+3,z-11]],4)
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],n=Math.max(1,Math.round((b[1]-a[1])/8))
      for(let k=0;k<n;k++){
        const w=(k+.5)/n
        q.block(k%2?thread:metal,k%2?-3.1:3.1,a[1]+(b[1]-a[1])*w,a[2]+(b[2]-a[2])*w-12,10.4,5.5,4.7)
      }
    }
    q.pad(metal,0,72,-203,19,22,8,3)
    for(const s of sides){
      q.stitch(tint(thread,.686),path.map(([x,y,z])=>[x+s*14,y,z-8]),1.712,9)
      q.cord(tint(zipping,.471),[[s*10,344,-215],[s*13,376,-217]],1.89,4)
    }
  }
}
function straps(q,id,web=hide){
  const gold=id===1,band=gold?trim:web
  for(const s of sides){
    const width=gold?46:id===2?64:57
    const route=[[s*188,171,-157],[s*165,282,-177],[s*145,351,-178],[s*157,411,-159],[s*177,452,-133],[s*191,484,-99],
      [s*186,510,-51],[s*171,521,11],[s*173,499,73],[s*173,471,116],[s*161,419,151],[s*147,356,164],[s*122,294,174]]
    if(gold)route.unshift([s*148,21,-169],[s*148,109,-176],[s*151,181,-175])
    if(gold)route.splice(3,1)
    q.belt(web,route,width,25)
    if(q.detail){
      const lower=[[s*122,313,161],[s*(gold?94:158),227,166],[s*(gold?71:208),146,gold?176:99]]
      q.belt(band,lower,width-5,19)
      q.buckle(id===2?trim:metal,s*149,375,-185,width+19,54,-s*22,-s*11)
      q.buckle(metal,s*143,343,179,width+18,47,180+s*23,-s*18)
      if(id===2)q.belt(trim,[[s*149,396,-181],[s*167,436,-161],[s*181,469,-130],[s*193,486,-97]],46,23)
      if(q.high){
        const edge=route.slice(0,gold?7:5).map(([x,y,z])=>[x+s*(width*.5-8),y,z-12])
        q.pipe(tint(web,.562),edge,2.24,5)
        q.stitch(thread,edge.map(([x,y,z])=>[x-s*4,y,z-1]),1.28,8)
        q.pipe(tint(web,.489),[[s*123,340,171],[s*141,411,154],[s*164,452,116]],2.49,5)
      }
    }
  }
  if(!q.far){
    q.pad(web,0,328,173,266,39,23,12,0,180)
    q.pad(dark,0,328,188,154,56,18,14,0,180)
    q.pad(trim,0,329,201,127,32,13,10,0,180)
    if(q.high){
      q.stitch(thread,[[-53,318,209],[53,318,209]],1.61,7)
      for(const s of sides){
        q.oval(metal,s*49,333,208,9,9,5,6)
        q.stitch(tint(thread,.777),[[s*153,351,184],[s*167,404,161],[s*178,451,132]],1.712,8.61)
      }
    }
  }
}
function panda(q){
  zipper(q)
  straps(q,0)
  for(const s of sides){
    const x=133*s,y=225,z=-191
    q.pad(tint(hide,.578),x,y,z,140,207,58,22,0,-s*20)
    q.pad(hide,x,y-13,z-13,126,165,55,19,0,-s*20)
    if(s>0){
      q.pocket(contrast,x,y+61,z-16,126,92,51,-s*20)
      q.pad(trim,x-8,y+48,z-53,54,38,14,6,0,-s*20)
    }else{
      q.pocket(hide,x,y+12,z-21,121,93,51,-s*20)
      q.pad(contrast,x,y+77,z-16,133,55,32,9,0,-s*20)
      q.pad(stripe,x+2,y+78,z-34,107,28,12,5,0,-s*20)
    }
    if(q.high)q.stitch(thread,[[x-39,146,z-40-s*14],[x+39,146,z-40+s*14]],1.36,7.7)
  }
}
function shellFront(x,y){
  let a=shape[0],b=shape.at(-1)
  for(let i=1;i<shape.length;i++){
    if(y<=shape[i][0]){
      a=shape[i-1];b=shape[i]
      break
    }
  }
  const t=Math.min(1,Math.max(0,(y-a[0])/(b[0]-a[0])))
  const w=(a[1]+t*(b[1]-a[1]))*.5
  const d=(a[2]+t*(b[2]-a[2]))*.5
  const z=a[3]+t*(b[3]-a[3])
  return z-d*Math.pow(Math.max(.001,1-Math.abs(x/w)**(2/.854)),.854/2)
}
function diagonal(q,s,c,w=84){
  if(q.far){
    q.belt(c,[[s*153,94,-170],[s*71,214,-211],[-s*69,366,-192],[-s*141,441,-150]],w,16)
    return
  }
  const n=q.steps(20,8)
  const across=q.high?[-1,-.972,-.896,-.872,-.821,-.475,0,.475,.821,.872,.896,.972,1]:[-1,-.87,-.5,0,.5,.87,1]
  const edges=[[],[]]
  const lift=c===hide?27:14
  for(let i=0;i<=n;i++){
    const t=c===trim?.069+.864*i/n:i/n,y=81+386*t
    const x=s*(164-324*t+5.2*Math.sin(6.9*t))
    const taper=c===trim?Math.min(1,.34+i*2.83/n,.46+(n-i)*2.91/n):1
    const half=w*(.634+.035*Math.sin(t*3))*taper
    const pts=[]
    for(const scale of across){
      const u=x+half*scale,f=Math.abs(scale)
      const recess=f===1?6:f>.856&&f<.879?1.12:0
      const arc=lift+1.82*(1-f*f)-recess
      const bias=i===0||i===n?-5:arc
      const p=new Vector3(u,y,shellFront(u,y)-bias)
      p.shade=f===1?.69:recess?.781:1
      pts.push(p)
      if(q.high&&f===.821&&i&&i<n)edges[scale<0?0:1].push([u,y,p.z-.7])
    }
    for(const u of [x+half,x,x-half])pts.push(new Vector3(u,y,shellFront(u,y)+12))
    if(!i)q.face(c,pts,.75)
    q.grid(c,pts,1,i>0)
    if(i===n)q.face(c,pts.reverse(),.815)
  }
  if(q.high)for(const edge of edges)q.stitch(tint(c,.589),edge,1.73,8.42)
}
function redPanda(q){
  diagonal(q,1,trim,96)
  straps(q,1)
  q.pad(hide,0,166,182,243,111,28,22,0,180)
  if(q.high){
    for(const s of sides)q.pipe(tint(hide,.67),[[s*15,113,196],[s*41,147,198],[s*67,215,195]],2.7,5)
    q.stitch(thread,[[-101,207,197],[101,207,197]],1.35,7.36)
  }
}
function chestPanel(q,c=hide,style=0){
  const height=style===1?267:231
  const w=style===2?273:316
  q.pad(dark,0,242,-189,w+14,height+17,46,39,-4)
  q.pad(c,0,242,-204,w,height,45,31,-4)
  for(const s of sides){
    q.pad(tint(c,.704),s*w*.444,242,-215,36,height*.842,28,12,-4,-s*21)
    q.pad(trim,s*w*.438,318,-232,20,32,12,6,-4,-s*21)
  }
  if(style===2){
    q.pipe(trim,[[0,297,-236],[71,254,-236],[46,184,-236],[0,161,-236],[-46,184,-236],[-71,254,-236],[0,297,-236]],9,q.steps(7,4))
    q.pad(stripe,0,237,-241,65,65,17,16,0,0,45)
    return
  }
  q.pad(dark,0,292,-226,176,52,19,11,-4)
  q.pad(stripe,0,293,-238,143,21,11,6,-4)
  if(style)for(let i=-1;i<=1;i++)q.pocket(hide,i*88,191,-225,83,103,42,0,0,i===0?1:0)
  else for(let i=-1;i<=1;i++){
    q.pad(hide,0,197+i*31,-228,201,22,11,5,-4)
    if(q.high)q.stitch(thread,[[-88,197+i*31,-235],[84,197+i*31,-235]],1.42,8)
  }
}
function dog(q){
  straps(q,2)
  zipper(q)
  for(const s of sides){
    q.belt(hide,[[s*194,157,-156],[s*168,202,-185],[s*142,269,-203],[s*145,364,-181]],74,34)
    q.pad(contrast,s*191,170,-173,54,86,21,15,-9,-s*26,-s*15)
    q.pad(trim,s*189,167,-183,23,54,21,9,-9,-s*26,-s*15)
    q.belt(hide,[[s*64,273,-219],[s*138,286,-209],[s*181,288,-179]],61,23)
  }
  q.belt(hide,[[-165,122,-175],[-79,124,-214],[45,126,-216],[165,119,-177]],54,28)
  q.buckle(trim,0,123,-238,102,62)
  q.pad(dark,0,123,-248,61,33,16,5)
  q.pad(hide,0,283,-221,216,94,57,26,-7)
  q.pad(metal,0,282,-244,178,66,23,16,-7)
  q.pad(dark,0,282,-254,154,44,13,9,-7)
  q.pad(stripe,0,282,-263,129,25,9,6,-7)
}
function koala(q){
  straps(q,11)
  zipper(q)
  for(const s of sides){
    q.pad(hide,s*117,246,-181,163,255,71,34,-7,-s*22)
    q.pocket(hide,s*119,183,-211,132,131,59,-s*22)
    q.pad(dark,s*121,287,-211,157,62,36,16,-9,-s*22)
    q.pad(stripe,s*121,287,-232,127,24,10,8,-9,-s*22)
    for(let i=0;i<2;i++){
      q.pad(metal,s*133,329+19*i,-210,78,14,13,6,-8,-s*22)
      q.pad(stripe,s*133,329+19*i,-218,59,7,7,4,-8,-s*22)
    }
  }
}
function hoodie(q){
  zipper(q,trim,badge)
  for(const s of sides){
    q.belt(badge,[[s*194,423,-113],[s*176,382,-148],[s*166,331,-162],[s*171,251,-157]],27,16)
    q.pad(contrast,s*108,173,-192,145,137,32,25,-1,-s*21,4*s)
    q.pipe(badge,[[s*165,145,-190],[s*121,192,-205],[s*82,234,-219]],7,q.steps(7,4))
  }
  q.band(trim,67,461,374,17,-5)
}
function fox(q){
  zipper(q)
  straps(q,4)
  for(const s of sides){
    q.pad(hide,s*120,251,-173,168,237,55,26,-7,-s*23)
    q.pocket(s>0?trim:hide,s*106,192,-218,137,127,81,-s*19,0,s<0?0:2)
    q.buckle(metal,s*128,318,-211,78,47,-s*16)
  }
}
function rabbit(q){
  zipper(q,silk,contrast)
  straps(q,5,contrast)
  for(const s of sides){
    q.pocket(contrast,s*129,203,-181,156,144,66,-s*23,0,s<0?2:0)
    q.pad(badge,s*138,328,-186,108,56,32,13,-4,-s*19)
    q.pad(s<0?stripe:trim,s*138,329,-205,68,14,11,5,-4,-s*19)
  }
}
function ox(q){
  zipper(q,trim)
  straps(q,7)
  for(const s of sides){
    q.belt(badge,[[s*26,350,-197],[s*105,335,-184],[s*175,290,-156]],32,15)
    q.pocket(contrast,s*115,191,-189,131,123,56,-s*22)
    q.pad(hide,s*159,309,-177,58,71,32,14,-6,-s*23)
    q.oval(metal,s*161,311,-196,24,24,11,8)
  }
}
function facing(q,c,route,width,offset=0,depth=12){
  const n=q.steps(5,2),breadth=q.high?[-1,-.87,-.5,0,.5,.87,1]:[-1,0,1]
  const last=(route.length-1)*n
  for(let i=0;i<=last;i++){
    const j=Math.min(route.length-2,Math.floor(i/n))
    const a=route[j],b=route[j+1],t=i/n-j
    const y=a[0]+t*(b[0]-a[0])
    const slope=(k,l)=>(route[l][1]-route[k][1])/(route[l][0]-route[k][0])
    const p=slope(Math.max(0,j-1),j+1),r=slope(j,Math.min(route.length-1,j+2))
    const x=a[1]+(b[1]-a[1])*t*t*(3-2*t)+t*(1-t)*((1-t)*p-t*r)*(b[0]-a[0])+offset
    const pts=breadth.map(u=>{
      const px=x+.5*width*u
      const pt=new Vector3(px,y,shellFront(px,y)-depth+2.5*u*u)
      pt.shade=1-.172*u*u
      return pt
    })
    for(const u of [1,0,-1]){
      const px=x+u*width*.5
      pts.push(new Vector3(px,y,shellFront(px,y)+4))
    }
    if(!i)q.face(c,pts,.795)
    q.grid(c,pts,1,i>0)
    if(i===last)q.face(c,pts.reverse(),.885)
  }
}
function warmup(q,vertical){
  zipper(q,trim,vertical?trim:silver)
  for(const s of sides){
    const route=[[85,s*132],[159,s*128],[248,s*111],[344,s*96],[431,s*144],[472,s*189]]
    if(vertical){
      facing(q,contrast,route,57)
      facing(q,badge,route,10,-s*13,16)
    }else{
      facing(q,trim,route,20)
      q.belt(contrast,[[s*29,343,-201],[s*85,382,-189],[s*159,412,-159],[s*224,437,-91]],69,31)
      q.belt(badge,[[s*62,190,-211],[s*84,180,-204],[s*117,160,-192],[s*147,132,-178]],18,17)
    }
    if(q.high)q.pipe(tint(cloth,.655),[[s*78,108,-193],[s*74,180,-197],[s*71,238,-195],[s*68,310,-190]],2.8)
  }
  q.pad(hide,-83,288,-203,74,64,22,14,0,14)
  q.pad(trim,-83,288,-216,43,29,14,8,0,14,-16)
}
function lion(q){
  straps(q,9)
  q.belt(contrast,[[0,53,-196,134],[0,140,-214,145],[0,213,-216,149],[0,361,-203,189],[0,476,-175,262]],172,24)
  for(const s of sides){
    q.pipe(trim,[[s*69,58,-203],[s*73,145,-225],[s*77,218,-224],[s*92,347,-213],[s*126,473,-186]],9,q.steps(7,5))
    q.pad(hide,s*154,308,-187,67,86,39,18,-5,-s*23)
    q.oval(metal,s*149,312,-206,31,31,16,9)
  }
  for(let j=0;j<2;j++){
    const y=309-j*84
    q.pipe(trim,[[0,y+55,-234],[53,y,-238],[0,y-55,-239],[-53,y,-237],[0,y+55,-234]],9,q.steps(9,6))
  }
  q.pad(metal,0,268,-248,42,42,13,8,0,0,45)
}
function utility(q,id){
  const k=id-11
  if(k===1){
    diagonal(q,-1,hide,96)
    q.pocket(contrast,83,303,-207,162,120,46,-16,-29,1)
  }else if(k===2){
    straps(q,id,contrast)
    for(const s of sides){
      q.pocket(hide,s*108,258,-194,177,162,59,-s*21,0,1)
      q.belt(trim,[[s*96,173,-194],[s*137,152,-179],[s*174,121,-162]],23,18)
    }
  }else if(k===3){
    straps(q,id)
    chestPanel(q,contrast,2)
  }else if(k===4){
    diagonal(q,-1,contrast)
    diagonal(q,1,hide)
    q.buckle(metal,0,281,-223,108,93,0,45)
    q.pad(trim,0,281,-233,54,54,22,9,0,0,45)
  }else if(k===5){
    zipper(q,trim,dark)
    for(const s of sides)q.belt(hide,[[s*202,411,-127],[s*143,317,-186],[s*105,216,-207],[s*177,126,-168]],35,27)
  }else if(k===6){
    straps(q,id)
    chestPanel(q,cloth,1)
  }else{
    zipper(q,contrast)
    for(const s of sides){
      q.belt(contrast,[[s*216,443,-121],[s*137,372,-166],[s*67,303,-196],[s*25,251,-212]],61,24)
      q.belt(stripe,[[s*216,369,-131],[s*137,299,-183],[s*64,221,-209],[s*25,189,-217]],24,14)
      q.pocket(hide,s*143,136,-186,105,87,41,-s*24)
    }
  }
}
export function makeJacket(quality,id){
  const q=new Tailor(quality)
  shell(q,id)
  if(q.far){
    if(id===1||id===12)diagonal(q,id===1?1:-1,trim)
    else{
      q.block(id===9?contrast:hide,0,259,-164,id===9?174:327,231,61)
      q.block(stripe,0,319,-196,148,23,13)
    }
  }else if(id===0)panda(q)
  else if(id===1)redPanda(q)
  else if(id===2)dog(q)
  else if(id===3)hoodie(q)
  else if(id===4)fox(q)
  else if(id===5)rabbit(q)
  else if(id===6){straps(q,6);chestPanel(q,contrast)}
  else if(id===7)ox(q)
  else if(id===8||id===10)warmup(q,id===8)
  else if(id===9)lion(q)
  else if(id===11)koala(q)
  else utility(q,id)
  return q.finish()
}
