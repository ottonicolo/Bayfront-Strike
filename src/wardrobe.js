import {humans,isAnimal,newAnimal,species} from './species.js'

export const slots=Object.freeze(['face','head','body','pants','pack','dye','fx'])
export const sizes=Object.freeze({face:humans+species.length,head:8,body:8,pants:8,pack:8,dye:16,fx:8})
export const starter=Object.freeze({face:0,head:0,body:0,pants:0,pack:0,dye:0,fx:0})
const priceTable={
  head:[0,90,150,230,90,210,120,140],
  body:[0,170,190,290,180,200,160,210],
  pants:[0,90,100,160,120,110,125,135],
  pack:[0,125,110,175,155,140,135,110],
  dye:[0,65,65,65,90,90,90,90,100,100,100,100,110,110,110,110],
  fx:[0,200,225,235,240,255,280,260]
}
const series=[
  [0,0,0,0],[1,2,2,1],[2,1,6,6],[3,3,3,3],
  [4,4,4,4],[5,5,5,5],[6,6,1,7],[7,7,7,2]
]
export const looks=Object.freeze(Array.from({length:128},(_,n)=>{
  const type=n%8,v=n>>3
  const [head,body,pants,pack]=series[type]
  return Object.freeze({
    face:(type+v*3+(v>>1))%8,
    head:(head+(v%4)*3)%8,body,
    pants:(pants+Math.floor(v/4)*3)%8,
    pack:(pack+(v%4)*5+Math.floor(v/4))%8,
    dye:(v+type*3)%16,fx:n%32===0?0:1+(type+v*5)%7
  })
}))
const costumes=Object.freeze(Array.from({length:looks.length*2},(_,i)=>{
  const source=looks[i%looks.length]
  const look=i<looks.length?source:{...source,head:(source.head+1)%8,dye:(source.dye+7)%16}
  const face=i%8%3===1?humans+(Math.floor(i/8)*3+Math.floor(i%8/3))%species.length:look.face
  return Object.freeze({...look,face})
}))
export function previewLook(value){
  return typeof value==='string'&&/^\d{1,3}$/.test(value)?looks[Number(value)-1]:undefined
}
export function matchLooks(seed,chosen=starter){
  let s=seed>>>0
  const mix=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
  const order=costumes.slice()
  for(let i=order.length-1;i>0;i--){
    const k=Math.floor(mix()*(i+1))
    const swap=order[i]
    order[i]=order[k];order[k]=swap
  }
  const out=order.slice(0,199)
  const conflict=out.findIndex(a=>a.head===chosen.head&&a.body===chosen.body&&a.pack===chosen.pack&&a.pants===chosen.pants)
  if(conflict>=0)out[conflict]=order[out.length]
  out.push(chosen)
  return out
}

const exact=(o,keys)=>!!o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
const amount=(x,cap)=>Number.isSafeInteger(x)&&x>=0&&x<=cap
const validLook=look=>exact(look,slots)&&slots.every(k=>amount(look[k],sizes[k]-1))
export function freshLocker(face=newAnimal()){
  const human={...starter},pet={...starter,face:isAnimal(face)?face:newAnimal()}
  return {balance:1200,owned:{face:255,head:1,body:1,pants:1,pack:1,dye:1,fx:1},
    worn:isAnimal(face)?pet:{...human,face},other:isAnimal(face)?human:pet,third:false,roll:0}
}
export function upgradeLocker(locker){
  if(exact(locker,['balance','owned','worn','third','roll'])&&validLook(locker.worn)&&!isAnimal(locker.worn.face)){
    locker.other={...starter,face:newAnimal()}
  }
}
export function lockLocker(locker){
  Object.freeze(locker.owned)
  Object.freeze(locker.worn)
  Object.freeze(locker.other)
  return Object.freeze(locker)
}
export function validLocker(locker){
  if(!exact(locker,['balance','owned','worn','other','third','roll'])||!amount(locker.balance,9999999)||
    !amount(locker.roll,4294967295)||typeof locker.third!=='boolean'||!validLook(locker.worn)||!validLook(locker.other)||
    isAnimal(locker.worn.face)===isAnimal(locker.other.face)||!exact(locker.owned,slots)||locker.owned.face!==255)return false
  const human=isAnimal(locker.worn.face)?locker.other:locker.worn
  for(const k of slots){
    const mask=locker.owned[k]
    if(!amount(mask,(1<<sizes[k])-1)||!(mask&1)||!(mask&(1<<human[k])))return false
  }
  return true
}
export function forFace(locker,face){
  const chosen=isAnimal(locker.worn.face)===isAnimal(face)?locker.worn:locker.other
  return {...chosen,face}
}
export function cost(locker,category,index,face=locker.worn.face){
  if(!slots.includes(category)||!amount(index,sizes[category]-1))return Infinity
  if(category==='face'||isAnimal(face))return 0
  return locker.owned[category]&(1<<index)?0:priceTable[category][index]
}
export function quote(locker,look){
  if(!validLook(look))return Infinity
  return slots.reduce((sum,k)=>sum+cost(locker,k,look[k],look.face),0)
}
export function equip(locker,look){
  const due=quote(locker,look)
  if(due>locker.balance)return null
  const next={...locker,balance:locker.balance-due,owned:{...locker.owned},worn:{...look}}
  if(isAnimal(look.face)!==isAnimal(locker.worn.face))next.other=locker.worn
  if(!isAnimal(look.face))for(const k of slots)next.owned[k]|=1<<look[k]
  return validLocker(next)?lockLocker(next):null
}
export function reward(game){
  if(game?.phase!=='end')return 0
  const kills=Math.min(35,Math.max(0,game.hero.kills||0))
  const teams=Math.ceil((game.actors?.length||200)/(game.squadSize||1))
  const place=game.mode==='royale'?Math.floor((teams-Math.max(1,game.placement||teams))*25/teams)*5:0
  return 105+kills*9+(game.winner===0?100:0)+place
}
