import argparse
import tempfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from player import local_site, root
from portable import PROFILE, acquire, loaded, offline_session, playing, require, unpack


def money(page):
    return int(page.locator('#coins').text_content().replace(',', ''))


def saved(page):
    return page.evaluate('k=>JSON.parse(localStorage.getItem(k))', PROFILE)


def storefront(page):
    click = lambda selector: page.locator(selector).click()
    click('#store')
    page.locator('#suitLoading').wait_for(state='hidden')
    require(page.locator('#mirror').evaluate('e=>e.width>100'), 'No preview')
    require(money(page) == 1200, 'Initial credits')
    require(page.locator('.merchTile').count() == 128, 'Outfit count')
    require(page.locator('.merchTile.powered').count() == 124, 'Animated sets')
    require(page.locator('#unlock').is_disabled(), 'Starter already owned')
    page.locator('#finishFilter').select_option('0')
    require(page.locator('.merchTile').count() == 4, 'Static sets')
    page.locator('#finishFilter').select_option('3')
    require(page.locator('.merchTile').count() == page.locator('.merchTile.powered').count() > 0, 'Effect filter')
    page.locator('#finishFilter').select_option('')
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
    click('#mix')
    click('#undoLook')
    require(money(page) == balance and page.locator('#unlock').is_disabled(), 'Reset changed loadout')
    click('#exitStore')
    print('128 sets, 124 powered, 7 effects, inventory filter, item and set purchase, reset', balance, flush=True)
    return balance


def battle(page):
    page.locator('[data-mode="royale"]').click()
    page.locator('#play').click()
    playing(page)
    page.locator('#blue:text-is("100")').wait_for(state='attached')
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
    print('100 actors, lock, perspective, map, pin, pause, menu', flush=True)


def offline(driver, args, work):
    folder = unpack(acquire(args.archive, work), work, args.sha256)
    profile = work / 'profile'
    with offline_session(driver, args, profile) as page:
        page.goto((folder/'Start.html').as_uri())
        loaded(page, folder)
        page.locator('#language').select_option('zh-Hant')
        balance = storefront(page)
        battle(page)
        data = saved(page)
        look = data['locker']
        outfit = look['worn']
        require(look['third'] and look['balance'] == balance, 'Saved wardrobe')
        require(outfit['face'] == 4 and outfit['dye'] == 3 and outfit['fx'] > 0, 'Worn pieces')
        require(len(data['match']['actors']) == 100 and data['match']['mode'] == 'royale', 'Saved roster')
        require(data['options']['lang'] == 'zh-Hant', 'Traditional Chinese')
    with offline_session(driver, args, profile) as page:
        page.goto((folder/'开始.html').as_uri())
        loaded(page, folder)
        require(saved(page) == data, 'Saved state changed on restart')
        page.locator('#store').click()
        page.locator('#suitLoading').wait_for(state='hidden')
        require(money(page) == balance and page.locator('#unlock').is_disabled(), 'Equipped look lost')
        page.locator('#exitStore').click()
        page.locator('#continue').click()
        playing(page)
        page.locator('#world[data-view=third]').wait_for(state='attached')
        page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
        page.keyboard.press('Escape')
        page.locator('#resume').wait_for()
        updated = saved(page)
        require(updated['serial'] == data['serial'] and updated['match']['ticks'] > data['match']['ticks'], 'Stale resume')
        require(updated['locker'] == look and len(updated['match']['actors']) == 100, 'Resumed appearance')
    print('PASS  ZIP, offline restart, 100-player match, credits, custom outfit, perspective and language', flush=True)


def website(driver, args, url):
    errors = []
    flags = ['--mute-audio', '--disable-background-networking']
    if args.swiftshader:
        flags += ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    browser = driver.chromium.launch(channel=None if args.browser == 'chromium' else args.browser, headless=True, args=flags)
    page = browser.new_page(viewport={'width': 1260, 'height': 700}, service_workers='block')
    page.set_default_timeout(args.timeout * 1000)
    page.on('pageerror', lambda e: errors.append(str(e)[:240]))
    page.on('console', lambda m: errors.append(m.text[:240]) if m.type == 'error' else None)
    page.on('response', lambda r: errors.append([r.status, r.url]) if r.status >= 400 else None)
    page.on('request', lambda r: errors.append('External resource ' + r.url[:150])
            if urlparse(r.url).netloc not in ['', urlparse(url).netloc] and not r.url.startswith('blob:') else None)
    try:
        page.goto(url, wait_until='domcontentloaded')
        page.locator('body[data-loaded="true"]').wait_for(state='attached')
        require(page.evaluate('document.documentElement.lang') == 'en', 'Default language')
        page.locator('#language').select_option('zh-Hans')
        storefront(page)
        battle(page)
        require(saved(page) is None and not page.locator('#continue').is_visible(), 'Browser writes save data')
        page.reload(wait_until='domcontentloaded')
        page.locator('body[data-loaded="true"]').wait_for(state='attached')
        require(page.evaluate('document.documentElement.lang') == 'en', 'Language persisted')
        page.locator('#store').click()
        page.locator('#suitLoading').wait_for(state='hidden')
        require(money(page) == 1200 and saved(page) is None, 'Web profile persisted')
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
    parser.add_argument('--timeout', type=int, default=180)
    parser.add_argument('--swiftshader', action='store_true')
    args = parser.parse_args()
    with sync_playwright() as driver:
        if args.archive:
            with tempfile.TemporaryDirectory(prefix='Bayfront v1.1 测试 ') as tmp:
                offline(driver, args, Path(tmp))
        elif args.web == 'public':
            website(driver, args, 'https://ottonicolo.github.io/Bayfront-Strike/')
        else:
            with local_site(None,root/'target/web') as url:
                website(driver, args, url)


if __name__ == '__main__':
    main()
