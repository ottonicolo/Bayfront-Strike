const tau=Math.PI*2
const deck={canopy:'#739967',switchyard:'#657783',highrise:'#718da1',campus:'#a5ad9e'}
const paving={lab:'#93aab0',garden:'#92a48d',plaza:'#c1b898',library:'#c2b4a4',market:'#bdab8b',station:'#9aa9aa',academy:'#b7aa95',arts:'#c3aa94',residence:'#b6af99',sport:'#a9b7a0'}
const roofs={glass:['#346b85','#81bfca','#c3e9eb'],metal:['#485971','#8ea7b8','#e0e3da'],brick:['#894f44','#ce8267','#ffd6a6'],stone:['#786951','#c8af87','#f5dfbd']}
const cases={
  low:['#815b39','#d29b56','#ffd479'],tower:['#223847','#496370','#88d8c9'],
  fin:['#213542','#4a697a','#adc8cf'],bulk:['#2e424f','#9ba8aa','#dde1d3'],
  pod:['#293e49','#647f89','#b2cbce'],wall:['#394850','#738084','#dee2d5'],
  column:['#253942','#a5b6af','#ede8c8'],planter:['#394f47','#66875d','#b3c788']
}

export function paintAtlas(canvas,arena,texture){
  const w=arena.width,d=arena.depth,scale=(arena.id==='campus'?2304:1728)/(2*d)
  canvas.width=Math.round(2*w*scale)
  canvas.height=Math.round(2*d*scale)
  const g=canvas.getContext('2d')
  g.translate(canvas.width/2,canvas.height/2)
  g.scale(canvas.width/(2*w),canvas.height/(2*d))
  paintGround(g,arena,texture)
  return canvas
}

export function paintGround(g,arena,texture,view){
  const campus=arena.id==='campus',lawn=arena.id==='canopy',yard=arena.id==='switchyard'
  const w=arena.width,d=arena.depth
  const halfX=view?view.w*.5/view.k:w,halfZ=view?view.h*.5/view.k:d
  const midX=view?.x??0,midZ=view?.z??0
  const seen=(b,pad=1)=>Math.abs(b.x-midX)<halfX+b.w*.5+pad&&Math.abs(b.z-midZ)<halfZ+b.d*.5+pad
  let seed=99124
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  function rect(x,z,width,depth,color){
    g.fillStyle=color
    g.fillRect(x-width*.5,z-depth*.5,width,depth)
  }
  function edge(x,z,width,depth,ink,size){
    g.lineWidth=size;g.strokeStyle=ink
    g.strokeRect(x-width*.5,z-depth*.5,width,depth)
  }
  function round(x,z,r,ink,size=0){
    g.beginPath()
    g.arc(x,z,r,0,tau)
    if(size){
      g.strokeStyle=ink;g.lineWidth=size;g.stroke()
    }else{g.fillStyle=ink;g.fill()}
  }
  function gradient(x,z,w,d,from,to){
    const c=g.createLinearGradient(x-w*.5,z-d*.5,x+w*.5,z+d*.5)
    c.addColorStop(0,from);c.addColorStop(1,to)
    return c
  }
  function stripes(width,depth,step,color){
    g.save()
    g.beginPath();g.rect(-width/2,-depth/2,width,depth);g.clip()
    g.rotate(-.55)
    const r=(width+depth)*.5
    for(let x=-r;x<r;x+=step)rect(x,0,step*.44,2*r,color)
    g.restore()
  }
  function grass(x,z,width,depth){
    g.save();g.translate(x,z)
    rect(0,0,width,depth,gradient(0,0,width,depth,'#587e54','#8eaf69'))
    stripes(width,depth,Math.min(width/5,6),'#e4ffc310')
    g.restore()
  }
  function road(at,cross){
    g.save()
    if(cross)g.transform(0,1,1,0,0,0)
    g.translate(at,0)
    rect(0,0,10,432,'#4f646b')
    rect(0,0,8.9,432,'#53666b')
    g.restore()
  }
  function crossings(at,cross){
    g.save()
    if(cross)g.transform(0,1,1,0,0,0)
    g.translate(at,0)
    for(let i=-2;i<=2;i++){
      const k=i*84
      for(const s of [-1,1]){
        rect(s*4.83,k,.28,74,'#dae1cf')
        rect(s*4.33,k,.24,74,'#f3c271')
        rect(s*2.03,k-s*29,3.84,.32,'#e1ddbd')
        for(let j=0;j<12;j++)rect((j-5.5)*.684,k+s*33.14,.36,3.29,'#e1ddbdad')
      }
      for(let j=-5;j<=5;j++)rect(0,k+5.35*j,.18,2.75,'#f4f1d8c7')
    }
    g.restore()
  }
  function park({x,z,w,d,kind}){
    if(kind==='lawn'){
      rect(x,z,w+.58,d+.58,'#dcd4b4')
      grass(x,z,w,d)
    }else if(kind==='paving'){
      rect(x,z,w,d,'#c7c1a8')
      for(let i=0;i<Math.floor(w/4);i++)rect(x-(w-.46)*.5+4*i,z,.15,d,'#a6ada3')
    }else if(kind==='court'||kind==='track'){
      g.save();g.translate(x,z)
      if(w>d)g.rotate(Math.PI/2)
      const line='#fff0d5c7'
      if(kind==='court'){
        rect(0,0,31,51,'#429d8a')
        edge(0,0,27,46,line,.24)
        rect(0,0,27,.26,line)
        round(0,0,4.17,line,.27)
        for(const s of [-1,1]){
          edge(0,s*19.5,21,7,line,.22)
          edge(0,s*20.25,10,5.5,line,.21)
          round(0,s*18.9,.4,line)
        }
      }else{
        rect(0,0,40,62,'#bf7054')
        for(let j=1;j<5;j++)edge(0,0,40-j*1.824,62-j*1.824,line,.14)
      }
      g.restore()
    }
  }
  function terrace(b){
    const {x,z,w,d,h,ramp}=b
    const light='#adbfcd',dark='#687987'
    rect(x-Math.sign(x)*.66,z,w,d-2*ramp,'#24333972')
    rect(x,z,w,d,light)
    for(let i=0;i<2;i++){
      const q=(i?1:-1)*(d-ramp)/2
      rect(x,z+q,w,ramp,gradient(x,z+q,0,ramp,i?light:dark,i?dark:light))
      for(let k=-1;k<=1;k++){
        const u=x+w*.275*k
        g.strokeStyle='#fff6d4c2';g.lineWidth=.16
        for(const v of [-.6,.6]){
          g.beginPath();g.moveTo(u-.82,z+q+v);g.lineTo(u,z+q+v+(i?-.54:.54));g.lineTo(u+.82,z+q+v);g.stroke()
        }
      }
    }
    for(let k=b.z0+.34;k<b.z1;k+=.45)rect(x,k,w-.65,.052,'#2639445e')
    for(const s of [-1,1])rect(x+s*(w/2-.16),z,.16,d,'#ffe09b')
    rect(x-Math.sign(x)*w/2,z,.23,d-2*ramp,'#3b5665')
    edge(x,z,w,d,'#294963',.06*h)
  }
  function freight(){
    for(let i=-w;i<w;i+=2.51)rect(i,0,.033,2*d,'#233b4f72')
    for(let i=-d;i<d;i+=3.02)rect(0,i,2*w,.033,'#233b4f72')
    for(const j of [-1,0,1]){
      const x=j*(yard?12.7:13.44)
      rect(x,0,3.08,d*2,'#475e698c')
      for(const s of [-1,1]){
        rect(x+1.44*s,0,.09,d*2,'#e1c998')
        rect(x+.947*s,0,.12,d*2,'#c0c9c4')
        for(let u=-d+.45;u<d-.24;u+=1.824)rect(x+s*1.21,u,.14,1.265,'#a19986')
      }
    }
    if(yard){
      for(const z of [-28,-11.6,11.6,28]){
        rect(0,z,2*w,.73,'#373e4633')
        for(let k=-w;k<w;k+=1.72)rect(k,z,1.1,.125,'#ecad62c9')
        for(const s of [-1,1])rect((w-.32)*s,z,.64,1.05,'#e49448')
      }
    }
    for(const bank of arena.ridges)terrace(bank)
  }
  function tree(b){
    const x=b.x,z=b.z,r=campus?1.82+b.h*.09:1.53
    seed=(x*18120+z*12325)>>>0
    round(x-.56*r,z-.48*r,r,'#122b3566')
    round(x,z,r,'#305f47')
    for(let j=0;j<8;j++){
      const a=tau*j/8
      const q=x+r*.62*Math.cos(a),u=z+r*.62*Math.sin(a)
      round(q,u,(.35+.19*rand())*r,u>z?'#79ab61':'#46794e')
    }
    round(x,z,.7*r,'#588e54')
    round(x+r*.12,z+r*.11,.48*r,'#94b96c')
    round(x,z,campus?.52:.51,'#284d40')
  }
  function seating(b){
    const dir=b.x<0?1:-1
    g.save();g.translate(b.x,b.z);g.rotate(dir>0?-2.79:-2.85159)
    const r=b.w/2
    g.beginPath();g.ellipse(0,0,r,b.d/2,0,0,tau)
    g.fillStyle='#cd9d68';g.fill()
    g.lineWidth=.18;g.strokeStyle='#624b40';g.stroke()
    g.clip()
    for(let j=-2;j<2;j+=.18)rect(0,j,b.w,.04,'#926343')
    g.restore()
  }
  function roof(b){
    const {x,z,w,d,skin}=b
    const [edgeColor,color,lit]=roofs[skin]
    rect(x,z,w,d,edgeColor)
    rect(x+.16,z+.19,w-.76,d-.86,lit)
    rect(x,z,w-1.45,d-1.45,gradient(x,z,w,d,color,lit))
    edge(x,z,w-2.38,d-2.38,edgeColor+'88',.28)
    g.save();g.translate(x,z)
    if(w<d)g.rotate(Math.PI/2)
    const length=Math.max(w,d),breadth=Math.min(w,d)
    const x0=length*.26,z0=breadth*.16
    const wing=Math.min(breadth*.36,4.25)
    rect(-length*.17-.34,-.47,length*.44,wing,'#32465075')
    rect(-length*.17,0,length*.44,wing,'#3d5867')
    for(let j=0;j<Math.floor(length*.44/1.48);j++){
      rect(-length*.39+.79+j*1.48,0,1.18,wing-.38,skin==='brick'?'#896966':'#66899a')
    }
    rect(x0-.37,z0-.42,wing,wing,'#42545e74')
    rect(x0,z0,wing,wing,'#ece4cc')
    round(x0,z0,wing*.36,'#5c7578')
    round(x0,z0,wing*.18,'#acbec0')
    if(length>22){
      rect(x0,-z0,wing,2.35,edgeColor)
      rect(x0+.15,-z0+.13,wing-.43,1.81,'#c9d4cf')
    }
    g.restore()
  }
  function cover(b){
    const {x,z,w,d,style}=b
    const cargo=style==='cargo'
    const [outline,color,lit]=cargo?(x>0?['#824538','#dd6949','#ffbd7a']:['#2c4e60','#438aab','#8dcce0']):cases[style]||cases.pod
    const inset=Math.min(w,d)*(campus?.19:.077)
    rect(x,z,w,d,outline)
    rect(x+inset*.12,z+inset*.12,w-inset*2,d-inset*2,gradient(x,z,w,d,color,lit))
    if(cargo||style==='fin'){
      g.save();g.translate(x,z)
      if(w<d)g.rotate(Math.PI/2)
      const l=Math.max(w,d),a=Math.min(w,d),step=cargo?.44:.55
      for(let i=step-l/2;i<l/2-step*.53;i+=step)rect(i,0,step*.39,a*.68,outline+'88')
      g.restore()
    }else if(style==='planter'){
      rect(x,z,w-inset*3,d-inset*3,'#5c824b')
    }else if(!campus){
      const ring=Math.min(w,d)*.46
      edge(x,z,w-ring,d-ring,outline+'8c',.064)
      if(style==='tower'){
        round(x,z,ring*.45,'#162d41')
        round(x,z,ring*.32,'#77dbc3',.076)
      }
      if(b.h>1.6)rect(x,z+d*.375,w*.58,.076,z>0?'#59eed4':'#ff9168')
    }
  }
  rect(0,0,2*w,2*d,deck[arena.id])
  if(campus){
    for(const draw of [road,crossings])for(const at of arena.roads){
      if(Math.abs(at-midX)<halfX+6)draw(at,false)
      if(Math.abs(at-midZ)<halfZ+6)draw(at,true)
    }
    for(const b of arena.districts){
      if(!seen(b))continue
      rect(b.x,b.z,b.w,b.d,paving[b.kind])
      edge(b.x,b.z,71.8,71.8,'#ebd296a1',.65)
      edge(b.x,b.z,69.1,69.1,'#616d6d99',.18)
    }
    for(const s of arena.surfaces)if(seen(s))park(s)
  }else{
    if(lawn)grass(0,0,2*w,2*d)
    else freight()
    for(const sign of [-1,1]){
      const color=sign<0?'#ff8a58':'#62e2ca'
      rect(0,sign*(d-5.23),w*2-.8,.16,color)
      for(const j of [-1,1])rect(j*(w-1.09),sign*(d-3.08),.17,4.32,color)
    }
  }
  for(let i=0;i<(campus?7000:4600);i++){
    const a=rand(),q=rand(),len=(.035+.13*rand())*(campus?7:1)
    const x=2*w*a-w,z=2*d*q-d
    if(Math.abs(x-midX)<halfX+len&&Math.abs(z-midZ)<halfZ+len)rect(x,z,len,len*.41,i%3?'#fff7b717':'#12283421')
  }
  if(texture){
    g.save();g.globalAlpha=.25;g.globalCompositeOperation='soft-light'
    g.drawImage(texture,-w,-d,w*2,d*2)
    g.restore()
  }
  for(const b of arena.blocks){
    if(b.style==='tree'||b.style==='bench'||!seen(b,6))continue
    const q=Math.min(b.h*(campus?.146:.19),5)
    rect(b.x-q*.7,b.z-q,b.w+q*.46,b.d+q*.3,'#1526366a')
  }
  for(const b of arena.blocks){
    if(!seen(b))continue
    if(b.style==='building')roof(b)
    else if(b.style==='bench')seating(b)
    else if(b.style!=='tree'&&b.style!=='column')cover(b)
  }
  if(campus){
    for(const s of arena.surfaces)if(s.kind==='water'){
      rect(s.x,s.z,s.w,s.d,'#3489a1')
      edge(s.x,s.z,s.w-.65,s.d-.65,'#86e5ee',.42)
      for(let i=0;i<5;i++)rect(s.x+(rand()-.5)*s.w*.4,s.z+(rand()-.5)*s.d*.7,s.w*.39,.21,'#80d9d7')
    }
    for(const b of arena.canopies){
      if(!seen(b))continue
      g.save();g.translate(b.x,b.z)
      rect(0,0,b.w,b.d,'#cee8ea32')
      stripes(b.w,b.d,3.2,'#d2e9e640')
      edge(0,0,b.w,b.d,'#42606baf',.36)
      g.restore()
    }
    for(const b of arena.blocks)if(b.style==='column'&&seen(b))cover(b)
  }
  for(const b of arena.blocks)if(b.style==='tree'&&seen(b,6))tree(b)
  edge(0,0,w*2,d*2,'#e1e8d1',campus?1.35:.21)
}
