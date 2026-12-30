import * as T from 'three'
import {mergeVertices,mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import letters from './letterforms.json' with {type:'json'}

const forms=new Map()
function outline(char,precision){
  const key=char+precision
  if(forms.has(key))return forms.get(key)
  const stroke=new T.ShapePath()
  for(const [op,...pt] of letters[char][1]){
    if(!op)stroke.moveTo(...pt)
    else if(op===1)stroke.lineTo(...pt)
    else stroke.bezierCurveTo(...pt)
  }
  const shapes=stroke.toShapes()
  const g=new T.ExtrudeGeometry(shapes,{curveSegments:precision,depth:1,bevelEnabled:false,steps:1})
  g.deleteAttribute('uv')
  const form=mergeVertices(g,.0001)
  form.computeBoundingBox()
  forms.set(key,form)
  g.dispose()
  return form
}
function geometry(text,width,height,depth,center,ink,track=0){
  const list=[]
  let x=0,top=-Infinity,bottom=Infinity
  for(const c of text){
    if(!letters[c])throw Error('Missing sign lettering '+c)
    if(c!==' '){
      const g=outline(c,depth===.0036?12:height>.48||depth===.012?8:height>.28?6:3)
      top=Math.max(top,g.boundingBox.max.y)
      bottom=Math.min(bottom,g.boundingBox.min.y)
      list.push([x,g])
    }
    x+=letters[c][0]+track
  }
  const sx=Math.min(width/(x-track),height*.00128)
  const sy=Math.min(height/(top-bottom),sx*1.17)
  const color=new T.Color(ink),left=(x-track)/2
  const p=[],n=[],i=[],colors=[]
  const normal=new T.Vector3()
  for(const [offset,g] of list){
    const pos=g.attributes.position,nor=g.attributes.normal
    const a=p.length/3
    for(let k=0;k<pos.count;k++){
      const u=(offset+pos.getX(k)-left)*sx,h=(pos.getY(k)-.5*(top+bottom))*sy,z=pos.getZ(k)*depth
      const pt=center(u,h,z)
      p.push(pt.x,pt.y,pt.z)
      normal.fromBufferAttribute(nor,k)
      const q=center(u+.0001*normal.x,h+.0001*normal.y,z+.0001*normal.z).sub(pt).normalize()
      n.push(q.x,q.y,q.z)
      const f=normal.z>.5?255:171
      for(const value of [color.r,color.g,color.b])colors.push(Math.round(value*f))
    }
    for(const v of g.index.array)i.push(a+v)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setAttribute('color',new T.Uint8BufferAttribute(colors,3,true))
  g.setIndex(i)
  return g
}
const material=new T.MeshLambertMaterial({vertexColors:true})
material.name='Enamel lettering'
export function lettering(parent,text,width,height,anchor,ink='white',track=0,depth=Math.max(.017,Math.min(.075,height*.074))){
  const g=geometry(text,width,height,depth,anchor,ink,track)
  const m=new T.Mesh(g,material)
  m.name=text
  m.castShadow=m.receiveShadow=true
  parent.add(m)
  return m
}
export function signGroup(group){
  const children=group.children.filter(m=>m.material===material)
  if(children.length<=1)return
  const g=mergeGeometries(children.map(ch=>ch.geometry))
  const m=new T.Mesh(g,material)
  m.name='Letters · '+group.name
  m.castShadow=m.receiveShadow=true
  group.add(m)
  for(const child of children){
    child.removeFromParent()
    child.geometry.dispose()
  }
}
