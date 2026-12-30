import {test} from 'node:test'
import assert from 'node:assert/strict'
import {previewCoordinates} from '../tools/texel.js'

test('An island of triangles always moves by complete texture periods',()=>{
  for(const wrap of [[1,2],[2,1],[2,2],[1,1]]){
    const input=[],ids=[]
    for(let i=0;i<237;i++){
      const x=Math.sin(i)*371.427,y=-Math.cos(i)*.621+i*1.693
      input.push(x,y,x+i%26+.005,y,x,y+1.75,x+.27,y+.783)
      const a=4*i
      ids.push(a,a+1,a+3,a+3,a+2,a)
    }
    const uv=Float32Array.from(input)
    const packed=previewCoordinates(uv,ids,wrap)
    const read=i=>packed.scale*packed.data[i]/65535
    for(let i=0;i<uv.length;i+=8){
      const delta=wrap.map((period,k)=>period*Math.round((read(i+k)-uv[i+k])/period))
      for(let k=0;k<8;k++)assert.ok(Math.abs(read(i+k)-uv[i+k]-delta[k%2])<.000249)
    }
  }
})

test('Clamped and large coordinates stay in their original domain',()=>{
  const uv=new Float32Array([0,.15,.2,.7,1,1])
  const ids=[0,1,2]
  const unit=previewCoordinates(uv,ids,[0,0])
  assert.equal(unit.scale,1)
  assert.equal(unit.data[5],65535)
  uv[0]=-.01
  assert.equal(previewCoordinates(uv,ids,[0,1]),null)
  uv[0]=-119.12
  assert.equal(previewCoordinates(uv,ids,[2,1]),null)
})
