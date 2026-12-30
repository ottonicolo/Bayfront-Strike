import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright

from player import check, local_site, root

SIZES = [(390, 844), (320, 568), (375, 667), (568, 320), (667, 375), (740, 360),
         (844, 390), (932, 430), (768, 1024), (1024, 768)]
TARGETS = {
    'store': '#exitStore, #unlock, #mix, #finishFilter, #inventory, #mirror, #sections button, #traits button, #undoLook',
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
        page.locator('#mirror').wait_for()
        page.locator('#suitLoading').wait_for(state='hidden')
        check(page.locator('.merchTile[aria-pressed=true]').get_attribute('data-choice') == '127', 'Wrong preview')
        check(page.locator('#sections button').count() == 8, 'Missing category')
        check(page.locator('#traits button').count() == 7, 'Missing part')
        rotate('store')
        tap('#traits button:last-child')
        page.locator('#sections [data-category=fx][aria-pressed=true]').wait_for()
        tap('#sections [data-category=sets]')
        tap('.merchTile[data-choice="2"]')
        tap('#unlock')
        check(page.locator('#unlock').is_disabled(), 'Repeat purchase possible')
        tap('#exitStore')
        tap('#play')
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
        page.locator('#world[data-view=first]').wait_for(state='attached')
        frame('first')
        check(not errors, str(errors))
        print('PASS  touch preview, purchase, Royale, marker, rotation, zoom, clear and view switch', flush=True)
    except Exception:
        page.screenshot(path=directory/'failure.png')
        raise


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--lang', choices=['en', 'zh-Hans', 'zh-Hant'], default='en')
    parser.add_argument('--site', type=Path, default=root/'site')
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    with local_site(None, args.site.resolve()) as host, sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True,
                                     args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--mute-audio'])
        try:
            page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                                    device_scale_factor=1.5, service_workers='block')
            page.set_default_timeout(125000)
            review(page, host, args.lang, args.output or root/'test-output'/('touch-store-'+args.lang))
        finally:
            browser.close()


if __name__ == '__main__':
    main()
