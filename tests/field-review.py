from picker import choose
from portable import CAMPUS_PLAYERS,CAMPUS_SQUADS,OPENING_ROSTERS,choose_veteran,land
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from player import bundle,check,local_site,root

fixture="""
import {looks as outfits} from './wardrobe.js'
import {skipDrop as landActors,dropPlane,dropRules} from './drop.js'
import {buildings as allHouses,indoorPoint} from './places.js'
import {storeyHeight as spacing} from './floorplan.js'
window.fieldSet=i=>profile.dress(outfits[i])
window.fieldStats=()=>({state,look:document.body.dataset.look,view:$('world').dataset.view,
    count:game?.actors.length,alive:game?.alive,clock:game?.time,seed:game?.seed,yaw:game?.hero.yaw,shots:game?.hero.fired,
    teams:game?.teams,remaining:game?.remaining,zone:!!game?.zone,
    kit:profile.locker,marker:!$('waypoint').hidden,stats:stage?.stats})
window.fieldDoors=()=>{
  const g=createGame({mode:'royale',weapon:'rifle'},73),a=g.hero
  landActors(g)
  const verify=(ok,door)=>{if(!ok)throw Error('Discontinuous entrance '+door)}
  let checked=0
  for(const h of allHouses(g.arena))for(const roof of [false,true]){
    const d=roof?h.plan.hatch:h.door,name=h.code+(roof?' · roof':' · ground')
    a.moveX=a.moveZ=a.vy=0;a.yaw=h.plan.yaw;a.inside=false;a.place=roof?h.id:0;a.grounded=true
    a.position.set(d.x+1.12*h.plan.s,d.y,d.z+1.12*h.plan.c)
    let crossings=0
    for(let n=0;n<125;n++){
      const before=a.inside,{x,y,z}=a.position
      g.control(a,1/120,n?{z:n<60?-1:1}:{use:true})
      g.move(a,1/120)
      verify(Math.hypot(a.position.x-x,a.position.z-z)<.042&&Math.abs(a.position.y-y)<.44,name)
      if(!n)verify(!a.inside&&a.place===(roof?h.id:0),name)
      if(n===59)verify(a.inside&&a.place===h.id,name)
      if(before!==a.inside)crossings++
    }
    verify(crossings===2&&!a.inside&&a.place===(roof?h.id:0),name)
    checked++
  }
  return checked
}
window.fieldScene=({arena='canopy',mode='royale',seed=73,at,yaw,seconds=0,third=false,tilt,lang='en',detail='ultra',air='',automatic=false,house='',floor=0,u=-4,v=4.21,solar=4})=>{
  stop()
  if(state==='tactical')display.unmap()
  input.leave()
  configure({lang,quality:detail})
  translate(lang)
  setView(third)
  game=createGame({arena,mode,weapon:'rifle'},seed)
  game.serverTime=Date.UTC(2026,11,31,solar|0,(solar%1)*60)
  profile.lineup(game.seed)
  body.dataset.gameMode=mode
  stage.configure(profile.options,profile.locker)
  stage.select(game)
  setState('playing')
  game.ready()
  const a=game.hero
  if(air){
    if(dropRules.transit!==18||dropRules.autoExit!==16.2||dropRules.duration!==45)throw Error('Unexpected flight timing')
    for(let n=0;n<seconds*120;n++){
      game.step({jump:!automatic&&(n===696||n===996)})
      game.drain()
    }
    if(a.drop?.stage!==air)throw Error('Unexpected flight stage '+a.drop?.stage)
    if(Math.abs(dropPlane(game).progress-seconds/18)>.0001)throw Error('Wrong aircraft position')
    if(automatic&&air==='fall'&&Math.abs(a.drop.exit-16.2)>1/120)throw Error('Missed automatic jump')
  }else landActors(game)
  const h=house&&allHouses(game.arena).find(f=>f.code===house)
  if(h){
    if(floor==='door'){
      const d=h.door
      a.position.set(d.x-Math.sin(d.yaw)*u,d.y,d.z-Math.cos(d.yaw)*u)
      a.yaw=d.yaw+Math.PI
    }else if(floor==='roof'){
      a.place=h.id
      a.position.set(h.x+u,h.y,h.z+v)
    }else{
      const hatch=floor==='hatch',exit=floor==='exit'
      a.place=h.id
      a.inside=!hatch
      const point=hatch?indoorPoint(h,-6.7+u,6.6+v):exit?indoorPoint(h,h.plan.entry+u,h.plan.end+v):indoorPoint(h,u,v)
      const y=hatch||floor==='top'?h.y:exit?h.base:h.base+floor*spacing(h)
      a.position.set(point.x,y,point.z)
      yaw=(yaw??0)+h.plan.yaw
    }
  }else if(house)throw Error('Missing location '+house)
  if(at)a.position.set(at[0],at[2]??game.arena.elevation(at[0],at[1]),at[1])
  if(yaw!=null)a.yaw=yaw
  if(tilt!=null||!air)a.pitch=tilt??-.065
  const ev=game.drain()
  stage.render(game,1/60,ev)
  display.paint(game,stage,ev)
  return {stats:stage.stats,state,place:a.place,inside:a.inside,point:a.position}
}
window.fieldMap=()=>{
  openMap()
  display.pin(game,game.arena.width*.385,-game.arena.depth*.256)
}
"""

def test_script():
    return bundle(extra=fixture,minify=False)

def frame(page,name,delay=105):
    page.wait_for_timeout(delay)
    page.screenshot(path=out/(name+'.png'),timeout=100000)
    print(name,flush=True)

def screens(page,mode):
    views={
        'campus':[
            ('library-square',dict(at=[26,86],yaw=-.88,tilt=.13)),
            ('clock',dict(at=[25,101],yaw=.28,tilt=.095,third=True,seed=76,solar=9.27)),
            ('library-door',dict(house='L',floor='door',u=1.36,lang='zh-Hans')),
            ('de-entry',dict(house='DE',floor='door',u=1.6)),
            ('covered-entrance',dict(house='M',floor='door',u=1.7,third=True)),
            ('grazing-roof',dict(house='M',floor='roof',u=1.3,v=-1.08,yaw=.48,tilt=-.23)),
            ('tower-roof',dict(house='M',floor='roof',u=0,v=-1.24,yaw=3.14)),
            ('tower-entrance',dict(house='M',floor='hatch',u=0,v=1.7,lang='zh-Hans')),
            ('roof-city',dict(house='M',floor='roof',u=1,v=1,yaw=.18,tilt=-.44,third=True)),
            *[(sky+'-'+light,dict(at=[26,86],yaw=-.88,tilt=.13,seed=index+73,solar=h)) for index,sky in enumerate(['clear','rain','overcast']) for light,h in [('day',4),('night',14),('dusk',9.25)]],
            ('night',dict(at=[26,86],yaw=.25,tilt=.06,seed=74,solar=14)),
            ('overcast',dict(at=[26,86],yaw=-.88,tilt=.13,seed=75,solar=9.3))
        ],
        'teams':[(area+('-third' if third else ''),dict(arena=area,mode='coop',third=third,seed=seed))
                for area,seed in [('canopy',43),('highrise',86),('switchyard',35)] for third in [False,True]],
        'flight':[
            ('aboard',dict(air='plane',seconds=1,mode='squad',automatic=True)),
            ('midpoint',dict(air='plane',seconds=9,automatic=True)),
            ('auto-jump',dict(air='fall',seconds=16.4,mode='squad',automatic=True)),
            ('jump',dict(air='fall',seconds=7,mode='royale')),
            ('chute',dict(air='chute',seconds=11,mode='squad')),
            ('steer',dict(air='chute',seconds=13,tilt=-.51,solar=9.12,seed=76))
        ],
        'halls':[
            ('library',dict(house='L',floor=1,u=2.2,v=1.82,yaw=.01,tilt=-.14)),
            ('library-study',dict(house='L',floor=2,u=-2.8,v=1.82,yaw=-.42,tilt=-.14)),
            ('studio',dict(house='V',floor=1,u=-2.8,v=1.82,tilt=-.16,yaw=-.46)),
            ('classroom',dict(house='BC',u=2.2,v=1.82,tilt=-.14,yaw=.01,lang='zh-Hant')),
            ('lecture',dict(house='BC',floor=2,u=5.1,v=1.82,tilt=-.14,yaw=.36,lang='zh-Hans')),
            ('stairs-down',dict(house='M',floor='top',u=-6.7,v=4.25,tilt=-.48)),
            ('stairs-up',dict(house='L',u=-8.9,v=5.55,tilt=.1)),
            ('stairs-mid',dict(house='M',floor=3.25,u=-8.9,v=0,tilt=.14,third=True)),
            ('doorway',dict(house='BC',floor=1,u=2.16,v=4.65,yaw=1.59,tilt=-.03)),
            ('landing',dict(house='V',floor=4.5,u=-7.8,v=-4.1,yaw=3.1416)),
            ('foyer',dict(house='M',u=1.1,v=4.1,yaw=1.67,third=True)),
            ('entry-passage',dict(house='L',u=-7.8,v=6.97,yaw=3.14,lang='zh-Hans')),
            ('exit',dict(house='L',floor='exit',u=0,v=-1.65,yaw=3.14,lang='zh-Hans')),
            ('office',dict(house='M',u=-2.8,v=1.82,tilt=-.18,yaw=-.45)),
            ('sport',dict(house='VS',u=.18,v=3.84)),
            ('lab',dict(house='W',u=2.2,v=1.82,tilt=-.14,yaw=0)),
            ('cafe',dict(house='GHX',u=.14,v=4.9,third=True)),
            ('gallery',dict(house='UG',u=5.9,v=4.6,yaw=.26)),
            ('stage',dict(house='JCA',u=.3,v=1.82,tilt=-.14,yaw=-.23))
        ]
    }
    if mode=='halls':
        check(page.evaluate('fieldDoors()')==66,'Expected 33 ground and 33 rooftop crossings')
        print('PASS  66 two-way entrances · walk through without interacting or teleporting',flush=True)
    for i,(name,values) in enumerate(views[mode]):
        print(name,page.evaluate('cfg=>fieldScene(cfg)',values),flush=True)
        frame(page,name)
        if i==0 or mode=='teams' and i%2==0:
            page.evaluate('fieldMap()')
            frame(page,name+'-map')
            page.locator('#atlasPlus').click()
            frame(page,name+'-zoom')
            if mode=='campus':
                for lang in ['zh-Hans','zh-Hant']:
                    page.evaluate('lang=>fieldScene({lang})',lang)
                    page.evaluate('fieldMap()')
                    page.evaluate("document.fonts.ready")
                    frame(page,name+'-map-'+lang)

def crossings(page):
    for name,values in [
        ('approach',dict(floor='door',u=6.8)),
        ('entry',dict(floor='door',u=1.2)),
        ('exit',dict(floor='exit',u=0,v=-1.65,yaw=3.14159)),
        ('passage',dict(floor='exit',u=0,v=-4.2,yaw=3.14159)),
        ('hallway',dict(floor='exit',u=0,v=-8,yaw=3.14159)),
        ('turn',dict(floor='exit',u=0,v=-4.2,yaw=2.9)),
        ('away',dict(floor='exit',u=0,v=-4.2,yaw=1.0)),
        ('return',dict(floor='door',u=6.8))
    ]:
        result=page.evaluate("""cfg=>{
            const gl=document.getElementById('world').getContext('webgl2')
            const before=programTotal
            const t=performance.now()
            const {stats}=fieldScene(cfg)
            const cpu=performance.now()-t
            const pixel=new Uint8Array(4)
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
            return {triangles:stats.triangles,calls:stats.calls,shaders:programTotal-before,cpu:Math.round(cpu),total:Math.round(performance.now()-t),error:gl.getError()}
        }""",dict(house='L',**values))
        print('CROSS',name,result,flush=True)
        check(not result['error'] and result['calls']>0,'Invalid draw')
        frame(page,name)

def fitting(page):
    choose(page,'#species','0')
    page.wait_for_function("document.body.dataset.cover==='panda'")
    frame(page,'title',640)
    page.locator('[data-mode="royale"]').click()
    frame(page,'lobby',410)
    page.locator('#store').click()
    page.locator('#suitLoading').wait_for(state='hidden')
    frame(page,'store',430)
    page.locator('[data-category=face]').click()
    page.locator('.merchTile[data-choice="9"]').click()
    frame(page,'animal-preview',750)
    page.locator('[data-category=sets]').click()
    for index in [2,3,4,6]:
        page.locator('.merchTile[data-choice="'+str(index)+'"]').click()
        frame(page,'sample-'+str(index),490)
    page.locator('.merchTile[data-choice="13"]').click()
    frame(page,'outfit',550)
    page.locator('#unlock').click()
    check(page.evaluate('fieldStats().kit.worn.fx>0'),'Missing purchased effect')
    for k in ['face','head','body','pack','pants','dye','fx']:
        page.locator('[data-category="'+k+'"]').click()
        if k=='face':page.locator('.merchTile[data-choice="4"]').click()
        frame(page,'try-'+k,760)
    for fx in [1,2,3,4,5,6,7]:
        page.locator('.merchTile[data-choice="'+str(fx)+'"]').click()
        frame(page,'effect-'+str(fx),410)
    page.locator('#spin').click()
    frame(page,'rear',1240)
    page.locator('#undoLook').click()
    check(page.locator('#inventory').is_hidden(),'Animal has no locked sets')
    page.locator('#exitStore').click()
    choose(page,'#avatar','female')
    page.locator('#store').click()
    page.locator('.merchTile[data-choice="13"]').click()
    page.locator('#unlock').click()
    page.locator('#inventory').click()
    frame(page,'owned')
    page.locator('#exitStore').click()
    choose(page,'#avatar','animal')
    choose(page,'#language','zh-Hans')
    page.wait_for_function("document.body.dataset.cover==='red-panda'")
    frame(page,'chinese',720)
    choose(page,'#language','zh-Hant')
    choose(page,'#species','11')
    page.wait_for_function("document.body.dataset.cover==='koala'")
    frame(page,'traditional',720)

def interactive(page):
    def state(s):
        page.wait_for_function("s=>document.body.dataset.state===s",arg=s)
    def aim():
        state('playing')
        page.wait_for_function("document.pointerLockElement?.id==='world' && document.body.dataset.look==='locked'")
        check(page.locator('#world').evaluate('e=>getComputedStyle(e).cursor')=='none','Cursor visible')
    def visibility(view):
        page.wait_for_function("v=>document.getElementById('world').dataset.view===v",arg=view)
    for mode in ['royale','squad','campaign','coop']:
        print('Starting',mode,flush=True)
        page.locator('[data-mode="'+mode+'"]').click()
        page.locator('#play').click()
        choose_veteran(page,expected=mode=='royale')
        aim()
        before=page.evaluate('fieldStats()')
        check(before['count']==OPENING_ROSTERS[mode],'Roster')
        if mode in ('royale','squad'):
            check(before['alive']==CAMPUS_PLAYERS and before['teams']==(CAMPUS_SQUADS if mode=='squad' else CAMPUS_PLAYERS),'First tick')
            check(before['zone'] and before['remaining']==0,'Expected a safe zone without a forced result timer')
            land(page)
            check(page.evaluate("""()=>{
                const [m,s]=document.getElementById('time').textContent.split(':').map(Number)
                const elapsed=fieldStats().clock-(60*m+s)
                return elapsed>=0&&elapsed<1.2&&!document.getElementById('time').classList.contains('running')
            }"""),'Campus timer must show elapsed time')
            page.keyboard.press('v')
            visibility('third')
            page.mouse.down(button='right')
            visibility('first')
            page.mouse.up(button='right')
            visibility('third')
            page.keyboard.press('v')
            visibility('first')
            print(CAMPUS_PLAYERS,'actors, elapsed time, over-the-shoulder view, optics and release verified',flush=True)
        page.mouse.move(515,310)
        y=page.evaluate('fieldStats().yaw')
        page.mouse.move(574,310)
        page.wait_for_function('y=>Math.abs(y-fieldStats().yaw)>.025',arg=y)
        check(page.evaluate('fieldStats().shots')==0,'Mouse movement fired')
        page.mouse.click(548,308,button='middle')
        page.wait_for_function('fieldStats().marker')
        page.keyboard.press('m')
        state('tactical')
        page.wait_for_function('!document.pointerLockElement')
        frozen=page.evaluate('fieldStats().clock')
        page.keyboard.press('Delete')
        page.wait_for_function("document.getElementById('atlasClear').disabled")
        target=page.locator('#atlas').bounding_box()
        page.mouse.click(target['x']+target['width']*.465,target['y']+target['height']*.654)
        page.wait_for_function("!document.getElementById('atlasClear').disabled")
        page.locator('#atlasPlus').click()
        check(page.evaluate('fieldStats().clock')==frozen,'Map did not pause')
        page.keyboard.press('m')
        aim()
        page.wait_for_function('fieldStats().marker')
        page.keyboard.press('Backspace')
        page.wait_for_function('!fieldStats().marker')
        page.keyboard.press('m')
        state('tactical')
        page.locator('#atlasClose').click()
        aim()
        page.keyboard.press('Escape')
        state('paused')
        page.locator('#resume').click()
        aim()
        if mode in ('campaign','coop'):page.keyboard.press('Space')
        page.mouse.down()
        try:page.wait_for_function('fieldStats().shots>0')
        finally:page.mouse.up()
        page.keyboard.press('Escape')
        state('paused')
        page.locator('#leave').click()
        state('menu')
        print(mode,'capture, view, mark, map, resume, fire, menu passed',flush=True)

parser=argparse.ArgumentParser()
parser.add_argument('mode',choices=['teams','campus','closet','input','flight','halls','crossings'])
parser.add_argument('--width',type=int,default=1344)
parser.add_argument('--output',type=Path,default=root/'test-output')
args=parser.parse_args()
out=args.output/args.mode
out.mkdir(parents=True,exist_ok=True)
errors=[]
def error(value):
    print('Browser error',str(value)[:2200],flush=True);errors.append(str(value)[:600])
with local_site(test_script()) as url,sync_playwright() as driver:
    flags=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-networking','--mute-audio']
    browser=driver.chromium.launch(channel='chrome',headless=True,args=flags)
    page=browser.new_page(viewport=dict(width=args.width,height=round(args.width*9/16)),service_workers='block')
    page.set_default_timeout(360000 if args.mode=='input' else 150000)
    page.add_init_script('globalThis.AudioContext=globalThis.webkitAudioContext=undefined')
    if args.mode=='crossings':
        page.add_init_script("""window.programTotal=0
            const proto=WebGL2RenderingContext.prototype,create=proto.createProgram
            proto.createProgram=function(){programTotal++;return create.call(this)}""")
    page.on('pageerror',lambda e:error(e.stack or e))
    page.on('console',lambda line:error(line.text) if line.type=='error' else None)
    page.on('response',lambda r:error([r.status,r.url]) if r.status>=400 else None)
    try:
        base='?mode=royale&quality='+('performance' if args.mode=='input' else 'ultra')
        page.goto(url+base,wait_until='domcontentloaded')
        page.wait_for_function("document.body.dataset.loaded==='true'||document.body.dataset.state==='error'",timeout=180000)
        check(page.evaluate("document.body.dataset.loaded==='true'"),'Scene load failed')
        print(browser.version,'loaded',flush=True)
        if args.mode=='closet':fitting(page)
        elif args.mode=='input':interactive(page)
        elif args.mode=='crossings':crossings(page)
        else:screens(page,args.mode)
        check(not errors,str(errors))
    except Exception:
        print(page.evaluate("typeof fieldStats==='function'?fieldStats():document.body.dataset.state"),flush=True)
        frame(page,'failure')
        raise
    finally:
        browser.close()
