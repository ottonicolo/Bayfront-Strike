import {makeJacket} from './animal-jacket.js'
import {makeRuff} from './animal-scarf.js'
import {makeTail} from './animal-tail.js'
import {makeSleeve,makeElbow} from './animal-sleeves.js'
import {makeTrouser,makeBelt,makeCuff,makeShoe} from './animal-trousers.js'
import {makeSatchel} from './animal-satchel.js'

export const bodyWidth=[1.032,.969,.989,.9,.935,.902,1.018,1.086,.928,1.053,1.026,.96]
const pants=[0,1,4,2,3,7,5,3,2,6,2,0]
const shoes=[0,1,4,2,0,3,4,1,3,1,3,0]
const forearms=[0,0,2,6,5,6,3,5,1,3,4,6]
const waist=[0,1,0,2,0,3,0,0,2,0,2,0]
const coat=[0,3,4,9,8,11,6,10]

export function wildlife(quality,piece){
  const make=(name,build,n,many=1,merged=false)=>merged?new Array(n).fill(piece(name,build,many)):
    Array.from({length:n},(_,id)=>piece(name,build,many,id))
  const far=quality===-1
  const jackets=make('Jacket',makeJacket,19)
  const scarves=make('Scarf',makeRuff,12)
  const tails=make('Tail',makeTail,11)
  const sleeves=make('Puff sleeve',makeSleeve,12,2,far)
  const cuffs=make('Cuff sleeve',makeElbow,7,2,far)
  const belts=make('Belt',makeBelt,4,1,far)
  const thighs=make('Joggers',makeTrouser,8,2,far)
  const shins=make('Knees',makeCuff,8,2,far)
  const boots=make('Trainers',makeShoe,5,2,far)
  const packs=make('Satchel',makeSatchel,8,1,far)
  const outer=Array.from({length:12},(_,id)=>Array.from({length:8},(_,k)=>{
    const style=k?coat[k]:id
    return {jacket:jackets[k?11+k:id],scarf:scarves[id],upper:sleeves[style],lower:cuffs[forearms[style]]}
  }))
  const inner=Array.from({length:12},(_,id)=>Array.from({length:8},(_,k)=>{
    const style=(k+pants[id])&7
    return {belt:belts[k?(style&3):waist[id]],thigh:thighs[style],shin:shins[style],
      shoe:boots[k?[0,1,3,4][style&3]:shoes[id]]}
  }))
  return {outer,inner,packs,tails}
}
