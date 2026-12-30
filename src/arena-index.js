const side=8
const grid=(n,span)=>Math.max(0,Math.min(span-1,Math.floor(n/side)))
const blank=n=>Array.from({length:n},()=>[])

export class ArenaIndex{
  constructor(arena,line,slab){
    this.w=arena.width
    this.d=arena.depth
    this.nx=Math.ceil(this.w*2/side)
    this.nz=Math.ceil(this.d*2/side)
    this.cells=blank(this.nx*this.nz)
    this.ceiling=blank(this.nx*this.nz)
    this.line=line
    this.slab=slab
    const add=(cells,b,pad)=>{
      const x0=this.ix(b.x0-pad),x1=this.ix(b.x1+pad),z0=this.iz(b.z0-pad),z1=this.iz(b.z1+pad)
      for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++)cells[j*this.nx+i].push(b)
    }
    for(const b of arena.blocks)add(this.cells,b,1)
    for(const t of arena.canopies){
      const {x,z,w,d,h}=t
      add(this.ceiling,{x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0:h,y1:h+.38},.01)
    }
  }
  ix(x){return grid(x+this.w,this.nx)}
  iz(z){return grid(z+this.d,this.nz)}
  at(x,z){return this.cells[this.iz(z)*this.nx+this.ix(x)]}
  clear(x,z,a,b,margin){
    const m=Math.max(0,margin-1)
    const x0=this.ix(Math.min(x,a)-m),x1=this.ix(Math.max(x,a)+m)
    const z0=this.iz(Math.min(z,b)-m),z1=this.iz(Math.max(z,b)+m)
    const u=a-x,v=b-z
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const list=this.cells[j*this.nx+i]
      for(let k=0;k<list.length;k++)if(this.line(x,z,u,v,list[k],margin))return false
    }
    return true
  }
  trace(p,dir,limit){
    const dx=dir.x,dz=dir.z,sx=dx>0?1:-1,sz=dz>0?1:-1
    let i=this.ix(p.x),j=this.iz(p.z)
    const stepX=dx===0?Infinity:side/Math.abs(dx)
    const stepZ=dz===0?Infinity:side/Math.abs(dz)
    let tx=dx===0?Infinity:((i+(dx>0))*side-this.w-p.x)/dx
    let tz=dz===0?Infinity:((j+(dz>0))*side-this.d-p.z)/dz
    const checkRoof=p.y>4||dir.y>0
    while(i>=0&&j>=0&&i<this.nx&&j<this.nz){
      const key=j*this.nx+i
      const cell=this.cells[key]
      for(let k=0;k<cell.length;k++){
        const d=this.slab(p.x,p.y,p.z,dx,dir.y,dz,cell[k])
        if(d<limit)limit=d
      }
      if(checkRoof){
        const list=this.ceiling[key]
        for(let k=0;k<list.length;k++){
          const d=this.slab(p.x,p.y,p.z,dx,dir.y,dz,list[k])
          if(d<limit)limit=d
        }
      }
      if(Math.min(tx,tz)>=limit)break
      if(tx<tz){i+=sx;tx+=stepX}
      else{j+=sz;tz+=stepZ}
    }
    return limit
  }
}

export class CampusGraph{
  constructor(arena){
    this.arena=arena
    this.nodes=arena.nodes
    this.index=arena.index
    this.cells=blank(this.index.cells.length)
    const add=(x,z,kind)=>{
      if(!arena.safe(x,z,.55)||this.nearby(x,z,1.17).length)return
      const id=this.nodes.length
      const n={x,z,id,kind}
      this.nodes.push(n)
      this.cells[this.index.iz(z)*this.index.nx+this.index.ix(x)].push(n)
      if(kind==='cover')arena.footholds.push(id)
    }
    for(const b of arena.blocks){
      for(const x of [b.x0-.94,b.x1+.94])for(const z of [b.z0-.94,b.z1+.94])add(x,z,'cover')
    }
    for(let x=-arena.width+3;x<arena.width;x+=6)for(let z=-arena.depth+3;z<arena.depth;z+=6)add(x,z,'')
    const total=this.nodes.length
    this.edges=blank(total)
    this.cost=blank(total)
    for(const n of this.nodes){
      for(const k of this.nearby(n.x,n.z,11.5)){
        if(k>=n.id)continue
        const v=this.nodes[k]
        if(!arena.clear(n.x,n.z,v.x,v.z,.54))continue
        const cost=Math.sqrt((n.x-v.x)**2+(n.z-v.z)**2)
        this.edges[n.id].push(k);this.edges[k].push(n.id)
        this.cost[n.id].push(cost);this.cost[k].push(cost)
      }
    }
    this.heap=new Int32Array(total)
    this.where=new Int32Array(total)
    this.visited=new Uint32Array(total)
    this.prev=new Int32Array(total)
    this.dist=new Float64Array(total)
    this.score=new Float64Array(total)
    this.iteration=0
    this.spawnGrid()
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
    const g=this.index,inside=!g.clear(x,z,x,z,.3599)
    for(let r=6;r<=48;r*=2){
      const x0=g.ix(x-r),x1=g.ix(x+r),z0=g.iz(z-r),z1=g.iz(z+r)
      for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
        const nodes=this.cells[j*g.nx+i]
        for(const n of nodes){
          const d=(x-n.x)**2+(z-n.z)**2
          if(d>best||d===best&&(!inside||n.id>id)||!inside&&!g.clear(x,z,n.x,n.z,.3599))continue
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
    if(g.clear(x,z,end.x,end.z,.39))return [to]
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
          if(!g.clear(x,z,n.x,n.z,.407))break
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
  spawnGrid(){
    const arena=this.arena
    const spots=[]
    for(const {x,z} of arena.districts){
      const options=[]
      for(const id of this.nearby(x,z,46)){
        const n=this.nodes[id]
        if(Math.max(Math.abs(n.x-x),Math.abs(n.z-z))>32||!arena.safe(n.x,n.z,1.35))continue
        const open=arena.safe(n.x,n.z,5)
        options.push({n,score:open?0:56})
      }
      for(let j=0;j<6;j++){
        let best=null,top=-Infinity
        for(const {n,score} of options){
          let gap=38*38
          for(const [a,b] of spots)gap=Math.min(gap,(n.x-a)**2+(n.z-b)**2)
          if(gap<19*19)continue
          const rank=gap+score-((n.x-x)**2+(n.z-z)**2)*.05
          if(rank>top){best=n;top=rank}
        }
        if(best)spots.push([best.x,best.z])
      }
    }
    arena.starts=spots
  }
}
