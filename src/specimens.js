import {leafLight} from './botany.js'
import * as T from 'three'
import {maps} from './maps.js'
import {meadow} from './paving.js'

const Y=new T.Vector3(0,1,0)
const v=(x,y,z)=>new T.Vector3(x,y,z)
const polar=(a,d,y)=>v(d*Math.cos(a),y,d*Math.sin(a))
const tau=Math.PI*2

function branching(trace,wood){
  const pos=[],normal=[],uv=[],color=[],indices=[]
  function limb(points,rad,thin,steps,n,age){
    if(age&&wood)return
    const curve=new T.CatmullRomCurve3(points)
    if(age&&trace){
      trace.push(Array.from({length:2*steps+1},(_,i)=>{
        const t=i/(2*steps)
        return [...curve.getPoint(t).toArray(),thin+(rad-thin)*Math.pow(1.-t,1.18)]
      }))
      return
    }
    const start=pos.length/3
    const length=curve.getLength()
    const around=Math.max(1,Math.round((rad+thin)*Math.PI/.63))
    let last=null
    for(let j=0;j<=steps;j++){
      const t=j/steps
      const p=curve.getPoint(t),axis=curve.getTangent(t)
      const r=thin+(rad-thin)*Math.pow(1.-t,1.18)
      const ref=Math.abs(axis.y)>.9?v(1,0,0):Y
      const side=last?last.clone().addScaledVector(axis,-last.dot(axis)).normalize():axis.clone().cross(ref).normalize()
      const turn=axis.clone().cross(side)
      last=side
      for(let k=0;k<=n;k++){
        const a=tau*k/n
        const q=side.clone().multiplyScalar(Math.cos(a)).addScaledVector(turn,Math.sin(a))
        const ridge=(Math.sin(a*3+t*4)+.62*Math.sin(a*7-t*3)+.37*Math.sin(a*13+t*1.6))*.051
        const width=r*(1.+ridge)
        const base=age?.7+.32*t+ridge:1.04+ridge
        pos.push(p.x+q.x*width,p.y+q.y*width,p.z+q.z*width)
        normal.push(q.x,q.y,q.z)
        color.push(base*.447,base*.438,base*.363)
        uv.push(around*k/n,t*length/.87)
        if(j>0&&k>0){
          const c=start+j*(n+1)+k
          indices.push(c-n-2,c-n-1,c,c-n-2,c,c-1)
        }
      }
    }
  }
  function add(parent,name){
    const g=new T.BufferGeometry()
    for(const [k,list,n] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['color',color,3]])g.setAttribute(k,new T.Float32BufferAttribute(list,n))
    g.setIndex(indices)
    const m=new T.MeshStandardMaterial({map:maps.bark,vertexColors:true,roughness:1,bumpMap:maps.bark,bumpScale:.012})
    m.name='Rough bark'
    const mesh=new T.Mesh(g,m)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.name=name
    parent.add(mesh)
  }
  return {limb,add}
}
function crowns(){
  const all=[[],[],[],[]],leaf=new T.Object3D()
  function spray(index,base,axis,size,tint,tilt){
    const dir=axis.clone().normalize()
    leaf.quaternion.setFromUnitVectors(Y,dir)
    leaf.rotateY(tilt)
    leaf.scale.set(size,size*.974,size)
    leaf.position.copy(base).addScaledVector(dir,size*.482)
    leaf.updateMatrix()
    all[index].push([leaf.matrix.clone(),tint])
  }
  function add(parent){
    all.forEach((list,i)=>{
      if(!list.length)return
      const m=new T.MeshLambertMaterial({map:[maps.banyan,maps.leaf,maps.hibiscus,maps.sprig||maps.leaf][i],side:T.DoubleSide,alphaTest:.394,alphaToCoverage:true})
      m.name=['Ficus','Leaves','Hibiscus','Young shoots'][i]
      leafLight(m,.622)
      const g=new T.PlaneGeometry(1,1,2,2)
      const pos=g.attributes.position
      for(let j=0;j<pos.count;j++)pos.setZ(j,Math.abs(pos.getX(j))*.233-.127*(pos.getY(j)+.5)**2)
      g.computeVertexNormals()
      const mesh=new T.InstancedMesh(g,m,list.length)
      mesh.name=m.name+' · sprays'
      list.forEach(([matrix,color],k)=>{mesh.setMatrixAt(k,matrix);mesh.setColorAt(k,color)})
      mesh.castShadow=mesh.receiveShadow=true
      parent.add(mesh)
    })
  }
  return {spray,add}
}

export function specimens(scene,solid,touch,wood,trace){
  let seed=131231212
  const rnd=()=>{seed=48271*seed%2147483647;return seed/2147483647}
  const offset=s=>v(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(s)
  const hardwood=branching(trace,wood),twigs=branching(trace,wood),canopy=crowns()
  function tree(x,z,height,width,span,fig=false){
    const p=v(x,meadow-.13,z)
    const fork=p.clone().add(v(fig?.32:-.42,height*.137,.26))
    const lean=p.clone().lerp(fork,.47).add(offset(.19))
    hardwood.limb([p,lean,fork],span*1.31,span*.83,9,24,true)
    for(let i=0;i<13;i++){
      const ang=i*tau/13+rnd()*.17
      const neck=p.clone().lerp(fork,.17+rnd()*.185).add(polar(ang,span*.64,.018))
      const root=p.clone().add(polar(ang,span*(1.375+rnd()*.296),.167))
      const tail=root.clone().add(polar(ang+.52*rnd(),.58+rnd()*.65,-.35))
      twigs.limb([neck,root,tail],span*.267,.021,5,7,true)
    }
    function foliage(pt,dir,reach,shade){
      const sprays=fig?13:10
      for(let k=0;k<sprays;k++){
        const a=rnd()*tau,up=rnd()*1.45-.51,dist=Math.sqrt(rnd())*reach
        const d=polar(a,Math.sqrt(1-up*up),up).addScaledVector(dir,.33).normalize()
        const base=pt.clone().addScaledVector(dir,-.035-.091*dist)
        const rise=(base.y-meadow)/height
        const edge=Math.hypot(base.x-x,base.z-z)/width
        const sky=Math.min(1,Math.max(0,.78*rise+.67*edge-.35))
        const light=(.579+rnd()*.569+.158*up)*shade*(.364+sky*.819)
        const tint=new T.Color(fig?.555:.81,fig?.655:.82,fig?.78:.967).multiplyScalar(light)
        const size=((fig?.83:.66)+rnd()*.527)*Math.sqrt(reach),turn=tau*rnd()
        if(!touch||k<(fig?8:6)){
          const kind=fig?(k%4===0?1:0):k===3&&sky>.39?1:3
          canopy.spray(kind,base,d,size,tint,turn)
        }
      }
    }
    const limbs=fig?10:8
    for(let i=0;i<limbs;i++){
      const a=i*2.39996+.24+rnd()*.43
      const base=fork.clone().lerp(lean,rnd()*.35)
      const r=span*(.41+rnd()*.23)
      const axis=i===0?height*.764:height*((fig?.427:.39)+rnd()*(fig?.224:.312))
      const spread=i===0?width*.19:width*(.327+rnd()*.247)
      const branch=p.clone().add(polar(a,spread,axis))
      const shoulder=base.clone().lerp(branch,.37).add(polar(a+.7,.15,fig?.35:.84))
      const middle=base.clone().lerp(branch,.69).add(offset(1.12))
      twigs.limb([base,shoulder,middle,branch],r,r*.29,9,11,true)
      if(fig&&i%2===1){
        const root=shoulder.clone().add(polar(a,.134,-.15))
        const end=p.clone().add(polar(a,span*1.127,.11))
        twigs.limb([root,root.clone().lerp(end,.29).add(offset(.24)),end],.084,.125,6,7,true)
      }
      for(let j=0;j<6;j++){
        const spreadAngle=a+(j-2.5)*.54+rnd()*.37
        const start=j===0?middle:j===1?middle.clone().lerp(branch,.47):branch.clone()
        const dist=width*(.16+rnd()*.25)
        const up=j===0?-.041:.028+rnd()*.17
        const end=start.clone().add(polar(spreadAngle,dist,up*height+.39))
        const elbow=start.clone().lerp(end,.47).add(offset(.92))
        twigs.limb([start,elbow,end],r*(j===0?.39:.278),r*.086,5,7,false)
        for(let k=0;k<6;k++){
          const ray=spreadAngle+(k-2.5)*.53+rnd()*.28
          const out=polar(ray,.5+rnd()*1.52,rnd()*1.72-.41)
          const reach=width*(.101+rnd()*.102)
          const origin=k===0?elbow:k<=2?elbow.clone().lerp(end,.64):end
          const tip=origin.clone().add(out)
          const mid=origin.clone().lerp(tip,.6).add(offset(.45))
          twigs.limb([origin,mid,tip],r*.123,.0082,3,4,false)
          foliage(tip,out.normalize(),reach,.49+.64*(tip.y-meadow)/height)
        }
      }
    }
  }
  tree(-14.72,55.18,16.18,9.31,.434)
  tree(5.06,54.78,12.10,6.94,.515,true)
  if(trace)return
  const branches=new T.Group()
  branches.name='Veteran trees · crown'
  twigs.add(branches,'Veteran trees · branches and roots')
  canopy.add(branches)
  scene.add(branches)
  if(wood)solid.add(wood)
  else hardwood.add(solid,'Veteran trees · trunks')
  const shoots=branching(),flowers=crowns(),size=.55
  for(const [x,z] of [[12.18,63.1],[12.18,82.54],[-24.72,95.77],[-24.72,78.72]]){
    const root=v(x,meadow,z)
    for(let j=0;j<4;j++){
      const mid=root.clone().addScaledVector(polar(j*1.57,.17,.84),size)
      const tip=root.clone().addScaledVector(polar(j*1.57,.35,1.76+rnd()*.63),size)
      shoots.limb([root,mid,tip],.025*size,.006*size,5,5,false)
      for(let k=0;k<26;k++){
        const axis=polar(k*2.4,.39,rnd()*.77).normalize()
        flowers.spray(k%7===0?2:0,tip.clone().add(offset(.94*size)),axis,(.55+rnd()*.42)*size,new T.Color(.74,.9,.67),tau*rnd())
      }
    }
  }
  shoots.add(scene,'Perimeter · stems')
  flowers.add(scene)
}
