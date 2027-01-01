import * as T from 'three'

const step=12
const glow=0,flare=1,sigil=2,spark=3,stripe=4,ripple=5,ribbon=6,petal=7
const up=new T.Vector3(0,1,0)

function radiance(texture){
  return new T.ShaderMaterial({
    name:'Celestial radiance',transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,forceSinglePass:true,
    toneMapped:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{relay:{value:texture}},
    vertexShader:`
      attribute vec4 origin,axis,light;
      varying vec2 uvLocal,depthHint;
      varying vec4 code;
      varying vec3 eye;
      void main(){
        vec2 q=position.xy;
        vec3 a=(modelViewMatrix*vec4(origin.xyz,1.)).xyz;
        vec3 p=a;
        float kind=light.x;
        float radius=origin.w*length(modelViewMatrix[0].xyz);
        float size=projectionMatrix[1][1];
        float angle=light.w;
        mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        if(abs(kind-4.)<.5||abs(kind-6.)<.5){
          vec3 b=(modelViewMatrix*vec4(axis.xyz,1.)).xyz;
          if(max(a.z,b.z)>-.087){
            if(min(a.z,b.z)>-.088){
              gl_Position=vec4(2.,2.,2.,1.);
              return;
            }
            if(a.z>-.087)a=mix(a,b,(-.087-a.z)/(b.z-a.z));
            else b=mix(b,a,(-.087-b.z)/(a.z-b.z));
          }
          vec2 d=a.xy*b.z-b.xy*a.z;
          vec2 dir=d/max(length(d),.00001);
          if(dot(dir,dir)<.01)dir=vec2(1.,0.);
          p=mix(a,b,q.x*.5+.5);
          float unit=-p.z/size;
          float width=clamp(radius,.008*unit,(kind<5.?.048:.115)*unit);
          p.xy+=vec2(-dir.y,dir.x)*q.y*width;
        }else if(axis.w>.5){
          vec3 n=axis.xyz;
          vec3 x=normalize(cross(abs(n.y)>.9?vec3(0.,0.,1.):vec3(0.,1.,0.),n));
          vec3 y=cross(n,x);
          vec2 r=spin*q;
          p+=mat3(modelViewMatrix)*(r.x*x+r.y*y)*origin.w;
        }else{
          float unit=max(.01,-a.z/size);
          float r=kind<.5?min(radius,unit*.61):clamp(radius,.002*unit,.49*unit);
          p.xy+=(spin*q)*r;
        }
        uvLocal=q;
        depthHint=vec2(q.x,1.)*(-p.z);
        code=light;
        eye=vec3(p.xy*size,-p.z);
        gl_Position=projectionMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D relay;
      varying vec2 uvLocal,depthHint;
      varying vec4 code;
      varying vec3 eye;
      vec3 art(vec2 p,float x,float y){
        vec2 uv=(vec2(x,2.-y)+.5+.495*p)/3.;
        vec3 sprite=texture2D(relay,uv).rgb;
        float feather=1.-smoothstep(.933,.992,max(abs(p.x),abs(p.y)));
        return sprite*feather;
      }
      float brightest(vec3 a){
        return max(max(a.x,a.y),a.z);
      }
      void main(){
        float k=code.x,hero=code.y,alpha=code.z,phase=code.w;
        vec2 p=uvLocal;
        float r=length(p);
        vec3 color=hero<.5?vec3(.092,.552,1.):hero<1.5?vec3(.616,.123,1.):vec3(1.,.432,.046);
        float coverage=.72;
        if(k<.5){
          alpha*=exp(-4.8*r*r)*(1.-smoothstep(.77,1.,r));
          coverage=.32;
        }else if(k<2.5){
          vec3 paint=art(p,hero,k<1.5?1.:0.);
          float peak=brightest(paint);
          color=paint/max(peak,.0006);
          alpha*=pow(peak,.576)*1.25;
          coverage=.86;
        }else if(k<3.5){
          vec2 a=abs(p);
          float star=1.-smoothstep(.91,1.09,sqrt(a.x*1.35)+sqrt(a.y));
          alpha*=star+.63*exp(-r*r*14.);
          color=mix(color,vec3(1.),star*.82);
        }else if(k<4.5||abs(k-6.)<.5){
          float s=depthHint.x/max(.00001,depthHint.y)*.5+.5;
          float hot=exp(-p.y*p.y*39.);
          float edge=exp(-p.y*p.y*4.8);
          float wave=sin(s*12.-phase*9.1)*.42;
          float braid=exp(-pow(abs(p.y-wave),2.)*146.)+exp(-pow(abs(p.y+wave),2.)*211.);
          vec3 tail=art(vec2(2.*s-1.,p.y*.342),hero,2.);
          float strength=brightest(tail);
          float moving=sin(s*14.-phase*21.)*.5+.5;
          float value=k<5.?hot*.94+edge*.41+braid*(.087+.42*moving)+.64*strength:.29*edge+.43*hot+.97*strength;
          color=mix(color,vec3(1.),min(1.,hot*.92+strength*.34));
          alpha*=value*smoothstep(.0,.034,s)*(1.-smoothstep(.946,1.,s));
          coverage=k<5.?.74:.61;
        }else if(k<5.5){
          float delta=abs(r-.905);
          float width=max(fwidth(r),.0001);
          float band=1.-smoothstep(.004,.014+width,delta);
          float inner=1.-smoothstep(.001,.006+width,abs(r-.867));
          float arc=smoothstep(-.83,-.78,cos(atan(p.y,p.x+.0001)*8.));
          color=mix(color,vec3(1.),band*.56);
          alpha*=(band*arc+inner*.48+exp(-delta*22.)*.48)*(1.-smoothstep(.925,1.,r));
        }else{
          vec2 facet=abs(p);
          float sharp=1.-smoothstep(.76,1.,facet.x*2.06+facet.y);
          color=mix(color,vec3(1.),smoothstep(-.09,.05,p.x+p.y*.3)*.69);
          alpha*=sharp+.18*exp(-r*3.);
        }
        float center=length(eye.xy)/max(.0001,eye.z);
        float aim=mix(.33,1.,smoothstep(.005,.045,center));
        alpha=clamp(alpha*aim*smoothstep(.078,.274,eye.z),0.,1.);
        if(alpha<.004)discard;
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=alpha;
        gl_FragColor.a*=coverage;
      }
    `
  })
}

export function spells(parent,texture,capacity=768){
  const geometry=new T.InstancedBufferGeometry()
  const data=new T.InstancedInterleavedBuffer(new Float32Array(capacity*step),step,1)
  data.setUsage(T.DynamicDrawUsage)
  const buffer=data.array,range={start:0,count:0}
  geometry.setIndex([0,1,2,0,2,3])
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  for(const [i,name] of ['origin','axis','light'].entries())geometry.setAttribute(name,new T.InterleavedBufferAttribute(data,4,i*4))
  let count=0
  const mesh=new T.Mesh(geometry,radiance(texture))
  mesh.name='Celestial light'
  mesh.frustumCulled=mesh.visible=false
  mesh.renderOrder=7
  geometry.instanceCount=0
  parent.add(mesh)
  function add(shape,p,size,kind,opacity,angle=0,n){
    if(count>=capacity||!(opacity>.003&&size>0))return
    const i=step*count++
    p.toArray(buffer,i)
    buffer[i+3]=size
    if(n)n.toArray(buffer,i+4)
    buffer[i+7]=n?1:0
    buffer[i+8]=shape
    buffer[i+9]=kind
    buffer[i+10]=opacity
    buffer[i+11]=angle
  }
  function upload(){
    geometry.instanceCount=count
    mesh.visible=count>0
    if(!count)return
    range.count=count*step
    data.clearUpdateRanges()
    data.updateRanges.push(range)
    data.needsUpdate=true
    count=0
  }
  return {
    mesh,upload,
    clear(){count=0;upload()},
    glow:(p,size,k,a,n)=>add(glow,p,size,k,a,0,n),
    flare:(p,size,k,a,angle,n)=>add(flare,p,size,k,a,angle,n),
    seal:(p,size,k,a,angle,n)=>add(sigil,p,size,k,a,angle,n),
    glint:(p,size,k,a,angle)=>add(spark,p,size,k,a,angle),
    beam:(p,q,size,k,a,phase)=>add(stripe,p,size,k,a,phase,q),
    tail:(p,q,size,k,a,phase)=>add(ribbon,p,size,k,a,phase,q),
    ring:(p,size,k,a,angle,n=up)=>add(ripple,p,size,k,a,angle,n),
    petal:(p,size,k,a,angle)=>add(petal,p,size,k,a,angle)
  }
}
