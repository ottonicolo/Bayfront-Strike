import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {Matrix4,ShaderLib,Mesh,PerspectiveCamera,Raycaster,Texture,Vector3} from 'three'
import {animalNames,portraitPoint} from '../src/animal-head.js'
import {hatMounts} from '../src/animal-gear.js'
import {forms} from '../src/animal-forms.js'
import {bodyWidth} from '../src/animal-outfit.js'
import {maps} from '../src/maps.js'
import {animalArm,animalPose} from '../src/animal-poses.js'
import {createFrames} from '../src/frames.js'
import {mirrorLens,mirrorDistance} from '../src/fitting.js'
import {humans,species} from '../src/species.js'
import {looks,starter} from '../src/wardrobe.js'

const actor=id=>({
  id,alive:true,team:id%2,position:new Vector3(),yaw:0,pitch:0,grounded:true,speed:0,crouch:0,
  weapon:'rifle',reload:0,draw:1,hit:8,fire:8,moveX:0,moveZ:0
})
const mesh=(f,name)=>f.group.getObjectByName(name)
const active=(f,pattern)=>f.group.children.filter(m=>m.visible&&pattern.test(m.name))
const count=(f,pattern)=>active(f,pattern).reduce((sum,m)=>sum+m.count,0)
function model(m,id=0){
  const M=new Matrix4()
  m.getMatrixAt(id,M)
  return M
}

const levels=[['Close ',3,.002],['',20,.006],['Distant ',52,.014]]
const closed={
  fox:[[694,618,76,29,-.4]],
  sheep:[[338,484,68,31,0],[659,484,68,31,0]],
  lion:[[363,365,56,26,0],[637,365,56,26,0]]
}
const marks=id=>[...forms[id].eyes,...(closed[species[id]]??[])]
const paws=/[Pp]aw |Raised fist |Peace sign/
const linked=m=>{
  const shader={...ShaderLib.standard,uniforms:{}}
  m.material.onBeforeCompile(shader)
  return shader
}
const attachment=(m,i=0)=>new Vector3().setFromMatrixPosition(model(m,i))

test('All 36 head meshes retain distinct silhouettes, view coordinates, eyelids and normal vectors',()=>{
  assert.equal(humans,8)
  assert.equal(animalNames.length,12)
  assert.equal(forms.length,12)
  assert.deepEqual(animalNames.map(n=>n.replace(' ','-')),species)
  const f=createFrames(1),signatures=new Set(),lengths=new Map()
  const inCell=v=>v>.009&&v<.991
  const point=new Vector3(),axis=new Vector3(),root=new Vector3()
  try{
    for(const [prefix] of levels)for(const [id,name] of animalNames.entries()){
      const pet=mesh(f,prefix+'Animal '+name),g=pet.geometry
      const {position:p,normal,uv,views,layers,groom}=g.attributes
      assert.ok(pet.isInstancedMesh&&pet.material.isMeshStandardMaterial,pet.name)
      assert.ok(g.index.count%3===0&&g.index.array.every(i=>i<p.count))
      assert.ok(g.index.count>0&&g.index.count<(lengths.get(id)??Infinity),pet.name)
      lengths.set(id,g.index.count)
      assert.equal(p.itemSize,3)
      assert.equal(normal.itemSize,3)
      assert.equal(normal.count,p.count)
      for(const [a,size] of [[uv,2],[views,4],[layers,4],[groom,4]]){
        assert.equal(a.itemSize,size,pet.name)
        assert.equal(a.count,p.count,pet.name)
        assert.ok(a.normalized,pet.name)
        assert.ok(a.array.every(Number.isFinite),pet.name)
      }
      let front=0,side=0,back=0,tips=0,bend=0,gloss=0
      const eyes=new Set(),shape=[p.count]
      const col=id%3,row=Math.floor(id/3)
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i)
        assert.ok(point.lengthSq()<.25,pet.name)
        if(i%17===0)shape.push(point.x,point.y,point.z)
        assert.ok(Math.abs(axis.fromBufferAttribute(normal,i).lengthSq()-1)<.0001,pet.name)
        assert.ok(inCell(uv.getX(i)*3-col)&&inCell((1-uv.getY(i))*4-row),pet.name+' front')
        assert.ok(inCell(views.getX(i)*6-2*col)&&inCell((1-views.getY(i))*4-row),pet.name+' side')
        assert.ok(inCell(views.getZ(i)*6-2*col-1)&&inCell((1-views.getW(i))*4-row),pet.name+' rear')
        if(layers.getX(i)<.1&&layers.getY(i)<.1)front++
        if(layers.getX(i)>.9&&layers.getY(i)<.1)back++
        if(layers.getY(i)>.4)side++
        if(layers.getW(i)>.1)gloss++
        if(layers.getZ(i)>.5)eyes.add(Math.sign(point.x))
        if(groom.getY(i)>.5)bend++
        if(groom.getZ(i)>.99){
          tips++
          assert.ok(i>=2&&groom.getX(i)>.9,pet.name)
          root.fromBufferAttribute(p,i-2).lerp(axis.fromBufferAttribute(p,i-1),.5)
          const length=point.distanceTo(root)
          assert.ok(length>.0002&&length<.012,pet.name+' strand '+length)
        }
      }
      assert.ok(front>p.count*.18&&back>p.count*.15&&side>p.count*.017,pet.name)
      assert.ok(gloss&&bend,pet.name)
      const open=forms[id].eyes.map(([u])=>Math.sign(forms[id].center[0]-u))
      assert.deepEqual(eyes,new Set(open),pet.name)
      assert.equal(marks(id).length,2,name)
      assert.ok(prefix==='Close '?tips>=1000:tips===0,pet.name+' '+tips)
      signatures.add(shape.join())
    }
    assert.equal(signatures.size,36)
  }finally{f.dispose()}
})

test('Changing headgear preserves the species, body width, outfit and three distance tiers',()=>{
  assert.equal(bodyWidth.length,animalNames.length)
  assert.equal(new Set(bodyWidth).size,animalNames.length)
  const f=createFrames(1),a=actor(0),viewer=new Vector3(0,1.6,0)
  try{
    for(const [prefix,z] of levels)for(const [id,name] of animalNames.entries()){
      const face=humans+id,pet=mesh(f,prefix+'Animal '+name)
      viewer.z=z
      for(let head=0;head<8;head++){
        const look={...looks[id*8+head],head,face}
        f.update([a],.9,1/120,[look],viewer)
        assert.equal(pet.count,1)
        assert.equal(count(f,/Animal hat/),Number(head!==0))
        assert.equal(count(f,/Animal /),head?2:1)
        assert.equal(count(f,/Helmet|Face shield|Tied hair|Peace sign|Chest|Pelvis/),0)
        assert.equal(count(f,/Jacket/),1)
        assert.equal(count(f,/Scarf/),1)
        assert.equal(count(f,/Puff sleeve|Cuff sleeve/),4)
        assert.equal(count(f,/Joggers|Knees|Trainers/),6)
        const jacket=active(f,/Jacket/)[0]
        assert.ok(jacket.name.startsWith(prefix+'Jacket'))
        const scale=new Vector3().setFromMatrixScale(model(jacket))
        const size=new Vector3(1.061*bodyWidth[id],1,1.041*bodyWidth[id])
        assert.ok(scale.distanceTo(size)<1e-5,jacket.name+' '+name)
        assert.ok(model(active(f,/Scarf/)[0]).equals(model(jacket)),name+' scarf attachment')
        assert.equal(pet.geometry.attributes.outfit.getZ(0),face)
        assert.equal(jacket.geometry.attributes.outfit.getX(0),look.dye)
        assert.equal(jacket.geometry.attributes.outfit.getY(0),look.fx)
        assert.ok(model(pet).determinant()>.75)
        if(!head)continue
        const hat=mesh(f,prefix+'Animal hat '+head)
        assert.equal(hat.count,1)
        assert.equal(hat.geometry.attributes.outfit.getZ(0),face)
        assert.equal(hat.geometry.attributes.outfit.getY(0),look.fx)
        assert.ok(model(hat).determinant()>0,hat.name)
        assert.ok(attachment(pet).distanceTo(attachment(hat))<.36,name+' '+hat.name)
      }
    }
  }finally{f.dispose()}
})

test('Texture landmarks remain on the face as the head mesh changes resolution',()=>{
  const f=createFrames(1),ray=new Raycaster(),forward=new Vector3(0,0,1)
  try{
    for(const [prefix,,limit] of levels)for(const [id,name] of animalNames.entries()){
      const pet=mesh(f,prefix+'Animal '+name),surface=new Mesh(pet.geometry,pet.material)
      const {layers}=pet.geometry.attributes
      for(const [eye,[u,v]] of marks(id).entries()){
        const site=portraitPoint(id,u,v),label=pet.name+' eye '+eye
        ray.set(new Vector3(site.x,site.y,-.9),forward)
        const hit=ray.intersectObject(surface,false)[0]
        assert.ok(hit&&hit.point.distanceTo(site)<limit,label)
        const x=(hit.uv.x*3-id%3)*1024,y=((1-hit.uv.y)*4-Math.floor(id/3))*1024
        const error=Math.hypot(x-10-1.004*u,y-10-1.004*v)
        assert.ok(error<(prefix==='Distant '?.5:.1),label+' atlas offset '+error)
        const layer=channel=>['a','b','c'].reduce((sum,key,i)=>
          sum+layers.getComponent(hit.face[key],channel)*hit.barycoord.getComponent(i),0)
        assert.ok(layer(0)<.01&&layer(1)<.01,label)
        const open=eye<forms[id].eyes.length
        assert.ok(open?layer(2)>.7&&layer(3)>.7:layer(2)<.01&&layer(3)<.01,label)
      }
    }
  }finally{f.dispose()}
})

test('The released portraits retain pupils, lashes, catchlights, closed lids and open mouths',async()=>{
  const atlas=name=>sharp(readFileSync(new URL('../site/materials/'+name+'.webp',import.meta.url)))
  const {data,info}=await atlas('muzzles').raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[3072,4096,3])
  function detail(id,[u,v,w,h,slope]){
    const centerX=id%3*1024+10+u*1.004,centerY=Math.floor(id/3)*1024+10+v*1.004
    let n=0,bright=0,dark=0,edges=0,sum=0,squared=0,tongue=0
    for(let y=-h;y<=h;y++)for(let x=-w;x<=w;x++){
      if((x/w)**2+(y/h)**2>1)continue
      const i=3*(Math.round(centerY+y+slope*x)*info.width+Math.round(centerX+x))
      const r=data[i],g=data[i+1],b=data[i+2],value=.3*r+.6*g+.1*b
      sum+=value
      squared+=value*value
      if(Math.min(r,g,b)>233)bright++
      if(value<69)dark++
      if(r>155&&r>g*1.6&&b>47)tongue++
      if(Math.abs(g-data[i+4])+Math.abs(g-data[i+1+3*info.width])>15)edges++
      n++
    }
    assert.ok(n>3000&&squared/n-(sum/n)**2>45**2,animalNames[id])
    return {dark:dark/n,bright:bright/n,edges:edges/n,tongue:tongue/n}
  }
  let open=0,lids=0
  for(const [id,name] of animalNames.entries())for(const [eye,mark] of marks(id).entries()){
    const label=name+' eye '+eye
    const {dark,bright,edges}=detail(id,mark)
    assert.ok(dark>.25&&edges>.07,label)
    if(eye<forms[id].eyes.length){
      assert.ok(bright>.006,label)
      open++
    }else{
      assert.ok(bright<.002,label)
      lids++
    }
  }
  assert.deepEqual([open,lids],[19,5])
  const smiles=[]
  for(const [id,form] of forms.entries())if(form.mouth){
    const [x,y,w,h]=form.mouth
    const {dark,tongue}=detail(id,[x,y,w,h,0])
    if(form.tongue){
      assert.ok(tongue<.08&&dark>.29,'Tongue is separate from the dark mouth cavity')
      const f=createFrames(1)
      try{
        for(const [prefix] of levels){
          const part=mesh(f,prefix+'Animal '+animalNames[id])
          const {position,uv,groom}=part.geometry.attributes
          let roots=0,tips=0,pink=0,n=0,low=1
          for(let i=0;i<groom.count;i++){
            if(groom.getW(i)<.72)continue
            const p=3*(Math.floor(uv.getX(i)*info.width)+info.width*Math.floor((1-uv.getY(i))*info.height))
            if(data[p]>142&&data[p]>1.46*data[p+1]&&data[p+2]>42)pink++
            if(groom.getY(i)>.76)tips++
            if(groom.getY(i)<.13)roots++
            low=Math.min(low,position.getY(i))
            assert.ok(position.getZ(i)<-.183,prefix+'tongue depth')
            n++
          }
          assert.ok(roots>5&&tips>5&&pink/n>.63&&low<-.189,prefix+'tongue '+pink+'/'+n)
        }
      }finally{f.dispose()}
    }else assert.ok(tongue>.2&&dark>.12,animalNames[id]+' mouth')
    smiles.push(species[id])
  }
  assert.deepEqual(smiles,['red-panda','dog','rabbit','sheep','lion','tiger'])
})

test('The side and rear atlas has a distinct detailed view in each of its 24 cells',async()=>{
  const file=readFileSync(new URL('../site/materials/manes.webp',import.meta.url))
  const {data,info}=await sharp(file).raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height,info.channels],[3072,2048,3])
  const signatures=new Set()
  for(const [id,name] of animalNames.entries())for(let view=0;view<2;view++){
    const left=(id%3*2+view)*512,top=Math.floor(id/3)*512
    let count=0,sum=0,squared=0
    for(let y=140;y<444;y+=4)for(let x=100;x<412;x+=4){
      const i=3*((top+y)*info.width+left+x)
      const luminance=.3*data[i]+.6*data[i+1]+.1*data[i+2]
      count++
      sum+=luminance
      squared+=luminance*luminance
    }
    assert.ok(squared/count-(sum/count)**2>15**2,name+' view '+view)
    signatures.add(sum)
  }
  assert.equal(signatures.size,24)
})

test('Each fitting animation uses its own head pose and reachable wrist paths',()=>{
  const a=actor(0),frames=createFrames(1),poses=new Set(),silhouettes=new Set()
  const wrists=[]
  a.preview=true
  try{
    for(const [id,name] of animalNames.entries()){
      const face=humans+id,pet=mesh(frames,'Close Animal '+name)
      const look={...starter,face}
      const resting={...animalPose(id,0),wave:0,sway:0}
      const current=[-1,1].map(s=>{
        const point=new Vector3()
        animalArm(resting,s,point,new Vector3(),new Vector3())
        point.x*=s
        return point
      })
      for(const [other,pair] of wrists.entries())for(const swap of [0,1]){
        const d=Math.hypot(current[0].distanceTo(pair[swap]),current[1].distanceTo(pair[1-swap]))
        assert.ok(d>.15,name+' / '+animalNames[other]+' wrist distance '+d)
      }
      wrists.push(current)
      let first
      for(let i=0;i<48;i++){
        const t=i*.19
        const posture=animalPose(id,t)
        silhouettes.add([posture.left,posture.right].sort().join('/'))
        for(const s of [-1,1]){
          const end=new Vector3(),angle=new Vector3(),pole=new Vector3()
          const style=animalArm(posture,s,end,angle,pole)
          const d=end.distanceTo(new Vector3(s*.251*bodyWidth[id],.363,0))
          assert.ok(d>.135&&d<.292+.285,name+' / '+style+' '+d)
          assert.ok(pole.lengthSq()>.15&&angle.toArray().every(Number.isFinite))
        }
        frames.update([a],t,1/60,[look])
        assert.ok(pet.visible&&!frames.muzzle(0))
        const jacket=model(active(frames,/Close Jacket/)[0])
        const skeleton=new Matrix4().extractRotation(jacket).copyPosition(jacket)
        const upper=active(frames,/Close Puff sleeve/)[0],lower=active(frames,/Close Cuff sleeve/)[0]
        const hands=active(frames,paws).map(m=>attachment(m))
        assert.equal(hands.length,2,name)
        assert.equal(upper.count,2)
        assert.equal(lower.count,2)
        for(let j=0;j<2;j++){
          const shoulder=new Vector3((2*j-1)*.251*bodyWidth[id],.471,0).applyMatrix4(skeleton)
          const elbow=new Vector3(0,-.292,0).applyMatrix4(model(upper,j))
          const wrist=new Vector3(0,-.285,0).applyMatrix4(model(lower,j))
          assert.ok(shoulder.distanceTo(attachment(upper,j))<1e-5,name+' shoulder')
          assert.ok(elbow.distanceTo(attachment(lower,j))<1e-5,name+' elbow')
          const index=hands.findIndex(p=>p.distanceTo(wrist)<1e-5)
          assert.notEqual(index,-1,name+' wrist')
          hands.splice(index,1)
        }
        const M=model(pet)
        assert.ok(M.elements.every(Number.isFinite))
        assert.equal(mesh(frames,'Peace sign').visible,name==='red panda')
        if(i===0){
          first=M
          poses.add(M.elements.map(v=>v.toFixed(2)).join())
        }
        if(i===30)assert.notDeepEqual(M,first)
      }
    }
    assert.equal(poses.size,12)
    assert.equal(silhouettes.size,12)
  }finally{frames.dispose()}
})

function gazePoints(id){
  return marks(id).flatMap(([u,v,w,h,tilt])=>[
    [0,0],[-.51,0],[.51,0],[0,-.45],[0,.45]
  ].map(([x,y])=>portraitPoint(id,u+x*w,v+y*h+x*w*tilt)))
}

function sightLines(){
  const ray=new Raycaster(),target=new Vector3(),direction=new Vector3(),proxies=[]
  return (source,sites,head,blockers,label)=>{
    let n=0
    for(const m of blockers)for(let j=0;j<m.count;j++){
      const proxy=proxies[n]??=new Mesh(m.geometry,m.material)
      proxy.geometry=m.geometry
      proxy.material=m.material
      proxy.name=m.name
      m.getMatrixAt(j,proxy.matrixWorld)
      n++
    }
    for(const [i,site] of sites.entries()){
      target.copy(site).applyMatrix4(head)
      ray.set(source,direction.subVectors(target,source).normalize())
      ray.far=source.distanceTo(target)
      for(let j=0;j<n;j++){
        const hit=ray.intersectObject(proxies[j],false)[0]
        if(hit)assert.fail(label+' · sample '+i+' hit '+hit.object.name)
      }
    }
  }
}

test('All seven fitted headgear mounts clear the pupil and lid outlines from both sides and in front',()=>{
  const f=createFrames(1),a=actor(0),check=sightLines(),source=new Vector3(),viewer=new Vector3(0,1.6,0)
  try{
    for(const [id,name] of animalNames.entries()){
      const face=humans+id,sites=gazePoints(id)
      for(const [prefix,z] of levels)for(let head=1;head<8;head++){
        viewer.z=z
        f.update([a],.9,1/120,[{...starter,head,face}],viewer)
        const skull=model(mesh(f,prefix+'Animal '+name)),hats=active(f,/Animal hat/)
        assert.equal(hats.length,1)
        const relative=skull.clone().invert().multiply(model(hats[0]))
        const expected=hatMounts[id]
        assert.ok(relative.elements.every((v,i)=>Math.abs(v-expected.elements[i])<1e-5),name+' mount')
        for(const yaw of [-.46,0,.46]){
          source.set(.96*Math.sin(yaw),.082,-.96*Math.cos(yaw)).applyMatrix4(skull)
          check(source,sites,skull,hats,prefix+name+' · '+yaw)
        }
      }
    }
  }finally{f.dispose()}
})

test('Paws, gloves, headgear and sleeves stay clear of both eyes throughout each fitting gesture',()=>{
  const f=createFrames(1),a=actor(0),check=sightLines(),camera=new Vector3()
  a.preview=true
  try{
    for(const [id,name] of animalNames.entries()){
      const face=id+humans,pet=mesh(f,'Close Animal '+name),sites=gazePoints(id)
      for(const kind of ['face','head','sets']){
        const {angle,zoom,focus}=mirrorLens(face,kind),distance=mirrorDistance(zoom,.87)
        a.yaw=Math.PI+angle
        for(let i=0;i<24;i++){
          const head=i%8
          f.update([a],i*.49,1/60,[{...starter,head,face}])
          const blockers=active(f,/Glove|[Pp]aw |Raised fist |Peace sign|Close (Forearms|Puff sleeve|Cuff sleeve)|Animal hat/)
          const skull=model(pet),offset=skull.elements[12]*.64*Math.max(0,Math.min(1,4.1*(focus-1.31)))
          assert.equal(blockers.reduce((n,m)=>n+m.count,0),head?7:6,name)
          camera.set(offset,focus+distance*.067,distance)
          check(camera,sites,skull,blockers,name+' · '+kind+' · '+i)
        }
      }
    }
  }finally{f.dispose()}
})

test('Switching species never changes in-game aim or arm motion timing',()=>{
  const f=createFrames(1),a=actor(0),eye=new Vector3(0,1.6,2)
  try{
    for(const pitch of [-1,.515,.99])for(const crouch of [0,1])for(const yaw of [-5.21,.71]){
      Object.assign(a,{yaw,pitch,crouch})
      let previous
      for(let face=0;face<humans+species.length;face++){
        f.update([a],1,1/120,[{...starter,face}],eye)
        assert.equal(mesh(f,'Peace sign').visible,false)
        assert.equal(count(f,/Glove /),0)
        const gun=model(mesh(f,'rifle')),tip=f.muzzle(0)
        assert.ok(tip)
        if(previous){
          assert.deepEqual(previous.gun,gun)
          assert.deepEqual(previous.tip,tip)
        }
        previous={gun,tip}
      }
    }
  }finally{f.dispose()}
})

test('The hundred-animal crowd fits the original geometry budgets with one shared portrait material',()=>{
  const f=createFrames(100),cast=Array.from({length:100},(_,i)=>actor(i)),viewer=new Vector3(0,1.62,0)
  const looksOnly=cast.map((_,i)=>({...looks[(37*i)%128],face:humans+i%12}))
  try{
    for(const [range,budget] of [[3,6200000],[20,1450000],[52,310000]]){
      viewer.z=range
      f.update(cast,4.25,1/60,looksOnly,viewer)
      const triangles=active(f,/./).reduce((n,m)=>n+m.count*m.geometry.index.count/3,0)
      assert.ok(triangles<budget,String(triangles))
      const hats=looksOnly.filter(look=>look.head!==0)
      assert.equal(active(f,/Animal /).length,species.length+7)
      assert.equal(count(f,/Animal hat/),hats.length)
      assert.equal(count(f,/Animal /),100+hats.length)
      const pets=active(f,/Animal (?!hat)/)
      assert.equal(new Set(pets.map(m=>m.material)).size,1)
      for(const [id,name] of animalNames.entries()){
        const m=pets.find(p=>p.name.endsWith('Animal '+name))
        assert.equal(m.count,looksOnly.filter(look=>look.face===id+humans).length,name)
      }
      assert.equal(count(f,/Helmet|Face shield|Tied hair|Glove|Peace sign/),0)
    }
    f.update([],9,1/120)
    assert.ok(f.group.children.every(m=>!m.visible&&!m.count))
  }finally{f.dispose()}
})

test('Fur and eye shading uses the correct atlases, shared clock and species-specific blink masks',()=>{
  const f=createFrames(1),a=actor(0),front=new Texture(),reverse=new Texture()
  const saved={...maps}
  try{
    const skull=mesh(f,'Close Animal panda'),jacket=mesh(f,'Close Jacket')
    const face=linked(skull),clothes=linked(jacket)
    const {eyeSites,inclines,groomTime,studioLight,frontLight,reverseLight,blinkLight}=face.uniforms
    assert.notEqual(skull.material,jacket.material)
    assert.equal(eyeSites.value.length,24)
    assert.equal(inclines.value.length,24)
    for(const [id,form] of forms.entries())for(let i=0;i<2;i++){
      const mark=form.eyes[i],site=eyeSites.value[id*2+i]
      if(mark){
        assert.deepEqual(site.toArray(),mark.slice(0,4))
        assert.equal(inclines.value[id*2+i],mark[4])
      }else{
        assert.ok(site.x<-site.z&&site.y<-site.w)
      }
    }
    assert.equal(studioLight.value,0)
    maps.eyelids=new Texture()
    assert.equal(blinkLight.value,maps.eyelids)
    maps.muzzles=front
    maps.manes=reverse
    assert.equal(frontLight.value,front)
    assert.equal(reverseLight.value,reverse)
    f.update([a],2.75,1/60,[{...starter,face:humans}])
    assert.equal(groomTime.value,2.75)
    assert.equal(groomTime,clothes.uniforms.suitTime)
    assert.match(face.vertexShader,/groom\.y/)
    assert.match(face.vertexShader,/normal\s*\*\s*layers\.z/)
    assert.match(face.fragmentShader,/wink\(actor\*2\+1,/)
    assert.match(face.fragmentShader,/texture2D\(frontLight,skinUV\)/)
    assert.match(face.fragmentShader,/texture2D\(reverseLight,angles\.xy\)/)
    assert.match(face.fragmentShader,/texture2D\(reverseLight,angles\.zw\)/)
    assert.doesNotMatch(face.fragmentShader,/facesMap|clothMap/)
    assert.equal(clothes.uniforms.landmarks.value.length,humans)
    assert.match(clothes.vertexShader,/identity=min\(7,int\(outfit\.z/)
    assert.match(clothes.vertexShader,/texelFetch\(garmentTones/)
    assert.deepEqual([clothes.uniforms.garmentTones.value.image.width,clothes.uniforms.garmentTones.value.image.height],[16,12])
  }finally{
    maps.eyelids?.dispose()
    delete maps.eyelids
    delete maps.muzzles
    delete maps.manes
    Object.assign(maps,saved)
    front.dispose()
    reverse.dispose()
    f.dispose()
  }
})

test('Turning a full outfit or a face in narrow and standard mirrors keeps the subject in view',()=>{
  const f=createFrames(1),a=actor(0),p=new Vector3()
  a.preview=true
  try{
    for(const aspect of [.47,.79,1.13])for(const kind of ['sets','face','head']){
      const camera=new PerspectiveCamera(33,aspect,.032,18)
      for(let face=0;face<humans+species.length;face++){
        const {focus,angle,zoom}=mirrorLens(face,kind)
        const distance=mirrorDistance(zoom,aspect)
        camera.position.set(0,focus+distance*.067,distance)
        camera.lookAt(0,focus,0)
        camera.updateMatrixWorld()
        for(let i=0;i<12;i++){
          a.yaw=Math.PI+angle+i*Math.PI/6
          f.update([a],.4+i*.751,1/60,[{...starter,head:i%8,body:i*3%8,face}])
          for(const piece of f.group.children){
            if(!piece.visible||!piece.receiveShadow||kind!=='sets'&&!/Animal |Helmet|Wind hair|Tied hair/.test(piece.name))continue
            const {position}=piece.geometry.attributes
            for(let j=0;j<piece.count;j++){
              const transform=model(piece,j)
              let extent=0
              for(let k=i%11;k<position.count;k+=11){
                p.fromBufferAttribute(position,k).applyMatrix4(transform).project(camera)
                extent=Math.max(extent,Math.abs(p.x),Math.abs(p.y))
              }
              assert.ok(extent<1,aspect+' · '+face+' · '+piece.name+' · '+extent)
            }
          }
        }
      }
    }
  }finally{f.dispose()}
})
