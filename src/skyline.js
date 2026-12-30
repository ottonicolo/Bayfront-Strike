import * as T from 'three'
import {payload} from './payload.js'
import {riverfront,shoreMap,shoreline} from './shore.js'

const vertex=`
attribute vec4 facade;
attribute vec3 azimuth;
varying vec3 site;
varying vec4 layoutData;
varying vec3 front;
void main(){
  site=position;
  layoutData=facade;
  front=azimuth;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragment=`
varying vec3 site;
varying vec4 layoutData;
varying vec3 front;
float sequence(vec2 q){
  vec3 a=fract(vec3(q.xyx)*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float rib(float x,float w){
  float fw=max(.0001,fwidth(x));
  return (1.-smoothstep(w-.52*fw,w+.52*fw,abs(fract(x+.5)-.5)))*min(1.,2.*w/fw);
}
void main(){
  float code=layoutData.z;
  vec3 base=mix(vec3(.30,.24,.209),vec3(.56,.541,.493),fract(code*.0631));
  base=mix(base,vec3(.27,.31,.326),step(.736,fract(code*.0387)));
  float skylight=max(.0,dot(front,normalize(vec3(-83.,165.,116.))));
  vec3 lit=vec3(.525,.578,.651)+vec3(.644,.586,.503)*skylight;
  vec3 color=base;
  if(front.y>.5){
    vec2 p=site.xz*.68;
    float tile=max(rib(p.x,.013),rib(p.y,.013));
    color=mix(vec3(.20,.214,.213),vec3(.41,.39,.357),fract(code*.217));
    color*=.86+.14*sequence(floor(p))-.17*tile;
  }else if(layoutData.y<0.){
    float wall=1.-.29*rib(layoutData.x*.41,.027);
    float band=smoothstep(.1,.25,abs(fract(site.y*.27)-.5));
    color=mix(vec3(.066,.091,.105),base*.61,band)*wall;
  }else{
    vec2 q=layoutData.xy;
    float unit=fract(code*.2765);
    q.x*=.513+.22*unit;
    float office=step(.69,fract(code*.2571));
    float bay=abs(fract(q.x)-.5);
    float u=length(fwidth(q))*.25;
    float w=.318+.114*office+.074*unit;
    float h=.293+.124*office;
    float window=(1.-smoothstep(w-u,w+u,bay))*(1.-smoothstep(h-u,h+u,abs(fract(q.y)-.5)));
    window=mix(window,4.*w*h,smoothstep(.16,.62,u));
    float phase=sequence(floor(q)+code);
    vec3 glass=mix(vec3(.025,.053,.075),vec3(.147,.212,.253),phase);
    glass+=vec3(.012,.029,.033)*office;
    glass*=1.-.34*rib(q.x-.5,.024);
    float beam=rib(q.x*.25,.068)*step(.57,unit);
    float rail=rib(q.y-.087,.025)*(1.-office);
    color=mix(base,glass,window*(1.-beam*.73));
    color*=1.-.34*rail+.056*beam;
    color*=.73+.27*smoothstep(.0,1.,layoutData.w);
  }
  color*=lit;
  vec3 V=site-cameraPosition;
  float d=length(V);
  vec3 haze=mix(vec3(.621,.733,.77),vec3(.55,.696,.794),smoothstep(.02,.36,V.y/max(1.,d)));
  float atmospheric=.044*smoothstep(34.,195.,d)+.65*smoothstep(75.,1175.,d);
  float fade=smoothstep(974.,1344.,length(site.xz));
  color=mix(color,haze,mix(atmospheric,.969,fade));
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

function sector(){
  const xyz=[],normal=[],facade=[],index=[]
  function building(loops,base,top,floors,tone,founded){
    const roof=T.ShapeUtils.triangulateShape(loops[0],loops.slice(1))
    const start=xyz.length/3
    for(const loop of loops){
      for(const {x,y} of loop){
        xyz.push(x,top,y)
        facade.push(0,floors,tone,1)
        normal.push(0,1,0)
      }
    }
    for(const [a,b,c] of roof)index.push(start+a,start+c,start+b)
    for(const loop of loops){
      for(let j=0;j<loop.length;j++){
        const a=loop[j],b=loop[(j+1)%loop.length]
        const dx=b.x-a.x,dz=b.y-a.y,length=Math.hypot(dx,dz)
        if(length<.04)continue
        const i=xyz.length/3
        for(const h of [top,founded?base:Math.min(base,-3.1)]){
          xyz.push(a.x,h,a.y,b.x,h,b.y)
          const level=(h-base)*floors/(top-base)
          facade.push(0,level,tone,level/floors,length,level,tone,level/floors)
          normal.push(dz/length,0,-dx/length,dz/length,0,-dx/length)
        }
        index.push(i,i+1,i+2,i+2,i+1,i+3)
      }
    }
  }
  function add(scene,mat,id){
    if(!index.length)return
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('facade',new T.Float32BufferAttribute(facade,4))
    g.setAttribute('azimuth',new T.Float32BufferAttribute(normal,3))
    const color=new Uint8Array(xyz.length)
    for(let j=0;j<xyz.length;j+=3){
      const tone=facade[j/3*4+2],roof=normal[j+1]>.5
      const q=roof ? .72:.43+.43*((tone*.0631)%1)
      const blue=(tone*.0387)%1>.736
      color[j]=q*(blue?58:91)
      color[j+1]=q*(blue?73:82)
      color[j+2]=q*(blue?85:71)
    }
    g.setAttribute('color',new T.Uint8BufferAttribute(color,3,true))
    g.setIndex(index)
    g.computeBoundingSphere()
    const m=new T.Mesh(g,mat)
    m.name='Skyline '+id
    scene.add(m)
  }
  return {building,add}
}

export async function skyline(scene,campus,maps){
  const [r,values]=await Promise.all([fetch('skyline.bin'),shoreline(scene,campus)])
  if(!r.ok)throw Error('Skyline '+r.status)
  const data=await payload(r)
  const view=new DataView(data)
  if(view.getUint32(0)!==0x4f505331)throw Error('Skyline version')
  const groups=Array.from({length:16},sector)
  const count=view.getUint32(4,true)
  let ptr=8
  for(let j=0;j<count;j++){
    const flags=view.getUint8(ptr),tone=view.getUint8(ptr+1)
    const bottom=view.getInt16(ptr+2,true)*.05,top=view.getInt16(ptr+4,true)*.05
    const floors=view.getUint8(ptr+6),rings=view.getUint8(ptr+7)
    const size=view.getUint16(ptr+8,true)
    ptr+=10
    let total=0
    const paths=[]
    for(let i=0;i<rings;i++){
      const n=view.getUint16(ptr,true)
      ptr+=2
      const points=[]
      for(let k=0;k<n;k++,ptr+=4)points.push(new T.Vector2(view.getInt16(ptr,true)*.05,view.getInt16(ptr+2,true)*.05))
      total+=n
      paths.push(points)
    }
    if(total!==size||!rings)throw Error('Skyline ring size')
    if([31.8,90.6,15.5].some(y=>Math.abs(y-top)<.03)&&paths[0].every(p=>p.x>489&&p.x<559&&p.y>26&&p.y<122))continue
    const start=paths[0][0],x=start.x,z=start.y
    if(Math.abs(top-13.1)<.03&&Math.abs(x-445.15)<.025){
      for(const p of paths[0])if(p.y< -107)p.y=p.x<470?-106.9:-106.95
    }
    const halls=x>540&&x<660&&z>-25&&z<69
    const podium=x>436&&x<606&&z>-158&&z< -30
    if(halls&&Math.abs(top-15.2)<.03)continue
    if(podium&&Math.abs(top-12.3)<.03&&x<485)continue
    const height=halls&&Math.abs(top-74.6)<.03?15.2:
      podium&&top>130&&x>=475?14.6:0
    groups[flags&15].building(paths,height||bottom,top,floors,tone,height||flags&16)
  }
  const material=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
  groups.forEach((g,i)=>g.add(scene,material,i))
  const edge=new T.BufferGeometry()
  const line=new Float32Array(data.slice(ptr))
  edge.setAttribute('position',new T.BufferAttribute(line,3))
  const rgb=new Uint8Array(line.length)
  for(let i=0;i<line.length;i+=3){
    if(line[i]>=432&&line[i]<=684&&line[i+2]>=-180&&line[i+2]<=144)line[i+1]=Math.min(line[i+1],3.68)
    const x=Math.min(2047,Math.max(0,Math.floor(line[i]*2048/2736+1024)))
    const z=Math.min(2047,Math.max(0,Math.floor(line[i+2]*2048/2736+1024)))
    const code=values?.[z*2048+x]??(line[i+2]>360&&line[i+1]<1.53?255:115)
    rgb.set(code>164?[9,42,53]:code<=64?[25,26,28]:line[i+1]>17?[20,35,14]:[43,43,38],i)
  }
  edge.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true))
  const materialGround=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{coastMap:shoreMap(campus),bankGrain:{value:maps.lawn}},
    vertexShader:`
      varying vec3 site;
      void main(){
        site=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:riverfront+`
      varying vec3 site;
      void main(){
        gl_FragColor=vec4(harbourFloor(site),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const border=new T.Mesh(edge,materialGround)
  border.name='District embankments'
  scene.add(border)
  return count
}
