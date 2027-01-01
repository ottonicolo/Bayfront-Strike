import {maps} from './maps.js'

export const napUniforms={
  napMap:{get value(){return maps.fur||null}},
  napReady:{get value(){return !!maps.fur}}
}

export const napShader=`
uniform sampler2D napMap;
uniform bool napReady;
float coatGrain(vec2 path,float detail){
  vec2 dx=dFdx(path),dy=dFdy(path);
  if(detail<.001)return 0.;
  if(napReady){
    float tuft=textureGrad(napMap,path,dx,dy).r;
    vec2 scale=vec2(.421,.534);
    float lock=textureGrad(napMap,path*scale+vec2(.131,.764),dx*scale,dy*scale).r;
    return clamp((tuft-.545)*4.3+(lock-.545)*2.4,-1.,1.)*detail;
  }
  float thread=path.x*261.+path.y*13.+2.9*sin(21.*path.x+6.*path.y);
  return .56*sin(thread)*detail;
}
`
