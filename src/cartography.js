import {clamp} from './arena.js'
import {districtName,t} from './language.js'
import {paintGround} from './map-art.js'

const ink='#0d2532',white='#fffaf0',mint='#60ffdb',ember='#ff6942',sun='#ffd45d'
const tau=Math.PI*2
const font=' "Badge","Harbor","PingFang SC","Microsoft YaHei",sans-serif'
const columns='ABCDE'
const campusTiles=[-216,-126,-42,42,126,216]
const divisions=(half,count)=>Array.from({length:count+1},(_,i)=>half*(2*i/count-1))

function cells(layout){
  if(layout.id==='campus')return [campusTiles,campusTiles]
  return [divisions(layout.width,3),divisions(layout.depth,5)]
}
export function sector(layout,p){
  const [x,z]=cells(layout)
  const locate=(a,q)=>{
    let i=0
    while(i<a.length-2&&q>=a[i+1]-1e-9)i++
    return i
  }
  const i=locate(x,p.x),j=locate(z,p.z)
  const district=layout.districts?.[i+j*5]
  return columns[i]+(j+1)+' · '+(district?districtName(district.id):t(layout.id))
}
export function pinAt(layout,x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>layout.width+.001||Math.abs(z)>layout.depth+.001)return null
  return {x:clamp(x,-layout.width,layout.width),z:clamp(z,-layout.depth,layout.depth)}
}
export function course(origin,target){
  const x=target.x-origin.x,z=target.z-origin.z
  const angle=x||z?Math.atan2(x,-z):0
  return {angle,metres:Math.round(Math.hypot(x,z)),heading:(Math.round(angle*360/tau)+360)%360}
}

export class MapView{
  constructor(layout,w,h,pad){
    this.layout=layout
    this.zoom=1
    this.x=this.z=0
    this.limit=layout.id==='campus'?8:5
    this.resize(w,h,pad)
  }
  resize(w,h,pad=this.pad){
    this.w=Math.max(1,w);this.h=Math.max(1,h)
    this.pad=Math.min(pad??22,this.w*.21,this.h*.21)
    this.fit=Math.min((this.w/2-this.pad)/this.layout.width,(this.h/2-this.pad)/this.layout.depth)
    this.restrict()
  }
  get k(){return this.fit*this.zoom}
  px(x){return this.w/2+(x-this.x)*this.k}
  py(z){return this.h/2+(z-this.z)*this.k}
  point(u,v){return {x:this.x+(u-this.w/2)/this.k,z:this.z+(v-this.h/2)/this.k}}
  restrict(){
    const x=Math.max(0,this.layout.width-(this.w*.5-this.pad)/this.k)
    const z=Math.max(0,this.layout.depth-(this.h*.5-this.pad)/this.k)
    this.x=clamp(this.x,-x,x);this.z=clamp(this.z,-z,z)
  }
  zoomAt(zoom,u=this.w/2,v=this.h/2){
    if(!Number.isFinite(zoom+u+v))return
    const anchor=this.point(u,v)
    this.zoom=clamp(zoom,1,this.limit)
    this.x=anchor.x-(u-this.w/2)/this.k
    this.z=anchor.z-(v-this.h/2)/this.k
    this.restrict()
  }
  shift(dx,dy){
    this.x-=dx/this.k;this.z-=dy/this.k
    this.restrict()
  }
  center(p){
    this.x=p.x;this.z=p.z
    this.zoom=Math.max(this.zoom,this.layout.id==='campus'?3.1:1.85)
    this.restrict()
  }
  choice(u,v,pin,touch=false){
    if(pin){
      const spot=pinLocation(this,pin,false)
      const x=u-spot.x,y=v-spot.y
      const icon=spot.y<28.5?16:-16
      const radius=touch?17:10
      if(Math.hypot(x,y)<radius)return null
      if(spot.edge&&Math.hypot(u-this.px(pin.x),v-this.py(pin.z))<radius)return null
      if(!spot.edge&&Math.hypot(x,y-icon)<(touch?19:13))return null
    }
    const {x,z}=this.point(u,v)
    return pinAt(this.layout,x,z)??undefined
  }
}

function pinLocation(v,pin,mini){
  const dx=v.px(pin.x)-v.w/2,dy=v.py(pin.z)-v.h/2
  const pad=mini?11:15
  const k=clamp(Math.min((v.w/2-pad)/Math.abs(dx),(v.h/2-pad)/Math.abs(dy)),0,1)
  return {x:v.w/2+dx*k,y:v.h/2+dy*k,edge:k<1}
}

function line(g,x,y,u,v,color,width=1){
  g.strokeStyle=color;g.lineWidth=width
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
}
function dot(g,x,y,r,color,width=0){
  g.beginPath();g.arc(x,y,r,0,tau)
  if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
  else{g.fillStyle=color;g.fill()}
}
function label(g,words,x,y,size,color=white,maxWidth=999,stroke=3){
  g.font='700 '+size+'px'+font
  g.textAlign='center';g.textBaseline='middle'
  if(stroke){
    g.lineWidth=stroke;g.strokeStyle='#071a29eb'
    g.strokeText(words,x,y,maxWidth)
  }
  g.fillStyle=color;g.fillText(words,x,y,maxWidth)
}
function chevron(g,x,y,angle,size,color,aim=false){
  g.save();g.translate(x,y);g.rotate(angle);g.scale(size,size)
  if(aim){
    const glow=g.createLinearGradient(0,0,0,-4.5)
    glow.addColorStop(0,'#fff6cfc2');glow.addColorStop(1,'#fff9d900')
    g.beginPath();g.moveTo(0,0);g.lineTo(-3,-4.3);g.lineTo(3,-4.3)
    g.fillStyle=glow;g.fill()
  }
  g.beginPath();g.moveTo(0,-1.24);g.lineTo(.84,1);g.lineTo(0,.58);g.lineTo(-.84,1);g.closePath()
  g.strokeStyle=ink;g.lineWidth=.36;g.stroke()
  g.fillStyle=color;g.fill()
  g.restore()
}

function guideGrid(g,v){
  const [cols,rows]=cells(v.layout)
  const q=v.pad*.5
  const size=clamp(v.pad*.62,9,13)
  g.save()
  for(let i=0;i<cols.length-1;i++){
    const a=v.px(cols[i]),b=v.px(cols[i+1])
    if(a>v.w-v.pad||b<v.pad)continue
    if(i)line(g,a,v.py(-v.layout.depth),a,v.py(v.layout.depth),'#142c3b41')
    label(g,columns[i],clamp((a+b)*.5,v.pad+12,v.w-v.pad-12),q,size,'#daebee')
  }
  for(let j=0;j<rows.length-1;j++){
    const a=v.py(rows[j]),b=v.py(rows[j+1])
    if(a>v.h-v.pad||b<v.pad)continue
    if(j)line(g,v.px(-v.layout.width),a,v.px(v.layout.width),a,'#142c3b41')
    label(g,String(j+1),q,clamp((a+b)*.5,v.pad+12,v.h-v.pad-12),size,'#daebee')
  }
  g.restore()
}

const signs={
  lab:[[[-2,-5],[2,-5]],[[1,-5],[1,-1],[5,5],[-5,5],[-1,-1],[-1,-5]],[[-2,2],[2,2]]],
  library:[[[-6,-4],[-2,-4],[0,-3],[2,-4],[6,-4],[6,4],[2,4],[0,5],[-2,4],[-6,4],[-6,-4]],[[0,-3],[0,4]]],
  academy:[[[-6,-2],[0,-5],[6,-2],[0,1],[-6,-2]],[[-4,0],[-4,3],[0,5],[4,3],[4,0]],[[6,-2],[6,2]]],
  market:[[[-5,0],[-5,5],[5,5],[5,0]],[[-6,0],[-4,-5],[4,-5],[6,0],[-6,0]],[[-1,5],[-1,2],[2,2],[2,5]]],
  station:[[[-4,3],[-4,-5],[4,-5],[4,3],[-4,3]],[[-4,-1],[4,-1]],[[-2,3],[-4,5]],[[2,3],[4,5]]],
  sport:[[[-6,-4],[6,-4],[6,4],[-6,4],[-6,-4]],[[0,-4],[0,4]]],
  arts:[[[-3,4],[-3,-3],[4,-5],[4,2]],[[-3,-1],[4,-3]]],
  garden:[[[0,5],[0,1]],[[-4,1],[0,-6],[4,1],[-4,1]]],
  plaza:[[[-5,5],[5,5]],[[-3,5],[-1,-5],[1,-5],[3,5]]],
  residence:[[[-6,-.5],[0,-5],[6,-.5]],[[-4,-2],[-4,5],[4,5],[4,-2]],[[0,5],[0,2]]]
}
function symbol(g,kind,x,y){
  dot(g,x,y,10,'#102d3bdf')
  g.save();g.translate(x,y)
  g.strokeStyle='#fff8dd';g.lineWidth=1.35
  for(const path of signs[kind]){
    g.beginPath()
    for(const [u,v] of path)g.lineTo(u,v)
    g.stroke()
  }
  if(kind==='sport')dot(g,0,0,1.87,white,1.17)
  if(kind==='arts'){dot(g,-4.4,4,1.94,white);dot(g,2.6,2,1.94,white)}
  g.restore()
}
function regions(g,v){
  if(!v.layout.districts)return
  const step=v.k*84,wide=step>95
  const size=clamp(step*.13,9,16)
  for(const a of v.layout.districts){
    const x=v.px(a.x),y=v.py(a.z)
    if(x<0||x>v.w||y<0||y>v.h)continue
    if(wide)symbol(g,a.kind,x,y-10)
    label(g,districtName(a.id).toUpperCase(),x,y+(wide?9:0),size,white,step*.88,size*.26)
  }
}
function rings(g,v,game,small){
  const r=game.zone,p=game.hero.position,k=v.k
  const x=v.px(r.x),z=v.py(r.z),radius=Math.max(.01,r.radius*k)
  const nx=v.px(r.nextX),nz=v.py(r.nextZ),next=Math.max(.01,r.nextRadius*k)
  g.fillStyle='#b342325e'
  g.beginPath();g.rect(0,0,v.w,v.h);g.moveTo(x+radius,z);g.arc(x,z,radius,0,tau);g.fill('evenodd')
  dot(g,x,z,radius,'#06354892',small?2.8:4.5)
  dot(g,x,z,radius,mint,small?1.65:2.45)
  g.setLineDash(small?[4,3]:[8,5])
  dot(g,nx,nz,next,'#183346a3',small?2.8:4)
  dot(g,nx,nz,next,white,small?1.5:2)
  const length=Math.hypot(p.x-r.nextX,p.z-r.nextZ)
  if(length>r.nextRadius){
    const sx=v.px(p.x),sy=v.py(p.z)
    const end=1-r.nextRadius/length
    line(g,sx,sy,sx+(nx-sx)*end,sy+(nz-sy)*end,'#fff9da',small?1.3:2)
  }
  g.setLineDash([])
}
function supplies(g,v,game,small){
  const p=game.hero.position
  for(const item of game.loot){
    const x=v.px(item.x),y=v.py(item.z)
    if(x<0||y<0||x>v.w||y>v.h||(p.x-item.x)**2+(p.z-item.z)**2>56*56)continue
    const r=small?3.16:4.8
    dot(g,x,y,r*1.39,'#123137')
    g.fillStyle=mint
    g.fillRect(x-r,y-r*.31,r*2,r*.62)
    g.fillRect(x-r*.31,y-r,r*.62,r*2)
  }
}
export function tracked(game,a){
  if(!a.alive||a===game.view)return false
  if(game.mode==='range')return true
  if(game.mode!=='royale')return a.team===0||a.spotted>0
  const p=game.hero.position,q=a.position
  return a.spotted>0&&(p.x-q.x)**2+(p.z-q.z)**2<=56**2
}
function actors(g,v,game,mini){
  for(const a of game.actors){
    if(!tracked(game,a))continue
    const x=v.px(a.position.x),y=v.py(a.position.z)
    if(x<0||y<0||x>v.w||y>v.h)continue
    if(!a.team)chevron(g,x,y,-a.yaw,mini?4.8:7.2,mint)
    else{
      const r=mini?3.6:5.2
      dot(g,x,y,r+1.3,ink)
      dot(g,x,y,r,ember)
      if(game.mode!=='range')dot(g,x,y,r*(1.54+1.6*(1-clamp(a.spotted/1.4,0,1))),'#ff7959cd',1.35)
    }
  }
}
function terminals(g,v,game,mini){
  game.arena.goals.forEach(([u,z],i)=>{
    if(game.linked>=0&&game.linked!==i)return
    const x=v.px(u),y=v.py(z),r=mini?8.5:12.2
    dot(g,x,y,r+1.8,ink)
    dot(g,x,y,r,game.linked===i?ember:'#fff0b1')
    label(g,'AB'[i],x,y+.5,r*1.61,ink,99,0)
  })
}
function target(g,v,p,pin,mini){
  const x=v.px(pin.x),y=v.py(pin.z)
  const dx=v.px(p.x),dy=v.py(p.z)
  const {metres}=course(p,pin)
  const {x:a,y:b,edge}=pinLocation(v,pin,mini)
  g.setLineDash(mini?[3,3]:[6,4])
  line(g,dx,dy,x,y,'#473924b8',mini?2.8:4)
  line(g,dx,dy,x,y,sun,mini?1.5:2)
  g.setLineDash([])
  if(edge)chevron(g,a,b,Math.atan2(x-a,b-y),mini?6:8,sun)
  else{
    const r=mini?5.2:9.5
    g.save();g.translate(x,y);g.scale(r,y<3*r?-r:r)
    g.fillStyle=sun;g.strokeStyle=ink;g.lineWidth=.28
    g.beginPath();g.moveTo(0,0)
    g.bezierCurveTo(-.37,-.45,-1,-1.05,-1,-1.7)
    g.arc(0,-1.7,1,Math.PI,tau)
    g.bezierCurveTo(1,-1.05,.37,-.45,0,0)
    g.closePath();g.stroke();g.fill()
    dot(g,0,-1.7,.39,ink)
    g.restore()
  }
  const above=edge?17:mini?22:37
  const py=b>above+8?b-above:b+(!edge&&b<(mini?16:29)?above:16)
  label(g,metres+' m',clamp(a,23,v.w-23),clamp(py,10,v.h-10),mini?11.4:15,sun,999,mini?2.8:3.8)
}

function scaleBar(g,v){
  const span=clamp(v.w*.135,42,90)
  const m=span/v.k,base=Math.pow(10,Math.floor(Math.log10(m)))
  const size=(m>=5*base?5:m>=2*base?2:1)*base
  const x=v.pad+6,y=v.h-v.pad*.53,w=size*v.k
  line(g,x,y,x+w,y,'#223646',4)
  line(g,x,y,x+w,y,white,2)
  for(const a of [x,x+w])line(g,a,y-3,a,y+2,white,1.5)
  label(g,Number(size.toPrecision(2))+' m',x+w+24,y,clamp(v.pad*.64,10,13))
}
function north(g,v,mini){
  const x=v.w-(mini?10:Math.max(15,v.pad*.7)),y=mini?10:23
  dot(g,x,y,mini?8.2:11.5,'#0e2333d4')
  label(g,'N',x,y,mini?10:14)
  if(!mini){
    g.fillStyle=ember
    g.beginPath();g.moveTo(x,y-19);g.lineTo(x-3.8,y-10);g.lineTo(x+3.8,y-10);g.fill()
  }
}
export function drawChart(g,base,game,v,pin,mini=false,detail=null){
  const player=game.view,p=player.position,arena=game.arena
  const x=v.px(-arena.width),y=v.py(-arena.depth)
  const w=arena.width*2*v.k,h=arena.depth*2*v.k
  g.save()
  g.setTransform(g.canvas.width/v.w,0,0,g.canvas.height/v.h,0,0)
  g.lineCap='round';g.lineJoin='round'
  g.fillStyle='#122935';g.fillRect(0,0,v.w,v.h)
  if(!mini){
    for(let i=0;i<v.w;i+=32)line(g,i,0,i,v.h,'#5a819323')
    for(let i=0;i<v.h;i+=32)line(g,0,i,v.w,i,'#5a819323')
  }
  if(detail&&w*g.canvas.width/v.w>base.width*1.06){
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip()
    g.translate(v.px(0),v.py(0));g.scale(v.k,v.k)
    paintGround(g,arena,detail.texture,v)
    g.restore()
  }else{
    g.imageSmoothingQuality=mini?'medium':'high'
    g.drawImage(base,x,y,w,h)
  }
  g.save();g.beginPath();g.rect(x,y,w,h);g.clip()
  if(game.mode==='royale')rings(g,v,game,mini)
  if(!mini)regions(g,v)
  if(game.mode==='royale')supplies(g,v,game,mini)
  if(game.mode==='relay')terminals(g,v,game,mini)
  g.restore()
  if(!mini)guideGrid(g,v)
  actors(g,v,game,mini)
  if(pin)target(g,v,p,pin,mini)
  const hx=v.px(p.x),hy=v.py(p.z)
  if(!mini){
    dot(g,hx,hy,15,'#1032487a')
    dot(g,hx,hy,15,'#edffffdd',1.3)
  }
  chevron(g,hx,hy,-player.yaw,mini?6.55:9.42,white,true)
  if(!mini)scaleBar(g,v)
  north(g,v,mini)
  g.restore()
}
