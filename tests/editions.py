from picker import choose
from divineplay import offline_characters, web_characters
import argparse
import tempfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from player import local_site, root
from portable import INTRO, MODES, OPENING_ROSTERS, PROFILE, acquire, campus_roster, choose_veteran, launcher, launch_button, land, loaded, mode_select, offline_session, playing, require, unpack


def money(page):
    return int(page.locator('#coins').text_content().replace(',', ''))


def saved(page):
    return page.evaluate('k=>JSON.parse(localStorage.getItem(k))', PROFILE)


def catalogue(page, face):
    result = page.evaluate("""face=>{
        const mirror=document.querySelector('#mirror'),tiles=[...document.querySelectorAll('[data-kind=sets]')]
        for(const tile of tiles){
            tile.click()
            if(Number(mirror.dataset.face)!==face)return 'character changed at '+tile.dataset.choice
            if(tile.getAttribute('aria-pressed')!=='true')return 'selection lost at '+tile.dataset.choice
            const priced=!!tile.querySelector('.price')
            if(face>=8&&(priced||document.querySelector('#unlock b').textContent))return 'charged pet '+face
        }
        return tiles.length
    }""", face)
    require(result == 128, f'Set selection failed for {face} · {result}')


def storefront(page):
    click = lambda selector: page.locator(selector).click()
    click('#store')
    page.locator('#suitLoading').wait_for(state='hidden')
    page.locator('#mirror[data-ready=true]').wait_for()
    require(page.locator('#mirror').evaluate('e=>e.width>100'), 'No preview')
    pet = int(page.locator('#mirror').get_attribute('data-face'))
    require(8 <= pet < 20, 'A new profile starts with an animal')
    require(not page.locator('.wallet').is_visible() and not page.locator('#inventory').is_visible(), 'Animal closet controls')
    require(page.locator('#merch .price').count() == 0, 'Animal equipment has a charge')
    require(money(page) == 1200, 'Initial credits')
    require(page.locator('.merchTile').count() == 128, 'Outfit count')
    require(page.locator('.merchTile.powered').count() == 124, 'Animated sets')
    require(page.locator('#unlock').is_disabled(), 'Starter already owned')
    choose(page,'#finishFilter','0')
    require(page.locator('.merchTile').count() == 4, 'Static sets')
    choose(page,'#finishFilter','3')
    require(page.locator('.merchTile').count() == page.locator('.merchTile.powered').count() > 0, 'Effect filter')
    choose(page,'#finishFilter','')
    catalogue(page, pet)
    click('[data-choice="13"]')
    click('#unlock')
    require(money(page) == 1200 and page.locator('#unlock').is_disabled(), 'Equipping animal skin changed credits')
    click('[data-category=face]')
    require(page.locator('[data-kind=face]').count() == 20, 'Character count')
    click('[data-kind=face][data-choice="0"]')
    require(page.locator('.wallet').is_visible() and page.locator('#inventory').is_visible(), 'Human store controls')
    click('[data-category=sets]')
    catalogue(page, 0)
    click('[data-choice="13"]')
    due = int(page.locator('#unlock b').text_content().split()[0])
    require(due > 0 and due <= 1200, 'Invalid price')
    click('#unlock')
    balance = money(page)
    require(balance == 1200 - due, 'Set purchase charged incorrectly')
    require(page.locator('#unlock').is_disabled(), 'Repeat charge possible')
    click('[data-category=face]')
    click('[data-choice="4"]')
    require(page.locator('#unlock b').text_content() == '', 'Face swap costs credits')
    click('#unlock')
    click('[data-category=fx]')
    require(page.locator('.merchTile.powered').count() == 7, 'Effect catalog')
    click('#inventory')
    require(page.locator('.merchTile').count() == 2, 'Effects inventory')
    click('#inventory')
    click('[data-category=dye]')
    require(page.locator('.merchTile').count() == 16, 'Dye catalog')
    click('[data-choice="3"]')
    dye_price = int(page.locator('#unlock b').text_content().split()[0])
    click('#unlock')
    balance -= dye_price
    require(money(page) == balance, 'Price for one missing piece')
    click('[data-category=face]')
    click(f'[data-kind=face][data-choice="{pet}"]')
    click('[data-category=sets]')
    require(page.locator('[data-choice="13"][aria-pressed=true]').count() == 1, 'Animal skin lost during human purchase')
    require(money(page) == balance and not page.locator('.wallet').is_visible(), 'Credits changed in animal closet')
    click('#undoLook')
    click('#mix')
    click('#undoLook')
    require(money(page) == balance and page.locator('#unlock').is_disabled(), 'Reset changed loadout')
    click('#exitStore')
    print('128 animal and human sets, 124 powered, 7 effects, separate closets, inventory, purchase and reset', balance, flush=True)
    return balance


def battle(page, mode):
    require(page.locator('body').get_attribute('data-menu-mode') == 'royale', 'Solo Royale not selected initially')
    require(page.evaluate('k=>localStorage.getItem(k)===null', INTRO), 'Intro saved before first choice')
    for choice in MODES:
        mode_select(page, choice)
    mode_select(page, mode)
    launch_button(page)
    choose_veteran(page, expected=True)
    playing(page)
    require(page.locator('body').get_attribute('data-game-mode') == mode, 'Launched another mode')
    if mode in ('royale', 'squad'):
        land(page)
    else:
        page.keyboard.press('Space')
        page.locator('#world[data-view=first][data-phase=live][data-area=canopy]').wait_for(state='attached')
    page.keyboard.press('v')
    page.locator('#world[data-view=third]').wait_for(state='attached')
    page.keyboard.press('m')
    page.locator('body[data-state=tactical]').wait_for(state='attached')
    require(page.evaluate('!document.pointerLockElement'), 'Map did not release aim')
    page.locator('#atlas').click()
    page.locator('#atlasClear:enabled').wait_for(state='attached')
    page.locator('#atlasPlus').click()
    page.locator('#atlasFit').click()
    page.locator('#atlasClose').click()
    playing(page)
    page.locator('#waypoint:not([hidden])').wait_for(state='attached')
    page.keyboard.press('Escape')
    page.locator('#resume').wait_for()
    page.locator('#leave').click()
    page.locator('#play').wait_for()
    print(mode, 'aim lock, perspective, map, pin, pause, menu', flush=True)


def offline(driver, args, work):
    folder = unpack(acquire(args.archive, work), work, args.sha256)
    profile = work / 'profile'
    with offline_session(driver, args, profile) as page:
        page.goto((folder/'Start.html').as_uri())
        loaded(page, folder)
        choose(page,'#language','zh-Hant')
        balance = storefront(page)
        battle(page, args.mode)
        data = saved(page)
        look = data['locker']
        outfit = look['worn']
        require(look['third'] and look['balance'] == balance, 'Saved wardrobe')
        require(outfit['face'] == 4 and outfit['dye'] == 3 and outfit['fx'] > 0, 'Worn pieces')
        count = OPENING_ROSTERS[args.mode]
        require(data['version'] == 2 and len(data['match']['actors']) == count and
                data['match']['options']['mode'] == args.mode, 'Saved roster')
        if args.mode in ('royale','squad'):
            campus_roster(data['match'])
        require(data['options']['lang'] == 'zh-Hant', 'Traditional Chinese')
    with offline_session(driver, args, profile) as page:
        page.goto((folder/'开始.html').as_uri())
        loaded(page, folder)
        require(saved(page) == data, 'Saved state changed on restart')
        page.locator('#store').click()
        page.locator('#suitLoading').wait_for(state='hidden')
        require(money(page) == balance and page.locator('#unlock').is_disabled(), 'Equipped look lost')
        page.locator('#exitStore').click()
        launch_button(page, 'continue')
        choose_veteran(page, expected=False)
        playing(page)
        page.locator('#world[data-view=third]').wait_for(state='attached')
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
        page.keyboard.press('Escape')
        page.locator('#resume').wait_for()
        updated = saved(page)
        require(updated['serial'] == data['serial'] and updated['match']['ticks'] > data['match']['ticks'], 'Stale resume')
        require(updated['locker'] == look and len(updated['match']['actors']) == count and
                updated['match']['options']['mode'] == args.mode, 'Resumed appearance')
        offline_characters(page)
    print('PASS  ZIP, offline restart,', args.mode, 'credits, custom outfit, perspective and language', flush=True)


def website(driver, args, url):
    errors = []
    flags = ['--mute-audio', '--disable-background-networking']
    if args.swiftshader:
        flags += ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    browser = driver.chromium.launch(channel=None if args.browser == 'chromium' else args.browser, headless=True, args=flags)
    page = browser.new_page(viewport={'width': 1260, 'height': 700}, service_workers='block')
    page.set_default_timeout(args.timeout * 1000)
    page.on('pageerror', lambda e: errors.append(str(e)[:240]))
    page.on('websocket', lambda ws: errors.append('Unexpected online connection from local play'))
    page.on('console', lambda m: errors.append(m.text[:240]) if m.type == 'error' else None)
    page.on('response', lambda r: errors.append([r.status, r.url]) if r.status >= 400 else None)
    page.on('request', lambda r: errors.append('External resource ' + r.url[:150])
            if urlparse(r.url).netloc not in ['', urlparse(url).netloc] and not r.url.startswith('blob:') else None)
    try:
        page.goto(url, wait_until='domcontentloaded')
        page.locator('body[data-loaded="true"]').wait_for(state='attached')
        launcher(page, False)
        require(page.evaluate('document.documentElement.lang') == 'en', 'Default language')
        choose(page,'#language','zh-Hans')
        storefront(page)
        require(page.evaluate('!localStorage.length&&!sessionStorage.length'), 'Web store wrote preferences')
        battle(page, args.mode)
        require(saved(page) is None and not page.locator('#continue').is_visible(), 'Browser writes save data')
        require(page.evaluate("k=>localStorage.length===1&&localStorage.getItem(k)==='done'&&!sessionStorage.length", INTRO),
                'Unexpected web storage after playing')
        page.reload(wait_until='domcontentloaded')
        page.locator('body[data-loaded="true"]').wait_for(state='attached')
        require(page.evaluate('document.documentElement.lang') == 'en', 'Language persisted')
        page.locator('#store').click()
        page.locator('#suitLoading').wait_for(state='hidden')
        require(money(page) == 1200 and saved(page) is None, 'Web profile persisted')
        page.locator('#exitStore').click()
        page.locator('#online').click()
        choose_veteran(page, expected=False)
        page.locator('#partyCreate').wait_for(state='visible')
        page.locator('#partyClose').click()
        page.locator('body[data-state=menu]').wait_for(state='attached')
        require(page.evaluate("k=>localStorage.length===1&&localStorage.getItem(k)==='done'", INTRO),
                'Room setup persisted game information')
        web_characters(page)
        require(not errors, str(errors[:4]))
        print('PASS  web-only memory, session reset, English and Simplified Chinese', flush=True)
    finally:
        if errors:
            print(errors[:4], flush=True)
        browser.close()


def main():
    parser = argparse.ArgumentParser()
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument('--archive')
    target.add_argument('--web', choices=['local', 'public'])
    parser.add_argument('--browser', choices=['chrome', 'msedge', 'chromium'], default='chrome')
    parser.add_argument('--sha256')
    parser.add_argument('--mode', choices=MODES, default='royale')
    parser.add_argument('--timeout', type=int, default=180)
    parser.add_argument('--swiftshader', action='store_true')
    args = parser.parse_args()
    with sync_playwright() as driver:
        if args.archive:
            with tempfile.TemporaryDirectory(prefix='PolyU 测试 ') as tmp:
                offline(driver, args, Path(tmp))
        elif args.web == 'public':
            website(driver, args, 'https://ottonicolo.github.io/PolyU-Battleground/')
        else:
            with local_site(None,root/'target/web') as url:
                website(driver, args, url)


if __name__ == '__main__':
    main()
