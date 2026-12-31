import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright

from player import check, local_site, root
from portable import INTRO

SIZES = [(1024, 768), (1280, 720), (1280, 800), (1366, 768), (1440, 900), (900, 1200), (1200, 900)]
HYBRID = """(()=>{
    const original=window.matchMedia.bind(window)
    const features=['(any-pointer:fine)','(any-hover:hover)','(pointer:coarse)','(any-pointer:coarse)']
    window.matchMedia=query=>original(features.includes(query.replaceAll(' ',''))?'(min-width:0px)':query)
})()"""
TARGETS = {
    'store': '#exitStore, #unlock, #mix, #finishFilter, #inventory:not([hidden]), #mirror, #sections button, #traits button, #undoLook',
    'atlas': '#atlasClose, #atlasClear, #atlasPlus, #atlasCenter, #atlasFit, #atlas'
}
MEASURE = """selector=>{
    const issues=[]
    for(const el of document.querySelectorAll(selector)){
        const r=el.getBoundingClientRect()
        const label=el.id||el.title||el.textContent
        if(!r.width||!r.height||r.left< -1||r.top< -1||r.right>innerWidth+1||r.bottom>innerHeight+1){
            issues.push([label,'bounds'])
            continue
        }
        const points=el.closest('#sections, .cartLine')?[.12,.5,.88]:[.5]
        for(const u of points){
            const hit=document.elementFromPoint(r.x+r.width*u,r.y+r.height*.5)
            if(!el.contains(hit)){
                issues.push([label,'covered',hit?.id||hit?.tagName])
                break
            }
        }
    }
    if(document.body.dataset.state==='outfitter'){
        const grid=document.getElementById('merch').getBoundingClientRect()
        const chosen=document.querySelector('.merchTile[aria-pressed=true]').getBoundingClientRect()
        if(chosen.top<grid.top-1||chosen.bottom>grid.bottom+1){
            issues.push(['selected outfit',chosen.top-grid.top,chosen.bottom-grid.bottom])
        }
        const clipped=new Set()
        for(const label of document.querySelectorAll('.merchTile b,.merchTile span')){
            if(label.scrollWidth>label.clientWidth+1)clipped.add(label.textContent)
        }
        if(clipped.size)issues.push(['labels',...clipped])
    }
    return issues
}"""


def review(page, host, lang, directory):
    directory.mkdir(parents=True, exist_ok=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:180]))
    page.on('console', lambda m: errors.append(m.text[:165]) if m.type == 'error' else None)
    page.on('response', lambda r: errors.append(r.status) if r.status >= 400 else None)

    def tap(selector):
        page.locator(selector).tap()

    def balance():
        return int(page.locator('#coins').text_content().replace(',',''))

    def selected(kind):
        return int(page.locator(f'#merch [data-kind={kind}][aria-pressed=true]').get_attribute('data-choice'))

    def wardrobe():
        check(page.locator('#outfitter').get_attribute('data-label')=='wardrobe','Expected animal wardrobe')
        check(page.locator('#inventory').is_hidden() and page.locator('#coins').is_hidden(),'Animal purchase controls')
        check(page.locator('#merch .price').count()==0 and page.locator('#merch .paid').count()==128,'Locked animal set')

    def frame(label):
        page.evaluate("()=>document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))")
        page.screenshot(path=directory/(label+'.png'), timeout=100000)

    def rotate(name):
        for w, h in SIZES:
            page.set_viewport_size({'width': w, 'height': h})
            page.wait_for_function('a=>innerWidth===a[0]&&innerHeight===a[1]', arg=[w, h])
            frame(f'{name}-{w}x{h}')
            issues = page.evaluate(MEASURE, TARGETS[name])
            if issues:
                errors.append((name, w, issues))
        print(name, lang, len(SIZES), 'layouts', errors[:5], flush=True)

    try:
        page.goto(host+'?outfit=128&mode=royale&view=third&lang='+lang, wait_until='domcontentloaded')
        page.locator('body[data-state=outfitter][data-menu-mode=royale]').wait_for(state='attached')
        check(page.locator('body').get_attribute('data-entry')=='desktop','Touch-enabled desktop routed to poster')
        page.locator('#mirror').wait_for()
        page.locator('#suitLoading').wait_for(state='hidden')
        check(page.locator('.merchTile[aria-pressed=true]').get_attribute('data-choice') == '127', 'Wrong preview')
        check(page.locator('#sections button').count() == 8, 'Missing category')
        check(page.locator('#traits button').count() == 7, 'Missing part')
        pet=int(page.locator('#avatar').get_attribute('data-face'))
        check(8<=pet<20,'Missing default animal')
        wardrobe()
        original=balance()
        rotate('store')
        tap('#traits button:last-child')
        page.locator('#sections [data-category=fx][aria-pressed=true]').wait_for()
        tap('#sections [data-category=sets]')
        tap('.merchTile[data-choice="2"]')
        tap('#unlock')
        check(page.locator('#unlock').is_disabled() and balance()==original,'Unexpected wardrobe cost')
        tap('#sections [data-category=face]')
        check(selected('face')==pet and page.locator('#merch i.speciesArt').count()==12,'Face thumbnails')
        tap('#merch [data-choice="0"]')
        check(page.locator('#inventory').is_visible() and page.locator('#coins').is_visible(),'Missing store controls')
        tap('#sections [data-category=sets]')
        check(selected('sets')==0,'Animal outfit leaked into human inventory')
        tap('#merch [data-choice="1"]')
        amount=int(page.locator('#unlock b').text_content().split()[0])
        check(0<amount<=original,'Invalid store quote')
        tap('#unlock')
        check(page.locator('#unlock').is_disabled() and balance()==original-amount,'Store debit')
        tap('#sections [data-category=face]')
        tap(f'#merch [data-choice="{pet}"]')
        tap('#sections [data-category=sets]')
        wardrobe()
        check(selected('sets')==2,'Saved animal outfit missing')
        tap('#unlock')
        check(balance()==original-amount,'Unexpected debit when switching back to the animal')
        tap('#exitStore')
        page.locator('body[data-loaded=true] #play:enabled').wait_for(timeout=210000)
        check(page.locator('#avatar').get_attribute('data-face')==str(pet),'Missing chosen animal')
        tap('#play')
        tap('#veteran')
        check(page.evaluate("k=>localStorage.getItem(k)==='done'",INTRO),'Tutorial preference')
        page.locator('#blue:text-is("100")').wait_for(state='attached')
        page.locator('#world[data-view=third]').wait_for(state='attached')
        frame('third')
        tap('#map')
        page.locator('body[data-state=tactical]').wait_for(state='attached')
        tap('#atlas')
        page.locator('#atlasClear:enabled').wait_for(state='attached')
        rotate('atlas')
        tap('#atlasPlus')
        tap('#atlasClear')
        check(page.locator('#atlasClear').is_disabled(), 'Marker still active')
        tap('#atlasClose')
        tap('#viewTouch')
        page.locator('#viewTouch:text-is("3P")').wait_for()
        check(page.evaluate("""()=>{
            const flight=document.body.dataset.flight
            return !flight||document.getElementById('world').dataset.view==='third'
        }"""),'Airborne camera changed to first person')
        tap('#pauseTouch')
        tap('#leave')
        tap('#modes [data-mode=campaign]')
        tap('#play')
        page.locator('body[data-game-mode=campaign] #world[data-view=first]').wait_for(state='attached')
        frame('first')
        tap('#viewTouch')
        page.locator('#world[data-view=third]').wait_for(state='attached')
        page.keyboard.press('KeyV')
        page.locator('#world[data-view=first]').wait_for(state='attached')
        check(not errors, str(errors))
        print('PASS  Touch wardrobe, store, marker, rotation, zoom and Royale to Campaign perspective',flush=True)
    except Exception:
        page.screenshot(path=directory/'failure.png')
        raise


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--lang', choices=['en', 'zh-Hans', 'zh-Hant'], default='en')
    parser.add_argument('--site', type=Path, default=root/'site')
    parser.add_argument('--output', type=Path)
    parser.add_argument('--browser',default='chrome',choices=['chrome','chromium','msedge'])
    args = parser.parse_args()
    with local_site(None, args.site.resolve()) as host, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=None if args.browser=='chromium' else args.browser,headless=True,
                                     args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio'])
        try:
            agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64; Touch) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'
            page = browser.new_page(viewport={'width': 1280, 'height': 800}, is_mobile=False, has_touch=True,
                                    user_agent=agent,device_scale_factor=1,service_workers='block')
            page.add_init_script(HYBRID)
            page.set_default_timeout(125000)
            review(page, host, args.lang, args.output or root/'test-output'/('touch-store-'+args.lang))
        finally:
            browser.close()


if __name__ == '__main__':
    main()
