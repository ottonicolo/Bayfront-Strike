import {Group,Scene,Vector4} from 'three'
import {warmGeometry} from './visibility.js'
import {createCelestialModel,prepareCelestialModel} from './celestial-model.js'
import {createCelestialFx} from './celestial-fx.js'
import {celestialMaps,maps} from './maps.js'
import {validDivinity} from './divinity.js'

export function newCast(){
  const group=new Group(),models=new Map(),current=[]
  group.name='Celestials'
  const byId=new Map()
  function equip(id,seat=0){
    const key=id+seat
    if(!models.has(key)){
      const model=createCelestialModel(id,maps)
      model.group.visible=false
      group.add(model.group)
      models.set(key,model)
    }
    return models.get(key)
  }
  function assign(actors){
    hide()
    current.length=0
    const count=Object.create(null)
    for(const a of actors){
      if(!a?.divinity)continue
      const id=a.divinity
      const n=count[id]||0
      count[id]=n+1
      current.push({id:a.id,model:equip(id,n)})
    }
  }
  function hide(){
    byId.clear()
    for(const item of current)item.model.group.visible=false
  }
  function show(actor,model,time,dt,weather){
    byId.set(actor.id,model)
    const g=model.group
    g.visible=true
    g.position.copy(actor.position)
    g.rotation.y=actor.yaw
    model.update(actor,time,dt,weather)
    g.updateMatrix()
  }
  function pose(roster,time,dt,weather){
    hide()
    for(const {id,model} of current){
      const i=id===0?roster.length-1:id-1
      const a=roster[i]
      if(!a?.divinity)continue
      roster[i]=null
      show(a,model,time,dt,weather)
    }
  }
  function mount(id,hand,out){
    const model=byId.get(id)
    return model&&model.group.visible?model.mount(hand,out):false
  }
  const castingHand=id=>byId.get(id)?.castingHand
  return {group,mount,assign,pose,show,hide,equip,castingHand}
}

function prepareCharacter(id){
  return Promise.all([celestialMaps(id),prepareCelestialModel(id)])
}

export function uploadCelestials(renderer,scene,camera,groups){
  const screen=new Vector4(),limited=renderer.getScissorTest()
  const layer=new Scene(),hidden=[]
  renderer.getScissor(screen)
  layer.fog=scene.fog
  try{
    for(const group of groups){
      group.traverse(item=>{
        if(!item.visible){hidden.push(item);item.visible=true}
      })
      layer.children.push(group)
    }
    renderer.setScissor(0,0,0,0)
    renderer.setScissorTest(true)
    warmGeometry(layer,()=>renderer.render(layer,camera))
  }finally{
    for(const node of hidden)node.visible=false
    renderer.setScissor(screen)
    renderer.setScissorTest(limited)
    layer.children.length=0
  }
}

export function celestialStage(renderer,scene,indoors,camera,parent){
  let cast,fx,warmed=false,active=false,place=-1
  const compiled=new Set()
  async function prepareDivinities(game){
    const actors=game.actors.slice(0,game.squadSize).filter(a=>validDivinity(a.divinity))
    if(!actors.length)return
    const ids=new Set(actors.map(a=>a.divinity))
    await Promise.all(Array.from(ids,prepareCharacter))
    const tasks=[]
    if(!cast){
      cast=newCast()
      fx=createCelestialFx(maps)
      parent.add(cast.group,fx.group)
    }
    const seats=Object.create(null)
    const world=[]
    for(const actor of actors){
      const id=actor.divinity
      const n=seats[id]||0
      seats[id]=n+1
      const model=cast.equip(id,n)
      fx.equip(actor)
      if(compiled.has(id))continue
      if(!n){
        const texture=maps['celestial-body-'+id.toLowerCase()]
        if(texture)renderer.initTexture(texture)
        tasks.push(renderer.compileAsync(model.group,camera,scene),renderer.compileAsync(model.group,camera,indoors.scene))
      }
      world.push(model.group)
    }
    if(!warmed){
      for(const [key,map] of Object.entries(maps))if(key.startsWith('celestial-fx-'))renderer.initTexture(map)
      const first=fx.warm((layer,view)=>renderer.compileAsync(layer,view))
      tasks.push(first)
    }
    if(world.length){
      tasks.push(renderer.compileAsync(fx.group,camera,scene),renderer.compileAsync(fx.group,camera,indoors.scene))
      await Promise.all(tasks)
      uploadCelestials(renderer,scene,camera,[...world,fx.group])
      if(!warmed)uploadCelestials(renderer,fx.scene,fx.camera,[fx.scene])
    }
    warmed=true
    for(const id of ids)compiled.add(id)
  }
  function select(game){
    active=!!cast&&game.actors.slice(0,game.squadSize).some(a=>a.divinity&&compiled.has(a.divinity))
    if(!cast)return
    cast.group.visible=fx.group.visible=active
    cast.assign(active?game.actors.slice(0,game.squadSize):[])
    reset()
  }
  function reset(){
    place=-1
    fx?.reset()
  }
  function update(game,roster,events,dt,third,weather){
    if(!active)return
    const room=game.view.inside?game.view.place:0
    if(room!==place||events.some(e=>e.kind==='prepare')){fx.reset();place=room}
    cast.pose(roster,game.drop?.time??game.time,dt,weather)
    fx.update(game,events,dt,third,camera,cast,weather)
  }
  function prefetchDivinity(id){
    if(validDivinity(id))prepareCharacter(id).catch(()=>{})
  }
  return {prefetchDivinity,prepareDivinities,select,reset,update,get first(){return active?fx:null}}
}
