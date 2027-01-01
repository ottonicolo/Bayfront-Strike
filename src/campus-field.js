import * as T from 'three'
import {medicalCase} from './medical-case.js'
import {placement} from './field.js'
import {royaleRules} from './royale.js'
import {building} from './places.js'
import {sameSpace,storey} from './storeys.js'

export function supplies(group){
  const capacity=royaleRules.supplies+royaleRules.players+64
  const props=medicalCase(capacity)
  const clock={value:0}
  const symbols=new T.BufferGeometry()
  const positions=[]
  for(const layer of [1,0])for(const [x,y] of [[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]])positions.push(x,y,layer)
  symbols.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  symbols.setIndex([0,1,2,0,2,3,4,5,6,4,6,7])
  const badges=new T.InstancedMesh(symbols,new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 symbol;
      varying float power;
      uniform float clock;
      void main(){
        symbol=position.xy*2.;
        if(position.z>.5){
          power=-1.;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position.x*1.38,.003,-position.y*1.16,1.);
          return;
        }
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
        if(power<0.){
          vec2 delta=max(uv*vec2(.69,.58)-vec2(.342,.218),vec2(0.));
          float d=length(delta);
          float shade=.42*(1.-smoothstep(.015,.122,d))+.22*(1.-smoothstep(.0,.277,d));
          gl_FragColor=vec4(.035,.039,.048,shade);
          return;
        }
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
  return (game,p,clip)=>{
    clock.value=game.time
    let count=0
    const a=game.view
    const room=a.inside&&building(game.arena,a.place)
    const floorIndex=room?storey(room,a.position):null
    for(const box of game.loot??[]){
      if(count===capacity)break
      if(!sameSpace(a,box)||room&&storey(room,box)!==floorIndex)continue
      const floor=box.y??game.arena.elevation(box.x,box.z)
      s.center.set(box.x,floor+.56,box.z)
      if(s.center.distanceToSquared(p)>119*119||!clip.intersectsSphere(s))continue
      world.makeRotationY((box.x+box.z)*.51)
      world.setPosition(box.x,floor+.017,box.z)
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

function storm(group,layout){
  const time={value:0}
  const segments=256,geometry=new T.CylinderGeometry(1,1,126,segments,1,true)
  const position=geometry.attributes.position
  const ground=new T.BufferAttribute(new Float32Array(position.count),1).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('ground',ground)
  const wall=new T.Mesh(geometry,new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,uniforms:{time},
    vertexShader:`
      varying vec2 plane;
      varying float reach;
      attribute float ground;
      void main(){
        plane=vec2(uv.x*6.2831853,uv.y*126.-ground);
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
        float bend=sin(plane.x*11.+time*.43)+.4*sin(plane.x*19.-time*.61);
        float wave=.5+.5*sin(y*1.24-time*1.6+.42*bend);
        float rim=exp(-abs(y-.19)*6.);
        float band=1.-smoothstep(.018,.082,abs(y-.83-.09*bend));
        float ray=pow(.5+.5*cos(plane.x*61.+.38*bend),12.);
        float haze=.048+.064*wave+.065*ray+rim*.65+band*.23;
        float alpha=haze*(1.-smoothstep(28.,124.,y))*(1.-smoothstep(157.,452.,reach));
        if(alpha<.012)discard;
        gl_FragColor=vec4(mix(vec3(.014,.48,.72),vec3(.15,1.,.85),clamp(.27+ray*.39+.47*rim+.67*band,0.,1.)),alpha);
        #include <colorspace_fragment>
      }`
  }))
  wall.name='Safe zone'
  wall.visible=false
  wall.renderOrder=6
  group.add(wall)
  let oldX,oldZ,oldR=-1
  return game=>{
    const {x,z,r}=game.zone
    wall.visible=!game.view.inside&&r>.006&&r<Math.hypot(layout.width+Math.abs(x),layout.depth+Math.abs(z))+.5
    if(!wall.visible)return
    if(Math.abs(r-oldR)>.14||Math.abs(x-oldX)>.14||Math.abs(z-oldZ)>.14){
      for(let i=0;i<=segments;i++){
        const y=layout.elevation(x+position.getX(i)*r,z+position.getZ(i)*r)
        ground.setX(i,y)
        ground.setX(i+segments+1,y)
      }
      ground.needsUpdate=true
      oldX=x;oldZ=z;oldR=r
    }
    wall.position.set(x,62.95,z)
    wall.scale.set(r,1,r)
    time.value=game.time
  }
}

export function campusField(layout){
  const stage=placement(layout)
  const stock=supplies(stage.group),ring=storm(stage.group,layout)
  stage.update=(game,eye,frustum)=>{
    stock(game,eye,frustum)
    ring(game)
  }
  return stage
}
