import * as T from 'three'
import {leafLight} from './botany.js'

const edge=[[112.513,-185.764],[111.288,-187.792],[109.611,-190.066],[107.531,-192.309]]
const rim=[[109.695,-194.439],[108.994,-195.182],[107.997,-196.11],[106.821,-197.136],[105.781,-197.945],[104.228,-199.016],[103.28,-199.673]]
const tau=Math.PI*2
const up=new T.Vector3(0,1,0)
const metal=0x5b5b59

function rod(b,p,q,r,tint,label='frame',last=r){
  const group=b.zone.layer(label)
  const vec=q.clone().sub(p)
  const u=vec.clone().cross(up)
  if(u.lengthSq()<.0001)u.set(1,0,0)
  u.normalize()
  const v=vec.clone().cross(u).normalize()
  const len=vec.length()
  let initial,end
  for(let k=0;k<=3;k++){
    const dir=u.clone().multiplyScalar(Math.cos(k*tau/3)).addScaledVector(v,Math.sin(k*tau/3))
    const a=p.clone().addScaledVector(dir,r),c=q.clone().addScaledVector(dir,last)
    if(k)group.face(initial,a,c,end,tint,[0,0,r*2,0,r*2,len,0,len])
    initial=a;end=c
  }
}

function fence(b,i,rng){
  const length=b.length,w=length-.19,x=length*.5,tips=[]
  b.box('pier/solid',.025,8.89,.156,.241,8.441,.326,0xb9b19f)
  b.box('pier',.018,12.968,.242,.273,.272,.26,0xc5bdb0)
  if(i===3)b.box('pier/solid',length+.016,8.962,.154,.223,8.488,.309,0xb4b0a4)
  for(const top of [7.817,10.999]){
    b.box('frame/solid',x,top-.76,.094,w+.087,1.57,.115,0x262523)
    for(let j=0;j<3;j++){
      const at=x+(j-1)*w/3
      b.glass(at,top-.737,.163,w/3-.036,1.411,0x758181,93+i*5+j,93.93+i*5+j)
      b.box('frame',at+w/6,top-.737,.17,.038,1.439,.067,0x604f46)
    }
    b.box('stone',x,top-1.48,.157,w+.121,.108,.194,0xd0bbaa)
    b.box('frame',x,top-.032,.153,w+.094,.092,.149,0x614e43)
    b.box('pier/solid',x,top-.737,.197,.147,1.545,.237,0xdad7cd)
  }
  for(const h of [5.124,9.093,12.932]){
    b.box('frame/solid',x,h,.344,length+.076,.064,.067,0x555859)
    b.box('frame',x,h+.013,.381,length,.009,.012,0xbdbab3)
  }
  for(const sign of [-1,1]){
    const z=sign>0?.352:.346
    for(let y=4.96-length;y<=13;y+=.239){
      const a=Math.max(0,5.124-y),c=Math.min(length,12.932-y)
      if(c-a<.007)continue
      rod(b,b.at(sign===1?a:length-a,y+a,z),b.at(sign===1?c:length-c,y+c,z),.0052,metal)
    }
  }
  for(let j=0;j<5;j++){
    const offset=1.527*j+5.18
    const phase=rng()*tau
    let prev
    for(let k=0;k<=17;k++){
      const u=k/17,at=u*length
      const y=offset+.366*Math.sin(phase+u*3.46)+.123*Math.sin(8.43*u+phase*2)+rng()*.124
      const p=b.at(at,y,.387+rng()*.058)
      if(prev)rod(b,prev,p,.0066+(17-k)*.00062,0x8b7567,'trail')
      tips.push([at,y,p])
      prev=p
    }
  }
  return tips
}
function blades(){
  const g=new T.PlaneGeometry(.372,1,2,3)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),t=p.getY(i)+.5
    p.setXYZ(i,u+.061*t*t,t*.897,.71*t-.726*t*t-.408*Math.abs(u)*Math.sin(3.13*t))
  }
  g.computeVertexNormals()
  return g
}

export function greenWall(d,scene,maps,mobile){
  let seed=70121
  const rng=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  d.palette.trail=new T.MeshLambertMaterial({vertexColors:true,map:maps.bark})
  d.palette.trail.name='Woody stems'
  const shoots=[[],[]],pose=new T.Object3D()
  const grow=(b,p,q,size,side,rot,shade)=>{
    pose.position.copy(p)
    pose.quaternion.setFromUnitVectors(up,q.clone().sub(p).normalize())
    pose.rotateY(rot)
    if(side)pose.position.addScaledVector(up.clone().applyQuaternion(pose.quaternion),size*.48)
    pose.scale.setScalar(size)
    pose.updateMatrix()
    shoots[side].push([pose.matrix.clone(),new T.Color(.761*shade,.857*shade,.925*shade)])
  }
  for(let i=1;i<edge.length;i++){
    const b=d.axis(...edge[i-1],...edge[i])
    const tips=fence(b,i,rng)
    for(let j=0;j<14;j++){
      const [x,y,p]=tips[Math.floor((j+rng())*tips.length/14)]
      const tilt=.442+rng()*.156
      const q=b.at(x+.5*rng()-.25,y+.434*rng()-.211,tilt)
      grow(b,p,q,.36+rng()*.289,1,rng()*tau,.819+rng()*.381)
    }
  }
  for(let i=1;i<rim.length;i++){
    const b=d.axis(...rim[i-1],...rim[i]),w=b.length
    b.box('stone',w/2,13.344,-.098,w+.038,.046,.365,0xc3bdb4,'FLRT')
    b.box('stone/solid',w/2,5.043,.531,w+.063,.416,1.057,0x97867c)
    b.box('pier',w/2,5.273,.549,w+.056,.066,1.101,0xb4a898)
    b.post('frame/solid',.014,5.77,1.064,.035,1.412,0xb8bbb9,8)
    for(const h of [5.269,6.442])b.box('frame/solid',w/2,h,1.064,w+.091,.044,.049,0xb9bfc2)
    const count=Math.round(w/.156)
    for(let j=1;j<count;j++)b.box('frame',j*w/count,5.849,1.064,.024,1.181,.022,0xb7b9b6,'FRLB')
    const height=[0,7.624,8.1,7.463,6.647,4.808,3.471][i]
    const bark=0x726154
    const trunk=b.at(w*.428,5.145,.423)
    let prev=trunk
    for(let j=1;j<=9;j++){
      const h=height*j/9
      const p=b.at(w*(.52+.135*Math.sin(2*h)),5.247+h,.387+rng()*.197)
      rod(b,prev,p,.071-.006*j,bark,'trail',.065-.006*j)
      for(let k=0;k<5;k++){
        const z=.681+.403*rng()
        const x=(.17+.744*rng())*w
        const y=5.134+h+.543*rng()-.255
        const q=b.at(x,y,z)
        rod(b,p,q,.022,0x8f7a62,'trail',.007)
        const twig=b.at(x+rng()-.459,y-.41-rng()*.332,z+.244)
        grow(b,q,twig,.696+rng()*.54,1,tau*rng(),.454+.55*rng())
        for(let m=0;m<7;m++){
          const side=rng()-.51
          const length=.179+rng()*.248
          const end=b.at(x+.43*side,y-length*.828,z+.038+rng()*.163)
          const angle=side*2.93+.51*rng()
          const shade=.804+.944*rng()
          if(!mobile||m<3)grow(b,q,end,length,0,angle,shade)
        }
      }
      prev=p
    }
  }
  for(const [i,items] of shoots.entries()){
    const mat=leafLight(new T.MeshLambertMaterial({map:i?maps.banyan:maps.pendant,side:T.DoubleSide,alphaTest:.422}),.539)
    mat.name=i?'Sheltered sprays':'Pendulous foliage'
    const mesh=new T.InstancedMesh(i?new T.PlaneGeometry(1,1):blades(),mat,items.length)
    items.forEach(([matrix,c],k)=>{mesh.setMatrixAt(k,matrix);mesh.setColorAt(k,c)})
    mesh.name='Realink · '+mat.name
    mesh.receiveShadow=mesh.castShadow=true
    scene.add(mesh)
  }
}
