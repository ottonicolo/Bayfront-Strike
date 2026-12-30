const a=Math.atan2(11.75,85.1),b=Math.atan2(-17.62,31.21)
const s=Math.sin(a),c=Math.cos(a),dx=Math.cos(b),dz=Math.sin(b)
export const ug=10.11,first=15.24
export const wingPoint=(u,h,v)=>[512.85+u*s-v*c,h,29.9+u*c+v*s]
export const towerPoint=(x,h,z)=>[506.4+x*dx-z*dz,h,86.86+x*dz+z*dx]
export const hallPoint=(u,h,v)=>wingPoint(46.35-u,ug+h,19.85-v)
export const rooms=[
  {id:'106',x:64.15,windows:[4.36,6.23,9.82]},
  {id:'107',x:75.15,windows:[2.45,6.03]},
  {id:'105',x:53.15,windows:[4.46,6.33]}
]
export const roomPoint=(index,u,h,v)=>wingPoint(rooms[index].x+u,first+h,11.69+v)
export const studios=[{id:'UG12',z:13.26,width:9.6},{id:'UG13',z:23.27,width:6.4}]
export const studioPoint=(i,u,h,v)=>towerPoint(9.14-v,ug+h,studios[i].z+u)
export const suites=[{id:'109',z:13.48,width:7.2},{id:'110',z:22.89,width:11.5}]
export const suitePoint=(i,u,h,v)=>towerPoint(9.14-v,first+h,suites[i].z+u)
export const doors=[1.67,9.13]
export const baySteps=[[6.52,4.1],[9.85,6.04],[11.12,6.04],[14.66,8.15],[16.65,8.15],[19.96,ug]]
export const bayStairs=baySteps.map(([u,h])=>wingPoint(u,h,-3.85))
export const bayArrival=[wingPoint(23.12,ug,-3.12),wingPoint(23.12,ug,2.68)]
const approach=[...bayArrival,wingPoint(48.44,ug,2.68),towerPoint(15.1,ug,2.43),towerPoint(15.1,ug,6.48)]
const atrium=[...approach,towerPoint(22.6,ug,6.48),towerPoint(31.53,ug,6.48),towerPoint(33.813,ug,9.11),towerPoint(33.813,ug,12.13),towerPoint(33.813,(ug+first)/2,17.85),towerPoint(33.813,first,23.63),towerPoint(33.813,first,25.92),towerPoint(28.39,first,25.92),towerPoint(28.39,first,6.48),towerPoint(14.73,first,6.48),towerPoint(6.52,first,6.48),wingPoint(60.18,first,9.26)]
const studioRoute=i=>[...approach,towerPoint(10.59,ug,6.48),towerPoint(10.59,ug,studios[i].z+1.42),studioPoint(i,1.42,0,.68)]
const suiteRoute=i=>[...atrium.slice(0,-2),towerPoint(10.68,first,6.48),towerPoint(10.68,first,suites[i].z+1.02),suitePoint(i,1.02,0,.69)]
const teachingRoute=i=>[...atrium,wingPoint(rooms[i].x+1.67,first,9.26),roomPoint(i,1.67,0,.79),roomPoint(i,2,0,1.3),roomPoint(i,2,0,7.9)]
export const bayRoutes={
  UG12:studioRoute(0),
  UG13:studioRoute(1),
  UG06:[...bayArrival,wingPoint(34.21,ug,2.68),hallPoint(12.14,0,13.18),hallPoint(12.14,-.96,2.42)],
  HHB105:teachingRoute(2),
  HHB106:teachingRoute(0),
  HHB107:teachingRoute(1),
  HHB109:suiteRoute(0),
  HHB110:suiteRoute(1)
}
export const teachingStart=[...roomPoint(0,5.4,.015,7.91),a-Math.PI/2,-.086,0]
export const theatreStart=[...hallPoint(4.16,.01,13.25),a+Math.PI/2,-.124,0]
