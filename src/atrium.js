import * as T from 'three'
import {District,location3} from './fabric.js'
import {openBay} from './arcades.js'
import {environment} from './maps.js'

const outline=[
  [-29.815,-32.85],[-32.035,-30.535],[-29.77,-28.335],[-31.96,-26.05],[-29.705,-23.795],[-31.895,-21.535],
  [-29.68,-19.33],[-31.895,-17.03],[-24.93,-10.085],[-22.64,-12.275],[-18.285,-7.87],[-6.895,-19.285],
  [-4.625,-16.99],[5.905,-27.57],[2.46,-31],[5.455,-34.04],[2.835,-36.43],[7.465,-41.075],[-4.775,-53.325],
  [-12.97,-45.06],[-14.13,-46.21],[-19.7,-40.61],[-18.58,-39.495],[-22.85,-35.21],[-25.16,-37.51],
  [-27.345,-35.315],[-29.63,-37.445],[-32.015,-35.075]
]
const columns=[[-2.886,-30.325,.956,8.49],[-27.855,-29.989,.863,11.31],
  [-27.766,-21.302,.867,11.31],[-17.971,-37.995,.862,8.49],[-4.42,-38.959,.789,8.49]]
const silver=0xc1cacb,cap=0xd8dedd,ivory=0xe5e5dc
export function sweep(d,angle,pitch,first,fn,boundary=outline){
  const c=Math.cos(angle),s=Math.sin(angle)
  const points=boundary.map(([x,z])=>[x*c+z*s,z*c-x*s])
  const toWorld=(a,b)=>[a*c-b*s,b*c+a*s]
  for(let i=-55;i<=55;i++){
    const line=first+i*pitch
    const hits=[]
    let last=points[points.length-1]
    for(const pt of points){
      if((last[1]>line)!==(pt[1]>line))hits.push(last[0]+(pt[0]-last[0])*(line-last[1])/(pt[1]-last[1]))
      last=pt
    }
    hits.sort((a,b)=>a-b)
    for(let j=0;j<hits.length;j+=2){
      if(hits[j+1]-hits[j]<.14)continue
      const beam=d.axis(...toWorld(hits[j],line),...toWorld(hits[j+1],line))
      fn(beam,beam.length,i)
    }
  }
}
export function pane(maps){
  const mat=new T.MeshBasicMaterial({color:0x79a8af,side:T.DoubleSide,transparent:true,opacity:.49,depthWrite:false})
  mat.forceSinglePass=true
  mat.name='Laminated skylight'
  const probe={value:null},enabled={value:0}
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{skyMap:{value:maps.cirrus},room:{value:probe.value},hasProbe:{value:enabled.value},speck:{value:maps.concrete}})
    s.uniforms.room=probe
    s.uniforms.hasProbe=enabled
    s.vertexShader='varying vec3 spot;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      spot=(modelMatrix*vec4(position,1.)).xyz;
    `)
    s.fragmentShader=environment+`
      uniform samplerCube room;
      uniform float hasProbe;
      uniform sampler2D speck;
      varying vec3 spot;
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 v=normalize(cameraPosition-spot);
      vec3 n=vec3(0.,1.,0.);
      vec3 r=reflect(-v,n);
      float f=pow(1.-abs(v.y),3.);
      float high=step(0.,v.y);
      vec3 sky=cloudLight(r);
      vec3 reflections=brushedReflection(room,r);
      vec3 env=mix(sky*.5,reflections,hasProbe*(1.-.47*high));
      vec3 dust=texture2D(speck,spot.xz*.151).rgb;
      float film=.6+.17*f;
      diffuseColor.rgb=mix(vec3(.114,.303,.348),env,film)*(.879+.234*dust);
      diffuseColor.a=.382+.392*f+.176*high;
    `)
  }
  return {mat,set:t=>{probe.value=t;enabled.value=1}}
}
export function atrium(scene,campus,maps){
  openBay(campus,'B36556',-32.3,7.688,-53.51,-7.68,20.194,21.28)
  const d=new District('Li Ka Shing Tower · glass canopy',maps,[-10,14,-30],[24,11,26])
  const clear=pane(maps)
  const global=d.axis(0,0,1,0)
  for(const [x,z,r,y] of columns){
    global.post('pier',x,(20.32+y)/2,z,r,20.32-y,0xf5f4ed,52)
    global.post('frame',x,y+.211,z,r+.016,.419,0x686b65,52)
    global.post('frame',x,20.154,z,r+.081,.338,0x97a1a1,44)
    global.post('frame',x,20.354,z,r+.227,.15,0x7d8c8e,44)
    global.post('pier',x,20.637,z,r+.258,.424,0xdbdddb,40)
    for(let h=y+1.085;h<20;h+=1.073)global.post('frame',x,h,z,r+.005,.012,0xa29e8d,48)
    for(let i=0;i<6;i++){
      const a=2*Math.PI*i/6
      const v=location3(x+r*Math.cos(a),19.43,z+r*Math.sin(a))
      const v1=location3(x+(r+1.63)*Math.cos(a),20.8,z+(r+1.63)*Math.sin(a))
      const m=v.clone().lerp(v1,.5),length=v.distanceTo(v1)
      const brace=new T.BoxGeometry(.101,length,.12)
      const shift=v1.clone().sub(v).normalize()
      brace.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),shift))
      brace.translate(...m.toArray())
      const p=brace.attributes.position,idx=brace.index
      const point=j=>new T.Vector3().fromBufferAttribute(p,idx.getX(j))
      for(let f=0;f<36;f+=6)d.layer('frame').face(point(f),point(f+1),point(f+4),point(f+2),silver)
      brace.dispose()
    }
  }
  const shell=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)))
  const g=new T.ShapeGeometry(shell)
  g.rotateX(-Math.PI/2)
  g.rotateY(-.27053)
  const glass=new T.Mesh(g,clear.mat)
  glass.name='Atrium · glass'
  glass.position.y=20.982
  campus.add(glass)
  sweep(d,Math.PI/4,1.59,.093,(b,w,i)=>{
    const main=i%2===0
    const width=main?.109:.061,depth=main?.708:.303
    b.box('frame',w/2,20.929-depth/2,0,w,depth,width,0x99a6a6)
    b.box('frame',w/2,20.945,0,w,.15,width+.113,cap)
    b.box('frame',w/2,20.954-depth,0,w,.058,width+.123,0xd0d4d2)
    if(main&&w>6)for(let x=3.13;x<w-1.37;x+=6.37){
      b.box('frame',x,20.18,0,1.32,.104,.257,0x6a7778)
      b.box('lamps',x,20.113,0,1.161,.034,.169,0xf5efdf)
    }
  })
  sweep(d,-Math.PI/4,3.182,.111,(b,w,i)=>{
    b.box('frame',w/2,20.844,0,w,.194,.084,silver)
    b.box('frame',w/2,20.973,0,w,.075,.126,0xa6b0b1)
    if(i%3===0)b.box('frame',w/2,20.533,0,w,.375,.093,0x8a999c)
  })
  for(let j=0;j<outline.length;j++){
    const b=d.axis(...outline[j],...outline[(j+1)%outline.length]),w=b.length
    b.box('frame',w/2,20.827,0,w+.087,.328,.104,0x98a7a9)
    b.box('frame',w/2,21.033,0,w+.096,.095,.232,ivory)
    b.box('frame',w/2,20.628,0,w+.124,.116,.213,0xb3bdbe)
    b.box('frame',w/2,20.901,.063,w,.042,.044,0x525f63,'FTD')
    const n=Math.ceil(w/.79)
    for(let k=0;k<n;k++)b.box('frame',(k+.5)*w/n,20.736,.061,.037,.037,.139,0xa0a5a3,'FRLTD')
  }
  d.finish(scene,campus)
  return clear.set
}
