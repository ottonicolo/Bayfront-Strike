import {Mesh} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function consolidate(campus){
  campus.updateMatrixWorld(true)
  for(const model of [...campus.children]){
    if(!/^[BI]\d{8}/.test(model.name))continue
    const b=[]
    model.traverseVisible(o=>{
      if(!o.isMesh||!o.material.visible||o.material.map||!o.geometry.index?.count)return
      if(!o.material.userData.detail||!o.geometry.attributes.normal)return
      b.push(o)
    })
    if(b.length<2)continue
    const m=b[0].material
    if(!b.every(o=>o.material.customProgramCacheKey()===m.customProgramCacheKey()))continue
    const pieces=b.map(o=>{
      const g=o.geometry.clone()
      g.applyMatrix4(o.matrixWorld)
      g.deleteAttribute('uv')
      return g
    })
    const out=mergeGeometries(pieces)
    if(!out)continue
    const mesh=new Mesh(out,m)
    mesh.name=model.name+' · envelope'
    mesh.castShadow=mesh.receiveShadow=true
    for(const o of b){
      o.removeFromParent()
      o.geometry.dispose()
      if(o.material!==m)o.material.dispose()
    }
    for(const p of pieces)p.dispose()
    model.add(mesh)
  }
  campus.updateMatrixWorld(true)
}
