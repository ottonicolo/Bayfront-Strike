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

TITLE = 'Bayfront Strike'
PROFILE = 'bayfront-strike.profile.v1'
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
        require(not os.getenv('GITHUB_ACTIONS') or value == 'target/archive/Bayfront-Strike.zip',
                'Workflow accepts only the local build or a release URL')
        return Path(value)
    path = work / 'release.zip'
    with build_opener(AssetRedirect()).open(release_url(value), timeout=90) as src, path.open('xb') as out:
        while chunk := src.read(1024 * 1024):
            require(out.tell() + len(chunk) <= MAX_BYTES, 'Download exceeds limit')
            out.write(chunk)
    return path


def unpack(path, work, expected=None):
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
            require(parts and parts[0] == TITLE and '\\' not in name and ':' not in name and
                    '..' not in parts and name.casefold() not in names and
                    (item.external_attr >> 16) & 0o170000 != 0o120000, 'Invalid ZIP entry')
            names.add(name.casefold())
        archive.extractall(work)
    folder = work / TITLE
    for entry in ('Start.html', '开始.html', 'data/offline.js', 'data/app.js', 'data/NOTICE.txt', 'data/open.js'):
        require((folder / entry).is_file(), f'Missing {entry}')
    return folder


def snapshot(page):
    data = page.evaluate('key=>JSON.parse(localStorage.getItem(key))', PROFILE)
    require(data and data.get('serial', 0) > 0 and data.get('match'), 'Paused match was not saved')
    game = data['match']
    require(game['mode'] == 'relay' and game['phase'] == 'live', f'Unexpected state {game["phase"]}')
    hero = game['actors'][0]
    require(hero['fired'] > 0, 'Player did not fire')
    return dict(serial=data['serial'], arena=game['options']['arena'], ticks=game['ticks'],
                round=game['round'], shots=hero['fired'], score=game['score'])


def loaded(page, folder):
    page.wait_for_url((folder / 'Start.html').as_uri())
    page.locator('body[data-loaded="true"]').wait_for(state='attached')
    page.bring_to_front()
    require(page.evaluate('location.protocol==="file:" && globalThis.BAYFRONT_RELEASE===true && !navigator.onLine'),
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
                visible:!document.hidden,touch:!document.getElementById('touch').hidden}
        }"""
        stop = time.monotonic() + 15
        while True:
            flags = page.evaluate(status)
            if flags['locked'] and flags.get('look') == 'locked' and flags['cursor'] == 'none':
                break
            require(time.monotonic() < stop, 'Aim capture failed after start ' + json.dumps(flags))
            page.wait_for_timeout(100)
        print('Aim locked to the game canvas',flush=True)


def pause(page):
    page.keyboard.press('Escape')
    page.locator('#resume').wait_for(state='visible')
    return snapshot(page)


def exercise(page, folder):
    start = time.monotonic()
    page.goto((folder / '开始.html').as_uri())
    loaded(page, folder)
    page.locator('#play').click()
    playing(page)
    print(f'Chinese entry to Relay in {time.monotonic()-start:.2f}s', flush=True)
    graphics = page.locator('#world').evaluate("""canvas=>{
        const gl=canvas.getContext('webgl2')
        if(!gl||gl.isContextLost()||!gl.drawingBufferWidth||!gl.drawingBufferHeight)return null
        const info=gl.getExtension('WEBGL_debug_renderer_info')
        return [gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
                gl.drawingBufferWidth,gl.drawingBufferHeight]
    }""")
    require(graphics, 'No active WebGL2 drawing buffer')
    print(f'{graphics[0]}  {graphics[1]}x{graphics[2]}', flush=True)
    page.keyboard.press('Space')
    page.wait_for_function("()=>parseInt(document.querySelector('#ammo').textContent,10)>0")
    initial = page.locator('#ammo').evaluate('el=>parseInt(el.textContent,10)')
    page.mouse.down()
    try:
        page.wait_for_function("n=>parseInt(document.querySelector('#ammo').textContent,10)<n", arg=initial)
    finally:
        page.mouse.up()
    saved = pause(page)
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
    page.locator('#continue').click()
    playing(page)
    page.wait_for_function("""()=>new Promise(resolve=>requestAnimationFrame(start=>{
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
        version = context.browser.version if context.browser else page.evaluate('navigator.userAgent')
        print(f'{args.browser} {version}  SwiftShader requested {args.swiftshader}', flush=True)
        page.set_default_timeout(args.timeout * 1000)
        page.on('request', lambda r: failures.append('Unexpected request ' + urlsplit(r.url).scheme)
                if not r.url.startswith(('file:', 'blob:', 'data:')) else None)
        page.on('requestfailed', lambda r: failures.append('Failed request ' + r.url.split('/')[-1][:60]))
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
    with sync_playwright() as playwright, tempfile.TemporaryDirectory(prefix='bayfront-profile-') as profile:
        with offline_session(playwright, args, profile) as page:
            saved = exercise(page, folder)
        with offline_session(playwright, args, profile) as page:
            restore(page, folder, saved)
        print('PASS  file launch, shot, pause, reload, browser restart, shared profile, resume, leave, zero network',
              flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--archive', required=True, help='Local ZIP or a release asset URL in the current repository')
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
