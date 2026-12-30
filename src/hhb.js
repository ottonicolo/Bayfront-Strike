import * as T from 'three'
import {Batch,Bay,satin} from './fabric.js'
import {lettering,signGroup} from './lettering.js'

const V=(x,y,z)=>new T.Vector3(x,y,z)
const deck=[
  [354.5,11.64,-.8],[379.7,11.48,-42],[407.4,11.38,-82.6],[435.8,10.9,-123.1],
  [461.7,10.14,-160.35],[463.5,10.12,-162],[467,10.05,-160],[500,7.14,-144],[529,4.56,-130]
]
const pavement=[
  deck.at(-1),[544,5.12,-121],[562,5.38,-110],[598,5.23,-84],[609,4.98,-75],
  [607,4.86,-67],[601.5,4.72,-58.8],[611.2,4.72,-48],[597,4.68,-36.9],[583.8,4.6,-26.9],
  [542.4,4.59,-1.9],[528.9,4.61,5.3],[532.9,4.68,11.9],[540.3,4.8,25.1]
]
const stair=[pavement.at(-1),[546.4,10.11,36.08]]
const link=[stair[1],[528.45,10.11,46.17],[519.3,10.11,51.3]]
export const hhbRoute=[...deck,...pavement.slice(1),...link]

const green=0x729c9a,light=0xdde2d9,chrome=0xb6c4c6,coal=0x35434a,red=0x9c2a32
const length=(a,b)=>Math.hypot(b[0]-a[0],b[2]-a[2])
const frame=(a,b)=>{
  const n=length(a,b)
  return [(b[0]-a[0])/n,(b[2]-a[2])/n]
}
function joint(track,k){
  const a=frame(track[Math.max(0,k-1)],track[Math.max(1,k)])
  const b=frame(track[Math.min(k,track.length-2)],track[Math.min(k+1,track.length-1)])
  const den=1+a[0]*b[0]+a[1]*b[1]
  return [-(a[1]+b[1])/den,(a[0]+b[0])/den]
}
const loose=new Set(['metal','lamp','marks','leaf','trim'])
function surface(maps){
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:maps.aggregate||null,roughness:.84})
  mat.customProgramCacheKey=()=> 'hhb-tiles'
  mat.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec2 tile=vMapUv*vec2(2.0,2.0);
        vec2 aa=max(vec2(.0003),fwidth(tile));
        vec2 gap=.5-abs(fract(tile)-.5);
        float seam=1.-min(smoothstep(.004,.008+aa.x,gap.x),smoothstep(.004,.008+aa.y,gap.y));
        float grain=texture2D(map,vMapUv*.59).r;
        float change=fract(sin(dot(floor(tile),vec2(13.143,75.412)))*492.71);
        float mask=1.-smoothstep(.2,.6,max(aa.x,aa.y));
        diffuseColor.rgb*=.84+.48*grain+(.067*change-.39*seam)*mask;
      #endif
    `)
  }
  return mat
}
function build(scene,campus,maps){
  const solid=new T.Group(),detail=new T.Group()
  solid.name='Hung Hom Bay / walkable'
  detail.name='Hung Hom Bay / fittings'
  const mats={
    tile:surface(maps),metal:satin(maps),
    lamp:new T.MeshBasicMaterial({vertexColors:true}),
    glass:new T.MeshStandardMaterial({vertexColors:true,roughness:.22,metalness:.25}),
    marks:new T.MeshLambertMaterial({vertexColors:true}),
    bark:new T.MeshLambertMaterial({vertexColors:true,map:maps.bark||null}),
    leaf:new T.MeshLambertMaterial({vertexColors:true,map:maps.banyan||null,alphaTest:.43,side:T.DoubleSide}),
    trim:new T.MeshStandardMaterial({vertexColors:true,map:maps.concrete||null,roughness:.81}),
    stone:new T.MeshStandardMaterial({vertexColors:true,map:maps.stone||null,roughness:.8}),
    shell:new T.MeshStandardMaterial({vertexColors:true,map:maps.concrete||null,roughness:.82}),
    rail:new T.MeshStandardMaterial({vertexColors:true,metalness:.15,roughness:.45}),
    road:new T.MeshStandardMaterial({vertexColors:true,map:maps.asphalt||null,roughness:.92})
  }
  const layers={}
  const zone={layer:name=>layers[name]??=new Batch()}
  function flush(){
    for(const [name,layer] of Object.entries(layers)){
      const mat=mats[name]
      mat.side=T.DoubleSide
      if(!mat.name)mat.name='Bay / '+name
      layer.flush(loose.has(name)?detail:solid,mat,'HHB / '+name)
    }
    signGroup(detail)
    scene.add(detail)
    campus.add(solid)
  }
  function row(a,b){
    const n=length(a,b),[dx,dz]=frame(a,b)
    const at=(u,h,v)=>V(a[0]+u*dx-v*dz,a[1]+(b[1]-a[1])*u/n+h,a[2]+u*dz+v*dx)
    return new Bay(zone,n,at)
  }
  function sign(strip,u,y,text,w,h,bg=0x23475d){
    const q=strip.at(u,y,0),l=strip.at(u,0,1).sub(strip.at(u,0,0)),f=strip.at(u+1,0,0).sub(strip.at(u,0,0))
    f.y=0
    const anchor=(x,dy,d)=>q.clone().addScaledVector(l,x).addScaledVector(f,-d).add(V(0,dy,0))
    strip.box('metal',u,y,0,.083,h,w,bg)
    strip.box('metal',u,y+h*.5,0,.099,.036,w+.03,chrome)
    lettering(detail,text,w-.22,h*.52,(x,h,d)=>anchor(x,h,d+.048),0xfffee8,12,.007)
  }
  return {row,zone,flush,sign,detail}
}

function path(site,route,style){
  const {zone,row}=site
  const bridge=style==='bridge',last=style==='link',wide=style==='street'
  const widths=route.map((_,i)=>last?1.73:wide?2.08:i<4?2.49:i===4?2.12:1.78)
  const joints=route.map((_,i)=>joint(route,i))
  const corners=route.map(([x,y,z],i)=>(h,w)=>V(x+w*joints[i][0],y+h,z+w*joints[i][1]))
  for(let i=0;i<route.length-1;i++){
    const a=route[i],b=route[i+1],s=row(a,b),L=s.length
    const w=widths[i],v=widths[i+1]
    const p=corners[i],q=corners[i+1]
    const covered=!wide
    const side=(mat,h,x,j,y,c)=>{
      zone.layer(mat).face(p(h,x*w),p(j,y*w),q(j,y*v),q(h,x*v),c,[0,x*w,0,y*w,L,y*v,L,x*v])
    }
    const floor=wide?0xd9c1a8:last?0xdac4ac:0xcacdc4
    if(wide&&i===6)side('road',0,-1,0,1,0x848488)
    else side('tile',0,-1,0,1,floor)
    side('shell',-.42,1,-.42,-1,0xb6bab0)
    const count=Math.max(1,Math.round(L/(wide?6.2:4.66)))
    const step=L/count
    for(const sign of [-1,1]){
      side('shell',-.42,-sign,0,-sign,0xb3b8b3)
      if(!covered)continue
      side('stone',0,sign,.163,sign,0xd1d3cf)
      side('stone',.163,sign,.163,sign*.914,0xc3c9c5)
      side('stone',.163,sign*.914,0,sign*.914,0xbabfb7)
      for(const h of [.34,.73,1.16]){
        const z=sign*.935
        side('rail',h-.03,z,h+.03,z,chrome)
        side('rail',h+.03,z,h+.03,z-sign*.027,0xe4ebea)
        side('rail',h+.03,z-sign*.027,h-.03,z-sign*.027,0x93a6ab)
      }
    }
    if(covered){
      for(const sign of [-1,1]){
        const crown=last?3.21:2.94
        side('metal',crown,0,crown-.36,1.04*sign,last?0xc5d3c9:green)
        side('shell',crown-.2,0,crown-.54,1.04*sign,0xe4e7e3)
        side('metal',crown-.55,1.04*sign,crown-.36,1.04*sign,0x88adb0)
        side('metal',crown-.36,1.04*sign,crown-.30,1.04*sign,0x426868)
      }
      for(let k=0;k<count;k++){
        const u=(k+.5)*step
        const half=w+(v-w)*u/L
        if(L>3){
          s.box('metal',u,2.38,0,.115,.165,half*2,green)
          for(const r of [-1,1]){
            const z=half*r*.52
            s.box('metal',u,2.39,z,step,.063,.07,0x789497,'FLDB')
            s.box('metal',u,2.41,z*.3,step,.057,.045,chrome,'FLDB')
          }
          s.box('metal',u,2.25,0,1.77,.11,.21,0x899a9e)
          s.box('lamp',u,2.18,0,1.69,.032,.148,0xfff6ce,'DFB')
          for(const sign of [-1,1]){
            const z=sign*(half-.16)
            s.box('rail',u,1.32,z,.16,2.51,.16,last?0x933a3c:green,'FLRB')
            s.box('metal',u,.205,z,.23,.171,.24,0x7f898b)
            s.box('metal',u,2.28,z*.91,.196,.36,.35,green)
            for(let j=1;j<=3;j++){
              const x=u+j*step/4
              if(x>L-.35)continue
              s.box('metal',x,.66,sign*(w+(v-w)*x/L)*.934,.035,.98,.035,0x82979a,'FLRB')
            }
          }
          if(bridge&&a[1]>7&&k%4===1&&i!==2){
            s.box('shell',u,-(a[1]-3)*.5-.55,0,1.18,a[1]-3,1.66,0xb2b5b0)
            s.box('shell',u,-.87,0,1.45,.9,half*1.56,0xc4c5bd)
          }
        }
      }
      if(last){
        const tones=[0xdd7758,0xd59464,0xc09164,0x6e8e8f,0x50858c,0xce7260,0x954549]
        for(let j=0;j<Math.floor(L/1.1);j++)for(const sign of [-1,1]){
          s.box('rail',j*1.1+.55,1.76,sign*1.65,1.08,1.14,.051,tones[j%tones.length],'FB')
        }
      }
    }
    if(wide&&i===6)continue
    side('marks',.009,-.052,.009,.052,0xe1b85c)
    for(const sign of [-1,1])side('marks',.013,sign*.021,.013,sign*.031,0xeecf88)
    if(bridge&&i===1)site.sign(s,L*.34,2.09,'Hung Hom Bay Campus',3.2,.395)
    if(bridge&&i===3)guide(site,s,L-5,1)
    if(bridge&&i===7)guide(site,s,L-5,0)
    if(last&&i===0)site.sign(s,L-3.2,2.12,'Hung Hom Bay Campus',2.9,.445,0x79282f)
  }
}
function guide(site,s,u,turn,z=0,height=2.11){
  const y=height
  s.box('rail',u,y,z,.078,.53,1.54,0x14574f)
  for(const d of [-1,1])s.box('metal',u,y+d*.26,z,.092,.027,1.59,chrome)
  lettering(site.detail,'HHB',.8,.248,(x,h,d)=>s.at(u-.041-d,y+h,z+x-.215),0xfffee9,18,.005)
  const point=(x,h)=>s.at(u-.048,y+(turn?1:0)*h+(turn?0:x),z+.445+(turn?turn*x:h))
  const face=(a,b,c,d)=>site.zone.layer('marks').face(point(...a),point(...b),point(...c),point(...d),0xfffee9)
  face([-.165,-.032],[.1,-.032],[.1,.032],[-.165,.032])
  for(const side of [-1,1]){
    face([.069,0],[-.031,.092*side],[.023,.146*side],[.169,0])
  }
}
function wayfinding(site){
  for(const [i,turn,offset] of [[3,1,2.8],[5,-1,2.5],[6,1,.35],[9,0,4.3],[10,-1,2.1],[12,0,2.85]]){
    const s=site.row(pavement[i],pavement[i+1])
    const z=i===6?-2.28:turn===-1?1.72:-1.72,u=s.length-offset
    s.post('rail',u,1.15,z,.051,2.3,0x758486,9)
    s.post('metal',u,.14,z,.092,.28,0x536265,9)
    guide(site,s,u-.089,turn,z,2.14)
    if(i===9||i===12){
      const name=i===9?'Hung Lai Road':'Hung Lok Road'
      s.box('rail',u-.09,1.65,z,.067,.32,1.75,0xf1f1e8)
      lettering(site.detail,name,1.54,.146,(x,h,d)=>s.at(u-.13-d,1.65+h,z+x),0x172330,7,.005)
    }
    if(i===5||i===6){
      s.box('rail',u,1.58,z,.24,.54,.241,0x2c3235)
      for(const j of [-1,1])s.box('lamp',u-.124,1.58+j*.113,z,.025,.12,.113,j>0?0x6e5341:0x9dfa9f)
    }
  }
  const [a,b]=stair
  const s=site.row([a[0],b[1],a[2]],b)
  guide(site,s,s.length+1.38,1)
  for(const r of [-1,1])s.box('metal',s.length+1.44,2.54,r*.58,.063,.79,.05,chrome)
}
function footbridgeStairs(site){
  const [a,b]=stair
  const s=site.row([a[0],a[1],a[2]],[b[0],a[1],b[2]])
  const count=32,rise=(b[1]-a[1])/count
  const run=(s.length-2.65)/count,level=k=>k*rise
  const t=k=>run*k+(k>=16?1.2:0)
  for(let i=0;i<count;i++){
    const l=t(i),r=l+run
    s.box('stone',(l+r)*.5,level(i+1)-.245,0,run,.49,2.96,0xd3d1c8,'TFLBD')
    s.box('marks',l+.036,level(i+1)+.005,0,.059,.011,2.84,0xefd583,'T')
    s.box('marks',l+.084,level(i+1)+.005,0,.021,.011,2.84,0x626565,'T')
  }
  s.box('tile',t(16)-.6,level(16)-.245,0,1.2,.49,2.96,0xcecdc0)
  s.box('tile',t(32)+1.485,level(32)-.245,0,2.97,.49,3.05,0xcecdc0)
  for(const sign of [-1,1]){
    for(const k of [0,16]){
      const a=t(k),b=a+16*run,z=sign*1.46
      for(const height of [.28,.8,1.08]){
        const p=s.at(a,level(k)+height,z),q=s.at(b,level(k+16)+height,z)
        const strip=site.row(p.toArray(),q.toArray())
        strip.box('rail',strip.length/2,0,0,strip.length,.065,.065,chrome)
        if(k===0||sign<0)s.box('rail',b+.59,level(k+16)+height,z,1.18,.065,.065,chrome)
      }
      for(let j=0;j<17;j+=4)s.box('rail',a+run*j,level(k+j)+.49,z,.066,1.16,.075,0x9aabb1)
    }
  }
  s.box('rail',s.length+.49,level(32)+.61,-1.36,3.81,1.22,.145,0x8e3d38)
  s.box('rail',s.length+1.52,level(32)+.59,0,.16,1.18,2.85,0xa45442)
  s.box('metal',s.length+.03,level(32)+3,0,3.22,.18,3.57,0x95a6a6)
  for(const h of [0,1])s.box('metal',s.length+1.46,level(32)+1.64,h*2.86-1.43,.156,3.1,.156,red)
}

function stream(site,a,b,width,split){
  const s=site.row(a,b),L=s.length
  s.box('road',L*.5,-.26,0,L+.18,.52,width,0x848488,'TFLRB')
  const n=Math.ceil(L/6)
  for(const side of [-1,1]){
    s.box('marks',L*.5,.014,side*(width*.5-.41),L,.02,.122,0xf9e39b,'T')
    if(width>10)for(let k=0;k<n;k++)s.box('marks',(k+.5)*L/n,.018,side*width*.25,2.1,.02,.11,0xe6e4d8,'T')
  }
  if(split)s.box('marks',L*.5,.016,0,L,.024,.137,0xeae7d8,'T')
}
function roads(site){
  const ways=[
    [17,[[463,4.32,-185],[515,4.32,-155],[554,4.66,-136],[601,4.7,-107],[637,4.69,-82],[676,4.65,-47]]],
    [12,[[639,4.61,-81],[614,4.58,-52],[594,4.42,-35],[578,4.35,-24],[538,4.27,0],[520,4.24,8],[487,4.24,20]]],
    [10.5,[[520,4.26,8],[530,4.34,25],[562,4.3,87],[580,4.34,134]]],
    [18,[[395,4.86,-143],[431,4.6,-97],[454,4.46,-51],[468,4.42,8],[472,4.49,77]]]
  ]
  for(const [width,points] of ways){
    for(let i=1;i<points.length;i++)stream(site,points[i-1],points[i],width,true)
  }
  const zebra=site.row(pavement[6],pavement[7])
  for(let j=0;j<11;j++)zebra.box('marks',.6+j*1.31,.019,0,.64,.019,3.76,0xf7e493,'T')
  for(const i of [5,7,8,9,10,11,12]){
    const a=pavement[i],s=site.row(a,pavement[i+1])
    for(let k=0;k<s.length-3;k+=8){
      s.box('rail',k+.5,.45,-1.83,.12,.92,.12,0x797e80)
      s.box('marks',k+.5,.71,-1.83,.125,.19,.125,0xe0bc6a)
    }
  }
  for(const [i,direction] of [[0,1],[1,1],[2,1],[3,1],[8,-1],[9,-1],[10,-1],[12,1]]){
    const s=site.row(pavement[i],pavement[i+1])
    const z=2.44*direction
    for(let u=4.1;u<s.length-3.4;u+=8.2){
      s.box('stone',u,-.26,z,5.78,1.14,.73,0xac9d8d,'FLRB')
      s.box('trim',u,.31,z,5.94,.099,.81,0xddd5c4)
      s.box('bark',u,.374,z,5.69,.084,.57,0x645644,'T')
      for(let j=0;j<21;j++){
        const r=u-2.68+j*.27,d=(j%2===0?1:-1)*.31
        const height=.87+.13*Math.sin(j*i+u)
        const v=(x,y,h)=>s.at(r+x,y,z+h)
        site.zone.layer('leaf').face(v(-.55,.38,-d),v(.55,.38,d),v(.4,height,-d),v(-.4,height,d),0xd9e9b3,[0,0,1,0,1,1,0,1])
      }
    }
  }
  const trees=[
    [539,-108],[548,-105],[562,-99],[574,-90],[585,-83],[593,-74],
    [596,-67],[599,-70],[584,-39],[572,-34],[560,-27],[552,-21],[540,-14],
    [527,-5],[510,3],[499,9],[507,23],[496,28],[559,61],[566,77],[559,102],
    [449,-50],[442,-46],[419,-57],[395,-36],[391,-19],[383,-9],[377,-24],[412,-62]
  ]
  for(const [i,[x,z]] of trees.entries()){
    const s=site.row([x,3.84,z],[x+1,3.84,z])
    const H=4.1+(i%7)*.32
    s.post('bark',0,H/2,0,.223,H,0x8f7762,7,.136)
    for(let j=0;j<11;j++){
      const angle=j*2.4+i*1.21,radius=1.55*Math.sin(Math.PI*(j+.3)/11),w=2.1
      const t=j/10,ct=Math.cos(angle),st=Math.sin(angle)
      const at=(u,h,r)=>s.at(ct*(radius+r)-st*u,H-.9+t*2.5+h,st*(radius+r)+ct*u)
      site.zone.layer('leaf').face(at(-w,-1,1),at(w,-1,1),at(w,1.66,-1),at(-w,1.66,-1),
        [0xecf9c3,0xc9dec7,0xedfad3][(j+i)%3],[0,0,1,0,1,1,0,1])
    }
  }
  for(const i of [1,3,5,7,9,10,11]){
    const s=site.row(pavement[i],pavement[i+1])
    const at=Math.min(s.length*.5,8.3)
    s.post('rail',at,3.18,1.82,.095,6.36,0x989e98,8,.07)
    s.box('metal',at,6.21,1.04,.114,.128,1.66,chrome)
    s.box('metal',at,6.15,.24,.282,.126,.81,coal)
    s.box('lamp',at,6.073,.24,.245,.018,.74,0xfff7d1,'D')
  }
}
function royalPeninsula(site){
  const way=[[588.4,10.46,-50.7],[614.7,10.07,-30.8],[661.9,10.07,5.3]]
  for(let i=0;i<2;i++){
    const s=site.row(way[i],way[i+1]),L=s.length
    s.box('shell',L*.5,-.37,0,L,.74,5.24,0xcccac0)
    for(const sign of [-1,1]){
      s.box('rail',L*.5,.64,sign*2.55,L,1.28,.15,0x869d9e)
      s.box('metal',L*.5,3.27,sign*1.3,L,.23,2.76,0x718f99)
      for(let u=1;u<L;u+=5.25)s.box('rail',u,1.63,sign*2.53,.14,3.28,.18,green)
    }
    s.box('shell',L*.74,-3.23,0,1.2,6.46,2.72,0xc3c4bb)
  }
  const walls=[[488,-112],[517,-107],[548,-91],[575,-70],[589,-53]]
  for(let j=1;j<walls.length;j++){
    const a=walls[j-1],b=walls[j],s=site.row([a[0],0,a[1]],[b[0],0,b[1]]),L=s.length
    s.box('shell',L*.5,6.68,2.2,L+.05,7.22,4.54,0xcdba9d)
    s.box('stone',L*.5,10.3,2,L+.12,.46,5.54,0xaba192)
    for(let i=0;i<L;i+=3.2)s.box('trim',i,6.73,-.21,.36,6.77,.35,0xbb9a82)
    for(const h of [4.84,8.44,9.95,11.1])s.box('metal',L*.5,h,-.25,L,.12,.18,0x756960)
    for(let i=0;i<L;i+=1.72)s.box('metal',i,10.72,-.25,.07,.9,.08,coal)
  }
}
function campusFront(site){
  const wing=site.row([519.45,0,78.1],[512.8,0,30.03])
  const w=wing.length
  wing.box('stone',w/2,9.67,-10.1,w,11.14,20.2,0x61635f)
  wing.box('shell',w/2,23.54,-10.1,w,16.6,20.2,0xa9674c)
  wing.box('shell',w/2,31.9,-10.1,w+.24,.35,20.6,0xb4ab9c)
  wing.box('shell',w-6.1,34.4,-10.1,11.2,4.9,18.9,0x795448)
  wing.box('stone',w-6.1,36.98,-10.1,11.56,.27,19.3,0xbdb9ab)
  wing.box('glass',w/2,17.74,.116,w-1,4.52,.17,0x617979,'F')
  for(let i=0;i<37;i++)wing.box('metal',.75+i*(w-1.5)/36,17.74,.23,.09,4.63,.14,0x899797,'FLR')
  for(let i=0;i<19;i++)for(const h of [22.44,27.75]){
    const u=(i+.5)*w/19
    wing.box('glass',u,h,.037,.87,2.28,.035,0x2e3f48,'F')
    wing.box('metal',u,h,.118,.83,.065,.16,0x746965,'FT')
    wing.box('trim',u,h-1.16,.1,1.07,.123,.22,0x837873,'FT')
  }
  for(const h of [20.12,24.88,30.56])wing.box('trim',w*.5,h,.06,w,.112,.15,0x865543,'FT')
  for(let u=1;u<w;u+=2.57)wing.box('trim',u,25.9,.05,.045,11.44,.1,0x775649,'FLR')
  for(let k=0;k<18;k++){
    const u=(k+.5)*w/18
    wing.box('trim',u,7,.07,.102,5.86,.17,0x848581,'FLR')
    if(u>18&&u<36)continue
    wing.box('glass',u,11.87,.041,2.39,3.33,.046,0x394951,'F')
    for(let i=0;i<7;i++)wing.box('metal',u,10.53+i*.44,.13,2.46,.11,.165,0x687273,'FT')
  }
  const lobby=27.16
  wing.box('tile',lobby,9.863,2.45,16.2,.478,5,0xc1b6a8)
  wing.box('shell',lobby,14.79,2.65,16.66,.46,5.65,0xaaada6)
  wing.box('metal',lobby,14.52,5.35,16.92,.43,.31,0x7a4340)
  wing.box('glass',lobby,12.26,.21,14.26,4.22,.22,0x34515c)
  for(const u of [-6,-4.5,-3,-1.5,0,1.5,3,4.5,6])wing.box('rail',lobby+u,12.26,.38,.089,4.27,.13,chrome)
  for(const y of [10.38,12.86,14.27])wing.box('rail',lobby,y,.36,14.38,.099,.18,chrome)
  for(const s of [-1,1]){
    wing.box('rail',lobby+s*.17,11.28,.538,.062,.78,.071,0xd7ccad)
    wing.post('rail',lobby+s*6.9,9.7,4.37,.26,9.84,0x878b88,12)
    wing.box('stone',lobby+s*7.4,10.44,2.43,1.01,.69,4.73,0x7f8580)
    wing.box('rail',lobby+s*7.4,11.16,2.43,.09,.81,4.66,0x849395)
    wing.box('rail',lobby+s*5.15,10.72,4.94,4.4,1.27,.14,0x8a9e9b)
    wing.box('lamp',lobby+s*3.33,14.52,2.42,4.51,.06,.23,0xffeeba)
  }
  const name=(text,y,width,h,color,depth)=>lettering(site.detail,text,width,h,(x,dy,z)=>wing.at(lobby+x,y+dy,depth+z),color,8,.022)
  wing.box('metal',lobby,13.55,.52,13.8,1.07,.15,0x79282f)
  name('Hung Hom Bay Campus',13.55,10,.58,0xfff8e2,.61)
  name('HHB',14.54,1.19,.22,0xfffdf9,5.53)
  const tower=site.row([506.4,0,86.86],[537.61,0,69.24])
  const L=tower.length,D=35.5
  tower.box('stone',L*.5,9.73,D*.5,L,11.1,D,0x5c6464)
  tower.box('shell',L*.5,52.97,D*.5,L,75.38,D,0xa3624b)
  const levels=[[15.28,20.59,1],[20.59,38.63,0],[38.63,45.52,1],[45.52,59.46,0],[59.46,67.34,1],[67.34,84.61,0],[84.61,90.61,1]]
  const corners=[tower.at(0,0,0),tower.at(0,0,D),tower.at(L,0,D),tower.at(L,0,0)]
  for(let j=0;j<4;j++){
    const s=site.row(corners[j].toArray(),corners[(j+1)%4].toArray())
    const W=s.length
    for(let k=0;k<10;k++){
      const u=(k+.5)*W/10
      s.box('trim',u,9.73,.133,.3,11.02,.319,0x7c7f7b,'FLR')
      s.box('glass',u+1.64,7.04,.045,2.67,3.38,.068,0x253941,'F')
      for(let v=0;v<4;v++)s.box('metal',u+1.64,6.1+.66*v,.176,2.71,.149,.268,0x718182,'FTD')
    }
    s.box('metal',W/2,10.14,.15,W,.24,.38,0x424445)
    for(const [y0,y1,glazed] of levels){
      const h=y1-y0,m=(y0+y1)*.5
      if(glazed){
        s.box('glass',W*.5,m,.17,W,h,.17,0x50717d,'F')
        for(let i=0;i<=20;i++)s.box('metal',i*W/20,m,.305,.073,h,.187,0x779196,'FLR')
        for(let y=y0+1.73;y<y1;y+=1.73)s.box('metal',W*.5,y,.31,W,.078,.19,0x889ea0,'FT')
      }else{
        const rows=Math.round(h/4.38)
        for(let k=0;k<rows;k++){
          const y=y0+(k+.5)*h/rows
          for(let i=0;i<16;i++){
            const u=W*(i+.5)/16
            const color=[0x293c45,0x364849,0x273841,0x3b4a51,0x4f5d63][(13*i+3*k+j)%5]
            s.box('glass',u,y,.048,.876,2.43,.07,color,'F')
            s.box('metal',u,y+.45,.106,.9,.056,.091,0x535655,'FT')
            s.box('trim',u,y-1.243,.108,1.035,.132,.27,0x765544,'FT')
          }
        }
        for(let i=0;i<=16;i++)s.box('trim',i*W/16,m,.052,.072,h,.145,0x895338,'FLR')
      }
      s.box('metal',W*.5,y0,.101,W+.18,.18,.68,0xc3b4a1,'FTD')
    }
    if(j===3||j===2){
      s.box('metal',W*.72,80.28,.31,9.81,8.62,.38,0xdbd9cf)
      lettering(site.detail,'PolyU',7.65,2.09,(u,h,z)=>s.at(W*.72+u,80.28+h,.52+z),red,4,.091)
    }
  }
  tower.box('stone',L*.5,90.83,D*.5,L+.74,.51,D+.74,0x989b95)
  tower.box('shell',L*.54,95.15,D*.55,19.6,8.2,19.3,0xabc0c1)
  for(let i=0;i<10;i++)tower.box('metal',L*.54+(i-4.5)*1.97,99.34,D*.55,.19,.52,19.82,0xcdd0cd)
  for(const s of [-1,1])for(let k=0;k<5;k++){
    const u=5+k*6.37
    tower.box('metal',u,92.27,D*.5+s*14.1,3.81,2.42,2.81,0xa3a9a7)
    tower.post('metal',u,93.57,D*.5+s*14.1,1.18,.2,0x555d61,10)
  }
}
export function hhb(scene,campus,maps={}){
  const site=build(scene,campus,maps)
  path(site,deck,'bridge')
  path(site,pavement,'street')
  const [a,b]=link,step=1.49/length(a,b)
  path(site,[[a[0]+step*(b[0]-a[0]),a[1],a[2]+step*(b[2]-a[2])],...link.slice(1)],'link')
  footbridgeStairs(site)
  wayfinding(site)
  roads(site)
  royalPeninsula(site)
  campusFront(site)
  site.flush()
}
