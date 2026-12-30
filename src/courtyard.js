import * as T from 'three'
import {District,location3} from './fabric.js'


const floor=4.848,podium=11.289
const bronze=0x58493c,pewter=0x859398,timber=0xd8b193

function paving(maps){
  const mat=new T.MeshStandardMaterial({map:maps.stone,vertexColors:true,roughness:.86})
  mat.customProgramCacheKey=()=> 'sunken-court'
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 courtXY;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      courtXY=mat2(.963628,-.26724,.26724,.963628)*position.xz;
    `)
    s.fragmentShader='varying vec2 courtXY;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=courtXY+vec2(16.75,-123.64);
      vec2 cell=p/vec2(.535,.405);
      vec2 margin=.5-abs(fract(cell)-.5);
      vec2 pen=max(fwidth(cell)*.63,vec2(.0001));
      vec2 line=1.-smoothstep(.006-pen,.006+pen,margin);
      float width=max(line.x,line.y)*(1.-smoothstep(.34,.98,max(pen.x,pen.y)));
      float edge=min(min(p.x,15.51-p.x),min(p.y,33.58-p.y));
      float dark=.79+.21*smoothstep(0.,.86,edge);
      float border=smoothstep(.09,.095,edge)-smoothstep(.315,.32,edge);
      float band=1.-step(1.,mod(floor(cell.y),10.));
      diffuseColor.rgb*=dark*(1.19-.47*width-.39*border-.127*band);
    `)
  }
  return mat
}

function lowerWall(b,n,main=false){
  const w=b.length/n
  for(let i=0;i<n;i++){
    const center=w*(i+.5)
    const entry=main&&i===Math.floor(n/2)
    const c=entry?4:3
    const width=w-(entry?.31:.59),step=width/c
    const sill=entry?floor+.07:floor+.982
    const top=8.417
    const h=top-sill,mid=(sill+top)/2
    b.box('frame/solid',center,mid,.113,width+.061,h+.095,.172,0x2d3332)
    for(let j=0;j<c;j++){
      const x=center-width/2+(j+.5)*step
      b.glass(x,mid,.239,step-.023,h-.027,0xaab8bb,j/c,(j+1)/c,.08,.96,true)
      b.box('frame/solid',x-step/2,mid,.266,.063,h+.061,.134,bronze,'FRL')
    }
    b.box('frame/solid',center+width/2,mid,.266,.063,h+.061,.134,bronze,'FLR')
    for(const y of [sill,7.43,top])b.box('frame',center,y,.277,width+.094,.069,.166,bronze,'FTD')
    if(entry){
      for(const k of [-1,1]){
        b.post('frame/solid',center+k*.132,5.933,.391,.016,.74,pewter,10)
        for(const y of [5.607,6.27])b.box('frame',center+k*.132,y,.328,.023,.022,.122,pewter)
      }
      b.box('frame',center,floor+.126,.309,width,.185,.085,pewter)
      b.box('plaster',center,8.612,.535,width+.557,.202,1.224,0xfaf5ee)
      b.box('lamps',center,8.501,.821,width*.71,.026,.082,0xfff4db)
    }else{
      b.box('stone',center,sill-.083,.209,width+.144,.119,.42,0xe4d5bb)
      b.box('frame',center,top+.105,.195,width+.132,.128,.438,0xa29883)
      b.box('frame',center,9.523,.147,width,.934,.231,0x353636)
      for(let k=0;k<11;k++)b.box('frame',center,9.083+.085*k,.294,width+.032,.042,.146,0x8b8981,'FTD')
    }
    if(i&&i%2===1){
      b.box('frame',w*i,9.154,.293,.122,.128,.569,pewter)
      b.post('lamps',w*i,8.929,.562,.093,.285,0xffedc3,12)
      b.post('frame',w*i,9.089,.562,.158,.068,bronze,12,.095)
    }
  }
  b.box('stone',b.length/2,10.51,.122,b.length,.16,.327,0xd8d6cf)
}

function stoneCaps(d,campus){
  const source=campus.children.find(item=>item.name.startsWith('B36556'))
  if(!source)return
  const surface=d.layer('paving')
  const inverse=new T.Matrix4().makeRotationY(.27053)
  const c=new T.Color(0xd8ccbb)
  const world=new T.Matrix4(),toLocal=new T.Matrix4()
  const p=new T.Vector3(),q=new T.Vector3(),r=new T.Vector3()
  const inside=pt=>pt.x> -11.12&&pt.x< -1.12&&pt.z>138&&pt.z<156&&pt.y>4.805&&pt.y<6.52
  source.updateWorldMatrix(true,true)
  source.traverse(obj=>{
    if(!obj.isMesh||!obj.geometry.index)return
    world.copy(obj.matrixWorld)
    toLocal.multiplyMatrices(inverse,world)
    const coords=obj.geometry.attributes.position,ids=obj.geometry.index.array
    for(let i=0;i<ids.length;i+=3){
      p.fromBufferAttribute(coords,ids[i]).applyMatrix4(toLocal)
      if(!inside(p))continue
      q.fromBufferAttribute(coords,ids[i+1]).applyMatrix4(toLocal)
      r.fromBufferAttribute(coords,ids[i+2]).applyMatrix4(toLocal)
      if(!inside(q)||!inside(r)||Math.max(Math.abs(p.y-q.y),Math.abs(p.y-r.y))>.014)continue
      const start=surface.p.length/3
      const winding=(q.x-p.x)*(r.z-p.z)-(q.z-p.z)*(r.x-p.x)
      surface.i.push(start,start+(winding>0?2:1),start+(winding>0?1:2))
      for(const pt of [p,q,r]){
        const v=location3(pt.x,pt.y+.023,pt.z)
        surface.p.push(v.x,v.y,v.z)
        surface.n.push(0,1,0)
        surface.colors.push(c.r,c.g,c.b)
        surface.uv.push(pt.x/.9,pt.z/.9)
      }
    }
  })
}

function theater(d){
  const rows=[
    [5.46,[[-7.72,142.08],[-7.34,141.70],[-6.23,141.585],[-5.05,141.825],[-4.16,142.18],[-2.92,142.44]]],
    [5.97,[[-7.54,143.32],[-6.94,143.13],[-5.64,143.26],[-4.61,143.26],[-3.76,143.79],[-2.96,144.22]]],
    [6.45,[[-7.11,144.43],[-5.78,144.36],[-4.82,144.55],[-3.58,145.06],[-2.97,145.26]]]
  ]
  for(const [h,points] of rows){
    for(let i=1;i<points.length;i++){
      const b=d.axis(...points[i-1],...points[i])
      const w=b.length
      b.box('stone',w/2,h-.008,.313,w+.044,.088,.712,0xd1b993)
      for(let j=0;j<6;j++)b.box('wood',w/2,h+.063,.052+j*.093,w-.009,.051,.085,timber,'TFRLB')
      b.box('frame',w/2,h-.088,-.045,w+.021,.047,.073,0x837461,'FTD')
      for(const k of [.133,w-.133])b.post('frame',k,h+.092,.158,.009,.005,pewter,6)
    }
  }
}

function bench(d,x,z,u,v,y){
  const b=d.axis(x,z,u,v),w=b.length
  for(const k of [.264,w-.264]){
    b.box('stone/solid',k,y+.205,0,.197,.414,.465,0x988d80)
    b.box('frame',k,y+.411,0,.118,.058,.542,bronze)
  }
  for(let j=0;j<6;j++)b.box('wood',w/2,y+.459,(j-2.5)*.093,w,.062,.084,timber)
}

function plants(d,maps){
  d.palette.turf=new T.MeshLambertMaterial({map:maps.lawn,vertexColors:true})
  d.palette.bark=new T.MeshLambertMaterial({map:maps.bark,vertexColors:true})
  d.palette.leaf=new T.MeshLambertMaterial({map:maps.banyan,alphaTest:.44,side:T.DoubleSide,vertexColors:true})
  const green=d.layer('leaf')
  let seed=37452
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const b=d.axis(0,0,1,0)
  function leaves(x,y,z,size,a){
    const spin=new T.Euler(-random()*.91,a,random()*3.142,'YXZ')
    const dx=new T.Vector3(size,0,0).applyEuler(spin)
    const dy=new T.Vector3(0,size,0).applyEuler(spin)
    const p=(u,v)=>b.at(x+dx.x*u+dy.x*v,y+dx.y*u+dy.y*v,z+dx.z*u+dy.z*v)
    const color=[0xc5d896,0xbedf86,0x92c076,0xcedaaa,0x9bad70][Math.floor(5*random())]
    green.face(p(-1,-1),p(1,-1),p(1,1),p(-1,1),color,[0,0,1,0,1,1,0,1])
  }
  function bed(x,z,w,h,sites){
    b.box('brick/solid',x,floor+.154,z,w,.33,h,0xf4e2cd)
    b.box('stone',x,floor+.342,z,w+.067,.103,h+.062,0xd3c9ae)
    b.box('turf',x,floor+.384,z,w-.35,.055,h-.35,0xc4ca9b,'T')
    for(let i=0;i<Math.round(w*h*4.5);i++){
      const px=x+(random()-.5)*(w-.59),pz=z+(random()-.5)*(h-.59)
      leaves(px,floor+.593,pz,.39+random()*.297,random()*6.283)
    }
    for(const [pz,height,r] of sites){
      const base=floor+.393,top=base+height
      b.post('bark/solid',x,base+height*.5,pz,.134,height,0xb49b84,12,.061)
      for(let j=0;j<8;j++){
        const a=j*2.4,dx=Math.cos(a),dz=Math.sin(a),h=top-r*.94+random()*r*1.45
        const w=r*(.28+random()*.49)
        const branch=d.axis(x,pz,x+dx,pz+dz)
        const body=d.layer('bark/solid')
        const pt=(t,v)=>branch.at(t*w,top-r*1.35+(h-top+r*1.35)*t+.047*Math.cos(v),.047*Math.sin(v))
        for(let k=0;k<6;k++){
          const v=k*Math.PI/3,u=v+Math.PI/3
          body.face(pt(0,v),pt(0,u),pt(1,u),pt(1,v),0x9d9381)
        }
        for(let k=0;k<10;k++)leaves(x+dx*w*.79+(random()-.5)*r*.56,h+(random()-.5)*r*.73,pz+dz*w+(random()-.5)*r*.74,r*(.52+random()*.38),a+k*1.36)
      }
    }
  }
  bed(-15.128,133.19,2.221,10.81,[[130.06,5.181,1.87],[135.46,6.773,1.715]])
  bed(-15.103,147.91,2.321,13.74,[[143.33,6.43,1.749],[150.58,5.67,1.86]])
  bed(-2.683,132.21,1.746,7.29,[[132.66,5.281,1.612]])
  bed(-8.298,148.515,.712,5.655,[])
  for(let j=0;j<16;j++){
    const z=145.886+j*.334
    const top=1.54+2.21*Math.sin(j*.193)+.39*random()
    for(let h=.67;h<top;h+=.218){
      leaves(-8.07-random()*.164,floor+h,z+random()*.22,.27+random()*.176,1.6+random()*1.45)
    }
  }
}

function terrace(d){
  for(const span of [
    [-17.023,123.39,-16.932,157.428],[-16.932,157.428,-1.025,157.359],
    [-1.025,157.359,-1.01,151.182],[-.98,149.256,-.95,123.363],[-.95,123.363,-17.023,123.39]
  ]){
    const b=d.axis(...span)
    const n=Math.ceil(b.length/1.46)
    for(let j=0;j<n;j++)b.box('stone',(j+.5)*b.length/n,12.443,0,b.length/n-.012,.073,.493,0xc5bcb4)
  }
  for(const z of [126.6,132.8,140.79,146.98,154.12]){
    bench(d,-18.042,z-.956,-18.042,z+.956,podium)
  }
  for(const z of [128.65,137.416,143.25,154.25]){
    bench(d,.127,z+.986,.127,z-.986,podium)
  }
  for(const k of [-1,1]){
    const x=k===1?6.036:-22.58
    for(let i=0;i<3;i++){
      const z=126.024+i*11.737
      const b=d.axis(x,z,x+1,z)
      b.post('frame/solid',0,podium+1.314,0,.042,2.628,0x57514a,10)
      b.post('frame',0,podium+.088,0,.113,.176,bronze,12)
      b.post('lamps',0,podium+2.789,0,.135,.331,0xfff2da,12,.173)
      b.post('frame',0,podium+3.007,0,.268,.116,bronze,12,.073)
    }
  }
}

export function courtyard(scene,campus,maps){
  const d=new District('CDEF Court',maps,[-9,8.321,137.44],[7.811,8.47,16.77])
  d.palette.wood=new T.MeshStandardMaterial({map:maps.wood,roughness:.78,vertexColors:true})
  d.palette.paving=paving(maps)
  const b=d.axis(0,0,1,0)
  b.box('paving/solid',-9,floor-.124,140.376,15.741,.248,33.726,0xd0c9ba,'T')
  lowerWall(d.axis(-16.688,156.73,-16.782,124.104),9)
  lowerWall(d.axis(-1.251,124.027,-1.258,138.271),4)
  lowerWall(d.axis(-16.514,123.666,-1.599,123.592),5,true)
  lowerWall(d.axis(-2.036,157.096,-16.541,157.193),4)
  stoneCaps(d,campus)
  theater(d)
  terrace(d)
  plants(d,maps)
  bench(d,-5.56,154.484,-3.51,154.484,6.222)
  for(const [x,z] of [[-13.57,131.556],[-13.57,136.224],[-13.51,143.145],[-13.51,148.385],[-13.51,152.89],[-3.96,134.11]]){
    bench(d,x,z-1.17,x,z+1.17,floor)
  }
  return d.finish(scene,campus)
}
