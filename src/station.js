import * as T from 'three'
import {environment} from './maps.js'
import {coachHardware} from './transit-finish.js'

const angle=Math.PI*.03
const point=(x,y,z)=>new T.Vector3(x,y,z)
const axis=point(0,1,0)
const align=(v)=>new T.Quaternion().setFromAxisAngle(axis,v)
const silver=0xb6bfc1,charcoal=0x32383a,steel=0x747f84,iron=0x524d47
const cube=new T.BoxGeometry()
const leg=cube.clone()
leg.setIndex([...leg.index.array.slice(0,12),...leg.index.array.slice(24)])
const girder=cube.clone()
girder.setIndex([...girder.index.array.slice(0,24)])
const tracks=[
  [
    [-265.0,185.0,4.348],[-259.5,185.943,4.261],[-252.5,187.143,3.908],[-251.0,187.4,3.965],[-238.0,189.0,3.931],
    [-234.5,189.28,3.957],[-230.0,189.64,4.204],[-223.0,190.2,4.212],[-215.0,190.877,4.047],[-210.0,191.3,3.729],
    [-206.0,191.629,3.76],[-201.0,192.041,4.195],[-193.0,192.7,4.089],[-187.0,192.858,4.032],[-179.0,193.068,4.186],
    [-174.0,193.2,4.061],[-160.5,193.031,4.113],[-158.0,193.0,4.015],[-152.5,192.656,4.069],[-149.0,192.438,3.956],
    [-146.5,192.281,4.064],[-142.0,192.0,4.038],[-138.0,191.46,4.155],[-136.5,191.257,3.923],[-133.5,190.852,3.793],
    [-124.5,189.638,4.045],[-122.0,189.3,4.009],[-115.5,187.954,3.875],[-111.5,187.125,3.936],[-108.0,186.4,3.812],
    [-102.5,185.3,3.876],[-98.0,184.4,3.727],[-91.0,183.0,3.869],[-76.0,180.2,3.813],[-68.5,178.7,3.806],
    [-67.0,178.4,3.689],[-63.0,177.6,3.668],[-60.0,176.975,3.653],[-55.5,176.037,3.831],[-51.0,175.1,3.722],
    [-43.5,173.975,3.864],[-39.0,173.3,3.802],[-34.5,172.681,3.751],[-31,172.2,3.888]
  ],
  [
    [-265.0,189.7,4.373],[-251.0,192.0,3.991],[-238.0,193.5,3.989],[-235.5,193.717,3.994],[-231.5,194.063,4.202],
    [-223.0,194.8,4.205],[-220.0,195.054,4.216],[-215.5,195.435,4.082],[-212.0,195.731,3.811],[-210.0,195.9,3.83],
    [-207.5,196.076,3.821],[-203.0,196.394,4.203],[-193.0,197.1,4.08],[-183.0,197.363,3.934],[-179.0,197.468,4.017],
    [-177.5,197.508,3.91],[-174.0,197.6,3.951],[-158.0,197.4,4.175],[-155.5,197.291,4.002],[-142.0,196.7,4.01],
    [-138.0,196.2,4.098],[-137.0,196.075,3.938],[-135.0,195.825,3.85],[-133.5,195.637,4.033],[-127.5,194.887,4.153],
    [-122.0,194.2,4.039],[-111.5,192.1,3.817],[-108.0,191.4,3.843],[-99.0,189.759,3.692],[-91.0,188.3,3.789],
    [-76.0,185.0,3.878],[-63.0,183.1,3.844],[-51.0,181.2,3.802],[-39.0,179.4,3.833],[-33.5,178.644,3.799],
    [-31,178.3,3.928]
  ],
  [
    [-265.0,194.5,4.374],[-251.0,196.6,4.071],[-238.0,198.2,4.059],[-232.5,198.64,4.206],[-223.0,199.4,4.218],
    [-216.0,200.1,4.119],[-213.0,200.4,3.904],[-210.0,200.7,3.935],[-208.5,200.771,3.904],[-205.0,200.935,4.21],
    [-193.0,201.5,4.071],[-178.5,201.882,3.798],[-174.0,202.0,3.919],[-158.0,201.8,4.22],[-155.0,201.725,4.235],
    [-153.5,201.688,3.986],[-142.0,201.4,3.983],[-138.5,201.295,4.069],[-136.5,201.235,3.912],[-135.0,201.19,4.19],
    [-131.5,201.085,4.271],[-122.0,200.8,4.08],[-108.0,200.0,3.796],[-101.0,199.671,3.634],[-91.0,199.2,3.683],
    [-76.0,198.0,3.727],[-63.0,197.0,3.859],[-51.0,196.0,3.94],[-39.0,195.0,3.906],[-31,194,3.929]
  ],
  [
    [-265.0,199.0,4.374],[-251.0,201.0,4.117],[-238.0,202.8,4.122],[-223.0,204.1,4.233],[-216.5,204.8,4.155],
    [-214.5,205.015,4.002],[-210.0,205.5,3.992],[-207.0,205.624,4.217],[-193.0,206.2,4.061],[-179.5,206.484,3.879],
    [-174.0,206.6,3.96],[-158.0,206.4,4.248],[-153.5,206.287,4.327],[-151.0,206.225,3.973],[-142.0,206.0,3.96],
    [-138.0,205.92,3.969],[-136.5,205.89,4.28],[-134.5,205.85,4.361],[-122.0,205.6,4.11],[-108.0,205.0,3.796],
    [-102.0,204.718,3.664],[-91.0,204.2,3.644],[-76.0,203.0,3.697],[-63.0,202.0,3.91],[-51.0,201.0,3.98],
    [-39.0,200.0,3.945],[-31,199,3.968]
  ],
  [
    [-265.0,208.3,0.115],[-251.0,212.9,0.525],[-238.0,217.6,0.866],[-223.0,222.3,1.181],[-210.0,226.95,1.579],
    [-193.0,232.7,1.968],[-184.0,235.353,2.366],[-174.0,238.3,2.56],[-158.0,243.3,2.978],[-142.0,249.2,3.146],
    [-137.5,250.98,3.181],[-135.0,251.969,3.443],[-133.0,252.76,3.464],[-129.5,254.144,3.207],[-122.0,257.11,3.217],
    [-117.0,258.699,3.363],[-113.0,259.971,3.249],[-111.5,260.447,3.448],[-109.5,261.083,3.233],[-108.0,261.56,3.241],
    [-91.0,262.82,3.219],[-82.5,264.344,3.231],[-76.0,265.51,3.519],[-74.5,265.687,3.161],[-73.0,265.863,3.205],
    [-69.0,266.334,2.874],[-67.0,266.569,3.14],[-63.0,267.04,3.416],[-61.5,267.16,3.509],[-51.0,268.0,3.471],
    [-49.5,268.05,3.446],[-41.5,268.317,2.862],[-41.0,268.333,2.886],[-40.5,268.35,3.079],[-39.0,268.4,3.929],
    [-38.0,268.438,4.047],[-31,268.7,3.924]
  ],
  [
    [-265.0,212.62,0.139],[-251.0,217.22,0.51],[-245.5,219.208,0.654],[-243.5,219.932,0.813],[-238.0,221.92,0.885],
    [-236.5,222.373,1.014],[-232.5,223.581,0.991],[-223.0,226.45,1.203],[-220.5,227.315,1.184],[-219.0,227.835,1.327],
    [-217.0,228.527,1.262],[-214.5,229.392,1.488],[-210.0,230.95,1.639],[-193.0,236.62,1.943],[-185.5,238.882,2.464],
    [-181.0,240.239,2.558],[-175.5,241.898,2.46],[-174.0,242.35,2.571],[-172.5,242.823,2.481],[-168.5,244.086,2.853],
    [-162.5,245.98,2.855],[-158.0,247.4,3.104],[-154.5,248.647,3.192],[-147.0,251.319,3.078],[-142.0,253.1,3.164],
    [-138.0,254.584,3.173],[-135.5,255.511,3.313],[-129.5,257.738,3.253],[-126.5,258.851,3.369],[-125.5,259.221,3.261],
    [-122.0,260.52,3.468],[-108.0,264.86,3.569],[-104.5,265.245,3.313],[-91.0,266.73,3.251],[-83.0,267.786,3.262],
    [-77.0,268.578,3.462],[-76.0,268.71,3.2],[-75.0,268.829,3.077],[-73.5,269.008,3.143],[-69.5,269.485,3.021],
    [-63.0,270.26,3.405],[-51.0,271.96,3.442],[-43.5,272.298,3.0],[-41.5,272.387,2.996],[-40.0,272.455,3.047],
    [-39.0,272.5,3.529],[-38.0,272.565,3.981],[-37.5,272.597,4.015],[-31,273.02,3.88]
  ]
]
const apron=[[-237,172.1,13.1],[-220,178.26,12.1],[-205,180.83,11.2],[-193,182.76,10.8],[-179,184.99,10.4],[-165,185.33,9.7],[-157,185.09,9.5],[-147,184.67,9.1],[-134,183.49,8.5],[-126,182.61,8.2],[-118,181.94,7.9],[-109,180.42,7.7],[-103,179.28,7.6],[-96,177.83,7.5],[-90,176.18,7.5],[-82,171.21,7.19],[-70,166.74,7.18]]
const slip=[[-136,301],[-130,289],[-126,276],[-123,269.8],[-118,262.05],[-112,256.12],[-106,250.95],[-100,246.91],[-94,243.75],[-88,241.21],[-82,239.05],[-76,237.61],[-70,236.5],[-64,235.9],[-58,235.48],[-52,235],[-46,234.56],[-40,234],[-34,233.3]]
const overpasses=[
  [[165,-273.7],[178,-266.1],[195,-250.6],[220,-230],[230,-222.7],[249,-209],[264,-199.1],[275,-192.1],[292,-182.1],[304,-175.1],[329,-160.6],[345,-151.2],[359,-142.7],[379,-130.1],[389,-122.6],[405,-109],[418,-97.4]],
  [[108,-254.6],[130,-245.4],[151,-235.7],[178,-223.2],[205,-210.3],[230,-198.9],[249,-189.7],[264,-182.3],[275,-176.5],[292,-167.5],[304,-160.5],[317,-152.2],[329,-144.5],[345,-134.2],[359,-124.1],[369,-116.2],[379,-107.2],[389,-96.7],[405,-76]],
  [[251,-106],[255,-111],[259,-115.8],[262,-118.2],[265,-120.1],[268,-121.8],[271,-123.6],[274,-125],[277,-126.2],[280,-127.2],[283,-128],[286,-128.75],[289,-129.8],[292,-130.89],[295,-132.3],[298,-133.9],[301,-135.86],[304,-138.2],[307,-140.55],[310,-143],[313,-146.2],[322,-156.2],[331,-167.8],[345,-182.3],[359,-201.6],[369,-215.5]]
]
export function stationProfiles(pixels,at){
  for(let i=0;i<1202;i++){
    const z=i*.5-300
    pixels.set([...overpasses.map(path=>at(path,z+230)),at(apron,z)],4*(7212+i))
    pixels.set(tracks.slice(0,4).map(path=>at(path,z)),4*(4808+i))
    pixels.set([at(tracks[4],z),at(tracks[5],z),at(slip,z),0],4*(6010+i))
  }
}

export const yardFinish=`
vec2 depot(vec2 p){
  return mat2(.995562,-.094108,.094108,.995562)*p;
}
vec3 trainYard(vec2 q){
  vec4 rows=abs(streetCoords(q.y,1.5)-q.x);
  vec2 slow=streetCoords(q.y,1.83333).xy;
  float d=min(min(rows.x,rows.y),min(rows.z,rows.w));
  d=min(d,min(abs(q.x-slow.x),abs(q.x-slow.y)));
  float grain=texture2D(streetGrain,q*1.81).r;
  float stain=texture2D(streetGrain,q*.098).g;
  vec3 ballast=vec3(.22,.202,.176)*(.53+grain*.99+stain*.33);
  vec3 bed=ballast;
  float wear=1.-smoothstep(1.08,1.87,d);
  bed*=1.-.47*wear;
  float joint=pavement(repeatStreet(q.y,.64),.118)*(1.-smoothstep(1.21,1.29,d));
  bed=mix(bed,ballast*vec3(.91,.904,.89),joint*.89);
  bed=mix(bed,vec3(.058,.042,.038),pavement(d-.75,.122));
  if(d>2.06){
    float strip=abs(q.x-slow.x+13.);
    float walk=abs(q.x-slow.x+23.);
    if(d>4.5&&walk<2.36&&q.y< -69.)return ballast*vec3(.64,.63,.62)*(1.-.36*pavement(walk-2.14,.072));
    if(q.x>208.&&q.x<slow.x-4.&&q.y> -136.){
      float seam=max(pavement(repeatStreet(q.y,5.7),.031),pavement(repeatStreet(q.x,4.2),.029));
      float t=abs(q.x-219.-.114*q.y);
      if(t<4.52)return mix(ballast*.68,vec3(.423,.401,.323),pavement(t-4.11,.069))*(1.-.3*seam);
      if(t<5.75)return ballast*.58;
      return ballast*(1.-.57*seam);
    }
    if(strip<7.&&q.y< -133.)return vergePlanting(q)*(.69+.44*grain)*(.9+.09*sin(q.x*3.7+.11*q.y));
    if(strip<18.&&strip>7.&&q.y< -117.)return ballast*(1.-.32*pavement(repeatStreet(q.y,6.),.039));
    if(d>4.5&&q.x<208.)return vergePlanting(q)*.76;
    if(q.x>slow.y+4.)return ballast*(.9-.38*pavement(repeatStreet(q.x,4.7),.039));
  }
  return bed;
}
`

function batch(cluster){
  const frame=cluster()
  function box(x,y,z,w,h,d,tint,shape=cube,q){
    frame.add(shape,x,y,z,w,h,d,tint,q)
  }
  function beam(a,b,w,h,tint){
    const v=b.clone().sub(a),p=a.clone().lerp(b,.5)
    const length=v.length()
    box(p.x,p.y,p.z,w,h,length,tint,girder,new T.Quaternion().setFromUnitVectors(point(0,0,1),v.normalize()))
  }
  function mount(root,name){
    const mesh=frame.make(root,name)
    mesh.rotation.y=-angle
    mesh.material.side=T.DoubleSide
    return mesh
  }
  return {box,beam,face:frame.face,mount}
}

function railway(campus,scene,cluster){
  const track=batch(cluster),gantry=batch(cluster),field=batch(cluster)
  const levels=(i,z)=>{
    const t=tracks[i]
    const j=Math.max(1,t.findIndex(k=>k[0]>=z))
    const a=t[j-1],b=t[j],f=(z-a[0])/(b[0]-a[0])
    return point(a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,z)
  }
  for(const path of tracks){
    for(const u of [-.749,.749]){
      let last
      for(const [z,x,y] of path){
        const p=(v,h)=>point(x+u+v,y+h,z)
        const row=[p(-.039,-.37),p(-.039,.139),p(.039,.139),p(.039,-.37)]
        if(last)for(let j=0;j<3;j++)track.face(last[j],row[j],row[j+1],last[j+1],j===1?0x9b9690:0x564536)
        last=row
      }
    }
  }
  for(const [first,end,stations] of [[0,3,[-253,-223,-193,-158,-122,-91,-63,-39]],[4,5,[-251,-223,-193,-158,-122,-91,-63,-39]]]){
    let prior
    for(const z of stations){
      const a=levels(first,z),b=levels(end,z)
      const span=Math.max(a.y,b.y)+6.29
      const x=a.x-2.39,x2=b.x+2.39
      for(const side of [x,x2]){
        field.box(side,(span-.6)/2,z,.246,span+.6,.245,steel,leg)
        field.box(side,span+.206,z,.358,.442,.374,steel)
      }
      gantry.beam(point(x,span,z),point(x2,span,z),.39,.27,steel)
      gantry.beam(point(x,span+.33,z),point(x2,span+.33,z),.11,.101,silver)
      for(let i=first;i<=end;i++){
        const p=levels(i,z)
        const hang=point(p.x,span-.75,z)
        gantry.box(p.x,span-.4,z,.077,.781,.077,iron,leg)
        gantry.box(p.x,span-.23,z,.151,.266,.151,charcoal,leg)
        if(prior){
          const q=levels(i,prior.z)
          gantry.beam(point(q.x,prior.y,q.z),hang,.028,.028,charcoal)
        }
      }
      prior={z,y:span-.75}
    }
  }
  let priorCurb
  for(const [z,x,y] of apron){
    const turn=(u,h)=>point(x+u,y+h,z)
    const row=[turn(-.17,-.78),turn(-.17,.34),turn(.17,.34),turn(.17,-.78)]
    if(!priorCurb||z===-70)field.face(...row,steel)
    if(priorCurb)for(let k=0;k<3;k++)field.face(priorCurb[k],row[k],row[k+1],priorCurb[k+1],k===1?0xd8d1c1:0xa09889)
    priorCurb=row
  }
  const border=batch(cluster)
  let last
  for(let i=0;i<=44;i++){
    const p=levels(0,-250+4.85*i)
    const u=p.x-2.81,h=p.y
    field.box(u,h+.68,p.z,.113,2.381,.113,steel,leg)
    const at=(x,y)=>point(u+x,h+y,p.z)
    const row=[at(-.118,-.45),at(-.118,.37),at(.118,.37),at(.118,-.45)]
    if(last){
      for(let k=0;k<3;k++)field.face(last[k],row[k],row[k+1],last[k+1],k===1?0xb5b3a9:0x9e9b94)
      border.face(last[4],at(0,.369),at(0,1.809),last[5],0x3d4c49)
    }
    last=[...row,at(0,.369),at(0,1.809)]
  }
  const wire=border.mount(campus,'Hung Hom / safety fence')
  wire.castShadow=false
  wire.material.transparent=true
  wire.material.depthWrite=false
  wire.material.forceSinglePass=true
  wire.material.customProgramCacheKey=()=> 'railway-fence'
  wire.material.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 fenceUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfenceUV=position.zy;')
    s.fragmentShader='varying vec2 fenceUV;\n'+s.fragmentShader.replace('#include <alphatest_fragment>',`
      vec2 uvFence=fenceUV*vec2(7.6,12.3);
      vec2 pattern=abs(fract(uvFence+.5)-.5);
      float w=max(fwidth(uvFence.x),fwidth(uvFence.y));
      vec2 fw=max(fwidth(uvFence),vec2(.001));
      vec2 wire=(1.-smoothstep(.035-.51*fw,.035+.51*fw,pattern))*min(vec2(1.),.07/fw);
      float coverage=1.-(1.-wire.x)*(1.-wire.y);
      diffuseColor.a=mix(coverage,.134,smoothstep(.19,.91,w));
      #include <alphatest_fragment>
    `)
  }
  track.mount(scene,'Hung Hom / steel rails')
  field.mount(campus,'Hung Hom / gantry posts')
  gantry.mount(scene,'Hung Hom / overhead lines')
}

export function station(campus,scene,cluster,maps){
  railway(campus,scene,cluster)
  stops(campus,scene,cluster)
  vehicles(campus,cluster,maps)
}

export const terminusFinish=`
float transferLine(float p,float w){
  float r=max(fwidth(p),.001);
  return min(1.,(w+w)/r)*(1.-smoothstep(w-.5*r,w+.5*r,abs(p)));
}
float kerb(vec2 q,vec2 a,vec2 b){
  vec2 p=q-a,t=b-a;
  return length(p-t*clamp(dot(p,t)/dot(t,t),.0,1.));
}
vec3 terminus(vec3 asphalt,vec2 q,vec3 light,float dust){
  float x=q.x,y=q.y;
  vec3 yellow=light*vec3(.857,.538,.105);
  vec3 white=light*vec3(.764,.748,.677);
  float bay=99.;
  if(y<10.){
    if(x<250.){
      bay=min(kerb(q,vec2(213.,-17.04),vec2(237.61,-17.04)),kerb(q,vec2(205.35,-7.26),vec2(240.,-7.26)));
      bay=min(bay,min(kerb(q,vec2(202.,-1.43),vec2(240.8,-1.43)),kerb(q,vec2(201.3,4.54),vec2(241.,4.54))));
    }else{
      bay=min(kerb(q,vec2(259.3,-17.03),vec2(275.2,-17.03)),kerb(q,vec2(266.8,-7.19),vec2(286.6,-7.19)));
      bay=min(bay,min(kerb(q,vec2(267.,-1.33),vec2(295.,-1.33)),kerb(q,vec2(276.4,4.59),vec2(307.2,4.59))));
      bay=min(bay,min(kerb(q,vec2(291.5,-18.65),vec2(311.,-5.65)),kerb(q,vec2(302.1,-22.5),vec2(314.,-14.8))));
    }
  }
  if(bay<1.4){
    float gap=max(lineWeight(x*2.,.014),lineWeight(y*3.,.02));
    vec3 tile=light*vec3(.365,.354,.331)*(.65+.74*dust-.36*gap);
    tile=mix(tile,yellow*(.73+.47*dust),transferLine(bay-.995,.158));
    return mix(tile,white,.66*transferLine(bay-1.243,.067));
  }
  float shadow=max(1.-smoothstep(1.4,2.23,bay),1.-smoothstep(13.,38.,abs(y)));
  vec3 pavement=asphalt*vec3(1.22,1.157,1.016)*(.965-.149*shadow);
  float stripe=0.,yieldLine=0.;
  float curb=abs(y+27.05);
  if(x<185.3&&y< -10.)curb=abs(length(q-vec2(185.3,-10.))-17.05);
  if(x<185.3&&y>= -10.)curb=abs(x-168.25);
  if(x>235.&&y< -18.)curb=abs(y+25.8-1.12*cos((x-261.)*.077));
  if(curb<4.3&&x<309.){
    stripe=transferLine(curb,.073)*step(.54,fract((x<179.?y:x)/6.66));
    yieldLine=transferLine(curb-3.83,.067);
    pavement*=.855;
  }
  if(x>222.&&x<244.6&&y< -20.){
    float neck=abs(x-233.3);
    float openJunction=1.-smoothstep(7.9,9.12,neck);
    yieldLine*=1.-openJunction*step(y,-26.);
    stripe*=1.-openJunction;
    float corner=length(vec2(neck-8.72,y+33.3));
    float edge=y> -33.3?corner-2.04:neck-6.68;
    if(y< -30.9&&neck<8.73&&x<239.93)yieldLine=max(yieldLine,transferLine(edge,.081));
    stripe=max(stripe,transferLine(neck-.145,.075)*step(y,-30.82));
    if(x<233.)stripe=max(stripe,transferLine(y+31.22,.121)*step(neck,6.62)*step(.41,neck));
  }
  if(y> -34.&&y<11.){
    float guide=x>252.?x-268.6-(y+3.8)*.426:x-241.67;
    float crossY=abs(guide);
    if(x<252.||y>-.56){
      float zebra=step(crossY,1.81)*lineWeight(y/1.019,.199);
      yieldLine=max(yieldLine,zebra);
      stripe=max(stripe,transferLine(crossY-2.12,.068)*step(.72,fract(y*1.57)));
    }
  }
  if(y> -2.&&x>168.&&x<225.){
    float curve=abs(length(q-vec2(212.,19.86))-41.28);
    float glow=transferLine(curve-3.51,.067)*step(x,189.);
    stripe=max(stripe,glow);
  }
  if(x<177.73&&y>10.5&&y<24.7){
    float zone=abs(x-171.85);
    float grid=max(lineWeight((x-y)*.311,.034),lineWeight((x+y)*.311,.034));
    yieldLine=max(yieldLine,max(grid,transferLine(zone-5.83,.08)));
  }
  if(x>192.&&x<223.&&y>21.&&y<34.36){
    stripe=max(stripe,transferLine(abs(y-26.85)-1.88,.082)*step(.55,fract(x/5.)));
    yieldLine=max(yieldLine,transferLine(abs(y-26.85)-5.43,.069));
  }
  float curbLine=transferLine(bay-1.54,.061)*step(.43,fract(x*.22));
  float joint=max(lineWeight(x*.165,.0024),lineWeight(y*.222,.004));
  pavement*=1.-.43*joint;
  return mix(mix(pavement,white,max(stripe,curbLine)*.91),yellow,yieldLine*.89);
}
`

const platforms=[
  [214.52,237.58,-17.04,16.21],[211.24,237.5,-7.26,16.21],
  [207.86,237.51,-1.43,16.21],[207.88,237.47,4.54,16.21],
  [260.73,275.11,-17.03,16.21],[267.16,285.12,-7.19,16.455],
  [268.68,293.83,-1.34,16.455],[278.22,303.46,4.59,16.455]
]

function stops(campus,scene,cluster){
  const podium=campus.getObjectByName('Station podium')
  if(!podium)return
  const g=podium.geometry,indices=g.index.array,keep=[]
  const p=g.attributes.position,local=point(0,0,0)
  const turn=align(angle)
  for(let k=0;k<indices.length;k+=3){
    let drop=false
    const a=indices[k],b=indices[k+1],c=indices[k+2]
    const top=Math.max(p.getY(a),p.getY(b),p.getY(c))
    const floor=Math.min(p.getY(a),p.getY(b),p.getY(c))
    if(top>14.2&&top<=16.46&&floor>=13.515&&floor<16.1){
      local.fromBufferAttribute(p,a).applyQuaternion(turn)
      const bay=platforms.find(([u,v,z])=>local.x>u-.2&&local.x<v+.2&&Math.abs(local.z-z)<.79)
      if(bay){
        const [u,v,z]=bay
        drop=[b,c].every(i=>{
          local.fromBufferAttribute(p,i).applyQuaternion(turn)
          return local.x>u-.2&&local.x<v+.2&&Math.abs(local.z-z)<.79
        })
      }
    }
    if(!drop)keep.push(a,b,c)
  }
  g.setIndex(keep)
  const shelter=batch(cluster),trim=batch(cluster)
  for(const [start,end,z,ceiling] of platforms){
    const width=end-start,x=(start+end)*.5,mid=13.718
    const count=Math.round(width/4.62)
    const step=(width-1.4)/count
    shelter.box(x,13.515,z,width+.32,.406,2.067,0xb0afa7)
    shelter.box(x,ceiling-.044,z,width-.068,.112,1.397,0xbcc4c5)
    trim.box(x,ceiling+.006,z,width+.09,.16,1.624,steel)
    for(const side of [-1,1]){
      trim.box(x,mid+.008,z+side*.87,width+.22,.019,.188,0xd5a654)
      trim.box(x,ceiling-.105,z+side*.459,width-1.37,.028,.075,0xfff8da)
    }
    for(let k=0;k<=count;k++){
      const u=start+.7+k*step
      shelter.box(u,(mid+ceiling)/2,z,.156,ceiling-mid,.185,steel,leg)
      trim.box(u,mid+.168,z,.23,.349,.263,charcoal)
      if(k===count)continue
      const v=u+step*.5
      if(k===0||k===count-1){
        shelter.box(v,mid+1.34,z,1.08,1.528,.129,0x44494b)
        for(const d of [-1,1]){
          trim.box(v,mid+1.348,z+d*.075,.967,1.426,.029,0xe5e6e1)
          trim.box(v,mid+1.905,z+d*.096,.965,.253,.019,0xb33233)
          for(let j=0;j<4;j++){
            const y=mid+1.607-j*.254
            trim.face(point(v-.403,y,z+d*.097),point(v+.41,y,z+d*.097),point(v+.41,y-.032,z+d*.097),point(v-.403,y-.032,z+d*.097),steel)
          }
        }
        for(const d of [-1,1])shelter.box(v+d*.454,mid+.292,z,.07,.603,.073,steel,leg)
      }else{
        const w=step-.66
        shelter.box(v,mid+.43,z,w,.102,.496,0x899194)
        for(const d of [-1,1])shelter.box(v+d*(w*.5-.23),mid+.185,z,.089,.391,.329,steel,leg)
        trim.box(v,mid+.784,z,w,.159,.07,0xb1b6b7)
        for(const d of [-1,1])trim.box(v+d*(w*.5-.28),mid+.596,z,.068,.276,.059,steel,leg)
      }
    }
  }
  shelter.mount(campus,'Hung Hom / platform furniture')
  trim.mount(scene,'Hung Hom / stop details')
}


function coachFinish(material,maps){
  material.customProgramCacheKey=()=> 'vehicle-finish'
  material.onBeforeCompile=shader=>{
    shader.uniforms.skyMap={value:maps.sky}
    shader.vertexShader='varying vec3 carriage;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncarriage=position;')
    shader.fragmentShader=environment+'varying vec3 carriage;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 V=normalize(vViewPosition);
      vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
      vec3 q=carriage;
      ${coachHardware}
      float fresnel=pow(1.-clamp(dot(normal,V),0.,1.),3.);
      float fall=smoothstep(-.41,.29,R.y);
      vec3 gleam=mix(vec3(.034,.043,.042),cloudLight(R),fall);
      if(vColor.b>vColor.r*1.7&&vColor.r>.014){
        float y=q.y-(q.y>2.7?2.81:1.17);
        vec2 frame=vec2(atan(R.z,R.x)*5.2,R.y*36.);
        vec2 window=abs(fract(frame)-.5);
        float image=step(window.x,.439)*step(window.y,.303)*(1.-smoothstep(.1,.9,fwidth(frame.y)));
        float top=.1+.08*sin(frame.x*.48)+.013*floor(frame.x);
        float tower=1.-smoothstep(top-.014,top+.014,R.y);
        vec3 reflected=mix(gleam,vec3(.085,.073,.068)*(1.-.48*image),tower);
        float trim=1.-smoothstep(.898,.926,y);
        outgoingLight=outgoingLight*(.27+.39*trim)+reflected*(.27+.21*fresnel);
      }else if(vColor.r>.31&&q.y<4.22){
        float seam=abs(fract((q.x+.56)/1.372+.5)-.5);
        float h=1.-smoothstep(.018,.081,abs(q.y-.649));
        outgoingLight*=1.-.138*h-.23*(1.-smoothstep(.002,.009,seam));
        outgoingLight+=gleam*(.048+.11*fresnel);
      }
      if(q.x>5.99&&q.y>.62&&q.y<.84&&vColor.g>.66){
        float bulb=1.-smoothstep(.028,.088,abs(abs(q.z)-.641));
        outgoingLight*=vec3(.857,.891,.934)*(.454+.146*cos(q.z*132.)+.53*bulb);
      }
      if(q.x>6.09&&q.y>2.21&&q.y<2.50){
        vec2 dots=fract(q.zy*63.)-.5;
        float spot=1.-smoothstep(.21,.33,length(dots));
        outgoingLight+=vec3(.046,.026,.01)*mix(spot,.212,smoothstep(.13,.72,fwidth(q.z)*63.));
      }
      #include <opaque_fragment>
    `)
  }
}

function vehicle(cluster,color){
  const body=batch(cluster),{face,box}=body
  const dark=0x171e24,glass=0x304750,plain=0xe5e0d6
  const profile=[[6,-1.04],[5.86,-1.25],[-5.83,-1.25],[-6,-1.08],[-6,1.08],[-5.83,1.25],[5.86,1.25],[6,1.04]]
  const edge=(i,y)=>point(profile[i][0],y,profile[i][1])
  const band=[[.31,dark],[.47,color],[1.165,dark],[1.291,glass],[2.215,dark],[2.294,color],[2.735,dark],[2.842,glass],[3.977,dark],[4.081,color],[4.292]]
  for(let i=0;i<8;i++){
    const j=(i+1)%8
    for(let k=1;k<band.length;k++){
      const [a,tint]=band[k-1],[b]=band[k]
      face(edge(i,a),edge(j,a),edge(j,b),edge(i,b),i===3&&k<6?color:tint)
    }
    face(edge(i,4.292),edge(j,4.292),point(0,4.292,0),null,plain)
    face(edge(i,.31),edge(j,.31),point(0,.31,0),null,dark)
  }
  const rubber=new T.CylinderGeometry(.503,.503,.272,14,1,true)
  const circle=new T.CircleGeometry(1,12)
  for(const s of [-1,1]){
    const broadside=new T.Quaternion().setFromAxisAngle(point(1,0,0),s*Math.PI*.5)
    function trim(x,y,w,h,d,tint){
      const p=(u,v)=>point(u,v,s*(1.25+d))
      face(p(x-w*.5,y),p(x+w*.5,y),p(x+w*.5,y+h),p(x-w*.5,y+h),tint)
    }
    for(let k=0;k<=8;k++){
      const x=k*1.372-5.52
      trim(x,2.828,.057,1.18,.019,dark)
      if(k<7)trim(x,1.28,.055,.974,.019,dark)
    }
    for(const x of [-4.289,-2.723,3.268]){
      box(x,.506,s*1.148,1,1,1,dark,rubber,broadside)
      for(const [r,z,tint]of [[.506,1.29,dark],[.302,1.3,steel],[.249,1.31,charcoal],[.165,1.32,silver]])
        box(x,.506,s*z,r,r,1,tint,circle)
    }
    trim(-4.01,1.086,2.94,.09,.016,plain)
    trim(-.42,2.256,10.6,.028,.015,plain)
    for(let j=0;j<6;j++)trim(-5.36,.559+j*.089,.756,.039,.017,charcoal)
    if(s===-1)for(const x of [.98,4.97]){
      trim(x,.343,1.409,1.911,.038,dark)
      for(const d of [-1,1]){
        trim(x+d*.318,.57,.549,1.519,.05,0x222f34)
        trim(x+d*.312,.407,.51,.073,.054,0xe6ae3c)
      }
    }
    box(5.78,2.347,s*1.37,.062,.073,.43,dark)
    box(5.83,2.182,s*1.565,.189,.43,.105,dark)
    box(6.025,.686,s*.741,.055,.161,.43,0xf4f3db)
    box(-6.01,.826,s*.927,.043,.36,.14,0x9e241b)
  }
  box(0,.263,0,11.07,.253,2.021,0x232324)
  for(const side of [-1,1]){
    const w=side*.484
    body.beam(point(6.101,1.047,w-.399),point(6.101,1.267,w+.15),.023,.025,dark)
    body.beam(point(6.117,1.145,w-.372),point(6.117,1.296,w+.349),.026,.034,dark)
    box(6.013,.663,side*.773,.011,.231,.516,charcoal)
    box(6.045,.644,side*.905,.023,.103,.121,0xfab642)
    box(6.026,.512,side*.775,.028,.071,.239,dark)
  }
  box(6.039,.555,0,.021,.147,.474,0xebe9df)
  box(6.017,.865,0,.03,.101,2.054,charcoal)
  box(6.018,1.719,0,.055,1.594,2.045,dark)
  box(6.056,1.638,0,.038,1.26,1.947,0x31464e)
  box(6.084,2.352,0,.026,.29,1.892,0x141819)
  box(6.101,1.641,.11,.02,1.24,.046,dark)
  box(-6.018,1.933,0,.053,.369,1.612,dark)
  box(-6.012,.652,0,.044,.207,.727,0xe0b441)
  for(let k=0;k<6;k++)box(-6.044,1.007+k*.097,0,.057,.06,1.665,dark)
  box(-3.6,4.326,0,3.16,.118,2.04,plain)
  for(const u of [-4.43,-3.26])box(u,4.393,0,.958,.024,1.615,steel)
  for(let k=0;k<9;k++)box(-4.873+k*.111,4.409,0,.054,.022,1.57,charcoal)
  return body
}

function vehicles(campus,cluster,maps){
  const group=new T.Group()
  group.rotation.y=-angle
  group.name='Hung Hom / parked buses'
  const red=vehicle(cluster,0xb52f38).mount(group,'Double decker / red')
  const gold=vehicle(cluster,0xbba482).mount(group,'Double decker / gold')
  coachFinish(red.material,maps)
  coachFinish(gold.material,maps)
  const red2=red.clone(),gold2=gold.clone()
  group.add(red2,gold2)
  for(const [mesh,x,z,level]of [[red,228.8,-4.36,13.6],[gold,225,7.72,13.577],[red2,279.07,-4.34,13.6],[gold2,275.3,-13.81,13.6]]){
    mesh.rotation.set(0,0,mesh===gold?.0041:0)
    mesh.position.set(x,level,z)
  }
  campus.add(group)
}
