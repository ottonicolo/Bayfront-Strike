import {Scene,Group} from 'three'
import {maps,prepareMaps} from '../src/maps.js'
import {assemble} from '../tools/scenery.js'
import {World} from '../src/physics.js'
import {routeSurfaces} from './routes-surfaces.js'
import {checkRoutes} from './routes.js'

async function prepare(){
  const scene=new Scene(),campus=new Group()
  scene.add(campus)
  await prepareMaps()
  await assemble(scene,campus,maps,false,undefined,true)
  const world=new World(campus)
  const surfaces=routeSurfaces(scene,campus)
  window.checkRoutes=()=>checkRoutes(world,surfaces)
}

prepare().catch(error=>{
  window.checkRoutes=()=>{throw error}
})
