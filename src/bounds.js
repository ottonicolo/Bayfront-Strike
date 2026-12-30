export const flightCeiling=120
const outline=[[-230,-174],[-108,-370],[44,-370],[302,-140],[302,-202],[382,-224],[704,-224],[710,150],[628,180],[302,180],[302,232],[262,264],[-180,264],[-230,210]]
const walls=outline.map(([x,z],i)=>{
  const [nextX,nextZ]=outline[(i+1)%outline.length]
  const dx=nextX-x,dz=nextZ-z,length=Math.hypot(dx,dz)
  return {x,z,dx,dz,inv:1/(length*length)}
})

export function withinBounds(x,y,z){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||y< -3||y>flightCeiling)return false
  let inside=false
  for(let i=0;i<walls.length;i++){
    const e=walls[i]
    const dx=x-e.x,dz=z-e.z
    const cross=dx*e.dz-dz*e.dx
    if(Math.abs(cross)<1e-7&&dx*(dx-e.dx)+dz*(dz-e.dz)<1e-7)return true
    if((e.z>z)!==(e.z+e.dz>z)&&cross*e.dz<0)inside=!inside
  }
  return inside
}

export function confine(p,m){
  if(p.y>=flightCeiling){
    p.y=flightCeiling
    m.vy=Math.min(0,m.vy)
    m.stepOffset=Math.min(0,m.stepOffset)
  }
  if(withinBounds(p.x,0,p.z))return
  let distance=Infinity,x=p.x,z=p.z
  for(let i=0;i<walls.length;i++){
    const e=walls[i]
    const u=Math.max(0,Math.min(1,((p.x-e.x)*e.dx+(p.z-e.z)*e.dz)*e.inv))
    const a=e.x+e.dx*u,b=e.z+e.dz*u
    const d=(p.x-a)**2+(p.z-b)**2
    if(d<distance){distance=d;x=a;z=b}
  }
  const dx=p.x-x,dz=p.z-z
  const outward=Math.max(0,(m.vx*dx+m.vz*dz)/distance)
  m.vx-=outward*dx
  m.vz-=outward*dz
  p.x=x
  p.z=z
}
