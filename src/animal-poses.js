const poses=[
  [.063,.366,-.052,-.019,.152,1.77,.062,'fold','fold'],
  [.079,.196,-.268,.081,-.124,3.36,.086,'peace','belt'],
  [.058,-.273,.286,-.052,-.081,5.17,.113,'paw','paw'],
  [-.048,-.321,.125,-.053,-.23,1.96,.081,'belt','chin'],
  [.057,.274,-.164,-.088,.191,2.33,.094,'tuck','wave'],
  [.111,-.118,-.273,-.065,-.098,4.14,.096,'ears','ears'],
  [.057,-.469,.046,.009,-.267,1.62,.049,'scout','belt'],
  [-.074,.083,-.121,.016,.196,1.23,.046,'flex','flex'],
  [-.112,-.212,-.287,-.065,-.141,2.69,.072,'shy','shy'],
  [.131,.156,-.149,.072,.294,2.36,.099,'roar','heart'],
  [.06,.441,.156,-.035,.237,1.78,.059,'rest','belt'],
  [-.113,-.171,.361,.084,-.055,1.11,.054,'pillow','hug']
]

const stance=[
  [.174,.056,.118],[.169,-.074,.176],[.167,.136,.131],[.146,-.054,.166],
  [.166,.102,.187],[.159,-.042,.215],[.181,-.108,.126],[.193,.037,.158],
  [.145,.026,-.071],[.188,-.071,.255],[.181,.111,.163],[.157,-.037,.084]
]

export function animalAngle(id,kind){
  const yaw=poses[id][1]
  if(kind==='head')return yaw>.3?-.812:Math.min(.682,.552-yaw)
  if(kind==='sets')return yaw>.35?.093:yaw<-.33?-.082:.279
  return null
}
export function animalPose(id,time,pose={}){
  const [pitch,yaw,tilt,roll,turn,tempo,span,left,right]=poses[id]
  const t=tempo*time+id*1.19
  const wave=Math.sin(t),sway=Math.cos(.641*t)
  const lift=id===2||id===5
  pose.pitch=pitch+span*wave*.52
  pose.yaw=yaw+span*sway
  pose.tilt=tilt+span*.51*Math.cos(t*.87)
  pose.roll=roll+wave*span*.25
  pose.turn=turn+.44*span*sway
  pose.lift=lift?-.018*(1-Math.cos(t*1.42)):0
  pose.wave=wave
  pose.sway=sway
  pose.spread=stance[id][0]
  pose.step=stance[id][1]
  pose.toe=stance[id][2]
  pose.left=left
  pose.right=right
  return pose
}

export function animalArm(pose,s,point,angles,pole){
  const kind=s<0?pose.left:pose.right,w=pose.wave,a=pose.sway
  pole.set(s*.65,-.89,.31)
  angles.set(.17,s*.13,-s*.084)
  if(kind==='fold'){
    point.set(-s*.119,.221+s*.084,-.329-.018*s)
    angles.set(1.443,s*(s>0?.264:.413),-s*1.653)
    pole.set(s,-.467,-.325)
  }else if(kind==='scout'){
    point.set(s*.337,.843+.009*a,-.264)
    angles.set(2.798,.179,-s*(1.302+.034*w))
    pole.set(s*1.31,.22,-.53)
  }else if(kind==='flex'){
    point.set(s*(.403+.021*a),.563+.026*w+s*.019,-.069)
    angles.set(-.073,-s*.949,Math.PI+s*.347)
    pole.set(s*1.41,-.63,-.153)
  }else if(kind==='peace'){
    point.set(s*(.363+a*.018),.554+.018*w,-.238)
    angles.set(.042,s*1.49,Math.PI+s*(.04+.231*w))
    pole.set(.92*s,-.99,.11)
  }else if(kind==='wave'){
    point.set(s*.405,.499+.024*w,-.226)
    angles.set(-.123,s*1.281,Math.PI+s*.284*w)
    pole.set(.92*s,-.99,.09)
  }else if(kind==='belt'){
    point.set(s*.291,.022,-.207)
    angles.set(.504,s*.615,-s*.797)
    pole.set(s,-.3,.31)
  }else if(kind==='tuck'){
    point.set(s*.226,-.043,.261)
    angles.set(-.242,-s*.316,-s*1.096)
    pole.set(s*.72,-.782,.67)
  }else if(kind==='paw'){
    point.set(s*(.183+.021*a),.312+.036*w+s*.034*a,-.437-s*.065*w)
    angles.set(1.659+.112*a,-s*.337,-s*.492)
    pole.set(s*.35,-1,.098)
  }else if(kind==='chin'){
    point.set(.157,.296+.008*w,-.253)
    angles.set(-.321,s*.796,Math.PI+.629)
    pole.set(.3,-.76,-.39)
  }else if(kind==='ears'){
    point.set(s*.359,.492+.022*w,-.181)
    angles.set(.054,s*.679,Math.PI+s*.46)
    pole.set(s*.33,-1,.031)
  }else if(kind==='shy'){
    point.set(s*.132,.222+.015*w,-.303)
    angles.set(-.413,s*.662,Math.PI+s*.277)
    pole.set(s*.18,-1,.129)
  }else if(kind==='roar'){
    point.set(s*(.423+.017*a),.507+.031*w,-.258)
    angles.set(-.468,-s*.745,s*(2.713+.139*a))
    pole.set(s*.229,-1,.125)
  }else if(kind==='heart'){
    point.set(.056,.268+.012*w,-.333-.024*a)
    angles.set(.716,-.143,-1.984)
    pole.set(1,-.589,-.079)
  }else if(kind==='pillow'){
    point.set(s*.215,.491+.008*w,-.166)
    angles.set(-.119,s*.126,Math.PI-.176)
    pole.set(s*.115,-1,-.72)
  }else if(kind==='hug'){
    point.set(-s*.047,.116+.008*w,-.33)
    angles.set(.49,-s*.126,-s*1.521)
    pole.set(s*.73,-.96,-.193)
  }else point.set(s*.332,-.137+.003*w,-.083-.016*a)
  return kind
}
