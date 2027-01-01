import {Matrix4} from 'three'
import {tau,tone,cloth,panel,fold,strap,pip,patch,rubber,steel,glass,white,nickel,weave,carbon} from './suit-geometry.js'
import {AnimalMesh,sides} from './animal-mesh.js'

const orange=tone(0xff761e,0,.034,.48),linen=tone(0xffca84,0,.022,.76)
const patrol=tone(0xdcecea,12,.069,.54),lead=tone(0xa3c3cd,0,.293,.39)
const shield=tone(0x244366,9,.19,.19)
const mounts=[
  [1.57,1.56,1.46,113,-5],[1.61,1.58,1.5,121,-4],[1.44,1.45,1.60,116,-5],
  [1.93,1.54,1.62,97,-7],[1.62,1.59,1.52,109,-5],[1.46,1.47,1.55,103,-11],
  [1.81,1.58,1.64,114,-7],[1.23,1.56,1.46,118,-7],[1.69,1.55,1.57,96,-14],
  [1.78,1.4,1.6,121,-7],[1.58,1.57,1.58,122,-9],[1.40,1.37,1.52,88,-6]
]
export const hatMounts=mounts.map(([x,y,z,rim,shift])=>
  new Matrix4().makeScale(x,y,z).setPosition(0,(rim-y*77)*.001,shift*.001))
const form=[
  [70,94,107,9],[77,109,122,6],[99,107,121,4],[130,93,106,9],
  [149,73,83,12],[162,47,56,12],[167,23,29,12],[168,6,9,12]
]
function brim(q,c,y,base,rim,height=8,tilt=0){
  q.rings(c,[[y,base,rim,0,5],[y+2,base+4,rim+4,0,5],[y+height-2,base+4,rim+4,0,5],[y+height,base,rim,0,5]],q.count(30,17,9),(p,u,f)=>{
    p.y+=11*f+tilt*u
  })
}
function badge(q,z=-127,y=104){
  q.pouch(carbon,0,y,z,52,27,9)
  q.block(patch,0,y+4,z-5,39,7,4)
  q.block(pip,0,y-4,z-5,22,3,4)
}
function lenses(q,wide){
  if(q.detail)q.pipe(rubber,[[-92,101,-39],[-66,105,-95],[0,108,-113],[66,105,-95],[92,101,-39]],9,q.count(8,5))
  if(wide){
    const shieldRows=[[89,76,26,0,-104],[95,92,32,0,-102],[126,85,31,0,-94],[139,58,23,0,-92]]
    q.rings(rubber,shieldRows,q.count(22,12,7),(p,u)=>{p.z+=20*u*u})
    q.rings(shield,shieldRows.map(([y,r,b,x,z])=>[113+.81*(y-113),r*.91,b,x,z-5]),q.count(22,12,7),(p,u)=>{p.z+=20*u*u})
    q.block(pip,0,107,-138,46,4,5)
    return
  }
  for(const s of sides){
    const warp=p=>{p.z+=(Math.abs(p.x)-37)*.427+(p.y-111)*.17}
    q.sphere(rubber,s*39,110,-108,39,26,23,q.count(14,10,7),q.count(7,5,3),warp)
    q.sphere(glass,s*39,110,-116,32,20,20,q.count(14,10,7),q.count(7,5,3),warp)
    if(q.high)q.pipe(nickel,[[s*15,117,-143],[s*34,124,-135],[s*49,123,-128]],1.6,5)
  }
  q.block(steel,0,110,-133,17,10,13)
  q.block(pip,0,111,-141,9,4,3)
}
function cap(q){
  q.rings(panel,[[79,89,50,0,-101],[83,96,52,0,-101],[88,96,51,0,-101],[91,85,47,0,-101]],q.count(22,14,8),(p,u,f)=>{
    p.y+=4*f-8*u*u
  })
  q.sphere(weave,0,168,12,10,6,10,8,4)
  badge(q,-116,109)
  if(q.detail)for(const s of sides)q.pipe(weave,[[s*70,84,-82],[s*64,121,-79],[s*40,151,-51],[0,169,7]],2.6,5)
}
function rescue(q){
  q.rings(orange,[
    [-115,73,51,0,36],[-90,115,75,0,51],[-48,144,83,0,62],[0,154,84,0,70],
    [49,146,83,0,67],[83,121,69,0,70],[107,87,52,0,70],[117,58,39,0,72]
  ],q.count(25,15,9),(p,u,f)=>{
    p.y-=Math.max(0,f)*19
  })
  brim(q,orange,68,110,121,24)
  brim(q,white,77,114,125,8)
  badge(q)
  for(const s of sides){
    const edge=[[100,95,39],[122,73,41],[145,39,50],[156,0,56],[148,-33,56],[130,-67,52],[108,-92,48],[71,-111,42],[45,-118,29]]
    q.pipe(orange,edge.map(([x,y,z])=>[s*x,y,z]),11,q.count(10,6,5))
    if(q.detail)q.pipe(white,edge.map(([x,y,z])=>[s*(x+8),y,z-6]),3.9,5)
  }
  q.pouch(carbon,0,23,151,91,42,13)
  q.block(white,0,28,159,73,11,5)
  q.block(pip,0,16,159,46,5,5)
}
function wool(q){
  brim(q,fold,67,108,116,32)
  if(q.high)for(let j=0;j<38;j++){
    const a=j*tau/38,x=112*Math.sin(a),f=Math.cos(a),z=5-120*f
    q.pipe(cloth,[[x,69+11*f,z],[x,97+11*f,z]],2.4,5)
  }
  q.sphere(white,0,172,11,24,23,24,q.count(13,9,5),q.count(8,5,4))
  badge(q,-117,93)
}
function scarf(q){
  for(const s of sides){
    brim(q,s===1?linen:orange,s===1?80:72,s===1?112:109,s===1?123:120,22,s*14)
    const z=s===1?8:0
    q.rings(s===1?linen:orange,[
      [s===1?-131:-103,15,5,s*29,123+z],[-86,26,6,s*39,125+z],[-61,24,6,s*47,140+z],
      [-20,28,7,s*44,145+z],[19,25,7,s*28,147+z],[61,24,6,s*23,143+z],[84,16,7,s*6,136+z]
    ],q.count(12,8,6),(p,u,v,j)=>{
      p.z+=u*u*(j<2?10:5)
      if(j===0)p.y+=u*13
    })
  }
  q.sphere(orange,0,88,133,34,25,23,q.count(14,9,6),q.count(8,5,4))
  q.block(patch,0,91,155,36,8,6)
}
function coast(q){
  brim(q,white,62,114,129,13)
  brim(q,orange,78,108,120,16)
  badge(q,-127,105)
  q.pipe(carbon,[[87,108,-72],[87,108,-124]],15,q.count(12,8,5))
  q.pipe(nickel,[[87,108,-109],[87,108,-128]],18,q.count(14,9,6))
  q.pipe(white,[[87,108,-129],[87,108,-132]],14,q.count(14,9,6))
  q.pipe(pip,[[87,108,-132],[87,108,-134]],9,q.count(12,7,5))
}

export function makeAnimalHat(quality,style){
  const q=new AnimalMesh(quality)
  const cover=[patrol,cloth,orange,panel,cloth,lead,linen,white][style]
  const rows=q.far?form.filter((_,i)=>[0,2,4,6].includes(i)):form
  q.rings(cover,rows.map(([y,r,b,z])=>[y,r,b,0,z]),q.count(25,15,9),(p,u,f,j)=>{
    p.y+=11*f*Math.max(0,1-j*.31)
  })
  if(q.high){
    const border=style===1||style===4||style===6?weave:steel
    for(const j of [1,3,5,7]){
      const a=j*tau/8,x=Math.sin(a),f=Math.cos(a)
      const seam=rows.slice(1,-1).map(([y,r,b,z],k)=>[x*(r+1.14),y+11*f*Math.max(0,1-(k+1)*.31),z-f*(b+1.14)])
      q.pipe(border,seam,1.677,5)
      q.stitch(white,seam.map(([u,y,v])=>[u+3.1*f,y,v+3.1*x]),.932,6.19)
    }
    if(style===1||style===4||style===6||style===7)q.sphere(border,0,168,12,10,5,10,10,4)
  }
  if(style===1)cap(q)
  else if(style===2)rescue(q)
  else if(style===4)wool(q)
  else if(style===6)scarf(q)
  else if(style===7)coast(q)
  else{
    brim(q,rubber,66,107,120,12)
    brim(q,style===5?lead:weave,76,110,123,12)
    if(style===3){
      lenses(q,true)
      q.pouch(panel,0,158,7,36,25,63)
    }else if(style===5){
      lenses(q,false)
      if(q.detail)q.pipe(white,[[0,122,-103],[0,150,-68],[0,164,-24],[0,165,47],[0,127,117]],9,8)
    }else{
      lenses(q,false)
      q.pouch(weave,0,166,4,44,17,86)
      q.block(pip,0,176,-16,17,4,21)
    }
  }
  if(style!==6&&style!==2){
    q.pouch(weave,0,96,125,86,37,15)
    q.block(patch,0,102,135,64,9,6)
    q.block(pip,0,91,136,38,4,5)
    if(q.detail&&style!==1&&style!==4)for(const s of sides){
      q.pipe(strap,[[s*36,90,116],[s*32,136,88],[s*24,162,32]],6,6)
    }
  }
  return q.finish()
}
