import {concourse} from './concourse.js'
import {hhb} from './hhb.js'
import {northernFronts} from './northern-fronts.js'
import {terraces} from './terraces.js'
import {rooftops} from './rooftops.js'
import {forum} from './forum.js'
import {foyer} from './foyer.js'
import {timber} from './timber.js'
import {courtyard} from './courtyard.js'
import {cores} from './cores.js'
import {pool} from './pool.js'
import {atrium} from './atrium.js'
import {western} from './western.js'
import {consolidate} from './optimize.js'
import {eastern} from './eastern.js'
import {skyline} from './skyline.js'
import {passages} from './passages.js'
import {arcade} from './arcades.js'
import {north} from './north.js'
import {perimeter} from './perimeter.js'
import {landmarks} from './landmarks.js'
import {landscape} from './square.js'
import {academic} from './academic.js'
import {gate} from './gate.js'
import {grounds} from './grounds.js'
import {bridges} from './bridges.js'
import {blockY} from './block-y.js'
import {stairs} from './stairs.js'
import {innovation} from './innovation.js'
import {detail} from './surface.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import {streets} from './streets.js'
import {blockZ} from './block-z.js'

export async function loadModels(progress=()=>{}){
  const models=[]
  const loader=new GLTFLoader()
  const files=await (await fetch('models/index.json')).json()
  const total=files.reduce((s,f)=>s+f.bytes,0)
  let bytes=0
  const jobs=[...files]
  await Promise.all(Array.from({length:5},async()=>{
    while(jobs.length){
      const f=jobs.shift()
      const result=await loader.loadAsync('models/'+f.id+'.glb')
      result.scene.name=f.id
      models.push(result.scene)
      bytes+=f.bytes
      progress(7+bytes/total*40)
    }
  }))
  return models.sort((a,b)=>a.name.localeCompare(b.name))
}

export async function assemble(scene,campus,maps,touch=false,progress=()=>{},interactive=false,source=loadModels(progress)){
  for(const model of await source){
    model.traverse(o=>{
      if(!o.isMesh)return
      o.receiveShadow=true;o.castShadow=true
      const m=o.material
      m.side=T.DoubleSide
      if(m.userData.detail&&!model.name.startsWith('B36532'))detail(m,model.name,maps)
    })
    campus.add(model)
  }
  campus.updateMatrixWorld(true)
  const towerProbe=innovation(scene,campus,maps)
  const northProbe=north(scene,campus,maps)
  const [wood]=await Promise.all([timber(),streets(scene,campus,maps),skyline(scene,campus,maps)])
  const eastProbe=eastern(scene,campus,maps)
  const zProbe=blockZ(scene,campus,maps)
  const outskirts=perimeter(scene,campus,maps)
  concourse(scene,campus,maps)
  hhb(scene,campus,maps)
  const yProbe=blockY(scene,campus,maps)
  progress(74)
  if(interactive)campus.traverse(o=>{
    if(!o.isMesh||!/^T[A-Z0-9]+_001/.test(o.material.userData.detail||''))return
    const plane=new T.PlaneGeometry(750,600)
    const uv=plane.attributes.uv
    for(let k=0;k<uv.count;k++)uv.setY(k,1-uv.getY(k))
    const border=new T.Mesh(plane,o.material)
    border.rotation.x=-Math.PI/2
    const source=o.material.userData.detail
    border.position.set(source.startsWith('T36000')?-185:565,-.65,source.startsWith('T3600018600')?-550:50)
    border.receiveShadow=true
    scene.add(border)
  })
  campus.updateMatrixWorld(true)
  stairs(scene,campus,maps)
  bridges(scene,campus,maps)
  const passageProbe=passages(scene,campus,maps)
  gate(scene,campus,maps)
  grounds(scene,campus,maps,touch)
  progress(84)
  const updatePool=pool(scene,campus,maps)
  const square=landscape(scene,campus,touch,wood)
  const animate=t=>{square(t);updatePool(t)}
  const glassProbe=atrium(scene,campus,maps)
  cores(scene,campus,maps)
  rooftops(scene,campus,maps)
  const probes=academic(scene,campus,maps)
  probes.push(...outskirts)
  probes.push(northernFronts(scene,campus,maps,touch))
  probes.push(updatePool.probe)
  probes.push(courtyard(scene,campus,maps))
  probes.push(western(scene,campus,maps))
  probes.push(arcade(scene,campus,maps))
  probes.push(...landmarks(scene,campus,maps))
  probes.push(foyer(scene,campus,maps))
  probes.push(forum(scene,campus,maps))
  probes.push(terraces(scene,campus,maps))
  if(interactive)consolidate(campus)
  scene.updateMatrixWorld(true)
  return {animate,probes,reflect(texture){
    towerProbe(texture)
    square.reflect(texture)
    passageProbe?.(texture)
    yProbe(texture)
    zProbe(texture)
    eastProbe(texture)
    glassProbe(texture)
    northProbe(texture)
  }}
}
