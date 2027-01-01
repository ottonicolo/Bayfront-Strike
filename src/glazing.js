import {interiors,furniture} from './interiors.js'
import * as T from 'three'
import {environment} from './maps.js'
import {noiseGLSL} from './surface.js'

function describePanes(g){
  const {position:p,uv}=g.attributes
  if(p.count%4)throw Error('Incomplete window')
  const data=new Float32Array(3*p.count),perimeter=new Uint16Array(4*p.count)
  const a=new T.Vector3(),across=new T.Vector3(),high=new T.Vector3()
  for(let i=0;i<p.count;i+=4){
    a.fromBufferAttribute(p,i)
    const u=uv.getX(i),v=uv.getY(i)
    across.fromBufferAttribute(p,i+1).sub(a).divideScalar(Math.max(.0001,Math.abs(uv.getX(i+1)-u)))
    high.fromBufferAttribute(p,i+3).sub(a).divideScalar(Math.max(.0001,Math.abs(uv.getY(i+3)-v)))
    a.addScaledVector(across,.5-(u-Math.floor(u+.00001))).addScaledVector(high,.5-(v-Math.floor(v+.00001)))
    const pw=Math.min(65535,Math.round(across.length()*Math.abs(uv.getX(i+1)-u)*1000))
    const ph=Math.min(65535,Math.round(high.length()*Math.abs(uv.getY(i+3)-v)*1000))
    const width=T.MathUtils.clamp(across.length(),1.635,7.8)
    const height=T.MathUtils.clamp(high.length(),1.14,5.18)
    const key=Math.round(a.x*.5)*163+Math.round(a.z*.5)*273+Math.round(a.y*.5)*131
    const raw=Math.sin(key*.093)*3136.749
    for(let k=i;k<i+4;k++){
      const right=k===i+1||k===i+2,top=k>=i+2
      perimeter[k*4+(right?0:1)]=pw
      perimeter[k*4+(top?2:3)]=ph
      data[3*k]=width
      data[3*k+1]=height
      data[3*k+2]=raw-Math.floor(raw)
    }
  }
  g.setAttribute('roomMeasures',new T.BufferAttribute(data,3))
  g.setAttribute('rebate',new T.BufferAttribute(perimeter,4))
}
export function windows(maps,center,bounds){
  const glass=new T.MeshBasicMaterial({color:0xffffff,vertexColors:true})
  glass.name='Bronze insulated glass'
  glass.describePanes=describePanes
  const probe={value:null},weight={value:0}
  const cubeCenter={value:center.clone()},cubeSize={value:bounds.clone()}
  glass.customProgramCacheKey=()=> 'room-glazing'
  glass.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{furniture:{value:furniture},elements:{value:furniture.length/6},envCourt:probe,courtMix:weight,skyMap:{value:maps.sky},patina:{value:maps.glass},cubeCenter,cubeSize})
    s.vertexShader='attribute vec4 rebate;varying vec4 region;attribute vec3 roomMeasures;flat varying vec3 roomScale;varying vec3 windowPoint;varying vec3 glassNormal;varying vec2 panePoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      windowPoint=(modelMatrix*vec4(position,1.)).xyz;
      glassNormal=normalize(mat3(modelMatrix)*normal);
      panePoint=uv;
      region=rebate;
      roomScale=roomMeasures;
    `)
    s.fragmentShader=environment+noiseGLSL+`
    uniform sampler2D patina;
    uniform samplerCube envCourt;
    uniform float courtMix;
    uniform vec3 cubeCenter;
    uniform vec3 cubeSize;
    varying vec3 windowPoint;
    varying vec3 glassNormal;
    varying vec2 panePoint;
    flat varying vec3 roomScale;
    varying vec4 region;
    ${interiors}
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 n=normalize(glassNormal);
      vec3 v=normalize(cameraPosition-windowPoint);
      float angle=clamp(dot(n,v),.0,1.);
      vec2 flatUV=vec2(dot(windowPoint,vec3(n.z,0.,-n.x)),windowPoint.y);
      float marks=texture2D(patina,flatUV*1.165).g-.252;
      float drift=(hash2(floor(panePoint*vec2(3.,1.)))-.5)*.005;
      vec2 ripple=(sin(flatUV.yx*2.86)+sin(flatUV*3.1)*.51)*.00186;
      float near=1.-smoothstep(6.,19.,distance(cameraPosition,windowPoint));
      vec3 rippleNormal=normalize(n+vec3(n.z*(drift+ripple.x),ripple.y+marks*near*.014,-n.x*(drift+ripple.x)));
      vec3 dir=reflect(-v,rippleNormal);
      vec3 offset=cubeCenter-windowPoint;
      vec3 distances=(sign(dir)*cubeSize+offset)/(dir+vec3(.000001));
      float t=min(min(distances.x,distances.y),distances.z);
      float edge=smoothstep(0.,3.,t);
      vec3 ray=normalize(mix(dir,normalize(dir*max(.01,t)-offset),edge*.88));
      vec3 reflected=brushedReflection(envCourt,ray);
      vec3 sky=cloudLight(dir);
      reflected=mix(sky*mix(.06,.59,smoothstep(-.18,.47,dir.y)),reflected,courtMix);
      vec3 into=vec3(-dot(v,vec3(n.z,0.,-n.x)),-v.y,angle);
      vec3 inside=offices(into,panePoint,windowPoint);
      float reflectance=.386+.57*pow(1.-angle,3.62);
      vec3 tint=diffuseColor.rgb;
      vec3 clear=mix(inside*tint,reflected*tint,reflectance);
      diffuseColor.rgb=clear+vec3(.008,.011,.013)*(1.-angle*.38);
      diffuseColor.rgb+=near*(max(marks,0.)*.221+min(marks,0.)*.092);
      diffuseColor.rgb*=1.+.49*marks*near;
      vec2 bed=min(region.xz,region.yw);
      float corner=min(bed.x,bed.y);
      float aa=clamp(fwidth(corner)*.59,.33,64.);
      float resolved=1.-smoothstep(13.,44.,aa);
      float gasket=1.-smoothstep(9.-aa,12.+aa,corner);
      float spacer=1.-smoothstep(1.,3.+aa,abs(corner-16.));
      float shade=1.-smoothstep(6.,46.,corner);
      diffuseColor.rgb*=1.-.32*shade*resolved;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.027,.027),gasket*.92*resolved);
      diffuseColor.rgb+=vec3(.075,.082,.087)*spacer*resolved;
      float wick=exp2(-.017*region.z)*near;
      diffuseColor.rgb+=vec3(.18,.172,.15)*wick*max(.0,.14+marks);
    `)
  }
  return {glass,activate:(map,power=1)=>{probe.value=map;weight.value=power},center}
}
