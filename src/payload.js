export async function payload(name,progress){
  const response=await fetch(name+'.bin')
  if(!response.ok)throw Error(name+' '+response.status)
  const size=Number(response.headers?.get('Content-Length'))
  let source=response
  if(progress&&size>0&&response.body?.pipeThrough&&globalThis.TransformStream&&!response.headers.get('Content-Encoding')){
    let received=0
    const monitor=new TransformStream({
      transform(chunk,controller){
        received+=chunk.byteLength
        if(received<size)progress(received/size)
        controller.enqueue(chunk)
      }
    })
    source=new Response(response.body.pipeThrough(monitor))
  }
  let data=await source.arrayBuffer()
  const header=new Uint8Array(data,0,Math.min(3,data.byteLength))
  if(header[0]===31&&header[1]===139&&header[2]===8){
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
    data=await new Response(stream).arrayBuffer()
  }
  progress?.(1)
  return data
}

export async function cityLayers(ready){
  const names=['timber','district','skyline','shore']
  return Object.fromEntries(await Promise.all(names.map(async name=>{
    const data=await payload(name)
    ready()
    return [name,data]
  })))
}
