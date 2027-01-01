import * as T from 'three'
import {arenaFor,buildings} from './places.js'
import {getArena} from './arena.js'
import {maps} from './maps.js'

const capacity=8
const neighbours=new WeakMap()

export function windowBlocks(h){
  const saved=neighbours.get(h)
  if(saved)return saved
  const arena=arenaFor(h)
  if(!arena)return []
  const [cx,cz]=arena.campusCenter,{c,s}=h.plan
  const campus=getArena('campus'),[ax,az]=campus.campusCenter
  const originX=h.door.x+cx,originZ=h.door.z+cz
  const group=[]
  for(const b of buildings(campus)){
    if(b.id===h.id)continue
    const dx=b.x+ax-originX,dz=b.z+az-originZ
    const x=dx*c-dz*s,z=dx*s+dz*c
    const w=(c?b.width:b.depth)*.5,d=(c?b.depth:b.width)*.5
    if(z+d<6||z<2||z>180||Math.abs(x)-w>z*2.9+10)continue
    const near=Math.max(5,z-d)
    const extent=Math.max(0,Math.abs(x)-w)
    group.push({
      distance:near+extent*.82,
      bounds:new T.Vector4(x-w,near,x+w,z+d),
      style:new T.Vector4(b.y,(b.y-b.base)/b.floors,b.id,b.code==='V'?1:b.code==='L'||b.code==='UG'?2:b.code==='M'?3:0)
    })
  }
  const list=group.sort((a,b)=>a.distance-b.distance).slice(0,capacity)
  neighbours.set(h,list)
  return list
}

const vertex=`
  varying vec3 ray;
  varying vec3 pane;
  varying vec2 border;
  void main(){
    vec4 surface=instanceMatrix*vec4(position,1.);
    vec4 world=modelMatrix*surface;
    ray=(world.xyz-cameraPosition)*mat3(modelMatrix);
    pane=vec3(surface.x-2.2,world.y,surface.z-8.8);
    border=uv;
    gl_Position=projectionMatrix*viewMatrix*world;
  }
`
const fragment=`
  varying vec3 ray;
  varying vec3 pane;
  varying vec2 border;
  uniform vec4 climate;
  uniform vec4 place;
  uniform float clock;
  uniform vec4 block[8];
  uniform vec4 style[8];
  uniform sampler2D ridge;
  uniform sampler2D masonry;
  uniform sampler2D foliage;
  uniform sampler2D stoneMap;
  uniform sampler2D greens;
  uniform sampler2D water;
  uniform sampler2D clouds;
  float noiseCell(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1173,.1169));
    a+=dot(a,a.yzx+19.19);
    return fract((a.x+a.y)*a.z);
  }
  float line(float x,float width,float pixel){
    float a=abs(fract(x+.5)-.5);
    return (1.-smoothstep(width-pixel,width+pixel,a))*min(1.,width*2./max(.0001,pixel));
  }
  vec3 outside(vec3 c,float haze){
    vec3 cloudy=mix(vec3(.514,.607,.72),vec3(.196,.287,.366),climate.y);
    vec3 fog=mix(vec3(.83,.925,1.),cloudy,climate.x);
    vec3 neutral=vec3(dot(c,vec3(.24,.63,.13)))*vec3(.86,.978,1.021);
    c=mix(c,.67*mix(c,neutral,.42+.29*climate.y)+.21*cloudy,climate.x);
    haze+=climate.x*(1.-haze)*(.047+.16*climate.y)*smoothstep(.0,.2,haze);
    c=mix(c,fog,haze);
    c*=mix(vec3(1.),vec3(.894,.548,.337),climate.z);
    return mix(c,vec3(.007,.015,.038)+c*vec3(.027,.063,.142),climate.w);
  }
  vec3 treeInfo(float x,float shift){
    float segment=floor((x+shift)/15.6);
    float r=noiseCell(vec2(segment,shift));
    float size=12.9+5.92*noiseCell(vec2(shift,segment));
    return vec3(x+shift-(segment+.5)*15.6,size,r);
  }
  void main(){
    vec3 d=normalize(ray);
    vec2 glass=vec2(pane.x,pane.y)*.695;
    float bead=0.;
    if(climate.y>.001){
      vec2 drift=vec2(sin(clock*.42+glass.x)*.005,clock*.039);
      vec2 drop=texture2D(water,glass).rg-.37;
      bead=drop.r+(texture2D(water,glass*1.7+drift).r-.37)*.44;
      float wet=texture2D(water,glass*vec2(1.89,.42)+drift*1.76).r-.37;
      bead+=wet*.306;
      d.xy+=climate.y*vec2(bead,-drop.x)*.029;
    }
    d.z=max(.001,d.z);
    vec2 az=vec2(atan(d.x,d.z)*.383+place.y,asin(clamp(d.y,-1.,1.))*1.18+.274+(pane.y-place.x)*.0013);
    vec3 farCity=texture2D(ridge,az).rgb;
    vec3 sky=texture2D(clouds,vec2(az.x+clock*.00093,max(.06,d.y*.75+.091))).rgb;
    float sunset=climate.z;
    float night=climate.w;
    float windows=night+sunset*.62;
    vec3 vista=mix(farCity,sky,smoothstep(.627,.962,az.y));
    float ash=smoothstep(.356,.539,az.y);
    vec3 silverSky=vec3(.406,.45,.495)*(.76+.39*dot(sky,vec3(.21,.67,.12)));
    vista=mix(vista,silverSky,ash*climate.x*(.62+.275*climate.y));
    vec3 color=outside(vista*1.23,.062);
    color+=sunset*vec3(.381,.118,.061)*smoothstep(.38,.66,az.y);
    color+=windows*vec3(.82,.475,.14)*smoothstep(.41,.75,farCity.r)*(1.-smoothstep(.26,.436,az.y))*step(.69,noiseCell(floor(az*vec2(580.,185.))));
    float ground=place.x-.46;
    float best=d.y<-.001?min(300.,(ground-pane.y)/d.y):300.;
    if(best<300.){
      vec2 p=pane.xz+best*d.xz;
      vec2 joints=fwidth(p)*.53;
      float grout=max(line(p.x*1.25,.011,joints.x*1.25),line(p.y*1.25,.011,joints.y*1.25));
      float pieceTone=noiseCell(floor(p*1.25));
      vec3 stone=texture2D(stoneMap,p*.165).rgb;
      vec3 paving=(.173+stone*.84)*mix(vec3(.91,.902,.88),vec3(1.015),pieceTone)*(.98-.32*grout);
      float belts=line(p.x*.125,.056,joints.x*.125)+line(p.y*.125,.056,joints.y*.125);
      paving=mix(paving,paving*vec3(.56,.435,.381),min(belts,1.)*.81);
      vec3 turf=texture2D(greens,p*.27).rgb*vec3(.74,.912,.58);
      float canopies=1.;
      for(int j=0;j<2;j++){
        float shift=place.w+float(j)*6.117;
        float depth=p.y-(j==0?19.:8.85);
        vec3 info=treeInfo(p.x,shift);
        if(info.z<.21)continue;
        vec2 toTree=vec2(info.x,depth);
        float distanceToRoot=length(toTree);
        float bed=length(max(abs(toTree)-vec2(1.13,.83),0.))-.87;
        float width=smoothstep(.008,.245,max(joints.x,joints.y))*.27+.03;
        paving=mix(paving,vec3(.63,.58,.5),1.-smoothstep(.077,.077+width,bed));
        paving=mix(paving,turf,1.-smoothstep(-.02,width,bed));
        vec2 off=(toTree-vec2(-.12,-.08)*info.y)/info.y;
        canopies*=1.-(.45-.28*climate.x)*exp2(-16.*dot(off,off))-.31*exp2(-distanceToRoot*1.9);
      }
      paving=mix(paving,paving*.65+mix(vec3(.29,.34,.38),vec3(.65,.68,.73),smoothstep(.74,1.,1.+d.y))*.22,climate.y);
      color=outside(paving*canopies,smoothstep(10.,205.,best)*.66);
      color=mix(color,outside(farCity,.17),smoothstep(91.,233.,best));
    }
    vec3 inv=(step(vec3(0.),d)*2.-1.)/max(abs(d),vec3(.0001));
    vec4 wall=vec4(0.);
    vec3 n=vec3(0.);
    for(int i=0;i<8;i++){
      if(i>=int(place.z))break;
      vec4 b=block[i];
      vec3 a=(vec3(b.x,ground-3.,b.y)-pane)*inv;
      vec3 f=(vec3(b.z,style[i].x,b.w)-pane)*inv;
      vec3 lo=min(a,f),hi=max(a,f);
      float start=max(lo.x,max(lo.y,lo.z));
      float end=min(hi.x,min(hi.y,hi.z));
      if(start>0.&&start<min(end,best)){
        best=start;wall=style[i];
        n=lo.y==start?vec3(0.,1.,0.):lo.x==start?vec3(-sign(d.x),0.,0.):vec3(0.,0.,-1.);
      }
    }
    if(wall.y>0.){
      vec3 p=pane+best*d;
      vec2 uv=vec2(n.x==0.?p.x:p.z,p.y);
      vec2 cell=vec2((uv.x+.38*wall.z)/1.51,(wall.x-uv.y)/wall.y);
      vec2 span=fwidth(cell);
      float x=fract(cell.x),y=fract(cell.y);
      float r=noiseCell(floor(cell));
      float rail=line(cell.x,.018,span.x*.72);
      float pier=line(cell.x/4.,.023,span.x*.18);
      float strip=1.-smoothstep(.193,.207,abs(y-.39));
      float band=line(cell.y+.015,.021,span.y*.72);
      float edge=1.-smoothstep(.012,.057,abs(y-.583));
      float floorline=.7+.3*smoothstep(.0,.157,y);
      vec3 brick=texture2D(masonry,uv*vec2(.47,.91)).rgb*vec3(.97,.83,.68)+vec3(.024,.018,.013);
      vec3 silver=vec3(.652,.684,.65);
      if(wall.w==1.){
        brick=vec3(.785,.812,.838)*(.95+.05*cos(uv.x*.12));
        strip=1.-smoothstep(.14,.17,abs(y-.36));
      }
      if(wall.w==2.)strip=step(.88,fract(cell.x*.19))*step(.28,p.y)*.94;
      if(wall.w==3.)strip=max(strip,.8*step(.63,y));
      float face=.88+.19*n.x;
      float shadow=1.-.32*(1.-smoothstep(0.,.115,abs(fract(y+.414)-.096)));
      float soffit=1.-smoothstep(.018,.048,abs(y-.183));
      float paneEdge=.7+.3*smoothstep(.015,.12,min(x,1.-x));
      float reflection=.05+.2*pow(1.-abs(dot(d,n)),2.);
      vec3 glassCol=mix(vec3(.029,.059,.073),farCity,reflection)*(.8+.26*r);
      glassCol+=vec3(.03,.036,.045)*step(.59,r)*step(.16,x);
      glassCol=mix(glassCol,vec3(.42,.465,.456),rail*.8);
      vec3 facade=mix(brick*floorline,mix(silver,glassCol*paneEdge,.96),strip);
      facade=mix(facade,brick*1.04,pier);
      facade*=shadow*(1.-soffit*.19);
      facade=mix(facade,silver,edge*.89+band*.57);
      if(n.y>.5){
        float slab=line(p.x*.45,.006,max(.002,fwidth(p.x)*.31))+line(p.z*.45,.006,max(.002,fwidth(p.z)*.31));
        facade=vec3(.414,.437,.443)*(1.-slab*.23+.087*noiseCell(floor(p.xz*.45)));
      }
      color=outside(facade*face*1.24,smoothstep(1.,218.,best)*.63);
      if(n.y<.5)color+=windows*strip*(1.-rail)*(1.-pier)*step(.57,r)*mix(vec3(.216,.367,.38),vec3(.702,.421,.173),r);
    }
    if(pane.y<ground+14.||d.y<0.){
      for(int j=0;j<2;j++){
        float reach=(j==0?19.:8.85)/d.z;
        vec2 point=pane.xy+d.xy*reach;
        vec3 info=treeInfo(point.x,place.w+float(j)*6.117);
        vec2 tree=vec2(info.x,point.y-ground)/info.y+vec2(.5,.207);
        float sway=sin(clock*1.1+info.z*12.2)*.004*sin(clock*.64+tree.x*8.);
        tree.x+=sway*smoothstep(.35,.72,tree.y);
        if(info.z>.5)tree.x=1.-tree.x;
        vec4 leaf=texture2D(foliage,tree);
        float mask=smoothstep(.1,.87,leaf.a)*step(reach,best)*step(.21,info.z)*step(.204,tree.y)*step(tree.y,.812);
        float light=.83+.38*info.z+.28*smoothstep(.21,.78,tree.y);
        color=mix(color,outside(leaf.rgb*light+vec3(.008,.012,.007),.023),mask);
      }
    }
    float rim=1.-smoothstep(.005,.068,min(min(border.x,1.-border.x),min(border.y,1.-border.y)));
    vec2 light=abs(fract(vec2(d.x,d.y)/d.z*vec2(1.2,1.98)+vec2(.1,.43))-.5);
    float strip=(1.-smoothstep(.026,.058,light.y))*(1.-smoothstep(.17,.29,light.x));
    float gloss=.028+.22*pow(1.-d.z,3.);
    color=mix(color*vec3(.931,1.,1.038),vec3(.57,.625,.628),gloss);
    color+=vec3(.127,.134,.13)*strip*smoothstep(.1,.43,d.y)*(.32+.68*night);
    color=max(vec3(.0),color*(1.-.14*rim)+climate.y*bead*vec3(.297,.335,.364)*(.79-.28*night));
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
export function campusWindows(){
  const block=Array.from({length:capacity},()=>new T.Vector4())
  const style=block.map(()=>new T.Vector4())
  const walls=new T.Vector4(),place=new T.Vector4(),climate=new T.Vector4(),clock={value:0}
  const material=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,
    uniforms:{clock,place:{value:place},climate:{value:climate},block:{value:block},style:{value:style},
      ridge:{value:maps.ridge},masonry:{value:maps.brick},water:{value:maps.rainbeads??maps.runoff},
      clouds:{value:maps.cirrus},foliage:{value:maps.courttree},stoneMap:{value:maps.stone},greens:{value:maps.lawn}}
  })
  function anchor(h){
    const list=windowBlocks(h)
    walls.set(h.plan.left,h.plan.right,h.plan.end,h.plan.c*.37+h.plan.s*.245)
    place.set(h.base,.5+.213*h.plan.yaw+.02*(h.id%4),list.length,h.id*3.51)
    for(let i=0;i<list.length;i++){
      block[i].copy(list[i].bounds)
      style[i].copy(list[i].style)
    }
  }
  function update({from,to,mix,dusk,night},time){
    const rain=(from==='rain'?1-mix:0)+(to==='rain'?mix:0)
    const cover=(from==='clear'?0:1-mix)+(to==='clear'?0:mix)
    climate.set(cover,rain,dusk,night)
    clock.value=time
  }
  return {material,walls,climate,anchor,update}
}
