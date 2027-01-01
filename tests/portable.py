import argparse
import hashlib
import json
import os
import platform
import re
import subprocess
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urlsplit
from urllib.request import HTTPRedirectHandler, build_opener
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

TITLE = 'PolyU Battleground'
PROFILE = 'polyu-battleground.profile.v1'
INTRO = 'polyu-battleground.intro.v1'
MODES = ('royale', 'squad', 'campaign', 'coop')
CAMPUS_PLAYERS = 200
CAMPUS_SQUADS = 50
OPENING_ROSTERS = {'royale': CAMPUS_PLAYERS, 'squad': CAMPUS_PLAYERS, 'campaign': 3, 'coop': 8}
SAVE_BYTES = 1024 * 1024
MAX_BYTES = 512 * 1024 * 1024
ROOT = Path(__file__).resolve().parents[1]


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def repository():
    name = os.getenv('GITHUB_REPOSITORY')
    if not name:
        remote = subprocess.run(['git', 'config', '--get', 'remote.origin.url'], cwd=ROOT,
                                capture_output=True, text=True).stdout.strip()
        match = re.fullmatch(r'(?:https://github\.com/|git@github\.com:)([^/]+/[^/]+?)(?:\.git)?', remote)
        name = match[1] if match else ''
    require(re.fullmatch(r'[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+', name), 'Cannot identify the current repository')
    return name


def release_url(url):
    parsed = urlsplit(url)
    parts = unquote(parsed.path).split('/')
    require(parsed.scheme == 'https' and parsed.netloc == 'github.com' and not parsed.query and
            not parsed.fragment and len(parts) == 7 and parts[0] == '' and
            '/'.join(parts[1:3]).lower() == repository().lower() and parts[3] == 'releases' and
            (parts[4] == 'download' or parts[4:6] == ['latest', 'download']) and
            all(s not in ('', '.', '..') and not re.search(r'[\\%\x00-\x1f]', s) for s in parts[1:]) and
            parts[-1].lower().endswith('.zip'), 'Expected a ZIP release URL in this repository')
    return url


class AssetRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        dest = urlsplit(newurl)
        if dest.netloc == 'github.com':
            release_url(newurl)
        else:
            require(dest.scheme == 'https' and dest.netloc in
                    ('release-assets.githubusercontent.com', 'objects.githubusercontent.com'),
                    'Unexpected release redirect')
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def acquire(value, work):
    if '://' not in value:
        require(not os.getenv('GITHUB_ACTIONS') or value == 'target/archive/PolyU-Battleground.zip',
                'Workflow accepts only the local build or a release URL')
        return Path(value)
    path = work / 'release.zip'
    with build_opener(AssetRedirect()).open(release_url(value), timeout=90) as src, path.open('xb') as out:
        while chunk := src.read(1024 * 1024):
            require(out.tell() + len(chunk) <= MAX_BYTES, 'Download exceeds limit')
            out.write(chunk)
    return path


def unpack(path, work, expected=None, title=TITLE):
    require(title in (TITLE, 'Bayfront Strike'), 'Unexpected release title')
    require(path.is_file() and path.stat().st_size <= MAX_BYTES, 'Missing or oversized archive')
    digest = hashlib.sha256()
    with path.open('rb') as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    print(f'{platform.system()} {platform.machine()}  ZIP SHA-256 {digest.hexdigest()}', flush=True)
    if expected:
        require(digest.hexdigest()==expected.lower(),'Unexpected release checksum')
    with ZipFile(path) as archive:
        names = set()
        require(sum(a.file_size for a in archive.infolist()) <= MAX_BYTES, 'Archive exceeds extraction limit')
        for item in archive.infolist():
            name = item.filename
            parts = PurePosixPath(name).parts
            require(parts and parts[0] == title and '\\' not in name and ':' not in name and
                    '..' not in parts and name.casefold() not in names and
                    (item.external_attr >> 16) & 0o170000 != 0o120000, 'Invalid ZIP entry')
            names.add(name.casefold())
        archive.extractall(work)
    folder = work / title
    required = ['Start.html', '开始.html', 'data/offline.js', 'data/app.js', 'data/NOTICE.txt', 'data/open.js']
    if title == TITLE:
        required += ['data/lobby.js', 'data/cartography.css', 'data/locker.css', 'data/party.css','data/divine.css']
    for entry in required:
        require((folder / entry).is_file(), f'Missing {entry}')
    return folder


def launcher(page, offline):
    report = page.evaluate("""offline=>{
        const entry=document.getElementById('launch')
        const client=document.getElementById('client')
        if(!entry||!client)return null
        const sources=[...document.scripts].map(s=>s.src)
        const resource=name=>new URL(name,entry.src).href
        const styles=[...document.querySelectorAll('link[rel="stylesheet"]')].map(link=>link.href)
        const required=entry.dataset.styles.split(/ +/)
        const names=[...document.querySelectorAll('#modes button')].map(b=>b.dataset.mode)
        return {
            names,
            desktop:document.body.dataset.entry==='desktop'&&!document.body.hasAttribute('data-package'),
            lobby:entry.src.endsWith(offline?'/data/lobby.js':'/lobby.js'),
            client:client.src===resource('app.js')&&client.src===resource(entry.dataset.client),
            order:sources.indexOf(entry.src)<sources.indexOf(client.src)&&sources.filter(s=>s===client.src).length===1,
            packaging:offline?client.type!=='module'&&sources[0]===resource('offline.js'):client.type==='module',
            css:['cartography.css','locker.css','party.css','divine.css'].every(f=>required.includes(f))&&required.every(f=>styles.includes(resource(f)))
        }
    }""", offline)
    require(report and report.pop('names') == list(MODES) and all(report.values()), f'Invalid desktop entry {report}')


def wait_check(page, expression, arg=None, polling=80, timeout=360000):
    deadline = time.monotonic() + timeout / 1000
    while True:
        result = page.evaluate(expression, arg)
        if result:
            return result
        require(time.monotonic() < deadline, 'Timed out on ' + expression[:145])
        page.wait_for_timeout(polling)


def launch_button(page, button='play'):
    require(button in ('play', 'continue'), 'Unknown launch action')
    wait_check(page, """id=>{
        const b=document.getElementById(id),state=document.body.dataset
        if(state.state==='error')return true
        return state.loaded==='true'&&document.getElementById('percent')?.textContent.trim()==='100%'&&
            b?.getClientRects().length&&!b.disabled
    }""", arg=button, polling=80)
    require(page.locator('body').get_attribute('data-state') != 'error', 'Game failed before launch')
    page.locator('#' + button).click()


def mode_select(page, mode):
    require(mode in MODES, f'Unknown mode {mode}')
    page.locator(f'#modes [data-mode="{mode}"]').click()
    require(page.locator('#modes [aria-pressed=true]').get_attribute('data-mode') == mode, 'Wrong selection')
    campus = mode in ('royale', 'squad')
    if campus:
        number = CAMPUS_SQUADS if mode == 'squad' else CAMPUS_PLAYERS
        require(str(number) in page.locator('#details').text_content(), 'Incorrect campus match size')
    require(page.locator('body').get_attribute('data-menu-mode') == mode and
            page.locator('body').get_attribute('data-terrain') == ('campus' if campus else 'district') and
            page.locator('#location').is_disabled() == campus and page.locator('#following').is_hidden() == campus and
            page.locator('#previous').is_hidden() == campus, f'Incorrect terrain selector for {mode}')


def choose_veteran(page, expected=None, storage=True):
    wait_check(page, """()=>{
        const choice=document.getElementById('veteran')
        return choice?.getClientRects().length||['playing','starting','room','ask','error'].includes(document.body.dataset.state)
    }""")
    shown = page.locator('#veteran').is_visible()
    if expected is not None:
        require(shown == expected, f'Unexpected first-visit prompt, visible={shown}')
    if shown:
        require(page.locator('#welcome').is_visible() and page.locator('#beginner').is_visible(),
                'Incomplete first-visit choice')
        page.locator('#veteran').click()
        page.locator('#welcome').wait_for(state='hidden')
        if storage:
            require(page.evaluate("k=>localStorage.getItem(k)==='done'", INTRO), 'First-visit choice was lost')
    return shown


def campus_roster(game):
    mode = game['options']['mode']
    actors = game['actors']
    require(mode in ('royale', 'squad') and game['mode'] == 'royale' and len(actors) == CAMPUS_PLAYERS,
            'Incorrect campus roster')
    size = 4 if mode == 'squad' else 1
    require(all(a['id'] == i and a['team'] == i // size for i, a in enumerate(actors)), 'Inconsistent team assignment')
    live = [a for a in actors if a['alive']]
    require(game['alive'] == len(live) and game['teams'] == len({a['team'] for a in live}), 'Incorrect survivors')
    zone = game.get('zone')
    require(game['remaining'] == 0 and isinstance(zone, dict) and set(zone) == {'stage', 'start'} and
            type(zone['stage']) is int and zone['stage'] >= 0 and
            type(zone['start']) is int and 0 <= zone['start'] <= game['ticks'] + 90 * 120, 'Invalid campus circle')


def campus_location(page):
    require(page.get_attribute('#world', 'data-area') == 'campus', 'Wrong campus map')
    place = page.locator('#place').text_content()
    require(re.fullmatch(r'(?:[A-E][1-7] · [A-Z][A-Za-z .-]*|[A-Z]{1,4} · Rooftop)', place),
            'Wrong campus sector or rooftop ' + repr(place))


def snapshot(page):
    data = page.evaluate('key=>JSON.parse(localStorage.getItem(key))', PROFILE)
    require(data and data.get('serial', 0) > 0 and data.get('match'), 'Paused match was not saved')
    game = data['match']
    mode = game['options']['mode']
    require(data['version'] == 2 and mode in MODES and game['phase'] == 'live', f'Unexpected state {game["phase"]}')
    require(game['mode'] == ('royale' if mode in ('royale', 'squad') else 'relay'), 'Incorrect ruleset')
    require(len(game['actors']) == OPENING_ROSTERS[mode], 'Incorrect opening roster')
    if game['mode'] == 'royale':
        campus_roster(game)
    hero = game['actors'][0]
    require(hero['fired'] > 0, 'Player did not fire')
    return dict(serial=data['serial'], mode=mode, arena=game['options']['arena'], ticks=game['ticks'],
                round=game['round'], shots=hero['fired'], score=game['score'])


def loaded(page, folder):
    page.wait_for_url((folder / 'Start.html').as_uri())
    page.bring_to_front()
    try:
        page.locator('body[data-loaded=true],body[data-state=error]').wait_for(state='attached')
        require(page.locator('body').get_attribute('data-loaded')=='true','Loading failed')
    except Exception:
        print('Entry status',page.evaluate("""()=>{
          const body=document.body.dataset,canvas=document.getElementById('world')
          return [document.hidden,document.hasFocus(),body.loaded,body.state,document.getElementById('percent')?.textContent,
                  canvas?.width,canvas?.height,document.getElementById('error')?.textContent?.slice(0,110)]
        }"""),flush=True)
        raise
    launcher(page, True)
    require(page.evaluate('location.protocol==="file:" && globalThis.POLYU_RELEASE===true && !navigator.onLine'),
            'Expected a local release build with networking disabled')


def playing(page):
    page.locator('body[data-state="playing"]').wait_for(state='attached')
    page.locator('#world').wait_for(state='visible')
    if page.locator('#viewTouch').count():
        status = """()=>{
            const canvas=document.getElementById('world')
            const owner=document.pointerLockElement||document.webkitPointerLockElement
            return {look:document.body.dataset.look,cursor:getComputedStyle(canvas).cursor,
                locked:owner===canvas,state:document.body.dataset.state,focused:document.hasFocus(),
                visible:!document.hidden,touch:!document.getElementById('touch').hidden,
                capture:window.aimLog}
        }"""
        stop = time.monotonic() + 15
        while True:
            flags = page.evaluate(status)
            if flags['locked'] and flags.get('look') == 'locked' and flags['cursor'] == 'none':
                break
            require(time.monotonic() < stop, 'Aim capture failed after start ' + json.dumps(flags))
            page.wait_for_timeout(100)
        print('Aim locked to the game canvas',flush=True)


def flight(page, stage):
    print('Waiting for', stage or 'touchdown', page.evaluate("()=>[document.body.dataset.flight,document.getElementById('world').dataset.view,document.getElementById('time').textContent]"), flush=True)
    wait_check(page, """stage=>{
        const b=document.body.dataset,v=document.getElementById('world').dataset
        return b.state==='playing'&&b.flight===stage&&v.phase==='live'&&v.area==='campus'&&
            (!stage||v.view==='third')&&['clear','rain','overcast'].includes(v.weather)&&
            ['day','night','dusk'].includes(v.light)
    }""", arg=stage, polling=80)
    require(page.locator('#altimeter').is_visible() == bool(stage), 'Altitude display disagrees with flight stage')
    if stage == 'plane':
        page.locator(f'#blue:text-is("{CAMPUS_PLAYERS}")').wait_for(state='attached')


def land(page):
    flight(page, 'plane')
    initial = page.locator('#ammo').text_content()
    page.keyboard.press('b')
    page.mouse.down()
    try:
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
    finally:
        page.mouse.up()
    require(page.locator('body').get_attribute('data-state') == 'playing' and
            page.locator('#ammo').text_content() == initial, 'In-flight purchase or shot')
    page.keyboard.press('Space')
    flight(page, 'fall')
    page.keyboard.down('Shift')
    try:
        flight(page, 'chute')
        flight(page, '')
    finally:
        page.keyboard.up('Shift')
    page.locator('#world[data-view=first]').wait_for(state='attached')
    print('PASS  Plane, freefall, automatic chute, touchdown, ground perspective and weather', flush=True)


def pause(page):
    page.keyboard.press('Escape')
    page.locator('#resume').wait_for(state='visible')
    return snapshot(page)


def exercise(page, folder, mode='campaign', first=True):
    start = time.monotonic()
    page.goto((folder / '开始.html').as_uri())
    loaded(page, folder)
    if first:
        require(page.locator('body').get_attribute('data-menu-mode') == 'royale', 'Default mode')
        require(page.evaluate('k=>localStorage.getItem(k)===null', INTRO), 'Prompt recorded before selection')
    mode_select(page, mode)
    launch_button(page)
    choose_veteran(page, expected=first)
    playing(page)
    require(page.locator('body').get_attribute('data-game-mode') == mode, 'Selected mode differs from active game')
    print(f'Chinese entry to {mode} in {time.monotonic()-start:.2f}s', flush=True)
    graphics = page.locator('#world').evaluate("""canvas=>{
        const gl=canvas.getContext('webgl2')
        if(!gl||gl.isContextLost()||!gl.drawingBufferWidth||!gl.drawingBufferHeight)return null
        const info=gl.getExtension('WEBGL_debug_renderer_info')
        return [gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
                gl.drawingBufferWidth,gl.drawingBufferHeight]
    }""")
    require(graphics, 'No active WebGL2 drawing buffer')
    print(f'{graphics[0]}  {graphics[1]}x{graphics[2]}', flush=True)
    if mode in ('campaign', 'coop'):
        page.keyboard.press('Space')
        page.locator('#world[data-phase=live][data-area=canopy][data-view=first]').wait_for(state='attached')
    else:
        land(page)
    wait_check(page, "()=>parseInt(document.querySelector('#ammo').textContent,10)>0")
    initial = page.locator('#ammo').evaluate('el=>parseInt(el.textContent,10)')
    page.mouse.down()
    try:
        wait_check(page, "n=>parseInt(document.querySelector('#ammo').textContent,10)<n", arg=initial)
    finally:
        page.mouse.up()
    saved = pause(page)
    require(saved['mode'] == mode, 'Persisted mode differs from selected mode')
    print('Paused', json.dumps(saved), flush=True)
    page.reload()
    loaded(page, folder)
    page.locator('#continue').wait_for(state='visible')
    require(snapshot(page) == saved, 'Reload changed the paused match')
    return saved


def restore(page, folder, saved):
    page.goto((folder / 'Start.html').as_uri())
    loaded(page, folder)
    require(snapshot(page) == saved, 'Restarting through the second launcher changed the saved match')
    launch_button(page, 'continue')
    choose_veteran(page, expected=False)
    playing(page)
    wait_check(page, """()=>new Promise(resolve=>requestAnimationFrame(start=>{
        const next=now=>now-start>=80?resolve(true):requestAnimationFrame(next)
        requestAnimationFrame(next)
    }))""")
    resumed = pause(page)
    require(resumed['serial'] == saved['serial'] and resumed['arena'] == saved['arena'] and
            resumed['ticks'] > saved['ticks'] and resumed['shots'] >= saved['shots'], 'Resume started a different match')
    print('Resumed', json.dumps(resumed), flush=True)
    page.locator('#leave').click()
    page.locator('#continue').wait_for(state='visible')
    require(snapshot(page)['serial'] == saved['serial'], 'Profile lost after leaving')


@contextmanager
def offline_session(playwright, args, profile):
    opts = {'headless': True, 'args': ['--mute-audio', '--disable-background-networking']}
    if args.browser != 'chromium':
        opts['channel'] = args.browser
    if args.swiftshader:
        opts['args'] += ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    context = playwright.chromium.launch_persistent_context(
        profile, viewport={'width': 1024, 'height': 640}, offline=True, service_workers='block', **opts)
    failures = []
    try:
        page = context.pages[0] if context.pages else context.new_page()
        page.bring_to_front()
        version = context.browser.version if context.browser else page.evaluate('navigator.userAgent')
        print(f'{args.browser} {version}  SwiftShader requested {args.swiftshader}', flush=True)
        page.set_default_timeout(args.timeout * 1000)
        page.add_init_script("""(()=>{
          const log=window.aimLog=[]
          for(const key of ['pointerlockerror','pointerlockchange']){
            document.addEventListener(key,()=>log.push([key,document.pointerLockElement?.id,Math.round(performance.now())]))
          }
          const original=Element.prototype.requestPointerLock
          if(original)Element.prototype.requestPointerLock=function(...args){
            log.push(['request',this.id,navigator.userActivation.isActive,document.hasFocus(),Math.round(performance.now())])
            const result=original.apply(this,args)
            result?.catch(e=>log.push([e.name,e.message]))
            return result
          }
        })()""")
        page.on('request', lambda r: failures.append('Unexpected request ' + urlsplit(r.url).scheme)
                if not r.url.startswith(('file:', 'blob:', 'data:')) else None)
        started = time.monotonic()
        local_requests = {}
        def resource(request, event):
            parsed = urlsplit(request.url)
            if parsed.scheme == 'blob':
                index = local_requests.setdefault(request.url, len(local_requests) + 1)
                print('Local resource', index, request.resource_type, event, round(time.monotonic()-started, 2), flush=True)
            if event == 'failed':
                name = 'blob' if parsed.scheme == 'blob' else parsed.path.split('/')[-1][:60]
                failures.append(f'Failed request {request.resource_type} {name} {request.failure}')
        page.on('request', lambda r: resource(r, 'start'))
        page.on('requestfinished', lambda r: resource(r, 'finished'))
        page.on('requestfailed', lambda r: resource(r, 'failed'))
        page.on('worker', lambda w: print('Worker started', round(time.monotonic()-started, 2), flush=True))
        page.on('dialog', lambda d: (failures.append('Unexpected dialog ' + d.type), d.dismiss()))
        page.on('pageerror', lambda e: failures.append(str(e)[:280]))
        page.on('console', lambda m: failures.append(m.text[:280]) if m.type == 'error' else None)
        yield page
        require(not failures, 'Unexpected console or request failures')
    finally:
        if failures:
            print(failures[:6], flush=True)
        context.close()


def verify(args, folder):
    with sync_playwright() as playwright, tempfile.TemporaryDirectory(prefix='polyu-profile-') as profile:
        with offline_session(playwright, args, profile) as page:
            saved = exercise(page, folder, args.mode)
        with offline_session(playwright, args, profile) as page:
            restore(page, folder, saved)
        print('PASS  file launch, shot, pause, reload, browser restart, shared profile, resume, leave, zero network',
              flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--archive', required=True, help='Local ZIP or a release asset URL in the current repository')
    parser.add_argument('--mode', choices=MODES, default='campaign')
    parser.add_argument('--browser', default='chrome', choices=('chrome', 'msedge', 'chromium'))
    parser.add_argument('--sha256', help='Verify the downloaded archive against this SHA-256 digest')
    parser.add_argument('--timeout', type=int, default=180)
    parser.add_argument('--swiftshader', action='store_true')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='游戏 测试 # ') as scratch:
        work = Path(scratch)
        verify(args, unpack(acquire(args.archive, work), work, args.sha256))


if __name__ == '__main__':
    main()
