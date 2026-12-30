import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from player import bundle,check,local_site,root

fixture="""
import {looks as outfits} from './wardrobe.js'
window.fieldSet=i=>profile.dress(outfits[i])
window.fieldStats=()=>({state,look:document.body.dataset.look,view:$('world').dataset.view,
    count:game?.actors.length,alive:game?.alive,clock:game?.time,seed:game?.seed,yaw:game?.hero.yaw,shots:game?.hero.fired,
    kit:profile.locker,marker:!$('waypoint').hidden,stats:stage?.stats})
window.fieldScene=({arena='canopy',mode='royale',seed=73,at,yaw,seconds=0,third=false,tilt,lang='en',detail='ultra'})=>{
  stop()
  if(state==='tactical')display.unmap()
  input.leave()
  configure({lang,quality:detail})
  translate(lang)
  setView(third)
  game=createGame({arena,mode,weapon:'rifle'},seed)
  profile.lineup(game.seed)
  body.dataset.gameMode=mode
  stage.configure(profile.options,profile.locker)
  stage.select(game)
  setState('playing')
  game.ready()
  if(seconds>0){
    game.auto=true
    for(let n=0;n<seconds*120&&game.phase!=='end';n++){
      game.step()
      if(n+4<seconds*120)game.drain()
    }
    game.auto=false
  }
  const a=game.hero
  if(!a.alive||game.phase==='end')throw Error('Inactive player')
  if(at){
    a.position.set(at[0],at[2]??game.arena.elevation(at[0],at[1]),at[1])
  }
  if(yaw!=null)a.yaw=yaw
  if(tilt!=null||!seconds)a.pitch=tilt??-.065
  const ev=game.drain()
  stage.render(game,1/60,ev)
  display.paint(game,stage,ev)
  return fieldStats()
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
            ('arrival',{}),
            ('green',dict(at=[2,32],yaw=.12,third=True,seed=285)),
            ('library',dict(at=[4,-56],yaw=.073,tilt=.21,seed=74)),
            ('station',dict(at=[-131,12],yaw=1.26,third=True,seed=63)),
            ('stadium',dict(at=[163,26],yaw=0,tilt=-.08,seed=115)),
            ('deep',dict(seconds=38,third=True,seed=14)),
            ('circle',dict(seconds=129,seed=3,third=True)),
        ],
        'teams':[(level+('-third' if third else ''),dict(arena=level,mode='clash',third=third,seed=seed))
                for level,seed in [('canopy',43),('highrise',86),('switchyard',35)] for third in [False,True]]
    }
    for i,(name,values) in enumerate(views[mode]):
        if name=='green':check(page.evaluate('fieldSet(45)'),'Unlock suit for third-person play')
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

def fitting(page):
    frame(page,'title')
    page.locator('[data-mode="royale"]').click()
    frame(page,'lobby',410)
    page.locator('#store').click()
    page.locator('#suitLoading').wait_for(state='hidden')
    frame(page,'store',430)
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
    page.locator('#inventory').click()
    frame(page,'owned')
    page.locator('#exitStore').click()
    page.locator('#language').select_option('zh-Hans')
    frame(page,'chinese')
    for w,h in [(390,844),(844,390),(320,568)]:
        page.set_viewport_size(dict(width=w,height=h))
        frame(page,'lobby-'+str(w))
        page.locator('#store').click()
        frame(page,'store-'+str(w),360)
        page.locator('#exitStore').click()

def interactive(page):
    def state(s):
        page.wait_for_function("s=>document.body.dataset.state===s",arg=s)
    def aim():
        state('playing')
        page.wait_for_function("document.pointerLockElement?.id==='world' && document.body.dataset.look==='locked'")
        check(page.locator('#world').evaluate('e=>getComputedStyle(e).cursor')=='none','Cursor visible')
    def visibility(view):
        page.wait_for_function("v=>document.getElementById('world').dataset.view===v",arg=view)
    for mode in ['royale','range','relay','clash']:
        print('Starting',mode,flush=True)
        page.locator('[data-mode="'+mode+'"]').click()
        page.locator('#play').click()
        aim()
        before=page.evaluate('fieldStats()')
        check(before['count']==(100 if mode=='royale' else 10),'Roster')
        if mode=='royale':
            check(before['alive']==100,'First tick')
            page.keyboard.press('v')
            visibility('third')
            page.mouse.down(button='right')
            visibility('first')
            page.mouse.up(button='right')
            visibility('third')
            page.keyboard.press('v')
            visibility('first')
            print('100 actors, over-the-shoulder view, optics and release verified',flush=True)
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
        if mode=='relay':page.keyboard.press('Space')
        page.mouse.down()
        try:page.wait_for_function('fieldStats().shots>0')
        finally:page.mouse.up()
        page.keyboard.press('Escape')
        state('paused')
        page.locator('#leave').click()
        state('menu')
        print(mode,'capture, view, mark, map, resume, fire, menu passed',flush=True)
        if mode=='range':page.locator('#following').click()
        if mode=='relay':page.locator('#following').click()

parser=argparse.ArgumentParser()
parser.add_argument('mode',choices=['teams','campus','closet','input'])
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
    page.set_default_timeout(110000)
    page.add_init_script('globalThis.AudioContext=globalThis.webkitAudioContext=undefined')
    page.on('pageerror',lambda e:error(e.stack or e))
    page.on('console',lambda line:error(line.text) if line.type=='error' else None)
    page.on('response',lambda r:error([r.status,r.url]) if r.status>=400 else None)
    try:
        base={'campus':'?mode=royale&quality=ultra','teams':'?quality=ultra','input':'?mode=royale'}.get(args.mode,'')
        page.goto(url+base,wait_until='domcontentloaded')
        page.wait_for_function("document.body.dataset.loaded==='true'||document.body.dataset.state==='error'",timeout=180000)
        check(page.evaluate("document.body.dataset.loaded==='true'"),'Scene load failed')
        print(browser.version,'loaded',flush=True)
        if args.mode=='closet':fitting(page)
        elif args.mode=='input':interactive(page)
        else:screens(page,args.mode)
        check(not errors,str(errors))
    except Exception:
        print(page.evaluate("typeof fieldStats==='function'?fieldStats():document.body.dataset.state"),flush=True)
        frame(page,'failure')
        raise
    finally:
        browser.close()
