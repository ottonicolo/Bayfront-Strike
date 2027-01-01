import {buildings,platforms,details,gardens,trees,roads,flights} from './polyu-outlines.js'
import {atlasFrame} from './polyu-atlas.js'
import {stepHeight} from './podium.js'

const tau=Math.PI*2
const surfaces=new WeakMap()
const limits=new WeakMap()
const transitions=new WeakMap()
const curves=new WeakMap()
const roofPalette={
  brick:['#743f38','#b86349','#dd926a','#ffcd9a'],
  stone:['#735345','#a5755a','#cb9773','#f6d9ae'],
  silver:['#385b6b','#79aebd','#e1ecdf','#faffed'],
  sky:['#365766','#5c8897','#91b6ba','#d1e9df'],
  leaf:['#424e43','#658763','#83aa79','#c5d6a4']
}
const finishes={
  3653218484:'silver',3659518489:'leaf',3656218490:'leaf',3658618503:'sky',
  3645318365:'sky',3664018430:'sky',3658618440:'sky',3642718292:'stone',
  3658218266:'stone',3655818342:'stone',3642618236:'stone',3669418502:'stone',
  3653018611:'sky',3652918658:'sky',3667718559:'sky'
}
const meadow=[[-25.3,42.7,-23.6,40.9,11,40.9,12.8,42.6,12.8,99.5,11,101.2,-23.5,101.2,-25.3,99.4]]
const lawn=[[25,-16.3,37.8,-16.3,41.5,-22.5,48.1,-22.5,49,-2.2,40,6.8,40,11.6,25,11.6],[49.4,-22.5,55,-22.5,55,-2.2,50.2,-2.2]]
const openSpace=[[-108,35,-76,35,-76,1,-67,1,-67,35,-41,35,-41,41,-106,41],[-130,-87,-96,-87,-96,-14,-130,-14]]
const giants=[[-14.72,55.18,4.42],[5.06,54.78,3.76]]
function bounds(loop){
  if(limits.has(loop))return limits.get(loop)
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
  for(let j=0;j<loop.length;j+=2){
    l=Math.min(l,loop[j]);r=Math.max(r,loop[j])
    t=Math.min(t,loop[j+1]);b=Math.max(b,loop[j+1])
  }
  const box={l,r,t,b}
  limits.set(loop,box)
  return box
}

function smooth(loop){
  if(loop.length<12)return loop
  if(curves.has(loop))return curves.get(loop)
  const shape=[],n=loop.length
  function put(x,z){
    const end=shape.length
    if(shape[end-2]===x&&shape[end-1]===z)return
    if(end>=4){
      const u=shape[end-2],v=shape[end-1]
      if((x-u)*(v-shape[end-3])===(z-v)*(u-shape[end-4]))shape.length-=2
    }
    shape.push(x,z)
  }
  for(let i=0;i<n;i+=2){
    const x=loop[i],z=loop[i+1],a=(i+n-2)%n,b=(i+2)%n
    const ax=loop[a]-x,az=loop[a+1]-z,bx=loop[b]-x,bz=loop[b+1]-z
    const da=Math.abs(ax)+Math.abs(az),db=Math.abs(bx)+Math.abs(bz)
    if(da>=1&&db>=1){put(x,z);continue}
    put(x+ax*.25/da,z+az*.25/da)
    put(x+bx*.25/db,z+bz*.25/db)
  }
  curves.set(loop,shape)
  return shape
}

export function levelEdges(arena){
  if(!surfaces.has(arena))walkways(arena)
  return transitions.get(arena)
}

export function walkways(arena){
  if(surfaces.has(arena))return surfaces.get(arena)
  const [cx,cz]=atlasFrame(arena)
  const left=Math.floor((cx-arena.width)*2),top=Math.floor((cz-arena.depth)*2)
  const w=Math.ceil((cx+arena.width)*2)-left,h=Math.ceil((cz+arena.depth)*2)-top
  const stride=w+1,cells=new Uint16Array(w*h),sides=new Uint8Array(stride*(h+1))
  const rings=[],ledges=[]
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(left+i+.5)*.5-cx,z=(top+j+.5)*.5-cz
    if(arena.walkable(x,z))cells[j*w+i]=arena.floor[arena.indexOf(x,z)]
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const p=j*stride+i,m=j*w+i
    if(!cells[m])continue
    const x=(left+i)*.5,z=(top+j)*.5
    if(!cells[m-w])sides[p]|=1
    else if(Math.abs(cells[m-w]-cells[m])>stepHeight)ledges.push(x,z,x+.5,z)
    if(i===w-1||!cells[m+1])sides[p+1]|=2
    if(!cells[m+w])sides[p+stride+1]|=4
    if(i===0||!cells[m-1])sides[p+stride]|=8
    else if(Math.abs(cells[m-1]-cells[m])>stepHeight)ledges.push(x,z,x,z+.5)
  }
  const steps=[1,stride,-1,-stride]
  for(let start=0;start<sides.length;start++){
    while(sides[start]){
      const ring=[]
      let p=start,last=-1
      do{
        const bits=sides[p]
        if(!bits)throw Error('Open campus contour')
        let dir=(last+1)&3
        while(!(bits&(1<<dir)))dir=(dir+3)&3
        if(dir!==last)ring.push((left+p%stride)*.5,(top+Math.floor(p/stride))*.5)
        sides[p]&=~(1<<dir)
        p+=steps[dir]
        last=dir
      }while(p!==start)
      rings.push(ring)
    }
  }
  surfaces.set(arena,rings)
  transitions.set(arena,ledges)
  return rings
}

export function paintPreparedAtlas(canvas,arena,texture,paths,edges){
  surfaces.set(arena,paths)
  transitions.set(arena,edges)
  return paintAtlas(canvas,arena,texture)
}

export function paintAtlas(canvas,arena,texture){
  const w=arena.width,d=arena.depth,scale=(arena.id==='campus'?2432:1600)/Math.max(w,d)/2
  canvas.width=Math.round(2*w*scale)
  canvas.height=Math.round(2*d*scale)
  const g=canvas.getContext('2d')
  g.translate(canvas.width/2,canvas.height/2)
  g.scale(canvas.width/(2*w),canvas.height/(2*d))
  paintGround(g,arena,texture)
  return canvas
}

export function paintGround(g,arena,texture,view){
  const [cx,cz]=atlasFrame(arena)
  const w=arena.width,d=arena.depth
  const left=cx-w,top=cz-d,right=cx+w,bottom=cz+d
  const u=cx+(view?.x??0),v=cz+(view?.z??0)
  const dx=view?view.w/(2*view.k):w,dz=view?view.h/(2*view.k):d
  const x0=Math.max(left,u-dx),x1=Math.min(right,u+dx),z0=Math.max(top,v-dz),z1=Math.min(bottom,v+dz)
  const near=(x,z,r=0)=>x>=x0-r&&x<=x1+r&&z>=z0-r&&z<=z1+r
  const seen=(p,pad=1)=>{
    const b=bounds(p)
    return b.l<=x1+pad&&b.r>=x0-pad&&b.t<=z1+pad&&b.b>=z0-pad
  }
  function line(p,close=true){
    g.moveTo(p[0],p[1])
    for(let k=2;k<p.length;k+=2)g.lineTo(p[k],p[k+1])
    if(close)g.closePath()
  }
  function paint(fill,stroke,width){
    if(fill){g.fillStyle=fill;g.fill('evenodd')}
    if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
  }
  function area(shape,fill,stroke,width){
    g.beginPath()
    for(const p of shape)line(p)
    paint(fill,stroke,width)
  }
  function route(p,color,width){
    g.beginPath();line(p,false);paint(null,color,width)
  }
  function rect(x,z,w,d,color){
    g.fillStyle=color
    g.fillRect(x-w/2,z-d/2,w,d)
  }
  function ring(x,z,r,fill,stroke,width){
    g.beginPath();g.arc(x,z,r,0,tau)
    paint(fill,stroke,width)
  }
  function gradient(l,t,r,b,low,high){
    const brush=g.createLinearGradient(l,t,r,b)
    brush.addColorStop(0,low);brush.addColorStop(1,high)
    return brush
  }
  function hatch(l,t,r,b,step,shade,width,horizontal=false){
    g.beginPath()
    for(let x=l;x<=r;x+=step){g.moveTo(x,t);g.lineTo(x,b)}
    if(horizontal)for(let z=t;z<=b;z+=step){g.moveTo(l,z);g.lineTo(r,z)}
    paint(null,shade,width)
  }
  function grass(p){
    const {l,t,r,b}=bounds(p)
    g.save()
    area([p],gradient(l,t,r,b,'#679362','#9ac474'),'#e4d7b4',.42)
    g.clip()
    hatch(l,t,r,b,5.96,'#deefb21e',2.98)
    g.restore()
  }
  function pool(){
    const x=-115.65,z=-52.06
    if(!near(x,z,31))return
    rect(x,z,29,57,'#b6baaa')
    rect(x,z,20.6,51.6,'#e2ebdb')
    rect(x,z,19.16,50,gradient(x-10,z-23,x+10,z+22,'#37899c','#63cdd0'))
    for(let i=-4;i<=4;i++){
      const edge=x+i*2.25
      rect(edge,z,.18,49,'#d2ebe0aa')
      for(const side of [-1,1])rect(edge,z+side*22,.21,5.8,'#f7deb2')
      if(i<4){
        rect(edge+1.125,z,.12,45,'#13476972')
        for(const side of [-1,1]){
          rect(edge+1.125,z+side*22.5,1,.12,'#13476972')
          rect(edge+1.125,z+side*25.64,.78,.86,'#718e96')
        }
      }
    }
  }
  function tennis(){
    if(!near(-108,15,34))return
    for(const x of [-118.1,-98.4]){
      rect(x,14.5,18.8,36,'#4e826e')
      rect(x,14.5,11,23.8,'#4d9289')
      const cream='#e7e7c2c9'
      for(const s of [-1,1]){
        for(const u of [4.12,5.5])rect(x+s*u,14.5,.17,23.9,cream)
        rect(x,14.5+s*11.9,11,.16,cream)
        rect(x,14.5+s*6.4,8.35,.16,cream)
      }
      rect(x,14.5,.16,12.8,cream);rect(x,14.5,13.3,.32,'#274758')
    }
  }
  function tree([x,z,r]){
    if(!near(x,z,r*1.65))return
    ring(x-.31*r,z-.39*r,r*1.06,'#172e354a')
    ring(x,z,r,'#366448','#31513bed',.075*r)
    const phase=x+z*.63
    for(let j=0;j<6;j++){
      const a=phase+tau*j/6
      ring(x+.58*r*Math.cos(a),z+.58*r*Math.sin(a),.4*r,Math.sin(a)>0?'#77a259':'#4b7c50')
    }
    ring(x+.08*r,z+.04*r,.54*r,'#619254')
    ring(x+.14*r,z+.19*r,.37*r,'#9dbd69')
  }
  const roofs=buildings.filter(([,,shape])=>seen(shape[0],5))
  g.save()
  g.translate(-cx,-cz)
  g.beginPath();g.rect(left,top,w*2,d*2);g.clip()
  g.lineJoin='round';g.lineCap='butt'
  rect(cx,cz,2*w,2*d,gradient(left,top,right,bottom,'#526e66','#3f625d'))
  for(const [width,p] of roads){
    if(!seen(p,width))continue
    route(p,'#768580',width+2.2)
    route(p,'#354e55',width)
    g.setLineDash([3,3]);route(p,'#b6c8b777',.34);g.setLineDash([])
  }
  for(const shape of platforms)if(seen(shape[0])){
    area(shape,'#988f75','#35484a',1.08)
    paint(null,'#c8b594',.46)
  }
  for(const plot of openSpace)if(seen(plot))area([plot],'#608369')
  pool()
  for(const plot of gardens)if(seen(plot))area([plot],'#597950','#465b44',.13)
  for(const [,height,shape] of roofs){
    const h=Math.min(height*.062,3.7)
    g.save();g.translate(-h*.79,-h)
    area(shape,'#17293267')
    g.restore()
  }
  for(const [key,height,shape] of roofs){
    const [dark,base,top,trim]=roofPalette[finishes[key]??(height<=19?'stone':'brick')]
    const {l,t,r,b}=bounds(shape[0])
    g.save()
    area(shape,gradient(l,t,r,b,base,top),dark,.86)
    g.clip('evenodd')
    paint(null,trim,.97)
    hatch(l,t,r,b,4,'#40261e1c',.09,true)
    if(key===3653218484){
      for(let j=0;j<18;j++)route([-102,-113+j*2.7,-74,-139+j*3.37,-29,-169+j*4.2],'#3761784b',.65)
    }
    g.restore()
  }
  for(const shape of details)if(seen(shape[0]))area(shape,'#f8e0bc66','#172a353d',.47)
  tennis()
  if(near(1,8,21)){
    ring(1.3,8.2,15.65,'#a67a5d','#7c5642',.56)
    ring(1.3,8.2,14.96,gradient(-10,-8,15,23,'#bd8d66','#e1b385'),'#ffddaa',.4)
    ring(1.3,8.2,12.82,null,'#77564577',.28)
    ring(1.3,8.2,7.65,'#95725d','#f3d19c',.34)
  }
  const routes=walkways(arena)
  g.save()
  g.beginPath()
  for(const loop of routes)if(seen(loop))line(smooth(loop))
  paint('#efdbb4','#564f435f',.46)
  g.clip('evenodd')
  hatch(Math.floor(x0/3)*3,Math.floor(z0/3)*3,x1,z1,3,'#867f6546',.055,true)
  for(const p of [...meadow,...lawn])if(seen(p))grass(p)
  for(const [n,x,z,a,b,s,t,c,d] of flights){
    if(!near((x+c)/2,(z+d)/2,16))continue
    area([[x,z,a,b,c,d,s,t]],'#b99169','#785645',.21)
    g.beginPath()
    for(let j=1;j<n;j++){
      const f=j/n
      g.moveTo(x+(s-x)*f,z+(t-z)*f)
      g.lineTo(a+(c-a)*f,b+(d-b)*f)
    }
    paint(null,'#f9deb3',.139)
  }
  const ledges=levelEdges(arena)
  g.beginPath()
  for(let j=0;j<ledges.length;j+=4){
    if(!near(ledges[j],ledges[j+1],.5))continue
    g.moveTo(ledges[j],ledges[j+1])
    g.lineTo(ledges[j+2],ledges[j+3])
  }
  paint(null,'#72594a',.19)
  g.restore()
  for(const treePos of trees)tree(treePos)
  for(const [x,z,r] of giants){
    if(!near(x,z,8))continue
    g.beginPath();g.ellipse(x,z,4.3,1.97,-.34,0,tau)
    paint('#a77549','#715038',.31)
    g.save();g.clip()
    hatch(x-5,z-4,x+5,z+4,.24,'#61412691',.08)
    g.restore()
    tree([x,z,r*.8])
  }
  if(near(-23.46,43.06,2))ring(-23.46,43.06,.89,'#c8b381','#624938',.24)
  if(texture){
    g.save();g.globalAlpha=.23;g.globalCompositeOperation='soft-light'
    g.drawImage(texture,left,top,w*2,d*2)
    g.restore()
  }
  g.strokeStyle='#f6e7c2';g.lineWidth=arena.id==='campus'?1.1:.26
  g.strokeRect(left,top,w*2,d*2)
  g.restore()
}
