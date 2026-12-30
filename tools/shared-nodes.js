import {Matrix4} from 'three'

export function* sharedNodes(nodes,read){
  const local=new Matrix4(),world=new Matrix4()
  for(const node of nodes){
    if(!node.shared||!node.instances||node.colors){
      yield node
      continue
    }
    world.fromArray(node.matrix)
    const poses=read(node.instances)
    if(!poses.length||poses.length%16)throw Error('Invalid instance data on '+node.name)
    for(let i=0;i<poses.length;i+=16){
      local.fromArray(poses,i).premultiply(world)
      if(!local.elements.every(Number.isFinite)||local.determinant()<=0)throw Error('Invalid instance transform on '+node.name)
      yield {...node,instances:null,matrix:local.toArray(),surface:null}
    }
  }
}
