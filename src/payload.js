export async function payload(name){
  const response=await fetch(name+'.bin')
  if(!response.ok)throw Error(name+' '+response.status)
  const data=await response.arrayBuffer()
  const header=new Uint8Array(data,0,Math.min(3,data.byteLength))
  if(header[0]!==31||header[1]!==139||header[2]!==8)return data
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}

export async function cityLayers(ready){
  const names=['timber','district','skyline','shore']
  return Object.fromEntries(await Promise.all(names.map(async name=>{
    const data=await payload(name)
    ready()
    return [name,data]
  })))
}
