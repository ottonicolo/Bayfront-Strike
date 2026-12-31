import {clamp} from './arena.js'
import {mapLabels,bearing,localName,locationName,atlasFrame,legendText} from './polyu-atlas.js'
import {cores} from './polyu-outlines.js'
import {paintGround} from './map-art.js'
import {dropRules,dropPlane,dropTarget,deckSpot} from './drop.js'
import {building,buildings,roofAt,indoorLocal} from './places.js'
import {furnishings,roomName} from './floorplan.js'
import {storey,sameSpace} from './storeys.js'
import {languageIndex,t} from './language.js'

const ink='#0d2532',white='#fffaf0',mint='#60ffdb',ember='#ff6942',sun='#ffd45d'
const tau=Math.PI*2
const font=' "Badge","Harbor","PingFang SC","Microsoft YaHei",sans-serif'
const columns='ABCDE'
const divisions=(half,count)=>Array.from({length:count+1},(_,i)=>half*(2*i/count-1))
const grids=new WeakMap()
function cells(layout){
  if(!grids.has(layout)){
    const [cols,rows]=layout.id==='campus'?[5,7]:layout.depth>layout.width?[3,5]:[5,4]
    grids.set(layout,[divisions(layout.width,cols),divisions(layout.depth,rows)])
  }
  return grids.get(layout)
}
export function sector(layout,p){
  const [x,z]=cells(layout)
  const locate=(a,q)=>{
    let i=0
    while(i<a.length-2&&q>=a[i+1]-1e-9)i++
    return i
  }
  const i=locate(x,p.x),j=locate(z,p.z)
  return columns[i]+(j+1)+' · '+locationName(layout,p)
}
const floorCode=(h,i)=>h.code+' '+(i===0?'G':i===h.floors?'R':i+'F')
export function areaName(game){
  const a=game.view
  const house=a.place&&building(game.arena,a.place)
  if(!house)return sector(game.arena,a.position)
  if(!a.inside)return house.code+' · '+legendText('deck')
  const i=storey(house,a.position)
  return floorCode(house,i)+' · '+roomName(house,i,languageIndex())
}
export function radarName(game){
  const a=game.view,h=a.inside&&building(game.arena,a.place)
  const name=h?localName(h):areaName(game)
  return name.length>17?name.replace(/ Building$/,'').replace('Jockey Club ',''):name
}
function sameLevel(game,item){
  const a=game.view
  if(!sameSpace(a,item))return false
  if(!a.inside)return true
  const h=building(game.arena,a.place)
  return !!h&&storey(h,a.position)===storey(h,item.position??item)
}
export function pinName(game,p){
  const h=roofAt(game.arena,p.x,p.z)
  if(!h)return sector(game.arena,p)
  return h.code+' · '+legendText('deck')
}
export function airborne(game){
  return !!(game.drop&&!game.drop.done&&game.view.drop&&game.view.drop.stage!=='landed')
}
export function roofPin(h,x,z){
  const point=deckSpot(h,x,z)
  return {x:point.x,z:point.z}
}
export function pinAt(layout,x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>layout.width+.001||Math.abs(z)>layout.depth+.001)return null
  return {x:clamp(x,-layout.width,layout.width),z:clamp(z,-layout.depth,layout.depth)}
}
export function course(origin,target){
  const x=target.x-origin.x,z=target.z-origin.z
  const angle=x||z?Math.atan2(x,-z):0
  return {angle,metres:Math.round(Math.hypot(x,z)),heading:x||z?(Math.round((angle+bearing)*360/tau)+360)%360:0}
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
    const h=this.airborne&&roofAt(this.layout,x,z)
    if(h)return roofPin(h,x,z)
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
  g.save();g.setLineDash([3,4])
  for(let i=0;i<cols.length-1;i++){
    const a=v.px(cols[i]),b=v.px(cols[i+1])
    if(a>v.w-v.pad||b<v.pad||b-Math.max(a,v.pad)<15||Math.min(b,v.w-v.pad)-a<15)continue
    if(i)line(g,a,v.py(-v.layout.depth),a,v.py(v.layout.depth),'#142c3b37')
    label(g,columns[i],clamp((a+b)*.5,v.pad+12,v.w-v.pad-16),q,size,'#daebee')
  }
  for(let j=0;j<rows.length-1;j++){
    const a=v.py(rows[j]),b=v.py(rows[j+1])
    if(a>v.h-v.pad||b<v.pad||b-Math.max(a,v.pad)<15||Math.min(b,v.h-v.pad)-a<15)continue
    if(j)line(g,v.px(-v.layout.width),a,v.px(v.layout.width),a,'#142c3b37')
    label(g,String(j+1),q,clamp((a+b)*.5,v.pad+12,v.h-v.pad-12),size,'#daebee')
  }
  g.restore()
}

const signs={
  library:[[[-6,-4],[-2,-4],[0,-3],[2,-4],[6,-4],[6,4],[2,4],[0,5],[-2,4],[-6,4],[-6,-4]],[[0,-3],[0,4]]],
  tower:[[[-5,5],[5,5]],[[-3.5,5],[-3.5,-4],[1,-6],[1,5]],[[1,-1],[4,-1],[4,5]]],
  gate:[[[-6,-3],[6,-3]],[[-4,5],[-4,-5],[4,-5],[4,5]],[[-2,5],[-2,0],[2,0],[2,5]]],
  stage:[[[-6,-4],[6,-4],[6,4],[-6,4],[-6,-4]],[[-2,-4],[-3,1],[-6,2]],[[2,-4],[3,1],[6,2]]],
  pool:[[[-5,-3],[-2,-4],[2,-2],[5,-3]],[[-5,0],[-2,-1],[2,1],[5,0]],[[-5,3],[-2,2],[2,4],[5,3]]],
  design:[[[-5,5],[0,-5],[5,5],[0,2],[-5,5]]],
  sport:[[[-6,-4],[6,-4],[6,4],[-6,4],[-6,-4]],[[0,-4],[0,4]]],
  garden:[[[0,5],[0,1]],[[-4,1],[0,-6],[4,1],[-4,1]]],
  square:[[[-5,5],[5,5]],[[-3,5],[-1,-5],[1,-5],[3,5]]],
  clock:[[[0,-3],[0,0],[3,1]]]
}
function symbol(g,kind,x,y){
  dot(g,x,y,10,'#112938ef')
  g.save();g.translate(x,y)
  g.strokeStyle='#fff7db';g.lineWidth=1.35
  for(const path of signs[kind]){
    g.beginPath()
    for(const [u,v] of path)g.lineTo(u,v)
    g.stroke()
  }
  if(kind==='sport'||kind==='clock')dot(g,0,0,kind==='sport'?1.87:5.4,'#fff7db',1.15)
  g.restore()
}
function labels(text){
  if(text.length<=13)return [text]
  const words=text.split(' ')
  if(['BUILDING','SQUARE','AMPHITHEATRE','TOWER','LIBRARY','AUDITORIUM'].includes(words.at(-1)))return [words.slice(0,-1).join(' '),words.at(-1)]
  let at=1
  for(let j=2;j<words.length;j++){
    if(Math.abs(words.slice(0,j).join(' ').length-text.length*.5)<Math.abs(words.slice(0,at).join(' ').length-text.length*.5))at=j
  }
  return [words.slice(0,at).join(' '),words.slice(at).join(' ')]
}
function regions(g,v,game,pin,peers,arrival){
  const [cx,cz]=atlasFrame(v.layout)
  const taken=[]
  const block=(x,y,w,h=w)=>taken.push({x,y,w,h})
  const fits=(x,y,w,h)=>{
    if(x-w<v.pad||y-h<v.pad||x+w>v.w-v.pad||y+h>v.h-v.pad)return false
    if(x-w<v.px(-v.layout.width)||x+w>v.px(v.layout.width)||y-h<v.py(-v.layout.depth)||y+h>v.py(v.layout.depth))return false
    return !taken.some(b=>Math.abs(x-b.x)<w+b.w&&Math.abs(y-b.y)<h+b.h)
  }
  const p=game.view.position
  block(v.px(p.x),v.py(p.z),18)
  for(const q of [arrival?.plane,arrival?.target])if(q)block(v.px(q.x),v.py(q.z),15)
  if(pin){
    const q=pinLocation(v,pin,false)
    block(q.x,q.y,29,47)
  }
  for(const q of peers)block(q.x,q.y,12)
  for(const h of buildings(v.layout)){
    if(arrival){
      if(v.k>=2.6&&v.k*h.width>29&&v.k*h.depth>18)block(v.px(h.x),v.py(h.z),14,10)
    }else if(v.k>=2.4)block(v.px(h.door.x),v.py(h.door.z),10)
  }
  if(game.mode==='relay')for(const [x,z] of game.arena.goals)block(v.px(x),v.py(z),16)
  for(const a of game.actors)if(tracked(game,a))block(v.px(a.position.x),v.py(a.position.z),12)
  if(game.mode==='royale')for(const q of game.loot){
    if(!sameLevel(game,q))continue
    if((p.x-q.x)**2+(p.z-q.z)**2<=56**2)block(v.px(q.x),v.py(q.z),8)
  }
  for(const entry of mapLabels(v.layout)){
    if(v.k<entry.minimum)continue
    const u=entry.x-cx,a=entry.z-cz
    if(Math.abs(u)>v.layout.width||Math.abs(a)>v.layout.depth)continue
    const x=v.px(u),y=v.py(a)
    if(x<0||x>v.w||y<0||y>v.h)continue
    const small=entry.minimum>2
    const size=clamp(9.6+v.k*2.5-(small?1.4:0),10,small?14:17)
    const lines=labels(localName(entry).toUpperCase())
    const height=size*(lines.length+.1)
    const maxWidth=clamp(v.k*43,75,162)
    g.font='700 '+size+'px'+font
    const width=Math.min(maxWidth,Math.max(...lines.map(word=>g.measureText(word)?.width??(word.length*.63*size))))
    const hw=width*.5+4
    const wide=v.k>=1.7&&!small
    const rise=wide?22:0
    const hh=(height+rise)*.5+4
    const step=Math.min(v.k*11,42)
    let placed=false
    for(const [dx,dz] of [[0,0],[0,-1],[0,1],[1,0],[-1,0]]){
      const u=x+dx*step,a=y+dz*step
      if(!fits(u,a,hw,hh))continue
      if(wide)symbol(g,entry.kind,u,a-height*.5)
      for(let j=0;j<lines.length;j++)label(g,lines[j],u,a+rise*.5+(j-(lines.length-1)/2)*size*1.04,size,white,maxWidth,Math.max(2.8,size*.24))
      block(u,a,hw,hh)
      placed=true;break
    }
    if(!placed&&wide&&fits(x,y,hw,height*.5+3)){
      for(let j=0;j<lines.length;j++)label(g,lines[j],x,y+(j-(lines.length-1)/2)*size*1.04,size,white,maxWidth,Math.max(2.8,size*.24))
      block(x,y,hw,height*.5+3)
    }
  }
  if(v.k<1.25)return
  const radius=clamp(v.k*3.6,6.1,11.4)
  for(const [code,u,z] of cores){
    const x=v.px(u-cx),y=v.py(z-cz)
    if(!fits(x,y,radius+2,radius+2))continue
    dot(g,x,y,radius,'#163444de')
    dot(g,x,y,radius,'#ffe4ba',1)
    label(g,code,x,y+.5,radius*1.4,white,99,0)
    block(x,y,radius+2)
  }
}
function flightRoute(g,v,game,mini){
  const stage=game.view.drop?.stage
  if(!game.drop||game.drop.done||!stage||stage==='landed')return null
  const plane=dropPlane(game)
  const target=dropTarget(game,game.view)
  const aboard=stage==='plane'
  if(aboard){
    const {from,to}=dropRules
    const u=v.px(to.x),w=v.py(to.z)
    line(g,v.px(from.x),v.py(from.z),u,w,'#122a3d8c',mini?2.7:4)
    g.setLineDash(mini?[4,3]:[9,5])
    line(g,v.px(plane.x),v.py(plane.z),u,w,'#d0f3ff',mini?1.6:2.5)
    g.setLineDash([])
  }
  if(target){
    const x=v.px(target.x),y=v.py(target.z),p=game.view.position
    g.setLineDash(mini?[2,3]:[4,4])
    line(g,v.px(p.x),v.py(p.z),x,y,'#123249ba',mini?1.55:2.25)
    g.setLineDash([])
    const r=mini?5:9
    dot(g,x,y,r,ink,mini?2.85:4.25)
    dot(g,x,y,r,'#b1efff',mini?1.44:2.22)
    dot(g,x,y,mini?1.5:2.82,ink)
  }
  return {plane:aboard?plane:null,target}
}
function flightIcon(g,v,plane,mini){
  g.save()
  g.translate(v.px(plane.x),v.py(plane.z))
  g.rotate(-plane.yaw)
  const scale=mini?.74:1.23
  g.scale(scale,scale)
  g.beginPath()
  g.moveTo(0,-12)
  for(const [x,y] of [[1.6,-10],[1.8,-4],[10,2],[10,4],[1.8,2],[1.2,7],[4,9],[4,10],[0,9.5],[-4,10],[-4,9],[-1.2,7],[-1.8,2],[-10,4],[-10,2],[-1.8,-4],[-1.6,-10]])g.lineTo(x,y)
  g.closePath()
  g.strokeStyle=ink;g.lineWidth=3.6;g.stroke()
  g.fillStyle=white;g.fill()
  g.restore()
}

export function zoneLabel(zone){
  if(!zone.r)return t('zoneGone')
  const s=Math.max(0,Math.ceil(zone.seconds))
  const time=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
  if(zone.final)return t(zone.closing?'zoneLastMove':'zoneLastWait',time)
  return t(zone.closing?'zoneMove':'zoneWait',zone.stage+1,time)
}

function covers(v,x,y,r){
  const dx=Math.max(x,v.w-x),dy=Math.max(y,v.h-y)
  return r>3&&(r-3)**2>=dx*dx+dy*dy
}
function intersects(v,x,y,r){
  const dx=Math.max(0,-x,x-v.w),dy=Math.max(0,-y,y-v.h)
  return dx*dx+dy*dy<=(r+3)**2
}
function rings(g,v,game,mini,project,k){
  const zone=game.zone
  const [x,y]=project(zone),r=zone.r*k
  if(!covers(v,x,y,r)){
    g.fillStyle='#b13f3859'
    if(!r||!intersects(v,x,y,r)){
      g.fillRect(0,0,v.w,v.h)
      if(!r)return
    }else{
      g.beginPath();g.rect(0,0,v.w,v.h)
      g.moveTo(x+r,y);g.arc(x,y,r,0,tau)
      g.fill('evenodd')
      dot(g,x,y,r,'#063548c9',mini?3:5)
      dot(g,x,y,r,mint,mini?1.7:2.6)
    }
  }
  const next=zone.next,[nx,ny]=project(next),nr=next.r*k
  if(covers(v,nx,ny,nr))return
  g.setLineDash(mini?[4,3]:[8,5])
  if(nr>=3&&intersects(v,nx,ny,nr)){
    dot(g,nx,ny,nr,'#132b3cbe',mini?3:4.3)
    dot(g,nx,ny,nr,white,mini?1.45:2.1)
  }
  if(!airborne(game)){
    const [px,py]=project(game.view.position)
    const length=Math.hypot(nx-px,ny-py)
    if(length>nr+8){
      const end=1-nr/length
      const u=px+(nx-px)*end,w=py+(ny-py)*end
      line(g,px,py,u,w,'#163445a6',mini?2.7:3.65)
      line(g,px,py,u,w,white,mini?1.23:1.8)
    }
  }
  g.setLineDash([])
  if(nr<3){
    dot(g,nx,ny,mini?3.2:5,ink)
    dot(g,nx,ny,mini?1.8:3.2,white)
  }
}
function supplies(g,v,game,small){
  const p=game.view.position
  for(const item of game.loot){
    if(!sameLevel(game,item))continue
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
  if(!a.alive||a.inactive||a.active===false||a.drop?.stage==='plane'||a===game.view||a===game.hero)return false
  if(!sameLevel(game,a))return false
  if(a.team===game.hero.team)return true
  if(!(a.spotted>0))return false
  if(game.mode!=='royale')return true
  const p=game.view.position,q=a.position
  return (p.x-q.x)**2+(p.z-q.z)**2<=56**2
}
function actors(g,v,game,mini){
  for(const a of game.actors){
    if(!tracked(game,a))continue
    const x=v.px(a.position.x),y=v.py(a.position.z)
    if(a.team===game.hero.team){
      const point=pinLocation(v,a.position,mini)
      const yaw=point.edge?Math.atan2(x-point.x,point.y-y):-a.yaw
      if(point.edge)dot(g,point.x,point.y,mini?6:9,'#123346cf')
      chevron(g,point.x,point.y,yaw,mini?4.8:7.2,mint)
    }else if(x>=0&&y>=0&&x<=v.w&&y<=v.h){
      const r=mini?3.6:5.2
      dot(g,x,y,r+1.3,ink)
      dot(g,x,y,r,ember)
      dot(g,x,y,r*(1.54+1.6*(1-clamp(a.spotted/1.4,0,1))),'#ff7959cd',1.35)
    }
  }
}
export function peerPins(game,v,pin,mini=false){
  if(!game.pings?.length)return []
  const peers=[],occupied=[]
  const margin=mini?6:10
  const reserve=(x,y,w,h=w)=>occupied.push({x,y,w,h})
  reserve(v.px(game.view.position.x),v.py(game.view.position.z),mini?9:17)
  if(pin){
    const local=pinLocation(v,pin,mini)
    reserve(local.x,local.y,mini?16:25,mini?34:50)
  }
  for(const a of game.actors)if(tracked(game,a)){
    const q=pinLocation(v,a.position,mini)
    reserve(q.x,q.y,mini?5:8)
  }
  if(game.mode==='relay')for(const [x,z] of game.arena.goals)reserve(v.px(x),v.py(z),mini?10:15)
  for(const ping of game.pings){
    if(!ping||ping.id===game.hero.id||!pinAt(game.arena,ping.x,ping.z))continue
    const actor=game.actors.find(a=>a.id===ping.id)
    if(!actor||actor.team!==game.hero.team)continue
    const point=pinLocation(v,ping,mini)
    let spot=null
    for(let j=0;j<=6&&!spot;j++){
      const span=margin*j*1.6
      for(let k=0;k<(j?12:1);k++){
        const x=point.x+span*Math.cos(k*tau/12),y=point.y+span*Math.sin(k*tau/12)
        if(x<margin||y<margin||x>v.w-margin||y>v.h-margin)continue
        if(occupied.some(a=>Math.abs(x-a.x)<a.w+margin&&Math.abs(y-a.y)<a.h+margin))continue
        spot={x,y,point,edge:point.edge,angle:Math.atan2(v.px(ping.x)-point.x,point.y-v.py(ping.z))}
        break
      }
    }
    if(spot){peers.push(spot);reserve(spot.x,spot.y,margin)}
    if(peers.length>=3)break
  }
  return peers
}
function teamPins(g,peers,mini){
  for(const {x,y,point,edge,angle} of peers){
    if(x!==point.x||y!==point.y){
      line(g,point.x,point.y,x,y,ink,mini?2:3)
      line(g,point.x,point.y,x,y,mint,mini?1:1.5)
    }
    g.save()
    g.translate(x,y)
    const r=mini?5.2:8.9
    g.beginPath();g.moveTo(0,-r);g.lineTo(r,0);g.lineTo(0,r);g.lineTo(-r,0);g.closePath()
    g.fillStyle=mint;g.strokeStyle=ink;g.lineWidth=mini?1.5:2
    g.fill();g.stroke()
    if(edge)chevron(g,0,0,angle,r*.39,ink)
    else dot(g,0,0,r*.3,ink)
    g.restore()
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
function bearingLine(g,v,p,pin,mini){
  const x=v.px(pin.x),y=v.py(pin.z)
  const dx=v.px(p.x),dy=v.py(p.z)
  g.setLineDash(mini?[3,3]:[6,4])
  line(g,dx,dy,x,y,'#473924b8',mini?2.8:4)
  line(g,dx,dy,x,y,sun,mini?1.5:2)
  g.setLineDash([])
}
function target(g,v,p,pin,mini){
  const x=v.px(pin.x),y=v.py(pin.z)
  const {metres}=course(p,pin)
  const {x:a,y:b,edge}=pinLocation(v,pin,mini)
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
function north(g,v,mini,yaw=0){
  const x=v.w-(mini?12:Math.max(16,v.pad*.74)),y=mini?13:22
  dot(g,x,y,mini?8.2:11.5,'#0e2333e6')
  label(g,'N',x,y,mini?10:14)
  g.save()
  g.translate(x,y);g.rotate(yaw-bearing)
  g.fillStyle=ember
  const r=mini?7:10
  g.beginPath();g.moveTo(0,-r*1.72);g.lineTo(-r*.39,-r);g.lineTo(r*.39,-r);g.fill()
  g.restore()
}
function entry(g,x,y,yaw,r){
  g.save()
  g.translate(x,y);g.rotate(-yaw)
  dot(g,0,0,r,'#123743')
  dot(g,0,0,r-.5,mint,1)
  const a=r*.46
  line(g,-a,-a,-a,a,white,1.35)
  line(g,a,-a,a,a,white,1.35)
  line(g,-a,a,a,a,white,1.35)
  line(g,0,-a*1.33,0,a*.34,mint,1.2)
  line(g,0,a*.34,a*.57,-a*.31,mint,1.2)
  line(g,0,a*.34,-a*.57,-a*.31,mint,1.2)
  g.restore()
}
function access(g,v,game,mini,pin){
  const flying=airborne(game),a=game.view,p=a.position
  for(const h of buildings(game.arena)){
    const marked=pin&&Math.abs(pin.x-h.x)<=h.width*.5&&Math.abs(pin.z-h.z)<=h.depth*.5
    if(flying||!a.inside&&a.place===h.id||marked){
      const x=v.px(h.x-h.width*.5),y=v.py(h.z-h.depth*.5),w=v.k*h.width,d=v.k*h.depth
      if(x>v.w||x+w<0||y>v.h||y+d<0)continue
      const chosen=marked||a.id!=null&&(a.place===h.id||a.drop?.roof===h.id)
      g.fillStyle=chosen?'#ffd76f94':'#64eada4a'
      g.fillRect(x,y,w,d)
      g.strokeStyle=chosen?sun:'#baffee'
      g.lineWidth=chosen?2.1:1.2
      g.strokeRect(x,y,w,d)
      if(chosen||!mini&&v.k>=2.6&&w>29&&d>18){
        if(!marked&&flying)label(g,h.code,x+w*.5,y+d*.5,mini?9:12,white,Math.max(13,w-4),2.6)
      }
      if(!a.inside&&a.place===h.id){
        const door=h.plan.hatch
        entry(g,v.px(door.x),v.py(door.z),door.yaw,mini?6.4:9.2)
      }
    }
    if(flying||a.place||a.inside)continue
    const {x,z,yaw}=h.door
    if(mini?Math.hypot(x-p.x,z-p.z)>34:v.k<2.4)continue
    const u=v.px(x),b=v.py(z)
    if(u<3||u>v.w-3||b<3||b>v.h-3)continue
    entry(g,u,b,yaw,mini?6.2:8.7)
  }
}
function floorView(g,game,v,h){
  const a=game.view,i=storey(h,a.position),top=i===h.floors
  const pad=8,header=22,{entry:door,end:last,left,right,yaw}=h.plan
  const lo=i?-10:Math.min(-10,left),hi=top?-5.6:i?10:Math.max(10,right)
  const back=top?-5.5:-9,front=top?6.6:i?9:last
  const k=Math.min((v.w-2*pad)/Math.max(10,hi-lo),(v.h-header-22)/Math.max(13,front-back))
  const cx=v.w*.5-(lo+hi)*k*.5,cy=(v.h+header)*.5-(back+front)*k*.5
  const x=u=>cx+u*k,z=u=>cy+u*k
  function span(l,b,w,d,color){
    g.fillStyle=color
    g.fillRect(x(l),z(b),w*k,d*k)
  }
  const lx=top?-5.6:10,end=top?6.6:9
  span(-10,-5.5,4.4,end+5.5,'#9b846a')
  if(!top)span(-5.6,-9,15.6,18,'#cfc6a4')
  span(-10,2.5,4.4,end-2.5,'#d5c493')
  span(-10,-5.5,4.4,3,'#d1b289')
  for(let j=0;j<14;j++)for(const [side,on] of [[-10,!top],[-7.8,i>0]]){
    span(side,-2.5+j*5/14,2.2,.34,on?j%2?'#d8bd8e':'#f1d7b0':'#665948')
  }
  for(const b of furnishings(h,i)){
    const tone=b.kind==='partition'?'#2c3d46':b.kind==='glass'?'#488899':b.kind==='planter'?'#32765d':b.kind==='chair'?'#766f68':b.kind==='bookcase'?'#844f3d':'#78675a'
    span(b.x-b.w*.5,b.z-b.d*.5,b.w,b.d,tone)
  }
  line(g,x(-7.8),z(-2.5),x(-7.8),z(2.5),ink,1.6)
  line(g,x(-5.6),z(-5.5),x(-5.6),z(2.5),ink,1.8)
  g.strokeStyle='#d6e6d9';g.lineWidth=1.65
  g.beginPath();g.moveTo(x(-10),z(-5.5));g.lineTo(x(-5.6),z(-5.5))
  if(!top){g.lineTo(x(-5.6),z(-9));g.lineTo(x(10),z(-9))}
  g.lineTo(x(lx),z(end));g.lineTo(x(-10),z(end));g.closePath();g.stroke()
  if(!i){
    span(left,9,right-left,last-9,'#caba8c')
    g.strokeRect(x(left),z(9),(right-left)*k,(last-9)*k)
    line(g,x(-8.9),z(9),x(-6.7),z(9),mint,2.2)
    line(g,x(-7.8),z(9),x(door),z(last),ink,1.14)
  }
  if(game.zone)rings(g,v,game,true,p=>{
    const q=indoorLocal(h,p.x,p.z)
    return [x(q.u),z(q.v)]
  },k)
  for(const [u,on,name] of [[-8.9,!top,'↑'],[-6.7,i>0,'↓']]){
    if(on)label(g,name,x(u),z(.05),Math.min(19,k*2.15),name==='↑'?mint:sun,14,3)
  }
  if(i===0||top){
    const doorX=x(top?-6.7:door),doorY=z(top?6.6:last)
    entry(g,doorX,doorY,0,Math.min(8,k))
    label(g,legendText(top?'deck':'exit'),Math.min(v.w-26,doorX+29),doorY,10.8,mint,34,2.6)
  }
  if(game.mode==='royale')for(const q of game.loot){
    if(!sameSpace(a,q)||storey(h,q)!==i)continue
    const local=indoorLocal(h,q.x,q.z),u=x(local.u),b=z(local.v)
    dot(g,u,b,4.2,ink)
    line(g,u-2.23,b,u+2.23,b,mint,1.74)
    line(g,u,b-2.23,u,b+2.23,mint,1.74)
  }
  for(const f of game.actors){
    if(!tracked(game,f)||storey(h,f.position)!==i)continue
    const local=indoorLocal(h,f.position.x,f.position.z),u=x(local.u),b=z(local.v)
    if(f.team===game.hero.team)chevron(g,u,b,yaw-f.yaw,4.8,mint)
    else{dot(g,u,b,4.72,ink);dot(g,u,b,3.32,ember)}
  }
  const local=indoorLocal(h,a.position.x,a.position.z)
  chevron(g,x(local.u),z(local.v),yaw-a.yaw,6.55,white,true)
  label(g,areaName(game),v.w*.5,11,13.9,white,v.w-58,2.5)
  north(g,v,true,yaw)
}
export function drawChart(g,base,game,v,pin,mini=false,detail=null){
  const player=game.view,p=player.position,arena=game.arena
  const x=v.px(-arena.width),y=v.py(-arena.depth)
  const w=arena.width*2*v.k,h=arena.depth*2*v.k
  g.save()
  g.setTransform(g.canvas.width/v.w,0,0,g.canvas.height/v.h,0,0)
  g.lineCap='round';g.lineJoin='round'
  g.fillStyle='#122935';g.fillRect(0,0,v.w,v.h)
  const inside=mini&&player.inside&&building(arena,player.place)
  if(inside){
    floorView(g,game,v,inside)
    g.restore()
    return
  }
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
  access(g,v,game,mini,pin)
  if(game.zone)rings(g,v,game,mini,q=>[v.px(q.x),v.py(q.z)],v.k)
  const arrival=flightRoute(g,v,game,mini)
  if(pin)bearingLine(g,v,p,pin,mini)
  const peers=peerPins(game,v,pin,mini)
  if(!mini)regions(g,v,game,pin,peers,arrival)
  if(game.mode==='royale'&&!arrival?.plane&&(!mini||!arrival||p.y-(arrival.target?.y??0)<25))supplies(g,v,game,mini)
  if(game.mode==='relay')terminals(g,v,game,mini)
  g.restore()
  if(!mini)guideGrid(g,v)
  actors(g,v,game,mini)
  teamPins(g,peers,mini)
  if(pin)target(g,v,p,pin,mini)
  const hx=v.px(p.x),hy=v.py(p.z)
  if(!mini&&!arrival?.plane){
    dot(g,hx,hy,15,'#1032487a')
    dot(g,hx,hy,15,'#edffffdd',1.3)
  }
  if(arrival?.plane)flightIcon(g,v,arrival.plane,mini)
  else chevron(g,hx,hy,-player.yaw,mini?6.55:9.42,white,true)
  if(!mini)scaleBar(g,v)
  north(g,v,mini)
  g.restore()
}
