export const microfacet=`
float patinaDepth=0.;
float patinaGloss=.88;
float weatherAt(vec2 v,float h,sampler2D damp){
  float run=texture2D(damp,v*vec2(.285,.198)+vec2(.07,.41)).r-.273;
  float swing=texture2D(damp,v*vec2(.917,.265)).g-.267;
  float drain=clamp(.72*run+.46*swing,-.24,.29);
  float foot=1.-smoothstep(.0,.83,abs(h-11.429));
  return 1.+drain*(.726+.48*foot)-.15*foot;
}
vec3 claySurface(vec2 uv,float height,sampler2D baked,sampler2D grit,sampler2D filler,sampler2D damp){
  vec2 grid=uv*vec2(4.,12.);
  vec2 du=dFdx(uv),dv=dFdy(uv);
  vec2 w=(abs(du)+abs(dv))*.9;
  float footprint=max(w.x,w.y);
  float near=1.-smoothstep(.003,.023,footprint);
  grid.x+=.5*mod(floor(grid.y)+1.,2.);
  vec2 id=floor(grid);
  float seed=hash2(id);
  float tone=seed-.5;
  vec2 jump=floor(vec2(hash2(id+vec2(2.,17.)),hash2(id+vec2(73.,9.)))*vec2(4.,6.))/vec2(4.,6.);
  vec3 color=textureGrad(baked,uv+jump,du,dv).rgb;
  vec2 span=vec2(.225,.075)*(.5-abs(fract(grid)-.5));
  float grain=texture2D(grit,uv*4.977).r;
  float tooth=texture2D(grit,uv*vec2(14.12,17.71)).g;
  vec2 mould=max(vec2(.0085)-span,vec2(0.));
  float crack=min(min(span.x,span.y),.0085-length(mould))+.00128*(grain-.36)+.00052*(tooth-.3);
  float top=step(span.y,span.x);
  float lip=mix(sign(.5-fract(grid.x))*.38,sign(fract(grid.y)-.5),top);
  float blur=max(.00016,.46*footprint);
  float edge=smoothstep(.0018-blur,.0046+blur,crack);
  float joint=(1.-edge)*near;
  float rim=smoothstep(.0019-blur,.0034+blur,crack)-smoothstep(.0036-blur,.0062+blur,crack);
  float salt=texture2D(filler,uv*.137).g;
  float chip=clamp(grain*1.86+tooth*.62-.663,-.439,.527);
  float soot=weatherAt(uv*.9,height,damp);
  float variation=1.-smoothstep(.021,.079,footprint);
  color*=vec3(.883,.88,.872)+salt*.36+chip*(.268*near+.084)+tone*vec3(.46,.55,.578)*variation;
  float sand=clamp(.836+grain*.38+tooth*.154,.79,1.29);
  color=mix(color,vec3(.201,.171,.143)*sand,joint*.58);
  float bevel=(1.-smoothstep(.003,.009+blur,crack))*edge;
  float glaze=(.51+tone)*near*clamp(.63+tooth,0.,1.);
  color*=1.+near*(.26*lip*bevel-.108*rim)-.066*glaze;
  color+=glaze*vec3(.012,.005,.002);
  patinaDepth=near*(.0038*edge+.0005*chip+.00035*color.r+.00023*tone*edge+.00023*bevel);
  patinaGloss=mix(.897,.671,edge)+.083*salt-.169*chip-.073*glaze;
  return color*soot*(1.-.214*joint-.137*rim*near);
}
vec3 reliefNormal(vec3 pos,vec3 n,float height){
  vec3 dx=dFdx(pos),dy=dFdy(pos);
  vec3 across=cross(dy,n),along=cross(n,dx);
  float area=dot(dx,across);
  vec3 slope=(dFdx(height)*across+dFdy(height)*along)*sign(area)/max(1.e-11,abs(area));
  slope*=inversesqrt(1.+1.52*dot(slope,slope));
  return normalize(n-slope);
}
`
export const chiselled=`
  #include <normal_fragment_maps>
  normal=reliefNormal(-vViewPosition,normal,patinaDepth);
`
export const aged=`
  #include <roughnessmap_fragment>
  roughnessFactor=clamp(patinaGloss,.516,.982);
`
