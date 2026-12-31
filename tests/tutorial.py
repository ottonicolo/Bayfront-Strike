import argparse
from contextlib import nullcontext
from pathlib import Path
import re
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright
from player import check, local_site, root
from portable import INTRO
from picker import choose

STEPS = ['KeyW','KeyA','KeyD','KeyS','ShiftLeft','Space','ControlLeft','look','aim','fire',
         'KeyR','KeyQ','KeyV','KeyM','pin','closeMap','end']
ACTIONS = {'look':'Move mouse','aim':'Right click','fire':'Left click','pin':'Left click',
           'ShiftLeft':'Shift','Space':'Space','ControlLeft':'Ctrl','closeMap':'M'}
BOUNDS = """()=>{
    const issues=[]
    for(const el of document.querySelectorAll('#welcome:not([hidden]) button,#introSkip,#introMap,#introKey,#introDone,#introAmmo,.instruction')){
        if(!el.getClientRects().length)continue
        const b=el.getBoundingClientRect()
        if(b.x< -1||b.y< -1||b.right>innerWidth+1||b.bottom>innerHeight+1)
            issues.push([el.id||el.className,b.x,b.y,b.width,b.height])
        if(el.matches('button,canvas')&&!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))
            issues.push([el.id,'covered'])
    }
    return issues
}"""

def snapshot(page,folder,name):
    if folder:
        page.screenshot(path=folder/f'tutorial-{name}.png',animations='disabled',timeout=90000)

def preference(page,value):
    actual=page.evaluate('key=>localStorage.getItem(key)',INTRO)
    check(actual==value,f'Intro flag {actual!r}, expected {value!r}')

def visible(page,selector):
    page.locator(selector).wait_for(state='visible')

def welcome(page,folder,lang):
    visible(page,'#welcome')
    visible(page,'#veteran')
    visible(page,'#beginner')
    labels=page.locator('#welcome button b').all_text_contents()
    expected=['I’m new','I’ve played before'] if lang=='en' else ['我是新玩家','我是老玩家']
    check(labels==expected and page.locator('html').get_attribute('lang')==lang,str((labels,lang)))
    preference(page,None)
    check(not page.evaluate(BOUNDS),'Welcome layout')
    snapshot(page,folder,'welcome-'+lang)

def ready(page,action,timeout=60000):
    selector=f'body[data-state=tutorial] #lesson[data-action="{action}"][data-busy=false]'
    control=' #introDone' if action=='end' else ' #introKey'
    page.locator(selector+control).wait_for(state='visible',timeout=timeout)
    faults=page.evaluate(BOUNDS)
    check(not faults,str((action,faults)))

def pointer(page,locked):
    page.wait_for_function("""locked=>{
        const world=document.getElementById('world')
        const actual=document.pointerLockElement||document.webkitPointerLockElement
        const mode=document.body.dataset.look
        if(!locked)return !actual&&!mode
        if(!world.requestPointerLock&&!world.webkitRequestPointerLock)return mode==='relative'
        return actual===world&&mode==='locked'&&getComputedStyle(world).cursor==='none'
    }""",arg=locked,polling=40,timeout=30000)

def release_lesson(page,action):
    pointer(page,True)
    page.keyboard.press('Escape')
    pointer(page,False)
    visible(page,f'#lesson[data-action="{action}"][data-released=true] #introSkip')
    check(page.locator('body').get_attribute('data-state')=='tutorial','Escape ended the tutorial')

def recapture_lesson(page,action):
    release_lesson(page,action)
    check(page.locator('#introText').text_content()=='Resume','Missing click-to-resume prompt')
    if action=='KeyW':
        page.keyboard.press('KeyW')
        page.wait_for_timeout(250)
        pointer(page,False)
    page.mouse.click(310,264)
    pointer(page,True)
    check(page.locator('#lesson').evaluate("""(e,action)=>e.dataset.action===action&&
        e.dataset.released==='false'&&e.dataset.busy==='false'""",action),
        'The capture click also performed '+action)

def unchanged(page,key,compare=False):
    target=page.locator('#lesson')
    action=target.get_attribute('data-action')
    if compare:
        page.evaluate('document.fonts.ready.then(()=>true)')
        before=page.screenshot(animations='disabled')
    page.keyboard.press(key)
    check(target.get_attribute('data-busy')=='false' and target.get_attribute('data-action')==action,
          f'{key} advanced {action}')
    if compare:
        page.wait_for_timeout(850)
        check(before==page.screenshot(animations='disabled'),f'Unexpected motion during {action}')

def input_step(page,action):
    if action in ('look','aim','fire'):
        canvas=page.locator('#world').bounding_box()
        check(canvas,'Missing 3D practice view')
        x=canvas['x']+canvas['width']*.56
        y=canvas['y']+canvas['height']*.47
        if action=='look':
            page.mouse.move(x-60,y+15)
            page.mouse.move(x,y,steps=3)
        else:
            page.mouse.click(x,y,button='left' if action=='fire' else 'right')
    elif action=='pin':
        page.locator('#introMap').click()
    else:
        page.keyboard.press('KeyM' if action=='closeMap' else action)

def loaded(page):
    page.locator('body[data-loaded=true] #play:enabled').wait_for(state='visible',timeout=210000)
    visible(page,'#avatarChoice')
    visible(page,'#speciesChoice')
    check(page.locator('#avatar').evaluate("e=>e.value==='animal'&&+e.dataset.face>=8&&+e.dataset.face<20"),
          'Expected a random animal on first visit')
    check(page.locator('#progress').is_hidden() and page.locator('#continue').is_enabled(), 'Loading gate not released')
    check(page.evaluate("""()=>{
        const pct=document.documentElement.style.getPropertyValue('--load-progress')
        return pct==='100%'&&pct===document.getElementById('percent').textContent&&
            pct===document.querySelector('#progress b').style.width
    }"""),'Tutorial became playable before full progress')

def face(page,key):
    avatar=page.locator('#avatar')
    value=avatar.evaluate('e=>e.value')
    if value!=key:choose(page,'#avatar',key)
    if key=='animal':choose(page,'#species','0')
    index=int(avatar.get_attribute('data-face'))
    page.wait_for_function("""name=>{
        const p=document.getElementById('portraits')
        return document.body.dataset.cover===name&&Number(p.dataset.layer)===Number(getComputedStyle(p.querySelector('b')).opacity)
    }""",arg='panda' if key=='animal' else key,timeout=30000)
    check(index in {'animal':[8],'male':range(4),'female':range(4,8)}[key] and
          page.locator('#world').get_attribute('data-face')==str(index),'Character selection '+key)
    return index

def practice(page,folder):
    loaded(page)
    selected=face(page,'animal')
    snapshot(page,folder,'panda')
    page.locator('#play').click()
    welcome(page,folder,'en')
    page.locator('#welcomeClose').click()
    visible(page,'body[data-state=menu] #online')
    preference(page,None)
    check(page.locator('#avatar').get_attribute('data-face')==str(selected) and
          page.locator('#avatar').evaluate("e=>e.value")=='animal','Closing the welcome changed the character')
    page.locator('#online').click()
    visible(page,'#welcome')
    page.locator('#beginner').click()
    ammo={}
    for index,action in enumerate(STEPS):
        ready(page,action,180000 if index==0 else 60000)
        pointer(page,action not in ('pin','closeMap','end'))
        if action in ('KeyW','look','fire'):recapture_lesson(page,action)
        if action in ['KeyW','look','fire','KeyM','pin','closeMap','end']:snapshot(page,folder,action)
        if action=='end':break
        preference(page,None)
        key=page.locator('#introKey').text_content()
        label=ACTIONS.get(action,action.removeprefix('Key'))
        check(key==label,str((action,key,label)))
        check(page.locator('#introCount').text_content()==f'{index+1} / 16','Step counter '+action)
        check(page.locator('#introMap').is_visible()==(action in ['pin','closeMap']),'Map visibility '+action)
        if action in ['fire','KeyR','KeyQ','KeyV']:
            value=page.locator('#introAmmo').text_content()
            match=re.search(r'(\d+)\s*/\s*(\d+)',value)
            check(match,'Ammo '+value)
            ammo[action]=(value.split('·')[0].strip(),int(match[1]),int(match[2]))
        if action=='KeyM':
            check(page.locator('#world').get_attribute('data-view')=='third','Third person not active')
            check(page.locator('#world').get_attribute('data-face')==str(selected),'Tutorial lost character')
        unchanged(page,'KeyS' if index==0 else 'KeyZ',action in ('KeyW','KeyR','pin'))
        input_step(page,action)
    check(ammo['KeyR'][1]==ammo['fire'][1]-1 and ammo['KeyR'][2]==ammo['fire'][2],'Shot count '+str(ammo))
    check(ammo['KeyQ'][1]>ammo['KeyR'][1] and ammo['KeyQ'][2]<ammo['KeyR'][2],'Reload '+str(ammo))
    check(ammo['KeyQ'][0]!=ammo['KeyV'][0],'Sidearm '+str(ammo))
    page.locator('#introDone').click()
    visible(page,'body[data-state=room] #partyCreate')
    pointer(page,False)
    preference(page,'done')
    snapshot(page,folder,'room')
    print('PASS  All 16 steps, wrong keys, static practice, ammo, map and room return',flush=True)
    page.locator('#partyClose').click()
    page.locator('#settings').click()
    page.locator('[data-binding=KeyW]').click()
    page.keyboard.press('KeyZ')
    check(page.locator('[data-binding=KeyW]').text_content()=='Z','Custom forward binding')
    page.locator('#replayIntro').click()
    ready(page,'KeyW')
    check(page.locator('#introKey').text_content()=='Z','Custom prompt')
    snapshot(page,folder,'custom')
    unchanged(page,'KeyW')
    page.keyboard.press('KeyZ')
    ready(page,'KeyA')
    release_lesson(page,'KeyA')
    page.locator('#introSkip').click()
    visible(page,'body[data-state=options] #replayIntro')
    pointer(page,False)
    check(page.locator('[data-binding=KeyW]').text_content()=='Z','Binding changed during replay')
    page.locator('#options .close').click()
    page.reload(wait_until='domcontentloaded')
    page.locator('#online:enabled').click()
    visible(page,'body[data-state=room] #partyCreate')
    check(page.locator('#welcome').is_hidden(),'Repeated first-visit dialog')
    preference(page,'done')
    print('PASS  Settings replay, remapped keys, return to settings and reload',flush=True)

def invitation(page,folder):
    welcome(page,folder,'zh-Hans')
    check(page.locator('#room').is_hidden(),'Invitation opened before player choice')
    page.locator('#veteran').click()
    visible(page,'body[data-state=room] #partyApply')
    check(page.locator('#partyCode').input_value()=='ABCD23YZ','Missing invitation')
    preference(page,'done')
    snapshot(page,folder,'invitation')
    print('PASS  Veteran invitation remains offline pending explicit application',flush=True)

def skip(page,folder):
    loaded(page)
    selected=face(page,'female')
    page.locator('#play').click()
    welcome(page,folder,'zh-Hant')
    page.locator('#beginner').click()
    ready(page,'KeyW',180000)
    preference(page,None)
    page.keyboard.press('KeyW')
    ready(page,'KeyA')
    release_lesson(page,'KeyA')
    snapshot(page,folder,'skip')
    page.locator('#introSkip').click()
    page.locator('body[data-state=playing][data-game-mode=campaign]').wait_for(state='attached')
    pointer(page,True)
    preference(page,'done')
    check(page.locator('#lesson').is_hidden(),'Tutorial remained visible in game')
    check(page.locator('#world').get_attribute('data-face')==str(selected),'Campaign did not inherit the chosen character')
    snapshot(page,folder,'campaign')
    print('PASS  Early skip starts the selected campaign',flush=True)

def pointer_modes(page,folder):
    loaded(page)
    for index,mode in enumerate(('royale','squad','campaign','coop')):
        page.locator(f'#modes button[data-mode="{mode}"]').click()
        page.locator('#play').click()
        if not index:page.locator('#veteran').click()
        running=f'body[data-state=playing][data-game-mode="{mode}"]'
        page.locator(running).wait_for(state='attached')
        pointer(page,True)
        for native in (False,True):
            if native:
                page.evaluate('document.exitPointerLock()')
            else:
                page.keyboard.press('Escape')
            visible(page,'body[data-state=paused] #resume')
            pointer(page,False)
            if native:
                page.locator('#resume').click()
            else:
                check(page.evaluate("document.elementFromPoint(30,30).id==='overlay'"),'Pause backdrop blocked')
                page.mouse.click(30,30)
            pointer(page,True)
            check(page.locator(running).count()==1,'Did not resume '+mode)
        page.keyboard.press('Escape')
        visible(page,'#leave')
        pointer(page,False)
        page.locator('#leave').click()
        visible(page,'body[data-state=menu] #play')
        pointer(page,False)
        print('PASS ',mode,'launch, Escape and one-click recapture, native unlock, clean exit',flush=True)

def exercise(browser,url,case,args):
    run,query={'full':(practice,'?lang=en'),'veteran':(invitation,'?lang=zh-Hans#room=ABCD23YZ'),
               'pointer':(pointer_modes,'?lang=en&quality=performance'),
               'skip':(skip,'?lang=zh-Hant&mode=campaign&arena=switchyard')}[case]
    page=browser.new_page(viewport={'width':1152,'height':720},service_workers='block')
    page.set_default_timeout(180000)
    issues=[]
    page.on('pageerror',lambda e:issues.append(str(e)[:280]))
    page.on('websocket',lambda ws:issues.append('Unexpected socket '+ws.url))
    page.on('response',lambda r:issues.append((r.status,r.url)) if r.status>=400 else None)
    def gate(route):
        target=urlsplit(route.request.url)
        if target.scheme in ('http','https') and target.netloc!=urlsplit(url).netloc:
            issues.append('External request '+target.netloc)
            return route.abort()
        route.continue_()
    page.route('**/*',gate)
    page.route_web_socket('**',lambda route:(issues.append('Unexpected socket'),route.close()))
    try:
        page.goto(url+query,wait_until='domcontentloaded')
        page.wait_for_function("document.getElementById('online')?.disabled===false")
        preference(page,None)
        run(page,args.screens)
        check(not issues,str(issues))
    except BaseException:
        snapshot(page,args.screens,case+'-failure')
        state=page.evaluate("""()=>[document.body.dataset.state,document.querySelector('#lesson')?.dataset.action,
          document.querySelector('#lesson')?.dataset.busy,document.getElementById('introKey')?.textContent,
          document.getElementById('problem')?.textContent,document.body.dataset.look,document.pointerLockElement?.id,
          document.getElementById('lesson')?.dataset.released,document.hasFocus()]""")
        print('FAIL ',case,state,issues,flush=True)
        raise
    finally:
        page.close()

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--site',type=Path,default=root/'site')
    parser.add_argument('--url')
    parser.add_argument('--browser',default='chrome',choices=['chrome','chromium','msedge','webkit'])
    parser.add_argument('--screens',type=Path)
    parser.add_argument('--case',choices=['full','skip','veteran','pointer','all'],default='all')
    args=parser.parse_args()
    if args.screens:args.screens.mkdir(parents=True,exist_ok=True)
    target=nullcontext(args.url) if args.url else local_site(None,args.site.resolve())
    flags=['--mute-audio','--disable-background-networking','--enable-unsafe-swiftshader','--use-angle=swiftshader']
    with target as url,sync_playwright() as driver:
        browser=driver.webkit.launch() if args.browser=='webkit' else driver.chromium.launch(
            channel=None if args.browser=='chromium' else args.browser,args=flags)
        try:
            for case in (['full','veteran','skip'] if args.case=='all' else [args.case]):
                exercise(browser,url,case,args)
        finally:
            browser.close()

if __name__=='__main__':
    main()
