module.exports=function geometry(d,raw,terrain){
  const sourceAccessors=d.accessors,sourceViews=d.bufferViews
  const bytes=[],m=d.nodes[0].matrix
  let offset=0
  function read(i){
    const a=sourceAccessors[i],v=sourceViews[a.bufferView]
    const C={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
    if(v.byteStride)throw Error('Unexpected interleaved buffer')
    return new C(raw.buffer,raw.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*({VEC3:3,VEC2:2,SCALAR:1}[a.type]))
  }
  d.accessors=[];d.bufferViews=[]
  function put(values,width,positions=false){
    const index=width===1
    const array=index?(values.length<65535?Uint16Array:Uint32Array):Float32Array
    const b=Buffer.from(new array(values).buffer)
    const view=d.bufferViews.push({buffer:0,byteOffset:offset,byteLength:b.length,target:index?34963:34962})-1
    const pad=Buffer.alloc((4-b.length%4)%4)
    bytes.push(b,pad);offset+=b.length+pad.length
    const a={bufferView:view,componentType:index?(array===Uint16Array?5123:5125):5126,count:values.length/width,type:index?'SCALAR':'VEC'+width}
    if(positions){
      a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity]
      for(let i=0;i<values.length;i++){
        a.min[i%3]=Math.min(values[i],a.min[i%3]);a.max[i%3]=Math.max(values[i],a.max[i%3])
      }
    }
    return d.accessors.push(a)-1
  }
  for(const mesh of d.meshes){
    mesh.primitives=mesh.primitives.filter(p=>{
      const pos=read(p.attributes.POSITION),nor=read(p.attributes.NORMAL),uv=read(p.attributes.TEXCOORD_0),faces=read(p.indices)
      const vp=[],vn=[],vt=[],vi=[],lookup=new Map()
      for(let j=0;j<faces.length;j+=3){
        if(terrain){
          const [a,b,c]=[faces[j]*3,faces[j+1]*3,faces[j+2]*3]
          if(Math.max(pos[a],pos[b],pos[c])+m[12]<-267||Math.min(pos[a],pos[b],pos[c])+m[12]>352||Math.max(pos[a+1],pos[b+1],pos[c+1])-m[14]<-286||Math.min(pos[a+1],pos[b+1],pos[c+1])-m[14]>402)continue
        }
        for(let k=0;k<3;k++){
          const i=faces[j+k],v=i*3,w=i*2
          const key=[pos[v],pos[v+1],pos[v+2],nor[v],nor[v+1],nor[v+2],uv[w],uv[w+1]].join(',')
          let point=lookup.get(key)
          if(point===undefined){
            point=vp.length/3;lookup.set(key,point)
            vp.push(pos[v],pos[v+1],pos[v+2]);vn.push(nor[v],nor[v+1],nor[v+2])
            vt.push(uv[w],uv[w+1])
          }
          vi.push(point)
        }
      }
      if(!vi.length)return false
      p.attributes={POSITION:put(vp,3,true),NORMAL:put(vn,3)}
      p.attributes.TEXCOORD_0=put(vt,2)
      p.indices=put(vi,1)
      return true
    })
  }
  return Buffer.concat(bytes)
}
