import argparse
from contextlib import nullcontext
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from player import check, local_site, root
from portable import choose_veteran, flight, launch_button, launcher, mode_select, playing

LAYERS = ['bounce.bin', 'city.bin', 'district.bin', 'shore.bin', 'skyline.bin', 'timber.bin']


def launch(driver, url):
    flags = ['--mute-audio', '--disable-background-networking', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    browser = driver.chromium.launch(channel='chrome', headless=True, args=flags)
    errors, layers, delayed = [], [], []
    page = browser.new_page(viewport={'width':960, 'height':560}, device_scale_factor=.5, service_workers='block')
    page.set_default_timeout(180000)
    page.on('pageerror', lambda e: errors.append(str(e)[:480]))
    page.on('console', lambda m: errors.append(m.text[:350]) if m.type=='error' else None)
    page.on('request', lambda r: layers.append(urlsplit(r.url).path.rsplit('/',1)[-1])
            if urlsplit(r.url).path.endswith('.bin') else None)
    page.on('response', lambda r: errors.append([r.url, r.status]) if r.status>=400 else None)
    page.route('**/city.bin', lambda route: delayed.append(route))
    click = lambda selector: page.locator(selector).click()
    state = lambda key: page.locator('body[data-state='+key+']').wait_for(state='attached')
    summary = lambda: page.evaluate("""()=>{
        const resources=performance.getEntriesByType('resource')
        return [resources.length, resources.reduce((n,r)=>n+r.encodedBodySize,0), Math.round(performance.now())]
    }""")

    def blocked():
        state('menu')
        page.wait_for_function("!document.getElementById('settings').disabled")
        check(len(delayed)==1 and layers.count('city.bin')==1, 'Expected one pending city layer')
        check(page.locator('#play').is_disabled() and page.locator('#continue').is_disabled(),
              'A match can start before the campus is ready')
        check(page.locator('body').get_attribute('data-loaded')!='true' and
              page.locator('#percent').text_content().strip()!='100%', 'Premature completion')
        check(not page.evaluate('document.pointerLockElement'), 'Loading captured the pointer')

    def release():
        check(len(delayed)==1, 'Duplicated city download')
        delayed.pop().continue_()
        page.wait_for_function("performance.getEntriesByType('resource').some(r=>r.name.endsWith('city.bin'))", polling=100)

    def ready():
        page.wait_for_function("document.body.dataset.loaded==='true'||document.body.dataset.state==='error'")
        state('menu')
        check(page.locator('#percent').text_content().strip()=='100%' and page.locator('#play').is_enabled(),
              'Launch is unavailable after the scene has loaded')
        launcher(page, False)
        check(sorted(layers)==LAYERS, 'Expected one copy of the six shared layers, got '+str(layers))
        check(not errors,str(errors))

    def start(mode, first=False):
        mode_select(page, mode)
        launch_button(page)
        choose_veteran(page, expected=first)
        playing(page)
        check(page.locator('body').get_attribute('data-game-mode')==mode, 'Wrong active mode')
        if mode in ('royale','squad'):
            flight(page, 'plane')
            page.locator('#blue:text-is("100")').wait_for(state='attached')
        else:
            page.keyboard.press('Space')
            page.locator('#world[data-phase=live]').wait_for(state='attached')
            page.wait_for_function("Number(document.getElementById('ammo').textContent)>0")

    def lobby():
        page.keyboard.press('Escape')
        state('paused')
        click('#leave')
        state('menu')

    try:
        with page.expect_request('**/city.bin'):
            page.goto(url+'?mode=royale&lang=zh-Hans',wait_until='domcontentloaded')
        blocked()
        mode_select(page,'campaign')
        click('#following')
        mode_select(page,'coop')
        blocked()
        release()
        ready()
        check(page.locator('body').get_attribute('data-menu-mode')=='coop', 'Mode changed when the download finished')
        print('Shared requests, encoded bytes, time in ms',summary(),flush=True)
        launch_button(page)
        state('welcome')
        page.keyboard.press('Escape')
        state('menu')
        check(not page.evaluate('document.pointerLockElement'), 'Welcome cancellation captured the pointer')
        start('coop',first=True)
        page.locator('#world[data-area=switchyard]').wait_for(state='attached')
        initial=int(page.locator('#ammo').text_content())
        page.mouse.down()
        try:
            page.wait_for_function("n=>Number(document.getElementById('ammo').textContent)<n",arg=initial)
        finally:
            page.mouse.up()
        lobby()
        page.context.set_offline(True)
        for mode in ('royale','squad','campaign','coop'):
            start(mode)
            lobby()
        check(sorted(layers)==LAYERS and not errors,'Unexpected re-fetch or error '+str([layers,errors]))
        print('PASS  One download per layer, blocked early launch, welcome cancellation and four offline modes',flush=True)
        page.context.set_offline(False)
        layers.clear()
        page.goto(url+'?outfit=003&lang=zh-Hant',wait_until='domcontentloaded')
        state('outfitter')
        page.locator('#suitLoading').wait_for(state='hidden')
        check(page.locator('#coins').text_content()=='1,200','Link charged for a preview')
        check(page.locator('.merchTile[aria-pressed=true]').get_attribute('data-choice')=='2','Incorrect linked outfit')
        check(not layers,'Fitting room loaded a battle scene')
        print('Fitting room requests, encoded bytes, time in ms',summary(),flush=True)
        with page.expect_request('**/city.bin'):
            click('#exitStore')
        blocked()
        click('#store')
        state('outfitter')
        release()
        state('outfitter')
        check(page.locator('#play').is_disabled(), 'Fitting room enabled a background match')
        page.keyboard.press('Escape')
        ready()
        start('royale')
        lobby()
        check(sorted(layers)==LAYERS and not errors,str([layers,errors]))
        print('PASS  Outfit preview before loading, reopening during download and a single campus initialization',flush=True)
    finally:
        if errors:
            print(errors[:5], flush=True)
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--public',action='store_true')
    args = parser.parse_args()
    target = nullcontext('https://ottonicolo.github.io/PolyU-Battleground/') if args.public else local_site(None,root/'target/web')
    with target as site, sync_playwright() as driver:
        launch(driver, site)
