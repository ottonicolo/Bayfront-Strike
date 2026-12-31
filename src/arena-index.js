const side=8
const grid=(n,span)=>Math.max(0,Math.min(span-1,Math.floor(n/side)))
const blank=n=>Array.from({length:n},()=>[])

export class CampusGraph{
  constructor(arena,points,edges){
    this.arena=arena
    const nx=Math.ceil(arena.width*2/side),nz=Math.ceil(arena.depth*2/side)
    this.index={nx,nz,ix:x=>grid(x+arena.width,nx),iz:z=>grid(z+arena.depth,nz)}
    this.nodes=arena.nodes
    this.cells=blank(nx*nz)
    const total=points.length/3
    this.edges=blank(total)
    this.cost=blank(total)
    for(let id=0;id<total;id++){
      const x=points[3*id]*.5-159.75-arena.campusCenter[0]
      const z=points[3*id+1]*.5-199.75-arena.campusCenter[1]
      const kind=points[3*id+2]?'':'cover'
      this.nodes.push({x,z,id,kind})
      this.cells[this.index.iz(z)*nx+this.index.ix(x)].push(this.nodes[id])
      if(kind)arena.footholds.push(id)
    }
    for(let i=0;i<edges.length;i+=2){
      const j=edges[i],k=edges[i+1],a=this.nodes[j],b=this.nodes[k]
      const cost=Math.sqrt((a.x-b.x)**2+(a.z-b.z)**2)
      this.edges[j].push(k);this.edges[k].push(j)
      this.cost[j].push(cost);this.cost[k].push(cost)
    }
    this.heap=new Int32Array(total)
    this.where=new Int32Array(total)
    this.visited=new Uint32Array(total)
    this.prev=new Int32Array(total)
    this.dist=new Float64Array(total)
    this.score=new Float64Array(total)
    this.iteration=0
  }
  hasEdge(a,b){return this.edges[a]?.includes(b)===true}
  nearby(x,z,r){
    const g=this.index,x0=g.ix(x-r),x1=g.ix(x+r),z0=g.iz(z-r),z1=g.iz(z+r)
    const ids=[]
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const nodes=this.cells[j*g.nx+i]
      for(const n of nodes)if((x-n.x)**2+(z-n.z)**2<=r*r)ids.push(n.id)
    }
    return ids
  }
  nearest(x,z){
    let id=-1,best=Infinity
    const g=this.index,inside=!this.arena.safe(x,z,.3599)
    for(let r=6;r<=48;r*=2){
      const x0=g.ix(x-r),x1=g.ix(x+r),z0=g.iz(z-r),z1=g.iz(z+r)
      for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
        const nodes=this.cells[j*g.nx+i]
        for(const n of nodes){
          const d=(x-n.x)**2+(z-n.z)**2
          if(d>best||d===best&&(!inside||n.id>id)||!inside&&!this.arena.clear(x,z,n.x,n.z,.3599))continue
          best=d
          id=n.id
        }
      }
      if(best<=r*r)return id
    }
    if(id<0)for(const n of this.nodes){
      const d=(x-n.x)**2+(z-n.z)**2
      if(d<best){best=d;id=n.id}
    }
    return id
  }
  path(x,z,to){
    const end=this.nodes[to],g=this.index
    if(!end)return []
    if(this.arena.clear(x,z,end.x,end.z,.39))return [to]
    const start=this.nearest(x,z)
    if(start<0)return []
    const {heap,where,visited,prev,dist,score,edges,cost,nodes}=this
    if(this.iteration===0xffffffff){this.iteration=0;visited.fill(0)}
    const tag=++this.iteration
    heap[0]=start;where[start]=0;visited[start]=tag;prev[start]=-1;dist[start]=0
    let size=1
    while(size){
      const head=heap[0]
      if(head===to){
        const out=[]
        for(let id=head;id>=0;id=prev[id])out.push(id)
        let k=out.length-1
        while(k>0){
          const n=nodes[out[k-1]]
          if(!this.arena.clear(x,z,n.x,n.z,.407))break
          k--
        }
        out.length=k+1
        return out.reverse()
      }
      where[head]=-1
      const last=heap[--size]
      if(size){
        let t=0
        while(true){
          let next=t*2+1
          if(next>=size)break
          if(next+1<size&&score[heap[next+1]]<score[heap[next]])next++
          const id=heap[next]
          if(score[id]>=score[last])break
          heap[t]=id;where[id]=t;t=next
        }
        heap[t]=last;where[last]=t
      }
      const adjacent=edges[head],weights=cost[head]
      for(let k=0;k<adjacent.length;k++){
        const id=adjacent[k],d=dist[head]+weights[k],fresh=visited[id]!==tag
        if(!fresh&&(where[id]<0||dist[id]<=d))continue
        const n=nodes[id]
        const value=d+Math.sqrt((n.x-end.x)**2+(n.z-end.z)**2)
        visited[id]=tag;prev[id]=head;dist[id]=d;score[id]=value
        let idx=fresh?size++:where[id]
        while(idx>0){
          const parent=(idx-1)>>1
          const other=heap[parent]
          if(score[other]<=value)break
          heap[idx]=other;where[other]=idx;idx=parent
        }
        heap[idx]=id;where[id]=idx
      }
    }
    return []
  }
}
