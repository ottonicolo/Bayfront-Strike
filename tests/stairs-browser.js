import {Scene,Group} from 'three'
import {maps,prepareMaps} from '../src/maps.js'
import {assemble} from '../tools/scenery.js'
import {World} from '../src/physics.js'
import {checkCampus} from './stairs-check.js'

async function prepare(){
  const scene=new Scene(),campus=new Group()
  scene.add(campus)
  await prepareMaps()
  await assemble(scene,campus,maps)
  const world=new World(campus)
  window.checkWalks=()=>checkCampus(world,true)
}

prepare().catch(error=>{
  window.checkWalks=()=>{throw error}
})
