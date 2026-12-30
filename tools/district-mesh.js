import fs from 'node:fs'
import {MeshoptSimplifier} from 'three/addons/libs/meshopt_simplifier.module.js'

await MeshoptSimplifier.ready
const bytes=fs.readFileSync(0)
const count=bytes.readUInt32LE(0),target=bytes.readUInt32LE(4)
const positions=new Float32Array(bytes.buffer,bytes.byteOffset+8,count*3)
const indices=new Uint32Array(bytes.buffer,bytes.byteOffset+8+count*12,(bytes.byteLength-8-count*12)/4)
const locked=new Uint8Array(count)
for(let i=0;i<indices.length;i+=3){
  for(let j=0;j<3;j++){
    const a=indices[i+j],b=indices[i+(j+1)%3]
    let length2=0
    for(let k=0;k<3;k++)length2+=(positions[3*a+k]-positions[3*b+k])**2
    if(length2>100)locked[a]=locked[b]=1
  }
}
for(let k=0;k<3;k++){
  let lo=0,hi=0
  for(let i=1;i<count;i++){
    if(positions[i*3+k]<positions[lo*3+k])lo=i
    if(positions[i*3+k]>positions[hi*3+k])hi=i
  }
  locked[lo]=locked[hi]=1
}
const [output]=MeshoptSimplifier.simplifyWithAttributes(
  indices,positions,3,new Float32Array(0),0,[],locked,target*3,.08,['LockBorder','ErrorAbsolute'])
process.stdout.write(Buffer.from(output.buffer,output.byteOffset,output.byteLength))
