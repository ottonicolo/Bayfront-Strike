import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {campusKit,ink,gunmetal,bone,mint} from './campus-kit.js'
import {campusBuildings} from './campus-buildings.js'
import {campusGround} from './campus-ground.js'
import {campusGrove} from './campus-grove.js'
import {campusCulling} from './campus-culling.js'
import {royaleRules} from './royale.js'

function caseBody(){
  const parts=[]
  function part(x,y,z,w,h,d,rgb){
    const geo=new T.BoxGeometry(w,h,d).translate(x,y,z)
    const colors=new Float32Array(geo.attributes.position.count*3),c=new T.Color(rgb)
    for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    parts.push(geo)
  }
  part(0,.185,0,.742,.29,.486,ink)
  part(0,.207,0,.767,.21,.503,0x158681)
  part(0,.323,0,.769,.046,.51,mint)
  part(0,.396,0,.753,.107,.492,bone)
  for(const side of [-1,1]){
    part(side*.286,.254,0,.084,.459,.548,gunmetal)
    part(side*.286,.316,0,.049,.139,.573,0x80979e)
    part(0,.464,side*.005,.205,.026,.07,ink)
    part(0,.188,side*.259,.266,.152,.024,bone)
    part(0,.188,side*.274,.147,.046,.012,0x04726a)
    part(0,.188,side*.274,.047,.128,.013,0x04726a)
    part(side*.395,.236,0,.033,.102,.222,gunmetal)
  }
  part(0,.465,0,.064,.025,.207,ink)
  return mergeGeometries(parts)
}

function supplies(group){
  const capacity=royaleRules.supplies+royaleRules.players
  const props=new T.InstancedMesh(caseBody(),new T.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.143}),capacity)
  const clock={value:0}
  const badges=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 symbol;
      varying float power;
      uniform float clock;
      void main(){
        symbol=position.xy*2.;
        vec4 base=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float pulse=sin(clock*3.+instanceMatrix[3].x*.13);
        power=(1.-smoothstep(38.,86.,-base.z))*(.89+.11*pulse);
        base.y+=1.01+.063*pulse;
        base.xy+=position.xy*(.46+clamp(-base.z*.008,.02,.66));
        gl_Position=projectionMatrix*base;
      }`,
    fragmentShader:`
      varying vec2 symbol;
      varying float power;
      void main(){
        vec2 uv=abs(symbol);
        float t=uv.x+uv.y;
        float px=max(.01,fwidth(t));
        float disc=1.-smoothstep(.91-px,.91+px,t);
        float rim=smoothstep(.8-px,.8+px,t);
        float plus=1.-smoothstep(.11-px*.5,.11+px*.5,min(uv.x,uv.y));
        plus*=1.-smoothstep(.43-px*.5,.43+px*.5,max(uv.x,uv.y));
        vec3 col=mix(vec3(.004,.067,.066),vec3(.14,1.,.73),max(rim,plus));
        gl_FragColor=vec4(col,power*disc);
        #include <colorspace_fragment>
      }`
  }),capacity)
  props.name='Supplies · packs'
  props.receiveShadow=true
  badges.name='Supplies · beacons'
  const items=[props,badges]
  for(const batch of items){
    batch.frustumCulled=false
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.add(batch)
  }
  const world=new T.Matrix4(),s=new T.Sphere(new T.Vector3(),1.18)
  return (game,p,clip,hidden)=>{
    clock.value=game.time
    let count=0
    for(const box of game.loot){
      s.center.set(box.x,box.y+.56,box.z)
      if(s.center.distanceToSquared(p)>119*119||!clip.intersectsSphere(s)||hidden?.(s.center.x,s.center.y,s.center.z,s.radius))continue
      world.makeRotationY((box.x+box.z)*.51)
      world.setPosition(box.x,box.y+.011,box.z)
      props.setMatrixAt(count,world);badges.setMatrixAt(count,world)
      count++
    }
    for(const batch of items){
      batch.count=count
      batch.visible=count>0
      if(!count)continue
      batch.instanceMatrix.clearUpdateRanges()
      batch.instanceMatrix.addUpdateRange(0,count*16)
      batch.instanceMatrix.needsUpdate=true
    }
  }
}

function storm(group){
  const time={value:0},radius={value:1}
  const wall=new T.Mesh(new T.CylinderGeometry(1,1,82,384,1,true),new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,uniforms:{time,radius},
    vertexShader:`
      varying vec2 plane;
      varying float reach;
      uniform float radius;
      void main(){
        plane=vec2(uv.x*max(3.,floor(3.14159265*radius)),uv.y*82.);
        vec4 v=modelViewMatrix*vec4(position,1.);
        reach=length(v.xyz);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      varying vec2 plane;
      varying float reach;
      uniform float time;
      void main(){
        float y=plane.y;
        vec2 st=vec2(plane.x,y*.43);
        vec2 a=abs(fract(st)-.5);
        vec2 b=abs(fract(st+.5)-.5);
        vec2 q=dot(a,a)<dot(b,b)?a:b;
        float h=max(.866*q.x+.5*q.y,q.y);
        float line=smoothstep(.271,.296,h)*(1.-smoothstep(26.,89.,reach));
        float wave=.5+.5*sin(.96*y-2.*time+.62*sin(plane.x*.64));
        float rim=exp(-max(0.,y-.35)*4.76);
        float band=1.-smoothstep(.018,.08,abs(y-1.46));
        float haze=.12+.18*wave+line*.42+rim*.81+band*.47;
        float alpha=min(.91,haze)*(1.-smoothstep(4.,80.,y))*(1.-smoothstep(157.,452.,reach));
        if(alpha<.012)discard;
        gl_FragColor=vec4(mix(vec3(.014,.48,.72),vec3(.15,1.,.85),clamp(.27+line+.47*rim+.67*band,0.,1.)),alpha);
        #include <colorspace_fragment>
      }`
  }))
  wall.name='Safe zone'
  wall.renderOrder=6
  group.add(wall)
  return game=>{
    const z=game.zone,r=z.radius
    wall.visible=r>.006&&r<Math.hypot(216+Math.abs(z.x),216+Math.abs(z.z))+.5
    wall.position.set(z.x,40.95,z.z)
    wall.scale.set(r,1,r)
    time.value=game.time;radius.value=r
  }
}

export function campusField(layout,compact,cube,basic){
  const group=new T.Group(),kit=campusKit(layout,cube,basic)
  group.name='Bay Campus'
  campusGround(kit,group,layout)
  campusBuildings(kit,group,layout)
  const cull=campusCulling(group,compact)
  const grove=campusGrove(group,layout,compact)
  const stock=supplies(group),ring=storm(group)
  return {group,angle:0,scale:1,hidden:grove.hidden,update(game,camera,frustum){
    cull(frustum)
    grove(game.time,camera.position,camera,frustum)
    stock(game,camera.position,frustum,grove.hidden)
    ring(game)
  }}
}
