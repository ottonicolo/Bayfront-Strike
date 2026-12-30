import {AStar,Edge,Graph,NavNode,Vector3} from 'yuka'
import {campusPlan} from './campus.js'
import {ArenaIndex,CampusGraph} from './arena-index.js'

export const arenas=['canopy','switchyard','highrise']
export const radius=.36
export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export const band=(p,v,lo,hi)=>v===0?(p<lo||p>hi?Infinity:-Infinity):((v>0?lo:hi)-p)/v

export function slabTime(a,b,c,u,v,w,box,top=true){
  const left=band(a,u,box.x0,box.x1),right=-band(a,-u,box.x0,box.x1)
  const back=band(c,w,box.z0,box.z1),front=-band(c,-w,box.z0,box.z1)
  const floor=top?band(b,v,box.y0,box.y1):-Infinity,roof=top?-band(b,-v,box.y0,box.y1):Infinity
  const near=Math.max(0,left,back,floor)
  return near<=Math.min(right,front,roof)?near:Infinity
}
function heightAt(bank,z){
  return Math.min(1,(z-bank.z0)/bank.ramp,(bank.z1-z)/bank.ramp)*bank.h
}
function plan(id){
  const blocks=[],trees=[],ridges=[]
  let width,depth,goals,origin
  const body=(x,z,w,d,h=2.52,style='pod',y=0)=>blocks.push({x,z,w,d,h,style,y0:y,y1:y+h,x0:x-.5*w,x1:x+.5*w,z0:z-.5*d,z1:z+.5*d})
  const pair=(x,z,w,d,h,style,y)=>{body(x,z,w,d,h,style,y);body(-x,-z,w,d,h,style,y)}
  const bank=(x,z,w,d,h,ramp)=>{
    ridges.push({x,z,w,d,h,ramp,y0:0,y1:h,x0:x-w*.5,x1:x+w*.5,z0:z-d*.5,z1:z+d*.5})
  }
  if(id==='canopy'){
    width=25;depth=38
    origin=[-6.27,11.638,72.36,-.27053,true]
    goals=[[-11.75,2.4],[11.75,-2.4]]
    for(const [x,z,left] of [[-8.45,-17.18,true],[11.33,-17.58,false]]){
      const u=x+(left?-1.6:1.35)
      trees.push({x,z})
      body(u,z-.52,left?8.96:7.47,4.31,.41,'bench')
      body(x,z,1.43,1.52,7.4,'tree')
    }
    body(-.1,-20.9,5.6,1.86,2.63,'pod')
    body(-1.7,-18.94,2.4,1.91,1.16,'low')
    body(2.25,-12.54,3.9,2.4,1.13,'low')
    body(-8.65,-9.68,6.21,2.08,2.77,'bulk')
    body(-12.37,-10.15,1.44,3.02,1.14,'low')
    body(11.52,-10.3,4.85,1.47,2.52,'pod')
    pair(-3.75,-5.96,1.57,5.25,2.93,'fin')
    pair(9,-2.14,1.9,5.69,2.34,'pod')
    pair(14.74,-4.31,3,1.66,1.13,'low')
    pair(13.91,6.22,4.52,2.02,2.49,'bulk')
    pair(3.09,.02,2.01,1.52,1.09,'low')
    body(0,0,4.25,2.63,3.66,'tower')
    body(-5.88,9.62,4.65,1.84,1.17,'low')
    body(5.46,12.23,5.68,2.72,2.61,'bulk')
    body(10.32,14.34,2.38,2.14,1.19,'low')
    body(-11.16,17.57,6.18,2.64,2.29,'pod')
    body(-7.39,16.3,1.44,2.23,1.23,'low')
    body(-.31,19.61,2.36,4.2,2.67,'fin')
    body(12.73,20.4,4.91,1.73,2.69,'pod')
    pair(21.66,-1.31,4.1,2.25,2.56,'pod')
    pair(20.07,-9.42,2.11,6.53,1.22,'low')
    pair(23.96,-14.84,2.08,4.76,3.49,'tower')
    pair(19.87,-19.62,2.43,4.14,2.42,'bulk')
    pair(22.15,-26.59,3.12,1.6,1.12,'low')
    pair(17.31,-30.59,6.52,2.4,2.56,'pod')
    pair(10.81,-28.41,3.36,1.92,1.15,'low')
    pair(5.94,-29.21,3.05,1.73,1.14,'low')
    pair(19.95,31.05,3.41,3.86,2.51,'fin')
    pair(12.7,29.14,4.46,2.89,2.72,'bulk')
    pair(3.27,29.87,4.1,2.44,2.61,'pod')
    pair(19.32,10.92,2.32,3.44,2.49,'fin')
    pair(21.2,22.62,4.34,1.74,1.2,'low')
  }else if(id==='switchyard'){
    width=29;depth=46
    origin=[205,53.78,75,-.09425,false]
    goals=[[-12.72,-4.6],[12.72,4.6]]
    pair(-5.7,-24.24,9.55,2.62,3.42,'cargo')
    pair(13.53,-23.63,3.43,2.99,1.23,'low')
    pair(5.96,-19.4,2.98,3.66,2.39,'pod')
    pair(12.9,-15.74,6.73,2.68,3.39,'cargo')
    pair(-14.82,-13.41,3.65,2.3,2.61,'bulk')
    pair(-7.61,-11.06,2.45,8.46,3.47,'cargo')
    pair(-11.6,-8.04,5.9,1.48,1.16,'low')
    pair(1.3,-12.71,5.92,1.77,2.23,'pod')
    pair(6.03,-6.82,2.17,6.4,1.23,'low')
    pair(-15.38,.56,4.33,1.87,2.74,'pod')
    pair(-9.58,1.7,1.84,5.45,2.92,'fin')
    pair(-1.57,-3.94,4.7,1.68,2.99,'bulk')
    pair(3.91,-.63,1.77,1.88,1.11,'low')
    body(0,0,2.4,2.4,1.32,'low')
    pair(23.88,-34.61,3.3,8.92,3.51,'cargo')
    pair(21.84,-25.91,2.72,4.55,1.23,'low')
    pair(26.79,-19.62,4.42,6.34,2.87,'bulk')
    pair(22.83,-12.79,3.58,4.18,3.43,'cargo')
    pair(25.72,-6.44,3.44,1.89,1.18,'low')
    pair(23.15,-1.78,4.82,2.89,2.68,'pod')
    pair(23.47,6.61,2.61,7.54,3.54,'cargo')
    pair(27.26,14.31,3.48,3.89,3.72,'tower')
    pair(22.57,17.65,3.17,2.69,1.24,'low')
    pair(24.23,23.91,6.52,3.18,3.41,'cargo')
    pair(22.51,34.12,9.73,2.73,3.28,'cargo')
    pair(15.24,-33.29,4.63,1.73,1.23,'low')
    pair(7.43,-36.12,4.74,1.92,1.16,'low')
    pair(3.65,33.71,4.62,2.67,2.72,'pod')
    pair(13.65,38.09,4.16,4.5,3.42,'cargo')
    pair(12.31,33.36,7.33,1.89,1.17,'low')
  }else{
    width=31;depth=43
    origin=[504,41.6,34,.45,false]
    goals=[[-9.8,-5.12],[9.8,5.12]]
    for(const s of [-1,1])bank(23.195*s,0,15.61,39.8,2.32,6.6)
    pair(18.77,4.82,3.02,2.39,1.19,'low',2.32)
    pair(15.44,-7.83,1.21,7.69,3.56,'fin')
    pair(15.44,4.44,.91,4.58,2.79,'fin')
    pair(-13,-23.9,4.15,2.76,2.53,'pod')
    pair(-1.6,-21.38,6.4,2.95,2.92,'bulk')
    pair(9.63,-17.37,6.48,2.04,2.29,'pod')
    pair(7.1,-15.23,1.88,2.39,1.17,'low')
    pair(-10.93,-13.82,3.34,4.6,1.15,'low')
    pair(-5.36,-9.18,3.08,6.37,3.95,'tower')
    pair(-11.06,.06,5.97,2.32,2.67,'bulk')
    pair(-6.02,.73,3.81,1.45,1.11,'low')
    pair(.73,-4.21,1.46,2.85,1.2,'low')
    body(0,0,3.32,2.78,3.88,'tower')
    pair(25.06,-9.69,5.18,2.36,1.16,'low',2.32)
    pair(23.87,-3.37,1.83,5.79,2.71,'fin',2.32)
    pair(28.62,2.72,4.76,2.02,1.22,'low',2.32)
    pair(24.17,8.64,2.42,5.25,2.78,'pod',2.32)
    pair(23.21,-22.51,2.73,3.6,2.86,'fin')
    pair(27.62,-24.71,3.47,4.17,2.36,'bulk')
    pair(25.52,-31.23,5.71,1.21,1.16,'low')
    pair(17.11,-33.43,4.6,3.47,3.11,'pod')
    pair(5.23,-35.74,3.36,2.21,1.15,'low')
    pair(10.33,-31.71,5.26,1.83,2.79,'pod')
    pair(4.29,32.58,6.25,2.52,2.63,'bulk')
    pair(14.48,34.37,4.7,2.56,1.24,'low')
    pair(22.46,29.49,1.7,5.58,3.11,'fin')
    pair(24.78,23.66,5.97,2.68,2.72,'pod')
    pair(27.22,35.16,4.56,1.94,3.46,'tower')
  }
  const opening=id==='canopy'?-5.25:id==='switchyard'?-5.05:-2.45
  const spawns=[[opening,depth-1.22],[opening-1.69,depth-4.31],[4.8,depth-2.8],[-12.7,depth-2.72],[10.1,depth-2]]
  return {id,width,depth,blocks,trees,ridges,goals,origin,scale:id==='canopy'?.699:1,spawns:[spawns,spawns.map(([x,z])=>[-x,-z])]}
}
const cache=new Map()
export function getArena(id){
  if(id!=='campus'&&!arenas.includes(id))throw Error('Unknown arena')
  if(!cache.has(id))cache.set(id,new Arena(id==='campus'?campusPlan():plan(id)))
  return cache.get(id)
}
function line(x,z,u,w,b,e){
  const t0=band(x,u,b.x0-e,b.x1+e),t1=-band(x,-u,b.x0-e,b.x1+e)
  const r0=band(z,w,b.z0-e,b.z1+e),r1=-band(z,-w,b.z0-e,b.z1+e)
  return Math.max(0,t0,r0)<=Math.min(1,t1,r1)
}
export class Arena {
  constructor(desc){
    Object.assign(this,desc)
    this.nav=new Graph()
    this.nodes=[]
    this.footholds=[]
    this.markers=[]
    this.ramps=[]
    for(const b of this.ridges){
      const x=b.x>0?b.x0:b.x1
      this.ramps.push({bank:b,x0:x-.043,x1:x+.043,z0:b.z0+.82,z1:b.z1-.82,y0:0,y1:b.h})
    }
    this.walls=[...this.blocks,...this.ramps]
    if(this.id==='campus'){
      this.index=new ArenaIndex(this,line,slabTime)
      this.nav=new CampusGraph(this)
    }else this.graph()
  }
  elevation(x,z){
    for(const b of this.ridges)if(x>=b.x0&&x<=b.x1&&z>b.z0&&z<b.z1)
      return heightAt(b,z)
    return 0
  }
  clear(x,z,a,b,margin=radius+.08){
    if(this.index)return this.index.clear(x,z,a,b,margin)
    const u=a-x,w=b-z
    for(const wall of this.walls){
      if(!line(x,z,u,w,wall,margin))continue
      if(wall.bank&&u*wall.bank.x>0&&x>wall.x0-radius+.0001&&x<wall.x1+radius-.0001&&
         z>wall.z0-radius+.0001&&z<wall.z1+radius-.0001)continue
      return false
    }
    return true
  }
  safe(x,z,pad=radius+.08){
    if(Math.abs(x)>this.width-pad||Math.abs(z)>this.depth-pad)return false
    return this.clear(x,z,x,z,pad)
  }
  surface(p){
    let y=this.elevation(p.x,p.z)
    for(const side of this.ramps)if(p.x>side.x0-radius&&p.x<side.x1+radius&&p.z>side.bank.z0&&p.z<side.bank.z1){
      const top=heightAt(side.bank,p.z)
      if(p.y>=top-.025)y=Math.max(y,top)
    }
    for(const b of this.index?this.index.at(p.x,p.z):this.blocks)if(p.y>=b.y1-.02&&b.y1>y&&p.x>b.x0-radius&&p.x<b.x1+radius&&p.z>b.z0-radius&&p.z<b.z1+radius)y=b.y1
    return y
  }
  resolve(p){
    const r=radius
    for(let j=0;j<3;j++){
      let fixed=false
      p.x=clamp(p.x,r-this.width,this.width-r)
      p.z=clamp(p.z,r-this.depth,this.depth-r)
      for(const b of this.index?this.index.at(p.x,p.z):this.walls){
        if(p.x<=b.x0-r||p.x>=b.x1+r||p.z<=b.z0-r||p.z>=b.z1+r)continue
        if(b.bank?p.y>=heightAt(b.bank,p.z)-.025:p.y>=b.y1-.02)continue
        const l=p.x-b.x0+r,d=b.x1+r-p.x,f=p.z-b.z0+r,a=b.z1+r-p.z
        const small=Math.min(l,d,f,a)
        if(small===l)p.x=b.x0-r
        else if(small===d)p.x=b.x1+r
        else if(small===f)p.z=b.z0-r
        else p.z=b.z1+r
        fixed=true
      }
      if(!fixed)return
    }
    const ox=p.x,oz=p.z
    let distance=Infinity
    const check=(x,z)=>{
      const d=(x-ox)**2+(z-oz)**2
      if(d>=distance||!this.safe(x,z,r-.00001))return
      distance=d;p.x=x;p.z=z
    }
    check(ox,oz)
    if(!distance)return
    for(const b of this.walls){
      if(ox<b.x0-1.5||ox>b.x1+1.5||oz<b.z0-1.5||oz>b.z1+1.5)continue
      for(const x of [ox,b.x0-r,b.x1+r])for(const z of [oz,b.z0-r,b.z1+r])check(x,z)
    }
    if(distance===Infinity)for(const n of this.nodes)check(n.x,n.z)
  }
  wallDistance(p,dir,limit=138){
    let nearest=this.index?this.index.trace(p,dir,limit):limit
    if(!this.index)for(const box of this.blocks){
      const d=slabTime(p.x,p.y,p.z,dir.x,dir.y,dir.z,box)
      if(d<nearest)nearest=d
    }
    for(const bank of this.ridges){
      const d=slabTime(p.x,p.y,p.z,dir.x,dir.y,dir.z,bank)
      if(d>=nearest)continue
      const s=bank.h/bank.ramp
      let lo=d,hi=Math.min(nearest,-band(p.x,-dir.x,bank.x0,bank.x1),-band(p.z,-dir.z,bank.z0,bank.z1),-band(p.y,-dir.y,0,bank.h))
      for(const sign of [-1,1]){
        const intercept=sign<0?bank.z1:-bank.z0
        const diff=p.y-s*(sign*p.z+intercept),dv=dir.y-s*sign*dir.z
        if(dv>0)hi=Math.min(hi,-diff/dv)
        else if(dv<0)lo=Math.max(lo,-diff/dv)
        else if(diff>0)hi=-1
      }
      if(lo<=hi)nearest=lo
    }
    if(dir.y<0)nearest=Math.min(nearest,-p.y/dir.y)
    const end=Math.min(-band(p.x,-dir.x,-this.width,this.width),-band(p.z,-dir.z,-this.depth,this.depth))
    if(end<nearest){
      const edge=clamp(p.x+end*dir.x,-this.width,this.width)
      if(p.y+end*dir.y<1.39+this.elevation(edge,p.z+end*dir.z))nearest=end
    }
    return nearest
  }
  graph(){
    const nav=this.nav
    const add=(x,z,kind='')=>{
      if(!this.safe(x,z,.47))return
      if(this.nodes.some(n=>Math.hypot(x-n.x,z-n.z)<.68))return
      const id=this.nodes.length
      const position=new Vector3(x,this.elevation(x,z),z)
      nav.addNode(new NavNode(id,position))
      this.nodes.push({x,z,id,kind})
      if(kind==='cover')this.footholds.push(id)
      if(kind==='marker')this.markers.push(id)
    }
    for(const p of this.goals)add(...p,'marker')
    for(const group of this.spawns)for(const p of group)add(...p)
    for(const b of this.walls){
      for(const x of [b.x0-.68,b.x1+.68])for(const z of [b.z0-.68,b.z1+.68])
        add(clamp(x,.52-this.width,this.width-.52),clamp(z,.52-this.depth,this.depth-.52),'cover')
    }
    for(let x=-this.width+1;x<this.width-.5;x+=4)for(let z=-this.depth+1;z<this.depth-.5;z+=4)add(x,z)
    for(const n of this.nodes)for(let k=0;k<n.id;k++){
      const r=this.nodes[k],cost=Math.hypot(r.x-n.x,r.z-n.z)
      if(cost<14&&this.clear(n.x,n.z,r.x,r.z))nav.addEdge(new Edge(n.id,k,cost))
    }
  }
  nearby(x,z,r){
    if(this.index)return this.nav.nearby(x,z,r)
    return this.nodes.filter(n=>(n.x-x)**2+(n.z-z)**2<=r*r).map(n=>n.id)
  }
  nearest(x,z){
    if(this.index)return this.nav.nearest(x,z)
    let best=-1,cost=Infinity
    for(const n of this.nodes){
      const d=(n.x-x)**2+(n.z-z)**2
      if(d>=cost||!this.clear(x,z,n.x,n.z,radius-.0001))continue
      best=n.id;cost=d
    }
    return best
  }
  path(x,z,to){
    if(this.index)return this.nav.path(x,z,to)
    const start=this.nearest(x,z),end=this.nodes[to]
    if(!end||start<0)return []
    if(this.clear(x,z,end.x,end.z,radius+.005))return [to]
    const search=new AStar(this.nav,start,to).search()
    const route=search.getPath()
    let k=0
    while(k+1<route.length){
      const node=this.nodes[route[k+1]]
      if(!this.clear(x,z,node.x,node.z,radius+.026))break
      k++
    }
    return route.slice(k)
  }
}
