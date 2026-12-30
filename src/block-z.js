import * as T from 'three'
import {environment} from './maps.js'
import {zCourt} from './block-z-court.js'

const {sin,cos,PI,abs,hypot,min,max,round}=Math
const v=(x,y,z)=>new T.Vector3(x,y,z)
const metal=0,glass=1,stone=2,grass=3,wood=4,leaves=5,backSheet=6,backWall=7
const pewter=0x768284,iron=0x334144,aluminium=0xa7aaa7,ochre=0xe0c6a0
const westFloors=[18.35,22.01,25.63,29.21,32.74,36.18,39.64,43.63,47.63,52.6,57.6,61.71]
const eastFloors=[14.58,18.09,21.68,25.23,28.8,32.53,36.05,39.64,43.63,47.63,52.6,57.6]
const lowFloors=[14.58,18.09,25.23,28.8]
const tints=[0x354a53,0x405456,0x273941,0x425e67,0x53676e,0x37444c,0x4d565e,0x343e46,0x3d474b]

function batch(material){
  const pts=[],tints=[],uv=[],index=[],color=new T.Color()
  function put(a,b,c,d,tint,ratio=1){
    const k=pts.length/3,w=a.distanceTo(b)/ratio,h=a.distanceTo(d)/ratio
    color.setHex(tint)
    for(const p of [a,b,c,d]){
      pts.push(p.x,p.y,p.z)
      tints.push(color.r,color.g,color.b)
    }
    uv.push(0,0,w,0,w,h,0,h)
    index.push(k,k+1,k+2)
    if(c!==d)index.push(k,k+2,k+3)
  }
  function addTo(parent){
    if(!index.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,material)
    mesh.receiveShadow=true
    mesh.castShadow=true
    parent.add(mesh)
  }
  return {put,addTo}
}

function windows(maps){
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const probe={value:null},enabled={value:0}
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{skyMap:{value:maps.sky},blockView:probe,useView:enabled})
    s.vertexShader='varying vec2 aperture;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n aperture=uv;')
    s.fragmentShader=environment+'uniform samplerCube blockView;uniform float useView;varying vec2 aperture;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 V=normalize(vViewPosition);
      vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
      float fresnel=pow(1.-clamp(abs(dot(V,normal)),0.,1.),4.);
      vec3 exterior=mix(vec3(.114,.151,.165),cloudLight(R),smoothstep(-.19,.24,R.y));
      if(useView>.5)exterior=mix(exterior,brushedReflection(blockView,R),.86*(1.-smoothstep(-.06,.38,R.y)));
      float a=1.-smoothstep(.004,.055,fwidth(aperture.y));
      float slats=.85+.15*a*sin(aperture.y*132.+17.*V.y);
      float lit=step(.069,vColor.r);
      float back=smoothstep(.07,.25,aperture.y);
      outgoingLight=outgoingLight*(.32+.3*back)+vec3(.108,.14,.16)*exterior*(.68+fresnel*.81)+lit*slats*vec3(.069,.06,.052)*back;
      #include <opaque_fragment>
    `)
  }
  return {material,set(t){probe.value=t;enabled.value=t?1:0}}
}

export function blockZ(scene,campus,maps){
  let podium=false,upper=false
  campus.traverse(o=>{
    if(!o.isMesh)return
    const id=o.material.name||o.material.userData.detail||''
    if(id.startsWith('B3652918658'))podium=true
    if(id.startsWith('B3653018611'))upper=true
  })
  if(!podium&&!upper)return ()=>{}
  const root=new T.Group(),panes=windows(maps)
  root.name='Block Z'
  panes.material.name='Block Z · glass'
  root.rotation.y=-.2817
  const diffuse=map=>new T.MeshLambertMaterial({map:map||null,vertexColors:true,side:T.DoubleSide})
  const layers=[diffuse(),panes.material,diffuse(maps.concrete),diffuse(maps.lawn),diffuse(maps.wood),Object.assign(diffuse(maps.banyan),{alphaTest:.435}),diffuse(),diffuse(maps.concrete)].map(batch)
  function wall(x,z,x1,z1,offset=.15,landing=false){
    const width=hypot(x1-x,z1-z),dx=(x1-x)/width,dz=(z1-z)/width
    const p=(u,y,d)=>v(x+dx*u-dz*(d+offset),y,z+dz*u+dx*(d+offset))
    function rect(u,w,lo,hi,d,c,mat=metal,back){
      const a=p(u,lo,d),b=p(u+w,lo,d),e=p(u+w,hi,d),f=p(u,hi,d)
      layers[mat].put(a,b,e,f,c,mat===stone?1.18:1)
      if(back===undefined)return
      if(w>.11){
        layers[metal].put(p(u,hi,back),p(u+w,hi,back),e,f,c)
        layers[metal].put(a,b,p(u+w,lo,back),p(u,lo,back),c)
      }
      if(hi-lo>.15){
        layers[metal].put(p(u,lo,back),a,f,p(u,hi,back),c)
        layers[metal].put(b,p(u+w,lo,back),p(u+w,hi,back),e,c)
      }
    }
    function sill(y,depth=.21){
      rect(0,width,y-.14,y+.092,depth,0xbab5a8,metal,-offset-.02)
      rect(0,width,y-.23,y-.14,depth-.05,0x66584e)
    }
    function light(i,u,w,y,h,d=0,single=false){
      const a=y-h*.5,b=y+h*.5
      const tint=tints[(i*13+round(abs(x*3+z*2-y*10)))%tints.length]
      rect(u,w,a,b,d-.023,iron)
      rect(u+.045,w-.09,a+.045,b-.048,d,tint,glass)
      if(!single)rect(u+w*.5-.027,.054,a,b,d+.016,pewter)
      rect(u,w,b-h*.319,b-h*.319+.052,d+.022,pewter)
    }
    function brick(levels,n=round(width/2.7),warm=false){
      const step=width/n
      if(warm)rect(0,width,levels[0]-1.91,levels.at(-1)+1.89,-.054,ochre,landing?backWall:stone)
      for(let j=0;j<levels.length;j++){
        const y=levels[j],base=j?(levels[j-1]+y)*.5:y-1.81
        const top=j===levels.length-1?y+1.85:(levels[j+1]+y)*.5
        for(let i=0;i<n;i++){
          const left=i*step
          const w=warm?.864:min(step*.67,1.81)
          const u=left+(warm?(i+j)%2?.26:step-w-.26:(step-w)/2)
          const h=warm?2.13:min(2.35,(top-base)*.568)
          const accent=warm?w:.816
          rect(u+w-accent,accent,base,y-h/2,-.011,warm?0xbab3a6:0xaaa6a2)
          rect(u+w-accent,accent,y+h/2,top,-.011,warm?0xb3aba0:0xa5a29d)
          light(i,u,w,y,h,.018,warm)
          rect(u-.036,w+.072,y-h/2-.099,y-h/2+.008,.141,0xcdc6b5,metal,-offset)
          if(!warm)rect(left+.048,.114,base+.007,top-.007,.083,0x84442e,metal,-offset)
        }
      }
    }
    function screen(levels,minY,maxY,n=round(width/1.39),d=.299){
      const step=width/n
      rect(0,width,minY,maxY,d-.065,0x51656b,landing?backSheet:metal,-offset-.02)
      for(let i=0;i<n;i++){
        const u=i*step
        for(const y of levels)light(i,u,step,y,min(2.7,y-minY+.94,maxY-y+1.),d,true)
        rect(u-.031,.062,minY,maxY,d+.101,0x9caaa9,metal,d-.072)
      }
      rect(width-.041,.064,minY,maxY,d+.101,0x9caaa9,metal,d-.07)
      for(let i=1;i<levels.length;i++){
        const h=(levels[i-1]+levels[i])*.5
        rect(0,width,h-.046,h+.021,d+.028,0x859193)
      }
      rect(0,width,minY-.104,minY+.07,d+.13,0xc0b9a9,metal,-offset)
      rect(0,width,maxY-.06,maxY+.089,d+.091,0x949c9a,metal,-offset)
    }
    function vestibule(y,n=round(width/1.15)){
      const step=width/n
      rect(0,width,y,y+3.17,.002,iron)
      for(let i=0;i<n;i++){
        const u=step*i
        rect(u+.035,step-.07,y+.066,y+3.106,.035,0x2b4044,glass)
        rect(u-.033,.066,y,y+3.169,.087,aluminium,metal,-.015)
        rect(u,step,y+1.12,y+1.164,.061,0xbabfba)
        if(i===Math.floor(n/2)-1||i===Math.floor(n/2)){
          const h=i===Math.floor(n/2)?u+.125:u+step-.125
          rect(h,.037,y+.72,y+1.376,.143,0xe7dfc7,metal,.082)
          for(const k of [.74,1.32])rect(h,.037,y+k,y+k+.042,.141,0x9b9c92,metal,.028)
        }
      }
      rect(0,width,y+2.214,y+2.36,.123,0x5b6260,metal,-.011)
      rect(0,width,y+3.12,y+3.33,.34,0xadb4af,metal,-offset-.03)
      rect(0,width,y,y+.093,.11,steel,metal,-offset)
    }
    function fence(y,h=1.05){
      rect(0,width,y-.12,y+.09,.059,0xa4a4a1,metal,-offset)
      rect(0,width,y+h-.061,y+h+.011,.085,silver,metal,-.031)
      const n=round(width/1.19)
      for(let i=0;i<=n;i++)rect(i*width/n-.024,.048,y,y+h,.046,iron,metal,-.027)
    }
    return {p,brick,screen,rect,width,sill,vestibule,fence}
  }
  const steel=0x4f5455,silver=0xbdc0bd
  const front=(left,right,z,d)=>wall(-left,-z,-right,-z,d)
  const rear=(right,left,z,d)=>wall(-right,-z,-left,-z,d)
  const east=(z0,z1,x,d)=>wall(-x,-z0,-x,-z1,d)
  const west=(z1,z0,x,d)=>wall(-x,-z1,-x,-z0,d)
  const stack=(w,levels,n,band=[],warm=false)=>{
    w.brick(levels,n,warm)
    for(const y of band)w.sill(y)
  }
  const A=westFloors,B=eastFloors
  if(upper){
    stack(front(135.19,117.11,189.19),A.slice(8),7,[50.47])
    front(135.19,117.11,189.19).screen([48.47],47.32,50.29,13)
    front(135.19,117.11,181.22).rect(0,18.08,45.49,47.419,-.055,ochre,stone)
    east(181.22,189.19,117.1).rect(0,7.97,45.49,47.419,-.055,ochre,stone)
    west(189.19,181.22,135.24).rect(0,7.97,45.49,47.419,-.055,ochre,stone)
    stack(front(117.00,100.91,237.85),[52.6,57.6],6)
    stack(front(100.88,80.53,237.86),[57.6],7)
    east(215.46,221.67,103.34).screen([32.73,36.18],30.19,37.42,5)
    stack(front(117.11,100.81,189.19),A.slice(4),6,[37.68,50.47])
    front(109.36,100.82,189.19).screen(A.slice(4,8),30.62,45.34,6)
    front(109.36,100.82,189.19).screen([57.6],55.34,59.73,6)
    stack(front(135.19,117.11,181.22),A.slice(4,8),6,[],true)
    stack(east(181.22,189.19,117.10),A.slice(4,8),3,[],true)
    stack(west(189.19,181.22,135.24),A.slice(4,8),3,[],true)
    stack(east(189.19,215.47,100.81),A.slice(4),10,[37.68,50.47])
    stack(east(215.47,237.83,100.81),A.slice(6,9),8,[37.68,50.47])
    stack(east(215.47,223.64,100.81),A.slice(9),3)
    stack(east(237.83,247.95,101.19),A.slice(6,11),4,[37.68,50.47])
    east(189.19,205.43,100.81).screen(A.slice(4,8),30.48,45.56,12)
    east(189.19,205.43,100.81).screen([57.6],55.13,59.71,12)
    east(215.48,223.64,100.81).screen(A.slice(9,11),50.85,59.73,6)
    stack(west(223.25,189.18,135.24),A.slice(4),12,[37.68,50.47])
    stack(west(237.95,223.25,135.24),A.slice(6),5,[37.68,50.47])
    stack(west(247.96,237.95,135.24),A.slice(4),4,[37.68,50.47])
    west(200.64,189.19,135.24).screen([47.63],45.51,50.31,8)
    west(223.25,215.14,135.24).screen(A.slice(4,6),30.4,37.61,6)
    west(247.95,237.95,135.24).screen(A.slice(4,6),30.4,37.61,7)
    west(238.38,215.15,135.24).screen([57.6],55.24,59.68,17)
    west(238.38,222.84,135.24).screen([52.6],50.61,55.21,11)
    stack(rear(100.88,135.22,247.95),A.slice(4),13,[37.67,50.46])
    rear(100.88,135.22,247.95).screen([36.18],32.88,37.74,24)
    rear(102.07,117.65,247.95).screen([47.63],45.57,50.44,11)
    rear(110.08,117.65,247.95).screen([43.63],41.69,45.55,6)
    stack(rear(89.33,100.88,247.95),A.slice(6,11),4,[50.46])
    rear(89.33,100.88,247.95).screen([36.18],32.88,37.74,8)
    const link=front(100.88,80.53,237.86)
    link.screen(A.slice(8,10),45.87,55.57,15)
    stack(link,A.slice(6,8),7,[37.68])
    link.screen([36.18],32.87,37.62,15)
    front(89.34,80.53,237.86).screen([32.53],30.12,32.81,6)
    stack(front(80.53,63,237.86),B.slice(5),6,[37.68,50.46])
    front(71.54,63,237.86).screen(B.slice(5,8),30.19,41.36,6)
    stack(east(237.86,280.32,63),B.slice(5,10),15,[37.68,50.46])
    stack(east(237.86,255.96,63),B.slice(10),6)
    stack(east(270.21,280.32,63),B.slice(10),4)
    east(237.86,246.43,63).screen(B.slice(5,8),30.23,41.34,6)
    east(255.96,270.21,69.96).screen([53.1],51.33,55.56,10)
    east(255.96,270.21,63).fence(50.89)
    stack(rear(63,81.21,280.34),B.slice(5),7,[37.68,50.46])
    stack(rear(81.21,89.32,272.25),B.slice(5),3,[],true)
    stack(west(280.34,272.25,81.21),B.slice(5),3)
    stack(west(272.25,247.94,89.33),B.slice(5),9,[],true)
  }
  if(podium){
    stack(front(135.19,117.11,181.22),A.slice(0,4),6,[16.42],true)
    stack(east(181.22,189.19,117.10),A.slice(0,4),3,[16.42],true)
    stack(west(189.19,181.22,135.24),A.slice(0,4),3,[16.42],true)
    stack(front(117.11,100.81,189.19),A.slice(0,4),6,[16.42,23.43])
    stack(east(189.19,215.47,100.81),A.slice(0,4),10,[16.42,23.43])
    east(215.47,221.74,103.34).screen(A.slice(1,4),20.31,30.03,5)
    stack(west(222.96,189.18,135.24),A.slice(1,4),12,[23.43])
    west(223.25,215.14,135.24).screen(A.slice(2,4),23.71,30.34,6)
    stack(front(80.53,63,237.86),B.slice(0,5),6,[12.86,22.45])
    front(89.34,80.53,237.86).screen(B.slice(3,5),22.54,30.19,6)
    front(71.54,63,237.86).screen([28.8],26.12,30.14,6)
    stack(east(237.86,280.32,63),B.slice(0,5),15,[12.86,22.45])
    east(237.86,254.18,63).screen([25.23],22.54,26.1,12)
    east(237.86,246.43,63).screen([28.8],26.11,30.21,6)
    east(264.13,280.32,63).screen([18.09,21.05],16.18,22.46,12)
    stack(rear(63,73.74,280.34),B.slice(1,5),4,[12.86,22.45])
    stack(rear(63,70.92,280.34),[14.58],3)
    rear(63,73.74,280.34).screen([18.09,21.05],16.18,22.46,8)
    stack(wall(-89.39,-277,-89.39,-248.4,.15,true),B.slice(3,5),10,[],true)
    stack(west(288.32,238.03,135.32),B.slice(3,5),18,[22.93])
    stack(west(337.01,301.26,135.29),lowFloors,13,[22.93])
    west(324.73,312.75,135.29).screen([18.09],16.34,22.54,9)
    stack(rear(112.1,135.23,337.03),lowFloors,8,[15.89,22.93])
    stack(rear(71.04,100.92,288.45),B.slice(3,5),11,[22.93])
    rear(71.04,90.9,288.55).screen([14.58],12.66,16.31,14)
    stack(east(286.34,303.85,100.84),B.slice(3,5),6,[22.93])
    stack(east(303.89,312.44,101.08),B.slice(3,5),3,[22.93])
    stack(east(325.56,337.01,112.06),B.slice(3,5),4,[22.93])
    east(312.75,325.3,123.57).screen(B.slice(3,5),23,30.06,9)
    const climber=east(253.45,267.72,100.79,.088)
    climber.rect(0,climber.width,17.08,24.24,.015,0x807954,grass)
    for(const y of [17.04,24.22])climber.rect(0,climber.width,y,y+.091,.083,steel,metal,-.11)
    const sideLobby=east(251.23,253.34,100.78,.05)
    sideLobby.rect(0,sideLobby.width,16.791,19.48,.005,0x666563,metal,-.05)
    sideLobby.rect(.16,1.79,16.791,19.2,.011,iron)
    for(let i=0;i<2;i++){
      const u=.209+i*.859
      sideLobby.rect(u,.848,16.811,19.13,.039,i?0x9b9b93:0xa9a8a1,metal,.014)
      sideLobby.rect(u+.026,.013,16.81,19.13,.043,aluminium)
    }
    sideLobby.rect(.86,.392,19.223,19.424,.031,0x202627)
    sideLobby.rect(1.009,.094,19.275,19.37,.036,0xdf9452)
    sideLobby.rect(.035,.105,17.674,18.135,.064,0xbfc0b5,metal,0)
    for(const y of [17.81,17.976])sideLobby.rect(.063,.054,y,y+.054,.077,iron)
    const lobbyBand=west(267.92,251.09,89.38,.052)
    lobbyBand.rect(0,lobbyBand.width,20.12,23.26,.02,0xd8d4c7,stone)
    for(let i=1;i<14;i++)lobbyBand.rect(i*lobbyBand.width/14,.019,20.12,23.26,.025,steel)
    lobbyBand.sill(23.31,.19)
    west(267.98,251.09,89.38,.052).vestibule(16.793,14)
    front(116.99,114.52,185.19,.057).vestibule(8.769,2)
    const plant=front(135.17,116.99,185.21,.063)
    plant.rect(0,plant.width,6.84,13.63,.014,0x858581,stone)
    plant.rect(.11,2.59,6.95,10.24,.042,steel,metal,-.03)
    for(const u of [.15,1.417]){
      plant.rect(u,1.241,7.03,10.173,.057,0x918e87)
      for(let k=0;k<5;k++)plant.rect(u+.282,.701,9.681+k*.053,9.702+k*.053,.063,iron)
      plant.rect(u+1.076,.073,8.117,8.376,.103,steel)
    }
    for(let i=0;i<8;i++){
      const u=2.819+1.895*i
      const y=i<6?7.72:8.53
      plant.rect(u,1.876,y,11.23,.032,0x41484b)
      plant.rect(u+.08,1.714,9.42,10.78,.039,0x86847a,stone)
      for(let j=0;j<10;j++)plant.rect(u+j*.19,j?.037:.079,y,11.27,.111,0xbdbab0,metal,.036)
      for(const b of [y+.04,9.39,10.78,11.21])plant.rect(u,1.916,b,b+.071,.128,0xb9b5a7,metal,.042)
    }
    for(let i=0;i<9;i++)plant.rect(2.808,15.205,11.34+i*.226,11.422+i*.226,.134,steel,metal,.019)
    const slope=wall(-117.56,-181.786,-136.46,-179.32,.063)
    slope.rect(0,slope.width,7.43,11.73,.009,0xb9ad82,grass)
    slope.rect(0,slope.width,11.68,11.805,.083,0x918c84,metal,-.138)
    slope.rect(0,slope.width,7.04,7.91,.036,0xb1ada7,stone)
    for(let i=0;i<9;i++)slope.rect(i*slope.width/9,.044,7.83,11.705,.029,0x465237)

    const grill=wall(-117.47,-180.42,-109.75,-184.40,.046)
    grill.rect(0,grill.width,8.76,11.06,0,0x30373a)
    for(let i=0;i<62;i++)grill.rect(i*grill.width/62,.043,8.76,11.04,.073,0xb8b8a7,metal,-.013)
    for(const y of [8.79,10.07,11.01])grill.rect(0,grill.width,y-.031,y+.044,.094,aluminium,metal,0)


    front(107.09,89.52,277.04).fence(30.125)
    stack(front(135.08,119.63,301.26),B.slice(3,5),6)
    front(119.63,112.19,301.26).screen(B.slice(3,5),23.01,30.08,5)
    stack(rear(112.19,135.08,288.36),B.slice(3,5),8)
    front(123.5,113.66,325.43).screen(B.slice(3,5),22.98,30.07,7)
    rear(106.01,123.58,312.74).screen(B.slice(3,5),22.98,30.07,12)
    wall(-107.09,-277.04,-89.52,-277.04,.15,true).screen(B.slice(3,5),23,30.07,12)
    const inner=east(221.78,237.72,103.63)
    inner.screen([18.34,22.01],16.61,23.41,11,.14)
    const podiumEdge=front(100.72,89.49,248.41)
    podiumEdge.rect(0,podiumEdge.width,5.74,16.74,.016,0xdad4c4,stone)
    for(const [left,right,n] of [[100.72,96.515,3],[90.834,89.49,1]]){
      rear(right,left,248.806,.033).screen([17.54],16.84,18.32,n,.103)
      const edge=front(left,right,248.41)
      edge.rect(0,edge.width,16.74,18.328,.048,0x84999c,metal,-.12)
      for(let i=0;i<n;i++)edge.rect(i*edge.width/n,.063,16.71,18.336,.081,steel)
    }
    const linkWall=front(100.69,89.49,243.34)
    linkWall.rect(0,linkWall.width,20.93,23.15,.217,0xd8d4c9,stone)
    for(let i=0;i<4;i++)linkWall.rect(.8+i*2.7,1.28,21.138,22.822,.229,0x344546,glass)
  }
  let seed=1812
  function random(){
    seed=Math.imul(seed,1664525)+1013904223|0
    return (seed>>>0)/4294967296
  }
  function leafWall(w,lo,h){
    for(let i=0;i<round(w.width*h*5);i++){
      const u=.37+random()*(w.width-.74),y=lo+random()*h,r=.26+random()*.254
      const point=(a,b)=>w.p(u+a*r,y+b*r,.055+random()*.087)
      layers[leaves].put(point(-1,-1),point(1,-1),point(1,1),point(-1,1),0xc8d981,2*r)
    }
  }
  function field(x,z,x1,z1,y,c,m=grass){
    layers[m].put(v(-x,y,-z),v(-x1,y,-z),v(-x1,y,-z1),v(-x,y,-z1),c,1.52)
  }
  function garden(x,z,x1,z1,y){
    field(x,z,x1,z1,y,0xc2c895)
    for(let i=0;i<(x1-x)*(z1-z)*2;i++){
      const px=-x-random()*(x1-x),pz=-z-random()*(z1-z)
      const t=random()*PI,r=.37+random()*.41
      const point=(k,h)=>v(px+k*r*cos(t),y+h*r-.032,pz+k*r*sin(t))
      layers[leaves].put(point(-1,0),point(1,0),point(1,1.48),point(-1,1.48),i%3?0xdfecbd:0xb6d067,2*r)
    }
  }
  function fan(x,z,h,r){
    const p=(k,scale,y)=>v(-x+cos(k*PI/18)*r*scale,h+y,-z+sin(k*PI/18)*r*scale)
    for(let i=0;i<36;i++){
      const j=i+1
      const rim=(u,w,y,y1,c)=>layers[metal].put(p(i,u,y),p(j,u,y),p(j,w,y1),p(i,w,y1),c)
      rim(1.014,1.014,-.06,.23,0x808588)
      rim(1.014,.975,.23,.23,silver)
      rim(.975,.975,.23,-.139,steel)
      rim(.975,.031,-.145,-.145,0x202428)
      rim(.169,.008,.12,.12,0xa2aaae)
      rim(.169,.169,.12,-.146,steel)
      if(i%4===0)layers[metal].put(p(i,.149,.082),p(i+.6,.955,.04),p(i+2.93,.905,-.034),p(i+1.12,.155,-.061),0x89939a)
      if(i%6===0)layers[metal].put(p(i,.175,.131),p(i,.987,.151),p(i+.081,.987,.151),p(i+.47,.175,.131),0x41494b)
    }
    const width=r>1.6?7.16:4.86,depth=r>1.6?5.092:3.31
    const a=x+width/2,b=x-width/2,f=z-depth/2,g=z+depth/2
    const bottom=62.91
    for(const edge of [front(a,b,f,.041),rear(b,a,g,.041),east(f,g,b,.041),west(g,f,a,.041)]){
      edge.rect(0,edge.width,bottom,h,.01,0xa9aaa4,metal,-.073)
      edge.rect(.19,edge.width-.38,bottom+.447,h-.23,.023,0x424b4d)
      for(let i=0;i<13;i++){
        const level=bottom+.473+(h-bottom-.78)*i/13
        edge.rect(.18,edge.width-.36,level,level+.061,.079,0x9a9d99)
      }
      for(let i=0;i<5;i++)edge.rect(.151+i*(edge.width-.37)/4,.074,bottom+.338,h-.18,.107,0xc8ccc8,metal,.021)
    }
  }
  if(upper){
    for(const f of [[125.82,238.21,66.065,1.864],[125.87,232.08,66.053,1.867],[125.83,226.05,66.002,1.867],[125.86,219.98,65.968,1.872],[126.33,214.56,65.132,1.293]])fan(...f)

  }
  if(podium){
    zCourt(campus,root,maps,{batch,front,east,wall,layers})
    for(const [w,lo,hi] of [
      [west(179.26,175.68,136.535,.061),6.31,13.42],
      [west(189.164,184.716,135.25,.047),5.65,14.485],
      [west(180.96,179.26,136.547,.061),12.26,14.313],
      [west(185.705,180.96,136.547,.061),12.26,15.304],
      [wall(-135.56,-175.63,-134.73,-173.06,.07),7.32,11.872]
    ]){
      w.rect(0,w.width,lo,hi,.029,0x8a9c69,grass)
      w.rect(0,w.width,hi-.068,hi+.019,.057,0x828579,metal,-.136)
      leafWall(w,lo+.41,hi-lo-.789)
    }
    leafWall(wall(-117.56,-181.786,-136.46,-179.32,.088),8.22,2.99)
    leafWall(east(253.45,267.72,100.79,.107),17.5,6.42)
    for(const bed of [[130.34,249.49,132.53,275.6,31.449],[103.56,288.37,105.35,303.61,31.45],
                      [130.66,301.95,132.44,325.96,31.584],[114.83,329.89,117.94,333.78,31.62],
                      [109.76,315.11,112.47,323.25,24.158],[120.05,293.76,123.91,297.53,24.162],
                      [131.81,288.6,134.47,301.15,24.041],[116.17,318.35,119.88,322.11,24.089]])garden(...bed)
    for(let i=0;i<6;i++)field(129.408+i*.131,256.26,129.522+i*.131,275.73,30.85,0xd0af8b,wood)
    for(const pair of [[311.51,317.07],[322.37,326.04]])for(let i=0;i<4;i++)field(130+i*.135,pair[0],130.118+i*.135,pair[1],30.746,0xd2ae8b,wood)
    for(let i=0;i<=13;i++)field(121.84,256.16+i*1.073,125.046,256.26+i*1.073,33.059,aluminium,metal)
    for(const z of [279.31,328.39])east(z,z+7.42,131.41,.01).screen([31.77],30.16,33.14,7,.092)
  }
  const landing=new T.Group()
  landing.name='Block Z · landing'
  landing.rotation.copy(root.rotation)
  layers.forEach((layer,i)=>layer.addTo(i>=backSheet?landing:root))
  if(landing.children.length)(campus.getObjectByName('B365291865802063A0')||campus).attach(landing)
  scene.add(root)
  return panes.set
}
