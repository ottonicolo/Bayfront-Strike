import * as T from 'three'
import {leafLight} from './botany.js'

const rows=[
  ['Tunnel avenue',[
    [174.643,-168,9.495,2.374,0.045,-0.065],[173.664,-158.8,9.006,2.608,0.052,0.002],
    [172.685,-149.6,8.679,2.653,0.036,-0.075],[171.707,-140.4,8.009,2.681,0.054,-0.047],
    [169.177,-131.2,7.487,2.651,0.071,-0.021],[166.198,-122,7.184,2.395,0.064,-0.04],
    [163.219,-112.8,7.177,2.327,0.037,-0.01],[160.24,-103.6,7.168,2.24,0.02,0.018],
    [155.984,-94.4,7.156,2.279,0.013,0.003],[151.691,-85.2,7.006,2.519,0.028,-0.016],
    [147.398,-76,6.848,2.592,0.009,0.004],[143.104,-66.8,6.805,2.261,0.014,-0.001]
  ]],
  ['North verge',[
    [-87,-158.595,10.969,2.118],[-80,-158.665,10.983,1.895],[-74,-159.49,11.035,2.206],
    [-65,-160.727,10.989,2.119],[-54,-162.785,10.28,2.557],[-47,-164.701,10.215,1.894],
    [-41,-166.343,10.327,2.38],[-33,-169.41,10.257,2.251]
  ]],
  ['North ramp',[
    [25,-204.95,8.361,2.334],[33,-212.31,8.103,2.402],[40,-218.75,7.804,2.771],
    [45,-223.39,7.77,2.4]
  ]],
  ['West rise',[
    [-147.163,-154,9.887,2.727],[-145.774,-147.8,10.006,3.019],[-147.748,-141.6,9.806,3.198],
    [-148.408,-135.4,9.752,3.743],[-152.928,-129.2,9.486,3.201],[-152.267,-123,9.364,3.409],
    [-155.197,-116.8,9.349,2.534],[-156.303,-110.6,9.32,3.772],[-155.981,-104.4,9.305,3.169],
    [-156.441,-98.2,9.258,3.542],[-161.705,-92,8.889,4.035],[-161.61,-85.8,8.86,3.604],
    [-163.884,-79.6,8.642,2.754],[-158.728,-167,4.879,2],[-161.144,-157.9,5.053,2.15],
    [-157.542,-148.8,7.399,3.962],[-161.083,-139.7,6.408,3.412],[-165.672,-130.6,4.869,3.442],
    [-163.967,-121.5,7.075,3.48],[-169.315,-112.4,4.951,3.901],[-167.779,-103.3,6.965,3.903],
    [-172.142,-94.2,5.522,3.627]
  ]],
  ['West bank',[
    [-165.903,-73.4,8.468,3.539],[-166.938,-67.2,8.322,2.604],[-168.075,-61,8.38,3.362],
    [-168.21,-54.8,8.357,3.818],[-172.053,-48.6,8.01,3.524],[-170.126,-42.4,7.8,3.583],
    [-174.763,-36.2,7.73,3.169],[-176.203,-30,7.742,3.003],[-178.437,-23.8,7.463,3.618],
    [-179.114,-17.6,7.263,3.615],[-181.817,-11.4,7.181,3.146],[-180.158,-5.2,6.4,3.912],
    [-186.086,1,12.011,3.943],[-187.67,7.2,11.343,2.821],[-173.918,-85.1,5.806,4.16],
    [-179.43,-76,7.285,3.292],[-179.502,-66.9,8.493,3.997],[-179.793,-57.8,8.389,3.832],
    [-182.68,-48.7,9.128,3.421],[-187.257,-39.6,9.981,3.269],[-189.414,-30.5,10.123,3.767],
    [-187.85,-21.4,11.178,4.13],[-195.576,-12.3,14.351,3.456],[-199.151,-3.2,15.646,3.907]
  ]],
  ['West bend',[
    [-191.743,13.4,14.794,3.416],[-197.257,19.6,15.515,3.186],[-200.47,25.8,15.291,2.883],
    [-205.552,32,14.438,3.065],[-211.083,38.2,11.16,4.101],[-216.764,44.4,10.578,2.689],
    [-224.003,50.6,8.704,4.039],[-232.324,56.8,6.477,2.728],[-235.061,63,5.706,3.584],
    [-243.361,69.2,5.67,2.543],[-250.048,75.4,6.217,4.054],[-253.568,81.6,5.315,3.673],
    [-258.967,87.8,5.658,3.726],[-264.641,94,5.146,2.87],[-270.853,100.2,4.797,3.05],
    [-199.799,5.9,15.524,3.29],[-206.321,15,15.459,3.537],[-215.343,24.1,15.006,3.28],
    [-220.693,33.2,14.516,3.16],[-228.96,42.3,12.586,3.7],[-241.549,51.4,10.635,3.186],
    [-245.317,60.5,6.481,4.028],[-253.983,69.6,7.998,3.224],[-265.535,78.7,7.088,4.01]
  ]],
  ['Pool avenue',[
    [-120.422,-120,10.083,1.869,-0.026,-0.035],[-122.527,-110.8,9.801,1.708,-0.027,-0.036],
    [-124.632,-101.6,9.539,1.999,-0.029,-0.033],[-126.737,-92.4,9.627,1.688,-0.01,-0.033],
    [-128.881,-83.2,9.406,2.038,-0.003,-0.004],[-131.113,-74,9.029,1.68,-0.023,0.015],
    [-133.345,-64.8,9.151,1.598,-0.017,-0.001],[-135.578,-55.6,9.026,1.965,0.003,0.002],
    [-137.81,-46.4,8.885,1.785,0.014,-0.01],[-139.887,-37.2,8.807,1.824,-0.002,-0.007],
    [-141.768,-28,8.753,1.632,-0.021,-0.021],[-143.808,-18.8,8.646,1.817,-0.013,-0.013]
  ]],
  ['South garden',[
    [-118,170.617,6.252,3.441],[-110.8,172.574,6.598,3.038],[-103.6,173.735,7.042,2.338],
    [-96.4,174.861,6.954,3.173],[-89.2,177.119,6.941,2.454],[-82,176.639,7.822,3.028],
    [-74.8,176.743,7.337,2.825],[-67.6,177.73,7.128,2.61],[-60.4,178.274,7.036,2.44],
    [-53.2,176.694,7.294,2.314],[-46,177.313,6.665,2.22],[-32,174.09,7.435,2.54],
    [-19,168.999,5.509,2.26]
  ]],
  ['Bus ramp',[
    [36.299,106,5.218,2.24],[31.193,112.7,4.82,2.68],[25.119,119.4,5.062,3.321],
    [21.515,126.1,5.308,2.194],[17.694,132.8,5.328,3.03],[12.709,139.5,5.803,2.238],
    [9.896,146.2,5.25,2.552],[6.442,152.9,3.919,2.55],[2.081,159.6,3.946,3.205]
  ]],
  ['Museum lawn',[
    [-178.714,187,4.685,3.369],[-179.453,193.25,4.716,3.456],[-181.993,199.5,4.762,2.947],
    [-183.123,205.75,4.804,3.931],[-186.676,212,4.905,4.196],[-188.161,218.25,5.087,3.173],
    [-160.014,193,5,2.137],[-162.602,201.05,4.758,2.225]
  ]]
]

const up=new T.Vector3(0,1,0)
const point=(x,y,z)=>new T.Vector3(x,y,z)
const radial=(a,r,y)=>point(Math.cos(a)*r,y,Math.sin(a)*r)
const tau=Math.PI*2

function surface(){
  const positions=[],normals=[],uv=[],colors=[],indices=[]
  function vertex(v,n,u,t,tone){
    positions.push(v.x,v.y,v.z)
    normals.push(n.x,n.y,n.z)
    uv.push(u,t)
    colors.push(...tone)
    return positions.length/3-1
  }
  function finish(){
    const g=new T.BufferGeometry()
    for(const [key,array,size] of [['position',positions,3],['normal',normals,3],['uv',uv,2],['color',colors,3]])g.setAttribute(key,new T.Float32BufferAttribute(array,size))
    g.setIndex(indices)
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }
  return {vertex,finish,indices}
}

function pattern(seed,pruned){
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const bark=surface(),canopy=surface(),shoots=surface()
  function branch(path,width,n){
    let prev,d=0
    for(let i=0;i<path.length;i++){
      const p=path[i]
      if(i)d+=p.distanceTo(path[i-1])
      const dir=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize()
      const across=prev?prev.clone().addScaledVector(dir,-prev.dot(dir)).normalize():dir.clone().cross(Math.abs(dir.y)>.98?point(1,0,0):up).normalize()
      const normal=dir.clone().cross(across)
      prev=across
      for(let k=0;k<=n;k++){
        const a=k*tau/n
        const side=across.clone().multiplyScalar(Math.cos(a)).addScaledVector(normal,Math.sin(a))
        const ridge=Math.cos(3*a+d*.37)*.068+Math.sin(5*a)*.047
        const q=p.clone().addScaledVector(side,width[i]*(1+ridge))
        const s=(.515+ridge)*(.66+.34*T.MathUtils.smoothstep(q.y,-.032,.21))
        const id=bark.vertex(q,side,k/n,d*2.67,[s,s*.969,s*.826])
        if(k&&i)bark.indices.push(id-n-2,id-n-1,id,id-n-2,id,id-1)
      }
    }
  }
  function spray(dst,p,dir,size,tint){
    const side=dir.clone().cross(up).normalize().applyAxisAngle(dir,rand()*Math.PI)
    const normal=side.clone().cross(dir)
    const axis=dst===canopy?.435:.487
    let id
    for(const [u,t] of [[0,0],[1,0],[1,1],[0,1]]){
      const v=p.clone().addScaledVector(side,(u-axis)*size).addScaledVector(dir,(t-.029)*size)
      const s=tint*(t?1:.53)
      id=dst.vertex(v,normal,u,t,[s*.82,s,s*.77])
    }
    dst.indices.push(id-3,id-2,id,id-2,id-1,id)
  }
  const fork=point(-.037+.07*rand(),pruned?1.02:.823,.036)
  const neck=point(.065,1.269,-.059)
  branch([point(0,-.24,0),point(0,.018,0),point(-.01,.13,.012),point(-.016,.39,.014),fork,neck,point(0,1.656,0)],[.099,.092,.069,.062,.054,.038,.018],pruned?9:6)
  const roots=pruned?5:3
  for(let i=0;i<roots;i++){
    const a=i*tau/roots+rand()*.49
    const len=.136+rand()*.082
    branch([radial(a,.014,.228-rand()*.078),radial(a,.085,.058),radial(a+.14,len,.014),radial(a+.32,len+.049,-.042)],[.043,.033,.018,.005],pruned?4:3)
  }
  const limbs=pruned?6:5
  for(let i=0;i<=limbs;i++){
    const summit=i===limbs
    const a=i*tau/limbs+rand()*.39
    const rise=summit?1.815:1.304+.335*rand()+.142*(i%2)
    const base=summit?point(0,1.656,0):fork.clone().lerp(neck,i%2?.53:.034)
    const elbow=base.clone().add(radial(a-.284,summit?.08:.146+.129*rand(),.148+rand()*.096))
    const end=radial(a,summit?.062:.47+.135*rand(),rise)
    if(summit)elbow.lerpVectors(base,end,.46)
    branch([base,elbow,end],[.034,.023,.012],pruned?5:4)
    for(let j=0;j<5;j++){
      const dir=radial(a+1.478+j*1.234,.76,.31+.693*rand()).normalize()
      const center=elbow.clone().lerp(end,.703)
      spray(canopy,center,dir,.348+.119*rand(),.54+.198*rand())
    }
    for(let j=0;j<4;j++){
      const angle=summit?j*1.571:a+(j-1.5)*.997
      const top=end.clone().add(radial(angle,.132+rand()*.141,.007+.243*rand()))
      const begin=j===0?elbow.clone().lerp(end,.72):end
      branch([begin,top],[.013,.004],3)
      const n=pruned?8:6
      const hue=.64+rand()*.298+.094*(rise-1.49)
      for(let k=0;k<n+1;k++){
        const u=(k+.36)/n
        const t=angle+k*2.39996+.48*rand()
        const v=Math.min(.99,(summit?-.3:-.528)+1.52*u)
        const dir=radial(t,Math.sqrt(1-v*v),v).add(radial(angle,.434,.029)).normalize()
        const twig=k===n
        const size=twig?.427+rand()*.092:.282+rand()*.149
        spray(twig?shoots:canopy,top,dir,size,hue*(.84+.174*rand()+.104*v))
      }
    }
  }
  return [bark.finish(),canopy.finish(),shoots.finish(),fork]
}

function treePit(){
  const soil=surface(),coping=surface()
  const corners=[[-1,-1],[-1,1],[1,1],[1,-1]]
  const ring=(offset,y)=>corners.map(([x,z])=>point(x*(.814-offset),y,z*(1.024-offset)))
  const a=ring(0,-.142),b=ring(0,.103),c=ring(.019,.122),d=ring(.136,.122),e=ring(.154,.104),f=ring(.154,.059)
  function link(p,q,tone){
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      const n=p[j].clone().sub(p[i]).cross(q[i].clone().sub(p[i])).normalize()
      let k
      for(const [v,u,t] of [[p[i],0,0],[p[j],1,0],[q[j],1,1],[q[i],0,1]])k=coping.vertex(v,n,u,t,tone)
      coping.indices.push(k-3,k-2,k,k-2,k-1,k)
    }
  }
  link(a,b,[.48,.47,.445])
  link(b,c,[.81,.79,.742])
  link(c,d,[.69,.678,.646])
  link(d,e,[.12,.121,.11])
  link(e,f,[.062,.063,.054])
  const base=soil.vertex(point(0,.072,0),up,.51,.51,[.243,.216,.191])
  for(const v of f)soil.vertex(v,up,.51+v.x,.51+v.z,[.842,.742,.66])
  for(let k=0;k<4;k++)soil.indices.push(base,k+1,(k+1)%4+1)
  return [coping.finish(),soil.finish()]
}

function collisions(campus){
  const positions=[],indices=[]
  function stem(matrix,fork){
    const start=positions.length/3
    for(let i=0;i<6;i++){
      const a=i*tau/6
      positions.push(...radial(a,.066,-.21).applyMatrix4(matrix).toArray())
      positions.push(...radial(a,.051,.194).add(fork).applyMatrix4(matrix).toArray())
      const p=start+i*2,q=start+(i+1)%6*2
      indices.push(p,p+1,q,p+1,q+1,q)
    }
  }
  function finish(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setIndex(indices)
    const mesh=new T.Mesh(g,new T.MeshBasicMaterial({visible:false}))
    mesh.name='Street tree trunks / solid'
    campus.add(mesh)
  }
  return {stem,finish}
}

export function streetTrees(scene,campus,maps){
  const solid=collisions(campus)
  const wood=new T.MeshStandardMaterial({map:maps.bark||null,vertexColors:true,roughness:.97,bumpMap:maps.bark||null,bumpScale:.009})
  wood.name='Street · bark'
  function leaf(map,title){
    const m=leafLight(new T.MeshLambertMaterial({map:map||null,vertexColors:true,alphaTest:.378,side:T.DoubleSide}),.614)
    m.name=title
    return m
  }
  const foliage=leaf(maps.banyan,'Street · foliage')
  const shoots=leaf(maps.sprig,'Street · young shoots')
  const curb=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,map:maps.stone||null})
  curb.name='Street · granite surround'
  const fill=new T.MeshStandardMaterial({map:maps.mulch||null,vertexColors:true,roughness:.98})
  fill.name='Street · mulch'
  const species=[pattern(421,true),pattern(515,false),pattern(1237,false)]
  const pit=treePit()
  function batch(key,g,m,matrices){
    const mesh=new T.InstancedMesh(g,m,matrices.length)
    mesh.name=key+' / '+m.name
    mesh.userData.shared=true
    mesh.castShadow=mesh.receiveShadow=true
    for(let i=0;i<matrices.length;i++)mesh.setMatrixAt(i,matrices[i])
    mesh.computeBoundingSphere()
    scene.add(mesh)
  }
  for(const [index,[name,line]] of rows.entries()){
    const trunks=[],beds=[]
    const pruned=line[0].length===6
    for(const [i,[x,z,y,r,gx,gz]] of line.entries()){
      const width=r*(.926+.066*Math.cos(x*43+z))
      const height=(pruned?Math.max(2.14,r):r)*(1+.069*Math.sin(x+z*.67))
      const rotation=new T.Quaternion().setFromAxisAngle(up,x*1.72+z*.139)
      trunks.push(new T.Matrix4().compose(point(x,y,z),rotation,point(width,height,r*(.895+.079*Math.sin(z*1.87)))))
      if(!pruned)continue
      const prev=line[Math.max(0,i-1)],next=line[Math.min(i+1,line.length-1)]
      const normal=point(-gx,1,-gz).normalize()
      const along=point(next[0]-prev[0],0,next[1]-prev[1]).projectOnPlane(normal).normalize()
      const across=normal.clone().cross(along)
      if(name==='Pool avenue')across.multiplyScalar(.79)
      beds.push(new T.Matrix4().makeBasis(across,normal,along).setPosition(x,y,z))
    }
    const [stem,leaves,tips,fork]=species[pruned?0:1+index%2]
    for(const pose of trunks)solid.stem(pose,fork)
    batch(name,stem,wood,trunks)
    batch(name,leaves,foliage,trunks)
    batch(name,tips,shoots,trunks)
    if(pruned){
      batch(name,pit[0],curb,beds)
      batch(name,pit[1],fill,beds)
    }
  }
  solid.finish()
}
