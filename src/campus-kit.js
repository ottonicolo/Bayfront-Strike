import * as T from 'three'
import {Batch,masonry,satin} from './fabric.js'
import {windows} from './glazing.js'
import {maps} from './maps.js'
import {campusNames} from './language.js'

export const ink=0x192e3a,gunmetal=0x354855,slate=0x59707b,sand=0xfaf2df,bone=0xe3e5df,trim=0xc8d4d5
export const ember=0xf66b38,honey=0xffb952,mint=0x50f4d8,jade=0x1a9694
const colors=new Map()
const acrossX=[1,0,-1,0],acrossZ=[0,-1,0,1]
const shared=['BAY CAMPUS','BAYFRONT','FREIGHT']
export const campusSign=shared.indexOf('BAY CAMPUS'),freightSign=shared.indexOf('FREIGHT')
const codes=campusNames.map((_,i)=>'ABCDE'[i%5]+(1+Math.floor(i/5)))
export const words=[...shared,...campusNames.map(a=>a[0].toUpperCase()),...codes]
const rows=Math.ceil(words.length/4)
export function squareCode(b){
  return b.district<0?1:shared.length+campusNames.length+b.district
}
export function nameCode(b){
  return b.district>=0?shared.length+b.district:campusSign
}

function signage(){
  if(typeof document==='undefined')return new T.Texture()
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=rows*128
  const g=canvas.getContext('2d')
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#fff'
  for(let k=0;k<words.length;k++){
    const label=words[k]
    g.save()
    g.translate(k%4*512+256,Math.floor(k/4)*128+66)
    g.font='900 114px "Barlow Condensed", Arial, sans-serif'
    g.scale(Math.min(3.62,461/g.measureText(label).width),1)
    g.fillText(label,0,0)
    g.restore()
  }
  const t=new T.CanvasTexture(canvas)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return t
}

function shadedGround(layout,basic){
  const n=1536,k=n/432,half=n/2,data=new Uint8Array(n*n)
  data.fill(255)
  function mark(b,height){
    const margin=height?.64:b.style==='building'?2.8:b.style==='tree'?.98:.91
    const x0=(b.x-b.w*.5)*k+half,x1=(b.x+b.w*.5)*k+half
    const z0=(b.z-b.d*.5)*k+half,z1=(b.z+b.d*.5)*k+half
    const falloff=margin*k,rise=height*k
    const run=110/199,reach=70/199
    const low=Math.max(0,Math.floor(z0-reach*rise-falloff))
    const high=Math.min(n,Math.ceil(z1+falloff))
    for(let row=low;row<high;row++){
      const vz=row+.5
      const left=x0-run*Math.max(0,Math.min(rise,(z1-vz)/reach))
      const right=x1-run*Math.max(0,Math.min(rise,(z0-vz)/reach))
      const dz=Math.max(0,z0-reach*rise-vz,vz-z1)
      const start=Math.max(0,Math.floor(left-falloff))
      const stop=Math.min(n,Math.ceil(right+falloff))
      for(let col=start;col<stop;col++){
        const dx=Math.max(0,left-col-.5,col+.5-right)
        const amount=Math.max(0,1-Math.sqrt(dx*dx+dz*dz)/falloff)
        const id=row*n+col
        data[id]=Math.min(data[id],255-(height?101*amount:139*amount*amount))
      }
    }
  }
  for(const b of layout.blocks){
    mark(b,0)
    if(basic)mark(b,b.h)
  }
  if(basic)for(const b of layout.canopies)mark(b,b.h*.42)
  const t=new T.DataTexture(data,n,n,T.RedFormat)
  t.magFilter=t.minFilter=T.LinearFilter
  t.needsUpdate=true
  return t
}

function foundation(ground,map,kind){
  const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.83})
  const seams=kind==='stone'||kind==='concrete'||kind==='limestone'
  material.customProgramCacheKey=()=> 'campus-bed-'+kind
  material.onBeforeCompile=s=>{
    s.uniforms.contactMap={value:ground}
    s.uniforms.aggregate={value:maps.aggregate}
    s.vertexShader='varying vec2 land;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nland=position.xz;')
    const joints=seams?`
      vec2 units=land*${kind==='stone'?'vec2(1.667,3.334)':kind==='concrete'?'vec2(.345)':'vec2(.825,1.65)'};
      units.x+=.5*mod(floor(units.y),2.);
      vec2 slab=floor(units);
      vec2 border=.5-abs(fract(units)-.5);
      float edge=min(border.x,border.y);
      float variation=fract(sin(dot(mod(slab,173.),vec2(7.213,28.466)))*4193.74);
      float pixel=max(.0003,fwidth(edge));
      float detail=1.-smoothstep(.03,.24,pixel);
      float dark=1.-smoothstep(.002,.009+pixel,edge);
      float rim=smoothstep(.004,.012+pixel,edge)*(1.-smoothstep(.011,.021+pixel,edge));
      diffuseColor.rgb*=1.+(.11*(variation-.5)-.41*dark+.076*rim)*detail;
    `:''
    s.fragmentShader='uniform sampler2D contactMap,aggregate; varying vec2 land;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float occ=texture2D(contactMap,.5+land/432.).r;
      vec3 dust=texture2D(aggregate,land*.053).rgb;
      float pebbles=texture2D(aggregate,land*3.91).g;
      diffuseColor.rgb*=occ*(vec3(.831)+dust*.344+.172*pebbles);
      ${joints}
    `)
  }
  return material
}

function factory(layout,env,basic){
  const floor=shadedGround(layout,basic)
  const textured=(map,roughness=.76)=>new T.MeshStandardMaterial({map,vertexColors:true,roughness})
  const gloss=windows(maps,new T.Vector3(0,9,0),new T.Vector3(.01,.01,.01))
  if(env)gloss.activate(env,.69)
  const lit=()=>new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
  const labels=lit()
  labels.map=signage()
  labels.transparent=false
  labels.alphaTest=.21
  labels.alphaToCoverage=true
  labels.polygonOffset=true;labels.polygonOffsetFactor=-1;labels.polygonOffsetUnits=-2
  const metal=satin(maps)
  const materials={
    brick:masonry(maps),glass:gloss.glass,metal,stone:textured(maps.stone),shell:textured(maps.concrete),
    pale:textured(maps.limestone),earth:textured(maps.mulch),wood:textured(maps.wood),roof:textured(maps.roof),
    glow:lit(),ink:labels,paint:new T.MeshLambertMaterial({vertexColors:true}),
    water:new T.MeshStandardMaterial({map:maps.glass,vertexColors:true,roughness:.16,metalness:.12,
      emissive:0x165363,emissiveIntensity:.37}),
    sport:foundation(floor,maps.steel,'track'),
    lawn:foundation(floor,maps.zoysia,'grass'),pavers:foundation(floor,maps.stone,'stone'),
    sidewalk:foundation(floor,maps.concrete,'concrete'),road:foundation(floor,maps.asphalt,'road'),
    path:foundation(floor,maps.limestone,'limestone'),lines:foundation(floor,maps.limestone,'lines')
  }
  for(const key of ['road','sport','lines'])materials[key].polygonOffset=key==='lines'
  materials.lines.polygonOffsetFactor=-1;materials.lines.polygonOffsetUnits=-1
  return materials
}

class Sheet extends Batch{
  put(x,y,z,ax,ay,az,bx,by,bz,color,u,v,w,h){
    const start=this.p.length/3
    this.i.push(start,start+1,start+2,start,start+2,start+3)
    this.p.push(x,y,z,x+ax,y+ay,z+az,x+ax+bx,y+ay+by,z+az+bz,x+bx,y+by,z+bz)
    const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
    const unit=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
    let col=colors.get(color)
    if(!col){col=new T.Color(color);colors.set(color,col)}
    for(let i=0;i<4;i++){
      this.n.push(nx*unit,ny*unit,nz*unit)
      this.colors.push(col.r,col.g,col.b)
    }
    this.uv.push(u,v,u+w,v,u+w,v+h,u,v+h)
  }
}

export function campusKit(layout,env,basic){
  const surfaces=factory(layout,env,basic)
  const tiles=new Map()
  function sheet(key){
    let batch=tiles.get(key)
    if(!batch){batch=new Sheet();tiles.set(key,batch)}
    return batch
  }
  function plate(x,y,z,w,d,key,color,scale=3,down=false){
    const k=down?1:-1
    sheet(key).put(x-w/2,y,z-k*d/2,w,0,0,0,0,k*d,color,(x-w/2)/scale,(-z-d/2)/scale,w/scale,d/scale)
  }
  function quad(a,b,c,d,key,color,uv){
    sheet(key).face(a,b,c,d,color,uv)
  }
  function wall(x,y,z,side,w,h,key,color,scale=.9,high=scale){
    const dx=acrossX[side]*w,dz=acrossZ[side]*w
    const u=key==='glass'?0:((x*acrossX[side]+z*acrossZ[side])-w*.5)/scale
    sheet(key).put(x-dx*.5,y,z-dz*.5,dx,0,dz,0,h,0,color,u,key==='glass'?0:y/high,w/scale,h/high)
  }
  function box(x,y,z,w,h,d,key,color,base=true){
    wall(x,y,z+d*.5,0,w,h,key,color)
    wall(x+w*.5,y,z,1,d,h,key,color)
    wall(x,y,z-d*.5,2,w,h,key,color)
    wall(x-w*.5,y,z,3,d,h,key,color)
    plate(x,y+h,z,w,d,key,color)
    if(base&&y>.026)plate(x,y,z,w,d,key,color,2,true)
  }
  function facade(b,side){
    const dx=acrossX[side],dz=acrossZ[side]
    const span=side%2?b.d:b.w,depth=side%2?b.w:b.d
    const sx=b.x-dz*depth*.5,sz=b.z+dx*depth*.5
    function panel(u,y,out,w,h,key,color,scale=.9,high=scale){
      wall(sx+dx*u-dz*out,y,sz+dz*u+dx*out,side,w,h,key,color,scale,high)
    }
    function beam(u,y,out,w,h,d,key,color){
      const reach=out-d*.5
      const x=sx+dx*u-dz*reach,z=sz+dz*u+dx*reach
      box(x,y,z,side%2?d:w,h,side%2?w:d,key,color)
    }
    function sign(u,y,out,w,h,index,color=0xffffff){
      sheet('ink').put(sx+dx*(u-w*.5)-dz*out,y,sz+dz*(u-w*.5)+dx*out,dx*w,0,dz*w,0,h,0,color,
        index%4*.25,1-(Math.floor(index/4)+1)/rows,.25,1/rows)
    }
    return {span,depth,panel,beam,sign}
  }
  function stripe(x,y,z,w,d,angle,key,color){
    const s=Math.sin(angle),c=Math.cos(angle),u=c*w,v=s*w,l=s*d,r=-c*d
    sheet(key).put(x-(u+l)*.5,y,z-(v+r)*.5,u,0,v,l,0,r,color,0,0,w,d)
  }
  function flush(group,label){
    for(const [key,tileset] of tiles){
      const mesh=tileset.flush(group,surfaces[key],label+' · '+key)
      if(!mesh)continue
      if(['lines','road','pavers','lawn','sidewalk','path','sport','water','earth','glass','ink','glow'].includes(key))mesh.castShadow=false
      if(key==='ink'||key==='lines')mesh.renderOrder=2
    }
    tiles.clear()
  }
  return {plate,quad,wall,box,facade,stripe,flush}
}
