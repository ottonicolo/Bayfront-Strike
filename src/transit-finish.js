import * as T from 'three'

const pattern=`
  varying vec3 shellSpace;
  float panelLine(float d,float r,float aa){
    return (1.-smoothstep(max(0.,r-aa),r+aa,d))*min(1.,r/aa);
  }
  vec2 panelFold(vec2 p){
    return abs(fract(p+.5)-.5);
  }
`

const flightDeck=`
  vec3 q=shellSpace;
  float aa=max(.0001,.48*length(fwidth(q)));
  vec2 wing=vec2(abs(q.x),q.z);
  float span=(wing.x-1.18)/11.06;
  float chord=(wing.y+2.95-2.01*span)/max(4.66-2.88*span,1.);
  vec2 skin=vec2(q.z,dot(q.xy,vec2(.818,.575)));
  bool foil=wing.x>1.94&&chord>=0.&&chord<=1.02&&q.y>1.26;
  if(foil)skin=vec2(wing.x-.31,chord*3.);
  else if(wing.y>7.69&&q.y>1.6&&q.y<2.129)skin=q.xz;
  vec2 crease=panelFold(skin/vec2(1.49,.96))*vec2(1.49,.96);
  float groove=panelLine(min(crease.x,crease.y),.011,aa);
  vec2 stud=panelFold(skin/.125)*.125;
  float fastener=panelLine(length(vec2(crease.x-.048,stud.y)),.016,aa);
  float ink=0.;
  if(foil){
    float flap=panelLine(abs(chord-.731)*3.,.023,aa);
    float leading=panelLine(abs(chord-.19)*3.,.016,aa);
    ink+=.55*flap+.28*leading;
    float access=panelLine(abs(length(skin-vec2(8.318,1.39))-.201),.021,aa);
    ink+=.66*access;
    float walkway=panelLine(abs(chord-.627)*3.,.034,aa);
    ink+=walkway*.65*step(.17,fract(wing.x*2.1))*step(wing.x,7.8);
  }
  float seam=.34*groove+.43*fastener+ink;
  diffuseColor.rgb*=max(.16,1.-seam);
  roughnessFactor=clamp(.41+.45*seam,.27,.84);
  float brass=step(.29,vColor.r)*(1.-step(.24,vColor.g));
  if(q.y>1.9&&q.z>6.71)diffuseColor.rgb*=.76+.24*smoothstep(1.9,3.2,q.y);
  if(q.y>-.37&&q.y<1.34&&q.z< -7.24&&vColor.b>vColor.r*2.){
    roughnessFactor=.22;
    metalnessFactor=.4;
  }
  totalEmissiveRadiance+=vec3(.037,.023,.003)*brass;
`
const canopy=`
  vec3 q=shellSpace;
  vec2 p=vec2(asin(clamp(q.x*.258647,-.903,.903))*.892857,q.z);
  float aa=max(.0001,.49*length(fwidth(p)));
  float panel=(p.x+1.)*4.5;
  float rib=abs(fract(panel+.5)-.5);
  float seam=panelLine(rib*.222,.0047,aa);
  float stitch=panelLine(abs(rib-.081)*.222,.0026,aa);
  float hem=panelLine(abs(abs(p.y-.41*p.x*p.x)-1.22+.171*p.x*p.x),.055,aa);
  float crown=sin(rib*3.141593);
  float crossThread=panelLine(min(panelFold(p*vec2(69.,22.)).x,panelFold(p*vec2(69.,22.)).y),.041,aa*32.);
  float fabric=smoothstep(2.8,3.56,q.y);
  diffuseColor.rgb*=mix(1.,.78+.28*crown-.19*seam-.124*stitch-.18*hem-.11*crossThread,fabric);
  totalEmissiveRadiance+=diffuseColor.rgb*.089*fabric;
`

export function aircraftSkin(cloth=false){
  const m=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:cloth?.81:.49,metalness:cloth?.035:.26})
  m.customProgramCacheKey=()=>cloth?'parafoil-fabric':'transport-skin'
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 shellSpace;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n shellSpace=position;')
    shader.fragmentShader=pattern+shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+(cloth?canopy:flightDeck))
  }
  return m
}

export const coachHardware=`
  if(q.y<1.115&&abs(q.z)>1.251){
    float dx=q.x-(q.x>0.?3.268:q.x< -3.506?-4.289:-2.723);
    vec2 hub=vec2(dx,q.y-.506);
    float r=length(hub),a=atan(hub.y,hub.x+.0001);
    float blur=clamp(length(fwidth(hub)),.001,.1);
    if(r<.511){
      float lug=length(vec2(r-.211,abs(fract(8.*a/6.283185+.5)-.5)*.162));
      float socket=(1.-smoothstep(.017,.027+blur,lug))*min(1.,.021/blur);
      float sidewall=1.-smoothstep(.003,.006+blur,abs(r-.417));
      outgoingLight+=vec3(.068,.074,.074)*sidewall+vec3(.436,.393,.331)*socket;
      outgoingLight*=1.-.36*(1.-smoothstep(.002,.011+blur,abs(r-.289)));
    }
  }
  if(q.x>6.091&&q.y>2.213&&q.y<2.493){
    vec2 cell=abs(fract((q.zy-vec2(.121,.027))*vec2(54.,51.))-.5);
    float led=1.-smoothstep(.233,.427,length(cell));
    float aa=fwidth(q.z);
    float separator=(1.-smoothstep(.004,.014+aa,abs(q.y-2.352)))*step(abs(q.z),.77);
    outgoingLight+=vec3(.91,.44,.07)*mix(led,.347,smoothstep(.006,.034,aa))*separator;
  }
`
