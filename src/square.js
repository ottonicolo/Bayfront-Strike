import {fixtures} from './fixtures.js'
import * as T from 'three'
import {paving} from './paving.js'
import {specimens} from './specimens.js'

export function landscape(scene,solid,touch,wood){
  const garden=new T.Group(),trees=new T.Group()
  garden.name='University Square · canopy'
  trees.name='University Square · living trees'
  garden.rotation.y=trees.rotation.y=-.27053
  paving(scene,solid,touch)
  specimens(garden,trees,touch,wood)
  scene.add(garden)
  solid.add(trees)
  return fixtures(garden,trees)
}
