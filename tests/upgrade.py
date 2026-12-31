import argparse
import json
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import sync_playwright
from portable import PROFILE, ROOT, TITLE, choose_veteran, exercise, launch_button, loaded, offline_session, playing, require, restore, unpack

sys.path.insert(0, str(ROOT/'tools'))
from distribution import ARCHIVE, CHECKSUMS, checksum
from install import install


LEGACY_TITLE = 'Bayfront Strike'
LEGACY_KEY = 'bayfront-strike.profile.v1'


def build_number(page):
    return page.locator('#build').evaluate('el => el.lastChild.textContent.trim()')


def read_key(page, key):
    return page.evaluate('k=>localStorage.getItem(k)', key)


def previous_save(page, folder):
    page.goto((folder / 'Start.html').as_uri())
    page.locator('body[data-loaded=true]').wait_for(state='attached')
    page.select_option('#language', 'zh-Hant')
    page.select_option('#level', 'expert')
    page.locator('[data-mode=relay]').click()
    page.locator('#play').click()
    page.locator('body[data-state=playing]').wait_for(state='attached')
    page.keyboard.press('Space')
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
    page.keyboard.press('Escape')
    page.locator('#resume').wait_for(state='visible')
    raw = read_key(page, LEGACY_KEY)
    previous = json.loads(raw)
    require(previous['version'] == 1 and previous['serial'] > 0 and previous['match']['mode'] == 'relay' and
            len(previous['match']['actors']) == 10, 'Previous release failed to create a legacy checkpoint')
    require(read_key(page, PROFILE) is None, 'Unexpected new profile in the legacy build')
    return raw


def verify_migration(page, folder, original):
    previous = json.loads(original)
    page.goto((folder / 'Start.html').as_uri())
    loaded(page, folder)
    old = read_key(page, LEGACY_KEY)
    if old is None:
        page.locator('#career').click()
        with page.expect_file_chooser() as prompt:
            page.locator('#import').click()
        prompt.value.set_files({'name':'previous.json', 'mimeType':'application/json', 'buffer':original.encode()})
        page.locator('#yes').click()
        page.locator('body[data-state=record]').wait_for(state='attached')
        page.locator('#record .close').click()
        print('The browser isolates file origins. Verified migration using the prior exported JSON.', flush=True)
    else:
        require(old == original, 'The legacy storage key was modified')
        print('Verified automatic migration from the previous storage key', flush=True)
    current = json.loads(read_key(page, PROFILE))
    require(current['version'] == 2 and current['serial'] == previous['serial'], 'Incorrect migration version or serial')
    require(current['match'] is None and not page.locator('#continue').is_visible(), 'Old coordinates reached the new campus')
    require(current['options']['mode'] == 'coop' and current['options']['lang'] == 'zh-Hant' and
            current['options']['level'] == 'expert', 'Legacy campaign settings were lost')
    if 'locker' in previous:
        locker = dict(current['locker'])
        animal = locker.pop('other')
        require(8 <= animal['face'] < 20, 'Missing new animal wardrobe')
        require(locker == previous['locker'], 'Outfit or balance lost during migration')
    for field in ('matches','rounds','wins','kills','best','deaths','damage'):
        require(current['stats'][field] == previous['stats'][field], 'Lost career value ' + field)
    require(set(current['stats']['byMode']) == {'campaign','coop','squad','royale'}, 'Unexpected career categories')
    launch_button(page)
    choose_veteran(page, expected=True)
    playing(page)
    page.locator(f"#world[data-area={current['options']['arena']}][data-phase=prepare][data-view=first]").wait_for(state='attached')
    page.keyboard.press('Escape')
    page.locator('#resume').wait_for(state='visible')
    fresh = json.loads(read_key(page, PROFILE))
    require(fresh['serial'] == previous['serial'] + 1 and fresh['match']['options']['mode'] == 'coop' and
            len(fresh['match']['actors']) == 8, 'New campaign failed to create a fresh checkpoint')
    require(read_key(page, LEGACY_KEY) == old, 'New progress changed legacy storage')
    return fresh


def verify(options):
    with tempfile.TemporaryDirectory(prefix='游戏 # @ ') as tmp, sync_playwright() as driver:
        root = Path(tmp)
        profile = root/'profile'
        area = root/'release'
        folder = area/TITLE
        with ZipFile(options.previous) as archive:
            titles = {name.split('/')[0] for name in archive.namelist()}
        require(titles in ({LEGACY_TITLE}, {TITLE}), 'Unsupported previous archive')
        legacy = titles == {LEGACY_TITLE}
        if legacy:
            previous_folder = unpack(options.previous, area, title=LEGACY_TITLE)
        else:
            install(options.previous, root)
            previous_folder = folder
        with offline_session(driver, options, profile) as page:
            saved = previous_save(page, previous_folder) if legacy else exercise(page, folder)
            previous = build_number(page)
        extra = previous_folder/'profile.json'
        extra.write_bytes(b'{}')
        install(options.archive, root)
        require(extra.read_bytes() == b'{}', 'Upgrade removed an extra file')
        require(checksum(area/ARCHIVE) == checksum(options.archive) == (area/CHECKSUMS).read_bytes(),
                'Upgrade left mismatched release files')
        with offline_session(driver, options, profile) as page:
            if legacy:
                fresh = verify_migration(page, folder, saved)
            else:
                restore(page, folder, saved)
            current = build_number(page)
        if legacy:
            with offline_session(driver, options, profile) as page:
                page.goto((folder / '开始.html').as_uri())
                loaded(page, folder)
                require(json.loads(read_key(page, PROFILE)) == fresh, 'Restart repeated legacy migration')
                page.goto((previous_folder / 'Start.html').as_uri())
                page.locator('body[data-loaded=true]').wait_for(state='attached')
                require(read_key(page, LEGACY_KEY) == saved, 'The original release no longer has its checkpoint')
        print('PASS', previous, 'to', current, 'with compatible progress and preserved player files', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('previous', type=Path)
    parser.add_argument('archive', type=Path, nargs='?', default=ROOT/'target/archive'/ARCHIVE)
    parser.add_argument('--browser', default='chrome', choices=['chrome', 'msedge', 'chromium'])
    parser.add_argument('--timeout', type=int, default=180)
    parser.add_argument('--swiftshader', action='store_true')
    verify(parser.parse_args())
