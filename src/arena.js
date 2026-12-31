import {unzlibSync} from 'three/addons/libs/fflate.module.js'
import {survey} from './campus-data.js'
import {Podium,layouts,clamp} from './podium.js'
import {CampusGraph} from './arena-index.js'
import {lobbyArenas as arenas} from './lobby-menu.js'

export {clamp,arenas}
export const radius=.36
export const band=(p,v,lo,hi)=>v===0?(p<lo||p>hi?Infinity:-Infinity):((v>0?lo:hi)-p)/v

export function slabTime(a,b,c,u,v,w,box,top=true){
  const left=band(a,u,box.x0,box.x1),right=-band(a,-u,box.x0,box.x1)
  const back=band(c,w,box.z0,box.z1),front=-band(c,-w,box.z0,box.z1)
  const floor=top?band(b,v,box.y0,box.y1):-Infinity,roof=top?-band(b,-v,box.y0,box.y1):Infinity
  const near=Math.max(0,left,back,floor)
  return near<=Math.min(right,front,roof)?near:Infinity
}
const levels={
  canopy:{goals:[[-12,66],[8,84]],starts:[[-9,106],[6,44]]},
  switchyard:{goals:[[-66,-70],[-36,-53]],starts:[[-83,-40],[-21,-72]]},
  highrise:{goals:[[-25,-6],[9,22]],starts:[[-7,30],[14,-31]]}
}
function unpack(text){
  const bytes=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(text):Uint8Array.from(atob(text),c=>c.charCodeAt(0))
  const plain=unzlibSync(bytes)
  return new Uint16Array(plain.buffer,plain.byteOffset,plain.byteLength/2)
}
let wall,ceiling,roof
const cache=new Map()
export function getArena(id){
  if(!Object.hasOwn(layouts,id))throw Error('Unknown area')
  if(!cache.has(id))cache.set(id,new Arena(id))
  return cache.get(id)
}
function distance(a,x,z){return (a[0]-x)**2+(a[1]-z)**2}
function site(area,where,occupied,pad,gap){
  const [cx,cz]=area.campusCenter,u=where[0]-cx,v=where[1]-cz
  let choice=null,best=Infinity
  for(const n of area.nodes){
    const {x,z}=n,d=(u-x)**2+(v-z)**2
    if(d>=best||!area.safe(x,z,pad)||occupied.some(p=>distance(p,x,z)<gap*gap))continue
    best=d;choice=n
  }
  if(!choice&&pad>.6)return site(area,where,occupied,pad*.75,gap)
  if(!choice)throw Error('No level position')
  return choice
}
function stations(area){
  const {goals,starts}=levels[area.id]
  for(const anchor of goals){
    const n=site(area,anchor,area.goals,2.65,11)
    area.markers.push(n.id)
    area.goals.push([n.x,n.z])
  }
  for(const anchor of starts){
    const team=[]
    for(let i=0;i<5;i++){
      const n=site(area,anchor,team,1.12,2.75)
      team.push([n.x,n.z])
    }
    area.spawns.push(team)
  }
}

function arrivals(area){
  const candidates=area.nodes.filter(n=>area.safe(n.x,n.z,1.1))
  const choices=[]
  for(const [x,z,tx,tz] of [[-7,95,3,4],[1,84,25,55],[-12,41,0,9],[-70,-70,-48,-99],[-23,-34,0,-96],[-61,131,-19,104],[51,-130,19,-141],[-26,3,2,7]]){
    const n=site(area,[x,z],choices,1.4,9.5)
    choices.push([n.x,n.z,Math.atan2(n.x+area.campusCenter[0]-tx,n.z+area.campusCenter[1]-tz)])
  }
  const scores=new Float64Array(candidates.length).fill(Infinity)
  let top=-1,hi=-1
  function rank([u,v]){
    top=-1;hi=-1
    for(let i=0;i<candidates.length;i++){
      const n=candidates[i],d=(n.x-u)**2+(n.z-v)**2
      if(scores[i]>d)scores[i]=d
      if(scores[i]>hi){hi=scores[i];top=i}
    }
  }
  for(const p of choices)rank(p)
  while(choices.length<160&&hi>=100){
    const n=candidates[top],at=[n.x,n.z]
    choices.push(at)
    rank(at)
  }
  area.starts=choices
}

export class Arena extends Podium{
  constructor(id){
    const data=survey[id]
    super(id,unpack(data.surface),wall??=unpack(survey.wall),ceiling??=unpack(survey.ceiling))
    this.roof=roof??=unpack(survey.roof)
    this.scale=1
    this.blocks=[];this.ridges=[];this.trees=[];this.walls=[];this.canopies=[]
    this.footholds=[];this.nodes=[];this.goals=[];this.markers=[];this.spawns=[]
    this.nav=new CampusGraph(this,unpack(data.points),unpack(data.edges))
    if(id==='campus')arrivals(this)
    else stations(this)
  }
  nearby(x,z,r){return this.nav.nearby(x,z,r)}
  nearest(x,z){return this.nav.nearest(x,z)}
  path(x,z,to){return this.nav.path(x,z,to)}
}
