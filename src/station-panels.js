import * as T from 'three'

const navy='#122331',lime='#80942a',white='#fffef7'
const north=Math.PI,east=Math.PI/2,west=-east,south=0

function artwork(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=2048
  const ctx=canvas.getContext('2d')
  const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  const word=(text,x,y,pixels,color,width,font='600',family='"PingFang HK","Noto Sans CJK HK",sans-serif')=>{
    ctx.font=font+' '+pixels+'px '+family
    ctx.fillStyle=color
    ctx.fillText(text,x,y,width)
  }
  function stroke(x,y,u,v,w,color){
    ctx.lineWidth=w;ctx.strokeStyle=color
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()
  }
  function circle(x,y,r,color){
    ctx.fillStyle=color
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
  }
  const tiles=new Map()
  function cell(name,x,y,w,h,paint){
    ctx.save()
    ctx.translate(x,y)
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip()
    paint()
    ctx.restore()
    tiles.set(name,[(x+2)/2048,1-(y+h-2)/2048,(x+w-2)/2048,1-(y+2)/2048])
  }
  function arrow(x,y,d){
    ctx.save()
    ctx.translate(x,y);ctx.rotate(d*Math.PI*.5)
    for(const [a,b,u,v] of [[0,39,0,-36],[-36,-3,0,-38],[36,-3,0,-38]])stroke(a,b,u,v,13,white)
    ctx.restore()
  }
  const signs=[
    ['bay','B1','紅磡灣','Hung Hom Bay',0],['bayLeft','B1','海濱中心','Bayfront Centre',-1],
    ['bayRight','B1','紅磡灣','Hung Hom Bay',1],['arena','A1','海濱競技場','Bayfront Arena',0],
    ['arenaLeft','A1','海濱競技場','Bayfront Arena',-1],['arenaRight','A1','海濱競技場','Bayfront Arena',1],
    ['bus','A3','地面','Street Level',0],['road','A2','公共運輸交匯處','Transport Interchange',0],
    ['bus2','B2','置富都會','Metropolis Mall',0],['train','','列車','Trains',0],
    ['platform','','東鐵綫   屯馬綫','East Rail Line      Tuen Ma Line',1],['hhb','B1','海濱中心','Bayfront Centre',0]
  ]
  for(const [i,[key,exit,cn,en,d]] of signs.entries()){
    cell(key,i%2*1024,Math.floor(i/2)*136,1024,136,()=>{
      rect(0,0,1024,136,navy)
      if(exit){
        rect(9,9,120,118,'#0d7b48')
        word('出口',26,62,45,white,94)
        word('EXIT',27,108,37,white,87)
        rect(137,9,136,118,'#385370')
        word(exit,154,101,87,white,107,'700','Arial,sans-serif')
      }else{
        rect(21,14,100,107,'#109cca')
        rect(124,14,100,107,'#903425')
        word('鐵',42,90,58,white,77)
        word('路',145,90,58,white,77)
      }
      word(cn,300,63,54,white,575)
      word(en,301,112,37,white,579,'500','Arial,sans-serif')
      arrow(945,68,d)
    })
  }
  cell('station',0,816,1024,120,()=>{
    const g=ctx.createLinearGradient(0,0,0,120)
    g.addColorStop(0,'#cdc9bd');g.addColorStop(.46,'#fffef6');g.addColorStop(1,'#eee9da')
    rect(0,0,1024,120,g)
    word('紅磡站',168,87,77,navy,245,'700')
    word('Hung Hom Station',415,84,54,navy,508,'700','Arial,sans-serif')
    circle(115,60,38,'#971939')
    stroke(105,40,105,80,5,white);stroke(125,40,125,80,5,white);stroke(105,60,125,60,5,white)
  })
  for(const [j,key] of ['d','lift'].entries())cell(key,1024+j*512,1200,512,72,()=>{
    rect(0,0,512,72,navy)
    rect(5,5,70,62,j?'#ae8d2d':'#0d7b48')
    word(j?'↕':'D',22,53,45,white,45)
    word(j?'升降機':'尖沙咀東',94,33,28,white,307)
    word(j?'Lift':'Tsim Sha Tsui East',95,60,22,white,327,'500','Arial,sans-serif')
    ctx.save();ctx.translate(465,36);ctx.scale(.53,.53);arrow(0,0,0);ctx.restore()
  })
  cell('name',1024,816,1024,384,()=>{
    ctx.scale(1,.842)
    const g=ctx.createLinearGradient(0,0,1024,100)
    g.addColorStop(0,'#9c0e21');g.addColorStop(.46,'#cc1d36');g.addColorStop(1,'#941427')
    rect(0,0,1024,456,g)
    for(let i=0;i<16;i++)stroke(904+i*6,0,1024,372-i*16,1,'#f296a4')
    word('紅',125,263,263,white,300,'500','"Kaiti TC","STKaiti","KaiTi",serif')
    word('磡',343,361,252,white,298,'500','"Kaiti TC","STKaiti","KaiTi",serif')
    word('Hung Hom',626,256,38,white,281,'500','Arial,sans-serif')
  })
  for(const [i,k] of ['A1','A2','A3','B1','B2'].entries()){
    cell(k,i*202,936,202,480,()=>{
      const g=ctx.createLinearGradient(0,0,202,480)
      g.addColorStop(0,'#a3b939');g.addColorStop(1,lime)
      rect(0,0,202,480,g)
      ctx.strokeStyle=white;ctx.lineWidth=5
      ctx.strokeRect(23,74,156,155)
      word(k.charAt(0),35,195,113,white,99,'600','Arial,sans-serif')
      word(k.charAt(1),120,199,70,white,52,'500','Arial,sans-serif')
    })
  }
  cell('service',0,1416,374,632,()=>{
    rect(0,0,374,632,'#e1e0d9')
    rect(11,9,352,59,navy)
    word('出口  Exits',35,53,34,white,204)
    const items=[['A1','海濱競技場','Bayfront'],['A2','公共運輸交匯處','Transport Interchange'],['A3','地面','Street Level'],['B1','紅磡灣','Hung Hom Bay'],['B2','置富都會','Metropolis Mall'],['C','香港體育館','Hong Kong Coliseum']]
    for(const [i,[e,n,k]] of items.entries()){
      const y=81+i*91
      rect(20,y+1,73,65,'#345374')
      word(e,30,y+49,41,white,55)
      word(n,113,y+30,29,navy,240);word(k,113,y+61,22,navy,240,'500')
      rect(11,y+76,352,1,'#7a7974')
    }
  })
  cell('warning',1012,1272,292,141,()=>{
    rect(0,0,292,141,'#e5c24c')
    circle(62,70,48,'#e45c3f')
    circle(62,70,40,white)
    rect(34,66,58,9,navy);rect(87,66,11,9,'#786956')
    stroke(30,39,96,104,9,'#e45c3f')
    word('禁止吸煙',119,68,38,navy,154)
    word('No Smoking',123,103,26,navy,151)
  })
  cell('vend',374,1416,336,632,()=>{
    rect(0,0,336,632,'#f6f4ed')
    rect(16,22,304,270,navy)
    const shades=['#e95032','#4069c6','#a9b161','#c59637','#78badd','#cc6454']
    for(let i=0;i<4;i++)for(let j=0;j<10;j++){
      const x=28+28*j,y=28+i*66
      rect(x,y+5,20,41,shades[(i*3+j)%6])
      rect(x+3,y,14,7,white)
      rect(x,y+19,19,11,white)
      rect(x+3,y+49,13,4,'#89f670')
    }
    for(let i=0;i<4;i++)rect(21,84+i*66,293,4,'#ababab')
    rect(220,308,91,68,navy);rect(225,313,81,33,'#73c0a4')
    rect(268,390,43,29,'#68655d');rect(24,486,280,66,'#434241')
    rect(26,490,275,6,'#1c1d1b')
    for(let i=0;i<6;i++)rect(28,576+i*7,271,2,'#a6a69e')
  })
  cell('flora',710,1416,598,632,()=>{
    rect(0,0,598,632,'#e6d8cd')
    for(const [a,b,size] of [[216,236,1.1],[540,562,.87]]){
      ctx.save();ctx.translate(a,b);ctx.scale(size,size)
      for(let i=0;i<5;i++){
        ctx.rotate(1.257)
        ctx.fillStyle=i%2?'#a9293d':'#b64358'
        ctx.beginPath();ctx.moveTo(0,0)
        ctx.bezierCurveTo(-70,-68,-112,-170,-4,-155)
        ctx.bezierCurveTo(59,-205,92,-89,0,0);ctx.fill()
        for(let k=-3;k<=3;k++)stroke(0,0,k*12,-106-Math.abs(k)*5,.9,'#f1a79b')
      }
      circle(0,0,12,'#f5ca95');ctx.restore()
    }
    word('紅磡',27,484,62,navy,220)
    word('HUNG HOM',30,528,27,navy,280)
  })
  for(const [i,blue] of [[0,true],[1,false]])cell(blue?'sea':'brick',1308+370*i,1272,370,776,()=>{
    const g=ctx.createLinearGradient(0,0,0,776)
    g.addColorStop(0,blue?'#064a77':'#7b2335')
    g.addColorStop(1,blue?'#8ed5cb':'#dc9261')
    rect(0,0,370,776,g)
    word(blue?'紅磡灣':'海濱',32,100,65,white,311)
    word(blue?'Hung Hom Bay':'Bayfront',36,152,36,white,311)
    circle(243,303,78,blue?'#fff2c9':'#f5d698')
    for(let j=0;j<11;j++){
      const x=j*35,h=74+144*Math.sin(j*2.455)**2
      rect(x,554-h,34,h,blue?'#175478':'#773038')
      for(let y=539;y>563-h;y-=11)rect(x+5,y,20,3,'#c2bba2')
    }
    for(let j=0;j<22;j++)rect(Math.sin(j*2.301)*68,558+j*9,342,3,blue?'#96d4e4':'#ecc78e')
  })
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=8
  return {texture,tiles}
}

export function stationPanels(group,hardware,trim){
  const atlas=typeof document==='undefined'?null:artwork()
  const positions=[],uv=[],indices=[]
  function panel(key,x,y,z,d,w,h){
    if(!atlas)return
    const [u,v,a,b]=atlas.tiles.get(key)
    const k=positions.length/3,c=Math.cos(d),s=Math.sin(d)
    for(const [r,t] of [[-1,-1],[1,-1],[1,1],[-1,1]])positions.push(x+c*w*r*.5,y+h*t*.5,z-s*w*r*.5)
    uv.push(u,v,a,v,a,b,u,b)
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  function plate(key,x,y,z,d,w,h,depth=.098,col=0x263033,bezel=.044){
    const c=Math.cos(d),s=Math.sin(d)
    hardware.box(x+s*depth*.5,y,z+c*depth*.5,Math.abs(c)*(w+bezel)+Math.abs(s)*depth,h+bezel,Math.abs(s)*(w+bezel)+Math.abs(c)*depth,col)
    panel(key,x+s*(depth+.0015),y,z+c*(depth+.0015),d,w,h)
  }
  function sign(key,back,x,z,d,w=2.68,y=12.032){
    const h=w*.145,nx=Math.sin(d),nz=Math.cos(d)
    plate(key,x-nx*.045,y,z-nz*.045,d,w,h,.09)
    if(back)panel(back,x-nx*.0465,y,z-nz*.0465,d+Math.PI,w,h)
    const top=y+h/2
    for(const r of [-.36,.36])trim.box(x+nz*w*r,(top+12.62)/2,z-nx*w*r,.036,12.62-top,.036,0x888b88)
  }
  const marker=(key,x,z,d)=>plate(key,x,11.01,z,d,.922,2.378,.03,0x73736d,.014)
  function poster(x,z,d,blue){
    plate(blue?'sea':'brick',x,11.149,z,d,.843,1.516,.094,0x354049,.096)
  }
  function pair(x,z,d,flip){
    const c=Math.cos(d),s=Math.sin(d)
    poster(x-.47*c,z+.47*s,d,!flip)
    poster(x+.47*c,z-.47*s,d,flip)
  }
  function fan(x,y,z,r){
    const point=(a,v,h,t)=>[x+t,y+r*(Math.cos(a)*v+Math.sin(a)*h),z+r*(Math.sin(a)*v-Math.cos(a)*h)]
    for(const s of [1,.925,.61,.35]){
      const x0=x+.045*s
      trim.shaft([x0,y,z],[x0+.014,y,z],r*s,0x414542,28)
      for(let i=0;i<28;i++){
        const a=i*Math.PI/14,b=(i+1)*Math.PI/14
        trim.quad(point(a,s,0,.043),point(b,s,0,.043),point(b,s-.026,0,.043),point(a,s-.026,0,.043),0x454b49)
      }
    }
    for(let j=0;j<12;j++){
      const a=Math.PI*j/6
      trim.quad(point(a,.15,-.011,.047),point(a,.99,-.011,.047),point(a,.99,.011,.047),point(a,.15,.011,.047),0x343735)
    }
    for(let j=0;j<4;j++){
      const a=.64+Math.PI*j*.5
      const at=(v,h)=>point(a,v,h,.025)
      trim.quad(at(.02,0),at(.45,-.36),at(.89,.12),at(.59,.55),0x555955)
    }
    trim.box(x,12.453,z,.044,.306,.028,0x434d4b)
    for(let j=0;j<7;j++){
      const a=Math.PI*j/7
      trim.quad(point(a,.17,0,.051),point(a+.448,.17,0,.051),point(a+Math.PI,.17,0,.051),point(a+.448+Math.PI,.17,0,.051),0xadafaf)
    }
  }
  function port(x,z){
    trim.shaft([x,11.17,z],[x+.071,11.17,z],.41,0x404446,32)
    for(let i=0;i<24;i++){
      const at=t=>[x+.063,11.17+.399*Math.sin(t),z+.399*Math.cos(t)]
      trim.quad([x+.063,11.17,z],at(i*Math.PI/12),at((i+.5)*Math.PI/12),at((i+1)*Math.PI/12),i<12?0x607995:0x233644)
    }
    trim.box(x+.079,11.17,z,.028,.055,.815,0x293237)
    for(let i=0;i<5;i++){
      const d=(i-2)*.115,y=11.28+Math.abs(i-2)*.042
      trim.box(x+.066,(y+11.17)*.5,z+d,.003,y-11.17,.106,i%2?0x465561:0x384347)
    }
    for(let i=0;i<24;i++){
      const at=(t,r)=>[x+.078,11.17+r*Math.sin(t),z+r*Math.cos(t)]
      const a=i*Math.PI/12,b=(i+1)*Math.PI/12
      trim.quad(at(a,.407),at(b,.407),at(b,.355),at(a,.355),i>12?0x363c43:0x4d5152)
    }
  }
  plate('station',158.41,11.966,56.59,west,4.08,.298,.081,0x717675,.049)
  plate('arena',158.575,11.966,56.59,east,3.47,.298,.072)
  marker('A1',158.5,53.54,east)
  plate('service',158.5,11.22,60.21,east,.84,1.42,.054)
  plate('service',165.73,11.24,54.02,west,.828,1.4,.064)
  plate('bayLeft',165.73,11.448,56.23,west,3.017,.431,.118)
  plate('platform',165.73,10.975,56.23,west,3.017,.412,.118)
  plate('bayRight',162.46,11.346,12.73,south,3.14,.428)
  plate('bayLeft',254.02,11.381,15.116,west,3.16,.454)
  plate('warning',157.79,11.405,59.01,north,1.114,.52,.038,0x7b785c,.029)
  plate('warning',257.41,14.42,36.26,south,1.44,.648,.038,0x7b785c,.029)
  plate('service',174.158,11.188,17.91,north,.68,1.13,.038)
  pair(169.02,17.91,north,false)
  for(const [v,depth] of [[60.94,1.02],[64.92,.88]]){
    plate('vend',165.73,10.78,v,west,.991,1.858,depth,0xd5d5ce,.075)
    trim.box(165.73-depth,10.207,v,.053,.023,.82,0xa4a29e)
    trim.box(165.69-depth,10.523,v+.312,.073,.126,.151,0x283e47)
    trim.box(165.69-depth,11.644,v,.082,.025,.914,0xfff9e2)
  }
  pair(165.73,58.827,west,true)
  pair(165.73,62.941,west,false)
  sign('bay','arenaLeft',170.67,14.17,west,2.51,12.02)
  sign('bayRight','arenaRight',162.18,23.93,south)
  sign('bay','arenaRight',162.03,45.55,south)
  sign('train','arenaLeft',162.18,66.91,north)
  sign('platform',null,162.15,76.24,north)
  sign('platform',null,162.15,145.45,north)
  sign('train',null,172.612,88.71,north)
  sign('train',null,172.612,148.02,south)
  plate('arena',172.613,16.457,106.315,south,3.154,.438)
  plate('arenaRight',170.665,15.426,118.308,east,3.225,.441)
  plate('d',172.613,16.457,130.3,north,3.154,.438)
  plate('lift',174.72,12.047,75.67,west,2.12,.31)
  plate('arenaLeft',174.716,11.463,153.12,west,2.93,.417)
  plate('platform',174.716,11.414,82.88,west,2.877,.414)
  pair(174.712,79.657,west,false)
  pair(174.712,157.69,west,true)
  for(const z of [97.91,138.72]){
    for(const y of [12.838,14.751]){
      const q=z+(z<120?1:-1)*(y-13.807)*2.04
      plate('flora',170.578,y,q,east,1.435,1.478,.047)
      plate('sea',174.691,y,q,west,.894,1.469,.042)
    }
  }
  plate('station',181.919,15.58,118.27,west,5.47,.634,.125)
  for(const z of [116.566,120.0])plate('service',181.919,14.72,z,west,.732,1.172)
  for(const x of [176.15,181.434])plate('service',x,15.271,106.245,south,.738,1.187)
  for(const z of [21,22.42,29,30.42,40,41.42,50,51.42,62,63.42,70,78,87,104,113,128,145,165,190])port(158.5,z)
  for(const z of [25.45,35.46,45.4,66.81,81.1])pair(158.5,z,east,z>47)
  for(const z of [22.19,28.46,43.47,49.6,68.28,92.29,109.32,128.94,139.43,170.18,181.49,202.48])pair(165.73,z,west,z>60)
  marker('A2',173.209,17.91,north)
  marker('A3',173.32,-14.18,west)
  marker('B2',254.02,34.87,west)
  sign('bus',null,170.63,-7.31,south)
  sign('road',null,174.58,16.78,west,1.987,12.134)
  panel('bus2',252.224,12.002,38.6,west,2.82,.351)
  sign('bay','arenaLeft',191.02,15.24,west)
  sign('bayLeft','arena',240.89,15.24,west)
  sign('bayRight','arenaRight',250.14,4.16,south)
  sign('hhb','arenaLeft',276.71,-8.51,west)
  sign('hhb','arena',304.4,-8.14,west)
  plate('station',182.93,16,16.82,east,2.08,.297,.103)
  plate('station',185.15,16,-17.51,east,4.6,.432,.103)
  plate('station',252.225,12.002,38.60,east,4.25,.371,.08)
  marker('B1',254.02,-3.97,west)
  plate('station',255.41,11.997,-8.11,east,5.24,.397,.085,0x44443d,.044)
  panel('hhb',255.408,11.997,-8.11,west,3.11,.396)
  sign('bay','bus2',250.18,27.51,south)
  plate('bayRight',250.24,11.315,-11.44,south,2.86,.395,.095)
  for(const z of [-9.47,-6.67])fan(255.628,12.38,z,.221)
  for(const x of [165.55,237.78,241.25])pair(x,12.73,south,x>170)
  for(const z of [1.65,9.87,29.24])pair(254.02,z,west,z<4)
  for(const z of [-.92,5.43,24.91,30.12])pair(246.41,z,east,z>24)
  for(const z of [-4.78,-5.5]){
    const x=z===-4.78?259.42:274.18
    plate('name',x,11.105,z,north,5.7,2.37,.038,0x721426,.01)
    plate('flora',x+4.22,11.105,z,north,2.73,2.37,.038,0xdac7bc,.01)
  }
  for(const x of [186.84,198.01,209.18,220.35,231.52,242.69]){
    const flip=x>218
    pair(x,12.73,south,flip)
    plate(flip?'name':'flora',x,11.12,17.91,north,flip?5.6:3.25,2.38,.037,flip?0x801629:0xe6d8cc,.018)
  }
  plate('arenaLeft',246.41,11.312,-8.25,east,2.86,.396)
  pair(246.41,-5.36,east,false)
  for(const x of [264.22,285.74,302.17])pair(x,-11.44,south,x>277)
  for(const [x,z] of [[231.53,17.91],[259.42,-4.78],[274.18,-5.5],[294.81,-4.78]]){
    for(const r of [-1,1])for(let i=0;i<7;i++){
      const tone=['#a22336','#b8404c','#bd5361','#c76b75','#d38e91','#df9fa4','#e6bfbd'][i]
      trim.box(x+r*(2.87+i*.13),11.113,z-.017,.132,2.375,.024,tone)
    }
  }
  plate('name',294.81,11.112,-4.78,north,6.05,2.38,.037,0x841729,.015)
  for(const a of [false,true]){
    const u=a?234.55:174.73,v=a?34.1:75.67,dir=a?east:west,n=Math.sign(Math.sin(dir))
    for(const d of [-1,1]){
      hardware.box(u+.05*n,10.91,v+d*.413,.102,2.22,.817,0x888f90)
      hardware.box(u+.1*n,10.96,v+d*.931,.206,2.32,.18,0xc0bab1)
    }
    trim.box(u+.122*n,12.024,v,.21,.157,1.66,0x3e4753)
    trim.box(u+.12*n,11.06,v-1.16,.108,.33,.133,0x535452)
    trim.box(u+.183*n,11.06,v-1.16,.022,.081,.074,0xf4c788)
  }
  if(!atlas)return
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  const faces=new T.Mesh(geom,new T.MeshBasicMaterial({map:atlas.texture,toneMapped:false}))
  faces.name='U1 / wayfinding'
  group.add(faces)
}
