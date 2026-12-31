import {Tailor,cloth,contrast,trim,hide,metal,stripe,thread,sides,dark,badge} from './animal-tailor.js'

function antenna(q,s,z){
  const x=s*147
  q.pad(dark,x,352,z,83,209,91,21,0,180)
  q.pad(metal,x,431,z,66,65,80,12,0,180)
  q.pad(trim,x,373,z+45,43,58,19,9,0,180)
  q.pad(stripe,x,298,z+45,21,66,18,9,0,180)
  q.pipe(dark,[[x,431,z,24],[x,466,z,26],[x,555,z,19],[x,561,z,15]],14,q.steps(12,7))
  if(q.high)for(let j=0;j<4;j++)q.band(metal,489+j*17,47-j*1.8,47-j*1.8,7,z,.921,x)
}

function tank(q,s,z){
  const x=s*75,c=s<0?contrast:trim
  q.loft(c,[[86,69,51,z,x],[98,115,107,z,x],[137,136,133,z,x],[353,127,127,z,x],[378,103,108,z,x],[416,53,53,z,x]],q.steps(15,8),.93)
  q.band(metal,421,57,57,37,z,.913,x)
  if(q.detail){
    for(const y of [151,291])q.band(hide,y,137,139,31,z,.913,x)
    q.pad(stripe,x,223,z+62,28,99,18,9,0,180)
  }
}

export function makeSatchel(quality,id){
  const q=new Tailor(quality)
  const c=[hide,cloth,hide,contrast,hide,badge,contrast,cloth][id]
  const h=[336,349,314,323,267,241,305,351][id],w=[277,278,304,317,287,302,313,246][id]
  const z=235,d=id===2?126:144
  const bottom=232-h*.5,top=232+h*.5
  q.loft(c,[[bottom,w-78,d-54,z],[bottom+23,w-12,d-6,z],[bottom+66,w,d,z],[top-63,w,d,z],[top-35,w-14,d-9,z],
    [top-9,w-47,d-37,z],[top,w-99,d-78,z]],q.steps(20,11,6),.485)
  if(q.far)return q.finish()
  q.pipe(hide,[[-53,top-7,z],[-45,top+26,z],[42,top+26,z],[53,top-8,z]],11,q.steps(8,5))
  if(id===0||id===1)antenna(q,id===1?-1:1,z)
  if(id===2)for(const s of sides)tank(q,s,z+74)
  else if(id===3){
    q.pad(dark,0,234,z+75,278,237,71,49,0,180)
    q.pad(contrast,0,234,z+106,249,209,51,36,0,180)
    q.pad(trim,0,223,z+136,104,104,15,11,0,180,45)
    q.pad(stripe,0,223,z+143,52,52,12,9,0,180,45)
    for(const s of sides)q.pocket(hide,s*164,197,z,102,145,76,180+s*77)
  }else if(id===5){
    q.pad(hide,0,232,z+66,255,189,57,31,0,180)
    for(let i=-2;i<=2;i++)q.pipe(i===0?trim:metal,[[35*i,177,z+92],[35*i,285,z+92]],12,q.steps(11,7))
    for(const s of sides)q.band(hide,184+s*31,317,217,27,z+29,.475)
  }else if(id===7){
    q.pad(contrast,0,224,z+74,143,258,48,49,0,180)
    for(const s of sides){
      q.pipe(contrast,[[s*95,106,z+57],[s*94,348,z+56]],18,9)
      q.pipe(stripe,[[s*95,151,z+73],[s*94,301,z+72]],6,7)
    }
    q.pipe(trim,[[-64,329,z+31],[-71,398,z+19],[-99,430,z],[-177,409,z-29],[-179,318,z-64]],11,q.steps(9,5))
    q.oval(metal,-179,319,z-64,31,42,42,9)
  }else{
    const offset=id===4?27:0
    q.pad(id===0?dark:hide,0,246,z+74,w-25,h*.66,39,37,0,180)
    q.pad(id===6?badge:contrast,0,315-offset,z+94,w-49,67,31,19,0,180)
    q.pad(stripe,0,317-offset,z+110,127,19,9,5,0,180)
    if(id===4)q.pad(contrast,0,155,z+105,236,93,72,18,0,180)
    else for(const s of sides)q.pocket(id===6?cloth:hide,s*66,187,z+104,107,142,60,180,0,id===1?1:0)
    if(id===6)for(const s of sides)q.pad(trim,s*99,345,z+21,62,174,163,20,0,180)
  }
  if(q.high)for(const s of sides){
    const x=s*w*.42
    q.pipe(hide,[[x*.67,bottom+15,z+39],[x,bottom+21,z+59],[x,top-48,z+57],[x*.71,top-17,z+29]],4.13,6)
    q.stitch(thread,[[x*.964,bottom+34,z+64],[x*.963,top-72,z+64]],1.58,8.2)
  }
  return q.finish()
}
