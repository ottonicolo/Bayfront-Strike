import * as T from 'three'
import {getArena} from './arena.js'
import {buildings} from './places.js'
import {roomName} from './floorplan.js'

export const signFont='700 96px "Badge","Harbor",Arial,sans-serif'

export function signAtlas(lang,words){
  if(!globalThis.document?.createElement)return null
  const canvas=document.createElement('canvas'),pen=canvas.getContext('2d')
  if(!pen?.measureText)return null
  pen.font=signFont
  pen.textAlign='left'
  const terms=new Set(['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 /·'])
  for(const variants of Object.values(words))terms.add(variants[lang])
  for(const house of buildings(getArena('campus'))){
    terms.add(house.names[lang])
    for(let i=0;i<=house.floors;i++)terms.add(roomName(house,i,lang))
  }
  const glyphs=new Map(),layouts=new Map(),pairs=new Map()
  for(const term of terms)for(const ch of term){
    if(glyphs.has(ch))continue
    const m=pen.measureText(ch)
    if(!Number.isFinite(m.actualBoundingBoxLeft)||!Number.isFinite(m.actualBoundingBoxRight))return null
    const left=Math.floor(-m.actualBoundingBoxLeft)-6,right=Math.ceil(m.actualBoundingBoxRight)+6
    glyphs.set(ch,{ch,advance:m.width,left,right,width:right-left+16})
  }
  const rows=[],height=132
  for(const g of [...glyphs.values()].sort((a,b)=>b.width-a.width)){
    let i=rows.findIndex(x=>x+g.width<=2048)
    if(i===-1){i=rows.length;rows.push(0)}
    g.x=rows[i]+8;g.y=i*height+6
    rows[i]+=g.width
  }
  canvas.width=Math.max(...rows)
  canvas.height=height*rows.length
  pen.fillStyle='white'
  pen.font=signFont
  pen.textAlign='left'
  pen.textBaseline='middle'
  for(const g of glyphs.values()){
    if(g.ch===' ')continue
    pen.fillText(g.ch,g.x-g.left,g.y+120*.52)
    g.u0=g.x/canvas.width
    g.u1=(g.x+g.right-g.left)/canvas.width
    g.v0=1-(g.y+117)/canvas.height
    g.v1=1-(g.y+3)/canvas.height
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const material=new T.MeshBasicMaterial({map,vertexColors:true,toneMapped:false,transparent:true,depthWrite:false})
  function layout(text){
    if(layouts.has(text))return layouts.get(text)
    const letters=[]
    let advance=0,previous=null
    for(const ch of text){
      const g=glyphs.get(ch)
      if(!g)return null
      if(previous&&previous.ch!==' '&&ch!==' '&&ch.charCodeAt(0)<256&&previous.ch.charCodeAt(0)<256){
        const pair=previous.ch+ch
        if(!pairs.has(pair))pairs.set(pair,pen.measureText(pair).width-previous.advance-g.advance)
        advance+=pairs.get(pair)
      }
      if(ch!==' ')letters.push({g,x:advance})
      advance+=g.advance
      previous=g
    }
    let width=advance
    for(const {g,x} of letters)width=Math.max(width,advance-2*(x+g.left),2*(x+g.right)-advance)
    const entry={letters,advance,width}
    layouts.set(text,entry)
    return entry
  }
  for(const term of terms)layout(term)
  function mesh(signs){
    let n=0
    for(const a of signs){
      const run=layout(a.text)
      if(!run)return null
      n+=run.letters.length
    }
    const p=new Float32Array(n*12),uv=new Float32Array(n*8),colors=new Float32Array(n*12),indices=new Uint16Array(n*6)
    const tone=new T.Color()
    let base=0
    for(const a of signs){
      const {letters,advance,width}=layouts.get(a.text)
      const span=Math.min(1024,Math.ceil(a.w/a.h*108)+12)
      const scale=a.w/(span-6)*Math.min(1,(span-16)/advance,(span-6)/width)
      const c=Math.cos(a.yaw)*scale,s=Math.sin(a.yaw)*scale
      tone.set(a.tone)
      for(const {g,x} of letters){
        const center=x-advance*.5
        for(let i=0;i<4;i++){
          const j=base+i,right=i===1||i===2,top=i>1
          const dx=center+(right?g.right:g.left)
          p[j*3]=a.x+c*dx;p[j*3+1]=a.y+(top?.5:-.5)*a.h;p[j*3+2]=a.z-s*dx
          uv[j*2]=right?g.u1:g.u0;uv[j*2+1]=top?g.v1:g.v0
          tone.toArray(colors,j*3)
        }
        const k=base*1.5
        indices[k]=indices[k+5]=base
        indices[k+1]=base+1
        indices[k+2]=indices[k+3]=base+2
        indices[k+4]=base+3
        base+=4
      }
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(p,3))
    geometry.setAttribute('color',new T.BufferAttribute(colors,3))
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
    geometry.setIndex(new T.BufferAttribute(indices,1))
    return new T.Mesh(geometry,material)
  }
  function dispose(){
    map.dispose()
    material.dispose()
  }
  return {mesh,material,dispose}
}
