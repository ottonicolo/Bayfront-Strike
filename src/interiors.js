export const furniture=new Float32Array([
  0,.239,0, .246,.012,.091,
  -.173,.116,0, .059,.111,.079,
  .221,.117,0, .005,.113,.077,
  0,.293,.016, .017,.046,.009,
  0,.37,.026, .082,.063,.008,
  .062,.156,-.141, .077,.016,.058,
  .062,.253,-.19, .075,.079,.013,
  .062,.069,-.141, .01,.069,.009,
  .664,.319,.915, .278,.311,.075
])

export const interiors=`
float sash(float x,float radius){
  float aa=clamp(fwidth(x)*.59,.00015,.5);
  return smoothstep(radius-aa,radius+aa,.5-abs(fract(x)-.5));
}
vec2 solidBox(vec3 o,vec3 invD,vec3 center,vec3 halfSize){
  vec3 a=(center-o)*invD;
  vec3 b=halfSize*abs(invD);
  vec3 low=a-b,high=a+b;
  float t=max(max(low.x,low.y),low.z);
  float farT=min(min(high.x,high.y),high.z);
  if(t<=.0||t>=farT)return vec2(2e4,0.);
  float light=low.y>max(low.x,low.z)?1.:low.z>low.x?.627:.361;
  return vec2(t,light);
}
uniform vec3 furniture[18];
uniform int elements;
vec3 classroom(vec3 o,vec3 ray,float limit,vec3 paint,float seed,vec3 light){
  vec3 invD=(step(vec3(0.),ray)*2.-1.)/max(abs(ray),vec3(.0001));
  float offset=mix(.313,.676,seed);
  float depth=.261+.219*fract(17.37*seed);
  vec3 local=vec3(offset,0.,depth);
  vec3 tone=mix(vec3(.352,.225,.149),vec3(.49,.477,.38),fract(seed*11.73));
  float exposure=1.;
  int id=-1;
  int size=fract(seed*7.362)<.282?elements-1:elements;
  if(seed<.123)size=0;
  for(int i=0;i<size;i++){
    vec3 point=furniture[2*i]+(i==8?vec3(0.):local);
    vec2 result=solidBox(o,invD,point,furniture[2*i+1]);
    if(result.x<limit){
      id=i;
      exposure=result.y;
      limit=result.x;
    }
  }
  vec3 c=o+ray*limit;
  if(id==0){
    paint=tone*vec3(1.02,.946,.835);
  }else if(id==1){
    float bands=step(.927,fract(c.y*13.4));
    float pull=step(.91,fract(c.y*13.4+.23))*step(abs(c.x-offset+.173),.021);
    paint=vec3(.309,.28,.244)*(1.-.37*bands+.91*pull);
  }else if(id==2||id==7){
    paint=vec3(.184,.163,.157);
  }else if(id==3){
    paint=vec3(.072,.069,.068);
  }else if(id==4){
    vec2 inner=c.xy-vec2(offset,.37);
    float screen=step(abs(inner.x),.077)*step(abs(inner.y),.055);
    vec3 col=mix(vec3(.039,.052,.063),vec3(.191,.262,.289),step(.62,fract(seed*52.37)));
    paint=mix(vec3(.021,.018,.019),col,screen);
  }else if(id==5||id==6){
    float rim=max(abs(c.x-offset-.062)/.075,abs(c.y-.253)/.079);
    paint=mix(vec3(.084,.112,.124),vec3(.032,.029,.027),smoothstep(.8,.92,rim));
  }else if(id==8){
    float layer=c.y*8.05;
    float book=c.x*57.;
    vec2 code=floor(vec2(book,layer));
    float q=hash2(code+vec2(seed,3.));
    float seam=step(.903,fract(layer));
    float stack=step(fract(layer),.51+.31*fract(q*8.))*step(fract(book),.91);
    vec3 spine=mix(vec3(.15,.211,.261),vec3(.51,.277,.113),q);
    spine=mix(spine,vec3(.41,.392,.327),step(.72,q));
    spine*=1.+.72*step(abs(fract(layer)-.194),.037);
    vec3 books=mix(vec3(.065,.055,.046),spine,stack);
    paint=mix(mix(books,vec3(.193,.152,.137),smoothstep(2.,6.,limit)),tone,seam);
  }
  return paint*light*exposure;
}
vec3 offices(vec3 dir,vec2 p,vec3 key){
  vec2 room=floor(p),origin=fract(p);
  float width=roomScale.x,height=roomScale.y,seed=roomScale.z;
  float distanceToGlass=distance(key,cameraPosition);
  float warm=smoothstep(.32,.812,seed);
  float lit=step(.269,fract(seed*3.2));
  float areaH=max(2.955,height);
  float depth=4.577+1.236*fract(73.1*seed);
  float rise=clamp((areaH-height)*.64,.0,1.15);
  vec3 o=vec3(origin.x,(origin.y*height+rise)/areaH,0.);
  vec3 ray=dir/vec3(width,areaH,depth);
  vec2 slope=(step(vec2(0.),ray.xy)*2.-1.)/max(abs(ray.xy),vec2(.00001));
  vec2 side=(step(vec2(0.),ray.xy)-o.xy)*slope;
  float back=1./max(.00001,ray.z);
  float first=min(min(side.x,side.y),back);
  vec3 hit=o+first*ray;
  vec3 lampColor=mix(vec3(.781,.934,1.),vec3(1.,.816,.604),warm);
  vec3 light=vec3(.17,.209,.247)+lampColor*(.143+.393*lit);
  float fringe=abs(hit.y-.5);
  vec3 interior=vec3(.271,.246,.221);
  if(side.y<min(side.x,back)){
    vec2 even=vec2(ceil(width/.62),ceil(depth/.62));
    vec2 grid=hit.xz*even;
    vec2 cell=abs(fract(grid)-.5);
    float join=1.-sash(grid.x,.015)*sash(grid.y,.015);
    if(dir.y>0.){
      float tube=(1.-smoothstep(.354,.377,cell.x))*(1.-smoothstep(.145,.174,cell.y));
      float fixture=mod(floor(grid.x),3.)+mod(floor(grid.y),2.);
      float installed=1.-step(.5,fixture);
      float vent=step(.93,hash2(floor(grid)+room+7.3));
      float slats=vent*step(cell.y,.283)*step(cell.x,.31)*(.23+.34*step(.46,fract(grid.x*13.)));
      interior=vec3(.404,.399,.377)*(.96-.36*join-slats)+lampColor*tube*installed*(.42+1.24*lit);
    }else{
      vec2 center=hit.xz-vec2(.506,.392);
      float shade=exp(-15.*dot(center,center));
      interior=vec3(.175,.163,.14)*(.75-.14*join-.399*shade+.097*hash2(floor(grid)));
    }
  }else{
    vec2 at=side.x<back?hit.zy:hit.xy;
    float skirting=smoothstep(.033,.042,at.y);
    float jamb=step(abs(at.x-.205),.106)*step(at.y,.714);
    float panel=step(abs(at.x-.205),.092)*step(at.y,.693);
    float vision=step(abs(at.x-.259),.018)*step(abs(at.y-.455),.171);
    float base=step(abs(at.x-.593),.31)*step(at.y,.287);
    float slide=1.-sash(at.x*6.,.012);
    float board=step(abs(at.x-.637),.274)*step(abs(at.y-.586),.157);
    float photo=step(abs(at.x-.637),.267)*step(abs(at.y-.586),.146);
    interior=vec3(.423,.416,.384)*(.313+.687*skirting);
    if(side.x<back){
      interior*=1.-.28*base-.32*slide*base;
      interior=mix(interior,vec3(.087,.086,.079),board);
      interior=mix(interior,mix(vec3(.448,.48,.46),vec3(.073,.138,.142),step(.67,seed)),photo);
    }else{
      interior=mix(interior,vec3(.103,.09,.076),jamb);
      interior=mix(interior,vec3(.283,.185,.104),panel);
      interior=mix(interior,vec3(.045,.064,.071),vision);
    }
    interior*=clamp(1.-.52*fringe-.24*at.x+.182*at.y,.31,1.);
  }
  float objectFade=1.-smoothstep(55.,94.,distanceToGlass);
  if(objectFade>.0&&min(o.y,hit.y)<.65){
    vec3 nearRoom=classroom(o,ray,first,interior,seed,light);
    interior=mix(interior*light,nearRoom,objectFade);
  }else interior*=light;
  float wall=smoothstep(.016,.203,first);
  interior=mix(vec3(.043,.05,.057),interior,wall);
  float rail=origin.y+dir.y*.015/max(.087,dir.z);
  float blind=rail*height*23.;
  float louvre=sash(blind,.084);
  float control=1.-smoothstep(.25,.86,fwidth(blind));
  float cords=1.-sash(origin.x*4.,.007);
  float coverage=mix(.375,.94,fract(seed*37.629));
  float cover=step(.49,seed)*smoothstep(coverage,coverage+.006,rail);
  float sparkle=sin(6.283185*blind+.95)*.108*control;
  vec3 shade=mix(vec3(.116,.112,.104),vec3(.307,.306,.278),mix(.8,louvre,control))*(1.+sparkle-.32*cords);
  return mix(interior,shade,cover*(.64+.231*seed));
}
`
