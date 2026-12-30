import * as T from 'three'

const deck=11.383
const {PI,sin,cos}=Math
const settings=[
  [-130.98,116.14,1.194,.07],[-130.87,118.63,1.196,-.04],
  [-125.96,115.16,1.311,.06],[-123.16,115.2,1.301,-.14],
  [-118.94,117.22,1.378,.01],[-115.87,117.21,1.37,-.07],[-112.85,117.18,1.356,.12],
  [-109.78,117.19,1.353,-.04],[-106.76,117.2,1.36,.08],[-103.75,117.2,1.361,-.02]
]
const aluminum=new T.Color(0xa4b1ae),base=new T.Color(0x384344),lacquer=new T.Color(0x435757)
const slats=[0xe1bea1,0xe6caad,0xe8ceae,0xe3c3a4].map(n=>new T.Color(n))
const shades=[0x157667,0x157b70,0x13786a,0x1d8076].map(n=>new T.Color(n))
const binding=new T.Color(0x175f59)

function parasol(at,radius,offset,metal,cloth){
  const angle=offset+.13
  const hub=at(0,2.344,0)
  const pole=(lo,hi,r,s,shade,n=9)=>metal.strip(at(0,lo,0),at(0,hi,0),r,s,n,shade)
  pole(.74,2.776,.028,.027,aluminum)
  pole(1.064,1.146,.036,.036,base)
  pole(2.308,2.386,.058,.048,base)
  pole(2.741,2.805,.082,.05,base)
  metal.ring(at(0,2.805,0),0,.05,8,aluminum)
  function radial(i){
    const a=angle+i*PI/4
    return (t,h)=>at(cos(a)*radius*t,h,sin(a)*radius*t)
  }
  for(let j=0;j<8;j++){
    const left=radial(j),right=radial(j+1)
    const a=left(.04,2.767),b=right(.04,2.767)
    const c=left(1,2.197),d=right(1,2.197)
    metal.strip(left(.027,2.743),left(1,2.176),.012,.013,5,aluminum)
    metal.strip(hub,left(.385,2.534),.009,.009,4,aluminum)
    const color=shades[(j+Math.round(offset*1000))&3]
    for(let k=0;k<3;k++){
      const edge=(u,t)=>{
        const sag=Math.sin(t*PI)*.054
        const p=a.clone().lerp(b,t).lerp(c.clone().lerp(d,t),u)
        p.y-=sag*u
        return p
      }
      const u=k/3,v=(k+1)/3
      const p=edge(1,u),q=edge(1,v)
      cloth.panel(edge(0,u),edge(0,v),q,p,color)
      cloth.panel(p,q,q.clone().setY(q.y-.066),p.clone().setY(p.y-.066),binding)
    }
  }
}

function seating(x,z,radius,angle,solid,wood,metal,cloth){
  const at=(u,h,v)=>new T.Vector3(x+cos(angle)*u-sin(angle)*v,deck+h,z+sin(angle)*u+cos(angle)*v)
  function disk(y,r,h,color,n){
    solid.strip(at(0,y,0),at(0,y+h,0),r,r,n,color)
    solid.ring(at(0,y+h,0),0,r,n,color)
  }
  disk(.003,.273,.054,base,14)
  solid.strip(at(0,.04,0),at(0,.716,0),.064,.061,10,lacquer)
  solid.strip(at(0,.619,0),at(0,.715,0),.066,.184,10,lacquer)
  disk(.709,.431,.046,base,20)
  wood.ring(at(0,.758,0),.027,.421,20,slats[2])
  metal.ring(at(0,.763,0),.021,.073,10,aluminum)
  parasol(at,radius,angle,metal,cloth)
  for(const sign of [-1,1]){
    const away=sign<0?.665:.691
    const atSeat=(u,h,v)=>at(sign*(away+v),h,u+sign*angle*.37)
    for(const k of [-1,1]){
      for(const t of [-1,1]){
        const foot=atSeat(.206*k,.003,.202*t)
        const mid=atSeat(.181*k,.429,.169*t)
        metal.strip(foot,mid,.015,.017,5,lacquer)
        if(t===1)metal.strip(mid,atSeat(.185*k,.839,.258),.017,.017,5,lacquer)
      }
      metal.strip(atSeat(k*.184,.402,-.189),atSeat(k*.184,.402,.176),.021,.021,5,lacquer)
    }
    const board=(v,h,slope,w,thick,color)=>{
      const dir=Math.cos(slope),rise=Math.sin(slope)
      const edge=(u,t,d)=>atSeat(u,h+t*rise-d*dir,v+t*dir+d*rise)
      const l=w*.5,a=edge(-.219,-l,0),b=edge(.219,-l,0),c=edge(.219,l,0),d=edge(-.219,l,0)
      wood.panel(a,b,c,d,color)
      wood.panel(a,b,edge(.219,-l,thick),edge(-.219,-l,thick),slats[0])
      wood.panel(b,c,edge(.219,l,thick),edge(.219,-l,thick),slats[0])
      wood.panel(d,a,edge(-.219,-l,thick),edge(-.219,l,thick),slats[0])
    }
    for(let j=0;j<5;j++)board((j-2)*.081,.454,0,.075,.026,slats[(j+1)%4])
    for(let j=0;j<3;j++)board(.186+j*.017,.628+j*.083,1.368,.074,.024,slats[j])
  }
}

export function podiumSeating(scene,campus,maps,batch){
  const support=new T.Group(),shade=new T.Group()
  support.rotation.y=shade.rotation.y=-.27053
  support.name='G · patio furniture'
  shade.name='G · parasols'
  const solid=batch(),wood=batch(),metal=batch(),cloth=batch()
  for(const args of settings)seating(...args,solid,wood,metal,cloth)
  const steel=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.45,metalness:.31})
  const canvas=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const oak=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,map:maps.wood,roughness:.76})
  const faces=solid.mesh(support,steel,'G · table bases',true)+wood.mesh(support,oak,'G · timber seating',true)+
    metal.mesh(support,steel,'G · tubing',true)+cloth.mesh(shade,canvas,'G · canvas',true)
  scene.add(shade)
  campus.add(support)
  return faces
}
