import * as T from 'three'
import {masonry} from './fabric.js'
import {cutVolume} from './stair-fit.js'
import {layer} from './bridges.js'
import {columns} from './walkway-columns.js'

const regions=[
  [-44.49,-38.8,-67.85,55.3,13.885,14.7],[-39.15,-11.95,-67.87,-62.26,13.88,14.71],
  [-17.57,-11.95,-78.4,-66.66,13.88,15.61],[-39.26,-29.02,19.2,24.82,13.88,14.72],
  [-19.25,28.2,19,33.11,14.65,15.50],[-29.36,-18.99,17.65,26.4,15.94,17.25],
  [-102.18,-98.42,-59.67,-30.86,12.08,13.65]
]
const c=Math.cos(.27053),s=Math.sin(.27053)
const at=(u,v,h)=>new T.Vector3(c*u-s*v,h,s*u+c*v)
const up=new T.Vector3(0,1,0)
const offset=(a,y)=>a.clone().addScaledVector(up,y)
const mix=(a,b,f)=>a.clone().lerp(b,f)
const white=0xdadfdd,steel=0x9ba5a7,bronze=0x585f61
function clearRoofs(parent){
  parent.traverse(mesh=>{
    if(!mesh.isMesh)return
    const g=mesh.geometry,p=g.attributes.position,path=new Uint8Array(p.count)
    const point=new T.Vector3(),inverse=mesh.matrixWorld.clone().invert()
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
      const {x,y,z}=point
      if(y<12.08||y>17.25)continue
      const u=c*x+s*z,v=c*z-s*x
      if(u>28.2||u< -102.18||v>55.3||v< -78.4)continue
      if(y>16.94&&y<16.99&&u>=-29.1&&u<=-19.5&&Math.abs(v-22)>3.05&&Math.abs(v-22)<4.31){
        point.y=16.122
        point.applyMatrix4(inverse)
        p.setXYZ(i,point.x,point.y,point.z)
        p.needsUpdate=true
      }
      for(const [left,right,near,far,lo,hi] of regions){
        if(u>=left&&u<=right&&v>=near&&v<=far&&y>=lo&&y<=hi){
          path[i]=1
          break
        }
      }
    }
    const index=g.index.array
    let next
    for(let i=0;i<index.length;i+=3){
      if(path[index[i]]&&path[index[i+1]]&&path[index[i+2]])next??=Array.from(index.subarray(0,i))
      else if(next)next.push(index[i],index[i+1],index[i+2])
    }
    if(next)g.setIndex(next)
  })
}
function canopy(section,route,options={}){
  const {frame,roof,glass,light}=section
  const {height=13.928,rise=.73,width=5.35,translucent=false,endSlope=0}=options
  const rails=route.map(([u,v],i)=>{
    const direction=(l,r)=>new T.Vector2(route[r][0]-route[l][0],route[r][1]-route[l][1]).normalize()
    const t=i===0?direction(0,1):direction(i-1,i)
    const n=i+1===route.length?t:direction(i,i+1)
    const x=(t.y+n.y)/(1+t.dot(n)),z=-(t.x+n.x)/(1+t.dot(n))
    const skew=i===route.length-1?endSlope:0
    return f=>at(u+f*width*(x+t.x*skew),v+f*width*(z+t.y*skew),height+rise*(1-4*f*f))
  })
  const transverse=[-.5,-.404,-.288,-.177,-.088,0,.088,.177,.288,.404,.5]
  for(let i=1;i<route.length;i++){
    const prev=rails[i-1],next=rails[i]
    const span=prev(0).distanceTo(next(0))
    const n=Math.max(2,Math.round(span/1.82))
    for(let j=1;j<transverse.length;j++){
      const l=transverse[j-1],r=transverse[j]
      const a=prev(l),b=next(l),p=next(r),q=prev(r)
      const glazing=translucent||l>=-.088&&r<=.088
      const target=glazing?glass:roof
      target.panel(a,b,p,q,glazing?0x819da6:0xe4e6df)
      if(j===1||j===10){
        const x=j===1?a:q,y=j===1?b:p
        frame.beam(x,y,.138,.166,white)
        frame.beam(offset(x,-.057),offset(y,-.057),.149,.021,steel)
      }
      if(j===5||j===7){
        frame.beam(a,b,.075,.106,steel)
        frame.beam(offset(a,.052),offset(b,.052),.097,.034,white)
      }
      for(let k=0;k<=n;k++){
        if(k===0&&i!==1)continue
        const x=mix(a,b,k/n),y=mix(q,p,k/n)
        const strong=k===0||k===n||k%3===0
        frame.beam(x,y,strong?.082:.039,strong?.125:.069,strong?white:steel)
      }
    }
    for(const sign of [-1,1]){
      const side=.409*sign
      const a=prev(side).setY(height+.046),b=next(side).setY(height+.046)
      frame.beam(a,b,.171,.196,white)
      const length=a.distanceTo(b)
      const count=Math.max(1,Math.round(length/3.85))
      for(let j=0;j<count;j++){
        const d=Math.min(.65,length*.3/count)/length
        const t=(j+.5)/count
        const l=mix(a,b,t-d),r=mix(a,b,t+d)
        frame.beam(offset(l,-.119),offset(r,-.119),.13,.052,steel)
        light.beam(offset(l,-.15),offset(r,-.15),.093,.014,0xfff0cc)
      }
    }
  }
}
function pool(section){
  const {frame,roof,glass,light}=section
  const bays=[-59.38,-57.4,-55.5,-53.35,-49.53,-45.64,-41.64,-39.77,-35.82,-31.67,-31.17]
  const middle=-100.277
  for(let i=1;i<bays.length;i++){
    const start=bays[i-1],end=bays[i]
    const raised=[2,4,6,9].includes(i)
    const a=at(middle-1.773,start,12.20),b=at(middle+1.773,start,12.20)
    const d=at(middle-1.773,end,12.20),e=at(middle+1.773,end,12.20)
    frame.beam(a,b,.131,.208,white)
    if(i===bays.length-1)frame.beam(d,e,.131,.208,white)
    for(const [x,y] of [[a,d],[b,e]]){
      frame.beam(x,y,.175,.202,white)
      frame.beam(offset(x,.098),offset(y,.098),.18,.032,steel)
      const l=offset(mix(x,y,.29),-.122),r=offset(mix(x,y,.71),-.122)
      light.beam(l,r,.077,.046,0xfff0d6)
    }
    if(!raised){
      roof.panel(d,e,b,a,0xe1e4dc)
      for(const f of [.25,.5,.75])frame.beam(mix(a,b,f),mix(d,e,f),.043,.056,steel)
    }else{
      const top=offset(mix(mix(a,b,.5),mix(d,e,.5),.5),1.29)
      for(const [x,y] of [[a,b],[b,e],[e,d],[d,a]]){
        frame.beam(x,top,.11,.091,white)
        const p=mix(x,top,.993),q=mix(y,top,.993)
        glass.panel(y,x,p,q,0x90b0b9)
        frame.beam(mix(x,top,.41),mix(y,top,.41),.041,.06,steel)
      }
    }
  }
}
function northernBays(section){
  const {roof,frame,glass}=section
  for(const side of [-1,1]){
    const u=-14.75+2.205*side
    for(const v of [-77.49,-72.97]){
      const base=side<0&&v< -76?12.332:11.305
      const a=at(u,v,base),b=at(u,v,14.698)
      frame.pipe(a,b,.161,white,16,true)
      frame.pipe(a,offset(a,.188),.179,bronze,16,true)
      frame.pipe(offset(b,-.17),b,.21,steel,16,true)
      roof.beam(a,b,.219,.219,white)
    }
    frame.beam(at(u,-72.97,14.6),at(u,-71.22,13.99),.136,.138,white)
  }
  for(let i=0;i<12;i++){
    const point=(index,top)=>{
      const f=index/12-.5
      return at(-14.75+5.35*f,-72.58,(top?14.67:13.928)+(top?.91:.73)*(1-4*f*f))
    }
    glass.panel(point(i,false),point(i+1,false),point(i+1,true),point(i,true),0x94b3c1)
    if(i%3===0)frame.beam(point(i,false),point(i,true),.068,.078,steel)
  }
}
function shoe(frame,foot,r,n){
  frame.pipe(offset(foot,-.03),offset(foot,.194),r+.020,bronze,n)
  frame.pipe(offset(foot,.185),offset(foot,.218),r+.026,steel,n,'top')
  frame.pipe(offset(foot,-.018),offset(foot,.052),r+.049,0x787f80,n,'top')
  for(const side of [-1,1]){
    const bolt=foot.clone().addScaledVector(at(1,0,0),side*(r+.034))
    frame.pipe(offset(bolt,.05),offset(bolt,.067),.012,0x555752,6,'top')
  }
}
function columnSleeves(section){
  const {frame}=section
  for(const [u,v,lo,h,r] of columns){
    const a=at(u,v,lo),b=at(u,v,h>16?16.128:h)
    section.posts.pipe(a,b,r+.013,white,18)
    shoe(frame,a,r+.013,18)
    frame.pipe(offset(b,-.16),b,r+.037,steel,18)
    frame.pipe(offset(b,-.12),b,r+.051,white,18,true)
    const high=h>16
    const y=high?16.11:h+.075
    const head=at(u,v,y)
    if(high){
      frame.beam(offset(head,-.088),at(u,v<22?18.51:25.44,16.25),.28,.216,white)
    }else if(h<12.2){
      frame.beam(offset(head,-.13),at(u< -100?-102.05:-98.51,v,12.18),.181,.155,white)
    }else{
      const x=h<14?u< -38.6&&v> -62.7: u>22.8&&v>24.7
      const beam=x?at(u+.42,v,h+.082):at(u,v+.42,h+.082)
      frame.beam(head.clone().multiplyScalar(2).sub(beam),beam,.34,.209,white)
    }
  }
}

function poolArcade(scene,campus,parent,maps){
  parent.traverse(o=>{
    if(!o.isMesh||!/^B365561835502063A0_0(10|29|43|48)\./.test(o.material.userData.detail||''))return
    cutVolume(o,p=>{
      const u=p.x*c+p.z*s,v=p.z*c-p.x*s
      return [u+93.48,-89.67-u,v+60.71,-10.85-v,p.y-9.108,12.48-p.y]
    })
  })
  const slab=layer(true),tile=layer(),posts=layer(true),glass=layer(true),lights=layer(true),wall=layer()
  const front=-93.38,rear=-89.72,near=-60.62,far=-10.875
  const height=9.114,top=12.48
  const begin=at(front,near,height),end=at(front,far,height)
  const l=at(rear,near,height),r=at(rear,far,height)
  tile.panel(begin,end,r,l,0xc7c2b6)
  tile.panel(begin,offset(begin,-.34),offset(end,-.34),end,0xb5ab9f)
  tile.panel(l,r,offset(r,-.34),offset(l,-.34),0xb5ab9f)
  const p=at(front,near,top),q=at(front,far,top),a=at(rear,near,top),b=at(rear,far,top)
  slab.panel(p,a,b,q,0xe7dfcc)
  wall.panel(l,r,b,a,0xffede3)
  wall.panel(at(rear,near-.06,9.09),l,a,at(rear,near-.06,top+.06),0xf9e9df)
  posts.beam(at(rear-.02,near,9.199),at(rear-.02,far,9.199),.103,.175,0x74665b)
  posts.beam(at(rear-.035,near,12.351),at(rear-.035,far,12.351),.143,.264,0x9e8b75)
  wall.panel(r,at(-91.725,far,height),at(-91.725,far,top),b,0xfbeee6)
  const brick=maps.brick?masonry(maps):new T.MeshLambertMaterial({vertexColors:true})
  brick.side=T.DoubleSide
  wall.mesh(campus,brick,'Shaw / gallery walls')
  posts.beam(at(front,near,top),at(front,far,top),.147,.123,0xc8b8a4)
  posts.beam(at(front,near,13.991),at(front,far,13.991),.166,.077,0xa79480)
  const grid=[-60.21,-53.29,-46.21,-39.2,-32.19,-25.18,-18.17,-11.35]
  const channel=(d,v,y=.004)=>at(front+d,v,height+y)
  tile.panel(channel(.014,near),channel(.014,far),channel(.119,far),channel(.119,near),0x909598,140)
  for(const d of [.014,.119])posts.beam(channel(d,near),channel(d,far),.012,.009,steel)
  for(const v of grid){
    posts.beam(channel(.014,v),channel(.119,v),.026,.008,bronze)
    const foot=at(-92.956,v,height),head=at(-92.956,v,top)
    slab.pipe(foot,head,.256,0xbdb9ae,16,true)
    shoe(posts,foot,.256,16)
    posts.pipe(offset(head,-.128),head,.297,0xb1a898,16,true)
    posts.beam(at(front+.06,v,top-.057),at(rear,v,top-.057),.174,.114,0xd1c9bb)
  }
  for(let i=0;i<grid.length-1;i++){
    const start=grid[i],span=grid[i+1]-start
    const point=(d,y,u=-89.821)=>at(u,start+d,y)
    const edge=.36,width=span-edge*2
    const high=i===0||i===6
    const y=high?10.92:9.84
    const tone=i%2?0x516775:0x416170
    const lower=point(edge,y),upper=point(span-edge,11.97)
    glass.panel(lower,point(span-edge,y),upper,point(edge,11.97),tone)
    for(const h of [y,11.68,11.97])posts.beam(point(edge,h),point(span-edge,h),.089,.071,0x594e46)
    posts.beam(point(edge,y-.05,-89.865),point(span-edge,y-.05,-89.865),.196,.092,0x908d81)
    for(let j=0;j<=6;j++){
      const z=edge+j*width/6
      posts.beam(point(z,y),point(z,11.97),.064,.083,0x524940)
    }
    for(let j=1;j<=7;j++){
      const v=start+span*j/8
      posts.beam(at(front+.07,v,top-.01),at(rear,v,top-.01),.039,.038,0xb4ad9f)
    }
    for(let j=0;j<2;j++){
      const v=(.25+j*.5)*span
      posts.beam(point(v-.676,top-.048,-91.53),point(v+.676,top-.048,-91.53),.179,.082,steel)
      lights.beam(point(v-.584,top-.096,-91.53),point(v+.584,top-.096,-91.53),.116,.018,0xffefcb)
    }
  }
  const common={side:T.DoubleSide,vertexColors:true}
  slab.mesh(campus,new T.MeshLambertMaterial(common),'Shaw / arcade structure')
  posts.mesh(scene,new T.MeshStandardMaterial({...common,roughness:.42,metalness:.21}),'Shaw / mullions')
  lights.mesh(scene,new T.MeshBasicMaterial({...common,toneMapped:false}),'Shaw / arcade lights',false)
  const glazing=new T.MeshStandardMaterial({...common,metalness:.69,roughness:.17,envMapIntensity:1.32})
  glass.mesh(scene,glazing,'Shaw / recessed glazing',false)
  const deck=new T.MeshStandardMaterial({...common,map:maps.stone??null})
  deck.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      #ifdef USE_MAP
        vec2 cell=vMapUv/.612;
        vec2 w=fwidth(cell)*.67+.0001;
        if(vMapUv.x>130.){
          float slot=abs(fract(vMapUv.x/.023+.5)-.5)*.023;
          float openSlot=1.-smoothstep(.006-.612*w.x,.006+.612*w.x,slot);
          float margin=1.-smoothstep(.036-.612*w.y,.036+.612*w.y,abs(vMapUv.y-.0525));
          float join=abs(fract(vMapUv.x/.92+.5)-.5)*.92;
          float gap=1.-smoothstep(.003-.612*w.x,.003+.612*w.x,join);
          float detail=1.-smoothstep(.009,.026,max(w.x,w.y));
          diffuseColor.rgb*=mix(.64,1.16-.94*openSlot*margin,detail)*(1.-.63*gap);
        }else{
          vec2 edge=1.-smoothstep(vec2(.004)-w,vec2(.004)+w,abs(fract(cell+.5)-.5));
          diffuseColor.rgb*=1.-.41*max(edge.x,edge.y)*(1.-smoothstep(.025,.18,max(w.x,w.y)));
        }
      #endif
    `)
  }
  tile.mesh(campus,deck,'Shaw / arcade paving')
  return texture=>{glazing.envMap=texture;glazing.needsUpdate=true}
}

export function walkways(scene,campus,maps={}){
  const parent=campus.children.find(g=>g.name.startsWith('B3655618355'))
  if(!parent)return
  clearRoofs(parent)
  const reflect=poolArcade(scene,campus,parent,maps)
  const section={posts:layer(true),frame:layer(true),roof:layer(true),glass:layer(true),light:layer(true)}
  canopy(section,[[-14.75,-72.98],[-14.75,-65.03],[-41.69,-65.03],[-41.65,50.18]],{endSlope:-1.377})
  canopy(section,[[-14.75,-78.27],[-14.75,-72.0]],{height:14.67,rise:.91})
  canopy(section,[[-39,21.985],[-29.14,21.985]])
  canopy(section,[[-29.25,21.98],[-19.02,21.98]],{height:16.065,rise:1.102,width:8.51,translucent:true})
  canopy(section,[[-19.13,21.98],[25.49,21.89],[25.49,32.98]],{height:14.701,width:5.36})
  pool(section)
  northernBays(section)
  columnSleeves(section)
  const common={vertexColors:true,side:T.DoubleSide}
  const metal=new T.MeshStandardMaterial({...common,roughness:.38,metalness:.24})
  section.frame.mesh(scene,metal,'Podium / canopy fittings')
  section.posts.mesh(campus,metal,'Podium / column sleeves')
  section.roof.mesh(campus,new T.MeshLambertMaterial(common),'Podium / barrel canopies')
  section.glass.mesh(campus,new T.MeshPhongMaterial({...common,shininess:87,transparent:true,opacity:.56,depthWrite:false}),'Podium / skylights',false)
  section.light.mesh(scene,new T.MeshBasicMaterial({...common,toneMapped:false}),'Podium / canopy lights',false)
  return reflect
}
