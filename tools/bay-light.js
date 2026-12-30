import * as T from 'three'
import {bayCampus} from '../src/bay-campus.js'

const scene=new T.Scene(),campus=new T.Group()
scene.add(campus)
bayCampus(scene,campus)
scene.updateMatrixWorld(true)
const blocks=[[],[],[]]
scene.traverse(o=>{
  if(!o.isMesh||o.material.transparent)return
  const part=o.material.name.slice(6)
  if(part==='ink'||part==='screen'||part==='poster')return
  const g=o.geometry.toNonIndexed().applyMatrix4(o.matrixWorld)
  const raw=g.getAttribute('position').array
  const set=part==='glow'?2:/^(floor|carpet|tile|bayUG|bayFirst)$/.test(part)?1:0
  blocks[set].push(Buffer.from(raw.buffer,raw.byteOffset,raw.byteLength))
})
for(const items of blocks){
  const size=Buffer.alloc(4)
  size.writeUInt32LE(items.reduce((a,b)=>a+b.length,0))
  process.stdout.write(size)
  for(const array of items)process.stdout.write(array)
}
