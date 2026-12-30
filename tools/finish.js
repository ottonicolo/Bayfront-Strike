import sharp from 'sharp'
import path from 'node:path'
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {readPatina} from '../src/patina.js'

const heights={brick:.00123,asphalt:.0028,wood:.00073,bark:.00481,stone:.00173,aggregate:.00186,concrete:.00148,limestone:.00062,mulch:.0059,roof:.00149}
const saturate=x=>Math.min(1,Math.max(0,x))
function porcelain(v){
  const t=saturate((v-.00177)/.00279)
  return .00242*t*t*(3-2*t)
}
export function fineNormal(root,ref){
  if(!ref||ref.encode)return
  const key=typeof ref==='string'?ref:ref.source
  const amplitude=heights[key]
  if(!amplitude)return
  const name=key+' · tangent normal'
  const wrap=ref.wrap||[key==='brick'?1000:1002,key==='brick'?1000:1002]
  return {name,source:name,wrap,async encode(){
    const {data,info}=await sharp(path.join(root,'sources/materials',key+'.png')).greyscale().raw().toBuffer({resolveWithObject:true})
    const {width:w,height:h}=info
    const heights=new Float32Array(w*h)
    const encoded=Buffer.allocUnsafe(w*h*3)
    for(let y=0,i=0;y<h;y++){
      const row=(y+.5)*12/h
      for(let x=0;x<w;x++,i++){
        let z=amplitude*data[i]/255
        if(key==='brick'){
          const col=(x+.5)*4/w+(Math.floor(row)%2)*.5
          const joint=Math.min(.225*Math.abs(col-Math.round(col)),.075*Math.abs(row-Math.round(row)))
          z+=porcelain(joint)
        }
        heights[i]=z
      }
    }
    const wrapX=wrap[0]===1000,wrapY=wrap[1]===1000
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
      const left=x>0?i-1:wrapX?i+w-1:i
      const right=x<w-1?i+1:wrapX?i-w+1:i
      const up=y>0?i-w:wrapY?i+w*(h-1):i
      const down=y<h-1?i+w:wrapY?i-w*(h-1):i
      const a=(heights[left]-heights[right])*w/1.8
      const b=(heights[down]-heights[up])*h/1.8
      const r=127.5/Math.sqrt(1+a*a+b*b)
      encoded[3*i]=Math.round(127.5+a*r)
      encoded[3*i+1]=Math.round(127.5+b*r)
      encoded[3*i+2]=Math.round(127.5+r)
    }
    const bytes=await sharp(encoded,{raw:{width:w,height:h,channels:3}}).png({compressionLevel:8}).toBuffer()
    return {name,mimeType:'image/png',bytes}
  }}
}

export function surfaceLighting(root){
  const pathData=path.join(root,'site/lighting/relief.bin')
  const {sections,atlas}=readPatina(gunzipSync(fs.readFileSync(pathData)))
  const {data,width,height}=atlas.image
  const name='Local occlusion'
  const mask={name,source:name,wrap:[1001,1001],linear:true,async encode(){
    const bytes=await sharp(data,{raw:{width,height,channels:1}}).toColourspace('b-w').png({compressionLevel:8}).toBuffer()
    return {name,mimeType:'image/png',bytes}
  }}
  function sample(u,v){
    return data[Math.min(height-1,Math.floor(v*height/65535))*width+Math.min(width-1,Math.floor(u*width/65535))]/255
  }
  function apply(g,entry,desc,high,mapped){
    if(!entry||!g.colors)return
    const {tone,coords}=entry
    if(tone.length*3!==g.colors.length)throw Error('Incorrect lighting samples on '+desc.name)
    if(coords&&high){
      g.shade=coords
      desc.occlusion=mapped?1:0
    }
    for(let i=0,k=0;i<tone.length;i++,k+=3){
      let power=tone[i]/255
      if(!high&&coords&&coords[i*2]){
        const a=i*2,b=2*(i^2)
        const u=coords[a],v=coords[a+1],du=coords[b]-u,dv=coords[b+1]-v
        const corner=sample(u+du*.195,v+dv*.195)
        const center=sample(u+du*.46,v+dv*.46)
        power*=.36+.423*corner+.217*center
      }
      for(let j=k;j<k+3;j++)g.colors[j]*=power
    }
  }
  return {apply,sections,mask}
}
