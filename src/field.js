import * as T from 'three'

const vertical=new T.Vector3(0,1,0)

export function placement(layout){
  const group=new T.Group()
  const [x,y,z,angle,local]=layout.origin
  const scale=layout.scale??1
  group.position.set(x,y,z)
  if(local)group.position.applyAxisAngle(vertical,angle)
  group.rotation.y=angle
  group.scale.setScalar(scale)
  group.name='PolyU · '+layout.id
  group.updateMatrixWorld()
  return {group,angle,scale,layout}
}

function pad(layout,letter,x,z){
  const material=new T.ShaderMaterial({
    uniforms:{letter:{value:letter==='A'?0:1},linked:{value:0},clock:{value:0}},
    transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`
      varying vec2 plane;
      void main(){
        plane=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 plane;
      uniform float linked;
      uniform float clock;
      uniform float letter;
      float stroke(float d,float w,float px){
        return (1.-smoothstep(w,w+px,abs(d)))*min(1.,w*2./px);
      }
      float bar(vec2 p,vec2 a,vec2 b){
        vec2 delta=b-a;
        return length(p-a-delta*clamp(dot(p-a,delta)/dot(delta,delta),0.,1.));
      }
      float glyph(vec2 p,float px){
        float d;
        if(letter<.5){
          p.x=abs(p.x);
          d=min(bar(p,vec2(0.,.408),vec2(.263,-.391)),bar(p,vec2(0.,-.131),vec2(.177,-.131)));
        }else{
          p.x+=.051;
          d=min(bar(p,vec2(-.175,-.398),vec2(-.175,.398)),bar(p,vec2(-.175,0.),vec2(.092,0.)));
          p.y=abs(p.y);
          d=min(d,bar(p,vec2(-.175,.398),vec2(.092,.398)));
          if(p.x>.092)d=min(d,abs(length(p-vec2(.092,.199))-.199));
        }
        return stroke(d,.059,px);
      }
      void main(){
        float r=length(plane),a=atan(plane.y,plane.x+.000001);
        float px=max(.003,fwidth(r));
        float plate=stroke(r-2.49,.147,px)+stroke(r-.77,.065,px);
        float line=stroke(r-2.567,.027,px)+stroke(r-2.335,.013,px);
        float tick=smoothstep(.94,.987,cos(a*64.));
        float sector=smoothstep(.71,.78,cos(a*8.));
        float marker=stroke(r-2.442,.061,px)*max(sector,tick);
        float wheel=smoothstep(-.4,-.36,cos(4.*a-clock));
        float track=stroke(r-2.16,.054,px)*wheel;
        float inner=stroke(r-.761,.029,px);
        float light=clamp(line+marker+track+inner+glyph(plane,px),0.,1.);
        float halo=.19*exp(-abs(r-2.39)*4.)+.13*exp(-abs(r-.76)*3.);
        float alpha=clamp(.86*plate+.89*light+halo,0.,.986);
        vec3 color=mix(vec3(1.,.686,.256),vec3(1.,.176,.041),linked);
        vec3 ink=mix(vec3(.019,.031,.047),color,clamp(light+halo*.56,0.,1.));
        if(alpha<.016)discard;
        gl_FragColor=vec4(ink,alpha);
        #include <colorspace_fragment>
      }`
  })
  const ground=layout.elevation(x,z)
  const geometry=new T.PlaneGeometry(5.96,5.96,24,24)
  const pos=geometry.attributes.position
  for(let i=0;i<pos.count;i++){
    const floor=layout.elevation(x+pos.getX(i),z-pos.getY(i))
    pos.setZ(i,Math.abs(ground-floor)<.42?floor-ground:0)
  }
  const rig=new T.Mesh(geometry,material)
  rig.name='Uplink '+letter
  rig.rotation.x=-Math.PI/2
  rig.position.set(x,ground+.05,z)
  rig.renderOrder=3
  return rig
}

export function field(layout){
  const stage=placement(layout)
  const pads=layout.goals.map(([x,z],i)=>pad(layout,'AB'[i],x,z))
  stage.group.add(...pads)
  stage.update=game=>{
    for(let i=0;i<pads.length;i++){
      const pad=pads[i],active=game.linked===i
      pad.visible=game.linked<0||active
      if(!pad.visible)continue
      const {linked,clock}=pad.material.uniforms
      linked.value=active?1:0
      clock.value=game.time*(active?3.62:.96)
    }
  }
  return stage
}
