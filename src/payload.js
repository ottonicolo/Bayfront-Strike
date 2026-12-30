export async function payload(response){
  const data=await response.arrayBuffer()
  const header=new Uint8Array(data,0,Math.min(3,data.byteLength))
  if(header[0]!==31||header[1]!==139||header[2]!==8)return data
  const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}
