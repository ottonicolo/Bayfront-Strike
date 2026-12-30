export function previewCoordinates(uv,index,repeat){
  if(uv.every(u=>u>=0&&u<=1))return {data:Uint16Array.from(uv,u=>Math.round(65535*u)),scale:1}
  const n=uv.length/2
  const roots=Int32Array.from({length:n},(_,i)=>i)
  const root=i=>{
    while(i!==roots[i]){
      roots[i]=roots[roots[i]]
      i=roots[i]
    }
    return i
  }
  for(let i=0;i<index.length;i+=3){
    const k=root(index[i])
    roots[root(index[i+1])]=k
    roots[root(index[i+2])]=k
  }
  const offset=new Float32Array(uv.length).fill(Infinity)
  for(let i=0;i<n;i++){
    const at=2*root(i)
    for(let k=0;k<2;k++){
      const value=uv[i*2+k]
      const cycle=repeat[k]
      offset[at+k]=cycle?Math.min(offset[at+k],cycle*Math.floor(value/cycle)):0
    }
  }
  const moved=new Float32Array(uv.length)
  let span=1
  for(let i=0;i<n;i++){
    const at=2*roots[i]
    for(let k=0;k<2;k++){
      const value=uv[2*i+k]-offset[at+k]
      if(!Number.isFinite(value)||value<0||value>32)return null
      moved[i*2+k]=value
      span=Math.max(span,value)
    }
  }
  const scale=span<=1?1:span<=8?8:32
  return {data:Uint16Array.from(moved,u=>Math.round(u*65535/scale)),scale}
}
