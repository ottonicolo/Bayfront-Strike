import argparse
import os
import sys
from playwright.sync_api import sync_playwright
from player import bundle, check, local_site, practice_fixture
from portable import choose_veteran, launch_button

software=os.environ.get('GITHUB_ACTIONS')=='true'

fixture = """
const actual = Element.prototype.requestPointerLock
globalThis.lockTest = 'native'
Object.defineProperty(Element.prototype, 'requestPointerLock', {
  configurable: true,
  get() {
    if (lockTest === 'missing') return undefined
    if (lockTest === 'silent') return function() {}
    if (lockTest === 'denied') return () => Promise.reject(new DOMException('Blocked', 'NotAllowedError'))
    if (lockTest === 'threw') return () => { throw new DOMException('No focus', 'WrongDocumentError') }
    return actual
  }
})
"""

def launch(play,name):
    if name=='webkit':
        return play.webkit.launch(headless=True)
    args=['--mute-audio','--disable-background-networking']
    if software:args+=['--enable-unsafe-swiftshader','--use-angle=swiftshader']
    elif sys.platform=='darwin':
        args.append('--use-angle=metal')
    return play.chromium.launch(headless=True,channel=None if name=='chromium' else name,args=args)

def wait(page,condition):
    page.wait_for_function('()=>{const a=readPlayer();return '+condition+'}',polling=45,timeout=60000)

def captured(page,kind):
    if kind=='locked':
        wait(page,"a.lock==='world'&&!a.drag&&!a.free")
    else:
        wait(page,"!a.lock&&a.drag&&!a.free")
    check(page.evaluate("getComputedStyle(document.getElementById('world')).cursor")=='none','Visible cursor in play')
    check(page.evaluate('document.body.dataset.look')==kind,'Incorrect mouse mode')

def released(page,state):
    wait(page,"a.state==='"+state+"'&&!a.lock&&!document.body.dataset.look")
    check(page.evaluate("getComputedStyle(document.getElementById('world')).cursor!=='none'"),'Cursor still hidden')

def move(page):
    page.mouse.move(425,365,steps=3)
    before=page.evaluate('readPlayer()')
    page.mouse.move(715,300,steps=7)
    after=page.evaluate('readPlayer()')
    check(after['yaw']<before['yaw']-.31 and after['pitch']>before['pitch']+.04,'Mouse did not turn freely')
    check(after['shots']==before['shots'],'Movement fired a shot')

def border(page):
    def read():
        return page.evaluate('readPlayer()')
    def stopped():
        before=read()
        if before['state']=='playing':
            page.wait_for_function('t=>readPlayer().clock>=t+.2',arg=before['clock'],polling=75,timeout=55000)
        else:
            page.wait_for_timeout(280)
        after=read()
        check(after['yaw']==before['yaw'] and after['pitch']==before['pitch'],'Edge turn did not stop')
        check(after['shots']==before['shots'],'Unexpected shot while idle')
    def turn(x):
        page.mouse.move(x,326,steps=5)
        angle=read()['yaw']
        page.wait_for_function("a=>Math.abs(readPlayer().yaw-a)>.18",arg=angle,polling=70,timeout=55000)
    shots=read()['shots']
    turn(1276)
    start=read()
    page.wait_for_function('a=>readPlayer().yaw<a-2*Math.PI',arg=start['yaw'],polling=75,timeout=125000)
    check(read()['clock']-start['clock']<5,'Edge turn took longer than five seconds of play')
    page.mouse.move(1270,326)
    stopped()
    page.mouse.move(1277,712,steps=4)
    stopped()
    turn(3)
    page.mouse.move(-19,326)
    stopped()
    page.mouse.move(3,326)
    stopped()
    turn(1277)
    page.keyboard.press('Escape')
    released(page,'paused')
    stopped()
    page.locator('#resume').click()
    captured(page,'relative')
    stopped()
    check(read()['shots']==shots,'Steering fired a shot')
    print('No-button full turn, leave, reentry and cancellation passed',flush=True)


def exercise(browser,url,engine):
    errors=[]
    page=browser.new_page(viewport={'width':1280,'height':720},service_workers='block',device_scale_factor=.4 if software else 1)
    page.set_default_timeout(70000)
    page.add_init_script('globalThis.AudioContext=globalThis.webkitAudioContext=undefined')
    if engine in ['chrome','chromium']:
        page.add_init_script(fixture)
    page.on('pageerror',lambda e:errors.append(str(e)[:280]) or print(e.stack or str(e),flush=True))
    page.on('console',lambda line:print('Chrome',line.text[:800],flush=True) if line.type=='error' else None)
    gates=[]
    page.route('**/city.bin',lambda route:gates.append(route))
    with page.expect_request('**/city.bin',timeout=90000):
        page.goto(url+'?mode=campaign',wait_until='domcontentloaded',timeout=90000)
    page.wait_for_function("typeof readPlayer==='function'")
    check(len(gates)==1 and page.locator('#play').is_disabled(),'Early launch before scene warmup')
    released(page,'menu')
    gates.pop().continue_()
    page.wait_for_function("document.body.dataset.loaded==='true'",timeout=180000)
    launch_button(page)
    released(page,'welcome')
    page.keyboard.press('Escape')
    released(page,'menu')
    launch_button(page)
    choose_veteran(page,expected=True)
    wait(page,"a.state==='playing'&&['relative','locked'].includes(document.body.dataset.look)")
    kind=page.evaluate('document.body.dataset.look')
    check(kind=='locked' or engine=='webkit','Native capture failed on '+engine)
    captured(page,kind)
    page.evaluate('stationaryOpponents()')
    move(page)
    check(page.evaluate('readPlayer().shots')==0,'Play fired a shot')
    page.keyboard.down('Alt')
    wait(page,"a.free&&!a.lock&&!document.body.dataset.look")
    before=page.evaluate('readPlayer()')
    page.mouse.move(725,411,steps=5)
    after=page.evaluate('readPlayer()')
    check(all(before[k]==after[k] for k in ['clock','yaw','shots']),'Freed cursor changed the match')
    page.keyboard.up('Alt')
    captured(page,kind)
    move(page)
    page.keyboard.press('b')
    released(page,'shop')
    page.locator('#equip').click()
    captured(page,kind)
    page.keyboard.press('Space')
    wait(page,"a.phase==='live'")
    page.keyboard.press('Escape')
    released(page,'paused')
    page.locator('#resume').click()
    captured(page,kind)
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    released(page,'paused')
    page.locator('#resume').click()
    captured(page,kind)
    if kind=='locked':
        page.evaluate('document.exitPointerLock()')
        released(page,'paused')
        page.wait_for_timeout(350)
        released(page,'paused')
        page.locator('#resume').click()
        captured(page,kind)
    check(page.evaluate('readPlayer().shots')==0,'Menu interactions fired a shot')
    if engine=='webkit' and kind=='relative':
        border(page)
    if engine in ['chrome','chromium']:
        for mode in ['denied','threw','missing','silent']:
            page.keyboard.press('Escape')
            released(page,'paused')
            page.evaluate('m=>{lockTest=m}',mode)
            page.locator('#resume').click()
            captured(page,'relative')
            move(page)
            if mode=='missing':
                border(page)
            shots=page.evaluate('readPlayer().shots')
            page.mouse.click(647,387)
            wait(page,'a.shots>'+str(shots))
            page.evaluate("lockTest='native'")
            page.mouse.click(621,384)
            captured(page,'locked')
            move(page)
            print(engine,mode,'fallback and retry passed',flush=True)
    page.keyboard.press('Escape')
    released(page,'paused')
    page.locator('#leave').click()
    released(page,'menu')
    launch_button(page)
    choose_veteran(page,expected=False)
    captured(page,kind)
    move(page)
    check(not errors,str(errors))
    page.close()
    print(engine,kind,'loading guard, welcome cancellation, aim, Alt, shop, Esc, blur, restart passed',flush=True)

def hybrid(browser,url):
    page=browser.new_page(viewport={'width':1152,'height':690},has_touch=True,service_workers='block',device_scale_factor=.4 if software else 1)
    page.add_init_script("""
        const query=window.matchMedia
        window.matchMedia=name=>['(pointer:coarse)','(any-pointer:fine)','(any-hover:hover)'].includes(name.replace(/ /g,''))?
          {matches:true}:query.call(window,name)
    """)
    page.goto(url+'?mode=campaign',wait_until='domcontentloaded')
    page.wait_for_function("document.body.dataset.loaded==='true'",timeout=180000)
    check(page.locator('body').get_attribute('data-entry')=='desktop','Hybrid device opened mobile preview')
    launch_button(page)
    choose_veteran(page,expected=True)
    captured(page,'locked')
    move(page)
    page.keyboard.press('Escape')
    released(page,'paused')
    page.locator('#resume').tap()
    wait(page,"a.state==='playing'&&!a.lock&&!document.body.dataset.look&&!document.getElementById('touch').hidden")
    page.mouse.click(615,307)
    captured(page,'locked')
    move(page)
    page.close()
    print('chrome hybrid pointer switch passed',flush=True)

def main():
    global software
    parser=argparse.ArgumentParser()
    parser.add_argument('--browsers',nargs='+',choices=['chrome','msedge','webkit','chromium'],default=['chrome'])
    parser.add_argument('--swiftshader',action='store_true')
    args=parser.parse_args()
    software=software or args.swiftshader
    with local_site(bundle(extra=practice_fixture)) as url,sync_playwright() as play:
        for engine in args.browsers:
            browser=launch(play,engine)
            try:
                exercise(browser,url,engine)
                if engine in ['chrome','chromium']:
                    hybrid(browser,url)
            finally:
                browser.close()

if __name__=='__main__':
    main()
