import {t,languageIndex} from './language.js'
import {rules,chapterArea,chapterOf} from './battle.js'
import {entrance} from './storeys.js'
import {eye,gear,deviation,chamber,near} from './ordnance.js'
import {clamp} from './arena.js'
import {dropRules} from './drop.js'
import {zoneLabel} from './cartography.js'
import {powers,maxHealth} from './divinity.js'
import {spellCue} from './spell-cue.js'
import {survey} from './survey.js'

const $=id=>document.getElementById(id)
const show=(el,on)=>{if(el.hidden===!!on)el.hidden=!on}
function text(id,value){
  const el=$(id)
  const next=String(value)
  if(el.textContent!==next)el.textContent=next
}
const name=a=>a.id?a.name:t('you')
const boardLine=(...cols)=>'<div>'+cols.map(c=>'<span>'+c+'</span>').join('')+'</div>'
const who=a=>'<b class="'+(a.team?'foe':'ally')+'">'+name(a)+'</b>'
export const accuracy=a=>Math.round(100*a.hits/Math.max(1,a.fired))+'%'
function board(game){
  let html='<div class="lineup"><h3>'+t(game.arena.id)+' · '+t(game.options.mode)+'</h3>'
  for(const side of [0,1]){
    html+='<div class="'+(side?'foe':'ally')+'">'+boardLine(side?'EMBER':'TIDAL',t('kills'),t('deaths'),t('assists'),t('damage'))+'</div>'
    for(const a of game.actors.filter(a=>a.team===side).sort((a,b)=>b.kills-a.kills||b.damage-a.damage)){
      html+='<div class="'+(a.id?'':'mine ')+(a.alive?'':'down')+'">'+boardLine(name(a),a.kills,a.deaths,a.assists,a.damage)+'</div>'
    }
  }
  html+='</div>'
  if($('board').innerHTML!==html)$('board').innerHTML=html
}
export function objective(game,input){
  const button=input.touch?t('interact'):input.label('KeyE')
  const id=game.linked
  if(id===-1)return game.attack===0?t('mission',button):t('defend')
  return game.attack===0?t('defendOne','AB'[id]):t('cutOne',button,'AB'[id])
}
export function measure(n){
  const seconds=Math.max(0,Math.ceil(n))
  if(seconds>=3600)return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map((v,i)=>i?String(v).padStart(2,'0'):v).join(':')
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}
function marker(className,label){
  const item=document.createElement('div')
  item.className=className
  item.textContent=label
  $('markers').append(item)
  return item
}
function place(item,pos){
  show(item,!!pos)
  if(pos)item.style.transform='translate('+Math.round(pos.x)+'px,'+Math.round(pos.y)+'px) translate(-50%,-50%)'
}
export function paintSkill(a,flight){
  const id=a.divinity||'',hud=$('hud')
  if(hud.dataset.deity!==id){
    hud.dataset.deity=id
    $('armor').parentElement.hidden=$('ammo').parentElement.hidden=!!id
    $('swapTouch').hidden=$('reloadTouch').hidden=!!id
  }
  const badge=$('magic')
  show(badge,id&&a.alive&&!flight)
  if(badge.hidden)return
  const power=powers[id],active=a.channel>0,waiting=a.cooldown>0
  const progress=active?a.channel/power.duration:waiting?1-a.cooldown/power.cooldown:1
  badge.classList.toggle('spent',waiting&&!active)
  badge.classList.toggle('casting',active)
  const value=Math.min(1,Math.max(0,progress)).toFixed(3)
  if(badge.style.getPropertyValue('--charge')!==value)badge.style.setProperty('--charge',value)
  text('skillName',t('power'+id))
  text('skillState',t(active?'casting':waiting?'recharging':id==='GPT'?'leftHold':'leftClick'))
  text('coolTime',!active&&waiting?(Math.ceil(a.cooldown*10)/10).toFixed(1):'')
  show($('altitude'),a.flying)
  if(a.flying)text('altitude',t('flightOn')+'    '+Math.round(a.position.y)+' m')
}
export function paintTeammate(row,f){
  if(row.firstChild.textContent!==f.name)row.firstChild.textContent=f.name
  row.classList.toggle('down',!f.alive)
  const health=f.alive?String(f.hp):'×'
  if(row.lastChild.textContent!==health)row.lastChild.textContent=health
  const percent=(f.hp*100/maxHealth(f))+'%'
  if(row.style.getPropertyValue('--hp')!==percent)row.style.setProperty('--hp',percent)
}
export function hud(input,sound){
  const overview=survey(input)
  const friends=Array.from({length:3},()=>marker('friend',''))
  const goals=['A','B'].map(key=>marker('beacon',key))
  let nextMap=0,lastUpdate=0,untilHit=0,untilKill=0,tipUntil=0,attackAngle=0
  let lastFlight=null,lastGame=null,lastArea=null,previous='',previousBoard=0,wasRelative=false
  const feed=[]
  function note(words,time,seconds){
    text('tips',words);tipUntil=time+seconds
  }
  function handle(game,events){
    const watch=game.view,player=game.hero,now=game.time
    for(const e of events){
      const a=game.actors[e.id],b=game.actors[e.target],kind=e.kind
      if(kind==='divine'){spellCue(sound,e,game);continue}
      if(kind==='loot'){if(!e.id){overview.loot();sound.play('buy')}continue}
      if(kind==='out')continue
      if(kind==='storm'){
        if(a===player){
          attackAngle=null
          sound.play('hurt')
        }
        if(!a.alive&&a.team===player.team){
          feed.unshift({end:now+4.33,html:'<div>'+who(a)+'<i>'+t('zoneLost')+'</i></div>'})
          if(feed.length>4)feed.pop()
        }
        continue
      }
      if(kind==='fall'){
        if(a===player){
          attackAngle=null
          sound.play('hurt')
          text('confirm',t('fallDamage',e.amount))
          untilKill=now+1.25
        }
        if(!a.alive){
          feed.unshift({end:now+4.33,html:'<div>'+who(a)+'<i>'+t('fell')+'</i></div>'})
          if(feed.length>4)feed.pop()
        }
        continue
      }
      if(kind==='prepare'){feed.length=0;continue}
      if(kind==='hit'||kind==='kill'){
        if(b===player&&kind==='hit'){
          const x=a.position.x-b.position.x,z=a.position.z-b.position.z
          attackAngle=Math.atan2(x,-z);sound.play('hurt')
        }
        if(a===player){
          sound.play(kind,{head:e.head})
          $('hit').className=kind==='kill'?'fatal':e.head?'critical':''
          untilHit=now+(kind==='kill'?.31:.135)
          if(kind==='kill'){
            untilKill=now+1.22
            text('confirm',(e.head?t('head')+' · ':'')+name(b)+(e.streak>1?'  /  '+t('chain')+' ×'+e.streak:''))
          }
        }
        if(kind==='kill'&&(game.mode!=='royale'||a===player||b===player||near(b.position,player.position)<60)){
          const info=who(a)+'<i>'+(a.divinity?t('power'+a.divinity):gear[e.weapon].code)+(e.head?' ◆':'')+'</i>'+who(b)
          feed.unshift({end:now+4.33,html:'<div class="'+(a===player||b===player?'key':'')+'">'+info+'</div>'})
          if(feed.length>4)feed.pop()
        }
        continue
      }
      if(kind==='result'){
        if(e.winner!==2)sound.play(e.winner===0?'win':'lose')
        continue
      }
      if(['link','break','pulse','start','buy'].includes(kind)){sound.play(kind);continue}
      if(a===watch)sound.play(kind,{weapon:e.weapon||a.weapon})
      else if(kind==='step'||kind==='shot'||kind==='reload'||kind==='land'){
        const x=a.position.x-watch.position.x,z=a.position.z-watch.position.z
        const distance=Math.max(.1,Math.hypot(x,z))
        if(distance<(kind==='shot'?54:19)){
          const pan=(x*Math.cos(watch.yaw)-z*Math.sin(watch.yaw))/distance
          sound.play(kind,{weapon:e.weapon||a.weapon,distance,pan})
        }
      }
    }
    while(feed.at(-1)?.end<=now)feed.pop()
    const list=feed.map(f=>f.html).join('')
    if(list!==previous){$('news').innerHTML=list;previous=list}
  }
  function guidance(game,stage,a){
    const {hero,mode}=game
    const prep=game.phase==='prepare'
    const live=game.phase==='live'
    const relay=mode==='relay'
    const hold=game.usable(hero)>=0
    const door=!hold&&live&&entrance(game.arena,hero)
    const [n]=chamber(a)
    const b=k=>input.touch?t(k):input.label(k)
    let words='',progress=0
    const flight=a.drop?.stage
    if(flight==='plane')words=b('Space')+'  '+t('jumpOut')+'     ·     '+b('KeyM')+'  '+t('chooseDrop')
    else if(flight==='fall')words=b('Space')+'  '+t('deployChute')+'     ·     '+b('ShiftLeft')+'  '+t('dive')
    else if(flight==='chute')words=['KeyW','KeyA','KeyS','KeyD'].map(b).join(' ')+'   '+t('steer')
    else if(prep&&hero.divinity&&!input.touch)words=b('Space')+'  '+t('ready')
    else if(prep&&!input.touch)words=b('KeyB')+'  '+t('armory')+'     ·     '+b('Space')+'  '+t('ready')
    else if(live&&hero.alive){
      if(hold){
        words=t('hold')+'  '+(input.touch?t('interact'):b('KeyE'))+'   '+t(game.linked<0?'link':'break')
        progress=a.progress||.001
      }else if(door)words=t('door_'+door.action)+'   ·   '+door.h.names[languageIndex()]
      else if(a.divinity)words=''
      else if(a.reload){words=t('reload');progress=a.reload}
      else if(n===0){words=(input.touch?'':b('KeyQ')+'  ')+t('empty')}
      else if(!input.touch&&n<=Math.ceil(gear[a.weapon].mag*.18)&&chamber(a)[1])words=b('KeyR')+'  '+t('KeyR')
    }
    show($('prompt'),words)
    if(words){
      text('hint',words)
      show($('meter'),progress)
      $('meter').firstElementChild.style.transform='scaleX('+progress+')'
    }
    if(input.touch){
      show($('useTouch'),hold)
      show($('buyTouch'),!hero.divinity&&hero.alive&&(prep||!relay))
      text('jumpTouch',t(prep?'ready':'jump'))
    }
    const showGoals=relay&&(live||prep)
    for(let i=0;i<2;i++){
      const active=showGoals&&(game.linked===-1||game.linked===i)
      if(!active){place(goals[i],null);continue}
      const [x,z]=game.arena.goals[i]
      const distance=Math.hypot(x-a.position.x,z-a.position.z)
      const pos=active&&distance>2.72?stage.project(x,game.arena.elevation(x,z)+4.07,z):null
      place(goals[i],pos)
      goals[i].classList.toggle('hot',game.linked===i)
    }
    for(let i=0;i<friends.length;i++){
      const f=game.actors[i+1]
      const pos=f&&!f.team&&f.alive&&f.drop?.stage!=='plane'&&f!==a&&near(f.position,a.position)>1.03?stage.project(f.position.x,f.position.y+eye(f)+.57,f.position.z,f):null
      place(friends[i],pos)
    }
  }
  function zoneStatus(game,flight){
    const {zone,view:a}=game,bar=$('zoneInfo')
    const visible=zone&&!flight&&a.alive&&game.phase==='live'
    show(bar,visible)
    if(!visible){show($('storm'),false);return}
    const p=a.position
    const outside=!zone.r||Math.hypot(zone.x-p.x,zone.z-p.z)>zone.r
    const dx=zone.next.x-p.x,dz=zone.next.z-p.z,gap=Math.ceil(Math.hypot(dx,dz)-zone.next.r)
    const guide=gap>0&&zone.r>0
    show($('storm'),outside)
    show($('zoneRoute'),guide)
    if(guide){
      $('zoneArrow').style.transform='rotate('+(Math.atan2(dx,-dz)+a.yaw)+'rad)'
      text('zoneGap',gap+' m')
    }
    text('zonePhase',zoneLabel(zone))
    show($('zoneLoss'),outside)
    if(outside)text('zoneLoss',(zone.r?t('zoneOut')+' ':'')+'−'+zone.damage+' HP/s')
    bar.classList.toggle('urgent',outside)
    bar.classList.toggle('moving',zone.closing||zone.seconds<=10)
  }
  function paint(game,stage,events){
    const a=game.view,hero=game.hero,now=game.time,phase=game.phase
    const solo=game.mode==='royale'
    const flight=a.drop&&a.drop.stage!=='landed'?a.drop.stage:''
    paintSkill(a,flight)
    if(flight!==lastFlight||lastGame!==game){
      document.body.dataset.flight=lastFlight=flight
      show($('altimeter'),!!flight)
      tipUntil=0;lastUpdate=0
    }
    const canvas=$('world')
    if(canvas.dataset.area!==game.arena.id)canvas.dataset.area=game.arena.id
    if(canvas.dataset.weather!==stage.stats.weather)canvas.dataset.weather=stage.stats.weather
    if(canvas.dataset.light!==stage.stats.light)canvas.dataset.light=stage.stats.light
    if(canvas.dataset.phase!==phase){
      canvas.dataset.phase=phase
      if(phase==='between'){
        const next=chapterArea(game.options,chapterOf({round:game.round+1}))
        if(next!==game.arena.id)overview.prime(game.options,next)
      }
    }
    if(lastGame!==game||lastArea!==game.arena){
      lastArea=game.arena
      lastGame=game;nextMap=lastUpdate=previousBoard=untilHit=untilKill=tipUntil=0
      feed.length=0
      overview.init(game)
      text('place',t(game.arena.id))
      $('squadmates').hidden=game.squadSize===1
      $('squadmates').replaceChildren()
      $('blue').dataset.caption=solo?t('remaining'):''
      $('red').dataset.caption=solo?t('eliminations'):''
      wasRelative=false
      if(input.touch)note(t('mapMarkTouch'),now,3.8)
      else if(input.drag)note(t('drag'),now,5)
      else if(hero.divinity&&!flight)note(t('flyKey',input.label('Space')),now,3.5)
      else if(solo&&!flight)note(input.label('KeyM')+'   '+t('overview')+'    ·    '+t('guideSupplies'),now,5.4)
      else if(!flight){
        const keys=['KeyW','KeyA','KeyS','KeyD'].map(input.label).join(' ')
        const loadout=game.mode==='relay'?'':input.label('KeyB')+'  '+t('armory')+'    ·    '
        note(keys+'   '+t('move')+'    ·    '+loadout+'Esc   '+t('pause'),now,4.1)
      }
    }
    if(input.drag&&!wasRelative&&!input.touch)note(t('drag'),now,4)
    if(!input.drag&&wasRelative)tipUntil=0
    wasRelative=input.drag
    handle(game,events)
    if(!$('board').hidden&&now>=previousBoard){if(solo)overview.full();else board(game);previousBoard=now+.16}
    if(now>=nextMap){overview.map();nextMap=now+.052}
    overview.guide(stage)
    if(solo)overview.update()
    if(now>=lastUpdate||events.length&&(!solo||events.some(e=>!e.id||e.target===0||e.kind==='kill'||e.kind==='out'))){
      lastUpdate=now+.097
      zoneStatus(game,flight)
      if(game.squadSize===4){
        const panel=$('squadmates')
        for(let i=1;i<4;i++){
          const f=game.actors[i]
          let row=panel.children[i-1]
          if(!row){
            row=document.createElement('div')
            row.append(document.createElement('span'),document.createElement('b'))
            panel.append(row)
          }
          paintTeammate(row,f)
        }
      }
      text('hp',a.hp);text('armor',a.shield)
      $('bar').style.setProperty('--value',(a.hp*100/maxHealth(a))+'%')
      $('hp').parentElement.classList.toggle('low',a.hp<=maxHealth(a)*.28)
      $('armor').parentElement.classList.toggle('spent',!a.shield)
      const [n,total]=chamber(a)
      text('ammo',n);text('supply','/ '+total)
      $('ammo').classList.toggle('low',n<=Math.ceil(gear[a.weapon].mag*.18))
      text('gun',gear[a.weapon].name)
      text('blue',solo?game.alive:game.score[0]);text('red',solo?hero.kills:game.score[1])
      show($('red'),true)
      text('time',game.overtime?'OT':measure(solo?Math.floor(game.time):game.remaining))
      $('time').classList.toggle('running',!solo&&phase==='live'&&(game.linked>=0||game.remaining<=10))
      const relay=game.mode==='relay'
      if(flight){
        const height=Math.max(0,Math.round(a.position.y-a.drop.y))
        text('airHeight',height+' m')
        text('airSpeed',Math.round(Math.max(0,-a.vy)*3.6)+' km/h')
        $('altimeter').querySelector('i span').style.transform='scaleY('+clamp(height/170,0,1)+')'
        text('time',flight==='plane'?measure(Math.max(0,dropRules.autoExit-game.time)):height+' m')
      }
      const line=relay?t('round',game.round)+'   ·   '+t(game.attack===0?'attack':'defense'):t(stage.stats.weather)+'  ·  '+t(stage.stats.light)
      text('targetLine',flight?t(flight)+'  ·  '+t(stage.stats.weather)+'  ·  '+t(stage.stats.light):solo&&game.squadSize>1?t('teamsLeft',game.teams)+'   ·   '+line:line)
      const task=flight==='plane'?t('autoJump',Math.ceil(Math.max(0,dropRules.autoExit-game.time))):flight?'':solo?hero.grace>0?t('protection',Math.ceil(hero.grace)):'':objective(game,input)
      text('task',task)
      show($('task'),!!task&&phase!=='between'&&(solo||phase==='prepare'||game.linked>=0||game.remaining>rules.relay.time-7))
      show($('spectating'),!hero.alive&&phase==='live')
      if(!hero.alive)text('spectating',hero.respawn>0?t('respawn',Math.ceil(hero.respawn)):a===hero?t('out'):t('spectate',a.name)+'   ·   '+t('nextAlly'))
      show($('banner'),phase==='between')
      if(phase==='between'){
        text('reason',t(game.round===rules.relay.half?'changeSides':game.reason));text('resultText',t(game.winner===0?'won':'lost'))
        $('resultText').className=game.winner===0?'ally':'foe'
      }
      if(!$('fps').hidden)text('fps',stage.stats.fps+' FPS   '+stage.stats.width+' × '+stage.stats.height)
    }
    const hurt=hero.hit<.57&&phase==='live'
    show($('hurt'),hurt);show($('angle'),hurt&&attackAngle!==null)
    if(hurt){
      $('hurt').style.opacity=1-hero.hit/.57
      $('angle').style.transform='rotate('+(attackAngle+hero.yaw)+'rad)'
    }
    show($('hit'),untilHit>now)
    show($('confirm'),untilKill>now)
    const dot=!flight&&a.alive&&(a.divinity||a.ads<.81)&&!a.progress&&!a.reload&&(phase==='live'||phase==='prepare')
    show($('reticle'),dot)
    if(dot)$('reticle').style.setProperty('--spread',(a.divinity?a.channel?5:7:Math.round(4+deviation(a)*innerHeight*.39))+'px')
    if(hero.ads>.05||hero.speed>.5||hero.progress>0||hero.fire<.25||hero.hit<.25)tipUntil=0
    show($('tips'),tipUntil>now&&hero.alive&&phase!=='between')
    guidance(game,stage,a)
  }
  function release(free){
    show($('label'),free)
    if(free)text('label',t('release',input.label('AltLeft')))
  }
  return {paint,release,note,prime:overview.prime,map:overview.open,unmap:overview.unmap,pin:overview.pin,clear:overview.clear}
}
