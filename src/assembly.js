import {northernFronts} from './northern-fronts.js'
import {terraces} from './terraces.js'
import {rooftops} from './rooftops.js'
import {forum,forumBatches} from './forum.js'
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
import {stairs,stairBatches} from './stairs.js'
import {innovation} from './innovation.js'
import {detail} from './surface.js'
import * as T from 'three'
import {streets} from './streets.js'
import {blockZ} from './block-z.js'

export async function buildInSlices(batches,pause){
  let start=performance.now()
  for(;;){
    const step=batches.next()
    if(step.done)return step.value
    if(performance.now()-start<6)continue
    await pause()
    start=performance.now()
  }
}

export async function assemble(scene,campus,maps,touch=false,progress=()=>{},interactive=false,source,{interiors,layers={}}={}){
  let slice=performance.now()
  for(const model of await source){
    model.traverse(o=>{
      if(!o.isMesh)return
      o.receiveShadow=true;o.castShadow=true
      const m=o.material
      m.side=T.DoubleSide
      if(m.userData.detail&&!model.name.startsWith('B36532'))detail(m,model.name,maps)
    })
    campus.add(model)
    if(interactive&&performance.now()-slice>11){
      await progress(50)
      slice=performance.now()
    }
  }
  campus.updateMatrixWorld(true)
  await progress(52)
  const towerProbe=innovation(scene,campus,maps)
  if(interactive)await progress(54)
  const northProbe=north(scene,campus,maps)
  if(interactive)await progress(56)
  const wood=await timber(layers.timber)
  if(interactive)await progress(58)
  await streets(scene,campus,maps,layers.district)
  if(interactive)await progress(60)
  await skyline(scene,campus,maps,layers)
  await progress(63)
  const eastProbe=eastern(scene,campus,maps)
  if(interactive)await progress(65)
  const zProbe=blockZ(scene,campus,maps)
  if(interactive)await progress(68)
  const outskirts=perimeter(scene,campus,maps)
  if(interactive)await progress(71)
  interiors?.(scene,campus,maps)
  const yProbe=blockY(scene,campus,maps)
  await progress(74)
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
  if(interactive)await buildInSlices(stairBatches(scene,campus,maps),()=>progress(75))
  else stairs(scene,campus,maps)
  if(interactive)await progress(76)
  bridges(scene,campus,maps)
  if(interactive)await progress(78)
  const passageProbe=passages(scene,campus,maps)
  if(interactive)await progress(79)
  gate(scene,campus,maps)
  await progress(80)
  grounds(scene,campus,maps,touch)
  await progress(84)
  const updatePool=pool(scene,campus,maps)
  if(interactive)await progress(84)
  const square=landscape(scene,campus,touch,wood)
  if(interactive)await progress(84)
  const animate=t=>{square(t);updatePool(t)}
  const glassProbe=atrium(scene,campus,maps)
  if(interactive)await progress(84)
  cores(scene,campus,maps)
  rooftops(scene,campus,maps)
  await progress(85)
  const probes=academic(scene,campus,maps)
  if(interactive)await progress(85)
  probes.push(...outskirts)
  probes.push(northernFronts(scene,campus,maps,touch))
  if(interactive)await progress(85)
  probes.push(updatePool.probe)
  probes.push(courtyard(scene,campus,maps))
  if(interactive)await progress(85)
  probes.push(western(scene,campus,maps))
  probes.push(arcade(scene,campus,maps))
  await progress(86)
  probes.push(...landmarks(scene,campus,maps))
  if(interactive)await progress(86)
  probes.push(foyer(scene,campus,maps))
  if(interactive)await progress(86)
  probes.push(interactive?await buildInSlices(forumBatches(scene,campus,maps),()=>progress(86)):forum(scene,campus,maps))
  if(interactive)await progress(86)
  probes.push(terraces(scene,campus,maps))
  await progress(87)
  if(interactive)consolidate(campus)
  if(interactive)await progress(88)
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
