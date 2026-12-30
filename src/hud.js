import {t} from './language.js'
import {eye,gear,deviation,chamber,near} from './ordnance.js'
import {clamp} from './arena.js'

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
  let html='<div class="lineup"><h3>'+t(game.options.arena)+' · '+t(game.mode)+'</h3>'
  for(const side of [0,1]){
    html+='<div class="'+(side?'foe':'ally')+'">'+boardLine(side?'EMBER':'TIDAL',t('kills'),t('deaths'),t('assists'),t('damage'))+'</div>'
    for(const a of game.actors.filter(a=>a.team===side&&(game.mode!=='range'||a.id===0||side)).sort((a,b)=>b.kills-a.kills||b.damage-a.damage)){
      html+='<div class="'+(a.id?'':'mine ')+(a.alive?'':'down')+'">'+boardLine(name(a),a.kills,a.deaths,a.assists,a.damage)+'</div>'
    }
  }
  html+='</div>'
  if($('board').innerHTML!==html)$('board').innerHTML=html
}
export function objective(game,input){
  if(game.mode==='range')return t('rangeInfo')
  if(game.mode==='clash')return t(game.overtime?'overtime':'firstTo',30)
  const button=input.touch?t('interact'):input.label('KeyE')
  const id=game.linked
  if(id===-1)return game.attack===0?t('mission',button):t('defend')
  return game.attack===0?t('defendOne','AB'[id]):t('cutOne',button,'AB'[id])
}
function radar(){
  const el=$('radar'),size=el.width,height=el.height
  const ctx=el.getContext('2d')
  const base=document.createElement('canvas')
  base.width=size;base.height=height
  const pen=base.getContext('2d')
  let arena,scale
  const x=x=>Math.round(size*.5+x*scale),z=z=>Math.round(height*.5+z*scale)
  function drawMap(layout){
    arena=layout
    scale=Math.min((size-20)/(arena.width*2),(height-20)/(arena.depth*2))
    pen.clearRect(0,0,size,height)
    pen.fillStyle='#132c3bc4'
    pen.fillRect(x(-arena.width),z(-arena.depth),arena.width*2*scale,arena.depth*2*scale)
    pen.strokeStyle='#e1f2ff80'
    pen.lineWidth=2
    pen.strokeRect(x(-arena.width),z(-arena.depth),arena.width*2*scale,arena.depth*2*scale)
    pen.fillStyle='#779eb494'
    for(const b of arena.ridges)pen.fillRect(x(b.x0),z(b.z0),b.w*scale,b.d*scale)
    for(const b of arena.blocks){
      pen.fillStyle=b.h>1.6?'#93a5ad':'#576b76'
      pen.fillRect(x(b.x0),z(b.z0),b.w*scale,b.d*scale)
    }
  }
  function dot(x,y,r,color){
    ctx.fillStyle=color
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    ctx.fill()
  }
  function draw(game){
    if(game.arena!==arena)drawMap(game.arena)
    ctx.clearRect(0,0,size,height)
    ctx.drawImage(base,0,0)
    if(game.mode==='relay'){
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 22px sans-serif'
      arena.goals.forEach(([u,v],i)=>{
        if(game.linked>=0&&game.linked!==i)return
        dot(x(u),z(v),17,game.linked===i?'#ff8753':'#ffe3a6')
        ctx.fillStyle='#232635';ctx.fillText('AB'[i],x(u),z(v)+1)
      })
    }
    for(const a of game.actors){
      if(!a.alive||a.team&&a.spotted<=0&&game.mode!=='range'||a===game.view)continue
      const px=x(a.position.x),py=z(a.position.z)
      dot(px,py,8,'#102631')
      dot(px,py,6,a.team?'#ff754a':'#50edd4')
    }
    const a=game.view
    ctx.save();ctx.translate(x(a.position.x),z(a.position.z));ctx.rotate(-a.yaw)
    ctx.fillStyle='#ffffff40'
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-26,-30);ctx.lineTo(26,-30);ctx.fill()
    ctx.fillStyle='white';ctx.strokeStyle='#0b202d';ctx.lineWidth=2
    ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(11,11);ctx.lineTo(0,7);ctx.lineTo(-11,11);ctx.closePath()
    ctx.stroke();ctx.fill();ctx.restore()
  }
  return draw
}
function measure(n){
  const seconds=clamp(Math.ceil(n),0,5999)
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
export function hud(input,sound){
  const map=radar()
  const friends=Array.from({length:4},()=>marker('friend',''))
  const goals=['A','B'].map(key=>marker('beacon',key))
  let nextMap=0,lastUpdate=0,untilHit=0,untilKill=0,tipUntil=0,attackAngle=0
  let lastGame=null,previous='',previousBoard=0
  const feed=[]
  function note(words,time,seconds){
    text('tips',words);tipUntil=time+seconds
  }
  function handle(game,events){
    const watch=game.view,player=game.hero,now=game.time
    for(const e of events){
      const a=game.actors[e.id],b=game.actors[e.target],kind=e.kind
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
        if(kind==='kill'){
          const info=who(a)+'<i>'+gear[e.weapon].code+(e.head?' ◆':'')+'</i>'+who(b)
          feed.unshift({end:now+4.33,html:'<div class="'+(a===player||b===player?'key':'')+'">'+info+'</div>'})
          if(feed.length>4)feed.pop()
        }
        continue
      }
      if(kind==='result'){
        sound.play(e.winner===0?'win':'lose')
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
    const [n]=chamber(a)
    const b=k=>input.touch?t(k):input.label(k)
    let words='',progress=0
    if(prep&&!input.touch)words=b('KeyB')+'  '+t('armory')+'     ·     '+b('Space')+'  '+t('ready')
    else if(live&&hero.alive){
      if(hold){
        words=t('hold')+'  '+(input.touch?t('interact'):b('KeyE'))+'   '+t(game.linked<0?'link':'break')
        progress=a.progress||.001
      }else if(a.reload){words=t('reload');progress=a.reload}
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
      show($('buyTouch'),hero.alive&&(prep||!relay))
      text('jumpTouch',t(prep?'ready':'jump'))
    }
    const showGoals=relay&&(live||prep)
    for(let i=0;i<2;i++){
      const [x,z]=game.arena.goals[i]
      const active=showGoals&&(game.linked===-1||game.linked===i)
      const distance=Math.hypot(x-a.position.x,z-a.position.z)
      const pos=active&&distance>2.72?stage.project(x,4.07,z):null
      place(goals[i],pos)
      goals[i].classList.toggle('hot',game.linked===i)
    }
    for(let i=0;i<4;i++){
      const f=game.actors[i+1]
      const pos=f.alive&&f!==a&&near(f.position,a.position)>1.03?stage.project(f.position.x,f.position.y+eye(f)+.57,f.position.z):null
      place(friends[i],pos)
    }
  }
  function paint(game,stage,events){
    const a=game.view,hero=game.hero,now=game.time,phase=game.phase
    if(lastGame!==game){
      lastGame=game;nextMap=lastUpdate=previousBoard=untilHit=untilKill=tipUntil=0
      feed.length=0
      text('place',t(game.options.arena))
      if(input.touch)note(t('touch'),now,3.8)
      else if(input.drag)note(t('drag'),now,5)
      else{
        const keys=['KeyW','KeyA','KeyS','KeyD'].map(input.label).join(' ')
        const loadout=game.mode==='relay'?'':input.label('KeyB')+'  '+t('armory')+'    ·    '
        note(keys+'   '+t('move')+'    ·    '+loadout+'Esc   '+t('pause'),now,4.1)
      }
    }
    handle(game,events)
    if(!$('board').hidden&&now>=previousBoard){board(game);previousBoard=now+.16}
    if(now>=nextMap){map(game);nextMap=now+.052}
    if(now>=lastUpdate||events.length){
      lastUpdate=now+.097
      text('hp',a.hp);text('armor',a.shield)
      $('bar').style.setProperty('--value',a.hp+'%')
      $('hp').parentElement.classList.toggle('low',a.hp<=28)
      $('armor').parentElement.classList.toggle('spent',!a.shield)
      const [n,total]=chamber(a)
      text('ammo',n);text('supply','/ '+(game.mode==='range'?'∞':total))
      $('ammo').classList.toggle('low',n<=Math.ceil(gear[a.weapon].mag*.18))
      text('gun',gear[a.weapon].name)
      text('blue',game.score[0]);text('red',game.score[1])
      show($('red'),game.mode!=='range')
      text('time',game.overtime?'OT':measure(game.remaining))
      $('time').classList.toggle('running',phase==='live'&&(game.linked>=0||game.remaining<=10))
      const relay=game.mode==='relay'
      const line=relay?game.count(0)+'   /   '+t('round',game.round)+'  ·  '+t(game.attack===0?'attack':'defense')+'   /   '+game.count(1):t(game.mode)
      text('targetLine',line)
      text('task',relay||game.mode==='clash'?objective(game,input):'')
      show($('task'),game.mode!=='range'&&phase!=='between'&&(phase==='prepare'||game.linked>=0||now<7||game.overtime||game.mode==='clash'))
      show($('spectating'),!hero.alive&&phase==='live')
      if(!hero.alive)text('spectating',hero.respawn>0?t('respawn',Math.ceil(hero.respawn)):a===hero?t('out'):t('spectate',a.name)+'   ·   '+t('nextAlly'))
      show($('banner'),phase==='between')
      if(phase==='between'){
        text('reason',t(game.reason));text('resultText',t(game.winner===0?'won':'lost'))
        $('resultText').className=game.winner===0?'ally':'foe'
      }
      if(!$('fps').hidden)text('fps',stage.stats.fps+' FPS   '+stage.stats.width+' × '+stage.stats.height)
    }
    const hurt=hero.hit<.57&&phase==='live'
    show($('hurt'),hurt);show($('angle'),hurt)
    if(hurt){
      $('hurt').style.opacity=1-hero.hit/.57
      $('angle').style.transform='rotate('+(attackAngle+hero.yaw)+'rad)'
    }
    show($('hit'),untilHit>now)
    show($('confirm'),untilKill>now)
    const dot=a.alive&&a.ads<.81&&!a.progress&&!a.reload&&phase==='live'
    show($('reticle'),dot)
    if(dot)$('reticle').style.setProperty('--spread',Math.round(4+deviation(a)*innerHeight*.39)+'px')
    if(hero.ads>.05||hero.speed>.5||hero.progress>0||hero.fire<.25||hero.hit<.25)tipUntil=0
    show($('tips'),tipUntil>now&&hero.alive&&phase!=='between')
    guidance(game,stage,a)
  }
  function release(free){
    show($('label'),free)
    if(free)text('label',t('release',input.label('AltLeft')))
  }
  return {paint,release,note}
}
