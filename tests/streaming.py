import argparse
from contextlib import nullcontext
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from player import check, local_site, root
from portable import playing


def launch(driver, url):
    flags = ['--mute-audio', '--disable-background-networking', '--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    browser = driver.chromium.launch(channel='chrome', headless=True, args=flags)
    errors, layers, delayed = [], [], []
    page = browser.new_page(viewport={'width':1180, 'height':690}, service_workers='block')
    page.set_default_timeout(160000)
    page.on('pageerror', lambda e: errors.append(str(e)[:480]))
    page.on('console', lambda m: errors.append(m.text[:350]) if m.type=='error' else None)
    page.on('request', lambda r: layers.append(urlsplit(r.url).path.rsplit('/',1)[-1]) if r.url.endswith('.bin') else None)
    page.on('response', lambda r: errors.append([r.url, r.status]) if r.status>=400 else None)
    page.route('**/city.bin', lambda route: delayed.append(route))
    click = lambda selector: page.locator(selector).click()
    state = lambda key: page.locator('body[data-state='+key+']').wait_for(state='attached')
    summary = lambda: page.evaluate("""()=>{
        const resources=performance.getEntriesByType('resource')
        return [resources.length, resources.reduce((n,r)=>n+r.encodedBodySize,0), Math.round(performance.now())]
    }""")
    def lobby():
        page.keyboard.press('Escape')
        state('paused')
        click('#leave')
        state('menu')
    try:
        page.goto(url+'?mode=royale&view=third&lang=zh-Hans',wait_until='domcontentloaded')
        page.locator('body[data-loaded=true]').wait_for(state='attached')
        check(not layers, 'A city-only layer loaded in the campus lobby')
        print('Campus requests, encoded bytes, time in ms', summary(), flush=True)
        click('#play')
        playing(page)
        page.locator('#world[data-view=third]').wait_for(state='attached')
        page.locator('#blue:text-is("100")').wait_for(state='attached')
        lobby()
        check(not layers, 'Campus gameplay required city layers')
        with page.expect_request('**/city.bin'):
            click('[data-mode=range]')
        click('#play')
        state('starting')
        page.wait_for_function("()=>document.pointerLockElement?.id==='world'", polling=50)
        page.keyboard.press('Escape')
        state('menu')
        page.locator('body[data-loaded=true]').wait_for(state='attached')
        click('[data-mode=royale]')
        click('#play')
        playing(page)
        page.locator('#blue:text-is("100")').wait_for(state='attached')
        check(len(delayed)==1, 'More than one pending city download')
        delayed[0].continue_()
        page.wait_for_function("()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('city.bin'))",polling=100)
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
        check(page.evaluate("document.body.dataset.gameMode==='royale'"), 'Cancelled request replaced the new match')
        lobby()
        click('[data-mode=range]')
        click('#play')
        playing(page)
        page.locator('#ammo').wait_for()
        page.mouse.down()
        try:
            page.wait_for_function("()=>Number(document.querySelector('#ammo').textContent)<24")
        finally:
            page.mouse.up()
        lobby()
        check(sorted(layers)==['bounce.bin','city.bin','district.bin','shore.bin','skyline.bin','timber.bin'],
              'Unexpected city requests '+str(layers))
        print('Both environments, requests, encoded bytes, time in ms',summary(),flush=True)
        page.context.set_offline(True)
        for mode in ('royale','clash'):
            click('[data-mode='+mode+']')
            click('#play')
            playing(page)
            page.locator('#ammo').wait_for()
            lobby()
        check(len(layers)==6 and not errors, 'Unexpected re-fetch or error '+str(errors))
        print('PASS  campus only, cancelled load, map switch, one download per city layer and offline return',flush=True)
        page.context.set_offline(False)
        delayed.clear()
        with page.expect_request('**/city.bin'):
            page.goto(url,wait_until='domcontentloaded')
        click('#play')
        state('starting')
        page.keyboard.press('Escape')
        state('menu')
        click('[data-mode=royale]')
        click('#play')
        playing(page)
        page.locator('#blue:text-is("100")').wait_for(state='attached')
        check(len(delayed)==1,'Expected a single pending city layer')
        delayed[0].continue_()
        page.wait_for_function("()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('city.bin'))",polling=100)
        check(page.evaluate("document.body.dataset.gameMode==='royale'"),'Late city data interrupted Royale')
        print('PASS  campus play without waiting for a suspended city layer at default startup',flush=True)
        lobby()
        layers.clear()
        delayed.clear()
        page.goto(url+'?outfit=003&lang=zh-Hant',wait_until='domcontentloaded')
        state('outfitter')
        page.locator('#suitLoading').wait_for(state='hidden')
        check(page.locator('#coins').text_content()=='1,200','Link charged for a preview')
        check(page.locator('.merchTile[aria-pressed=true]').get_attribute('data-choice')=='2','Incorrect linked outfit')
        check(not layers,'Fitting room loaded a battle scene')
        print('Fitting room requests, encoded bytes, time in ms',summary(),flush=True)
        with page.expect_request('**/city.bin'):
            click('#exitStore')
        state('menu')
        check(len(delayed)==1,'The city did not resume once after fitting')
        click('#store')
        state('outfitter')
        delayed[0].continue_()
        page.wait_for_function("()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('city.bin'))",polling=100)
        page.keyboard.press('Escape')
        state('menu')
        click('#play')
        playing(page)
        check(layers.count('city.bin')==1,'Duplicated the city after fitting')
        lobby()
        check(not errors,str(errors))
        print('PASS  store deep link opens a preview with the starting balance intact',flush=True)
    finally:
        if errors:
            print(errors[:5], flush=True)
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--public',action='store_true')
    args = parser.parse_args()
    target = nullcontext('https://ottonicolo.github.io/Bayfront-Strike/') if args.public else local_site(None,root/'target/web')
    with target as site, sync_playwright() as driver:
        launch(driver, site)
