from picker import choose
import argparse
import json
import re
import tempfile
from contextlib import contextmanager
from copy import deepcopy
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

from portable import CAMPUS_SQUADS, INTRO, PROFILE, ROOT, SAVE_BYTES, campus_roster, choose_veteran, flight, launcher, launch_button, mode_select, require, unpack, wait_check


ORIGIN = 'https://polyu.test/'
WATCH = """()=>{
  window.storageAccess=[]
  for(const key of ['localStorage','indexedDB','sessionStorage']){
    Object.defineProperty(window,key,{configurable:true,get(){
      window.storageAccess.push(key)
      throw new DOMException('Unavailable','SecurityError')
    }})
  }
}"""
QUOTA = """()=>{Storage.prototype.setItem=()=>{throw new DOMException('Full','QuotaExceededError')}}"""
WEB_WATCH = """()=>{
  const key='polyu-battleground.intro.v1',store=localStorage
  const access=[],writes=[]
  let selected=false
  document.addEventListener('click',e=>{
    if(e.target.closest?.('#veteran,#beginner'))selected=true
  },true)
  for(const name of ['indexedDB','sessionStorage']){
    Object.defineProperty(window,name,{configurable:true,get(){
      access.push(name)
      throw new DOMException('Unavailable','SecurityError')
    }})
  }
  for(const method of ['getItem','setItem','removeItem','clear']){
    const original=Storage.prototype[method]
    Storage.prototype[method]=function(...args){
      const [id,value]=args
      if(this!==store||id!==key||method!=='getItem'&&!(method==='setItem'&&selected&&value==='done')){
        access.push([method,id])
      }
      if(method==='setItem')writes.push([id,value])
      return original.apply(this,args)
    }
  }
  window.storageAudit=()=>({access,writes,keys:Object.keys(store),intro:store.getItem(key)})
}"""


def ready(page):
    wait_check(page, """()=>document.body?.dataset.loaded==='true'||document.body?.dataset.state==='error'""")
    require(page.locator('body').get_attribute('data-state') == 'menu',
            'Failed to initialize game ' + page.locator('#problem').inner_text())


def state(page, expected):
    page.locator(f'body[data-state="{expected}"]').wait_for(state='attached')


def click(page, button):
    if button in ('play', 'continue'):
        launch_button(page, button)
        choose_veteran(page, storage=False)
    else:
        page.locator('#' + button).click()


def frames(page, n=8):
    page.evaluate("""n=>new Promise(resolve=>{
      const next=()=>--n>0?requestAnimationFrame(next):resolve()
      requestAnimationFrame(next)
    })""", n)


def raw(page):
    return page.evaluate('key=>localStorage.getItem(key)', PROFILE)


def snapshot(page):
    return json.loads(raw(page))


def language(page):
    selection = page.locator('#language').evaluate('e=>e.value')
    require(selection == page.locator('html').get_attribute('lang'), 'Displayed language disagrees with menu')
    return selection


@contextmanager
def session(browser, args, start, init='', web=None):
    issues = []
    context = browser.new_context(offline=True, accept_downloads=True, service_workers='block',
                                  viewport={'width': 1280, 'height': 800}, device_scale_factor=.5 if args.swiftshader else 1)
    try:
        page = context.new_page()
        page.set_default_timeout(args.timeout * 1000)
        if init:
            page.add_init_script(f'({init})()')
        if web:
            def serve(route):
                url = route.request.url
                path = (web / (unquote(urlsplit(url).path).lstrip('/') or 'index.html')).resolve()
                if url.startswith(ORIGIN) and path.is_relative_to(web) and path.is_file():
                    route.fulfill(path=path)
                else:
                    issues.append('Unexpected web resource')
                    route.abort()

            context.route('**/*', serve)
        else:
            page.on('request', lambda r: issues.append('External request ' + urlsplit(r.url).scheme)
                    if not r.url.startswith(('file:', 'blob:', 'data:')) else None)
        page.on('requestfailed', lambda r: issues.append('Failed resource ' + urlsplit(r.url).path.split('/')[-1]))
        page.on('websocket', lambda socket: issues.append('Unexpected signaling during local play'))
        page.on('dialog', lambda d: (issues.append('Native dialog ' + d.type), d.dismiss()))
        page.on('pageerror', lambda error: issues.append(str(error)[:180]))
        page.on('console', lambda message: issues.append(message.text[:180]) if message.type == 'error' else None)
        page.goto(start)
        ready(page)
        launcher(page, web is None)
        require(page.evaluate('!navigator.onLine'), 'Browser is online')
        require(page.evaluate("location.protocol==='file:'&&window.POLYU_RELEASE===true") == (web is None),
                'Unexpected build type')
        yield page
        require(not issues, 'Unexpected browser errors')
    finally:
        if issues:
            print(issues[:5], flush=True)
        context.close()


def set_options(page):
    choose(page,'#language', 'zh-Hant')
    choose(page,'#level', 'expert')
    mode_select(page, 'coop')
    click(page, 'following')
    click(page, 'settings')
    state(page, 'options')
    choose(page,'#quality', 'performance')
    page.locator('#volume').press('Home')
    page.locator('#sensitivity').press('End')
    page.locator('#fov').press('End')
    page.locator('[data-binding=KeyW]').click()
    page.keyboard.press('z')
    page.locator('[data-binding=KeyH]').click()
    page.keyboard.press('k')
    check_options(page)
    click(page, 'options .close')
    state(page, 'menu')


def check_options(page):
    for key, value in {'volume': '0', 'sensitivity': '2.5', 'quality': 'performance', 'fov': '94'}.items():
        require(page.locator('#' + key).evaluate('e=>e.value') == value, f'Incorrect value for {key}')
    require(page.locator('[data-binding=KeyW]').text_content() == 'Z' and
            page.locator('[data-binding=KeyH]').text_content() == 'K', 'Remapped controls not displayed')


def move_and_leave(page, button='play'):
    click(page, button)
    state(page, 'playing')
    if button == 'play':
        page.keyboard.press('Space')
    page.locator('#world[data-area=switchyard][data-phase=live]').wait_for(state='attached')
    require(page.locator('body').get_attribute('data-game-mode') == 'coop', 'Incorrect campaign in restored settings')
    page.keyboard.down('z')
    try:
        frames(page, 12)
        page.keyboard.press('k')
        state(page, 'options')
    finally:
        page.keyboard.up('z')
    check_options(page)
    click(page, 'options .close')
    state(page, 'paused')
    click(page, 'leave')
    state(page, 'menu')


def export(page):
    with page.expect_download() as event:
        click(page, 'export')
    download = event.value
    require(re.fullmatch(r'PolyU-Battleground-\d{4}-\d{2}-\d{2}\.json', download.suggested_filename),
            'Unexpected save filename')
    content = download.path().read_bytes()
    require(0 < len(content) <= SAVE_BYTES and b'file://' not in content, 'Invalid save size or metadata')
    return content


def transfer(page, payload, accept=True):
    name = '備份 & 进度 01.json'
    with page.expect_file_chooser() as choice:
        click(page, 'import')
    choice.value.set_files({'name': name, 'mimeType': 'application/json', 'buffer': payload})
    state(page, 'ask')
    require(page.locator('#explain').inner_text() == name, 'Import confirmation omitted filename')
    click(page, 'yes' if accept else 'no')
    state(page, 'record')
    return page.locator('#transfer').inner_text()


def web_check(browser, args):
    web = args.web.resolve()
    require(all((web / name).is_file() for name in ('index.html','lobby.js','app.js')), 'Missing deployed web files')
    with session(browser, args, ORIGIN, WEB_WATCH, web) as page:
        require(page.is_visible('#web') and page.is_visible('#nosave') and not page.is_visible('#career'),
                'Web edition exposes offline actions')
        set_options(page)
        require(page.evaluate('storageAudit()') == dict(access=[], writes=[], keys=[], intro=None),
                'Menu interactions changed web storage')
        move_and_leave(page)
        require(not page.is_visible('#continue') and
                page.evaluate('storageAudit()') == dict(access=[], writes=[[INTRO,'done']], keys=[INTRO], intro='done'),
                'Unexpected web storage access')
        page.add_init_script('window.POLYU_RELEASE=true')
        page.reload()
        ready(page)
        require(language(page) == 'en' and not page.is_visible('#continue') and not page.is_visible('#career'),
                'A non-file page restored settings or unlocked local saves')
        require(page.evaluate('storageAudit()') == dict(access=[], writes=[], keys=[INTRO], intro='done'),
                'Web edition persisted more than the first-visit marker')
    print('PASS  Web settings, remapping and reload keep only the first-visit choice', flush=True)


def make_backup(browser, args, start):
    with session(browser, args, start) as page:
        require(page.is_visible('#portable') and page.is_visible('#career') and not page.is_visible('#web'),
                'Offline edition did not unlock saves')
        set_options(page)
        move_and_leave(page)
        data = snapshot(page)
        game = data['match']
        require(data['version'] == 2 and game['phase'] == 'live' and game['ticks'] > 0 and game['mode'] == 'relay' and
                game['options']['mode'] == 'coop' and len(game['actors']) == 8 and
                game['options']['arena'] == 'switchyard' and game['level'] == 'expert',
                'Live match configuration did not persist')
        require(game['actors'][0]['speed'] > 0, 'Remapped movement did not take effect')
        click(page, 'career')
        payload = export(page)
        require(json.loads(payload) == data, 'Export differs from the checkpoint')
        print('PASS  Native download with active match and settings', len(payload), 'bytes', flush=True)
        return payload


def final_tick(page, checkpoint, kills):
    fixture = deepcopy(checkpoint)
    game = fixture['match']
    mode = game['options']['mode']
    require(mode in ('campaign','coop'), 'Expected a campaign fixture')
    game.update(phase='live', remaining=1 / 120, round=13, score=[0, 12], roundLoss=[0, 0],
                attack=1, linked=0, linker=4 if mode=='coop' else 1, events=[])
    game['actors'][0].update(kills=kills, heads=1, streak=kills, best=kills, fired=8, hits=kills, damage=100 * kills)
    transfer(page, json.dumps(fixture).encode())
    require(snapshot(page) == fixture, 'Final-tick test fixture rejected')
    click(page, 'record .close')
    launch_button(page, 'continue')
    state(page, 'summary')
    require(page.locator('body').get_attribute('data-game-mode') == mode and
            page.locator('#finalScore').text_content().split() == ['0', ':', '13'],
            'Final tick displayed the wrong campaign or winner')
    settled = snapshot(page)
    require(settled['match'] is None and settled['stats']['byMode'][mode]['matches'] == 1,
            'Finished game left an active save or incorrect match count')
    require(settled['stats']['byMode'][mode]['kills'] == kills, 'Career lost eliminations')
    click(page, 'home')
    state(page, 'menu')
    require(not page.is_visible('#continue'), 'Completed game can still be resumed')
    click(page, 'career')
    return settled


def career_check(page, coop, campaign):
    first = final_tick(page, coop, 2)
    campaign['stats'] = first['stats']
    campaign['locker'] = first['locker']
    campaign['serial'] = first['serial'] + 1
    combined = final_tick(page, campaign, 4)
    stats = combined['stats']
    require(stats['matches'] == 2 and stats['wins'] == 0 and stats['rounds'] == 26 and stats['kills'] == 6 and
            stats['best'] == 4 and stats['heads'] == 2 and stats['damage'] == 600,
            'Career totals do not include both campaigns')
    require([stats['byMode'][m]['kills'] for m in ['royale','squad','campaign','coop']] == [0,0,4,2] and
            stats['legacy']['matches'] == 0, 'Mode-specific records were mixed')
    require(combined['locker']['balance'] == coop['locker']['balance'] + 264, 'Incorrect settlement credit')
    totals = [int(v) for v in page.locator('#careerGrid b').all_text_contents()]
    require(totals == [2, 0, 6, 0, 0, 4, 0, 2, 26], 'Career screen disagrees with exported records')
    career = export(page)
    require(json.loads(career) == combined, 'Export omitted career data')
    page.reload()
    ready(page)
    require(snapshot(page) == combined, 'Reload counted an already settled game twice')
    click(page, 'career')
    transfer(page, json.dumps(coop).encode())
    transfer(page, career)
    require(snapshot(page) == combined, 'Career migration did not restore all modes')
    print('PASS  Final-tick fixtures, separate campaign records, settlement and career migration', flush=True)


def replacement(page):
    click(page, 'play')
    state(page, 'ask')
    click(page, 'yes')
    state(page, 'playing')
    flight(page, 'plane')
    page.keyboard.press('Escape')
    state(page, 'paused')
    click(page, 'leave')
    state(page, 'menu')
    return snapshot(page)


def migrate(browser, args, start, backup):
    saved = json.loads(backup)
    with session(browser, args, start) as page:
        require(not page.is_visible('#continue') and language(page) == 'en', 'Destination profile not empty')
        choose(page,'#language', 'zh-Hans')
        mode_select(page, 'campaign')
        click(page, 'play')
        state(page, 'playing')
        frames(page)
        page.keyboard.press('Escape')
        state(page, 'paused')
        click(page, 'leave')
        original = raw(page)
        require(json.loads(original)['match']['options']['mode'] == 'campaign', 'Missing destination checkpoint')
        click(page, 'play')
        state(page, 'ask')
        click(page, 'no')
        state(page, 'menu')
        require(raw(page) == original, 'Cancelling a new game replaced the checkpoint')
        click(page, 'career')
        transfer(page, backup, False)
        require(raw(page) == original, 'Cancelling import replaced the checkpoint')
        invalid = [backup[:80], backup.ljust(SAVE_BYTES+1, b' '), b'null']
        for path, value in [
            (['match', 'actors', 0, 'position', 'y'], 500),
            (['match', 'actors', 1, 'bot', 'route'], [999999]),
            (['options', 'bindings', 'KeyW'], 'Escape'),
            (['stats', 'wins'], 600),
            (['__proto__'], {'modified': True}),
        ]:
            altered = deepcopy(saved)
            node = altered
            for key in path[:-1]:
                node = node[key]
            node[path[-1]] = value
            invalid.append(json.dumps(altered).encode())
        for payload in invalid:
            message = transfer(page, payload)
            require(message and raw(page) == original and language(page) == 'zh-Hans', 'Bad save replaced data')
        require(not page.evaluate('Boolean(({}).modified)'), 'Import leaked extra fields')
        message = transfer(page, backup)
        require(message and language(page) == 'zh-Hant' and snapshot(page) == saved, 'Backup not fully restored')
        require(json.loads(export(page)) == saved, 'Second export changed the transferred match')
        click(page, 'record .close')
        require(page.is_visible('#continue') and page.locator('#level').evaluate('e=>e.value') == 'expert' and
                page.locator('#modes [aria-pressed=true]').get_attribute('data-mode') == 'coop',
                'Imported match controls were not refreshed')
        move_and_leave(page, 'continue')
        resumed = snapshot(page)
        require(resumed['serial'] == saved['serial'] and resumed['match']['ticks'] > saved['match']['ticks'] and
                resumed['match']['options'] == saved['match']['options'], 'Imported game started a new session')
        page.reload()
        ready(page)
        require(snapshot(page) == resumed and language(page) == 'zh-Hant', 'Reload changed imported data')
        click(page, 'settings')
        check_options(page)
        click(page, 'options .close')
        mode_select(page, 'squad')
        fresh = replacement(page)
        campus_roster(fresh['match'])
        require(fresh['serial'] == saved['serial'] + 1 and fresh['match']['mode'] == 'royale' and
                fresh['match']['options']['mode'] == 'squad' and fresh['match']['teams'] == CAMPUS_SQUADS and
                fresh['match']['actors'][0]['drop']['stage'] == 'plane',
                'Confirmed replacement did not start a new session')
        fresh['serial'] = 10**12
        fresh['options']['bindings'] = {'KeyW': 'KeyZ', 'KeyH': 'KeyK'}
        click(page, 'career')
        transfer(page, json.dumps(fresh).encode().ljust(SAVE_BYTES, b' '))
        require(snapshot(page) == fresh, 'Maximum valid serial rejected')
        click(page, 'record .close')
        click(page, 'settings')
        check_options(page)
        click(page, 'options .close')
        require(replacement(page)['serial'] == 1, 'A saturated serial produced an invalid next game')
        page.reload()
        ready(page)
        require(page.is_visible('#continue'), 'Rollover checkpoint cannot be reloaded')
        page.evaluate("key=>localStorage.setItem(key,'{broken')", PROFILE)
        page.goto(page.url + '?lang=unavailable')
        ready(page)
        choose(page,'#language', 'zh-Hant')
        require(page.is_visible('#storageNote') and raw(page) == '{broken', 'Settings overwrote a damaged save')
        click(page, 'career')
        transfer(page, backup)
        require(snapshot(page) == saved, 'Could not repair local save from backup')
        career_check(page, saved, json.loads(original))
    print('PASS  Isolated migration, eight rejected files, overwrite, resume, reload and recovery', flush=True)


def fallback(browser, args, start, backup):
    for init in [WATCH, QUOTA]:
        with session(browser, args, start, init) as page:
            require(page.is_visible('#storageNote'), 'Missing unavailable storage warning')
            click(page, 'career')
            transfer(page, backup)
            require(json.loads(export(page)) == json.loads(backup), 'In-memory backup changed')
            click(page, 'record .close')
            move_and_leave(page, 'continue')
            click(page, 'career')
            require(json.loads(export(page))['match']['ticks'] > json.loads(backup)['match']['ticks'],
                    'Cannot continue in memory')
    print('PASS  Blocked storage and full quota permit in-memory play and export', flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--archive', type=Path, required=True)
    parser.add_argument('--web', type=Path, default=ROOT / 'target' / 'web')
    parser.add_argument('--browser', default='chrome', choices=['chrome', 'chromium', 'msedge'])
    parser.add_argument('--timeout', type=int, default=180)
    parser.add_argument('--swiftshader', action='store_true')
    args = parser.parse_args()
    opts = {'headless': True, 'args': ['--disable-background-networking', '--mute-audio']}
    if args.browser != 'chromium':
        opts['channel'] = args.browser
    if args.swiftshader:
        opts['args'].extend(['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    with tempfile.TemporaryDirectory(prefix='转移测试 # ') as temporary, sync_playwright() as engine:
        folder = unpack(args.archive.resolve(), Path(temporary))
        browser = engine.chromium.launch(**opts)
        try:
            web_check(browser, args)
            start = (folder / 'Start.html').as_uri()
            payload = make_backup(browser, args, start)
            migrate(browser, args, (folder / '开始.html').as_uri(), payload)
            fallback(browser, args, start, payload)
        finally:
            browser.close()
    print('PASS  No online dependencies or unexpected browser errors', flush=True)


if __name__ == '__main__':
    main()
