import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import sharp from 'sharp'
import {centerline,at,east,west,south,southSide,ramp,coreA,frontage,stairWalk,westWidth,limits,northRoad,stationWalk,platformWalk} from '../src/streets.js'

const {floor,abs,min,max,round,hypot}=Math
const clamp=t=>t<0?0:t>1?1:t
const fade=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)}
const repeat=(x,d)=>abs(x-d*round(x/d))
const noise=(i,j)=>{
  let n=Math.imul(i,3735889)^Math.imul(j,3460181)
  n=Math.imul(n^(n>>>16),0x45d9f3b)
  return ((n^(n>>>16))>>>0)/4294967296
}
const mix=(a,b,t)=>{
  const s=1-t
  return round((a>>16)*s+(b>>16)*t)<<16|round(((a>>8)&255)*s+((b>>8)&255)*t)<<8|round((a&255)*s+(b&255)*t)
}
function image(name,width,height,repeat,quality,draw,samples=1){
  return {name,source:name,wrap:repeat?[1000,1000]:[1001,1001],async encode(){
    const w=width*samples,h=height*samples
    const raw=Buffer.allocUnsafe(w*h*3)
    draw(raw,w,h)
    const pipeline=sharp(raw,{raw:{width:w,height:h,channels:3}})
    if(samples!==1)pipeline.resize(width,height,{kernel:'lanczos3'})
    const bytes=await pipeline.jpeg({quality,chromaSubsampling:quality>=91?'4:4:4':'4:2:0',optimiseCoding:true}).toBuffer()
    return {name,mimeType:'image/jpeg',bytes}
  }}
}
function pixel(out,k,rgb,shade=1){
  out[k]=min(255,max(0,(rgb>>16)*shade))
  out[k+1]=min(255,max(0,((rgb>>8)&255)*shade))
  out[k+2]=min(255,max(0,(rgb&255)*shade))
}
const tarmac=0x51555a,paving=0xada99f,yellow=0xecc15d,white=0xe0dfd8,turf=0x547443,earth=0x8b8a7e
function coast(){
  const src=fs.readFileSync(new URL('../site/shore.bin',import.meta.url))
  let ptr=12
  for(let i=0;i<src.readUInt32LE(8);i++)ptr+=8+src.readUInt32LE(ptr+4)*8
  const grid=gunzipSync(src.subarray(ptr))
  if(grid.length!==5242880||src.readUInt32LE(4)!==2048)throw Error('Invalid harbour grid')
  return (x,z,scale)=>{
    const i=min(2046.99,max(0,x*2048/2736+1023.5)),j=min(2046.99,max(0,z*2048/2736+1023.5))
    const a=floor(i),b=floor(j),k=a+b*2048,fx=i-a,fz=j-b
    const field=(grid[k]*(1-fx)+grid[k+1]*fx)*(1-fz)+(grid[k+2048]*(1-fx)+grid[k+2049]*fx)*fz
    if(field>164){
      const r=noise(floor(x*.21+z*.09),floor(z*1.4-x*.7))
      return mix(0x84b7bf,mix(0x296477,0x418493,.48*r+.22*noise(a,b)+.16*Math.cos(.16*x-.31*z)),fade(164,200,field))
    }
    if(z>246&&z<442&&x>-3&&x<125){
      const center=z<300?45.33+(z-254.33)*.33577:z<363?60.67+(z-300)*.184:72.26+(z-363)*.157
      const edge=abs(x-center),w=12.68-2*fade(361,441,z)
      const lip=edge-w
      if(lip>.84&&z<368&&lip<16.5-10.3*fade(262,344,z)){
        const slip=lip-.53-(z-247)*.17
        if(slip>0&&z<274+edge*.91&&repeat(slip,3.74)<max(.097,scale*.24)&&repeat(z,6.88)<1.28)return 0xbfc0bd
        return mix(tarmac,turf,fade(264+edge*.7,293+edge*.7,z))
      }
      if(edge<w+.84){
        if(z>434)return 0x30353a
        if(edge>w)return 0xa5a09a
        const line=max(.17,scale*.40)
        if(abs(edge-w+.77)<line)return mix(tarmac,yellow,min(1,.125/line))
        if(edge<.235||repeat(z,7)<1.58&&min(abs(edge-3.84),abs(edge-7.68))<line)return mix(tarmac,white,min(1,.14/line))
        return tarmac
      }
    }
    if(field>147)return 0x5a6063
    if(field>129)return paving
    const road=(field-64)/6
    if(road<0){
      if(abs(road+1)<.255)return 0x948c76
      if(repeat(road+1,3.6)<.183&&repeat(x+z,7)<1.52)return 0x777976
      return tarmac
    }
    if(road<2.33)return 0x9a9993
    const n=Math.sin(.061*x+.048*z)+.81*Math.cos(.057*z-.011*x)+.55*noise(a>>2,b>>2)
    const h=fade(-.06,1.19,n+.51*fade(-349,-730,z))
    return mix(earth,turf,h*.89)
  }
}
function districtGround(high,near,bank){
  const size=near?high?8192:4096:high?4096:2304
  return image(near?'Campus streets':'Kowloon waterfront',size,size,false,near?high?92:88:high?87:81,(out,w,h)=>{
    const step=(near?800:2736)/w
    const left=near?-340:-1368,top=near?-432:-1368
    const stroke=max(.079,step*.58)
    const paint=(gap,width,color)=>mix(tarmac,color,clamp((width-gap)/step+.5))
    const xProfile=Array.from({length:w},(_,i)=>{
      const x=left+step*(i+.5)
      return {x,north:at(northRoad,x),gate:at(coreA,x),slip:at(frontage,x),main:centerline(south,x),a:fade(-141,-120,x),b:fade(-54,-18,x),c:fade(-141,-113,x)}
    })
    let z,e1,w1,l1,lo,hi,w2,walk,side,station,platform,access,westStop,eastStop
    function foot(u,red=false,band=false){
      if(abs(u)<.177+step*.5)return mix(paving,yellow,clamp((.177-abs(u))/step+.5))
      if(band&&repeat(z,8.7)<.88)return 0x7b9cb3
      if(red)return mix(0xa46b54,0xc38c70,noise(floor(u*6),floor(z*4)))
      if(repeat(z,1.8)<.045||repeat(u,1.8)<.045)return 0x93918b
      return paving
    }
    function road(x,start,end){
      const d=x-start,edge=min(d,end-x)
      if(edge<.45)return repeat(z,8.5)<.44?0x535556:0x99978f
      if(end-start<4.7)return tarmac
      if(edge<1.25)return paint(min(abs(edge-.74),abs(edge-1.02)),.072,yellow)
      if(edge>1.38&&repeat(d,3.74)<.136&&repeat(z,6.88)<1.28)return paint(repeat(d,3.74),.079,white)
      return tarmac
    }
    function lanes(x,edge,width,lane,along){
      const d=abs(edge)
      if(abs(d-width)<.48)return paint(min(abs(d-width),abs(d-width+.26)),.076,yellow)
      if(d<.33)return paint(abs(d-.15),.067,white)
      if(repeat(along,7)<1.49&&repeat(d,lane)<.14&&d>.7)return paint(repeat(d,lane),.085,white)
      return repeat(along,37)<.045?0x3d4143:tarmac
    }
    function street(q){
      const {x}=q
      if(x<71&&x>-262&&z< -147&&z> -282){
        const d=abs(z-q.north)
        if(d<2.22)return turf
        if(d<15.87){
          if(repeat(x,7)<1.46&&repeat(d-2.22,3.74)<.142)return paint(repeat(d-2.22,3.74),.081,white)
          return d<3.1||d>15?paint(min(abs(d-2.88),abs(d-15.21)),.083,yellow):tarmac
        }
        if(d<18.55)return foot(d-17.41)
        if(d<35)return turf
      }
      if(z>116&&x< -9&&z<252){
        const d=z-q.gate
        if(x> -141){
          const half=2.46+.91*q.b,edge=z-((q.gate-7.76)*(1-q.a)+(q.slip-half)*q.a)
          if(edge<0&&edge> -6.1+2.65*q.c)return foot(-edge-1.58+.401*q.c,true)
          if(edge>=0&&edge<2*half){
            if(abs(edge-.39)<stroke||abs(edge-half*2+.38)<stroke||x> -50&&x< -44.9&&repeat(x,.913)<.223)return yellow
            return tarmac
          }
          if(edge< -3.45&&edge> -12.5&&x> -125||edge>0&&edge<13.7&&x> -102)return turf
        }
        if(x< -126&&d< -7.76&&d> -23.8){
          const u=(x+133.155)*.4934665+(z-138.375)*.8697648
          if(u> -9.44&&u<5.28||d> -13.86-4.1*(1-fade(9,20,abs(x+166)))){
            if(abs(u+3.79)<.17&&d< -9.34)return yellow
            return foot(-d-9.34,true)
          }
        }
        if(x< -141&&x> -204&&d>.36){
          const zone=x+d*.354,inset=min(zone+175.3,-149.46-zone,d-.83,13.22-d,8.96+(zone+175.3)*.74-d)
          if(inset>0)return min(inset*.52,repeat(zone-d,3.56),repeat(zone+d,3.56))<stroke?yellow:tarmac
          if(d>12.9&&z>177){
            const gap=abs(x-access),radius=4.69+3.47*(1-fade(12.9,17.94,d))
            if(gap<radius)return gap<stroke&&repeat(z,7.1)<1.62||x>access&&abs(d-14.17)<.158?white:tarmac
            if(gap<radius+2.17)return foot(gap-radius-1.18)
            if(gap<radius+12.7&&z<223)return turf
          }
        }
        if(x< -126&&abs(d)<7.8)return lanes(x,d,7.48,3.56,x)
        if(x< -126&&d>7.79&&d<12.22)return foot(d-9.39)
      }
      if(z>68&&z<212&&abs(x-walk)<side)return foot(x-walk+.74,false,westStop)
      const d=x-e1,f=x-w1,g=x-l1
      if(z>=-253&&abs(d)<12.68)return lanes(x,d,11.86,3.84,z)
      if(z>=-279&&z<111&&abs(f)<7.61)return lanes(x,f,7.37,3.58,z)
      if(z>72&&z<249&&abs(g)<4.76)return lanes(x,g,4.43,4.2,z)
      if(z>94&&z<170&&g< -4.76&&g> -19)return turf
      if(z>32.9&&z<63.7&&x>82&&x<111.5){
        const left=max(min(98.45,98.45-.88*(z-38)),82.24+1.09*(z-56.5))
        const right=min(e1-12.81,110.63-.396*(z-37.25))
        const inset=min(x-left,right-x,63.67-z,z-33-.378*(x-98.45))
        if(inset>0)return min(.5*inset,repeat(x+z*.61,3.14),repeat(x-z*1.44,3.91))<stroke?yellow:tarmac
      }
      if(z> -253&&x>lo&&x<hi){
        if(d>12.65){
          if(z>39&&z<270){
            if(abs(x-station)<2.59&&z>51)return foot(x-station+2.12)
            if(abs(x-platform)<2.98)return foot(x-platform-2.43,false,eastStop)
            if(x>platform+2.98)return x>hi-2.24?foot(x-hi+1.19):road(x,platform+2.98,hi-2.24)
            if(z>51&&x>station+2.59)return road(x,station+2.59,platform-2.98)
            return road(x,e1+12.48,z>51?station-2.59:platform-2.98)
          }
          return road(x,e1+12.5,hi)
        }
        if(z>71&&z<208)return x<walk?road(x,l1+4.18,walk-side):road(x,walk+side,e1-12.53)
        return road(x,lo,e1-12.53)
      }
      if(z> -193&&z<111){
        if(f>w2&&f<w2+4.3)return foot(f-w2-2.3)
        if(f>7.5&&f<w2)return road(f,7.41,w2)
        if(f< -9.23&&f> -42||f>w2+4.3&&f<w2+19.2)return turf
      }
      if(z>111&&z<244&&abs(z-q.main)<8.4&&x< -126)return lanes(x,z-q.main,7.49,3.62,x)
      if(z< -250||x>152||x< -202||z>194)return bank(x,z,step)
      return 0x767776
    }
    let k=0
    for(let j=0;j<h;j++){
      z=top+(j+.5)*step
      e1=centerline(east,z);w1=centerline(west,z);l1=centerline(ramp,z)
      ;[lo,hi,w2]=limits(z)
      station=at(stationWalk,z);platform=at(platformWalk,z)
      walk=at(stairWalk,z);side=(4.37-1.16*fade(90,145,z))*(1-fade(207,212,z))
      access=at(southSide,z);westStop=z>92&&z<204;eastStop=z>96&&z<208
      const zBound=max(-402-z,z-286)
      for(let i=0;i<w;i++,k+=3){
        const q=xProfile[i],x=q.x
        const border=near?max(-267-x,x-352,zBound,min(x-190,-250-z)):0
        let rgb
        if(border>=-6)rgb=bank(x,z,step)
        else{
          rgb=street(q)
          if(border> -48){
            const weight=fade(-48,-6,border)
            rgb=mix(rgb,bank(x,z,step),weight)
          }
        }
        const variation=rgb===turf?.235:near?high?.085:.125:.073
        pixel(out,k,rgb,1+variation*(noise(i,j)-.5)+.05*(noise(i>>3,j>>3)-.5))
      }
    }
  },near&&high?1:2)
}
function museum(high){
  const size=high?2048:1024
  return image('Museum cladding',size,size,false,high?92:87,(out,w,h)=>{
    for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=3){
      const region=floor(y*4/h),history=region<2,flank=region%2===0
      const run=(x+.5)*176/w+(flank?272:-36),a=((y+.5)*4/h-region)*44
      const rise=run<325?26.97:run<350?24.14:run<375?21.42:18.78
      const bay=min(abs(run-304.34),abs(run-327.34),abs(run-351.69),abs(run-375.15))
      const joint=min(repeat(run,.99),repeat(a,1.14))
      let rgb=history?0xc9bbae:0xd39779
      const glaze=history?(flank?a>rise&&a<34.7||bay<1.73&&a>5:run> -10&&a>15.1&&a<16.37):a>8.9&&a<11.09||a>18.6&&a<20.15||a>24.84&&a<26.19
      if(glaze){
        const d=min(repeat(run,.95),repeat(a,1.12))
        rgb=mix(0x304d59,0xafbabe,clamp((.048-d)*w/176+.5)*.87)
      }else if(history&&flank&&bay<2.6||!history&&a>28.4&&a<29.4)rgb=0x677b82
      else if(!history&&a<8.9)rgb=0xa36d59
      pixel(out,k,rgb,(.98+.041*noise(x,y))*(glaze?1:1-.26*clamp((.012-joint)*w/176+.5)))
    }
  },high?1:2)
}
function facade(high,glass){
  const size=high?768:384
  return image(glass?'Curtain wall':'Ribbon windows',size,size,true,93,(out,w,h)=>{
    let k=0
    for(let i=0;i<h;i++)for(let j=0;j<w;j++,k+=3){
      const x=j*8/w,y=i*4/h,u=x-floor(x),v=y-floor(y),b=abs(u-.5),c=abs(v-.5)
      let rgb=0xe3ded4
      const unit=noise(floor(x)+2,floor(y)+5)
      if(c<(glass?.401:.316)&&b<(glass?.469:.375)){
        rgb=mix(0x284555,0x80a3b6,unit*.61+.31*v)
        if(b<.017||c>(glass?.376:.291))rgb=0x43515a
        if(unit>.77&&v<.45)rgb=mix(rgb,0xced5d8,.56)
      }else if(v<.047)rgb=glass?0x6d818d:0x9c9b98
      else if(glass)rgb=b>.465?0xbcc3c6:0x798c9b
      else if(b>.467)rgb=0xc6c3b7
      if(abs(v-.128)<.019)rgb=0x9d9d94
      pixel(out,k,rgb,.965+.055*noise(i,j))
    }
  })
}
function platform(high){
  const size=high?3072:1536
  return image('Station · platform roads',size,size,false,high?92:87,(out,w,h)=>{
    for(let i=0,k=0;i<h;i++)for(let j=0;j<w;j++,k+=3){
      const x=160+(j+.5)*168/w,z=-35+(i+.5)*256/h
      let guide=false
      if(z<33&&z> -23&&x>169&&x<267){
        if(x>198&&x<262&&z> -16&&z<23)guide=abs(z)>10&&min(repeat(x-197,18),repeat(x-201,18))<.104
        else if(x<190)guide=repeat(z+6,6.14)<.096&&frac(x/6)>.55
      }
      if(x>287.5&&x<312&&z>40&&z<204)guide=repeat(x-287.8,4.02)<.105&&frac(z/5.6)>.48
      pixel(out,k,guide?white:tarmac,.954+.091*noise(i,j))
    }
  })
}
function vents(high){
  return image('Station · screened podium',high?256:128,high?1024:512,true,92,(out,w,h)=>{
    for(let i=0,k=0;i<h;i++)for(let j=0;j<w;j++,k+=3){
      const y=32-i*32/h
      const vent=y>15.3&&y<19.07
      const shade=vent?(repeat(y,.2)<.038?0x777875:0x4b4b4a):0xa79d91
      pixel(out,k,shade,1-.27*(j<w*.025)-.15*(repeat(y,.84)<.019))
    }
  })
}
function bypass(high){
  const size=high?2048:1024
  return image('Viaduct road paint',size,size,true,90,(out,w,h)=>{
    for(let i=0,k=0;i<h;i++)for(let j=0;j<w;j++,k+=3){
      const x=(j/w-.5)*25.6,z=i/h*28
      const dash=repeat(z,7)<1.55&&repeat(x,3.54)<.078
      const paint=abs(abs(x)-.14)<.07||dash
      const color=paint?white:abs(abs(x)-6.66)<.093?yellow:tarmac
      pixel(out,k,color,(.94+.115*noise(i,j))*(repeat(z,28)<.06?.56:1))
    }
  })
}
const textures=new WeakMap()
function maps(asset){
  if(!textures.has(asset)){
    const bank=coast()
    textures.set(asset,{museum:museum(asset.high),ground:districtGround(asset.high,true,bank),sea:districtGround(asset.high,false,bank),glass:facade(asset.high,true),wall:facade(asset.high,false),road:bypass(asset.high),platform:platform(asset.high),vents:vents(asset.high)})
  }
  return textures.get(asset)
}
function compact(p,normal,index,uv,colors,smooth){
  const ids=new Map(),positions=[],normals=[],tex=[],tints=[],indices=[]
  for(const j of index){
    const a=3*j,b=2*j
    let key=p[a]+','+p[a+1]+','+p[a+2]
    if(smooth===2&&normal[a+2]<.68)key+=','+round(normal[a]*4)+','+round(normal[a+1]*4)+','+round(normal[a+2]*4)
    if(!smooth)key+=','+round(normal[a]*384)+','+round(normal[a+1]*384)+','+round(normal[a+2]*384)+','+round(uv[b]*4096)+','+round(uv[b+1]*4096)
    let id=ids.get(key)
    if(id==null){
      id=positions.length/3
      ids.set(key,id)
      positions.push(p[a],p[a+1],p[a+2])
      normals.push(normal[a],normal[a+1],normal[a+2])
      tex.push(uv[b],uv[b+1])
      if(colors)tints.push(colors[a],colors[a+1],colors[a+2])
    }else if(smooth){
      normals[3*id]+=normal[a]
      normals[3*id+1]+=normal[a+1]
      normals[3*id+2]+=normal[a+2]
    }
    indices.push(id)
  }
  return {positions,normals,uv:tex,colors:colors?tints:null,index:indices}
}
const district=['Station podium','Flyovers','Coliseum','Museums','Science Museum Road','South approach','Western district']
const finishes={
  sea:['Victoria Harbour',[1,1,1],.69],
  ground:['Hung Hom streets',[1,1,1],.91],
  museum:['Museum cladding',[1,1,1],.77],
  patina:['Barrel roofs',[.142,.237,.234],.59],
  wall:['Urban facade',[1,1,1],.71],
  glass:['Glazed office facade',[1,1,1],.36],
  roof:['Urban roof',[.66,.65,.63],.87],
  asphalt:['Bridge surface',[.86,.88,.91],.88],
  road:['Elevated carriageway',[1,1,1],.89],
  concrete:['Infrastructure',[.82,.84,.85],.86],
  platform:['Station upper deck',[1,1,1],.86],
  vents:['Podium cladding',[1,1,1],.73],
  stone:['Pedestrian approach',[.76,.78,.77],.83]
}
const buildings=['B36425','B36438','B36759','B36755','B36807','B36788','B36782']
const elevations=[
  ['Concordia · blue glass',12,106,.23,.27],
  ['Concordia · podium',1/.096,32,.57,.1],
  ['Station · north',11.9,54,.48,.11],
  ['Station · south',14.82,36,.49,.09],
  ['Station · concourse',14.608,30,.32,.21],
  ['Station · service shaft',7.304,33,.48,.13],
  ['Concordia · bronze glass',12,106,.25,.27],
  ['Station · standing seam',56,16.47,.56,.21],
  ['Station · doors',13.12,16,.3,.17]
]
const frac=x=>x-floor(x)
function panelColor(kind,u,h){
  const x=u/elevations[kind][1]
  const concrete=(tone,w,d)=>repeat(u,w)<.012||repeat(h,d)<.014?mix(0x343633,tone,.57):tone
  function glass(col,row,depth,metal=0x687279){
    const index=noise(floor(col)+17,floor(row)),a=frac(col),b=frac(row)
    if(a<.015||a>.985||b<.008||b>.991)return metal
    if(a<.028)return mix(metal,0xe0dcc6,.43)
    const rose=kind===6
    const reflection=.12+.21*index+.49*fade(0,86,h)+.11*b+.055*Math.cos(6.28*a)
    let rgb=mix(rose?0x4e2520:0x142d3e,rose?0xbd6955:0x7c9bac,reflection)
    if(index>.71&&b>.57)rgb=mix(rgb,rose?0xc4856c:0xaab9bd,repeat(b,1/26)<.006?.1:.22)
    return depth<1?mix(0x102635,rgb,depth):rgb
  }
  switch(kind){
    case 0:case 6:
      if(h<24.97||h>101.84)return concrete(0x827f78,.55,.55)
      return glass(u/1.5,(h-25.18)/3.676,1,kind===6?0x9b6458:0x798892)
    case 1:{
      const row=(h-5.3)/5.22,col=u/1.36
      if(h<17.65&&frac(row)>.14&&x>.255){
        if(repeat(col,1)<.032||repeat(row,.25)<.011||abs(frac(row)-.14)<.025)return 0xb29558
        return glass(col,row,.68)
      }
      if(repeat(h-18.1,5.48)<.062||repeat(h-18.28,5.48)<.042)return 0xc6a35f
      return concrete(0xa79d8e,.61,.61)
    }
    case 2:{
      const row=(h-24.32)/3.046
      if(h>43.28&&h<49.32)return glass(u/2.04,h/3.05,.84)
      if(h<24.32)return glass(u/1.68,row,.51)
      if(h<43.28){
        if(frac(row)>.44&&frac(row)<.937)return repeat(u,5.95)<.13?0x807b74:glass(u/1.68,row,.41)
        if(repeat(row-.19,1)<.022||repeat(row-.29,1)<.011)return 0x747472
      }
      return concrete(0xb7b3ab,1.2,.42)
    }
    case 3:{
      const row=(h-21.85)/4.023,col=u/7.41
      if(h>30)return repeat(h,.125)<.027?0x3b4141:0x696967
      if(h<29.13&&frac(row)>.14&&frac(row)<.79&&frac(col)>.22&&frac(col)<.918)
        return repeat(col*7,1)<.022?0x808283:glass(col*5,row,.57)
      return concrete(0xb5a39a,.68,.68)
    }
    case 4:
      if(h>18.32&&h<19.08)return 0x7a8083
      if(h<14.05)return concrete(0x737677,1.826,.36)
      return glass(u/1.826,(h-13.58)/2.936,.62,0x8c918e)
    case 5:
      if(h>18.32&&h<19.08||h<14.05)return concrete(0x717574,1.826,.36)
      return glass(u/1.826,(h-13.58)/2.936,.58,0x787a79)
    case 7:
      if(h>2.17&&h<4.04&&u>3&&u<52.7){
        if(repeat((u+239)/1.23,1)<.023||repeat((h-2.17)*1.07,1)<.023)return 0xb5bfc1
        return 0x486775
      }
      if(repeat((u+239)*1.54,1)<.046||repeat(h*.72,1)<.017)return 0x788387
      return h<5.68?0xc5caca:0xbac1c3
    default:{
      const row=(h-9.86)/3.24
      if(abs(frac(row)-.311)<.017||abs(frac(row)-.288)<.007)return 0xd8b259
      return glass(u/1.64,row,.73)
    }
  }
}
function skin(kind,high){
  const [title,width,height]=elevations[kind]
  const res=(n)=>Math.min(high?4096:2048,2**Math.ceil(Math.log2(n*(high?54:24))))
  return image(title,res(width),res(height),true,high?94:90,(out,w,h)=>{
    for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=3){
      const rgb=panelColor(kind,(i+.5)*width/w,(1-(j+.5)/h)*height)
      pixel(out,k,rgb,.987+.026*noise(i,j))
    }
  })
}
function perimeter(asset,kind,n,g,basis){
  const angle=kind<2?.273667:.09424778,c=Math.cos(angle),s=Math.sin(angle)
  const {positions:p,normals:normal,index}=g,m=n.matrix
  const unproject=(j,norm)=>{
    const k=j*3,a=norm?normal:p
    const x=m[0]*a[k]+m[4]*a[k+1]+m[8]*a[k+2]+(norm?0:m[12])
    const h=m[1]*a[k]+m[5]*a[k+1]+m[9]*a[k+2]+(norm?0:m[13])
    const z=m[2]*a[k]+m[6]*a[k+1]+m[10]*a[k+2]+(norm?0:m[14])
    return [c*x+s*z,h,c*z-s*x]
  }
  const groups=new Map()
  function emit(face,id,N){
    const [u,vertical,v]=N
    let section=groups.get(id)
    if(!section){
      section={positions:[],normals:[],index:[],uv:[],used:new Map()}
      groups.set(id,section)
    }
    const dims=elevations[id]
    const row=[]
    for(const j of face){
      let slot=section.used.get(j)
      if(slot===undefined){
        slot=section.positions.length/3
        section.used.set(j,slot)
        const [x,h,z]=unproject(j,false),k=3*j
        section.positions.push(p[k],p[k+1],p[k+2])
        section.normals.push(normal[k],normal[k+1],normal[k+2])
        let run=abs(u)>.94?z:abs(v)>.94?x:(x*v-z*u)/max(.001,hypot(u,v))
        if(abs(-.538*u+.842*v)>.992)run=.842*x+.538*z
        if(abs(.842*u+.538*v)>.992)run=-.538*x+.842*z
        if(id<0)section.uv.push(x/2.14,z/2.14)
        else if(id===7)section.uv.push((x-239)/dims[1],1-(z-43.43)/dims[2])
        else section.uv.push((run-(id===8?43.04:0))/dims[1],1-h/dims[2])
      }
      row.push(slot)
    }
    section.index.push(...row)
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],d=index[i+2]
    const N=unproject(a,true)
    let id=kind
    if(N[1]<-.55)id=-2
    else if(N[1]>.55)id=kind===4?7:-1
    else if(kind===0){
      const X=unproject(a,false),Y=unproject(b,false),Z=unproject(d,false)
      if(X[0]+X[2]+Y[0]+Y[2]+Z[0]+Z[2]>604.5)id=6
    }
    emit([a,b,d],id,N)
  }
  return Array.from(groups,([id,geometry])=>{
    const [title,width,height,rough,metal]=id<0?finishes[id===-1?'roof':'concrete']:elevations[id]
    const ref=id<0?(id===-1?'roof':'concrete'):skin(id,asset.high)
    const material=asset.material({name:'District · '+title,color:id<0?width:[1,1,1],rough:id<0?height:rough,metal:id<0?0:metal,opacity:1,double:true},ref)
    return asset.primitive(geometry,material,false,basis)
  })
}
export function districtExport(asset,n,g,m,data,read,basis){
  const source=m.detail||'',land=source.startsWith('T'),bridge=source.startsWith('I')
  const coast=n.name==='District embankments',sky=n.name.startsWith('Skyline '),kind=district.indexOf(n.name)
  const building=buildings.indexOf(source.slice(0,6))
  if(building>=0)return perimeter(asset,min(building,5),n,g,basis)
  if(n.name==='Hung Hom / bays')return perimeter(asset,8,n,g,basis)
  if(!land&&!bridge&&!coast&&!sky&&kind<0)return null
  const images=maps(asset)
  function primitive(name,geom){
    const [title,color,rough]=finishes[name]
    const mat=asset.material({name:'District · '+title,color,rough,metal:name==='glass'?.1:0,opacity:1,double:true},images[name]||(name==='patina'?'roof':name))
    return asset.primitive(geom,mat,false,basis)
  }
  const {positions:p,normals:normal,index}=g,mat=n.matrix
  const count=p.length/3,uv=new Float32Array(count*2)
  const xAt=j=>p[j]*mat[0]+p[j+1]*mat[4]+p[j+2]*mat[8]+mat[12]
  const zAt=j=>p[j]*mat[2]+p[j+1]*mat[6]+p[j+2]*mat[10]+mat[14]
  if(land||coast){
    for(let j=0,i=0;j<p.length;j+=3,i+=2){
      const x=xAt(j),z=zAt(j)
      uv[i]=coast?x/2736+.5:(x+340)/800
      uv[i+1]=coast?z/2736+.5:(z+432)/800
    }
    const geom=compact(p,normal,index,uv,null,coast?1:2)
    return [primitive(coast?'sea':'ground',geom)]
  }
  const groups=new Map(),tint=sky?new Float32Array(p.length):null
  const facade=sky?read(data.facade):null
  const vehicles=/^I36(384|495|778|782)/.test(source)
  for(let i=0;i<index.length;i+=3){
    const k=index[i]*3
    const nx=normal[k]*mat[0]+normal[k+1]*mat[4]+normal[k+2]*mat[8]
    const ny=normal[k]*mat[1]+normal[k+1]*mat[5]+normal[k+2]*mat[9]
    const nz=normal[k]*mat[2]+normal[k+1]*mat[6]+normal[k+2]*mat[10]
    const level=p[k]*mat[1]+p[k+1]*mat[5]+p[k+2]*mat[9]+mat[13]
    const code=sky?facade[index[i]*4+2]:0
    let type='concrete'
    if(sky)type=ny>.64?'roof':(code*.2571)%1>.69?'glass':'wall'
    else if(kind===3){
      const u=.666*xAt(k)+.746*zAt(k),v=-.746*xAt(k)+.666*zAt(k)
      const rise=v<325?26.97:v<350?24.14:v<375?21.42:18.78
      type=ny>.66?(u<22&&level>rise+.51?'patina':'roof'):ny<-.68?'concrete':'museum'
    }
    else if(bridge&&ny>.66)type=vehicles?(source.startsWith('I36384')?'road':'asphalt'):'stone'
    else if(ny>.66){
      if(kind===1)type=abs(xAt(k))<136&&zAt(k)>171&&zAt(k)<235?'road':'asphalt'
      else type=kind===0&&level>12.9&&level<14.45?'platform':'roof'
    }
    else if(abs(ny)<.69&&kind===0)type='vents'
    else if(abs(ny)<.69&&kind>=3)type=kind===4?'glass':'wall'
    if(!groups.has(type))groups.set(type,[])
    const group=groups.get(type)
    for(let j=i;j<i+3;j++){
      const id=index[j],a=id*3,b=id*2
      group.push(id)
      const x=xAt(a),z=zAt(a),y=p[a]*mat[1]+p[a+1]*mat[5]+p[a+2]*mat[9]+mat[13]
      const run=x*nz-z*nx
      if(sky){
        const value=(code*.0631)%1,blue=(code*.0387)%1>.736
        const base=type==='roof'?.84+.13*value:(.81+.16*value)*(.83+.17*clamp(facade[id*4+3]))
        tint[a]=base*(blue?.71:1)
        tint[a+1]=base*(blue?.91:.85+.12*value)
        tint[a+2]=base*(blue?1:.76+.17*value)
      }
      if(type==='wall'||type==='glass'){
        const width=sky?facade[id*4]*(.513+.22*((code*.2765)%1)):run/1.58
        const floors=sky?facade[id*4+1]:(y-4.6)/3.68
        uv[b]=width/8
        uv[b+1]=-floors/4
      }else if(type==='museum'){
        const u=.666*x+.746*z,v=-.746*x+.666*z
        const flank=abs(.666*nx+.746*nz)>.66
        const region=(.666*xAt(k)+.746*zAt(k)<89?0:2)+(flank?0:1)
        uv[b]=(flank?v-272:u+36)/176
        uv[b+1]=(region+y/44)*.25
      }else if(type==='platform'){
        uv[b]=(.995562*x+.094108*z-160)/168
        uv[b+1]=(-.094108*x+.995562*z+35)/256
      }else if(type==='vents'){
        uv[b]=run*.42
        uv[b+1]=1-y/32
      }else if(type==='road'){
        uv[b]=.5+(bridge?x+164.5+.252*z:z-(x< -46?209+(x+46)*.277:213.77+.09*x))/25.6
        uv[b+1]=(bridge?z:x)/28
      }else{
        const scale=type==='roof'?3.1:1.7
        uv[b]=(abs(ny)>.66?x:run)/scale
        uv[b+1]=(abs(ny)>.66?z:-y)/scale
      }
    }
  }
  return Array.from(groups,([type,indices])=>primitive(type,compact(p,normal,indices,uv,tint,false)))
}
