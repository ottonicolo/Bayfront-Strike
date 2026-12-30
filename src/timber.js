import * as T from 'three'
import {payload} from './payload.js'
import {maps} from './maps.js'

export async function timber(){
  const response=await fetch('timber.bin')
  if(!response.ok)throw Error('Missing timber')
  const bytes=await payload(response)
  const [count,size]=new Uint32Array(bytes,0,2)
  if(8+count*44+size*4!==bytes.byteLength)throw Error('Invalid timber data')
  const attributes=new Float32Array(bytes,8,count*11)
  const g=new T.BufferGeometry()
  for(const [key,n,index] of [['position',3,0],['normal',3,3],['uv',2,6],['color',3,8]]){
    const data=new Float32Array(count*n)
    for(let i=0;i<count;i++)for(let k=0;k<n;k++)data[i*n+k]=attributes[11*i+index+k]
    g.setAttribute(key,new T.BufferAttribute(data,n))
  }
  g.setIndex(new T.BufferAttribute(new Uint32Array(bytes,8+count*44,size),1))
  const m=new T.MeshStandardMaterial({map:maps.bark,bumpMap:maps.bark,vertexColors:true,roughness:.94})
  m.name='Rough bark'
  m.customProgramCacheKey=()=> 'bark-layers'
  m.onBeforeCompile=s=>{
    const attributes='varying vec3 woody; varying vec3 stem;\n'
    s.vertexShader=attributes+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      woody=position;
      stem=normal;
    `)
    s.fragmentShader=attributes+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 weights=pow(abs(normalize(stem)),vec3(4.));
      weights/=max(.001,dot(weights,vec3(1.)));
      vec3 key=woody*vec3(.86,.691,.86);
      key.xz+=.045*sin(key.y*2.77+key.zx*1.81);
      vec3 bark=texture2D(map,key.zy).rgb*weights.x+texture2D(map,key.xz).rgb*weights.y+texture2D(map,key.xy).rgb*weights.z;
      vec3 splits=texture2D(map,(key.xy+key.zy*vec2(.78,0.))*vec2(3.3,1.97)).rgb;
      float relief=clamp((bark.g-.127)*5.3+(splits.r-.135)*1.63,-.57,.96);
      diffuseColor.rgb*=bark*vec3(.976,.984,.962)*(.931+.58*relief);
    `).replace('#include <normal_fragment_maps>',`
      vec2 d=vec2(dFdx(relief),dFdy(relief));
      vec2 area=vec2(length(dFdx(woody)),length(dFdy(woody)));
      normal=perturbNormalArb(-vViewPosition,normal,clamp(d*.006/max(area,vec2(.0007)),vec2(-.61),vec2(.61)),faceDirection);
    `)
  }
  const mesh=new T.Mesh(g,m)
  mesh.receiveShadow=mesh.castShadow=true
  mesh.name='Veteran trees · trunks and limbs'
  return mesh
}
