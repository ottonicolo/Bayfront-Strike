import * as T from 'three'

export const borderTrees={
  xramp:[
    [12.55,-162.5,14.335,1.98,4.2],[16.42,-164.3,14.218,2.03,4.43],
    [19.42,-165.74,13.977,1.94,4.52],[23.12,-167.52,13.404,1.84,4.13],
    [18.02,-177.86,12.923,1.58,4.33],[19.71,-179.9,12.774,1.61,4.12]
  ],
  swedge:[
    [-145,81,5.442,6.64,14.29],[-151,87,6.264,7.93,14.44],[-144,92,4.802,6.26,13.53],
    [-156,96,5.545,6.39,13.81],[-149,102,5.052,8.68,15.68],[-154,111,5.138,7.34,15.19],
    [-161,115,5.445,6.08,12.62],[-146,116,4.4,6.97,12.85],[-159,122,5.002,6.74,14.39],
    [-167,135,4.988,5.58,11.16],[-158,136,3.681,4.58,10.11],[-148,136,3.762,6.41,13.35],
    [-139,136,3.653,4.72,9.88],[-130,125,4.082,4.24,9.03]
  ]
}

const borders={
  xramp:[
    [12.7,15,[[6.33,-159.36],[8.22,-160.89],[9.33,-161.56],[11.42,-162.94],[16,-165.35],[19.86,-167.14],[21.64,-167.83],[22.56,-168.16],[23.38,-168.24],[26.38,-167.59],[26.5,-166.76],[25.2,-166],[23.76,-165.59],[21.39,-164.53],[18.54,-163.05],[16.32,-161.66],[14.27,-160.26],[11.68,-158.34],[9.42,-156.65]]],
    [12.55,13.85,[[3.78,-162.62],[10.42,-170.12],[15.38,-175.55],[20.09,-180.86],[21.44,-182.85],[21.81,-182.69],[21.2,-180.27],[19.15,-177.51],[16.46,-174.61],[12.81,-171.01]]],
    [14.55,15.8,[[.29,-166.03],[2.7,-168.83],[5.98,-172.78],[9.17,-176.51],[11.65,-179.63],[12.37,-180.48],[12.53,-180.17],[12.05,-179.12],[9.45,-175.12],[5.02,-169.85],[1.31,-165.32]]]
  ],
  swedge:[
    [3,7,[[-149.22,76.44],[-137.64,76.44],[-137.64,100.81],[-143.88,106.48],[-143.88,118.6],[-150.11,122.14],[-166.65,125.3],[-160.51,99.64]]],
    [3,7,[[-169.29,132.92],[-136.41,132.92],[-136.41,140.24],[-171.61,140.24]]],
    [3,7,[[-135.45,123.7],[-124.15,123.7],[-126.25,127.06],[-135.47,127.06]]]
  ]
}

function cut(poly,loop){
  for(let i=0;i<3;i++){
    const a=loop[i],b=loop[(i+1)%3]
    const dist=p=>(b.x-a.x)*(p.z-a.y)-(b.y-a.y)*(p.x-a.x)
    let u=poly.at(-1),du=dist(u)
    const keep=[]
    for(const v of poly){
      const dv=dist(v)
      if((dv>=0)!==(du>=0))keep.push(u.clone().lerp(v,du/(du-dv)))
      if(dv>=0)keep.push(v)
      u=v;du=dv
    }
    if(keep.length<3)return []
    poly=keep
  }
  return poly
}

export function verge(campus,region,lawns,sprigs,rand,touch,angle){
  const ramp=region==='xramp'
  const model=campus.children.find(o=>o.name.startsWith(ramp?'B3659318508':'T3600018000'))
  if(!model)return
  const masks=borders[region].flatMap(([lo,hi,points])=>{
    const loop=points.map(([x,z])=>new T.Vector2(x,z))
    return T.ShapeUtils.triangulateShape(loop,[]).map(ids=>({lo,hi,ring:ids.map(i=>loop[i])}))
  })
  const base=new T.Matrix4().makeRotationY(-angle)
  const min=new T.Vector3(),max=new T.Vector3()
  const grass=ramp?new T.Color(.86,.94,.76):new T.Color(.41,.49,.36)
  const vergeTint=new T.Color(.55,.66,.51)
  const cos=Math.cos(angle),sin=Math.sin(angle)
  const sample=v=>{
    const color=grass.clone()
    let light=1
    for(const [x,z] of borderTrees[region])light=Math.min(light,.67+(ramp?.17:.027)*((v.x-x)**2+(v.z-z)**2))
    color.multiplyScalar(light)
    if(ramp)return [v.x*.73,v.z*.73,color]
    const side=v.x+(v.z>99.64?160.51+.2393*(v.z-99.64):149.22+.4866*(v.z-76.44))
    color.lerp(vergeTint,1-T.MathUtils.smoothstep(side,0,3.56))
    return [.49*(cos*v.x+sin*v.z),.49*(cos*v.z-sin*v.x),color]
  }
  function plant(a,b,c){
    const area=(c.x-a.x)*(b.z-a.z)-(b.x-a.x)*(c.z-a.z)
    if(Math.abs(area)<.00015||Math.abs(area)<.0011*Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a)))return
    if(area>0)lawns.patch(a,b,c,sample)
    else lawns.patch(a,c,b,sample)
    const n=Math.floor(Math.abs(area)*(ramp?1.48:.235)*(touch?.57:1)+rand())
    for(let i=0;i<n;i++){
      const p=Math.sqrt(rand()),q=p*rand()
      const center=a.clone().multiplyScalar(1-p).addScaledVector(b,p-q).addScaledVector(c,q)
      const shade=new T.Color(.81,.95,.62).multiplyScalar(.58+rand()*.51)
      const r=ramp?.26+rand()*.28:.73+rand()*1.18
      const spin=rand()*Math.PI*2
      for(let j=0;j<2;j++)sprigs.leaf(center.clone(),spin+j*1.53,.32+.67*rand(),rand()*.6-.3,r,shade,center.y+.016)
    }
  }
  model.traverse(o=>{
    if(!o.isMesh)return
    const {index,attributes:{position:p}}=o.geometry
    const transform=base.clone().multiply(o.matrixWorld)
    const a=new T.Vector3(),b=a.clone(),c=a.clone(),normal=a.clone()
    const read=(v,i)=>v.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(transform)
    for(let i=0;i<(index?.count??p.count);i+=3){
      read(a,i);read(b,i+1);read(c,i+2)
      min.copy(a).min(b).min(c);max.copy(a).max(b).max(c)
      if(ramp?(min.x>26.56||max.x<0||min.z> -157||max.z< -185||min.y>16||max.y<12.55):
          (min.x> -124||max.x< -172||min.z>141||max.z<76||min.y>7))continue
      if(T.Triangle.getNormal(a,b,c,normal).y<.76)continue
      for(const {lo,hi,ring} of masks){
        if(max.y<lo||min.y>hi||ring.every(v=>v.x<min.x)||ring.every(v=>v.x>max.x)||ring.every(v=>v.y<min.z)||ring.every(v=>v.y>max.z))continue
        const poly=cut([a,b,c],ring)
        for(let j=2;j<poly.length;j++){
          const h=(poly[0].y+poly[j-1].y+poly[j].y)/3
          if(h>lo&&h<hi)plant(poly[0],poly[j-1],poly[j])
        }
      }
    }
  })
}

const point=([x,z,h])=>new T.Vector3(x,h,z)
const raised=(v,y)=>v.clone().setY(v.y+y)

const stoneTint=new T.Color(0xbabfb8)
function screen(metal,stone){
  const path=[
    [-143.88,101,4.72],[-143.88,103,4.69],[-143.88,105,4.65],[-143.88,107,4.64],
    [-143.88,109,4.62],[-143.88,111,4.61],[-143.88,113,4.56],[-143.88,115,4.39],
    [-143.88,117,4.25],[-143.88,119,4.06],[-145,120,3.95],[-147,121,4.46],
    [-149,122,4.56],[-151,122.35,4.74],[-153,122.76,4.91],[-155,123.12,4.97],[-157,123.51,4.85]
  ].map(point)
  curb(stone,path,.14,.124)
  curb(stone,[
    [-169.29,132.92,5.028],[-167.356,132.92,5.057],[-165.422,132.92,4.93],[-163.488,132.92,4.845],
    [-161.554,132.92,4.939],[-159.619,132.92,4.762],[-157.685,132.92,3.939],[-155.751,132.92,3.636],
    [-149.949,132.92,3.694],[-146.081,132.92,3.721],[-136.41,132.92,3.566],[-136.41,136.58,3.651],[-136.41,140.24,3.8]
  ].map(point),.165,.15)
  curb(stone,[
    [-135.47,127.06,3.528],[-133.626,127.06,3.538],[-131.782,127.06,3.664],[-129.938,127.06,3.546],
    [-126.25,127.06,3.538],[-125.2,125.38,3.782],[-124.15,123.7,3.673]
  ].map(point),.165,.15)
  const tube=new T.Color(0x838e8b),wire=new T.Color(0x62716b)
  for(const [i,a] of path.entries()){
    metal.strip(raised(a,-.21),raised(a,1.93),.038,.038,6,tube)
    metal.strip(raised(a,1.93),raised(a,1.963),.045,.016,6,tube)
    if(!i)continue
    const b=path[i-1]
    for(const y of [.18,1.77])metal.strip(raised(a,y),raised(b,y),.024,.024,6,tube)
    const w=Math.hypot(a.x-b.x,a.z-b.z),h=1.59
    const offset=(x,y)=>raised(a.clone().lerp(b,x/w),.18+y)
    const pitch=w/Math.round(w/.184)
    for(let j=1;j*pitch<w+h;j++){
      const t=j*pitch
      const lo=Math.max(0,t-h),hi=Math.min(t,w)
      for(const dir of [1,-1]){
        const at=(x,d)=>offset(x,dir>0?t-x+d:h-t+x+d)
        metal.panel(at(lo,-.0041),at(hi,-.0041),at(hi,.0041),at(lo,.0041),wire)
      }
    }
  }
}

function curb(stone,path,width,height){
  const edge=path.map((p,i)=>{
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)]
    const normal=new T.Vector3(b.z-a.z,0,a.x-b.x).normalize().multiplyScalar(width*.5)
    const c=raised(p,height)
    return [c.clone().add(normal),c.clone().sub(normal)]
  })
  const top=new T.Color(0xdbded7),low=p=>raised(p,-height-.27)
  const wall=(a,b)=>stone.panel(a,b,low(b),low(a),stoneTint)
  wall(...edge[0])
  for(let j=1;j<edge.length;j++){
    const [a,b]=edge[j-1],[c,d]=edge[j]
    stone.panel(a,b,d,c,top)
    wall(a,c);wall(d,b)
  }
  wall(...edge.at(-1))
}

function coping(metal,stone){
  curb(stone,[
    [3.78,-162.62,14.111],[8.94,-167.414,13.709],[12.81,-171.01,13.424],[15.243,-173.41,13.293],
    [16.46,-174.61,13.176],[17.805,-176.06,12.995],[19.15,-177.51,12.883],[21.2,-180.27,12.692],[21.81,-182.69,12.584]
  ].map(point),.103,.079)
  curb(stone,[[23.38,-168.24,13.541],[24.88,-167.915,13.157],[26.38,-167.59,12.772],[26.5,-166.76,12.718]].map(point),.12,.104)
  const pale=new T.Color(0xe9e8df),side=new T.Color(0xbabfb8),steel=new T.Color(0x9aa5a9)
  const rim=[
    [9.61,-156.42,14.623],[11.84,-158.1,14.623],[14.44,-160.01,14.52],[16.47,-161.41,14.286],
    [18.67,-162.78,14.054],[21.51,-164.28,13.656],[23.85,-165.31,13.478],[25.25,-165.71,13.237]
  ].map(point)
  for(const [i,a] of rim.entries()){
    if(!i)continue
    const b=rim[i-1],n=Math.ceil(a.distanceTo(b)/1.82)
    for(let j=i===1?0:1;j<=n;j++){
      const foot=b.clone().lerp(a,j/n)
      metal.strip(raised(foot,-.04),raised(foot,.946),.028,.028,6,steel)
      metal.strip(raised(foot,-.013),raised(foot,.034),.069,.069,7,steel)
    }
    for(const [h,r] of [[.95,.039],[.52,.019],[.21,.016]])metal.strip(raised(a,h),raised(b,h),r,r,7,steel)
  }
  const inner=[
    [16.003,-171.388,14.743],[17.864,-173.016,14.513],[19.089,-174.166,14.487],[20.14,-175.391,14.397],
    [20.756,-176.243,14.294],[21.777,-178.073,14.01],[22.28,-179.083,13.997],[23.019,-180.749,13.959],
    [23.551,-182.396,13.817],[24.323,-185.104,13.598]
  ].map(point)
  const outer=[
    [16.265,-171.087,14.743],[18.131,-172.719,14.513],[19.379,-173.89,14.487],[20.455,-175.143,14.397],
    [21.093,-176.028,14.294],[22.131,-177.886,14.01],[22.643,-178.912,13.997],[23.394,-180.607,13.959],
    [23.933,-182.279,13.817],[24.709,-184.998,13.598]
  ].map(point)
  let previous
  for(let i=0;i<outer.length;i++){
    const a=inner[i].clone().lerp(outer[i],-.066),b=inner[i].clone().lerp(outer[i],1.066)
    const l=raised(a,.042),r=raised(b,.042)
    if(!i)stone.panel(l,r,raised(b,-.085),raised(a,-.085),side)
    if(i){
      const [u,v]=previous
      stone.panel(u,l,r,v,pale)
      for(const [x,z] of [[u,l],[r,v]])stone.panel(x,z,raised(z,-.127),raised(x,-.127),side)
      const p=u.clone().lerp(v,.5),q=l.clone().lerp(r,.5)
      metal.strip(raised(p,.127),raised(q,.127),.031,.031,7,steel)
    }
    const foot=a.clone().lerp(b,.5)
    metal.strip(foot,raised(foot,.174),.02,.02,6,steel)
    previous=[l,r]
  }
}

export function edging(region,plot,stems,maps,batch){
  const metal=batch(),steel=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.56,metalness:.3})
  const stone=batch(),ramp=region==='xramp'
  if(ramp)coping(metal,stone)
  else screen(metal,stone)
  return metal.mesh(stems,steel,ramp?'xramp rail':'swedge fence',ramp)+
    stone.mesh(plot,new T.MeshLambertMaterial({map:maps.concrete,vertexColors:true,side:T.DoubleSide}),region+' cap',true)
}
