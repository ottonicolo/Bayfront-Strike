import {spellInView} from './divine-combat.js'

export function spellCue(sound,e,game){
  if(!spellInView(game,e))return
  const a=game.view,point=e.phase==='impact'?e.point:e.start
  const cue=e.divinity==='GPT'?'prism':e.divinity==='Claude'?'solar':e.phase==='launch'?'comet':'starburst'
  if(!point||!a||e.id===a.id){sound.play(cue);return}
  const x=point.x-a.position.x,z=point.z-a.position.z
  const distance=Math.max(.1,Math.hypot(x,z,point.y-a.position.y))
  if(distance<68)sound.play(cue,{distance,pan:(x*Math.cos(a.yaw)-z*Math.sin(a.yaw))/distance})
}
