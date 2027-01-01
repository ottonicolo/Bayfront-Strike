import * as T from 'three'
import {Batch,location3} from './fabric.js'
import {noiseGLSL} from './surface.js'
import {maps} from './maps.js'
export const meadow=11.638
const floor=11.31
const limits=[-25.32,12.78,40.93,101.16]

function perimeter(inset,north=0){
  const [x1,x2,z1,z2]=limits
  const r=Math.max(.33,1.93-inset)
  const pts=[]
  const corners=[[x2-inset-r,z1+inset+r+north],[x2-inset-r,z2-inset-r],[x1+inset+r,z2-inset-r],[x1+inset+r,z1+inset+r+north]]
  for(let i=0;i<4;i++){
    for(let j=0;j<=12;j++){
      const [x,z]=corners[i]
      const a=(i-1+j/12)*Math.PI/2
      pts.push([x+Math.cos(a)*r,z+Math.sin(a)*r])
    }
  }
  return pts
}

function slab(batch,in1,h1,in2,h2,color,outer=0,inner=0){
  const a=perimeter(in1,outer),b=perimeter(in2,inner)
  for(let i=0;i<a.length;i++){
    const next=(i+1)%a.length
    const p=location3(a[i][0],h1,a[i][1]),q=location3(a[next][0],h1,a[next][1])
    const u=location3(b[next][0],h2,b[next][1]),v=location3(b[i][0],h2,b[i][1])
    const len=p.distanceTo(q)
    const corner=i%13<12
    const segments=corner?1:Math.ceil(len/1.14)
    const joint=corner?0:Math.min(.08,.0046*segments/len)
    const height=Math.max(.001,p.distanceTo(v)/.64)
    for(let j=0;j<segments;j++){
      const xx=corner?i*.75:Math.sin(j*6.479+i)*11
      const yy=.71*h1+3.607*Math.cos(j*1.43)
      const span=len/segments/.64
      const cut=(left,right,tone)=>{
        const t=(j+left)/segments,w=(j+right)/segments
        const k=p.clone().lerp(q,t),l=v.clone().lerp(u,t),m=v.clone().lerp(u,w),n=p.clone().lerp(q,w)
        const u1=xx+left*span,u2=xx+right*span
        if(inner>outer){
          const projected=[]
          for(const pt of [k,l,m,n])projected.push(pt.x/.776,pt.z/.776)
          batch.face(k,l,m,n,tone,projected)
        }else batch.face(k,l,m,n,tone,[u1,yy,u1,yy+height,u2,yy+height,u2,yy])
      }
      const dye=new T.Color(color).multiplyScalar(.991+.044*Math.sin(2.447*j+1.633*(corner?Math.floor(i/13):i)))
      cut(joint,1,dye.getHex())
      if(joint)cut(0,joint,0x9c9b93)
    }
  }
}

function lawnMaterial(){
  const m=new T.MeshStandardMaterial({map:maps.zoysia||maps.lawn,color:0xfff8dc,roughness:1})
  m.name='University Square · grass'
  m.customProgramCacheKey=()=> 'lawn-weave'
  m.onBeforeCompile=s=>{
    s.uniforms.grassShadow={value:maps.lawn}
    s.fragmentShader='uniform sampler2D grassShadow;\n'+noiseGLSL+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=vMapUv;
      vec3 tuft=texture2D(grassShadow,mat2(.792,.61,-.61,.792)*p*.821).rgb;
      vec3 raw=diffuseColor.rgb;
      float coat=valueNoise(p*.963)*.221+valueNoise(p*.213)*.327+valueNoise(p*.061)*.236;
      float dry=valueNoise(p*.532+74.6);
      float bladeView=1.-smoothstep(.002,.013,length(fwidth(p)));
      float blades=(valueNoise(p*161.)-.5)*.32*bladeView;
      vec3 shoot=texture2D(map,mat2(.913,-.407,.407,.913)*p*4.91).rgb;
      float thatch=clamp((shoot.g-.185)*1.84,-.22,.356)*bladeView;
      vec3 mixGrass=mix(raw*vec3(.984,.804,.701),tuft*vec3(.81,.664,.881),.085+.32*dry);
      vec3 lived=vec3(.019,.012,.003)*max(.0,dry-.32);
      diffuseColor.rgb=(mixGrass+lived)*(.544+coat+blades+thatch+.36*(valueNoise(p*8.73)-.5)+.45*(valueNoise(p*22.61)-.5));
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      float thickness=thatch+blades;
      vec2 crown=vec2(dFdx(thickness),dFdy(thickness));
      normal=normalize(normal-vec3(clamp(crown*.63,vec2(-.3),vec2(.3)),0.));
    `)
  }
  return m
}

function tufted(scene,touch){
  let seed=177177
  const rand=()=>{seed=(48271*seed)%2147483647;return seed/2147483647}
  const geo=new T.BufferGeometry()
  const pos=[],norm=[],color=[],root=[]
  const count=touch?1180:3860
  for(let j=0;j<count;j++){
    const x=rand()*5.14,z=rand()*6.19
    const a=rand()*Math.PI*2
    const w=.0019+rand()*.0027,h=.012+rand()*.022
    const u=Math.cos(a)*w,v=Math.sin(a)*w
    const hue=.69+rand()*.774
    pos.push(x-u,-.003,z-v,x+u,-.003,z+v,x+(rand()-.31)*.036,h,z+(rand()-.52)*.038)
    root.push(x,z,x,z,x,z)
    for(let k=0;k<3;k++)norm.push(Math.cos(a)*.33,.93,Math.sin(a)*.33)
    color.push(.057,.115,.016,.112,.158,.039,.208*hue,.285*hue,.083*hue)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('bladeRoot',new T.Float32BufferAttribute(root,2))
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  mat.name='Clipped lawn · blades'
  mat.onBeforeCompile=s=>{
    s.vertexShader='attribute vec2 bladeRoot;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 origin=vec3(bladeRoot.x,-.004,bladeRoot.y);
      vec3 wp=(modelMatrix*vec4(origin,1.)).xyz;
      float blend=1.-smoothstep(7.5,19.,distance(cameraPosition,wp));
      transformed=mix(origin,transformed,blend);
    `)
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      normal=normalize(mat3(viewMatrix)*vec3(.05,1.,.04)+.12*normal);
    `)
  }
  const group=new T.Group()
  group.rotation.y=-.27053
  group.name='University Square · turf'
  for(let x=0;x<7;x++)for(let z=0;z<9;z++){
    const margin=(x===0||x===6)&&(z===8||z===0)?.293:0
    const mesh=new T.Mesh(geo,mat)
    mesh.name='University Square · grass blades'
    mesh.position.set(-24.26+x*5.14+(x===0?margin:0),meadow,44.532+z*6.179+(z===0?margin:0))
    mesh.scale.set(1-margin/5.14,1,1-margin/6.19)
    mesh.userData.radius=19.5
    mesh.receiveShadow=true
    group.add(mesh)
  }
  scene.add(group)
}
export function paving(scene,solid,touch){
  const curb=new Batch()
  const stone=new T.MeshStandardMaterial({map:maps.stone,vertexColors:true,roughness:.79,bumpMap:maps.stone,bumpScale:.003})
  stone.name='Flamed granite'
  stone.onBeforeCompile=s=>{
    s.fragmentShader=noiseGLSL+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 granite=texture2D(map,vMapUv).rgb;
      float sparkle=texture2D(map,mat2(.711,-.703,.703,.711)*vMapUv*1.413).r;
      vec3 cool=mix(granite,vec3(dot(granite,vec3(.3,.51,.19))),.479)*vec3(.943,1.048,1.178);
      diffuseColor.rgb*=cool*(.905+.34*sparkle+.11*(valueNoise(vMapUv*141.5)-.5));
    `).replace('#include <opaque_fragment>',`
      float vertical=1.-abs(dot(normal,mat3(viewMatrix)*vec3(0.,1.,0.)));
      outgoingLight+=diffuseColor.rgb*vec3(.193,.207,.234)*vertical;
      #include <opaque_fragment>
    `)
  }
  const ring=[
    [.043,floor-.035,0xdddfe2],[.043,floor+.102,0xf7fbff],[0,floor+.111,0xd5d4d3],
    [0,floor+.155,0xf6f9ff],[.012,floor+.166,0xfcfcf9],[.39,floor+.166,0xeaf2f9],
    [.39,floor+.266,0xf4f7fe],[.354,floor+.278,0xd6d5d8],[.354,floor+.319,0xf2f9fe],
    [.37,meadow,0xffffff],[.795,meadow,0xf1f7ff]
  ]
  for(let i=1;i<ring.length;i++){
    const [x,y,c]=ring[i],[a,b]=ring[i-1]
    slab(curb,a,b,x,y,c)
  }
  slab(curb,.795,meadow,.915,meadow,0xe0e1df,0,2.61)
  const stairs=curb.flush(solid,stone,'University Square · two granite steps')
  stairs.material.side=T.DoubleSide
  const outline=perimeter(.915,2.61)
  const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))
  const g=new T.ShapeGeometry(shape)
  g.rotateX(-Math.PI/2)
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*1.356,uv.getY(i)*1.356)
  const lawn=new T.Mesh(g,lawnMaterial())
  lawn.position.y=meadow;lawn.rotation.y=-.27053
  lawn.name='University Square · lawn'
  lawn.receiveShadow=true
  solid.add(lawn)
  tufted(scene,touch)
}
