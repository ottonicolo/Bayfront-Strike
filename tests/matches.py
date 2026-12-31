import argparse
import json
from pathlib import Path
import re
import sys
import tempfile
import time

from playwright.sync_api import sync_playwright

from picker import choose
from portable import INTRO, MODES, PROFILE, choose_veteran, land, launch_button, mode_select, playing, require, unpack, wait_check


def exercise(page, args, location):
    errors = []
    page.set_default_timeout(180000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda e: errors.append(e.text[:280]) if e.type == 'error' else None)
    page.on('response', lambda r: errors.append([r.status, r.url]) if r.status >= 400 else None)
    page.goto(location, wait_until='domcontentloaded')
    page.locator('body[data-loaded=true]').wait_for(state='attached')

    def saved():
        return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', PROFILE)

    def state():
        return page.get_attribute('body', 'data-state')

    def snap(name):
        page.screenshot(path=args.output / (name + '.png'))

    def verify_storage():
        require(page.evaluate('key=>!sessionStorage.length&&localStorage.length===1&&localStorage.getItem(key)==="done"', INTRO),
                'Unexpected web storage')

    campaigns = 0
    totals = dict.fromkeys(MODES, 0)
    for i, mode in enumerate(args.modes):
        campus = mode in ('royale', 'squad')
        mode_select(page, mode)
        if not campus:
            if campaigns:
                page.locator('#following').click()
            campaigns += 1
        area = page.locator('#arena').text_content()
        choose(page, '#level', 'normal')
        start = time.monotonic()
        launch_button(page)
        if args.archive and args.opening_only and i:
            page.locator('body[data-state=ask]').wait_for(state='attached')
            page.locator('#yes').click()
        choose_veteran(page, expected=i == 0)
        playing(page)
        require(page.get_attribute('body', 'data-game-mode') == mode, 'Wrong mode')
        if campus:
            page.set_default_timeout(args.flight_timeout * 1000)
            try:
                land(page)
            finally:
                page.set_default_timeout(180000)
        else:
            page.keyboard.press('Space')
        page.locator('#world[data-phase=live]').wait_for(state='attached')
        place = page.locator('#place').text_content()
        if campus:
            require(page.get_attribute('#world', 'data-area') == 'campus', 'Wrong campus map')
            require(re.fullmatch(r'(?:[A-E][1-7] · [A-Z][A-Za-z .-]*|[A-Z]{1,4} · Rooftop)', place),
                    'Wrong campus sector or rooftop ' + repr(place))
        else:
            require(place == area, f'Wrong starting area {place!r}, expected {area!r}')
        wait_check(page, "()=>Number(document.getElementById('ammo').textContent)>0")
        initial = int(page.locator('#ammo').text_content())
        page.keyboard.down('w')
        try:
            page.wait_for_timeout(650)
        finally:
            page.keyboard.up('w')
        page.mouse.down()
        try:
            wait_check(page, "n=>Number(document.getElementById('ammo').textContent)<n", arg=initial)
        finally:
            page.mouse.up()
        page.keyboard.press('r')
        wait_check(page, "n=>Number(document.getElementById('ammo').textContent)===n", arg=initial)
        snap(mode + '-active')
        if args.archive:
            wait_check(page, """key=>{
                const game=JSON.parse(localStorage.getItem(key))?.match
                return game?.time>=5&&game.actors[0].fired>0
            }""", arg=PROFILE)
            data = saved()
            require(data['match']['options']['mode'] == mode, 'Wrong checkpoint mode')
            require(data['serial'] == i+1, 'Expected a new session for each match')
        if args.opening_only:
            page.keyboard.press('Escape')
            page.locator('body[data-state=paused]').wait_for(state='attached')
            page.locator('#leave').click()
            page.locator('body[data-state=menu]').wait_for(state='attached')
            require(page.is_visible('#continue') == bool(args.archive), 'Unexpected resume availability')
            print('PASS opening', mode, area, round(time.monotonic() - start, 1), flush=True)
            continue
        previous = ''
        deadline = time.monotonic() + (args.match_timeout or (4800 if campus else 9000))
        while state() == 'playing' and time.monotonic() < deadline:
            current = page.evaluate("""['blue','red','targetLine'].map(id=>document.getElementById(id).textContent).join(' / ')""")
            if current != previous:
                print(mode, round(time.monotonic()-start, 1), current, flush=True)
                previous = current
            if not campus and page.get_attribute('#world', 'data-phase') == 'prepare':
                page.keyboard.press('Space')
            if mode in ('coop', 'squad') and page.is_visible('#spectating') and not (args.output/(mode+'-watching.png')).exists():
                snap(mode + '-watching')
            require(not errors, str(errors))
            page.wait_for_timeout(1800)
        require(state() == 'summary', f'{mode} did not finish, last state {state()}, score {previous}')
        snap(mode + '-summary')
        score = page.locator('#finalScore').inner_text().strip()
        if campus:
            rank, count = map(int, score.lstrip('#').split('/'))
            require(count == (25 if mode=='squad' else 100) and 1 <= rank <= count, 'Invalid placement')
        else:
            scores = sorted(map(int, score.split(':')))
            require(0 <= scores[0] <= 12 and (scores[1]==13 or scores==[12,12]), 'Invalid final score')
        print(mode, 'complete', round(time.monotonic()-start, 1), page.locator('#summary').inner_text().replace('\n',' '), flush=True)
        totals[mode] += 1
        if args.archive:
            data = saved()
            require(data['match'] is None and data['stats']['byMode'][mode]['matches'] == totals[mode],
                    'Incorrect settlement or incomplete save cleanup')
        page.locator('#home').click()
        require(state() == 'menu' and not page.is_visible('#continue'), 'Finished match still active')
    if args.archive:
        before = saved()
        page.reload()
        page.locator('body[data-loaded=true]').wait_for(state='attached')
        page.locator('#career').click()
        snap('career')
        after = saved()
        require(after == before, 'Reload changed the player record')
        require(bool(after['match']) == args.opening_only, 'Unexpected active checkpoint')
        require({k:r['matches'] for k,r in after['stats']['byMode'].items()} == totals, 'Incorrect career totals')
        print(json.dumps(after['stats']), flush=True)
    else:
        verify_storage()
    require(not errors, str(errors))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--url', default='http://127.0.0.1:47836/')
    parser.add_argument('--archive', type=Path)
    parser.add_argument('--output', type=Path, default=Path('test-output/matches'))
    parser.add_argument('--modes', nargs='+', choices=MODES, default=MODES)
    parser.add_argument('--match-timeout', type=int)
    parser.add_argument('--flight-timeout', type=int, default=600)
    parser.add_argument('--opening-only', action='store_true')
    parser.add_argument('--swiftshader', action='store_true')
    args = parser.parse_args()
    if args.flight_timeout <= 0 or args.match_timeout is not None and args.match_timeout <= 0:
        parser.error('Timeouts must be positive seconds')
    args.output.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory() as work, sync_playwright() as pw:
        location = args.url
        if args.archive:
            location = (unpack(args.archive.resolve(), Path(work)) / '开始.html').as_uri()
        flags = ['--mute-audio', '--disable-background-networking']
        if args.swiftshader:
            flags.extend(['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        elif sys.platform == 'darwin':
            flags.append('--use-angle=metal')
        browser = pw.chromium.launch(headless=True, channel='chrome', args=flags)
        try:
            viewport = {'width':960,'height':560} if args.swiftshader else {'width':1280,'height':720}
            page = browser.new_page(viewport=viewport, offline=bool(args.archive),
                                    device_scale_factor=.5 if args.swiftshader else 1, service_workers='block')
            exercise(page, args, location)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
